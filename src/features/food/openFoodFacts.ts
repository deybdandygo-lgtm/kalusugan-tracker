const SEARCH_URL = 'https://world.openfoodfacts.org/cgi/search.pl'
const PRODUCT_URL = 'https://world.openfoodfacts.org/api/v2/product/'
const FIELDS = 'code,product_name,brands,image_small_url,image_front_small_url,serving_size,serving_quantity,nutriments'
const REQUEST_TIMEOUT_MS = 12000

export class OffTimeoutError extends Error {
  constructor() {
    super('Open Food Facts took too long to respond')
    this.name = 'OffTimeoutError'
  }
}

/** fetch + JSON parse with a hard timeout; still honours the caller's abort signal. */
async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<{ ok: boolean; status: number; data: T | null }> {
  const ctrl = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    ctrl.abort()
  }, REQUEST_TIMEOUT_MS)
  const onAbort = () => ctrl.abort()
  signal?.addEventListener('abort', onAbort)
  try {
    const res = await fetch(url, { signal: ctrl.signal })
    const data = res.ok ? ((await res.json()) as T) : null
    return { ok: res.ok, status: res.status, data }
  } catch (err) {
    if (timedOut) throw new OffTimeoutError()
    throw err
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}

export interface PackagedProduct {
  barcode: string
  name: string
  brand: string
  imageUrl: string | null
  servingSize: string
  /** Nutrition per ONE serving (or per 100 g when no serving data exists). */
  calories: number
  protein: number
  carbs: number
  fat: number
  sodium: number // mg
  sugar: number // g
  fiber: number // g
  /** false when Open Food Facts has no usable calorie/nutrition data for this product. */
  hasNutritionData: boolean
}

type Nutriments = Record<string, number | string | undefined>

interface OffProduct {
  code?: string
  product_name?: string
  brands?: string
  image_small_url?: string
  image_front_small_url?: string
  serving_size?: string
  serving_quantity?: number | string
  nutriments?: Nutriments
}

const round1 = (n: number) => Math.round(n * 10) / 10

function num(n: Nutriments, key: string): number | null {
  const v = n[key]
  if (v === undefined || v === '') return null
  const x = Number(v)
  return Number.isFinite(x) ? x : null
}

/** Prefer *_serving values; otherwise derive from *_100g using serving_quantity; otherwise per 100 g. */
function perServing(n: Nutriments, key: string, factor: number | null): number {
  const direct = num(n, `${key}_serving`)
  if (direct !== null) return direct
  const per100 = num(n, `${key}_100g`)
  if (per100 === null) return 0
  return per100 * (factor ?? 1)
}

export function parseProduct(p: OffProduct): PackagedProduct | null {
  const name = p.product_name?.trim()
  const n = p.nutriments
  if (!name || !n) return null

  const qty = Number(p.serving_quantity)
  const hasServing = Number.isFinite(qty) && qty > 0
  const factor = hasServing ? qty / 100 : null
  const servingSize = p.serving_size?.trim() || (hasServing ? `${qty} g` : '100 g')

  let calories = num(n, 'energy-kcal_serving')
  if (calories === null) {
    const k100 = num(n, 'energy-kcal_100g')
    if (k100 !== null) calories = k100 * (factor ?? 1)
    else {
      const kj = num(n, 'energy_100g')
      calories = kj !== null ? (kj / 4.184) * (factor ?? 1) : 0
    }
  }
  // Sodium is reported in grams by Open Food Facts; fall back to salt / 2.5.
  let sodiumG = perServing(n, 'sodium', factor)
  if (sodiumG === 0) sodiumG = perServing(n, 'salt', factor) / 2.5

  const out = {
    protein: round1(perServing(n, 'proteins', factor)),
    carbs: round1(perServing(n, 'carbohydrates', factor)),
    fat: round1(perServing(n, 'fat', factor)),
  }
  const sodium = Math.round(sodiumG * 1000)
  const hasEnergyKey = ['energy-kcal_serving', 'energy-kcal_100g', 'energy_100g'].some((k) => num(n, k) !== null)
  const allZero = Math.round(calories) === 0 && out.protein === 0 && out.carbs === 0 && out.fat === 0 && sodium === 0
  // Missing energy, all-zero data, or 0 kcal alongside real macros are all unusable.
  const hasNutritionData = hasEnergyKey && !allZero && !(Math.round(calories) === 0 && out.protein + out.carbs + out.fat > 0)

  return {
    barcode: p.code ?? '',
    name,
    brand: p.brands?.split(',')[0]?.trim() ?? '',
    imageUrl: p.image_front_small_url || p.image_small_url || null,
    servingSize,
    calories: Math.round(calories),
    ...out,
    sodium,
    sugar: round1(perServing(n, 'sugars', factor)),
    fiber: round1(perServing(n, 'fiber', factor)),
    hasNutritionData,
  }
}

export async function searchProducts(term: string, signal?: AbortSignal): Promise<PackagedProduct[]> {
  const params = new URLSearchParams({
    search_terms: term,
    search_simple: '1',
    action: 'process',
    json: '1',
    page_size: '30',
    fields: FIELDS,
  })
  const { ok, status, data } = await fetchJson<{ products?: OffProduct[] }>(`${SEARCH_URL}?${params}`, signal)
  if (!ok) throw new Error(`Open Food Facts search failed (${status})`)
  return (data?.products ?? []).map(parseProduct).filter((p): p is PackagedProduct => p !== null)
}

export async function fetchProductByBarcode(barcode: string, signal?: AbortSignal): Promise<PackagedProduct | null> {
  const code = barcode.replace(/\D/g, '')
  if (!code) return null
  const { ok, status, data } = await fetchJson<{ status?: number; product?: OffProduct }>(
    `${PRODUCT_URL}${code}.json?fields=${FIELDS}`,
    signal,
  )
  if (status === 404) return null
  if (!ok) throw new Error(`Open Food Facts lookup failed (${status})`)
  if (!data || data.status === 0 || !data.product) return null
  return parseProduct({ ...data.product, code: data.product.code ?? code })
}

export interface TaggableNutrition {
  calories: number
  protein: number
  carbs: number
  fat: number
  sodium: number
  sugar: number
  fiber: number
}

/** Threshold-based tags, evaluated on the amount actually consumed. */
export function autoHealthTags(v: TaggableNutrition): string[] {
  const tags: string[] = []
  if (v.sugar > 15) tags.push('High Sugar')
  if (v.sodium > 500) tags.push('High Sodium')
  if (v.protein >= 10) tags.push('Good Protein')
  if (v.fat > 20) tags.push('High Fat')
  if (v.fiber >= 5) tags.push('High Fiber')
  if (v.calories >= 300) tags.push('Energy Dense')
  return tags
}

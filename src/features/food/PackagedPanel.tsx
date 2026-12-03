import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, Barcode, Loader2, Package, Plus, Search } from 'lucide-react'
import type { FoodEntry, MealType } from '../../core/types'
import BarcodeScanner from './BarcodeScanner'
import { autoHealthTags, fetchProductByBarcode, OffTimeoutError, searchProducts, type PackagedProduct } from './openFoodFacts'

const MULTIPLIERS = [0.5, 1, 1.5, 2] as const
const MEAL_TYPES: MealType[] = ['Breakfast', 'Lunch', 'Dinner', 'Meryenda']

const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200'

const round1 = (n: number) => Math.round(n * 10) / 10

const TAG_STYLE: Record<string, string> = {
  'High Sugar': 'bg-amber-50 text-amber-800',
  'High Sodium': 'bg-rose-50 text-rose-700',
  'Good Protein': 'bg-emerald-50 text-emerald-700',
  'High Fat': 'bg-orange-50 text-orange-700',
  'High Fiber': 'bg-teal-50 text-teal-700',
  'Energy Dense': 'bg-orange-50 text-orange-700',
}

function Thumb({ url, name }: { url: string | null; name: string }) {
  if (!url) {
    return (
      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-400">
        <Package size={22} />
      </div>
    )
  }
  return <img src={url} alt={name} loading="lazy" className="h-14 w-14 shrink-0 rounded-lg bg-white object-contain" />
}

export default function PackagedPanel({
  mealType,
  onMealTypeChange,
  onAdd,
}: {
  mealType: MealType
  onMealTypeChange: (m: MealType) => void
  onAdd: (entry: Omit<FoodEntry, 'id' | 'date' | 'mealType'>, mult: number) => void
}) {
  const [method, setMethod] = useState<'search' | 'barcode'>('search')
  const [query, setQuery] = useState('')
  const [barcode, setBarcode] = useState('')
  const [results, setResults] = useState<PackagedProduct[]>([])
  const [selected, setSelected] = useState<PackagedProduct | null>(null)
  const [multiplier, setMultiplier] = useState<number>(1)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [showIncomplete, setShowIncomplete] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  const visibleResults = useMemo(
    () => (showIncomplete ? results : results.filter((p) => p.hasNutritionData)),
    [results, showIncomplete],
  )
  const hiddenCount = results.length - results.filter((p) => p.hasNutritionData).length

  useEffect(() => () => abortRef.current?.abort(), [])

  const begin = () => {
    abortRef.current?.abort()
    const ctrl = new AbortController()
    abortRef.current = ctrl
    setLoading(true)
    setError(null)
    setNotice(null)
    return ctrl
  }

  const failMessage = (err: unknown, fallback: string) =>
    err instanceof OffTimeoutError
      ? 'Open Food Facts took too long to respond (over 12 seconds). Please try again, or use Manual Mode.'
      : fallback

  const runSearch = async (e?: React.FormEvent) => {
    e?.preventDefault()
    const term = query.trim()
    if (!term) return
    const ctrl = begin()
    setSelected(null)
    try {
      const found = await searchProducts(term, ctrl.signal)
      setResults(found)
      if (found.length === 0) setNotice(`No products found for "${term}".`)
      else if (found.every((p) => !p.hasNutritionData))
        setNotice(`Found ${found.length} products for "${term}", but none have calorie data. Use "Show incomplete" or Manual Mode.`)
    } catch (err) {
      if ((err as Error).name === 'AbortError') return
      setError(failMessage(err, 'Could not reach Open Food Facts. Check your connection and try again, or use Manual Mode.'))
    } finally {
      if (abortRef.current === ctrl) setLoading(false)
    }
  }

  const lookupBarcode = async (code: string) => {
    const clean = code.replace(/\D/g, '')
    if (clean.length < 6) {
      setError('Enter a valid barcode number (at least 6 digits).')
      return
    }
    setBarcode(clean)
    const ctrl = begin()
    try {
      const product = await fetchProductByBarcode(clean, ctrl.signal)
      if (!product) {
        setNotice(`No product found for barcode ${clean}. Try searching by name or use Manual Mode.`)
        return
      }
      setSelected(product)
      setMultiplier(1)
    } catch (err) {
      if ((err as Error).name === 'AbortError') return
      setError(failMessage(err, 'Could not reach Open Food Facts. Check your connection and try again.'))
    } finally {
      if (abortRef.current === ctrl) setLoading(false)
    }
  }

  const scaled = useMemo(() => {
    if (!selected) return null
    const m = multiplier
    return {
      calories: Math.round(selected.calories * m),
      protein: round1(selected.protein * m),
      carbs: round1(selected.carbs * m),
      fat: round1(selected.fat * m),
      sodium: Math.round(selected.sodium * m),
      sugar: round1(selected.sugar * m),
      fiber: round1(selected.fiber * m),
    }
  }, [selected, multiplier])

  const tags = useMemo(() => (scaled ? autoHealthTags(scaled) : []), [scaled])

  const save = () => {
    if (!selected || !scaled || !selected.hasNutritionData) return
    onAdd(
      {
        name: selected.brand ? `${selected.brand} ${selected.name}` : selected.name,
        servingSize: multiplier === 1 ? selected.servingSize : `${multiplier}x (${selected.servingSize})`,
        calories: scaled.calories,
        protein: scaled.protein,
        carbs: scaled.carbs,
        fat: scaled.fat,
        sodium: scaled.sodium,
        source: 'packaged',
        healthTags: tags,
      },
      multiplier,
    )
    setSelected(null)
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        {(
          [
            ['search', 'Search by name', Search],
            ['barcode', 'Scan / enter barcode', Barcode],
          ] as const
        ).map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setMethod(id)
              setSelected(null)
              setError(null)
              setNotice(null)
            }}
            className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-medium ${
              method === id ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>

      {method === 'search' ? (
        <form onSubmit={runSearch} className="flex gap-2">
          <div className="relative flex-1">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='e.g. "Bear Brand", "C2", "Century Tuna", "Lucky Me"'
              className={`${inputCls} pl-9`}
            />
          </div>
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            Search
          </button>
        </form>
      ) : (
        <div className="space-y-3">
          <BarcodeScanner
            onDetected={(code) => void lookupBarcode(code)}
            onError={(msg) => setError(msg)}
          />
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void lookupBarcode(barcode)
            }}
            className="flex gap-2"
          >
            <input
              inputMode="numeric"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              placeholder="Type barcode number, e.g. 4800361417150"
              aria-label="Barcode number"
              className={inputCls}
            />
            <button
              type="submit"
              disabled={loading || !barcode.trim()}
              className="shrink-0 whitespace-nowrap rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
            >
              Look up
            </button>
          </form>
        </div>
      )}

      {loading && (
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 size={16} className="animate-spin" /> Contacting Open Food Facts…
        </div>
      )}
      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
          <AlertCircle size={16} className="mt-0.5 shrink-0" /> {error}
        </div>
      )}
      {notice && <div className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600">{notice}</div>}

      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        {method === 'search' && results.length > 0 ? (
          <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
            {hiddenCount > 0 && (
              <label className="flex items-center gap-2 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={showIncomplete}
                  onChange={(e) => setShowIncomplete(e.target.checked)}
                  className="accent-emerald-600"
                />
                Show incomplete ({hiddenCount} {showIncomplete ? 'shown' : 'hidden'} — no calorie data)
              </label>
            )}
            {visibleResults.map((p, i) => {
              const active = selected?.barcode === p.barcode && selected?.name === p.name
              return (
                <button
                  key={`${p.barcode}-${i}`}
                  type="button"
                  onClick={() => {
                    setSelected(p)
                    setMultiplier(1)
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition ${
                    active ? 'border-emerald-500 bg-emerald-50/60' : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <Thumb url={p.imageUrl} name={p.name} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-medium text-slate-900">{p.name}</div>
                    <div className="truncate text-xs text-slate-500">
                      {p.brand || 'Unknown brand'} · {p.servingSize}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      P {p.protein}g · C {p.carbs}g · F {p.fat}g · Na {p.sodium}mg
                    </div>
                  </div>
                  <div className="shrink-0 text-sm font-semibold text-slate-900">
                    {p.hasNutritionData ? (
                      `${p.calories} kcal`
                    ) : (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                        No calorie data
                      </span>
                    )}
                  </div>
                </button>
              )
            })}
            {visibleResults.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500">
                No results with calorie data.
              </div>
            )}
          </div>
        ) : (
          <div className={method === 'search' ? 'hidden lg:block' : 'hidden'} />
        )}

        {selected && scaled && (
          <div className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 lg:col-start-2">
            <div className="flex items-center gap-3">
              <Thumb url={selected.imageUrl} name={selected.name} />
              <div className="min-w-0">
                <div className="text-xs font-medium uppercase tracking-wide text-emerald-700">
                  {selected.brand || 'Packaged product'}
                </div>
                <h3 className="font-bold text-slate-900">{selected.name}</h3>
                <p className="text-xs text-slate-500">Per serving: {selected.servingSize}</p>
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-700">Meal</div>
              <select
                value={mealType}
                onChange={(e) => onMealTypeChange(e.target.value as MealType)}
                className={inputCls}
                aria-label="Meal type"
              >
                {MEAL_TYPES.map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </div>

            <div>
              <div className="mb-1.5 text-xs font-medium text-slate-700">Serving Multiplier</div>
              <div className="grid grid-cols-4 gap-2">
                {MULTIPLIERS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMultiplier(m)}
                    className={`rounded-lg py-2 text-sm font-semibold ${
                      multiplier === m
                        ? 'bg-emerald-600 text-white'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {m}x
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl bg-white p-3">
              <div className="mb-2 flex items-baseline justify-between">
                <span className="text-xs font-medium uppercase tracking-wide text-slate-500">Nutrition Preview</span>
                <span className="text-xl font-bold text-emerald-700">{scaled.calories} kcal</span>
              </div>
              <div className="grid grid-cols-4 gap-2 text-center">
                {[
                  ['Protein', `${scaled.protein}g`],
                  ['Carbs', `${scaled.carbs}g`],
                  ['Fat', `${scaled.fat}g`],
                  ['Sodium', `${scaled.sodium}mg`],
                ].map(([k, v]) => (
                  <div key={k} className="rounded-lg bg-slate-50 p-2">
                    <div className="text-[11px] text-slate-500">{k}</div>
                    <div className="text-sm font-semibold">{v}</div>
                  </div>
                ))}
              </div>
              <div className="mt-2 text-[11px] text-slate-500">Sugar {scaled.sugar}g · Fiber {scaled.fiber}g</div>
            </div>

            <div>
              <div className="mb-1 text-xs font-medium text-slate-700">Auto health tags</div>
              {tags.length === 0 ? (
                <p className="text-xs text-slate-500">No flags for this amount.</p>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {tags.map((t) => (
                    <span key={t} className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${TAG_STYLE[t] ?? 'bg-slate-100 text-slate-600'}`}>
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={save}
              disabled={!selected.hasNutritionData}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus size={18} /> Add to {mealType}
            </button>
            {!selected.hasNutritionData && (
              <p className="text-xs text-amber-700">
                This product has no usable calorie data on Open Food Facts, so it can't be added. Use Manual Mode and copy
                the values from the label.
              </p>
            )}
          </div>
        )}
      </div>

      <p className="text-[11px] text-slate-400">
        Product data from Open Food Facts (community-sourced; values may be incomplete — please verify against the label).
      </p>
    </div>
  )
}

import { classifyGeminiError, GeminiRequestError, isAbortError } from '../../../core/ai/gemini'
import { DEFAULT_GEMINI_MODEL, FALLBACK_GEMINI_MODEL, type GeminiModel } from '../../../core/types'

export type PhotoConfidence = 'high' | 'medium' | 'low'

export interface DetectedMealItem {
  name: string
  servingLabel: string
  calories: number
  protein: number
  carbs: number
  fat: number
  sodium: number
  confidence: PhotoConfidence
  healthTags: string[]
}

export interface MealPhotoAnalysisResult {
  plateSummary: string
  items: DetectedMealItem[]
  modelUsed: GeminiModel
}

export interface CompressedPhoto {
  dataUrl: string
  base64: string
  mimeType: 'image/jpeg'
  width: number
  height: number
}

const MAX_WIDTH = 1024
const JPEG_QUALITY = 0.8

function loadImageFromFile(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; cleanup: () => void }> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(url),
      })
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Could not read the selected image file. Please try another photo.'))
    }
    img.src = url
  })
}

/**
 * Resizes and compresses a meal photo on an HTML <canvas> to at most 1024px wide
 * (image/jpeg, quality 0.8) so Gemini vision calls stay fast and lightweight.
 */
export async function compressMealPhoto(file: File): Promise<CompressedPhoto> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (JPEG, PNG, WebP, or HEIC).')
  }

  const loaded = await loadImageFromFile(file)
  try {
    const scale = loaded.width > MAX_WIDTH ? MAX_WIDTH / loaded.width : 1
    const width = Math.max(1, Math.round(loaded.width * scale))
    const height = Math.max(1, Math.round(loaded.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas 2D context is unavailable in this browser.')

    // Fill white behind transparent PNGs before JPEG encoding.
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(loaded.source, 0, 0, width, height)

    const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY)
    const commaIdx = dataUrl.indexOf(',')
    if (commaIdx === -1) throw new Error('Failed to encode compressed photo.')

    return {
      dataUrl,
      base64: dataUrl.slice(commaIdx + 1),
      mimeType: 'image/jpeg',
      width,
      height,
    }
  } finally {
    loaded.cleanup()
  }
}

const VISION_SYSTEM_INSTRUCTION = `You are a Filipino nutritionist and meal photo analyzer for the Kalusugan health tracker.
Given a photo of a meal, drink, or snack:
- Identify every distinct food or beverage visible (Filipino staples, ulam, silog, kakanin, street food, or international dishes).
- Estimate realistic Philippine portion sizes (e.g., "1 cup kanin", "1 bowl sinigang na baboy", "1 slice fried bangus", "2 pcs lumpia shanghai", "1 glass iced tea").
- Estimate realistic nutrition per item: calories (kcal), protein (g), carbs (g), fat (g), and sodium (mg). Account for typical Filipino cooking oils, soy sauce (toyo), fish sauce (patis), and sauces.
- Set confidence to "high", "medium", or "low" based on visual clarity.
- Attach concise healthTags where applicable from: "High Protein", "Lean Protein", "High Fiber", "Whole Grain", "Vegetable Rich", "Low Calorie", "High Sodium", "Added Sugar", "High Sugar", "High Fat", "Energy Dense".
- If no food or drink is visible in the image, return an empty items array and explain briefly in plateSummary.`

interface RawVisionJson {
  plateSummary?: string
  items?: Array<{
    name?: string
    servingLabel?: string
    calories?: number
    protein?: number
    carbs?: number
    fat?: number
    sodium?: number
    confidence?: string
    healthTags?: unknown
  }>
}

const round1 = (n: number) => Math.round(n * 10) / 10
const nonNeg = (n: unknown) => (typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : 0)

function sanitizeConfidence(v: unknown): PhotoConfidence {
  if (v === 'high' || v === 'medium' || v === 'low') return v
  return 'medium'
}

function sanitizeVisionResult(raw: RawVisionJson, modelUsed: GeminiModel): MealPhotoAnalysisResult {
  const items: DetectedMealItem[] = (Array.isArray(raw.items) ? raw.items : [])
    .filter((it) => it && typeof it.name === 'string' && it.name.trim().length > 0)
    .map((it) => ({
      name: it.name!.trim(),
      servingLabel: typeof it.servingLabel === 'string' && it.servingLabel.trim() ? it.servingLabel.trim() : '1 serving',
      calories: Math.round(nonNeg(it.calories)),
      protein: round1(nonNeg(it.protein)),
      carbs: round1(nonNeg(it.carbs)),
      fat: round1(nonNeg(it.fat)),
      sodium: Math.round(nonNeg(it.sodium)),
      confidence: sanitizeConfidence(it.confidence),
      healthTags: Array.isArray(it.healthTags)
        ? it.healthTags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0).map((t) => t.trim())
        : [],
    }))

  const plateSummary =
    typeof raw.plateSummary === 'string' && raw.plateSummary.trim()
      ? raw.plateSummary.trim()
      : items.length > 0
        ? items.map((i) => `${i.servingLabel} ${i.name}`).join(' + ')
        : 'No food items detected in this photo.'

  return { plateSummary, items, modelUsed }
}

async function callVisionOnce(
  base64Image: string,
  mimeType: string,
  apiKey: string,
  model: GeminiModel,
  signal?: AbortSignal,
): Promise<MealPhotoAnalysisResult> {
  const { GoogleGenAI, Type } = await import('@google/genai')
  const ai = new GoogleGenAI({ apiKey })

  const response = await ai.models.generateContent({
    model,
    contents: [
      {
        inlineData: {
          data: base64Image,
          mimeType,
        },
      },
      {
        text: 'Identify all foods and drinks in this meal photo with realistic Philippine portion sizes, nutrition estimates (kcal, protein g, carbs g, fat g, sodium mg), confidence, and healthTags.',
      },
    ],
    config: {
      systemInstruction: VISION_SYSTEM_INSTRUCTION,
      responseMimeType: 'application/json',
      temperature: 0.3,
      abortSignal: signal,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          plateSummary: {
            type: Type.STRING,
            description: 'Short plain-English summary of the plate, e.g. "1 cup kanin + 1 bowl sinigang na baboy".',
          },
          items: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                servingLabel: { type: Type.STRING },
                calories: { type: Type.NUMBER },
                protein: { type: Type.NUMBER },
                carbs: { type: Type.NUMBER },
                fat: { type: Type.NUMBER },
                sodium: { type: Type.NUMBER },
                confidence: { type: Type.STRING, enum: ['high', 'medium', 'low'] },
                healthTags: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ['name', 'servingLabel', 'calories', 'protein', 'carbs', 'fat', 'sodium', 'confidence', 'healthTags'],
            },
          },
        },
        required: ['plateSummary', 'items'],
      },
    },
  })

  const text = response.text
  if (!text) throw new GeminiRequestError('bad-response', 'Gemini returned an empty response.')
  let parsed: RawVisionJson
  try {
    parsed = JSON.parse(text) as RawVisionJson
  } catch {
    throw new GeminiRequestError('bad-response', 'Gemini returned malformed JSON for this photo.')
  }
  return sanitizeVisionResult(parsed, model)
}

/**
 * Analyzes a base64-encoded meal photo using @google/genai multimodal vision.
 * Retries once with the fallback model if the selected model is unavailable.
 */
export async function analyzeMealPhoto(
  base64Image: string,
  mimeType: string,
  apiKey: string,
  model: GeminiModel = DEFAULT_GEMINI_MODEL,
  signal?: AbortSignal,
): Promise<MealPhotoAnalysisResult> {
  const cleanKey = apiKey.trim()
  if (!cleanKey) throw new GeminiRequestError('no-key', 'No Gemini API key configured.')
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new GeminiRequestError('offline', 'You appear to be offline. Connect to the internet to use Photo AI.')
  }

  try {
    return await callVisionOnce(base64Image, mimeType, cleanKey, model, signal)
  } catch (err) {
    if (isAbortError(err)) throw err
    const classified = classifyGeminiError(err)
    if (classified.kind === 'model-unavailable' && model !== FALLBACK_GEMINI_MODEL) {
      try {
        return await callVisionOnce(base64Image, mimeType, cleanKey, FALLBACK_GEMINI_MODEL, signal)
      } catch (retryErr) {
        if (isAbortError(retryErr)) throw retryErr
        throw classifyGeminiError(retryErr)
      }
    }
    throw classified
  }
}

import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertCircle, Camera, Check, ImageUp, KeyRound, Loader2, Plus, RotateCcw, Sparkles } from 'lucide-react'
import { isAbortError } from '../../core/ai/gemini'
import type { FoodEntry, GeminiModel, MealType } from '../../core/types'
import {
  analyzeMealPhoto,
  compressMealPhoto,
  type CompressedPhoto,
  type DetectedMealItem,
  type PhotoConfidence,
} from './utils/mealPhotoAnalyzer'

const MULTIPLIERS = [0.5, 1, 1.5, 2] as const

const CONFIDENCE_STYLE: Record<PhotoConfidence, string> = {
  high: 'bg-emerald-50 text-emerald-700',
  medium: 'bg-amber-50 text-amber-800',
  low: 'bg-rose-50 text-rose-700',
}

const TAG_STYLE: Record<string, string> = {
  'High Protein': 'bg-emerald-50 text-emerald-700',
  'Lean Protein': 'bg-emerald-50 text-emerald-700',
  'High Fiber': 'bg-teal-50 text-teal-700',
  'Whole Grain': 'bg-teal-50 text-teal-700',
  'Vegetable Rich': 'bg-lime-50 text-lime-700',
  'Low Calorie': 'bg-sky-50 text-sky-700',
  'High Sodium': 'bg-rose-50 text-rose-700',
  'High Sugar': 'bg-amber-50 text-amber-800',
  'Added Sugar': 'bg-amber-50 text-amber-800',
  'High Fat': 'bg-orange-50 text-orange-700',
  'Energy Dense': 'bg-orange-50 text-orange-700',
}

const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200'

const round1 = (n: number) => Math.round(n * 10) / 10

interface EditableDetectedItem {
  key: string
  selected: boolean
  base: DetectedMealItem
  multiplier: number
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

function toEditable(item: DetectedMealItem, index: number): EditableDetectedItem {
  return {
    key: `${index}-${item.name}`,
    selected: true,
    base: item,
    multiplier: 1,
    name: item.name,
    servingLabel: item.servingLabel,
    calories: item.calories,
    protein: item.protein,
    carbs: item.carbs,
    fat: item.fat,
    sodium: item.sodium,
    confidence: item.confidence,
    healthTags: item.healthTags,
  }
}

export default function PhotoAiPanel({
  mealType,
  geminiApiKey,
  geminiModel,
  onOpenSettings,
  onAddItems,
}: {
  mealType: MealType
  geminiApiKey?: string
  geminiModel?: GeminiModel
  onOpenSettings?: () => void
  onAddItems: (entries: Omit<FoodEntry, 'id' | 'date' | 'mealType'>[]) => void
}) {
  const [photo, setPhoto] = useState<CompressedPhoto | null>(null)
  const [phase, setPhase] = useState<'idle' | 'compressing' | 'analyzing'>('idle')
  const [plateSummary, setPlateSummary] = useState<string | null>(null)
  const [modelUsed, setModelUsed] = useState<GeminiModel | null>(null)
  const [items, setItems] = useState<EditableDetectedItem[]>([])
  const [error, setError] = useState<string | null>(null)

  const cameraInputRef = useRef<HTMLInputElement | null>(null)
  const galleryInputRef = useRef<HTMLInputElement | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => () => abortRef.current?.abort(), [])

  const hasKey = Boolean(geminiApiKey?.trim())
  const busy = phase !== 'idle'

  const reset = () => {
    abortRef.current?.abort()
    setPhoto(null)
    setPhase('idle')
    setPlateSummary(null)
    setModelUsed(null)
    setItems([])
    setError(null)
  }

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !geminiApiKey) return

    abortRef.current?.abort()
    const ctrl = new AbortController()
    abortRef.current = ctrl

    setError(null)
    setPlateSummary(null)
    setModelUsed(null)
    setItems([])
    setPhase('compressing')

    try {
      const compressed = await compressMealPhoto(file)
      if (ctrl.signal.aborted) return
      setPhoto(compressed)
      setPhase('analyzing')

      const result = await analyzeMealPhoto(
        compressed.base64,
        compressed.mimeType,
        geminiApiKey,
        geminiModel,
        ctrl.signal,
      )
      if (ctrl.signal.aborted) return

      setPlateSummary(result.plateSummary)
      setModelUsed(result.modelUsed)
      setItems(result.items.map(toEditable))
      if (result.items.length === 0) {
        setError('No food items were detected in that photo. Try a clearer, well-lit angle or use Manual Mode.')
      }
    } catch (err) {
      if (isAbortError(err) || ctrl.signal.aborted) return
      setError(err instanceof Error ? err.message : 'Could not analyze the meal photo. Please try again.')
    } finally {
      if (abortRef.current === ctrl) setPhase('idle')
    }
  }

  const updateItem = (key: string, patch: Partial<EditableDetectedItem>) => {
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, ...patch } : it)))
  }

  const applyMultiplier = (key: string, mult: number) => {
    setItems((prev) =>
      prev.map((it) => {
        if (it.key !== key) return it
        return {
          ...it,
          multiplier: mult,
          servingLabel: mult === 1 ? it.base.servingLabel : `${mult}x (${it.base.servingLabel})`,
          calories: Math.round(it.base.calories * mult),
          protein: round1(it.base.protein * mult),
          carbs: round1(it.base.carbs * mult),
          fat: round1(it.base.fat * mult),
          sodium: Math.round(it.base.sodium * mult),
        }
      }),
    )
  }

  const selectedItems = useMemo(() => items.filter((i) => i.selected && i.name.trim()), [items])
  const selectedTotals = useMemo(
    () =>
      selectedItems.reduce(
        (acc, it) => ({
          calories: acc.calories + Math.round(it.calories || 0),
          protein: round1(acc.protein + (it.protein || 0)),
          carbs: round1(acc.carbs + (it.carbs || 0)),
          fat: round1(acc.fat + (it.fat || 0)),
          sodium: acc.sodium + Math.round(it.sodium || 0),
        }),
        { calories: 0, protein: 0, carbs: 0, fat: 0, sodium: 0 },
      ),
    [selectedItems],
  )

  const handleLogSelected = () => {
    if (selectedItems.length === 0) return
    onAddItems(
      selectedItems.map((it) => ({
        name: it.name.trim(),
        servingSize: it.servingLabel.trim() || '1 serving',
        calories: Math.max(0, Math.round(it.calories || 0)),
        protein: Math.max(0, round1(it.protein || 0)),
        carbs: Math.max(0, round1(it.carbs || 0)),
        fat: Math.max(0, round1(it.fat || 0)),
        sodium: Math.max(0, Math.round(it.sodium || 0)),
        source: 'photo-ai',
        healthTags: it.healthTags,
      })),
    )
    reset()
  }

  if (!hasKey) {
    return (
      <div className="space-y-4 rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/50 p-6 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <Sparkles size={22} />
        </div>
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-slate-900">Snap a meal with Gemini Photo AI</h3>
          <p className="mx-auto max-w-md text-sm text-slate-600">
            Add your free Google AI Studio API key in <strong>Profile &amp; About</strong> to automatically identify
            Filipino dishes, estimate portion sizes, and pre-fill macros from a photo.
          </p>
        </div>
        {onOpenSettings && (
          <button
            type="button"
            onClick={onOpenSettings}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <KeyRound size={16} /> Go to Profile &amp; Add API Key
          </button>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Capture / upload controls */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={busy}
          onClick={() => cameraInputRef.current?.click()}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          <Camera size={16} /> Take Photo
        </button>
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(e) => void handleFile(e)}
          className="hidden"
          aria-label="Take meal photo with camera"
        />

        <button
          type="button"
          disabled={busy}
          onClick={() => galleryInputRef.current?.click()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          <ImageUp size={16} /> Upload from Gallery
        </button>
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => void handleFile(e)}
          className="hidden"
          aria-label="Upload meal photo from gallery"
        />

        {photo && !busy && (
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-700"
          >
            <RotateCcw size={15} /> Clear
          </button>
        )}
      </div>

      {/* Preview & loading state */}
      {(photo || busy) && (
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
          {photo && (
            <img
              src={photo.dataUrl}
              alt="Meal preview"
              className="h-36 w-full rounded-xl bg-white object-cover sm:h-28 sm:w-36 sm:shrink-0"
            />
          )}
          <div className="min-w-0 flex-1 space-y-1.5">
            {busy ? (
              <div className="flex items-center gap-2 text-sm font-medium text-emerald-700" role="status">
                <Loader2 size={16} className="animate-spin" />
                {phase === 'compressing' ? 'Compressing photo (max 1024px JPEG)…' : 'Analyzing dishes & portions with Gemini…'}
              </div>
            ) : (
              <>
                {plateSummary && <div className="text-sm font-semibold text-slate-900">{plateSummary}</div>}
                {photo && (
                  <div className="text-xs text-slate-500">
                    Compressed to {photo.width}×{photo.height}px JPEG
                    {modelUsed ? ` · Analyzed by ${modelUsed}` : ''}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700">
          <AlertCircle size={16} className="mt-0.5 shrink-0" /> {error}
        </div>
      )}

      {/* Detected & editable food items */}
      {items.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              Detected Items ({selectedItems.length}/{items.length} selected)
            </h3>
            <span className="text-xs font-medium text-slate-600">
              Total: <strong>{selectedTotals.calories} kcal</strong> · P {selectedTotals.protein}g · C {selectedTotals.carbs}g · F{' '}
              {selectedTotals.fat}g · Na {selectedTotals.sodium}mg
            </span>
          </div>

          <div className="space-y-3">
            {items.map((item) => (
              <div
                key={item.key}
                className={`space-y-3 rounded-2xl border p-4 transition ${
                  item.selected ? 'border-emerald-200 bg-white' : 'border-slate-200 bg-slate-50 opacity-60'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <label className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <input
                      type="checkbox"
                      checked={item.selected}
                      onChange={(e) => updateItem(item.key, { selected: e.target.checked })}
                      className="h-4 w-4 accent-emerald-600"
                    />
                    Include in {mealType}
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${CONFIDENCE_STYLE[item.confidence]}`}>
                      {item.confidence} confidence
                    </span>
                    {item.healthTags.map((tag) => (
                      <span
                        key={tag}
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${TAG_STYLE[tag] ?? 'bg-slate-100 text-slate-600'}`}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Serving multiplier pills */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="mr-1 text-xs font-medium text-slate-500">Serving:</span>
                  {MULTIPLIERS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => applyMultiplier(item.key, m)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                        item.multiplier === m
                          ? 'bg-emerald-600 text-white'
                          : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {m}x
                    </button>
                  ))}
                </div>

                {/* Editable name, serving label, and nutrition */}
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <label className="block text-xs font-medium text-slate-600">
                    <span className="mb-1 block">Dish Name</span>
                    <input
                      className={inputCls}
                      value={item.name}
                      onChange={(e) => updateItem(item.key, { name: e.target.value })}
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-600">
                    <span className="mb-1 block">Serving Label</span>
                    <input
                      className={inputCls}
                      value={item.servingLabel}
                      onChange={(e) => updateItem(item.key, { servingLabel: e.target.value })}
                    />
                  </label>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                  <label className="block text-xs font-medium text-slate-600">
                    <span className="mb-1 block">Calories</span>
                    <input
                      type="number"
                      min={0}
                      className={inputCls}
                      value={item.calories}
                      onChange={(e) => updateItem(item.key, { calories: Number(e.target.value) })}
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-600">
                    <span className="mb-1 block">Protein (g)</span>
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      className={inputCls}
                      value={item.protein}
                      onChange={(e) => updateItem(item.key, { protein: Number(e.target.value) })}
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-600">
                    <span className="mb-1 block">Carbs (g)</span>
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      className={inputCls}
                      value={item.carbs}
                      onChange={(e) => updateItem(item.key, { carbs: Number(e.target.value) })}
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-600">
                    <span className="mb-1 block">Fat (g)</span>
                    <input
                      type="number"
                      min={0}
                      step="0.1"
                      className={inputCls}
                      value={item.fat}
                      onChange={(e) => updateItem(item.key, { fat: Number(e.target.value) })}
                    />
                  </label>
                  <label className="block text-xs font-medium text-slate-600">
                    <span className="mb-1 block">Sodium (mg)</span>
                    <input
                      type="number"
                      min={0}
                      className={inputCls}
                      value={item.sodium}
                      onChange={(e) => updateItem(item.key, { sodium: Number(e.target.value) })}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            disabled={selectedItems.length === 0}
            onClick={handleLogSelected}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Check size={18} /> Log Selected Items ({selectedItems.length}) to {mealType}
          </button>
        </div>
      )}

      {!photo && !busy && (
        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <Plus size={13} /> Snap or upload a clear photo of your plate. Photos are compressed locally before being sent to
          Gemini with your own API key.
        </p>
      )}
    </div>
  )
}

import { useMemo, useState } from 'react'
import { Barcode, Camera, Check, ChevronDown, Coffee, Cookie, Moon, PenLine, Plus, Search, Sun, Trash2, UtensilsCrossed } from 'lucide-react'
import type { FoodEntry, GeminiModel, MealType } from '../../core/types'
import { FILIPINO_FOODS, FOOD_CATEGORIES, type FilipinoFoodItem, type FoodCategory } from './filipinoFoods'
import FoodImpactDetail from './FoodImpactDetail'
import PackagedPanel from './PackagedPanel'
import PhotoAiPanel from './PhotoAiPanel'

type LogMode = 'database' | 'manual' | 'packaged' | 'photo'
const MULTIPLIERS = [0.5, 1, 1.5, 2] as const

const MEALS: { id: MealType; icon: typeof Sun }[] = [
  { id: 'Breakfast', icon: Coffee },
  { id: 'Lunch', icon: Sun },
  { id: 'Dinner', icon: Moon },
  { id: 'Meryenda', icon: Cookie },
]

const TAG_STYLE: Record<string, string> = {
  'High Protein': 'bg-emerald-50 text-emerald-700',
  'Lean Protein': 'bg-emerald-50 text-emerald-700',
  'High Fiber': 'bg-teal-50 text-teal-700',
  'Whole Grain': 'bg-teal-50 text-teal-700',
  'Vegetable Rich': 'bg-lime-50 text-lime-700',
  'Low Calorie': 'bg-sky-50 text-sky-700',
  'High Sodium': 'bg-rose-50 text-rose-700',
  'Added Sugar': 'bg-amber-50 text-amber-800',
  'Energy Dense': 'bg-orange-50 text-orange-700',
}

const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200'

function round1(n: number): number {
  return Math.round(n * 10) / 10
}

function scaleFood(item: FilipinoFoodItem, mult: number) {
  return {
    calories: Math.round(item.calories * mult),
    protein: round1(item.protein * mult),
    carbs: round1(item.carbs * mult),
    fat: round1(item.fat * mult),
    sodium: Math.round(item.sodium * mult),
  }
}

function TagBadges({ tags }: { tags: string[] }) {
  if (tags.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1">
      {tags.map((tag) => (
        <span key={tag} className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${TAG_STYLE[tag] ?? 'bg-slate-100 text-slate-600'}`}>
          {tag}
        </span>
      ))}
    </div>
  )
}

function DatabaseSearchPanel({
  mealType,
  onAdd,
}: {
  mealType: MealType
  onAdd: (item: FilipinoFoodItem, multiplier: number) => void
}) {
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<FoodCategory | 'All'>('All')
  const [selectedId, setSelectedId] = useState<string>(FILIPINO_FOODS[0].id)
  const [multiplier, setMultiplier] = useState<number>(1)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return FILIPINO_FOODS.filter((item) => {
      if (category !== 'All' && item.category !== category) return false
      if (!q) return true
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.healthTags.some((t) => t.toLowerCase().includes(q))
      )
    })
  }, [query, category])

  const selected = useMemo(
    () => FILIPINO_FOODS.find((f) => f.id === selectedId) ?? filtered[0] ?? null,
    [selectedId, filtered],
  )
  const preview = selected ? scaleFood(selected, multiplier) : null

  return (
    <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
      <div className="space-y-3">
        <div className="relative">
          <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Filipino foods (e.g. adobo, rice, bangus, High Protein)..."
            className={`${inputCls} pl-9`}
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['All', ...FOOD_CATEGORIES] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                category === cat ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-500">
              No matching foods found. Try another search or switch to Manual Mode.
            </div>
          ) : (
            filtered.map((item) => {
              const active = selected?.id === item.id
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSelectedId(item.id)
                    setMultiplier(1)
                  }}
                  className={`w-full rounded-xl border p-3 text-left transition ${
                    active ? 'border-emerald-500 bg-emerald-50/60' : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-medium text-slate-900">{item.name}</div>
                      <div className="text-xs text-slate-500">
                        {item.servingSize} · {item.category}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-sm font-semibold text-slate-900">{item.calories} kcal</div>
                      <div className="text-[11px] text-slate-500">
                        P {item.protein}g · C {item.carbs}g · F {item.fat}g
                      </div>
                    </div>
                  </div>
                  {item.healthTags.length > 0 && (
                    <div className="mt-2">
                      <TagBadges tags={item.healthTags} />
                    </div>
                  )}
                </button>
              )
            })
          )}
        </div>
      </div>

      {selected && preview && (
        <div className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <div>
            <div className="text-xs font-medium uppercase tracking-wide text-emerald-700">Selected Food</div>
            <h3 className="text-lg font-bold text-slate-900">{selected.name}</h3>
            <p className="text-xs text-slate-500">Base serving: {selected.servingSize}</p>
          </div>

          <TagBadges tags={selected.healthTags} />

          <div>
            <div className="mb-1.5 text-xs font-medium text-slate-700">Serving Multiplier</div>
            <div className="grid grid-cols-4 gap-2">
              {MULTIPLIERS.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMultiplier(m)}
                  className={`rounded-lg py-2 text-sm font-semibold transition ${
                    multiplier === m
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  {m}x
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-white p-3 shadow-xs">
            <div className="mb-2 flex items-baseline justify-between">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-500">Nutrition Preview</span>
              <span className="text-xl font-bold text-emerald-700">{preview.calories} kcal</span>
            </div>
            <div className="grid grid-cols-4 gap-2 text-center">
              <div className="rounded-lg bg-slate-50 p-2">
                <div className="text-[11px] text-slate-500">Protein</div>
                <div className="text-sm font-semibold">{preview.protein}g</div>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <div className="text-[11px] text-slate-500">Carbs</div>
                <div className="text-sm font-semibold">{preview.carbs}g</div>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <div className="text-[11px] text-slate-500">Fat</div>
                <div className="text-sm font-semibold">{preview.fat}g</div>
              </div>
              <div className="rounded-lg bg-slate-50 p-2">
                <div className="text-[11px] text-slate-500">Sodium</div>
                <div className="text-sm font-semibold">{preview.sodium}mg</div>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onAdd(selected, multiplier)}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700"
          >
            <Plus size={18} /> Add to {mealType}
          </button>
        </div>
      )}
    </div>
  )
}

interface ManualFormState {
  name: string
  servingSize: string
  calories: string
  protein: string
  carbs: string
  fat: string
  sodium: string
}

const EMPTY_MANUAL: ManualFormState = {
  name: '',
  servingSize: '',
  calories: '',
  protein: '',
  carbs: '',
  fat: '',
  sodium: '',
}

function ManualFoodPanel({
  mealType,
  onAdd,
}: {
  mealType: MealType
  onAdd: (entry: Omit<FoodEntry, 'id' | 'date' | 'mealType'>) => void
}) {
  const [form, setForm] = useState<ManualFormState>(EMPTY_MANUAL)
  const set = (k: keyof ManualFormState) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [k]: e.target.value }))

  const valid = form.name.trim() !== '' && form.servingSize.trim() !== '' && form.calories !== '' && Number(form.calories) >= 0

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!valid) return
    onAdd({
      name: form.name.trim(),
      servingSize: form.servingSize.trim(),
      calories: Math.round(Number(form.calories) || 0),
      protein: round1(Number(form.protein) || 0),
      carbs: round1(Number(form.carbs) || 0),
      fat: round1(Number(form.fat) || 0),
      sodium: Math.round(Number(form.sodium) || 0),
      source: 'manual',
      healthTags: [],
    })
    setForm(EMPTY_MANUAL)
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
      <label className="block text-sm font-medium text-slate-700">
        <span className="mb-1 block">Food Name *</span>
        <input
          className={inputCls}
          placeholder="e.g. Homemade Sinigang na Baboy"
          value={form.name}
          onChange={set('name')}
          required
        />
      </label>
      <label className="block text-sm font-medium text-slate-700">
        <span className="mb-1 block">Serving Label *</span>
        <input
          className={inputCls}
          placeholder="e.g. 1 bowl, 150g, 2 pcs"
          value={form.servingSize}
          onChange={set('servingSize')}
          required
        />
      </label>

      <label className="block text-sm font-medium text-slate-700">
        <span className="mb-1 block">Calories (kcal) *</span>
        <input className={inputCls} type="number" min={0} step="1" placeholder="250" value={form.calories} onChange={set('calories')} required />
      </label>
      <label className="block text-sm font-medium text-slate-700">
        <span className="mb-1 block">Protein (g)</span>
        <input className={inputCls} type="number" min={0} step="0.1" placeholder="0" value={form.protein} onChange={set('protein')} />
      </label>
      <label className="block text-sm font-medium text-slate-700">
        <span className="mb-1 block">Carbs (g)</span>
        <input className={inputCls} type="number" min={0} step="0.1" placeholder="0" value={form.carbs} onChange={set('carbs')} />
      </label>
      <label className="block text-sm font-medium text-slate-700">
        <span className="mb-1 block">Fat (g)</span>
        <input className={inputCls} type="number" min={0} step="0.1" placeholder="0" value={form.fat} onChange={set('fat')} />
      </label>
      <label className="block text-sm font-medium text-slate-700 sm:col-span-2">
        <span className="mb-1 block">Sodium (mg) — optional</span>
        <input className={inputCls} type="number" min={0} step="1" placeholder="0" value={form.sodium} onChange={set('sodium')} />
      </label>

      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={!valid}
          className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          <Plus size={18} /> Add to {mealType}
        </button>
      </div>
    </form>
  )
}

export default function LogFoodPage({
  entries,
  date,
  onDateChange,
  onAdd,
  onRemove,
  geminiApiKey,
  geminiModel,
  onOpenSettings,
}: {
  entries: FoodEntry[]
  date: string
  onDateChange: (d: string) => void
  onAdd: (entry: Omit<FoodEntry, 'id'>) => void
  onRemove: (id: string) => void
  geminiApiKey?: string
  geminiModel?: GeminiModel
  onOpenSettings?: () => void
}) {
  const setDate = onDateChange
  const [mealType, setMealType] = useState<MealType>('Breakfast')
  const [mode, setMode] = useState<LogMode>('database')
  const [lastAdded, setLastAdded] = useState<string | null>(null)
  const [inspectedId, setInspectedId] = useState<string | null>(null)

  const dayEntries = useMemo(() => entries.filter((e) => e.date === date), [entries, date])

  const handleAddDatabase = (item: FilipinoFoodItem, mult: number) => {
    const scaled = scaleFood(item, mult)
    onAdd({
      date,
      mealType,
      name: item.name,
      servingSize: mult === 1 ? item.servingSize : `${mult}x (${item.servingSize})`,
      ...scaled,
      source: 'database',
      healthTags: item.healthTags,
    })
    setLastAdded(`${item.name} (${mult}x) added to ${mealType}`)
  }

  const handleAddManual = (entry: Omit<FoodEntry, 'id' | 'date' | 'mealType'>) => {
    onAdd({ ...entry, date, mealType })
    setLastAdded(`${entry.name} added to ${mealType}`)
  }

  const handleAddPackaged = (entry: Omit<FoodEntry, 'id' | 'date' | 'mealType'>, mult: number) => {
    onAdd({ ...entry, date, mealType })
    setLastAdded(`${entry.name} (${mult}x) added to ${mealType}`)
  }

  const handleAddPhotoItems = (items: Omit<FoodEntry, 'id' | 'date' | 'mealType'>[]) => {
    items.forEach((item) => onAdd({ ...item, date, mealType }))
    setLastAdded(
      items.length === 1
        ? `${items[0].name} added to ${mealType} via Photo AI`
        : `${items.length} items added to ${mealType} via Photo AI`,
    )
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <UtensilsCrossed size={22} className="text-emerald-600" /> Log Food
          </h1>
          <p className="text-sm text-slate-600">Search Filipino staples and ulam, or enter a custom meal.</p>
        </div>
        <label className="text-sm font-medium text-slate-700">
          <span className="mr-2 text-xs text-slate-500">Date</span>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm focus:border-emerald-500 focus:outline-none"
          />
        </label>
      </header>

      {/* Meal-type selector */}
      <section className="rounded-2xl bg-white p-4 shadow-sm">
        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Meal</div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {MEALS.map(({ id, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setMealType(id)}
              className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                mealType === id
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              <Icon size={16} /> {id}
            </button>
          ))}
        </div>
      </section>

      {lastAdded && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          <Check size={16} /> {lastAdded}
        </div>
      )}

      {/* Mode tabs + panel */}
      <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setMode('database')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              mode === 'database' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Search size={16} /> Filipino Database
          </button>
          <button
            type="button"
            onClick={() => setMode('manual')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              mode === 'manual' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <PenLine size={16} /> Manual Mode
          </button>
          <button
            type="button"
            onClick={() => setMode('packaged')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              mode === 'packaged' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Barcode size={16} /> Packaged / Barcode (Auto Mode)
          </button>
          <button
            type="button"
            onClick={() => setMode('photo')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              mode === 'photo' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Camera size={16} /> Photo AI
          </button>
        </div>

        {mode === 'database' && <DatabaseSearchPanel mealType={mealType} onAdd={handleAddDatabase} />}
        {mode === 'manual' && <ManualFoodPanel mealType={mealType} onAdd={handleAddManual} />}
        {mode === 'packaged' && (
          <PackagedPanel mealType={mealType} onMealTypeChange={setMealType} onAdd={handleAddPackaged} />
        )}
        {mode === 'photo' && (
          <PhotoAiPanel
            mealType={mealType}
            geminiApiKey={geminiApiKey}
            geminiModel={geminiModel}
            onOpenSettings={onOpenSettings}
            onAddItems={handleAddPhotoItems}
          />
        )}
      </section>

      {/* Logged items for selected date */}
      <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Logged on {date}</h2>
          <span className="text-xs text-slate-500">
            {dayEntries.length} {dayEntries.length === 1 ? 'item' : 'items'} ·{' '}
            {dayEntries.reduce((sum, e) => sum + e.calories, 0)} kcal
          </span>
        </div>

        {dayEntries.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500">
            No foods logged for this date yet. Pick a Filipino dish above, enter a manual meal, or scan a packaged item.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {dayEntries.map((entry) => (
              <li key={entry.id} className="py-2.5">
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setInspectedId(inspectedId === entry.id ? null : entry.id)}
                    aria-expanded={inspectedId === entry.id}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium text-slate-900">{entry.name}</span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium text-slate-600">
                        {entry.mealType}
                      </span>
                      <ChevronDown
                        size={14}
                        className={`text-slate-400 transition-transform ${inspectedId === entry.id ? 'rotate-180 text-emerald-600' : ''}`}
                      />
                    </div>
                    <div className="text-xs text-slate-500">
                      {entry.servingSize} · P {entry.protein}g · C {entry.carbs}g · F {entry.fat}g · Na {entry.sodium}mg
                    </div>
                  </button>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="text-sm font-semibold text-slate-900">{entry.calories} kcal</span>
                    <button
                      type="button"
                      aria-label={`Remove ${entry.name}`}
                      onClick={() => onRemove(entry.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                {inspectedId === entry.id && <FoodImpactDetail entry={entry} />}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

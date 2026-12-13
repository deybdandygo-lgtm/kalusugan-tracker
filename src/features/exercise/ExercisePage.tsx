import { useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Check,
  Clock,
  Dumbbell,
  Flame,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Trophy,
  X,
} from 'lucide-react'
import type { ExerciseCategory, ExerciseEntry, ExerciseIntensity } from '../../core/types'
import { DateSwitcher, shiftDate } from '../food'
import {
  EXERCISE_CATEGORIES,
  EXERCISE_INTENSITIES,
  EXERCISE_PRESETS,
  INTENSITY_DEFAULT_MET,
  calculateCaloriesBurned,
  findPresetByName,
  type ExercisePreset,
} from './exercisePresets'
import type { ExerciseEntryUpdate, NewExerciseEntry } from './useExerciseLog'

type ChartMetric = 'minutes' | 'calories'

const CATEGORY_BADGE: Record<ExerciseCategory, string> = {
  Cardio: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Sports: 'bg-sky-50 text-sky-700 border-sky-200',
  Strength: 'bg-violet-50 text-violet-700 border-violet-200',
  'Daily Activity': 'bg-amber-50 text-amber-800 border-amber-200',
}

const INTENSITY_BADGE: Record<ExerciseIntensity, string> = {
  Light: 'bg-slate-100 text-slate-600',
  Moderate: 'bg-amber-100 text-amber-800',
  Vigorous: 'bg-rose-100 text-rose-700',
}

const QUICK_DURATIONS = [15, 30, 45, 60]

const inputCls =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200'

function shortDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
}

function dayChartLabel(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-PH', { weekday: 'short', day: 'numeric' })
}

function computeActiveStreak(entries: ExerciseEntry[], referenceDate: string): { days: number; includesSelected: boolean } {
  const activeDates = new Set(entries.map((e) => e.date))
  const hasSelected = activeDates.has(referenceDate)
  let cursor = hasSelected ? referenceDate : shiftDate(referenceDate, -1)
  let streak = 0

  while (activeDates.has(cursor)) {
    streak += 1
    cursor = shiftDate(cursor, -1)
  }

  return { days: streak, includesSelected: hasSelected }
}

export default function ExercisePage({
  entries,
  weightKg,
  date,
  onDateChange,
  onAdd,
  onUpdate,
  onRemove,
}: {
  entries: ExerciseEntry[]
  weightKg: number
  date: string
  onDateChange: (d: string) => void
  onAdd: (entry: NewExerciseEntry) => void
  onUpdate: (id: string, patch: ExerciseEntryUpdate) => void
  onRemove: (id: string) => void
}) {
  const effectiveWeight = weightKg > 0 ? weightKg : 60

  // Preset picker state
  const [searchQuery, setSearchQuery] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<'All' | ExerciseCategory>('All')
  const [selectedPresetId, setSelectedPresetId] = useState<string | null>(null)

  // Form state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [activityName, setActivityName] = useState('')
  const [category, setCategory] = useState<ExerciseCategory>('Cardio')
  const [intensity, setIntensity] = useState<ExerciseIntensity>('Moderate')
  const [durationMinutes, setDurationMinutes] = useState<number>(30)
  const [activeMet, setActiveMet] = useState<number>(INTENSITY_DEFAULT_MET.Moderate)
  const [manualCalories, setManualCalories] = useState<string>('')
  const [isManualOverride, setIsManualOverride] = useState(false)
  const [notes, setNotes] = useState('')
  const [savedBanner, setSavedBanner] = useState<string | null>(null)

  // Chart toggle
  const [chartMetric, setChartMetric] = useState<ChartMetric>('minutes')

  const autoCalories = useMemo(
    () => calculateCaloriesBurned(activeMet, effectiveWeight, durationMinutes),
    [activeMet, effectiveWeight, durationMinutes],
  )

  const displayedCalories = isManualOverride ? manualCalories : String(autoCalories)

  const filteredPresets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase()
    return EXERCISE_PRESETS.filter((preset) => {
      if (categoryFilter !== 'All' && preset.category !== categoryFilter) return false
      if (!q) return true
      return (
        preset.name.toLowerCase().includes(q) ||
        preset.category.toLowerCase().includes(q) ||
        (preset.hint?.toLowerCase().includes(q) ?? false)
      )
    })
  }, [searchQuery, categoryFilter])

  const dayEntries = useMemo(
    () =>
      entries
        .filter((e) => e.date === date)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [entries, date],
  )

  const dailyMinutes = useMemo(() => dayEntries.reduce((sum, e) => sum + e.durationMinutes, 0), [dayEntries])
  const dailyCalories = useMemo(() => dayEntries.reduce((sum, e) => sum + e.caloriesBurned, 0), [dayEntries])
  const streak = useMemo(() => computeActiveStreak(entries, date), [entries, date])

  const weekData = useMemo(() => {
    const days: string[] = []
    for (let i = 6; i >= 0; i -= 1) {
      days.push(shiftDate(date, -i))
    }
    const totals = new Map<string, { minutes: number; calories: number }>()
    for (const e of entries) {
      const current = totals.get(e.date) ?? { minutes: 0, calories: 0 }
      current.minutes += e.durationMinutes
      current.calories += e.caloriesBurned
      totals.set(e.date, current)
    }
    return days.map((d) => {
      const t = totals.get(d) ?? { minutes: 0, calories: 0 }
      return {
        date: d,
        label: dayChartLabel(d),
        minutes: t.minutes,
        calories: t.calories,
      }
    })
  }, [entries, date])

  const weekSummary = useMemo(() => {
    const totalMinutes = weekData.reduce((sum, d) => sum + d.minutes, 0)
    const totalCalories = weekData.reduce((sum, d) => sum + d.calories, 0)
    const activeDays = weekData.filter((d) => d.minutes > 0).length
    return { totalMinutes, totalCalories, activeDays }
  }, [weekData])

  const resetForm = () => {
    setEditingId(null)
    setSelectedPresetId(null)
    setActivityName('')
    setCategory('Cardio')
    setIntensity('Moderate')
    setDurationMinutes(30)
    setActiveMet(INTENSITY_DEFAULT_MET.Moderate)
    setIsManualOverride(false)
    setManualCalories('')
    setNotes('')
  }

  const applyPreset = (preset: ExercisePreset) => {
    setEditingId(null)
    setSelectedPresetId(preset.id)
    setActivityName(preset.name)
    setCategory(preset.category)
    setIntensity(preset.defaultIntensity)
    setDurationMinutes(preset.defaultDurationMinutes)
    setActiveMet(preset.met)
    setIsManualOverride(false)
    setManualCalories('')
    setSavedBanner(null)
  }

  const startEdit = (entry: ExerciseEntry) => {
    const matched = findPresetByName(entry.activityName)
    const inferredMet = matched?.met ?? INTENSITY_DEFAULT_MET[entry.intensity]
    const estimated = calculateCaloriesBurned(inferredMet, effectiveWeight, entry.durationMinutes)

    setEditingId(entry.id)
    setSelectedPresetId(matched?.id ?? null)
    setActivityName(entry.activityName)
    setCategory(entry.category)
    setIntensity(entry.intensity)
    setDurationMinutes(entry.durationMinutes)
    setActiveMet(inferredMet)
    setNotes(entry.notes ?? '')
    setSavedBanner(null)

    if (entry.caloriesBurned !== estimated) {
      setIsManualOverride(true)
      setManualCalories(String(entry.caloriesBurned))
    } else {
      setIsManualOverride(false)
      setManualCalories('')
    }
  }

  const handleIntensityChange = (nextIntensity: ExerciseIntensity) => {
    setIntensity(nextIntensity)
    if (!selectedPresetId) {
      setActiveMet(INTENSITY_DEFAULT_MET[nextIntensity])
    }
  }

  const handleActivityNameChange = (value: string) => {
    setActivityName(value)
    if (selectedPresetId) {
      const currentPreset = EXERCISE_PRESETS.find((p) => p.id === selectedPresetId)
      if (!currentPreset || currentPreset.name !== value) {
        setSelectedPresetId(null)
        setActiveMet(INTENSITY_DEFAULT_MET[intensity])
      }
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmedName = activityName.trim()
    if (!trimmedName || !(durationMinutes > 0)) return

    const parsedManual = Number(manualCalories)
    const finalCalories = isManualOverride
      ? Number.isFinite(parsedManual) && parsedManual >= 0
        ? Math.round(parsedManual)
        : 0
      : autoCalories

    if (editingId) {
      onUpdate(editingId, {
        date,
        activityName: trimmedName,
        category,
        durationMinutes: Math.max(1, Math.round(durationMinutes)),
        intensity,
        caloriesBurned: finalCalories,
        notes: notes.trim() || undefined,
      })
      setSavedBanner(`Updated "${trimmedName}" (${finalCalories} kcal).`)
    } else {
      onAdd({
        date,
        activityName: trimmedName,
        category,
        durationMinutes: Math.max(1, Math.round(durationMinutes)),
        intensity,
        caloriesBurned: finalCalories,
        notes: notes.trim() || undefined,
      })
      setSavedBanner(`Logged "${trimmedName}" (${Math.round(durationMinutes)} min · ${finalCalories} kcal).`)
    }
    resetForm()
  }

  const canSubmit = activityName.trim().length > 0 && durationMinutes > 0

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="space-y-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <Dumbbell size={24} className="text-emerald-600" /> Exercise &amp; Activity
          </h1>
          <p className="text-sm text-slate-600">
            Track workouts and everyday movement with Filipino-friendly MET calorie estimates.
          </p>
        </div>
        <DateSwitcher date={date} onChange={onDateChange} />
      </header>

      {/* Daily summary cards */}
      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
            <span>Total Minutes</span>
            <Clock size={16} className="text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-3xl font-bold text-slate-900">{dailyMinutes}</span>
            <span className="text-sm text-slate-500">min</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {dayEntries.length === 0
              ? 'No workouts logged on this date'
              : `${dayEntries.length} ${dayEntries.length === 1 ? 'activity' : 'activities'} logged`}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
            <span>Calories Burned</span>
            <Flame size={16} className="text-orange-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-3xl font-bold text-slate-900">{dailyCalories}</span>
            <span className="text-sm text-slate-500">kcal</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">MET calculated for {effectiveWeight} kg</p>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
            <span>Active Days Streak</span>
            <Trophy size={16} className={streak.days > 0 ? 'text-amber-500' : 'text-slate-300'} />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-3xl font-bold text-slate-900">{streak.days}</span>
            <span className="text-sm text-slate-500">{streak.days === 1 ? 'day' : 'days'}</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {streak.days === 0
              ? 'Log an activity to start a streak'
              : streak.includesSelected
                ? 'Active on selected date'
                : 'Log today to extend your streak'}
          </p>
        </div>
      </section>

      {/* Quick-Log Preset Picker + Custom Activity Form */}
      <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Quick-Log Presets</h2>
            <p className="text-xs text-slate-500">
              Tap an activity to auto-fill MET calories, or enter your own workout below.
            </p>
          </div>
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
            {EXERCISE_PRESETS.length} presets
          </span>
        </div>

        {/* Search & category filters */}
        <div className="space-y-2.5">
          <div className="relative">
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search basketball, badminton, zumba, commute, chores…"
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-200"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(['All', ...EXERCISE_CATEGORIES] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                  categoryFilter === cat
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Preset cards */}
        {filteredPresets.length === 0 ? (
          <p className="rounded-xl bg-slate-50 p-3 text-center text-xs text-slate-500">
            No matching presets. You can log any custom activity in the form below.
          </p>
        ) : (
          <div className="grid max-h-56 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
            {filteredPresets.map((preset) => {
              const estKcal = calculateCaloriesBurned(preset.met, effectiveWeight, preset.defaultDurationMinutes)
              const isSelected = selectedPresetId === preset.id
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className={`flex flex-col justify-between rounded-xl border p-2.5 text-left transition ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-300'
                      : 'border-slate-200 bg-white hover:border-emerald-300 hover:bg-slate-50'
                  }`}
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-900">{preset.name}</div>
                    {preset.hint && <div className="mt-0.5 text-[11px] text-slate-500">{preset.hint}</div>}
                  </div>
                  <div className="mt-2 flex items-center justify-between gap-1 text-[11px]">
                    <span className={`rounded-full border px-2 py-0.5 font-medium ${CATEGORY_BADGE[preset.category]}`}>
                      {preset.category}
                    </span>
                    <span className="font-medium text-slate-600">
                      {preset.defaultDurationMinutes}m · ~{estKcal} kcal
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        )}

        {/* Activity form */}
        <form onSubmit={handleSubmit} className="space-y-4 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900">
              {editingId ? 'Edit Activity' : 'Log Activity'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
              >
                <X size={13} /> Cancel Edit
              </button>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-xs font-medium text-slate-700 sm:col-span-2">
              <span className="mb-1 block">Activity Name</span>
              <input
                type="text"
                required
                value={activityName}
                onChange={(e) => handleActivityNameChange(e.target.value)}
                placeholder="e.g. Basketball, Brisk Walking, Home Bodyweight Circuit"
                className={inputCls}
              />
            </label>

            <label className="block text-xs font-medium text-slate-700">
              <span className="mb-1 block">Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ExerciseCategory)}
                className={inputCls}
              >
                {EXERCISE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-medium text-slate-700">
              <span className="mb-1 block">Intensity</span>
              <select
                value={intensity}
                onChange={(e) => handleIntensityChange(e.target.value as ExerciseIntensity)}
                className={inputCls}
              >
                {EXERCISE_INTENSITIES.map((level) => (
                  <option key={level} value={level}>
                    {level}
                  </option>
                ))}
              </select>
            </label>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                <span className="mb-1 block">Duration (minutes)</span>
                <input
                  type="number"
                  min={1}
                  max={600}
                  required
                  value={durationMinutes || ''}
                  onChange={(e) => setDurationMinutes(Math.max(0, Number(e.target.value)))}
                  className={inputCls}
                />
              </label>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_DURATIONS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setDurationMinutes(mins)}
                    className={`rounded-md px-2 py-0.5 text-xs font-medium transition ${
                      durationMinutes === mins
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700">
                <span className="mb-1 flex items-center justify-between">
                  <span>Calories Burned (kcal)</span>
                  <span className="text-[11px] font-normal text-slate-500">
                    {isManualOverride ? 'Manual override' : `Auto · MET ${activeMet}`}
                  </span>
                </span>
                <input
                  type="number"
                  min={0}
                  max={5000}
                  value={displayedCalories}
                  onChange={(e) => {
                    setIsManualOverride(true)
                    setManualCalories(e.target.value)
                  }}
                  className={inputCls}
                />
              </label>
              {isManualOverride && (
                <button
                  type="button"
                  onClick={() => {
                    setIsManualOverride(false)
                    setManualCalories('')
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:underline"
                >
                  <RotateCcw size={12} /> Reset to MET estimate ({autoCalories} kcal)
                </button>
              )}
            </div>

            <label className="block text-xs font-medium text-slate-700 sm:col-span-2">
              <span className="mb-1 block">Notes (optional)</span>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Barangay court pickup game, BGC 5k run, felt strong"
                className={inputCls}
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
            >
              {editingId ? <Check size={16} /> : <Plus size={16} />}
              {editingId ? 'Save Changes' : 'Log Activity'}
            </button>

            {savedBanner && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <Check size={14} /> {savedBanner}
              </span>
            )}
          </div>
        </form>
      </section>

      {/* Daily Workout Timeline */}
      <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Workout Timeline · {shortDate(date)}
          </h2>
          <span className="text-xs text-slate-500">
            {dailyMinutes} min · {dailyCalories} kcal total
          </span>
        </div>

        {dayEntries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
            No workouts logged on {shortDate(date)} yet. Pick a preset above or log a custom activity!
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {dayEntries.map((entry) => (
              <li
                key={entry.id}
                className={`flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between ${
                  editingId === entry.id ? 'rounded-xl bg-emerald-50/50 px-3' : ''
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">{entry.activityName}</span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${CATEGORY_BADGE[entry.category]}`}
                    >
                      {entry.category}
                    </span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${INTENSITY_BADGE[entry.intensity]}`}
                    >
                      {entry.intensity}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <Clock size={12} className="text-slate-400" /> {entry.durationMinutes} min
                    </span>
                    <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                      <Flame size={12} className="text-orange-500" /> {entry.caloriesBurned} kcal
                    </span>
                  </div>
                  {entry.notes && <p className="text-xs text-slate-500">{entry.notes}</p>}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => startEdit(entry)}
                    aria-label={`Edit ${entry.activityName}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil size={13} /> Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (editingId === entry.id) resetForm()
                      onRemove(entry.id)
                    }}
                    aria-label={`Delete ${entry.activityName}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 size={13} /> Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 7-Day Activity Bar Chart */}
      <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              7-Day Activity · ending {shortDate(date)}
            </h2>
            <p className="text-xs text-slate-500">
              {chartMetric === 'minutes'
                ? 'Daily active minutes vs. 30 min/day WHO guideline'
                : 'Daily estimated calories burned'}
            </p>
          </div>
          <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setChartMetric('minutes')}
              className={`rounded-md px-3 py-1 transition ${
                chartMetric === 'minutes' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600'
              }`}
            >
              Minutes
            </button>
            <button
              type="button"
              onClick={() => setChartMetric('calories')}
              className={`rounded-md px-3 py-1 transition ${
                chartMetric === 'calories' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-600'
              }`}
            >
              Calories
            </button>
          </div>
        </div>

        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={weekData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
              <Tooltip
                formatter={(v) =>
                  chartMetric === 'minutes' ? [`${v} min`, 'Active time'] : [`${v} kcal`, 'Calories burned']
                }
              />
              {chartMetric === 'minutes' && (
                <ReferenceLine
                  y={30}
                  stroke="#059669"
                  strokeDasharray="5 4"
                  label={{ value: '30m goal', position: 'insideTopRight', fontSize: 11, fill: '#059669' }}
                />
              )}
              <Bar
                dataKey={chartMetric}
                name={chartMetric === 'minutes' ? 'Active Minutes' : 'Calories Burned'}
                radius={[6, 6, 0, 0]}
              >
                {weekData.map((d) => {
                  const val = chartMetric === 'minutes' ? d.minutes : d.calories
                  const isSelected = d.date === date
                  return (
                    <Cell
                      key={d.date}
                      fill={
                        val === 0
                          ? '#e2e8f0'
                          : isSelected
                            ? '#059669'
                            : chartMetric === 'minutes'
                              ? '#34d399'
                              : '#fb923c'
                      }
                    />
                  )
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-xl bg-slate-50 p-2.5">
            <div className="text-[11px] uppercase tracking-wide text-slate-500">7-Day Minutes</div>
            <div className="text-lg font-semibold text-slate-900">
              {weekSummary.totalMinutes} <span className="text-xs font-normal text-slate-500">min</span>
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-2.5">
            <div className="text-[11px] uppercase tracking-wide text-slate-500">7-Day Burn</div>
            <div className="text-lg font-semibold text-slate-900">
              {weekSummary.totalCalories} <span className="text-xs font-normal text-slate-500">kcal</span>
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-2.5">
            <div className="text-[11px] uppercase tracking-wide text-slate-500">Active Days</div>
            <div className="text-lg font-semibold text-slate-900">{weekSummary.activeDays}/7</div>
          </div>
        </div>
      </section>
    </div>
  )
}

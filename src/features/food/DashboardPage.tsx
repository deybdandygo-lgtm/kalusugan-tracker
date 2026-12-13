import { useMemo, useState } from 'react'
import {
  Check,
  ChevronDown,
  ChevronRight,
  Coffee,
  Cookie,
  Dumbbell,
  Flame,
  HeartHandshake,
  Moon,
  Pencil,
  Plus,
  Sun,
  Trash2,
  X,
} from 'lucide-react'
import type {
  ExerciseEntry,
  FoodEntry,
  HealthTargets,
  MealType,
  SleepEntry,
  TabId,
  TherapyEntry,
  TherapyMood,
} from '../../core/types'
import { formatSleepDuration } from '../sleep/useSleepLog'
import DateSwitcher from './DateSwitcher'
import FoodImpactDetail from './FoodImpactDetail'

const MEALS: { id: MealType; icon: typeof Sun }[] = [
  { id: 'Breakfast', icon: Coffee },
  { id: 'Lunch', icon: Sun },
  { id: 'Dinner', icon: Moon },
  { id: 'Meryenda', icon: Cookie },
]

const GOOD = 'bg-emerald-50 text-emerald-700'
const WARN = 'bg-rose-50 text-rose-700'
const SUGAR = 'bg-amber-50 text-amber-800'
const ENERGY = 'bg-orange-50 text-orange-700'
const TAG_STYLE: Record<string, string> = {
  'High Protein': GOOD,
  'Good Protein': GOOD,
  'Lean Protein': GOOD,
  'High Fiber': 'bg-teal-50 text-teal-700',
  'Whole Grain': 'bg-teal-50 text-teal-700',
  'Vegetable Rich': 'bg-lime-50 text-lime-700',
  'Low Calorie': 'bg-sky-50 text-sky-700',
  'High Sodium': WARN,
  'High Sugar': SUGAR,
  'Added Sugar': SUGAR,
  'High Fat': ENERGY,
  'Energy Dense': ENERGY,
}

const round1 = (n: number) => Math.round(n * 10) / 10

const MOOD_EMOJI: Record<TherapyMood, string> = {
  Great: '😄',
  Good: '🙂',
  Okay: '😐',
  Low: '😔',
  Stressed: '😣',
}

function ProgressRing({ consumed, target }: { consumed: number; target: number }) {
  const r = 54
  const c = 2 * Math.PI * r
  const ratio = target > 0 ? consumed / target : 0
  const over = consumed > target
  const dash = Math.min(ratio, 1) * c
  const remaining = Math.round(target - consumed)
  return (
    <div className="relative h-40 w-40 shrink-0">
      <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90" role="img" aria-label={`${Math.round(ratio * 100)}% of calorie target`}>
        <circle cx="64" cy="64" r={r} fill="none" strokeWidth="12" className="stroke-slate-100" />
        <circle
          cx="64"
          cy="64"
          r={r}
          fill="none"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={`${dash} ${c}`}
          className={`transition-all duration-500 ${over ? 'stroke-rose-500' : 'stroke-emerald-500'}`}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <div className={`text-2xl font-bold ${over ? 'text-rose-600' : 'text-slate-900'}`}>{Math.abs(remaining)}</div>
        <div className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
          kcal {over ? 'over' : 'left'}
        </div>
      </div>
    </div>
  )
}

function Bar({ label, value, target, unit, limit }: { label: string; value: number; target: number; unit: string; limit?: boolean }) {
  const pct = target > 0 ? (value / target) * 100 : 0
  const over = pct > 100
  // Sodium is a ceiling; macros are goals, so exceeding them is only a soft warning.
  const color = over ? (limit ? 'bg-rose-500' : 'bg-amber-500') : 'bg-emerald-500'
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between text-sm">
        <span className="font-medium text-slate-700">{label}</span>
        <span className={over && limit ? 'font-semibold text-rose-600' : 'text-slate-600'}>
          {round1(value)} / {target} {unit}
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${Math.min(pct, 100)}%` }} />
      </div>
    </div>
  )
}

function EditServing({ entry, onApply, onCancel }: { entry: FoodEntry; onApply: (factor: number) => void; onCancel: () => void }) {
  const [custom, setCustom] = useState('')
  const customNum = Number(custom)
  return (
    <div className="mt-2 space-y-2 rounded-xl bg-slate-50 p-3">
      <div className="text-xs text-slate-600">
        Change the amount eaten (relative to the current <strong>{entry.servingSize}</strong>):
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {[0.5, 1.5, 2].map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => onApply(f)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1 text-sm font-semibold text-slate-700 hover:bg-slate-100"
          >
            ×{f}
          </button>
        ))}
        <input
          type="number"
          min="0.1"
          step="0.1"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
          placeholder="Custom ×"
          aria-label="Custom multiplier"
          className="w-24 rounded-lg border border-slate-300 bg-white px-2 py-1 text-sm"
        />
        <button
          type="button"
          disabled={!(customNum > 0)}
          onClick={() => onApply(customNum)}
          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-sm font-semibold text-white disabled:opacity-50"
        >
          <Check size={14} /> Apply
        </button>
        <button type="button" onClick={onCancel} className="inline-flex items-center gap-1 px-2 py-1 text-sm text-slate-500 hover:text-slate-800">
          <X size={14} /> Cancel
        </button>
      </div>
    </div>
  )
}

export default function DashboardPage({
  targets,
  entries,
  exerciseLogs = [],
  sleepLogs = [],
  therapyLogs = [],
  date,
  onDateChange,
  onScale,
  onRemove,
  onLogMeal,
  onNavigate,
}: {
  targets: HealthTargets
  entries: FoodEntry[]
  exerciseLogs?: ExerciseEntry[]
  sleepLogs?: SleepEntry[]
  therapyLogs?: TherapyEntry[]
  date: string
  onDateChange: (d: string) => void
  onScale: (id: string, factor: number) => void
  onRemove: (id: string) => void
  onLogMeal: () => void
  onNavigate?: (tab: TabId) => void
}) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [inspectedId, setInspectedId] = useState<string | null>(null)
  const dayEntries = useMemo(() => entries.filter((e) => e.date === date), [entries, date])
  const totals = useMemo(
    () =>
      dayEntries.reduce(
        (t, e) => ({
          calories: t.calories + e.calories,
          protein: t.protein + e.protein,
          carbs: t.carbs + e.carbs,
          fat: t.fat + e.fat,
          sodium: t.sodium + e.sodium,
        }),
        { calories: 0, protein: 0, carbs: 0, fat: 0, sodium: 0 },
      ),
    [dayEntries],
  )

  const dayExercise = useMemo(() => exerciseLogs.filter((e) => e.date === date), [exerciseLogs, date])
  const exerciseMinutes = useMemo(() => dayExercise.reduce((s, e) => s + e.durationMinutes, 0), [dayExercise])
  const caloriesBurned = useMemo(() => dayExercise.reduce((s, e) => s + e.caloriesBurned, 0), [dayExercise])

  const daySleep = useMemo(() => sleepLogs.filter((e) => e.date === date), [sleepLogs, date])
  const sleepHours = useMemo(
    () => Math.round(daySleep.reduce((s, e) => s + e.durationHours, 0) * 100) / 100,
    [daySleep],
  )
  const sleepQuality = useMemo(() => {
    if (daySleep.length === 0) return null
    return Math.round((daySleep.reduce((s, e) => s + e.quality, 0) / daySleep.length) * 10) / 10
  }, [daySleep])

  const dayTherapy = useMemo(
    () =>
      therapyLogs
        .filter((e) => e.date === date)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [therapyLogs, date],
  )
  const latestMood = dayTherapy[0]?.mood ?? null
  const avgStress = useMemo(() => {
    if (dayTherapy.length === 0) return null
    return Math.round((dayTherapy.reduce((s, e) => s + e.stressLevel, 0) / dayTherapy.length) * 10) / 10
  }, [dayTherapy])

  const foodIn = Math.round(totals.calories)
  const adjustedTarget = targets.calorieTarget + caloriesBurned
  const netCalories = foodIn - caloriesBurned
  const sleepOnTarget = sleepHours >= 7 && sleepHours <= 9

  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-16">
      <header className="space-y-3">
        <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
        <DateSwitcher date={date} onChange={onDateChange} />
      </header>

      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex flex-col items-center gap-6 sm:flex-row">
          <div className="flex flex-col items-center gap-3">
            <ProgressRing consumed={foodIn} target={adjustedTarget} />
            <div className="flex flex-wrap items-center justify-center gap-1.5 rounded-xl bg-slate-50 px-3 py-2 text-center text-xs">
              <div>
                <span className="text-slate-500">Food In</span>{' '}
                <strong className="text-slate-900">{foodIn}</strong>
              </div>
              <span className="text-slate-400">−</span>
              <div>
                <span className="text-slate-500">Exercise</span>{' '}
                <strong className="text-emerald-700">{caloriesBurned}</strong>
              </div>
              <span className="text-slate-400">=</span>
              <div>
                <span className="text-slate-500">Net</span>{' '}
                <strong className={netCalories > targets.calorieTarget ? 'text-rose-600' : 'text-slate-900'}>
                  {netCalories} kcal
                </strong>
              </div>
            </div>
          </div>
          <div className="w-full flex-1 space-y-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex flex-wrap items-baseline gap-1.5">
                <span className="text-2xl font-bold text-slate-900">{foodIn}</span>
                <span className="text-sm text-slate-500">/ {adjustedTarget} kcal</span>
                {caloriesBurned > 0 && (
                  <span
                    title={`Base target ${targets.calorieTarget} kcal + ${caloriesBurned} kcal exercise burned`}
                    className="inline-flex items-center gap-0.5 rounded-full bg-orange-50 px-2 py-0.5 text-[11px] font-semibold text-orange-700"
                  >
                    <Flame size={11} /> +{caloriesBurned} burn
                  </span>
                )}
              </div>
              {foodIn > adjustedTarget ? (
                <span className="rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
                  {Math.round(foodIn - adjustedTarget)} kcal over target
                </span>
              ) : (
                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                  {Math.round(adjustedTarget - foodIn)} kcal remaining
                </span>
              )}
            </div>
            <Bar label="Protein" value={totals.protein} target={targets.proteinG} unit="g" />
            <Bar label="Carbs" value={totals.carbs} target={targets.carbsG} unit="g" />
            <Bar label="Fat" value={totals.fat} target={targets.fatG} unit="g" />
            <Bar label="Sodium" value={totals.sodium} target={targets.sodiumMg} unit="mg" limit />
          </div>
        </div>
      </section>

      {/* Today's Holistic Pulse */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Today&apos;s Holistic Pulse
          </h2>
          <span className="text-xs text-slate-400">Tap a card to log or inspect</span>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {/* Exercise Pulse */}
          <button
            type="button"
            onClick={() => onNavigate?.('exercise')}
            className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-4 text-left shadow-sm transition hover:border-emerald-300 hover:bg-emerald-50/30"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-700">
                <Dumbbell size={14} /> Exercise
              </div>
              {dayExercise.length > 0 ? (
                <>
                  <div className="text-lg font-bold text-slate-900">
                    {exerciseMinutes} min <span className="text-sm font-medium text-orange-600">· {caloriesBurned} kcal</span>
                  </div>
                  <p className="truncate text-xs text-slate-500">
                    {dayExercise.length} {dayExercise.length === 1 ? 'workout' : 'workouts'} logged
                  </p>
                </>
              ) : (
                <>
                  <div className="text-sm font-semibold text-slate-700">No workouts yet</div>
                  <p className="text-xs text-slate-500">Tap to log activity</p>
                </>
              )}
            </div>
            <ChevronRight size={16} className="shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-emerald-600" />
          </button>

          {/* Sleep Pulse */}
          <button
            type="button"
            onClick={() => onNavigate?.('sleep')}
            className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-4 text-left shadow-sm transition hover:border-indigo-300 hover:bg-indigo-50/30"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-indigo-700">
                <Moon size={14} /> Sleep
              </div>
              {daySleep.length > 0 ? (
                <>
                  <div className="flex items-baseline gap-1.5 text-lg font-bold text-slate-900">
                    <span>{formatSleepDuration(sleepHours)}</span>
                    {sleepQuality !== null && (
                      <span className="text-xs font-semibold text-amber-600">· {sleepQuality}★</span>
                    )}
                  </div>
                  <p className={`text-xs font-medium ${sleepOnTarget ? 'text-emerald-600' : 'text-amber-600'}`}>
                    {sleepOnTarget ? 'On target (7–9h)' : sleepHours < 7 ? 'Below 7h target' : 'Above 9h target'}
                  </p>
                </>
              ) : (
                <>
                  <div className="text-sm font-semibold text-slate-700">No sleep logged</div>
                  <p className="text-xs text-slate-500">Tap to log rest</p>
                </>
              )}
            </div>
            <ChevronRight size={16} className="shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-indigo-600" />
          </button>

          {/* Mood / Stress Pulse */}
          <button
            type="button"
            onClick={() => onNavigate?.('therapy')}
            className="group flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-white p-4 text-left shadow-sm transition hover:border-teal-300 hover:bg-teal-50/30"
          >
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-teal-700">
                <HeartHandshake size={14} /> Mood &amp; Stress
              </div>
              {latestMood && avgStress !== null ? (
                <>
                  <div className="flex items-center gap-1.5 text-lg font-bold text-slate-900">
                    <span>{MOOD_EMOJI[latestMood]}</span>
                    <span>{latestMood}</span>
                  </div>
                  <p className={`text-xs font-medium ${avgStress >= 4 ? 'text-rose-600' : 'text-slate-500'}`}>
                    Stress {avgStress}/5 · {dayTherapy.length} {dayTherapy.length === 1 ? 'check-in' : 'check-ins'}
                  </p>
                </>
              ) : (
                <>
                  <div className="text-sm font-semibold text-slate-700">No check-in yet</div>
                  <p className="text-xs text-slate-500">Tap to check in or breathe</p>
                </>
              )}
            </div>
            <ChevronRight size={16} className="shrink-0 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-teal-600" />
          </button>
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold text-slate-900">Meal Timeline</h2>
        {dayEntries.length === 0 && (
          <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/50 p-5 text-center sm:flex-row sm:text-left">
            <div>
              <div className="font-semibold text-slate-900">No meals logged for this day yet</div>
              <p className="text-sm text-slate-600">
                Start tracking your rice, ulam, or meryenda to see live calorie, macro, and sodium progress.
              </p>
            </div>
            <button
              type="button"
              onClick={onLogMeal}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Plus size={16} /> Log First Meal
            </button>
          </div>
        )}
        {MEALS.map(({ id, icon: Icon }) => {
          const items = dayEntries.filter((e) => e.mealType === id)
          const kcal = items.reduce((s, e) => s + e.calories, 0)
          return (
            <div key={id} className="rounded-2xl bg-white p-4 shadow-sm">
              <div className="mb-2 flex items-center justify-between">
                <h3 className="flex items-center gap-2 font-semibold text-slate-800">
                  <Icon size={18} className="text-emerald-600" /> {id}
                </h3>
                <span className="text-sm text-slate-500">{kcal} kcal</span>
              </div>
              {items.length === 0 ? (
                <p className="text-sm text-slate-400">Nothing logged.</p>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {items.map((e) => (
                    <li key={e.id} className="py-3">
                      <div className="flex items-start justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setInspectedId(inspectedId === e.id ? null : e.id)}
                          aria-expanded={inspectedId === e.id}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex items-center gap-1.5 font-medium text-slate-900">
                            <span className="truncate">{e.name}</span>
                            <ChevronDown
                              size={14}
                              className={`shrink-0 text-slate-400 transition-transform ${inspectedId === e.id ? 'rotate-180 text-emerald-600' : ''}`}
                            />
                          </div>
                          <div className="text-xs text-slate-500">
                            {e.servingSize} · P {e.protein}g · C {e.carbs}g · F {e.fat}g · Na {e.sodium}mg
                          </div>
                          {e.healthTags.length > 0 && (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {e.healthTags.map((t) => (
                                <span key={t} className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${TAG_STYLE[t] ?? 'bg-slate-100 text-slate-600'}`}>
                                  {t}
                                </span>
                              ))}
                            </div>
                          )}
                        </button>
                        <div className="flex shrink-0 items-center gap-1">
                          <span className="mr-2 text-sm font-semibold text-slate-900">{e.calories} kcal</span>
                          <button
                            type="button"
                            aria-label={`Edit serving of ${e.name}`}
                            title="Edit serving"
                            onClick={() => setEditingId(editingId === e.id ? null : e.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                          >
                            <Pencil size={16} />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${e.name}`}
                            title="Delete"
                            onClick={() => onRemove(e.id)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                      {inspectedId === e.id && <FoodImpactDetail entry={e} dailySodiumLimit={targets.sodiumMg} />}
                      {editingId === e.id && (
                        <EditServing
                          entry={e}
                          onCancel={() => setEditingId(null)}
                          onApply={(f) => {
                            onScale(e.id, f)
                            setEditingId(null)
                          }}
                        />
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </section>

      <button
        type="button"
        onClick={onLogMeal}
        className="fixed bottom-20 right-4 z-20 inline-flex items-center gap-2 rounded-full bg-emerald-600 px-5 py-3 font-semibold text-white shadow-lg hover:bg-emerald-700 md:bottom-8 md:right-8"
      >
        <Plus size={20} /> Log Meal
      </button>
    </div>
  )
}

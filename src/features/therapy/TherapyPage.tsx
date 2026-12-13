import { useMemo, useState } from 'react'
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Activity,
  BookHeart,
  Check,
  HeartHandshake,
  Pencil,
  Plus,
  Smile,
  Trash2,
  Wind,
  X,
} from 'lucide-react'
import type { StressLevel, TherapyEntry, TherapyMood } from '../../core/types'
import { DateSwitcher, shiftDate } from '../food'
import BreathingTimer from './BreathingTimer'
import type { NewTherapyEntry, TherapyEntryUpdate } from './useTherapyLog'

const MOOD_OPTIONS: ReadonlyArray<{
  value: TherapyMood
  emoji: string
  score: number
  badgeCls: string
  activeCls: string
}> = [
  {
    value: 'Great',
    emoji: '😄',
    score: 5,
    badgeCls: 'bg-emerald-100 text-emerald-800',
    activeCls: 'border-emerald-500 bg-emerald-50 text-emerald-800',
  },
  {
    value: 'Good',
    emoji: '🙂',
    score: 4,
    badgeCls: 'bg-teal-100 text-teal-800',
    activeCls: 'border-teal-500 bg-teal-50 text-teal-800',
  },
  {
    value: 'Okay',
    emoji: '😐',
    score: 3,
    badgeCls: 'bg-amber-100 text-amber-800',
    activeCls: 'border-amber-500 bg-amber-50 text-amber-800',
  },
  {
    value: 'Low',
    emoji: '😔',
    score: 2,
    badgeCls: 'bg-sky-100 text-sky-800',
    activeCls: 'border-sky-500 bg-sky-50 text-sky-800',
  },
  {
    value: 'Stressed',
    emoji: '😣',
    score: 1,
    badgeCls: 'bg-rose-100 text-rose-800',
    activeCls: 'border-rose-500 bg-rose-50 text-rose-800',
  },
]

const STRESS_OPTIONS: ReadonlyArray<{ value: StressLevel; label: string; activeCls: string }> = [
  { value: 1, label: 'Calm', activeCls: 'border-emerald-500 bg-emerald-50 text-emerald-800' },
  { value: 2, label: 'Mild', activeCls: 'border-teal-500 bg-teal-50 text-teal-800' },
  { value: 3, label: 'Moderate', activeCls: 'border-amber-500 bg-amber-50 text-amber-800' },
  { value: 4, label: 'High', activeCls: 'border-orange-500 bg-orange-50 text-orange-800' },
  { value: 5, label: 'Overwhelmed', activeCls: 'border-rose-500 bg-rose-50 text-rose-800' },
]

const TRIGGER_TAGS: ReadonlyArray<string> = [
  'Work/Acads',
  'Lack of Sleep',
  'Cravings/Stress Eating',
  'Finances',
  'Relationships',
  'Rested',
  'Commute/Traffic',
  'Family',
  'Health/Fatigue',
  'Social Media',
]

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

function getMoodMeta(mood: TherapyMood) {
  return MOOD_OPTIONS.find((m) => m.value === mood) ?? MOOD_OPTIONS[2]
}

function getStressMeta(level: number) {
  const clamped = Math.min(5, Math.max(1, Math.round(level))) as StressLevel
  return STRESS_OPTIONS.find((s) => s.value === clamped) ?? STRESS_OPTIONS[2]
}

export default function TherapyPage({
  entries,
  date,
  onDateChange,
  onAdd,
  onUpdate,
  onRemove,
}: {
  entries: TherapyEntry[]
  date: string
  onDateChange: (d: string) => void
  onAdd: (entry: NewTherapyEntry) => void
  onUpdate: (id: string, patch: TherapyEntryUpdate) => void
  onRemove: (id: string) => void
}) {
  // Check-in form state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [mood, setMood] = useState<TherapyMood>('Good')
  const [stressLevel, setStressLevel] = useState<StressLevel>(2)
  const [triggers, setTriggers] = useState<string[]>([])
  const [gratitudeOrNote, setGratitudeOrNote] = useState('')
  const [breathingMinutes, setBreathingMinutes] = useState<string>('')
  const [savedBanner, setSavedBanner] = useState<string | null>(null)

  const dayEntries = useMemo(
    () =>
      entries
        .filter((e) => e.date === date)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [entries, date],
  )

  const latestDayEntry = dayEntries[0] ?? null
  const dailyAvgStress = useMemo(() => {
    if (dayEntries.length === 0) return null
    const avg = dayEntries.reduce((sum, e) => sum + e.stressLevel, 0) / dayEntries.length
    return Math.round(avg * 10) / 10
  }, [dayEntries])

  const dailyBreathingMins = useMemo(() => {
    const sum = dayEntries.reduce((acc, e) => acc + (e.completedBreathingMinutes ?? 0), 0)
    return Math.round(sum * 10) / 10
  }, [dayEntries])

  const weekData = useMemo(() => {
    const days: string[] = []
    for (let i = 6; i >= 0; i -= 1) {
      days.push(shiftDate(date, -i))
    }

    const byDate = new Map<string, { stressSum: number; moodSum: number; count: number }>()
    for (const e of entries) {
      const cur = byDate.get(e.date) ?? { stressSum: 0, moodSum: 0, count: 0 }
      cur.stressSum += e.stressLevel
      cur.moodSum += getMoodMeta(e.mood).score
      cur.count += 1
      byDate.set(e.date, cur)
    }

    return days.map((d) => {
      const agg = byDate.get(d)
      return {
        date: d,
        label: dayChartLabel(d),
        stress: agg && agg.count > 0 ? Math.round((agg.stressSum / agg.count) * 10) / 10 : 0,
        moodScore: agg && agg.count > 0 ? Math.round((agg.moodSum / agg.count) * 10) / 10 : null,
        logged: Boolean(agg && agg.count > 0),
      }
    })
  }, [entries, date])

  const weekStats = useMemo(() => {
    const weekDateSet = new Set(weekData.map((d) => d.date))
    const weekEntries = entries.filter((e) => weekDateSet.has(e.date))
    const loggedDays = weekData.filter((d) => d.logged)
    const avgStress =
      loggedDays.length > 0
        ? Math.round((loggedDays.reduce((s, d) => s + d.stress, 0) / loggedDays.length) * 10) / 10
        : 0
    const totalBreathing = Math.round(
      weekEntries.reduce((s, e) => s + (e.completedBreathingMinutes ?? 0), 0) * 10,
    ) / 10

    const triggerCounts = new Map<string, number>()
    for (const e of weekEntries) {
      for (const t of e.triggers) {
        triggerCounts.set(t, (triggerCounts.get(t) ?? 0) + 1)
      }
    }
    const topTriggers = Array.from(triggerCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)

    return {
      loggedDaysCount: loggedDays.length,
      avgStress,
      totalBreathing,
      topTriggers,
    }
  }, [weekData, entries])

  const toggleTrigger = (tag: string) => {
    setTriggers((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]))
  }

  const resetForm = () => {
    setEditingId(null)
    setMood('Good')
    setStressLevel(2)
    setTriggers([])
    setGratitudeOrNote('')
    setBreathingMinutes('')
  }

  const startEdit = (entry: TherapyEntry) => {
    setEditingId(entry.id)
    setMood(entry.mood)
    setStressLevel(entry.stressLevel)
    setTriggers(entry.triggers)
    setGratitudeOrNote(entry.gratitudeOrNote ?? '')
    setBreathingMinutes(entry.completedBreathingMinutes ? String(entry.completedBreathingMinutes) : '')
    setSavedBanner(null)
  }

  const handleLogBreathingSession = (minutes: number, patternName: string) => {
    onAdd({
      date,
      mood: 'Good',
      stressLevel: 2,
      triggers: ['Rested'],
      gratitudeOrNote: `Completed ${minutes} min of ${patternName}.`,
      completedBreathingMinutes: minutes,
    })
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const parsedBreathing = Number(breathingMinutes)
    const validBreathing =
      breathingMinutes.trim() && Number.isFinite(parsedBreathing) && parsedBreathing > 0
        ? Math.round(parsedBreathing * 10) / 10
        : undefined

    if (editingId) {
      onUpdate(editingId, {
        date,
        mood,
        stressLevel,
        triggers,
        gratitudeOrNote: gratitudeOrNote.trim() || undefined,
        completedBreathingMinutes: validBreathing ?? 0,
      })
      setSavedBanner(`Updated check-in (${mood} · Stress ${stressLevel}/5).`)
    } else {
      onAdd({
        date,
        mood,
        stressLevel,
        triggers,
        gratitudeOrNote: gratitudeOrNote.trim() || undefined,
        completedBreathingMinutes: validBreathing,
      })
      setSavedBanner(`Saved wellness check-in (${mood} · Stress ${stressLevel}/5).`)
    }
    resetForm()
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="space-y-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <HeartHandshake size={24} className="text-teal-600" /> Therapy &amp; Mental Wellness
          </h1>
          <p className="text-sm text-slate-600">
            Check in with your mood and stress, practice guided breathing, and keep a private reflection journal.
          </p>
        </div>
        <DateSwitcher date={date} onChange={onDateChange} />
      </header>

      {/* Daily Summary Cards */}
      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
            <span>Mood Check-In</span>
            <Smile size={16} className="text-emerald-600" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            {latestDayEntry ? (
              <>
                <span className="text-2xl">{getMoodMeta(latestDayEntry.mood).emoji}</span>
                <span className="text-2xl font-bold text-slate-900">{latestDayEntry.mood}</span>
              </>
            ) : (
              <span className="text-2xl font-bold text-slate-400">—</span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {dayEntries.length === 0
              ? 'No check-in logged on this date'
              : `${dayEntries.length} ${dayEntries.length === 1 ? 'check-in' : 'check-ins'} on ${shortDate(date)}`}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
            <span>Stress Level</span>
            <Activity size={16} className="text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            {dailyAvgStress !== null ? (
              <>
                <span className="text-3xl font-bold text-slate-900">{dailyAvgStress}</span>
                <span className="text-sm text-slate-500">/ 5</span>
                <span className="text-xs font-semibold text-slate-600">
                  ({getStressMeta(dailyAvgStress).label})
                </span>
              </>
            ) : (
              <span className="text-3xl font-bold text-slate-400">—</span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {weekStats.loggedDaysCount > 0
              ? `7-day avg: ${weekStats.avgStress}/5`
              : '1 = Calm · 5 = Overwhelmed'}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
            <span>Mindful Breathing</span>
            <Wind size={16} className="text-teal-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-3xl font-bold text-slate-900">{dailyBreathingMins}</span>
            <span className="text-sm text-slate-500">min</span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            7-day total: {weekStats.totalBreathing} min
          </p>
        </div>
      </section>

      {/* Guided Breathing Timer */}
      <BreathingTimer onLogSession={handleLogBreathingSession} />

      {/* Mood, Stress & Reflection Journal Form */}
      <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <BookHeart size={18} className="text-emerald-600" />
              {editingId ? 'Edit Wellness Check-In' : 'Quick Check-In & Reflection Journal'}
            </h2>
            <p className="text-xs text-slate-500">
              Private to your device &amp; account. Notice patterns between stress, sleep, and cravings.
            </p>
          </div>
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

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Mood selector */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">How are you feeling?</span>
            <div className="grid grid-cols-5 gap-2">
              {MOOD_OPTIONS.map((opt) => {
                const selected = mood === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setMood(opt.value)}
                    aria-pressed={selected}
                    className={`flex flex-col items-center gap-0.5 rounded-xl border px-2 py-2 text-center transition ${
                      selected
                        ? `${opt.activeCls} ring-1 ring-current`
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-xl leading-none">{opt.emoji}</span>
                    <span className="text-xs font-semibold">{opt.value}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* 1-5 Stress Level */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">Stress Level (1–5)</span>
            <div className="grid grid-cols-5 gap-2">
              {STRESS_OPTIONS.map((opt) => {
                const selected = stressLevel === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setStressLevel(opt.value)}
                    aria-pressed={selected}
                    className={`flex flex-col items-center gap-0.5 rounded-xl border px-2 py-2 text-center transition ${
                      selected
                        ? `${opt.activeCls} ring-1 ring-current`
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-sm font-bold">{opt.value}</span>
                    <span className="hidden text-[11px] sm:inline">{opt.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Trigger Tags */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">Influences &amp; Triggers</span>
            <div className="flex flex-wrap gap-1.5">
              {TRIGGER_TAGS.map((tag) => {
                const active = triggers.includes(tag)
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTrigger(tag)}
                    aria-pressed={active}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      active
                        ? 'border-teal-600 bg-teal-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {tag}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Reflection / Gratitude Journal + optional breathing mins */}
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-xs font-medium text-slate-700 sm:col-span-2">
              <span className="mb-1 block">Gratitude or Private Reflection (optional)</span>
              <textarea
                rows={3}
                value={gratitudeOrNote}
                onChange={(e) => setGratitudeOrNote(e.target.value)}
                placeholder="What's one thing you're grateful for today, or what's weighing on your mind?"
                className={inputCls}
              />
            </label>

            <label className="block text-xs font-medium text-slate-700">
              <span className="mb-1 block">Breathing Minutes (optional)</span>
              <input
                type="number"
                step="0.5"
                min={0}
                max={120}
                value={breathingMinutes}
                onChange={(e) => setBreathingMinutes(e.target.value)}
                placeholder="e.g. 5"
                className={inputCls}
              />
              <span className="mt-1 block text-[11px] font-normal text-slate-400">
                Or use the timer above to log automatically.
              </span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              {editingId ? <Check size={16} /> : <Plus size={16} />}
              {editingId ? 'Save Changes' : 'Save Check-In'}
            </button>

            {savedBanner && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <Check size={14} /> {savedBanner}
              </span>
            )}
          </div>
        </form>
      </section>

      {/* Daily Check-Ins & Reflections */}
      <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Check-Ins &amp; Journal · {shortDate(date)}
          </h2>
          <span className="text-xs text-slate-500">
            {dayEntries.length} {dayEntries.length === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        {dayEntries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
            No check-ins for {shortDate(date)} yet. Take a minute to breathe or log how you feel above.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {dayEntries.map((entry) => {
              const moodMeta = getMoodMeta(entry.mood)
              const stressMeta = getStressMeta(entry.stressLevel)
              return (
                <li
                  key={entry.id}
                  className={`flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between ${
                    editingId === entry.id ? 'rounded-xl bg-teal-50/50 px-3' : ''
                  }`}
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${moodMeta.badgeCls}`}
                      >
                        {moodMeta.emoji} {entry.mood}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        Stress {entry.stressLevel}/5 · {stressMeta.label}
                      </span>
                      {entry.completedBreathingMinutes !== undefined && entry.completedBreathingMinutes > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-700">
                          <Wind size={12} /> {entry.completedBreathingMinutes}m breathing
                        </span>
                      )}
                    </div>

                    {entry.triggers.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {entry.triggers.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {entry.gratitudeOrNote && (
                      <p className="whitespace-pre-wrap text-sm text-slate-700">{entry.gratitudeOrNote}</p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEdit(entry)}
                      aria-label={`Edit ${entry.mood} check-in`}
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
                      aria-label={`Delete ${entry.mood} check-in`}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 size={13} /> Delete
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {/* 7-Day Mood & Stress Summary */}
      <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            7-Day Mood &amp; Stress Summary · ending {shortDate(date)}
          </h2>
          <p className="text-xs text-slate-500">
            Bars show daily average stress (1–5); teal line shows mood score (1 = Stressed → 5 = Great).
          </p>
        </div>

        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={weekData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, 5]} ticks={[1, 2, 3, 4, 5]} tick={{ fontSize: 11 }} />
              <Tooltip
                formatter={(value, name) => {
                  if (name === 'Stress Level') return [`${value} / 5`, 'Avg Stress']
                  return [`${value} / 5`, 'Mood Score']
                }}
              />
              <Legend />
              <Bar dataKey="stress" name="Stress Level" radius={[6, 6, 0, 0]}>
                {weekData.map((d) => (
                  <Cell
                    key={d.date}
                    fill={
                      !d.logged
                        ? '#e2e8f0'
                        : d.stress >= 4
                          ? '#f43f5e'
                          : d.stress >= 3
                            ? '#fbbf24'
                            : '#94a3b8'
                    }
                  />
                ))}
              </Bar>
              <Line
                type="monotone"
                dataKey="moodScore"
                name="Mood Score"
                stroke="#0d9488"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#0d9488' }}
                connectNulls
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 p-2.5 text-center">
            <div className="text-[11px] uppercase tracking-wide text-slate-500">Check-In Days</div>
            <div className="text-lg font-semibold text-slate-900">{weekStats.loggedDaysCount}/7</div>
          </div>
          <div className="rounded-xl bg-slate-50 p-2.5 text-center">
            <div className="text-[11px] uppercase tracking-wide text-slate-500">Avg Stress</div>
            <div className="text-lg font-semibold text-slate-900">
              {weekStats.loggedDaysCount > 0 ? `${weekStats.avgStress}/5` : '—'}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-2.5 text-center">
            <div className="text-[11px] uppercase tracking-wide text-slate-500">Breathing Total</div>
            <div className="text-lg font-semibold text-slate-900">{weekStats.totalBreathing} min</div>
          </div>
        </div>

        {weekStats.topTriggers.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs">
            <span className="font-semibold text-slate-600">Top 7-day influences:</span>
            {weekStats.topTriggers.map(([tag, count]) => (
              <span
                key={tag}
                className="rounded-full bg-slate-100 px-2.5 py-0.5 font-medium text-slate-700"
              >
                {tag} ({count})
              </span>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

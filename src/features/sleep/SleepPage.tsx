import { useMemo, useState } from 'react'
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  BedDouble,
  Check,
  Clock,
  Moon,
  Pencil,
  Plus,
  Sparkles,
  Star,
  Sun,
  Trash2,
  X,
} from 'lucide-react'
import type { SleepEntry, SleepQuality } from '../../core/types'
import { DateSwitcher, shiftDate } from '../food'
import {
  calculateSleepDurationHours,
  formatSleepDuration,
  type NewSleepEntry,
  type SleepEntryUpdate,
} from './useSleepLog'

const TARGET_MIN_HOURS = 7
const TARGET_MAX_HOURS = 9

const QUALITY_OPTIONS: ReadonlyArray<{
  value: SleepQuality
  emoji: string
  label: string
  activeCls: string
}> = [
  { value: 1, emoji: '😫', label: 'Poor', activeCls: 'border-rose-400 bg-rose-50 text-rose-800' },
  { value: 2, emoji: '😴', label: 'Restless', activeCls: 'border-amber-400 bg-amber-50 text-amber-800' },
  { value: 3, emoji: '😐', label: 'Fair', activeCls: 'border-yellow-400 bg-yellow-50 text-yellow-800' },
  { value: 4, emoji: '🙂', label: 'Good', activeCls: 'border-emerald-400 bg-emerald-50 text-emerald-800' },
  { value: 5, emoji: '✨', label: 'Refreshed', activeCls: 'border-indigo-400 bg-indigo-50 text-indigo-800' },
]

const SLEEP_FACTOR_TAGS: ReadonlyArray<string> = [
  'Refreshed',
  'Late Caffeine',
  'Screen Time',
  'Woke Up Tired',
  'Power Nap',
  'Interrupted',
  'Late Meal',
  'Stress / Overthinking',
  'Cool Room',
  'Consistent Schedule',
]

const QUICK_SCHEDULES: ReadonlyArray<{
  label: string
  bedtime: string
  wakeTime: string
  tags?: string[]
}> = [
  { label: '10:30 PM – 6:30 AM (8h)', bedtime: '22:30', wakeTime: '06:30' },
  { label: '11:15 PM – 6:45 AM (7.5h)', bedtime: '23:15', wakeTime: '06:45' },
  { label: '12:00 AM – 7:00 AM (7h)', bedtime: '00:00', wakeTime: '07:00' },
  { label: 'Power Nap (30m)', bedtime: '14:00', wakeTime: '14:30', tags: ['Power Nap'] },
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

function formatClock12h(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(':')
  const h = Number(hStr)
  const m = Number(mStr)
  if (!Number.isFinite(h) || !Number.isFinite(m)) return hhmm
  const suffix = h >= 12 ? 'PM' : 'AM'
  const hour12 = h % 12 === 0 ? 12 : h % 12
  return `${hour12}:${String(m).padStart(2, '0')} ${suffix}`
}

function getSleepStatus(totalHours: number): {
  label: string
  cls: string
  hint: string
} {
  if (totalHours <= 0) {
    return {
      label: 'No log yet',
      cls: 'bg-slate-100 text-slate-600',
      hint: 'Adult target: 7–9 hours per day',
    }
  }
  if (totalHours < 6) {
    return {
      label: 'Sleep Debt',
      cls: 'bg-rose-100 text-rose-800',
      hint: `${formatSleepDuration(TARGET_MIN_HOURS - totalHours)} below the 7h minimum`,
    }
  }
  if (totalHours < TARGET_MIN_HOURS) {
    return {
      label: 'Slightly Short',
      cls: 'bg-amber-100 text-amber-800',
      hint: `${formatSleepDuration(TARGET_MIN_HOURS - totalHours)} shy of 7–9h target`,
    }
  }
  if (totalHours <= TARGET_MAX_HOURS) {
    return {
      label: 'Optimal (7–9h)',
      cls: 'bg-emerald-100 text-emerald-800',
      hint: 'Right inside the healthy adult range',
    }
  }
  return {
    label: 'Extended (>9h)',
    cls: 'bg-sky-100 text-sky-800',
    hint: `${formatSleepDuration(totalHours - TARGET_MAX_HOURS)} above 9h target`,
  }
}

function getQualityMeta(quality: number) {
  const rounded = Math.min(5, Math.max(1, Math.round(quality))) as SleepQuality
  return QUALITY_OPTIONS.find((q) => q.value === rounded) ?? QUALITY_OPTIONS[2]
}

export default function SleepPage({
  entries,
  date,
  onDateChange,
  onAdd,
  onUpdate,
  onRemove,
}: {
  entries: SleepEntry[]
  date: string
  onDateChange: (d: string) => void
  onAdd: (entry: NewSleepEntry) => void
  onUpdate: (id: string, patch: SleepEntryUpdate) => void
  onRemove: (id: string) => void
}) {
  // Form state
  const [editingId, setEditingId] = useState<string | null>(null)
  const [bedtime, setBedtime] = useState('23:15')
  const [wakeTime, setWakeTime] = useState('06:45')
  const [quality, setQuality] = useState<SleepQuality>(4)
  const [selectedTags, setSelectedTags] = useState<string[]>([])
  const [notes, setNotes] = useState('')
  const [savedBanner, setSavedBanner] = useState<string | null>(null)

  const computedDuration = useMemo(
    () => calculateSleepDurationHours(bedtime, wakeTime),
    [bedtime, wakeTime],
  )

  const dayEntries = useMemo(
    () =>
      entries
        .filter((e) => e.date === date)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [entries, date],
  )

  const dailyTotalHours = useMemo(
    () => Math.round(dayEntries.reduce((sum, e) => sum + e.durationHours, 0) * 100) / 100,
    [dayEntries],
  )

  const dailyAvgQuality = useMemo(() => {
    if (dayEntries.length === 0) return null
    const avg = dayEntries.reduce((sum, e) => sum + e.quality, 0) / dayEntries.length
    return Math.round(avg * 10) / 10
  }, [dayEntries])

  const dailyStatus = useMemo(() => getSleepStatus(dailyTotalHours), [dailyTotalHours])

  const weekData = useMemo(() => {
    const days: string[] = []
    for (let i = 6; i >= 0; i -= 1) {
      days.push(shiftDate(date, -i))
    }

    const byDate = new Map<string, { hours: number; qualitySum: number; count: number }>()
    for (const e of entries) {
      const cur = byDate.get(e.date) ?? { hours: 0, qualitySum: 0, count: 0 }
      cur.hours += e.durationHours
      cur.qualitySum += e.quality
      cur.count += 1
      byDate.set(e.date, cur)
    }

    return days.map((d) => {
      const agg = byDate.get(d)
      const hours = agg ? Math.round(agg.hours * 100) / 100 : 0
      const avgQuality = agg && agg.count > 0 ? Math.round((agg.qualitySum / agg.count) * 10) / 10 : null
      return {
        date: d,
        label: dayChartLabel(d),
        hours,
        quality: avgQuality,
        logged: Boolean(agg && agg.count > 0),
      }
    })
  }, [entries, date])

  const weekStats = useMemo(() => {
    const loggedDays = weekData.filter((d) => d.logged)
    const avgHours =
      loggedDays.length > 0
        ? Math.round((loggedDays.reduce((sum, d) => sum + d.hours, 0) / loggedDays.length) * 10) / 10
        : 0
    const avgQuality =
      loggedDays.length > 0
        ? Math.round(
            (loggedDays.reduce((sum, d) => sum + (d.quality ?? 0), 0) / loggedDays.length) * 10,
          ) / 10
        : 0
    const optimalDays = loggedDays.filter(
      (d) => d.hours >= TARGET_MIN_HOURS && d.hours <= TARGET_MAX_HOURS,
    ).length
    return {
      loggedCount: loggedDays.length,
      avgHours,
      avgQuality,
      optimalDays,
    }
  }, [weekData])

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
    )
  }

  const resetForm = () => {
    setEditingId(null)
    setBedtime('23:15')
    setWakeTime('06:45')
    setQuality(4)
    setSelectedTags([])
    setNotes('')
  }

  const startEdit = (entry: SleepEntry) => {
    setEditingId(entry.id)
    setBedtime(entry.bedtime)
    setWakeTime(entry.wakeTime)
    setQuality(entry.quality)
    setSelectedTags(entry.tags)
    setNotes(entry.notes ?? '')
    setSavedBanner(null)
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!bedtime || !wakeTime || computedDuration <= 0) return

    if (editingId) {
      onUpdate(editingId, {
        date,
        bedtime,
        wakeTime,
        durationHours: computedDuration,
        quality,
        tags: selectedTags,
        notes: notes.trim() || undefined,
      })
      setSavedBanner(`Updated sleep log (${formatSleepDuration(computedDuration)}).`)
    } else {
      onAdd({
        date,
        bedtime,
        wakeTime,
        durationHours: computedDuration,
        quality,
        tags: selectedTags,
        notes: notes.trim() || undefined,
      })
      setSavedBanner(`Logged ${formatSleepDuration(computedDuration)} of sleep for ${shortDate(date)}.`)
    }
    resetForm()
  }

  const canSubmit = Boolean(bedtime && wakeTime && computedDuration > 0)

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="space-y-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <Moon size={24} className="text-indigo-600" /> Sleep &amp; Recovery
          </h1>
          <p className="text-sm text-slate-600">
            Log your sleep by wake-up date, track quality against the 7–9h adult target, and spot recovery patterns.
          </p>
        </div>
        <DateSwitcher date={date} onChange={onDateChange} />
      </header>

      {/* Daily Summary Cards */}
      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
            <span>Sleep Duration</span>
            <BedDouble size={16} className="text-indigo-600" />
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className="text-3xl font-bold text-slate-900">
              {dailyTotalHours > 0 ? formatSleepDuration(dailyTotalHours) : '—'}
            </span>
            <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${dailyStatus.cls}`}>
              {dailyStatus.label}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">{dailyStatus.hint}</p>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
            <span>Sleep Quality</span>
            <Star size={16} className="text-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            {dailyAvgQuality !== null ? (
              <>
                <span className="text-3xl font-bold text-slate-900">{dailyAvgQuality}</span>
                <span className="text-sm text-slate-500">/ 5</span>
                <span className="text-sm font-medium text-slate-700">
                  {getQualityMeta(dailyAvgQuality).emoji} {getQualityMeta(dailyAvgQuality).label}
                </span>
              </>
            ) : (
              <span className="text-3xl font-bold text-slate-400">—</span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {dayEntries.length === 0
              ? 'Rate how rested you felt on waking'
              : `${dayEntries.length} ${dayEntries.length === 1 ? 'sleep session' : 'sleep sessions'} on ${shortDate(date)}`}
          </p>
        </div>

        <div className="rounded-2xl bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wide text-slate-500">
            <span>7-Day Average</span>
            <Sparkles size={16} className="text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-3xl font-bold text-slate-900">
              {weekStats.loggedCount > 0 ? formatSleepDuration(weekStats.avgHours) : '—'}
            </span>
            {weekStats.loggedCount > 0 && (
              <span className="text-xs font-medium text-slate-500">({weekStats.avgQuality}/5 qual)</span>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {weekStats.loggedCount === 0
              ? 'No sleep logged in past 7 days'
              : `${weekStats.optimalDays}/${weekStats.loggedCount} logged days in 7–9h target`}
          </p>
        </div>
      </section>

      {/* Quick Bedtime / Wake-Time Logger */}
      <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {editingId ? 'Edit Sleep Log' : 'Log Sleep'}
            </h2>
            <p className="text-xs text-slate-500">
              Wake-up date: <span className="font-medium text-slate-700">{shortDate(date)}</span> · Overnight times
              crossing midnight calculate automatically.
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

        {/* Quick schedule presets */}
        <div className="flex flex-wrap gap-1.5">
          {QUICK_SCHEDULES.map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => {
                setBedtime(preset.bedtime)
                setWakeTime(preset.wakeTime)
                if (preset.tags) {
                  setSelectedTags((prev) => Array.from(new Set([...prev, ...preset.tags!])))
                }
                setSavedBanner(null)
              }}
              className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-xs font-medium text-slate-700">
              <span className="mb-1 flex items-center gap-1">
                <Moon size={13} className="text-indigo-500" /> Bedtime
              </span>
              <input
                type="time"
                required
                value={bedtime}
                onChange={(e) => setBedtime(e.target.value)}
                className={inputCls}
              />
            </label>

            <label className="block text-xs font-medium text-slate-700">
              <span className="mb-1 flex items-center gap-1">
                <Sun size={13} className="text-amber-500" /> Wake Time
              </span>
              <input
                type="time"
                required
                value={wakeTime}
                onChange={(e) => setWakeTime(e.target.value)}
                className={inputCls}
              />
            </label>

            <div className="flex flex-col justify-end">
              <div className="rounded-lg border border-indigo-100 bg-indigo-50/70 px-3 py-2 text-center">
                <div className="text-[11px] font-medium uppercase tracking-wide text-indigo-600">
                  Calculated Duration
                </div>
                <div className="text-base font-bold text-indigo-900">
                  {computedDuration > 0
                    ? `${formatSleepDuration(computedDuration)} (${computedDuration.toFixed(2).replace(/\.?0+$/, '')}h)`
                    : 'Set times'}
                </div>
              </div>
            </div>
          </div>

          {/* 1-5 Star / Emoji Quality Rating */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">Sleep Quality (1–5)</span>
            <div className="grid grid-cols-5 gap-2">
              {QUALITY_OPTIONS.map((opt) => {
                const selected = quality === opt.value
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setQuality(opt.value)}
                    aria-pressed={selected}
                    className={`flex flex-col items-center gap-0.5 rounded-xl border px-2 py-2 text-center transition ${
                      selected
                        ? `${opt.activeCls} ring-1 ring-current`
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    <span className="text-lg leading-none">{opt.emoji}</span>
                    <span className="text-xs font-semibold">{opt.value}★</span>
                    <span className="hidden text-[11px] sm:inline">{opt.label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Sleep Factor Tags */}
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700">Sleep Factors &amp; Tags</span>
            <div className="flex flex-wrap gap-1.5">
              {SLEEP_FACTOR_TAGS.map((tag) => {
                const active = selectedTags.includes(tag)
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => toggleTag(tag)}
                    aria-pressed={active}
                    className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                      active
                        ? 'border-indigo-500 bg-indigo-600 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {tag}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Optional Notes */}
          <label className="block text-xs font-medium text-slate-700">
            <span className="mb-1 block">Notes (optional)</span>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Had iced coffee at 5 PM, slept through the night, morning stretch"
              className={inputCls}
            />
          </label>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-50"
            >
              {editingId ? <Check size={16} /> : <Plus size={16} />}
              {editingId ? 'Save Changes' : 'Log Sleep'}
            </button>

            {savedBanner && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <Check size={14} /> {savedBanner}
              </span>
            )}
          </div>
        </form>
      </section>

      {/* Daily Sleep Timeline */}
      <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            Sleep Logs · {shortDate(date)}
          </h2>
          <span className="text-xs text-slate-500">
            {dailyTotalHours > 0 ? `${formatSleepDuration(dailyTotalHours)} total` : 'No logs yet'}
          </span>
        </div>

        {dayEntries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
            No sleep logged for {shortDate(date)} yet. Use the logger above to record your bedtime and wake time.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {dayEntries.map((entry) => {
              const qMeta = getQualityMeta(entry.quality)
              return (
                <li
                  key={entry.id}
                  className={`flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between ${
                    editingId === entry.id ? 'rounded-xl bg-indigo-50/50 px-3' : ''
                  }`}
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900">
                        <Clock size={14} className="text-indigo-500" />
                        {formatClock12h(entry.bedtime)} → {formatClock12h(entry.wakeTime)}
                      </span>
                      <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                        {formatSleepDuration(entry.durationHours)}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">
                        {qMeta.emoji} {entry.quality}/5 · {qMeta.label}
                      </span>
                    </div>

                    {entry.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {entry.tags.map((tag) => (
                          <span
                            key={tag}
                            className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {entry.notes && <p className="text-xs text-slate-500">{entry.notes}</p>}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => startEdit(entry)}
                      aria-label={`Edit sleep log ${entry.bedtime} to ${entry.wakeTime}`}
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
                      aria-label={`Delete sleep log ${entry.bedtime} to ${entry.wakeTime}`}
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

      {/* 7-Day Sleep Duration & Quality Trend Chart */}
      <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            7-Day Sleep Duration &amp; Quality · ending {shortDate(date)}
          </h2>
          <p className="text-xs text-slate-500">
            Shaded green band marks the 7–9 hour adult target; indigo line tracks quality (1–5).
          </p>
        </div>

        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={weekData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis
                yAxisId="hours"
                domain={[0, (dataMax: number) => Math.max(10, Math.ceil(dataMax + 1))]}
                tick={{ fontSize: 11 }}
                unit="h"
              />
              <YAxis
                yAxisId="quality"
                orientation="right"
                domain={[1, 5]}
                ticks={[1, 2, 3, 4, 5]}
                tick={{ fontSize: 11 }}
              />
              <Tooltip
                formatter={(value, name) => {
                  if (name === 'Sleep Duration') return [formatSleepDuration(Number(value)), 'Duration']
                  return [`${value} / 5`, 'Quality']
                }}
              />
              <Legend />
              <ReferenceArea
                yAxisId="hours"
                y1={TARGET_MIN_HOURS}
                y2={TARGET_MAX_HOURS}
                fill="#10b981"
                fillOpacity={0.08}
              />
              <ReferenceLine
                yAxisId="hours"
                y={TARGET_MIN_HOURS}
                stroke="#059669"
                strokeDasharray="4 4"
                label={{ value: '7h min', position: 'insideBottomRight', fontSize: 10, fill: '#059669' }}
              />
              <ReferenceLine
                yAxisId="hours"
                y={TARGET_MAX_HOURS}
                stroke="#059669"
                strokeDasharray="4 4"
              />
              <Bar yAxisId="hours" dataKey="hours" name="Sleep Duration" radius={[6, 6, 0, 0]}>
                {weekData.map((d) => (
                  <Cell
                    key={d.date}
                    fill={
                      !d.logged
                        ? '#e2e8f0'
                        : d.hours >= TARGET_MIN_HOURS && d.hours <= TARGET_MAX_HOURS
                          ? '#10b981'
                          : d.hours < 6
                            ? '#f43f5e'
                            : '#fbbf24'
                    }
                  />
                ))}
              </Bar>
              <Line
                yAxisId="quality"
                type="monotone"
                dataKey="quality"
                name="Quality (1–5)"
                stroke="#4f46e5"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#4f46e5' }}
                connectNulls
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <div className="grid grid-cols-3 gap-2.5 text-center">
          <div className="rounded-xl bg-slate-50 p-2.5">
            <div className="text-[11px] uppercase tracking-wide text-slate-500">Avg Sleep</div>
            <div className="text-lg font-semibold text-slate-900">
              {weekStats.loggedCount > 0 ? formatSleepDuration(weekStats.avgHours) : '—'}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-2.5">
            <div className="text-[11px] uppercase tracking-wide text-slate-500">Avg Quality</div>
            <div className="text-lg font-semibold text-slate-900">
              {weekStats.loggedCount > 0 ? `${weekStats.avgQuality}/5` : '—'}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-2.5">
            <div className="text-[11px] uppercase tracking-wide text-slate-500">On Target (7–9h)</div>
            <div className="text-lg font-semibold text-slate-900">
              {weekStats.optimalDays}/{weekStats.loggedCount || 7}
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}

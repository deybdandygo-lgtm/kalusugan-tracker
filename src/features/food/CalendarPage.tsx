import { useMemo, useState } from 'react'
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { ChevronDown, ChevronLeft, ChevronRight, Flame } from 'lucide-react'
import type { FoodEntry, HealthTargets } from '../../core/types'
import FoodImpactDetail from './FoodImpactDetail'
import {
  EMPTY_TOTALS,
  MEAL_ORDER,
  caloriesByMeal,
  dayStatus,
  lastNDays,
  macroCalories,
  monthGrid,
  rangeStats,
  totalsByDate,
  type DayStatus,
} from './analytics'
import { todayIsoDate } from './useFoodLog'

type Timeframe = 'daily' | 'weekly' | 'monthly'

const MACRO_COLORS = ['#10b981', '#f59e0b', '#f43f5e']
const MEAL_COLORS = ['#f59e0b', '#10b981', '#6366f1', '#ec4899']
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const DOT: Record<DayStatus, string> = {
  within: 'bg-emerald-500',
  off: 'bg-amber-400',
  none: 'bg-slate-200',
}

const shortDate = (iso: string) => {
  const [y, m, d] = iso.split(' ')[0].split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
}

function Stat({ label, value, unit, hint }: { label: string; value: string | number; unit?: string; hint?: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 text-center">
      <div className="text-xs uppercase tracking-wide text-slate-500">{label}</div>
      <div className="text-xl font-semibold text-slate-900">
        {value}
        {unit && <span className="ml-0.5 text-sm font-normal text-slate-500">{unit}</span>}
      </div>
      {hint && <div className="text-[11px] text-slate-400">{hint}</div>}
    </div>
  )
}

function Empty({ text }: { text: string }) {
  return <div className="flex h-48 items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-500">{text}</div>
}

export default function CalendarPage({
  entries,
  targets,
  date,
  onDateChange,
}: {
  entries: FoodEntry[]
  targets: HealthTargets
  date: string
  onDateChange: (d: string) => void
}) {
  const [timeframe, setTimeframe] = useState<Timeframe>('daily')
  const [inspectedId, setInspectedId] = useState<string | null>(null)
  const [view, setView] = useState(() => {
    const [y, m] = date.split('-').map(Number)
    return { year: y, month: m - 1 }
  })
  const today = todayIsoDate()
  const byDate = useMemo(() => totalsByDate(entries), [entries])
  const cells = useMemo(() => monthGrid(view.year, view.month), [view])
  const monthLabel = new Date(view.year, view.month, 1).toLocaleDateString('en-PH', { month: 'long', year: 'numeric' })

  const changeMonth = (delta: number) =>
    setView((v) => {
      const d = new Date(v.year, v.month + delta, 1)
      return { year: d.getFullYear(), month: d.getMonth() }
    })

  const dayEntries = useMemo(() => entries.filter((e) => e.date === date), [entries, date])
  const dayTotals = byDate.get(date) ?? EMPTY_TOTALS

  const week = useMemo(() => lastNDays(date, 7), [date])
  const month = useMemo(() => lastNDays(date, 30), [date])
  const weekStats = useMemo(() => rangeStats(week, byDate, targets), [week, byDate, targets])
  const monthStats = useMemo(() => rangeStats(month, byDate, targets), [month, byDate, targets])

  const weekData = week.map((d) => ({
    date: d,
    label: new Date(d + 'T00:00:00').toLocaleDateString('en-PH', { weekday: 'short', day: 'numeric' }),
    calories: byDate.get(d)?.calories ?? 0,
  }))
  const monthData = month.map((d) => {
    const t = byDate.get(d)
    return { date: d, label: shortDate(d), calories: t && t.count > 0 ? Math.round(t.calories) : null }
  })

  const mealData = caloriesByMeal(dayEntries)
  const macroData = macroCalories(dayTotals)

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Calendar &amp; Trends</h1>
        <p className="text-sm text-slate-600">Tap a date to inspect it. Charts follow the selected date.</p>
      </header>

      {/* Calendar */}
      <section className="rounded-2xl bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => changeMonth(-1)}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
          >
            <ChevronLeft size={20} />
          </button>
          <h2 className="font-semibold text-slate-900">{monthLabel}</h2>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => changeMonth(1)}
            className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100"
          >
            <ChevronRight size={20} />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-medium uppercase text-slate-400">
          {WEEKDAYS.map((w) => (
            <div key={w}>{w}</div>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {cells.map((c, i) =>
            c === null ? (
              <div key={`b${i}`} />
            ) : (
              <button
                key={c.date}
                type="button"
                onClick={() => onDateChange(c.date)}
                aria-label={`${c.date}${c.date === date ? ' (selected)' : ''}`}
                className={`flex flex-col items-center gap-1 rounded-xl border py-1.5 text-sm transition ${
                  c.date === date
                    ? 'border-emerald-600 bg-emerald-50 font-semibold text-emerald-800'
                    : 'border-transparent text-slate-700 hover:bg-slate-50'
                } ${c.date === today ? 'underline decoration-emerald-500 underline-offset-4' : ''}`}
              >
                {c.day}
                <span className={`h-2 w-2 rounded-full ${DOT[dayStatus(byDate.get(c.date), targets.calorieTarget)]}`} />
              </button>
            ),
          )}
        </div>
        <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" /> Within ±15% of goal</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-400" /> Under / over</span>
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-slate-200" /> No logs</span>
        </div>
      </section>

      {/* Selected day detail */}
      <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold text-slate-900">
            {new Date(date + 'T00:00:00').toLocaleDateString('en-PH', { weekday: 'long', month: 'long', day: 'numeric' })}
          </h2>
          <span className="text-sm text-slate-500">Target {targets.calorieTarget} kcal</span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <Stat label="Calories" value={Math.round(dayTotals.calories)} unit="kcal" />
          <Stat label="Protein" value={Math.round(dayTotals.protein)} unit="g" />
          <Stat label="Carbs" value={Math.round(dayTotals.carbs)} unit="g" />
          <Stat label="Fat" value={Math.round(dayTotals.fat)} unit="g" />
          <Stat label="Sodium" value={Math.round(dayTotals.sodium)} unit="mg" />
        </div>
        {dayEntries.length === 0 ? (
          <p className="text-sm text-slate-500">No foods logged on this date.</p>
        ) : (
          <div className="space-y-2">
            {MEAL_ORDER.map((meal) => {
              const items = dayEntries.filter((e) => e.mealType === meal)
              if (items.length === 0) return null
              return (
                <div key={meal}>
                  <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">{meal}</div>
                  <ul className="divide-y divide-slate-100">
                    {items.map((e) => (
                      <li key={e.id} className="py-1.5 text-sm">
                        <button
                          type="button"
                          onClick={() => setInspectedId(inspectedId === e.id ? null : e.id)}
                          aria-expanded={inspectedId === e.id}
                          className="flex w-full items-center justify-between gap-3 text-left"
                        >
                          <span className="flex min-w-0 items-center gap-1.5 truncate text-slate-800">
                            <span className="truncate">{e.name}</span>
                            <span className="shrink-0 text-xs text-slate-400">· {e.servingSize}</span>
                            <ChevronDown
                              size={14}
                              className={`shrink-0 text-slate-400 transition-transform ${inspectedId === e.id ? 'rotate-180 text-emerald-600' : ''}`}
                            />
                          </span>
                          <span className="shrink-0 font-medium text-slate-900">{e.calories} kcal</span>
                        </button>
                        {inspectedId === e.id && <FoodImpactDetail entry={e} dailySodiumLimit={targets.sodiumMg} />}
                      </li>
                    ))}
                  </ul>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Analytics */}
      <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex gap-2">
          {(['daily', 'weekly', 'monthly'] as const).map((tf) => (
            <button
              key={tf}
              type="button"
              onClick={() => setTimeframe(tf)}
              className={`rounded-lg px-4 py-1.5 text-sm font-semibold capitalize ${
                timeframe === tf ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tf}
            </button>
          ))}
        </div>

        {timeframe === 'daily' && (
          dayEntries.length === 0 ? (
            <Empty text="Log some food on this date to see the breakdown." />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2">
              <div>
                <h3 className="mb-1 text-sm font-medium text-slate-700">Macro split (by calories)</h3>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={macroData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={2}>
                        {macroData.map((_, i) => (
                          <Cell key={i} fill={MACRO_COLORS[i]} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(v) => `${v} kcal`} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-center text-xs text-slate-500">
                  {macroData.map((m) => `${m.name} ${m.grams}g`).join(' · ')}
                </p>
              </div>
              <div>
                <h3 className="mb-1 text-sm font-medium text-slate-700">Calories by meal</h3>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={mealData.filter((m) => m.value > 0)}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={50}
                        outerRadius={80}
                        paddingAngle={2}
                      >
                        {mealData
                          .filter((m) => m.value > 0)
                          .map((m) => (
                            <Cell key={m.name} fill={MEAL_COLORS[MEAL_ORDER.indexOf(m.name)]} />
                          ))}
                      </Pie>
                      <Tooltip formatter={(v) => `${v} kcal`} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <p className="text-center text-xs text-slate-500">
                  {mealData.map((m) => `${m.name} ${m.value}`).join(' · ')} kcal
                </p>
              </div>
            </div>
          )
        )}

        {timeframe === 'weekly' && (
          <div className="space-y-4">
            <h3 className="text-sm font-medium text-slate-700">
              Calories vs. target · 7 days ending {shortDate(date)}
            </h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={weekData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => `${v} kcal`} />
                  <Bar dataKey="calories" name="Calories" radius={[6, 6, 0, 0]}>
                    {weekData.map((d) => (
                      <Cell
                        key={d.date}
                        fill={
                          dayStatus(byDate.get(d.date), targets.calorieTarget) === 'within'
                            ? '#10b981'
                            : d.calories > 0
                              ? '#fbbf24'
                              : '#e2e8f0'
                        }
                      />
                    ))}
                  </Bar>
                  <ReferenceLine
                    y={targets.calorieTarget}
                    stroke="#f43f5e"
                    strokeDasharray="5 4"
                    label={{ value: `Target ${targets.calorieTarget}`, position: 'insideTopRight', fontSize: 11, fill: '#f43f5e' }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <Stat label="Avg protein" value={Math.round(weekStats.avg.protein)} unit="g" hint={`goal ${targets.proteinG} g`} />
              <Stat label="Avg sodium" value={Math.round(weekStats.avg.sodium)} unit="mg" hint={`limit ${targets.sodiumMg} mg`} />
              <Stat label="Days logged" value={`${weekStats.loggedDays}/7`} hint="averages use logged days" />
            </div>
          </div>
        )}

        {timeframe === 'monthly' && (
          <div className="space-y-4">
            <h3 className="text-sm font-medium text-slate-700">
              Calorie consistency · 30 days ending {shortDate(date)}
            </h3>
            {monthStats.loggedDays === 0 ? (
              <Empty text="No logs in this 30-day window yet." />
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={monthData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} interval={4} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(v) => `${v} kcal`} />
                    <ReferenceLine y={targets.calorieTarget} stroke="#f43f5e" strokeDasharray="5 4" />
                    <Line
                      type="monotone"
                      dataKey="calories"
                      name="Calories"
                      stroke="#10b981"
                      strokeWidth={2}
                      dot={{ r: 3 }}
                      connectNulls
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Days logged" value={`${monthStats.loggedDays}/30`} />
              <div className="rounded-xl bg-slate-50 p-3 text-center">
                <div className="text-xs uppercase tracking-wide text-slate-500">Current streak</div>
                <div className="flex items-center justify-center gap-1 text-xl font-semibold text-slate-900">
                  <Flame size={18} className={monthStats.currentStreak > 0 ? 'text-orange-500' : 'text-slate-300'} />
                  {monthStats.currentStreak} {monthStats.currentStreak === 1 ? 'day' : 'days'}
                </div>
                <div className="text-[11px] text-slate-400">ending {shortDate(date)}</div>
              </div>
            </div>
            <div className="space-y-2">
              <h4 className="text-sm font-medium text-slate-700">Average adherence (avg intake vs. target)</h4>
              {monthStats.adherence.map((a) => (
                <div key={a.label}>
                  <div className="mb-0.5 flex justify-between text-xs text-slate-600">
                    <span>{a.label}</span>
                    <span>{a.pct}%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${
                        a.label === 'Sodium' && a.pct > 100 ? 'bg-rose-500' : a.pct > 115 ? 'bg-amber-500' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.min(a.pct, 100)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

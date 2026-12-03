import { useEffect, useState } from 'react'
import {
  AlertTriangle,
  ArrowRightLeft,
  CheckCircle2,
  Lightbulb,
  Loader2,
  Scale,
  Sparkles,
} from 'lucide-react'
import type { BmiCategory, FoodEntry, HealthTargets, UserProfile } from '../../core/types'
import { insightsEngine, type HealthInsightsReport } from './utils/insightsEngine'

const BMI_BADGE: Record<BmiCategory, { label: string; cls: string }> = {
  underweight: { label: 'Underweight (< 18.5)', cls: 'bg-sky-100 text-sky-800' },
  normal: { label: 'Normal (18.5–22.9)', cls: 'bg-emerald-100 text-emerald-800' },
  overweight: { label: 'Overweight (23.0–24.9)', cls: 'bg-amber-100 text-amber-800' },
  obese: { label: 'Obese (≥ 25.0)', cls: 'bg-rose-100 text-rose-800' },
}

export default function InsightsPage({
  profile,
  targets,
  entries,
  date,
  onLogMeal,
}: {
  profile: UserProfile
  targets: HealthTargets
  entries: FoodEntry[]
  date: string
  onLogMeal: () => void
}) {
  const [report, setReport] = useState<HealthInsightsReport | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let active = true
    const ctrl = new AbortController()
    setLoading(true)

    insightsEngine
      .generate({ profile, targets, entries, endDate: date }, { signal: ctrl.signal })
      .then((res) => {
        if (active) {
          setReport(res)
          setLoading(false)
        }
      })
      .catch(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      ctrl.abort()
    }
  }, [profile, targets, entries, date])

  const badge = BMI_BADGE[targets.bmiCategory]

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-slate-900">
            <Lightbulb size={22} className="text-emerald-600" /> Insights &amp; Recommendations
          </h1>
          <p className="text-sm text-slate-600">
            Daily &amp; 7-day Filipino nutrition coaching tailored to your Asia-Pacific BMI target.
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
          <Sparkles size={13} className="text-emerald-600" />
          {report?.provider === 'gemini' ? 'Gemini AI Coach' : 'Local Nutrition Engine'}
        </span>
      </header>

      {loading && !report ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl bg-white p-10 text-sm text-slate-500 shadow-sm">
          <Loader2 size={18} className="animate-spin" /> Analyzing your recent meals…
        </div>
      ) : (
        report && (
          <>
            {report.loggedDaysCount === 0 && (
              <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/50 p-5 text-center sm:flex-row sm:text-left">
                <div>
                  <div className="font-semibold text-slate-900">Log meals to unlock personalized 7-day insights</div>
                  <p className="text-sm text-slate-600">
                    Add your meals in Log Food or click &ldquo;Load Sample Week Data&rdquo; in Profile &amp; About to preview full coaching.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onLogMeal}
                  className="shrink-0 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
                >
                  Log a Meal
                </button>
              </div>
            )}

            {/* Asia-Pacific BMI Context + Daily Snapshot */}
            <section className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2.5 rounded-2xl bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                    <Scale size={18} className="text-emerald-600" /> Asia-Pacific BMI Focus
                  </h2>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${badge.cls}`}>
                    BMI {targets.bmi.toFixed(1)} · {badge.label}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-slate-600">{report.bmiGuidance}</p>
              </div>

              <div className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-semibold text-slate-900">Daily Snapshot ({date})</h2>
                  <span className="text-xs text-slate-500">{report.loggedDaysCount}/7 days logged</span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <div className="text-[11px] uppercase text-slate-500">Calories</div>
                    <div className="text-base font-bold text-slate-900">{report.todaySummary.calories}</div>
                    <div className="text-[11px] text-slate-400">/ {report.todaySummary.calorieTarget}</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <div className="text-[11px] uppercase text-slate-500">Protein</div>
                    <div className="text-base font-bold text-slate-900">{report.todaySummary.protein}g</div>
                    <div className="text-[11px] text-slate-400">/ {report.todaySummary.proteinTarget}g</div>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5">
                    <div className="text-[11px] uppercase text-slate-500">Sodium</div>
                    <div
                      className={`text-base font-bold ${
                        report.todaySummary.sodium > report.todaySummary.sodiumLimit ? 'text-rose-600' : 'text-slate-900'
                      }`}
                    >
                      {report.todaySummary.sodium}mg
                    </div>
                    <div className="text-[11px] text-slate-400">/ {report.todaySummary.sodiumLimit}mg</div>
                  </div>
                </div>
                <p className="text-xs text-slate-600">{report.todaySummary.statusText}</p>
              </div>
            </section>

            {/* What's Working Well & Areas to Improve */}
            <section className="grid gap-4 md:grid-cols-2">
              <div className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
                <h2 className="flex items-center gap-2 text-base font-semibold text-emerald-700">
                  <CheckCircle2 size={18} /> What&apos;s Working Well
                </h2>
                <ul className="space-y-2 text-sm text-slate-700">
                  {report.workingWell.map((item, i) => (
                    <li key={i} className="flex items-start gap-2 rounded-xl bg-emerald-50/60 p-3">
                      <span className="mt-0.5 text-emerald-600">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
                <h2 className="flex items-center gap-2 text-base font-semibold text-amber-700">
                  <AlertTriangle size={18} /> Areas to Improve
                </h2>
                {report.areasToImprove.length === 0 ? (
                  <p className="rounded-xl bg-slate-50 p-3 text-sm text-slate-600">
                    No major red flags in your recent 7-day logs. Keep up the balanced habits!
                  </p>
                ) : (
                  <ul className="space-y-2 text-sm text-slate-700">
                    {report.areasToImprove.map((item, i) => (
                      <li key={i} className="flex items-start gap-2 rounded-xl bg-amber-50/70 p-3">
                        <span className="mt-0.5 text-amber-600">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            {/* Actionable Filipino Swaps */}
            <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
              <div>
                <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
                  <ArrowRightLeft size={18} className="text-emerald-600" /> Actionable Filipino Swaps
                </h2>
                <p className="text-xs text-slate-500">
                  Practical adjustments based on your logged meals ({report.periodLabel}).
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {report.swaps.map((s) => (
                  <div key={s.id} className="space-y-1.5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{s.trigger}</div>
                    <div className="text-sm font-semibold text-slate-900">{s.swap}</div>
                    <p className="text-xs text-slate-600">{s.reason}</p>
                  </div>
                ))}
              </div>
            </section>

            <p className="text-xs text-slate-400">
              Tip: Tap any logged food item on Dashboard, Log Food, or Calendar to see its plain-English Benefits &amp;
              Watch-outs. Ready for optional Gemini AI meal coaching via <code>insightsEngine.ts</code>.
            </p>
          </>
        )
      )}
    </div>
  )
}

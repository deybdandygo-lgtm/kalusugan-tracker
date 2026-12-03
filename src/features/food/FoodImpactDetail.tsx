import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import type { FoodEntry } from '../../core/types'
import { analyzeFoodImpact } from './utils/insightsEngine'

export default function FoodImpactDetail({
  entry,
  dailySodiumLimit,
}: {
  entry: FoodEntry
  dailySodiumLimit?: number
}) {
  const impact = analyzeFoodImpact(entry, dailySodiumLimit)

  return (
    <div className="mt-2.5 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
      <p className="font-medium text-slate-700">{impact.summary}</p>
      <div className="grid gap-2.5 sm:grid-cols-2">
        <div className="space-y-1">
          <div className="flex items-center gap-1 font-semibold text-emerald-700">
            <CheckCircle2 size={14} /> Benefits
          </div>
          <ul className="space-y-1 text-slate-600">
            {impact.benefits.map((b, i) => (
              <li key={i} className="leading-snug">
                • {b}
              </li>
            ))}
          </ul>
        </div>
        <div className="space-y-1">
          <div className="flex items-center gap-1 font-semibold text-amber-700">
            <AlertTriangle size={14} /> Watch-outs
          </div>
          <ul className="space-y-1 text-slate-600">
            {impact.watchOuts.map((w, i) => (
              <li key={i} className="leading-snug">
                • {w}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

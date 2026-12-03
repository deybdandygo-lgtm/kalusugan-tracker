import { ChevronLeft, ChevronRight } from 'lucide-react'
import { shiftDate, todayIsoDate } from './useFoodLog'

function label(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  const text = new Date(y, m - 1, d).toLocaleDateString('en-PH', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
  const today = todayIsoDate()
  if (iso === today) return `Today · ${text}`
  if (iso === shiftDate(today, -1)) return `Yesterday · ${text}`
  if (iso === shiftDate(today, 1)) return `Tomorrow · ${text}`
  return text
}

export default function DateSwitcher({ date, onChange }: { date: string; onChange: (d: string) => void }) {
  const isToday = date === todayIsoDate()
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => onChange(shiftDate(date, -1))}
        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
      >
        <ChevronLeft size={16} /> <span className="hidden sm:inline">Previous Day</span>
        <span className="sm:hidden">Prev</span>
      </button>
      <div className="min-w-0 flex-1 text-center text-sm font-semibold text-slate-900" aria-live="polite">
        {label(date)}
      </div>
      <button
        type="button"
        onClick={() => onChange(shiftDate(date, 1))}
        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
      >
        <span className="hidden sm:inline">Next Day</span>
        <span className="sm:hidden">Next</span> <ChevronRight size={16} />
      </button>
      {!isToday && (
        <button
          type="button"
          onClick={() => onChange(todayIsoDate())}
          className="rounded-lg bg-emerald-50 px-2.5 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-100"
        >
          Today
        </button>
      )}
    </div>
  )
}

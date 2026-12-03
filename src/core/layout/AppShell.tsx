import type { ReactNode } from 'react'
import { CalendarDays, HeartPulse, LayoutDashboard, Lightbulb, User, UtensilsCrossed } from 'lucide-react'
import type { TabId } from '../types'

const TABS: { id: TabId; label: string; icon: typeof User }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'log', label: 'Log Food', icon: UtensilsCrossed },
  { id: 'calendar', label: 'Calendar & Trends', icon: CalendarDays },
  { id: 'insights', label: 'Insights', icon: Lightbulb },
  { id: 'profile', label: 'Profile & About', icon: User },
]

export default function AppShell({ tab, onTab, children, locked }: { tab: TabId; onTab: (t: TabId) => void; children: ReactNode; locked?: boolean }) {
  return (
    <div className="min-h-screen md:flex">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white p-4 md:sticky md:top-0 md:block md:h-screen">
        <div className="mb-6 flex items-center gap-2 text-lg font-bold text-emerald-700">
          <HeartPulse /> Kalusugan
        </div>
        <nav className="space-y-1">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              disabled={locked && id !== 'profile'}
              onClick={() => onTab(id)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium disabled:opacity-40 ${
                tab === id ? 'bg-emerald-50 text-emerald-700' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon size={18} /> {label}
            </button>
          ))}
        </nav>
      </aside>

      <main className="flex-1 p-4 pb-24 md:p-8 md:pb-8">{children}</main>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-200 bg-white md:hidden">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            disabled={locked && id !== 'profile'}
            onClick={() => onTab(id)}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] disabled:opacity-40 ${
              tab === id ? 'text-emerald-700' : 'text-slate-500'
            }`}
          >
            <Icon size={20} />
            <span className="max-w-full truncate px-0.5">{label.split(' &')[0]}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}

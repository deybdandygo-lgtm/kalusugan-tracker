import { useState, type ReactNode } from 'react'
import {
  CalendarDays,
  CheckCircle2,
  HardDrive,
  HeartPulse,
  LayoutDashboard,
  Lightbulb,
  Loader2,
  LogIn,
  LogOut,
  User,
  UtensilsCrossed,
} from 'lucide-react'
import { SyncStatusBadge, useAuth } from '../auth'
import type { TabId } from '../types'

const TABS: { id: TabId; label: string; icon: typeof User }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'log', label: 'Log Food', icon: UtensilsCrossed },
  { id: 'calendar', label: 'Calendar & Trends', icon: CalendarDays },
  { id: 'insights', label: 'Insights', icon: Lightbulb },
  { id: 'profile', label: 'Profile & About', icon: User },
]

export default function AppShell({
  tab,
  onTab,
  children,
  locked,
}: {
  tab: TabId
  onTab: (t: TabId) => void
  children: ReactNode
  locked?: boolean
}) {
  const { user, signOut, openSignIn } = useAuth()
  const [signingOut, setSigningOut] = useState(false)

  const handleSignOut = async () => {
    setSigningOut(true)
    await signOut()
    setSigningOut(false)
  }

  return (
    <div className="min-h-screen md:flex">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white p-4 md:sticky md:top-0 md:flex md:h-screen md:flex-col">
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

        {/* Desktop account status pill & action */}
        <div className="mt-auto space-y-2.5 border-t border-slate-100 pt-4">
          {user ? (
            <>
              <div
                title={user.email ?? 'Signed in'}
                className="flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800"
              >
                <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
                <span className="truncate">{user.email ?? 'Signed in'}</span>
              </div>
              <div className="flex items-center justify-between px-0.5">
                <SyncStatusBadge />
              </div>
              <button
                type="button"
                disabled={signingOut}
                onClick={() => void handleSignOut()}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
              >
                {signingOut ? <Loader2 size={14} className="animate-spin" /> : <LogOut size={14} />}
                Sign Out
              </button>
            </>
          ) : (
            <>
              <div className="flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                <HardDrive size={13} className="shrink-0 text-slate-500" />
                <span className="truncate">Guest · Local only</span>
              </div>
              <button
                type="button"
                onClick={openSignIn}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700"
              >
                <LogIn size={14} /> Sign In to Sync
              </button>
            </>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar with compact account status pill & action */}
        <header className="sticky top-0 z-10 flex items-center justify-between gap-2 border-b border-slate-200 bg-white/95 px-4 py-2.5 backdrop-blur md:hidden">
          <div className="flex items-center gap-1.5 text-base font-bold text-emerald-700">
            <HeartPulse size={20} /> Kalusugan
          </div>
          <div className="flex min-w-0 items-center gap-2">
            {user ? (
              <>
                <SyncStatusBadge compact />
                <span
                  title={user.email ?? 'Signed in'}
                  className="hidden max-w-32 items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-800 sm:inline-flex"
                >
                  <CheckCircle2 size={12} className="shrink-0 text-emerald-600" />
                  <span className="truncate">{user.email ?? 'Signed in'}</span>
                </span>
                <button
                  type="button"
                  disabled={signingOut}
                  onClick={() => void handleSignOut()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {signingOut ? <Loader2 size={12} className="animate-spin" /> : <LogOut size={12} />}
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                  <HardDrive size={12} className="shrink-0 text-slate-500" />
                  Guest
                </span>
                <button
                  type="button"
                  onClick={openSignIn}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <LogIn size={12} /> Sign In to Sync
                </button>
              </>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 pb-24 md:p-8 md:pb-8">{children}</main>
      </div>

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

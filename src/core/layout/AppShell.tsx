import { useState, type ReactNode } from 'react'
import {
  CalendarDays,
  CheckCircle2,
  Dumbbell,
  HardDrive,
  HeartHandshake,
  HeartPulse,
  LayoutDashboard,
  Lightbulb,
  Loader2,
  LogIn,
  LogOut,
  Moon,
  MoreHorizontal,
  User,
  UtensilsCrossed,
  X,
} from 'lucide-react'
import { SyncStatusBadge, useAuth } from '../auth'
import type { TabId } from '../types'

const TABS: { id: TabId; label: string; shortLabel: string; icon: typeof User }[] = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Dashboard', icon: LayoutDashboard },
  { id: 'log', label: 'Log Food', shortLabel: 'Food', icon: UtensilsCrossed },
  { id: 'exercise', label: 'Exercise', shortLabel: 'Exercise', icon: Dumbbell },
  { id: 'sleep', label: 'Sleep', shortLabel: 'Sleep', icon: Moon },
  { id: 'therapy', label: 'Therapy / Wellness', shortLabel: 'Wellness', icon: HeartHandshake },
  { id: 'calendar', label: 'Calendar & Trends', shortLabel: 'Trends', icon: CalendarDays },
  { id: 'insights', label: 'Insights', shortLabel: 'Insights', icon: Lightbulb },
  { id: 'profile', label: 'Profile & About', shortLabel: 'Profile', icon: User },
]

const MOBILE_PRIMARY_IDS: ReadonlyArray<TabId> = ['dashboard', 'log', 'exercise', 'sleep']
const MOBILE_MORE_IDS: ReadonlyArray<TabId> = ['therapy', 'calendar', 'insights', 'profile']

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
  const [moreOpen, setMoreOpen] = useState(false)

  const handleSignOut = async () => {
    setSigningOut(true)
    await signOut()
    setSigningOut(false)
  }

  const handleSelectTab = (next: TabId) => {
    setMoreOpen(false)
    onTab(next)
  }

  const primaryMobileTabs = TABS.filter((t) => MOBILE_PRIMARY_IDS.includes(t.id))
  const moreMobileTabs = TABS.filter((t) => MOBILE_MORE_IDS.includes(t.id))
  const isMoreActive = MOBILE_MORE_IDS.includes(tab)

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

      {/* Mobile More / Wellness drawer */}
      {moreOpen && (
        <div className="fixed inset-0 z-20 md:hidden" role="dialog" aria-modal="true" aria-label="More navigation">
          <button
            type="button"
            aria-label="Close menu"
            onClick={() => setMoreOpen(false)}
            className="absolute inset-0 bg-slate-900/30 backdrop-blur-[1px]"
          />
          <div className="absolute inset-x-0 bottom-14 rounded-t-2xl border-t border-slate-200 bg-white p-4 shadow-xl">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                More &amp; Wellness
              </span>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close"
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X size={18} />
              </button>
            </div>
            <div className="space-y-1.5">
              {moreMobileTabs.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  disabled={locked && id !== 'profile'}
                  onClick={() => handleSelectTab(id)}
                  className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition disabled:opacity-40 ${
                    tab === id ? 'bg-emerald-50 text-emerald-700' : 'text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Icon size={18} />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Mobile bottom nav (4 primary tabs + More drawer for thumb-friendly spacing) */}
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-slate-200 bg-white md:hidden">
        {primaryMobileTabs.map(({ id, shortLabel, icon: Icon }) => (
          <button
            key={id}
            type="button"
            disabled={locked}
            onClick={() => handleSelectTab(id)}
            className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium disabled:opacity-40 ${
              tab === id && !moreOpen ? 'text-emerald-700' : 'text-slate-500'
            }`}
          >
            <Icon size={20} />
            <span className="max-w-full truncate px-0.5">{shortLabel}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen((open) => !open)}
          aria-expanded={moreOpen}
          className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-medium ${
            moreOpen || isMoreActive ? 'text-emerald-700' : 'text-slate-500'
          }`}
        >
          <MoreHorizontal size={20} />
          <span>More</span>
        </button>
      </nav>
    </div>
  )
}

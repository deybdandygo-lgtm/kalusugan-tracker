import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { HeartPulse, Loader2 } from 'lucide-react'
import { useGeminiSettings } from './core/ai/useGeminiSettings'
import { AuthPage, useAuth, useCloudSync } from './core/auth'
import AppShell from './core/layout/AppShell'
import Placeholder from './core/layout/Placeholder'
import ProfilePage from './core/profile/ProfilePage'
import { useProfile } from './core/profile/useProfile'
import { storage } from './core/storage'
import type { ParsedBackup } from './core/storage/backup'
import type { TabId } from './core/types'
import {
  DashboardPage,
  InsightsPage,
  LogFoodPage,
  generateSampleWeekEntries,
  todayIsoDate,
  useFoodLog,
  useSelectedDate,
} from './features/food'

// recharts is heavy; only load it when the Calendar & Trends tab opens.
const CalendarPage = lazy(() => import('./features/food/CalendarPage'))

function TrackerWorkspace() {
  const { profile, targets, save } = useProfile()
  const { entries, addEntry, removeEntry, scaleEntry, replaceEntries, loadSampleEntries } = useFoodLog()
  const { hydrationVersion } = useCloudSync()
  const aiSettings = useGeminiSettings()
  const [date, setDate] = useSelectedDate()
  // Land on the dashboard once a profile exists.
  const [tab, setTab] = useState<TabId>(profile ? 'dashboard' : 'profile')
  const lastHydrationRef = useRef(hydrationVersion)

  useEffect(() => {
    if (hydrationVersion !== lastHydrationRef.current) {
      lastHydrationRef.current = hydrationVersion
      if (storage.get('profile')) {
        setTab((prev) => (prev === 'profile' ? 'dashboard' : prev))
      }
    }
  }, [hydrationVersion])

  const current: TabId = profile ? tab : 'profile'

  const handleImportBackup = (backup: ParsedBackup) => {
    if (backup.profile) save(backup.profile)
    replaceEntries(backup.foodEntries)
  }

  const handleLoadSampleWeek = () => {
    const sample = generateSampleWeekEntries(todayIsoDate())
    loadSampleEntries(sample)
    setDate(todayIsoDate())
    return sample.length
  }

  return (
    <AppShell tab={current} onTab={setTab} locked={!profile}>
      {current === 'dashboard' && targets && (
        <DashboardPage
          targets={targets}
          entries={entries}
          date={date}
          onDateChange={setDate}
          onScale={scaleEntry}
          onRemove={removeEntry}
          onLogMeal={() => setTab('log')}
        />
      )}
      {current === 'log' && (
        <LogFoodPage
          entries={entries}
          date={date}
          onDateChange={setDate}
          onAdd={addEntry}
          onRemove={removeEntry}
          geminiApiKey={aiSettings.apiKey}
          geminiModel={aiSettings.model}
          onOpenSettings={() => setTab('profile')}
        />
      )}
      {current === 'calendar' && targets && (
        <Suspense fallback={<Placeholder title="Loading charts…" />}>
          <CalendarPage entries={entries} targets={targets} date={date} onDateChange={setDate} />
        </Suspense>
      )}
      {current === 'insights' && profile && targets && (
        <InsightsPage
          profile={profile}
          targets={targets}
          entries={entries}
          date={date}
          onLogMeal={() => setTab('log')}
          geminiApiKey={aiSettings.apiKey}
          geminiModel={aiSettings.model}
          onOpenSettings={() => setTab('profile')}
        />
      )}
      {current === 'profile' && (
        <ProfilePage
          profile={profile}
          entries={entries}
          onSave={save}
          onImportBackup={handleImportBackup}
          onLoadSampleWeek={handleLoadSampleWeek}
          aiSettings={aiSettings}
        />
      )}
    </AppShell>
  )
}

export default function App() {
  const { user, loading, isGuestMode } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 px-4 text-slate-600">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
          <HeartPulse size={24} />
        </div>
        <div className="flex items-center gap-2 text-sm font-medium">
          <Loader2 size={16} className="animate-spin text-emerald-600" />
          Restoring your Kalusugan session…
        </div>
      </div>
    )
  }

  if (!user && !isGuestMode) {
    return <AuthPage />
  }

  return <TrackerWorkspace key={user?.id ?? 'guest'} />
}

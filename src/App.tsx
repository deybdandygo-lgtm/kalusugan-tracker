import { Suspense, lazy, useState } from 'react'
import { useGeminiSettings } from './core/ai/useGeminiSettings'
import AppShell from './core/layout/AppShell'
import Placeholder from './core/layout/Placeholder'
import ProfilePage from './core/profile/ProfilePage'
import { useProfile } from './core/profile/useProfile'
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

export default function App() {
  const { profile, targets, save } = useProfile()
  const { entries, addEntry, removeEntry, scaleEntry, replaceEntries, loadSampleEntries } = useFoodLog()
  const aiSettings = useGeminiSettings()
  const [date, setDate] = useSelectedDate()
  // Land on the dashboard once a profile exists.
  const [tab, setTab] = useState<TabId>(profile ? 'dashboard' : 'profile')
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

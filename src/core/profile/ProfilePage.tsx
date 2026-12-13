import { useEffect, useRef, useState } from 'react'
import {
  Activity,
  AlertCircle,
  Check,
  CheckCircle2,
  Database,
  Download,
  Droplets,
  FileSpreadsheet,
  Flame,
  HardDrive,
  Info,
  Loader2,
  LogIn,
  LogOut,
  Save,
  Scale,
  Shield,
  Sparkles,
  Upload,
} from 'lucide-react'
import { SyncStatusBadge, useAuth } from '../auth'
import {
  exportBackupJson,
  exportExerciseLogCsv,
  exportFoodLogCsv,
  exportSleepLogCsv,
  exportTherapyLogCsv,
  parseBackupJson,
  type ParsedBackup,
} from '../storage/backup'
import type {
  ActivityLevel,
  BiologicalSex,
  BmiCategory,
  Ethnicity,
  ExerciseEntry,
  FoodEntry,
  HealthTargets,
  SleepEntry,
  TherapyEntry,
  UserProfile,
} from '../types'
import { calcTargets } from './calculations'
import AiSettingsCard from './AiSettingsCard'
import type { GeminiSettings } from '../ai/useGeminiSettings'

const DEFAULT: UserProfile = {
  name: '',
  age: 30,
  sex: 'female',
  ethnicity: 'filipino-asian',
  weightKg: 60,
  heightCm: 160,
  activity: 'light',
}

const CATEGORY_STYLE: Record<BmiCategory, { label: string; cls: string }> = {
  underweight: { label: 'Underweight', cls: 'bg-sky-100 text-sky-800' },
  normal: { label: 'Normal', cls: 'bg-emerald-100 text-emerald-800' },
  overweight: { label: 'Overweight', cls: 'bg-amber-100 text-amber-800' },
  obese: { label: 'Obese', cls: 'bg-rose-100 text-rose-800' },
}

const GOAL_TEXT: Record<BmiCategory, string> = {
  underweight: 'Calorie surplus (+300 kcal) to support healthy weight gain',
  normal: 'Maintenance calories',
  overweight: 'Slight deficit (−300 kcal)',
  obese: 'Moderate deficit (−500 kcal)',
}

const field = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200'

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-sm font-medium text-slate-700">
      <span className="mb-1 block">{label}</span>
      {children}
    </label>
  )
}

function Stat({ label, value, unit }: { label: string; value: number | string; unit?: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 text-center">
      <div className="whitespace-nowrap text-[11px] uppercase tracking-wide text-slate-500">{label}</div>
      <div className="text-xl font-semibold">
        {value}
        {unit && <span className="ml-0.5 text-sm font-normal text-slate-500">{unit}</span>}
      </div>
    </div>
  )
}

function Results({ t }: { t: HealthTargets }) {
  const cat = CATEGORY_STYLE[t.bmiCategory]
  return (
    <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm">
      <h2 className="flex items-center gap-2 text-lg font-semibold"><Scale size={20} /> Your Health Targets</h2>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-3xl font-bold">{t.bmi.toFixed(1)}</span>
        <span className="text-sm text-slate-500">BMI (WHO Asia-Pacific)</span>
        <span className={`rounded-full px-3 py-1 text-sm font-medium ${cat.cls}`}>{cat.label}</span>
      </div>
      <div className="grid grid-cols-3 gap-3">
        <Stat label="BMR" value={t.bmr} unit="kcal" />
        <Stat label="TDEE" value={t.tdee} unit="kcal" />
        <Stat label="Target" value={t.calorieTarget} unit="kcal" />
      </div>
      <p className="flex items-center gap-2 text-sm text-slate-600"><Flame size={16} className="text-orange-500" /> {GOAL_TEXT[t.bmiCategory]}</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="Protein" value={t.proteinG} unit="g" />
        <Stat label="Carbs" value={t.carbsG} unit="g" />
        <Stat label="Fat" value={t.fatG} unit="g" />
        <Stat label="Sodium max" value={t.sodiumMg} unit="mg" />
      </div>
      <p className="flex items-center gap-2 text-xs text-slate-500"><Droplets size={14} /> Macros split: 20% protein · 50% carbs · 30% fat of your calorie target.</p>
    </section>
  )
}

export default function ProfilePage({
  profile,
  entries,
  exerciseLogs = [],
  sleepLogs = [],
  therapyLogs = [],
  onSave,
  onImportBackup,
  onLoadSampleWeek,
  aiSettings,
}: {
  profile: UserProfile | null
  entries: FoodEntry[]
  exerciseLogs?: ExerciseEntry[]
  sleepLogs?: SleepEntry[]
  therapyLogs?: TherapyEntry[]
  onSave: (p: UserProfile) => void
  onImportBackup: (backup: ParsedBackup) => void
  onLoadSampleWeek: () => number
  aiSettings?: GeminiSettings
}) {
  const { user, signOut, openSignIn } = useAuth()
  const [signingOut, setSigningOut] = useState(false)
  const [form, setForm] = useState<UserProfile>(profile ?? DEFAULT)
  const [saved, setSaved] = useState(false)
  const [dataNotice, setDataNotice] = useState<string | null>(null)
  const [dataError, setDataError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (profile) setForm(profile)
  }, [profile])

  const set = <K extends keyof UserProfile>(k: K, v: UserProfile[K]) => {
    setSaved(false)
    setForm((f) => ({ ...f, [k]: v }))
  }
  const num = (k: 'age' | 'weightKg' | 'heightCm') => (e: React.ChangeEvent<HTMLInputElement>) => set(k, Number(e.target.value))
  const valid = form.name.trim() && form.age > 0 && form.weightKg > 0 && form.heightCm > 0
  const live = form.weightKg > 0 && form.heightCm > 0 ? calcTargets(form) : null
  const todayStamp = new Date().toLocaleDateString('en-CA')

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setDataError(null)
    setDataNotice(null)
    try {
      const text = await file.text()
      const parsed = parseBackupJson(text)
      onImportBackup(parsed)
      const parts: string[] = []
      if (parsed.profile) parts.push(`profile (${parsed.profile.name})`)
      parts.push(`${parsed.foodEntries.length} food ${parsed.foodEntries.length === 1 ? 'entry' : 'entries'}`)
      if (parsed.hasExerciseLogs) {
        parts.push(
          `${parsed.exerciseLogs.length} exercise ${parsed.exerciseLogs.length === 1 ? 'log' : 'logs'}`,
        )
      }
      if (parsed.hasSleepLogs) {
        parts.push(`${parsed.sleepLogs.length} sleep ${parsed.sleepLogs.length === 1 ? 'log' : 'logs'}`)
      }
      if (parsed.hasTherapyLogs) {
        parts.push(`${parsed.therapyLogs.length} wellness ${parsed.therapyLogs.length === 1 ? 'log' : 'logs'}`)
      }
      setDataNotice(`Restored ${parts.join(', ')} from ${file.name}.`)
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Could not import backup file.')
    }
  }

  const handleLoadSample = () => {
    setDataError(null)
    const count = onLoadSampleWeek()
    setDataNotice(`Loaded 7 days of sample Filipino meals (${count} entries). Check Dashboard, Calendar & Trends, and Insights!`)
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl font-bold">{profile ? 'Profile & About' : 'Welcome! Set up your profile'}</h1>
        <p className="text-slate-600">Tell us about yourself to personalize your daily targets.</p>
      </header>

      {/* Account & Session Controls */}
      <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
              <Shield size={20} className="text-emerald-600" /> Account &amp; Session
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              {user ? (
                <>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-0.5 text-xs font-semibold text-emerald-800">
                    <CheckCircle2 size={13} className="text-emerald-600" />
                    Signed in · {user.email}
                  </span>
                  <SyncStatusBadge />
                </>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-0.5 text-xs font-semibold text-slate-700">
                  <HardDrive size={13} className="text-slate-500" />
                  Guest Mode · Local Device Only
                </span>
              )}
            </div>
          </div>

          {user ? (
            <button
              type="button"
              disabled={signingOut}
              onClick={() => {
                setSigningOut(true)
                void signOut().finally(() => setSigningOut(false))
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {signingOut ? <Loader2 size={16} className="animate-spin" /> : <LogOut size={16} />}
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={openSignIn}
              className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <LogIn size={16} /> Sign In to Sync
            </button>
          )}
        </div>

        <p className="text-xs text-slate-500">
          {user
            ? 'You remain automatically signed in on this browser until you sign out. Signing out clears local profile and meal logs on this device for privacy while preserving any optional device Gemini API key.'
            : 'Your profile and meal logs are saved locally in this browser and work offline. Sign in or create an account anytime.'}
        </p>
      </section>

      <form
        className="grid gap-4 rounded-2xl bg-white p-5 shadow-sm sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!valid) return
          onSave({ ...form, name: form.name.trim() })
          setSaved(true)
        }}
      >
        <Field label="Name"><input className={field} value={form.name} onChange={(e) => set('name', e.target.value)} required /></Field>
        <Field label="Age"><input className={field} type="number" min={10} max={110} value={form.age} onChange={num('age')} required /></Field>
        <Field label="Biological Sex">
          <select className={field} value={form.sex} onChange={(e) => set('sex', e.target.value as BiologicalSex)}>
            <option value="female">Female</option>
            <option value="male">Male</option>
          </select>
        </Field>
        <Field label="Ethnicity">
          <select className={field} value={form.ethnicity} onChange={(e) => set('ethnicity', e.target.value as Ethnicity)}>
            <option value="filipino-asian">Filipino / Asian</option>
            <option value="other-asian">Other Asian</option>
            <option value="non-asian">Non-Asian</option>
          </select>
        </Field>
        <Field label="Weight (kg)"><input className={field} type="number" step="0.1" min={20} max={300} value={form.weightKg} onChange={num('weightKg')} required /></Field>
        <Field label="Height (cm)"><input className={field} type="number" step="0.1" min={100} max={250} value={form.heightCm} onChange={num('heightCm')} required /></Field>
        <div className="sm:col-span-2">
          <Field label="Activity Level">
            <select className={field} value={form.activity} onChange={(e) => set('activity', e.target.value as ActivityLevel)}>
              <option value="sedentary">Sedentary (little or no exercise)</option>
              <option value="light">Lightly Active (1–3 days/week)</option>
              <option value="moderate">Moderate (3–5 days/week)</option>
              <option value="very-active">Very Active (6–7 days/week)</option>
            </select>
          </Field>
        </div>
        <div className="flex items-center gap-3 sm:col-span-2">
          <button type="submit" disabled={!valid} className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 font-medium text-white hover:bg-emerald-700 disabled:opacity-50">
            <Save size={18} /> Save profile
          </button>
          {saved && <span className="text-sm text-emerald-700">Saved!</span>}
        </div>
      </form>

      {live && <Results t={live} />}

      {aiSettings && <AiSettingsCard settings={aiSettings} />}

      {/* Data Backup & Sample Week */}
      <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <Database size={20} className="text-emerald-600" /> Data Backup &amp; Demo Tools
          </h2>
          <p className="text-sm text-slate-600">
            Your logs are stored locally in this browser ({entries.length} food{' '}
            {entries.length === 1 ? 'entry' : 'entries'}, {exerciseLogs.length} exercise{' '}
            {exerciseLogs.length === 1 ? 'log' : 'logs'}, {sleepLogs.length} sleep{' '}
            {sleepLogs.length === 1 ? 'log' : 'logs'}, {therapyLogs.length} wellness{' '}
            {therapyLogs.length === 1 ? 'log' : 'logs'}). Export a backup anytime so you never lose your data.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => {
              setDataError(null)
              exportBackupJson(profile, entries, todayStamp, exerciseLogs, sleepLogs, therapyLogs)
              setDataNotice('Exported JSON backup file (profile, food, exercise, sleep, and wellness logs).')
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Download size={16} /> Export JSON
          </button>

          <button
            type="button"
            disabled={entries.length === 0}
            onClick={() => {
              setDataError(null)
              exportFoodLogCsv(entries, todayStamp)
              setDataNotice(`Exported ${entries.length} food entries to CSV.`)
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <FileSpreadsheet size={16} /> Export Food CSV
          </button>

          <button
            type="button"
            disabled={exerciseLogs.length === 0}
            onClick={() => {
              setDataError(null)
              exportExerciseLogCsv(exerciseLogs, todayStamp)
              setDataNotice(`Exported ${exerciseLogs.length} exercise logs to CSV.`)
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <FileSpreadsheet size={16} /> Export Exercise CSV
          </button>

          <button
            type="button"
            disabled={sleepLogs.length === 0}
            onClick={() => {
              setDataError(null)
              exportSleepLogCsv(sleepLogs, todayStamp)
              setDataNotice(`Exported ${sleepLogs.length} sleep logs to CSV.`)
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <FileSpreadsheet size={16} /> Export Sleep CSV
          </button>

          <button
            type="button"
            disabled={therapyLogs.length === 0}
            onClick={() => {
              setDataError(null)
              exportTherapyLogCsv(therapyLogs, todayStamp)
              setDataNotice(`Exported ${therapyLogs.length} wellness logs to CSV.`)
            }}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <FileSpreadsheet size={16} /> Export Wellness CSV
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Upload size={16} /> Import Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleImportFile(e)}
            className="hidden"
            aria-label="Import JSON backup file"
          />

          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-100"
          >
            <Sparkles size={16} /> Load Sample Week Data
          </button>
        </div>

        {dataNotice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
            <Check size={16} className="shrink-0" /> {dataNotice}
          </div>
        )}
        {dataError && (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            <AlertCircle size={16} className="mt-0.5 shrink-0" /> {dataError}
          </div>
        )}
      </section>

      <section className="space-y-3 rounded-2xl bg-white p-5 shadow-sm">
        <h2 className="flex items-center gap-2 text-lg font-semibold"><Info size={20} /> About</h2>
        <h3 className="font-medium">Asia-Pacific BMI scale</h3>
        <p className="text-sm text-slate-600">
          Asian populations, including Filipinos, tend to carry more body fat and higher metabolic risk at a lower BMI than
          people of European descent. The WHO Asia-Pacific guidelines therefore use lower cutoffs:
        </p>
        <table className="w-full text-sm">
          <tbody className="divide-y divide-slate-100">
            <tr><td className="py-1">Underweight</td><td>&lt; 18.5</td></tr>
            <tr><td className="py-1">Normal</td><td>18.5 – 22.9</td></tr>
            <tr><td className="py-1">Overweight</td><td>23.0 – 24.9</td></tr>
            <tr><td className="py-1">Obese</td><td>≥ 25.0</td></tr>
          </tbody>
        </table>
        <h3 className="flex items-center gap-2 font-medium"><Activity size={16} /> How nutrition tracking works</h3>
        <p className="text-sm text-slate-600">
          Your BMR (Mifflin-St Jeor) is multiplied by an activity factor to get TDEE, then adjusted by your BMI status to set a
          daily calorie target. Each food you log adds calories, protein, carbs, fat and sodium to that day's totals, which the
          Dashboard compares against your targets. Sodium is capped at 2,000 mg/day, the WHO recommendation. Your data is
          stored only in this browser.
        </p>
        <p className="text-xs text-slate-500">This app is informational and not a substitute for professional medical advice.</p>
      </section>
    </div>
  )
}

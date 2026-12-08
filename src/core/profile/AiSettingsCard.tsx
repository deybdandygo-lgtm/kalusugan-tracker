import { useEffect, useRef, useState } from 'react'
import { Check, Eye, EyeOff, KeyRound, Loader2, PlugZap, ShieldCheck, Sparkles, Trash2, X } from 'lucide-react'
import { testGeminiConnection, type ConnectionTestResult } from '../ai/gemini'
import type { GeminiSettings } from '../ai/useGeminiSettings'
import { GEMINI_MODELS, type GeminiModel } from '../types'

const MODEL_LABELS: Record<GeminiModel, string> = {
  'gemini-4-hydrogen': 'gemini-4-hydrogen (default, deeper coaching)',
  'gemini-3.8-flash': 'gemini-3.8-flash (fallback, faster)',
}

export default function AiSettingsCard({ settings }: { settings: GeminiSettings }) {
  const { apiKey, model, saveApiKey, clearApiKey, saveModel } = settings
  const [draft, setDraft] = useState(apiKey)
  const [showKey, setShowKey] = useState(false)
  const [testing, setTesting] = useState(false)
  const [result, setResult] = useState<ConnectionTestResult | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  useEffect(() => setDraft(apiKey), [apiKey])
  useEffect(() => () => abortRef.current?.abort(), [])

  const dirty = draft.trim() !== apiKey
  const masked = apiKey ? `${apiKey.slice(0, 4)}…${apiKey.slice(-4)}` : null

  const handleSave = () => {
    saveApiKey(draft)
    setResult(null)
    setNotice(draft.trim() ? 'API key saved to this browser.' : 'API key removed.')
  }

  const handleTest = async () => {
    const key = draft.trim()
    if (!key) return
    if (dirty) saveApiKey(key)
    abortRef.current?.abort()
    const ctrl = new AbortController()
    abortRef.current = ctrl
    setTesting(true)
    setResult(null)
    setNotice(null)
    const res = await testGeminiConnection(key, model, ctrl.signal)
    if (abortRef.current === ctrl) {
      setResult(res)
      setTesting(false)
    }
  }

  const handleClear = () => {
    abortRef.current?.abort()
    clearApiKey()
    setDraft('')
    setShowKey(false)
    setTesting(false)
    setResult(null)
    setNotice('API key cleared from this browser. Insights will use the offline analyzer.')
  }

  return (
    <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-slate-900">
            <Sparkles size={20} className="text-emerald-600" /> Gemini AI Coaching &amp; Photo Logger (Optional)
          </h2>
          <p className="text-sm text-slate-600">
            Bring your own Google AI Studio API key to unlock personalized AI nutrition coaching on the Insights tab.
          </p>
        </div>
        <span
          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
            apiKey ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
          }`}
        >
          {apiKey ? `Key saved · ${masked}` : 'No key — offline analyzer'}
        </span>
      </div>

      <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
        <label className="block text-sm font-medium text-slate-700">
          <span className="mb-1 flex items-center gap-1.5">
            <KeyRound size={14} /> Google AI Studio API key
          </span>
          <div className="relative">
            <input
              type={showKey ? 'text' : 'password'}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value)
                setResult(null)
                setNotice(null)
              }}
              placeholder="Paste your API key"
              autoComplete="off"
              spellCheck={false}
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-10 font-mono text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
            />
            <button
              type="button"
              onClick={() => setShowKey((s) => !s)}
              aria-label={showKey ? 'Hide API key' : 'Show API key'}
              title={showKey ? 'Hide key' : 'Show key'}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            >
              {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </label>

        <label className="block text-sm font-medium text-slate-700">
          <span className="mb-1 block">Model</span>
          <select
            value={model}
            onChange={(e) => {
              saveModel(e.target.value as GeminiModel)
              setResult(null)
            }}
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none sm:w-auto"
          >
            {GEMINI_MODELS.map((m) => (
              <option key={m} value={m}>
                {MODEL_LABELS[m]}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex flex-wrap gap-2.5">
        <button
          type="button"
          onClick={handleSave}
          disabled={!dirty}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          <Check size={16} /> Save Key
        </button>
        <button
          type="button"
          onClick={() => void handleTest()}
          disabled={!draft.trim() || testing}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
        >
          {testing ? <Loader2 size={16} className="animate-spin" /> : <PlugZap size={16} />} Test Connection
        </button>
        <button
          type="button"
          onClick={handleClear}
          disabled={!apiKey && !draft}
          className="inline-flex items-center gap-2 rounded-lg border border-rose-200 bg-white px-3.5 py-2 text-sm font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-50"
        >
          <Trash2 size={16} /> Clear Key
        </button>
      </div>

      {result && (
        <div
          className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-sm ${
            result.ok ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {result.ok ? <Check size={16} className="mt-0.5 shrink-0" /> : <X size={16} className="mt-0.5 shrink-0" />}
          {result.message}
        </div>
      )}
      {notice && !result && <div className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600">{notice}</div>}

      <p className="flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
        <ShieldCheck size={16} className="mt-0.5 shrink-0 text-emerald-600" />
        <span>
          Your key stays strictly in this browser&apos;s local storage. It is never uploaded to any Kalusugan server and is
          excluded from JSON/CSV backups. AI requests go directly from your browser to Google&apos;s Gemini API using your key.
          Get a free key at{' '}
          <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="font-medium text-emerald-700 underline">
            aistudio.google.com/apikey
          </a>
          .
        </span>
      </p>
    </section>
  )
}

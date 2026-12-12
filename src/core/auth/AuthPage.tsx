import { useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  HardDrive,
  HeartPulse,
  Info,
  Loader2,
  Lock,
  LogIn,
  Mail,
  UserPlus,
} from 'lucide-react'
import { useAuth } from './AuthContext'

type AuthTab = 'signin' | 'signup'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function AuthPage() {
  const { signInWithEmail, signUpWithEmail, continueAsGuest, isConfigured } = useAuth()
  const [mode, setMode] = useState<AuthTab>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [infoMessage, setInfoMessage] = useState<string | null>(null)

  const switchMode = (nextMode: AuthTab) => {
    setMode(nextMode)
    setError(null)
    setInfoMessage(null)
  }

  const validateForm = (): string | null => {
    const trimmedEmail = email.trim()
    if (!trimmedEmail) return 'Please enter your email address.'
    if (!EMAIL_PATTERN.test(trimmedEmail)) return 'Please enter a valid email address (for example, juan@example.com).'
    if (!password) return 'Please enter your password.'
    if (mode === 'signup') {
      if (password.length < 6) return 'Password must be at least 6 characters long.'
      if (password !== confirmPassword) return 'Passwords do not match. Please re-enter your password.'
    }
    return null
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setInfoMessage(null)

    const validationError = validateForm()
    if (validationError) {
      setError(validationError)
      return
    }

    setSubmitting(true)
    if (mode === 'signin') {
      const res = await signInWithEmail(email, password)
      setSubmitting(false)
      if (res.error) setError(res.error)
    } else {
      const res = await signUpWithEmail(email, password)
      setSubmitting(false)
      if (res.error) {
        setError(res.error)
      } else if (res.needsEmailConfirmation) {
        setInfoMessage(
          'Account created! Please check your email inbox for a confirmation link, then sign in below.',
        )
        setMode('signin')
        setPassword('')
        setConfirmPassword('')
      }
    }
  }

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-10">
      <div className="mx-auto w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center">
          <div className="mx-auto mb-3 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600 text-white shadow-sm">
            <HeartPulse size={26} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Kalusugan</h1>
          <p className="mt-1 text-sm text-slate-600">
            Filipino personal health &amp; nutrition tracker
          </p>
        </div>

        {/* Auth Card */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {/* Mode Tabs */}
          <div className="mb-5 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'signin' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LogIn size={16} /> Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'signup' ? 'bg-white text-emerald-700 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserPlus size={16} /> Create Account
            </button>
          </div>

          {!isConfigured && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900">
              <Info size={16} className="mt-0.5 shrink-0 text-amber-700" />
              <span>
                Cloud authentication is not configured yet (<code className="font-mono">VITE_SUPABASE_URL</code>). Use{' '}
                <strong>Continue as Guest</strong> below for full offline local tracking.
              </span>
            </div>
          )}

          {infoMessage && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800">
              <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-emerald-600" />
              <span>{infoMessage}</span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-sm text-rose-700"
            >
              <AlertCircle size={16} className="mt-0.5 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
            <label className="block text-sm font-medium text-slate-700">
              <span className="mb-1 flex items-center gap-1.5">
                <Mail size={14} className="text-slate-500" /> Email address
              </span>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value)
                  setError(null)
                }}
                placeholder="juan@example.com"
                autoComplete="email"
                required
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
              />
            </label>

            <label className="block text-sm font-medium text-slate-700">
              <span className="mb-1 flex items-center gap-1.5">
                <Lock size={14} className="text-slate-500" /> Password
              </span>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value)
                    setError(null)
                  }}
                  placeholder={mode === 'signup' ? 'At least 6 characters' : 'Enter your password'}
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-10 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </label>

            {mode === 'signup' && (
              <label className="block text-sm font-medium text-slate-700">
                <span className="mb-1 flex items-center gap-1.5">
                  <Lock size={14} className="text-slate-500" /> Confirm password
                </span>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value)
                    setError(null)
                  }}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  required
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
                />
              </label>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-emerald-700 disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 size={18} className="animate-spin" />
                  {mode === 'signin' ? 'Signing in…' : 'Creating account…'}
                </>
              ) : mode === 'signin' ? (
                <>
                  <LogIn size={18} /> Sign In
                </>
              ) : (
                <>
                  <UserPlus size={18} /> Create Account
                </>
              )}
            </button>
          </form>
        </div>

        {/* Divider */}
        <div className="relative flex items-center py-1">
          <div className="grow border-t border-slate-200" />
          <span className="mx-3 shrink text-xs font-medium uppercase tracking-wider text-slate-400">or</span>
          <div className="grow border-t border-slate-200" />
        </div>

        {/* Prominent Continue as Guest CTA */}
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4">
          <button
            type="button"
            onClick={continueAsGuest}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-600 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-700 shadow-xs transition hover:bg-emerald-600 hover:text-white"
          >
            <HardDrive size={18} />
            Continue as Guest (Local Device Only)
            <ArrowRight size={16} />
          </button>
          <p className="mt-2 text-center text-xs text-slate-600">
            Works 100% offline. Your profile and meal logs stay saved privately on this device, and you can export JSON/CSV backups anytime.
          </p>
        </div>
      </div>
    </div>
  )
}

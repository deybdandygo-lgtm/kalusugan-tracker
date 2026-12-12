import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { clearUserSessionData, storage } from '../storage'
import { isSupabaseConfigured, supabase } from './supabaseClient'

export interface AuthActionResult {
  error: string | null
  needsEmailConfirmation?: boolean
}

export interface AuthContextValue {
  user: User | null
  session: Session | null
  loading: boolean
  isGuestMode: boolean
  isConfigured: boolean
  signInWithEmail: (email: string, password: string) => Promise<AuthActionResult>
  signUpWithEmail: (email: string, password: string) => Promise<AuthActionResult>
  signOut: () => Promise<void>
  continueAsGuest: () => void
  openSignIn: () => void
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

function formatAuthError(err: unknown): string {
  const message = err instanceof Error ? err.message : String(err ?? '')
  const lower = message.toLowerCase()
  if (lower.includes('failed to fetch') || lower.includes('networkerror') || lower.includes('load failed')) {
    return 'Unable to reach the authentication server. Check your internet connection or continue as a guest.'
  }
  if (lower.includes('invalid login credentials')) {
    return 'Incorrect email or password. Please double-check your credentials and try again.'
  }
  if (lower.includes('email not confirmed')) {
    return 'Please confirm your email address from your inbox before signing in.'
  }
  if (lower.includes('user already registered')) {
    return 'An account with this email already exists. Try signing in instead.'
  }
  return message || 'Authentication failed. Please try again.'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured)
  const [isGuestMode, setIsGuestMode] = useState<boolean>(() => Boolean(storage.get('guestMode')))

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }

    let mounted = true

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return
        const activeSession = data.session ?? null
        setSession(activeSession)
        setUser(activeSession?.user ?? null)
        if (activeSession?.user) {
          setIsGuestMode(false)
          storage.remove('guestMode')
        }
      })
      .catch(() => {
        if (!mounted) return
        setSession(null)
        setUser(null)
      })
      .finally(() => {
        if (mounted) setLoading(false)
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return
      setSession(nextSession)
      setUser(nextSession?.user ?? null)
      if (nextSession?.user) {
        setIsGuestMode(false)
        storage.remove('guestMode')
      }
      setLoading(false)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  const signInWithEmail = useCallback(async (email: string, password: string): Promise<AuthActionResult> => {
    const trimmedEmail = email.trim()
    if (!trimmedEmail) return { error: 'Please enter your email address.' }
    if (!password) return { error: 'Please enter your password.' }
    if (!supabase) {
      return {
        error:
          'Cloud sign-in is not configured on this build (missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY). You can use Kalusugan offline via Continue as Guest.',
      }
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      })
      if (error) return { error: formatAuthError(error) }

      if (data.session) {
        setSession(data.session)
        setUser(data.user)
        setIsGuestMode(false)
        storage.remove('guestMode')
      }
      return { error: null }
    } catch (err) {
      return { error: formatAuthError(err) }
    }
  }, [])

  const signUpWithEmail = useCallback(async (email: string, password: string): Promise<AuthActionResult> => {
    const trimmedEmail = email.trim()
    if (!trimmedEmail) return { error: 'Please enter a valid email address.' }
    if (password.length < 6) return { error: 'Password must be at least 6 characters long.' }
    if (!supabase) {
      return {
        error:
          'Cloud account creation is not configured on this build (missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY). You can use Kalusugan offline via Continue as Guest.',
      }
    }

    try {
      const { data, error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
      })
      if (error) return { error: formatAuthError(error) }

      // Supabase returns empty identities when an obfuscated duplicate email signs up.
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        return { error: 'An account with this email already exists. Try signing in instead.' }
      }

      if (data.session) {
        setSession(data.session)
        setUser(data.user)
        setIsGuestMode(false)
        storage.remove('guestMode')
        return { error: null, needsEmailConfirmation: false }
      }

      return { error: null, needsEmailConfirmation: true }
    } catch (err) {
      return { error: formatAuthError(err) }
    }
  }, [])

  const signOut = useCallback(async (): Promise<void> => {
    if (supabase) {
      try {
        await supabase.auth.signOut()
      } catch {
        // Proceed with local cleanup even if offline when signing out.
      }
    }
    clearUserSessionData()
    setSession(null)
    setUser(null)
    setIsGuestMode(false)
  }, [])

  const continueAsGuest = useCallback(() => {
    storage.set('guestMode', true)
    setIsGuestMode(true)
  }, [])

  const openSignIn = useCallback(() => {
    storage.remove('guestMode')
    setIsGuestMode(false)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      session,
      loading,
      isGuestMode,
      isConfigured: isSupabaseConfigured,
      signInWithEmail,
      signUpWithEmail,
      signOut,
      continueAsGuest,
      openSignIn,
    }),
    [user, session, loading, isGuestMode, signInWithEmail, signUpWithEmail, signOut, continueAsGuest, openSignIn],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside an <AuthProvider>')
  }
  return ctx
}

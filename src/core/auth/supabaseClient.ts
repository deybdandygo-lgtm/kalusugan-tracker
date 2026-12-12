import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const rawUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? ''
const rawAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? ''

function initSupabaseClient(): SupabaseClient | null {
  if (!rawUrl || !rawAnonKey) return null
  if (!/^https?:\/\//i.test(rawUrl)) return null

  try {
    return createClient(rawUrl, rawAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  } catch {
    return null
  }
}

/**
 * Shared Supabase client instance, or `null` when VITE_SUPABASE_URL /
 * VITE_SUPABASE_ANON_KEY are not configured so offline & guest modes never crash.
 */
export const supabase: SupabaseClient | null = initSupabaseClient()
export const isSupabaseConfigured: boolean = supabase !== null

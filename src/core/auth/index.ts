export { AuthProvider, useAuth, type AuthActionResult, type AuthContextValue } from './AuthContext'
export { default as AuthPage } from './AuthPage'
export { default as SyncStatusBadge } from './SyncStatusBadge'
export {
  CloudSyncProvider,
  useCloudSync,
  type CloudSyncContextValue,
  type SyncStatus,
} from './useCloudSync'
export {
  fetchCloudProfile,
  upsertCloudProfile,
  fetchCloudFoodEntries,
  upsertCloudFoodEntries,
  deleteCloudFoodEntry,
  deleteCloudFoodEntries,
} from './cloudSync'
export { supabase, isSupabaseConfigured } from './supabaseClient'

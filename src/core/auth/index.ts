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
  fetchCloudExerciseEntries,
  upsertCloudExerciseEntries,
  deleteCloudExerciseEntry,
  deleteCloudExerciseEntries,
  fetchCloudSleepEntries,
  upsertCloudSleepEntries,
  deleteCloudSleepEntry,
  deleteCloudSleepEntries,
  fetchCloudTherapyEntries,
  upsertCloudTherapyEntries,
  deleteCloudTherapyEntry,
  deleteCloudTherapyEntries,
} from './cloudSync'
export { supabase, isSupabaseConfigured } from './supabaseClient'

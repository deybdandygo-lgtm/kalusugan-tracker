import {
  DEFAULT_GEMINI_MODEL,
  isGeminiModel,
  type ExerciseEntry,
  type FoodEntry,
  type GeminiModel,
  type SleepEntry,
  type TherapyEntry,
  type UserProfile,
} from '../types'

const PREFIX = 'kalusugan:'

/** Typed key -> value map. Add new module keys here (e.g. exercise, sleep). */
export interface StorageSchema {
  profile: UserProfile
  foodEntries: FoodEntry[]
  exerciseLogs: ExerciseEntry[]
  sleepLogs: SleepEntry[]
  therapyLogs: TherapyEntry[]
  /** Private BYOK Google AI Studio key. Never exported in backups. */
  geminiApiKey: string
  geminiModel: GeminiModel
  /** Cached AI insight reports keyed by date + log signature. */
  aiInsightsCache: Record<string, unknown>
  /** Whether the user chose to continue in local-only guest mode. */
  guestMode: boolean
}

/** Keys that must never leave the browser (excluded from backups/exports). */
export const PRIVATE_STORAGE_KEYS: ReadonlyArray<keyof StorageSchema> = ['geminiApiKey']

export const storage = {
  get<K extends keyof StorageSchema>(key: K): StorageSchema[K] | null {
    try {
      const raw = localStorage.getItem(PREFIX + key)
      return raw ? (JSON.parse(raw) as StorageSchema[K]) : null
    } catch {
      return null
    }
  },
  set<K extends keyof StorageSchema>(key: K, value: StorageSchema[K]): void {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  },
  remove<K extends keyof StorageSchema>(key: K): void {
    localStorage.removeItem(PREFIX + key)
  },
}

/**
 * Reads food entries from `kalusugan:foodEntries` (falling back to any legacy
 * `kalusugan:foodLogs` key if present) so local data is always preserved.
 */
export function getStoredFoodEntries(): FoodEntry[] {
  const entries = storage.get('foodEntries')
  if (Array.isArray(entries) && entries.length > 0) return entries
  try {
    const legacy = localStorage.getItem(PREFIX + 'foodLogs')
    if (legacy) {
      const parsed = JSON.parse(legacy)
      if (Array.isArray(parsed)) return parsed as FoodEntry[]
    }
  } catch {
    // Ignore malformed legacy data.
  }
  return Array.isArray(entries) ? entries : []
}

/**
 * Reads exercise logs from `kalusugan:exerciseLogs`.
 */
export function getStoredExerciseLogs(): ExerciseEntry[] {
  const entries = storage.get('exerciseLogs')
  return Array.isArray(entries) ? entries : []
}

export function setStoredExerciseLogs(entries: ExerciseEntry[]): void {
  storage.set('exerciseLogs', entries)
}

export function clearStoredExerciseLogs(): void {
  storage.remove('exerciseLogs')
}

/**
 * Reads sleep logs from `kalusugan:sleepLogs`.
 */
export function getStoredSleepLogs(): SleepEntry[] {
  const entries = storage.get('sleepLogs')
  return Array.isArray(entries) ? entries : []
}

export function setStoredSleepLogs(entries: SleepEntry[]): void {
  storage.set('sleepLogs', entries)
}

export function clearStoredSleepLogs(): void {
  storage.remove('sleepLogs')
}

/**
 * Reads mental wellness / therapy logs from `kalusugan:therapyLogs`.
 */
export function getStoredTherapyLogs(): TherapyEntry[] {
  const entries = storage.get('therapyLogs')
  return Array.isArray(entries) ? entries : []
}

export function setStoredTherapyLogs(entries: TherapyEntry[]): void {
  storage.set('therapyLogs', entries)
}

export function clearStoredTherapyLogs(): void {
  storage.remove('therapyLogs')
}

// --- Gemini BYOK helpers ----------------------------------------------------

export function getGeminiApiKey(): string {
  const key = storage.get('geminiApiKey')
  return typeof key === 'string' ? key.trim() : ''
}

export function setGeminiApiKey(key: string): void {
  const trimmed = key.trim()
  if (trimmed) storage.set('geminiApiKey', trimmed)
  else storage.remove('geminiApiKey')
}

export function clearGeminiApiKey(): void {
  storage.remove('geminiApiKey')
  storage.remove('aiInsightsCache')
}

export function getGeminiModel(): GeminiModel {
  const model = storage.get('geminiModel')
  return isGeminiModel(model) ? model : DEFAULT_GEMINI_MODEL
}

export function setGeminiModel(model: GeminiModel): void {
  storage.set('geminiModel', model)
}

// --- Auth & session cleanup helpers -----------------------------------------

/**
 * Clears user-specific profile and meal data on sign-out so another user on the
 * same browser cannot see the previous user's health data.
 *
 * Device-level BYOK settings (`kalusugan:geminiApiKey` and `kalusugan:geminiModel`)
 * are intentionally preserved across sign-out; users can clear the key anytime
 * from Profile -> Gemini AI Settings.
 */
export function clearUserSessionData(): void {
  storage.remove('profile')
  storage.remove('foodEntries')
  storage.remove('exerciseLogs')
  storage.remove('sleepLogs')
  storage.remove('therapyLogs')
  storage.remove('aiInsightsCache')
  storage.remove('guestMode')
  try {
    localStorage.removeItem(PREFIX + 'foodLogs')
  } catch {
    // Ignore storage access errors in restricted browsing contexts.
  }
}

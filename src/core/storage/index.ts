import { DEFAULT_GEMINI_MODEL, isGeminiModel, type FoodEntry, type GeminiModel, type UserProfile } from '../types'

const PREFIX = 'kalusugan:'

/** Typed key -> value map. Add new module keys here (e.g. exercise, sleep). */
export interface StorageSchema {
  profile: UserProfile
  foodEntries: FoodEntry[]
  /** Private BYOK Google AI Studio key. Never exported in backups. */
  geminiApiKey: string
  geminiModel: GeminiModel
  /** Cached AI insight reports keyed by date + log signature. */
  aiInsightsCache: Record<string, unknown>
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

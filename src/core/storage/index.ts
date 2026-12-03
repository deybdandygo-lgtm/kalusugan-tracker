import type { FoodEntry, UserProfile } from '../types'

const PREFIX = 'kalusugan:'

/** Typed key -> value map. Add new module keys here (e.g. exercise, sleep). */
export interface StorageSchema {
  profile: UserProfile
  foodEntries: FoodEntry[]
}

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

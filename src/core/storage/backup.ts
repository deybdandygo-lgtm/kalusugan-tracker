import type { ActivityLevel, BiologicalSex, Ethnicity, FoodEntry, FoodSource, MealType, UserProfile } from '../types'
import { PRIVATE_STORAGE_KEYS } from './index'

/** Field names that must never be written to (or read from) a backup file. */
const PRIVATE_FIELD_NAMES = new Set<string>([...PRIVATE_STORAGE_KEYS, 'kalusugan:geminiApiKey', 'apiKey'])

export interface BackupPayload {
  version: 1
  exportedAt: string
  profile: UserProfile | null
  foodEntries: FoodEntry[]
}

const VALID_SEX: BiologicalSex[] = ['male', 'female']
const VALID_ETHNICITY: Ethnicity[] = ['filipino-asian', 'other-asian', 'non-asian']
const VALID_ACTIVITY: ActivityLevel[] = ['sedentary', 'light', 'moderate', 'very-active']
const VALID_MEALS: MealType[] = ['Breakfast', 'Lunch', 'Dinner', 'Meryenda']
const VALID_SOURCES: FoodSource[] = ['database', 'manual', 'packaged', 'photo-ai']

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

export function exportBackupJson(profile: UserProfile | null, foodEntries: FoodEntry[], dateStamp: string) {
  // Only whitelisted fields are serialized. Private keys (PRIVATE_STORAGE_KEYS,
  // e.g. kalusugan:geminiApiKey) and AI caches are intentionally never included.
  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    profile,
    foodEntries,
  }
  const json = JSON.stringify(payload, (k, v) => (PRIVATE_FIELD_NAMES.has(k) ? undefined : v), 2)
  triggerDownload(`kalusugan-backup-${dateStamp}.json`, json, 'application/json')
}

function csvCell(value: string | number): string {
  const s = String(value)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

export function exportFoodLogCsv(foodEntries: FoodEntry[], dateStamp: string) {
  const header = ['date', 'mealType', 'name', 'servingSize', 'calories', 'protein_g', 'carbs_g', 'fat_g', 'sodium_mg', 'source', 'healthTags']
  const rows = foodEntries.map((e) =>
    [
      e.date,
      e.mealType,
      e.name,
      e.servingSize,
      e.calories,
      e.protein,
      e.carbs,
      e.fat,
      e.sodium,
      e.source,
      e.healthTags.join('; '),
    ]
      .map(csvCell)
      .join(','),
  )
  const csv = [header.join(','), ...rows].join('\r\n')
  triggerDownload(`kalusugan-food-log-${dateStamp}.csv`, csv, 'text/csv;charset=utf-8')
}

function isValidProfile(obj: unknown): obj is UserProfile {
  if (!obj || typeof obj !== 'object') return false
  const p = obj as Record<string, unknown>
  return (
    typeof p.name === 'string' &&
    p.name.trim().length > 0 &&
    typeof p.age === 'number' &&
    p.age > 0 &&
    typeof p.weightKg === 'number' &&
    p.weightKg > 0 &&
    typeof p.heightCm === 'number' &&
    p.heightCm > 0 &&
    VALID_SEX.includes(p.sex as BiologicalSex) &&
    VALID_ETHNICITY.includes(p.ethnicity as Ethnicity) &&
    VALID_ACTIVITY.includes(p.activity as ActivityLevel)
  )
}

function sanitizeEntry(obj: unknown): FoodEntry | null {
  if (!obj || typeof obj !== 'object') return null
  const e = obj as Record<string, unknown>
  if (typeof e.id !== 'string' || typeof e.date !== 'string' || typeof e.name !== 'string') return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) return null
  const mealType: MealType = VALID_MEALS.includes(e.mealType as MealType) ? (e.mealType as MealType) : 'Lunch'
  const source: FoodSource = VALID_SOURCES.includes(e.source as FoodSource) ? (e.source as FoodSource) : 'manual'
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0)
  return {
    id: e.id,
    date: e.date,
    mealType,
    name: e.name.trim(),
    servingSize: typeof e.servingSize === 'string' && e.servingSize.trim() ? e.servingSize.trim() : '1 serving',
    calories: Math.round(num(e.calories)),
    protein: Math.round(num(e.protein) * 10) / 10,
    carbs: Math.round(num(e.carbs) * 10) / 10,
    fat: Math.round(num(e.fat) * 10) / 10,
    sodium: Math.round(num(e.sodium)),
    source,
    healthTags: Array.isArray(e.healthTags) ? e.healthTags.filter((t): t is string => typeof t === 'string') : [],
  }
}

export interface ParsedBackup {
  profile: UserProfile | null
  foodEntries: FoodEntry[]
}

export function parseBackupJson(rawText: string): ParsedBackup {
  let parsed: unknown
  try {
    parsed = JSON.parse(rawText)
  } catch {
    throw new Error('Invalid JSON file. Please select a valid Kalusugan backup file.')
  }
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Backup file format is not recognized.')
  }
  const data = parsed as Record<string, unknown>
  const profile = isValidProfile(data.profile) ? data.profile : null
  const rawEntries = Array.isArray(data.foodEntries) ? data.foodEntries : []
  const foodEntries = rawEntries.map(sanitizeEntry).filter((e): e is FoodEntry => e !== null)

  if (!profile && foodEntries.length === 0) {
    throw new Error('No valid profile or food entries were found in this backup file.')
  }
  return { profile, foodEntries }
}

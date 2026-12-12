import type {
  ActivityLevel,
  BiologicalSex,
  Ethnicity,
  FoodEntry,
  FoodSource,
  MealType,
  UserProfile,
} from '../types'
import { supabase } from './supabaseClient'

/**
 * Expected Supabase tables (with Row Level Security enabled for `auth.uid()`):
 *
 * - `profiles`:
 *   id uuid primary key references auth.users(id) on delete cascade,
 *   name text not null,
 *   age integer not null,
 *   sex text not null,
 *   ethnicity text not null,
 *   weight_kg numeric not null,
 *   height_cm numeric not null,
 *   activity text not null,
 *   updated_at timestamptz not null default now()
 *
 * - `food_entries`:
 *   user_id uuid not null references auth.users(id) on delete cascade,
 *   id text not null,
 *   date text not null,
 *   meal_type text not null,
 *   name text not null,
 *   serving_size text not null,
 *   calories numeric not null,
 *   protein numeric not null,
 *   carbs numeric not null,
 *   fat numeric not null,
 *   sodium numeric not null,
 *   source text not null,
 *   health_tags jsonb not null default '[]'::jsonb,
 *   updated_at timestamptz not null default now(),
 *   primary key (user_id, id)
 *
 * Security invariant: `kalusugan:geminiApiKey` is strictly local-only and is
 * NEVER read, accepted, or uploaded by any function in this module.
 */

interface CloudProfileRow {
  id: string
  name: string
  age: number
  sex: string
  ethnicity: string
  weight_kg: number
  height_cm: number
  activity: string
  updated_at?: string
}

interface CloudFoodEntryRow {
  user_id: string
  id: string
  date: string
  meal_type: string
  name: string
  serving_size: string
  calories: number
  protein: number
  carbs: number
  fat: number
  sodium: number
  source: string
  health_tags: string[] | null
  updated_at?: string
}

const VALID_SEX: ReadonlyArray<BiologicalSex> = ['male', 'female']
const VALID_ETHNICITY: ReadonlyArray<Ethnicity> = ['filipino-asian', 'other-asian', 'non-asian']
const VALID_ACTIVITY: ReadonlyArray<ActivityLevel> = ['sedentary', 'light', 'moderate', 'very-active']
const VALID_MEALS: ReadonlyArray<MealType> = ['Breakfast', 'Lunch', 'Dinner', 'Meryenda']
const VALID_SOURCES: ReadonlyArray<FoodSource> = ['database', 'manual', 'packaged', 'photo-ai']

const safeNumber = (v: unknown, fallback = 0): number => {
  const n = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(n) && n >= 0 ? n : fallback
}

function rowToProfile(row: CloudProfileRow): UserProfile | null {
  if (!row || typeof row.name !== 'string' || !row.name.trim()) return null
  const age = safeNumber(row.age)
  const weightKg = safeNumber(row.weight_kg)
  const heightCm = safeNumber(row.height_cm)
  if (!(age > 0 && weightKg > 0 && heightCm > 0)) return null

  return {
    name: row.name.trim(),
    age: Math.round(age),
    sex: VALID_SEX.includes(row.sex as BiologicalSex) ? (row.sex as BiologicalSex) : 'female',
    ethnicity: VALID_ETHNICITY.includes(row.ethnicity as Ethnicity)
      ? (row.ethnicity as Ethnicity)
      : 'filipino-asian',
    weightKg,
    heightCm,
    activity: VALID_ACTIVITY.includes(row.activity as ActivityLevel) ? (row.activity as ActivityLevel) : 'light',
  }
}

function profileToRow(userId: string, profile: UserProfile): CloudProfileRow {
  // Explicitly whitelist biometric fields only — never include private keys like geminiApiKey.
  return {
    id: userId,
    name: profile.name.trim(),
    age: Math.round(profile.age),
    sex: profile.sex,
    ethnicity: profile.ethnicity,
    weight_kg: profile.weightKg,
    height_cm: profile.heightCm,
    activity: profile.activity,
    updated_at: new Date().toISOString(),
  }
}

function rowToFoodEntry(row: CloudFoodEntryRow): FoodEntry | null {
  if (!row || typeof row.id !== 'string' || typeof row.date !== 'string' || typeof row.name !== 'string') {
    return null
  }
  return {
    id: row.id,
    date: row.date,
    mealType: VALID_MEALS.includes(row.meal_type as MealType) ? (row.meal_type as MealType) : 'Lunch',
    name: row.name.trim(),
    servingSize: typeof row.serving_size === 'string' && row.serving_size.trim() ? row.serving_size.trim() : '1 serving',
    calories: Math.round(safeNumber(row.calories)),
    protein: Math.round(safeNumber(row.protein) * 10) / 10,
    carbs: Math.round(safeNumber(row.carbs) * 10) / 10,
    fat: Math.round(safeNumber(row.fat) * 10) / 10,
    sodium: Math.round(safeNumber(row.sodium)),
    source: VALID_SOURCES.includes(row.source as FoodSource) ? (row.source as FoodSource) : 'manual',
    healthTags: Array.isArray(row.health_tags)
      ? row.health_tags.filter((tag): tag is string => typeof tag === 'string')
      : [],
  }
}

function foodEntryToRow(userId: string, entry: FoodEntry): CloudFoodEntryRow {
  return {
    user_id: userId,
    id: entry.id,
    date: entry.date,
    meal_type: entry.mealType,
    name: entry.name.trim(),
    serving_size: entry.servingSize.trim() || '1 serving',
    calories: Math.round(safeNumber(entry.calories)),
    protein: Math.round(safeNumber(entry.protein) * 10) / 10,
    carbs: Math.round(safeNumber(entry.carbs) * 10) / 10,
    fat: Math.round(safeNumber(entry.fat) * 10) / 10,
    sodium: Math.round(safeNumber(entry.sodium)),
    source: entry.source,
    health_tags: Array.isArray(entry.healthTags) ? entry.healthTags : [],
    updated_at: new Date().toISOString(),
  }
}

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase client is not configured.')
  }
  return supabase
}

/** Detects offline / transient network transport failures vs database/RLS errors. */
export function isNetworkSyncError(err: unknown): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase()
  return (
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('network request failed') ||
    msg.includes('load failed') ||
    msg.includes('offline') ||
    msg.includes('err_internet_disconnected')
  )
}

export async function fetchCloudProfile(userId: string): Promise<UserProfile | null> {
  const client = requireClient()
  const { data, error } = await client
    .from('profiles')
    .select('id, name, age, sex, ethnicity, weight_kg, height_cm, activity')
    .eq('id', userId)
    .maybeSingle()

  if (error) throw new Error(error.message)
  if (!data) return null
  return rowToProfile(data as CloudProfileRow)
}

export async function upsertCloudProfile(userId: string, profile: UserProfile): Promise<void> {
  const client = requireClient()
  const row = profileToRow(userId, profile)
  const { error } = await client.from('profiles').upsert(row)
  if (error) throw new Error(error.message)
}

export async function fetchCloudFoodEntries(userId: string): Promise<FoodEntry[]> {
  const client = requireClient()
  const { data, error } = await client
    .from('food_entries')
    .select('user_id, id, date, meal_type, name, serving_size, calories, protein, carbs, fat, sodium, source, health_tags')
    .eq('user_id', userId)
    .order('date', { ascending: false })

  if (error) throw new Error(error.message)
  if (!Array.isArray(data)) return []
  return data
    .map((row) => rowToFoodEntry(row as CloudFoodEntryRow))
    .filter((entry): entry is FoodEntry => entry !== null)
}

export async function upsertCloudFoodEntries(userId: string, entries: FoodEntry[]): Promise<void> {
  if (entries.length === 0) return
  const client = requireClient()
  const rows = entries.map((entry) => foodEntryToRow(userId, entry))

  // Batch in chunks of 200 to keep payloads modest for large backup imports.
  const CHUNK_SIZE = 200
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE)
    const { error } = await client.from('food_entries').upsert(chunk)
    if (error) throw new Error(error.message)
  }
}

export async function deleteCloudFoodEntry(userId: string, entryId: string): Promise<void> {
  const client = requireClient()
  const { error } = await client.from('food_entries').delete().eq('user_id', userId).eq('id', entryId)
  if (error) throw new Error(error.message)
}

export async function deleteCloudFoodEntries(userId: string, entryIds: string[]): Promise<void> {
  if (entryIds.length === 0) return
  const client = requireClient()
  const CHUNK_SIZE = 200
  for (let i = 0; i < entryIds.length; i += CHUNK_SIZE) {
    const chunk = entryIds.slice(i, i + CHUNK_SIZE)
    const { error } = await client.from('food_entries').delete().eq('user_id', userId).in('id', chunk)
    if (error) throw new Error(error.message)
  }
}

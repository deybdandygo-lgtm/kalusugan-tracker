import type {
  ActivityLevel,
  BiologicalSex,
  Ethnicity,
  ExerciseCategory,
  ExerciseEntry,
  ExerciseIntensity,
  FoodEntry,
  FoodSource,
  MealType,
  SleepEntry,
  SleepQuality,
  StressLevel,
  TherapyEntry,
  TherapyMood,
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
 * - `exercise_entries`:
 *   user_id uuid not null references auth.users(id) on delete cascade,
 *   id text not null,
 *   date text not null,
 *   activity_name text not null,
 *   category text not null,
 *   duration_minutes integer not null,
 *   intensity text not null,
 *   calories_burned integer not null,
 *   notes text,
 *   created_at timestamptz not null default now(),
 *   updated_at timestamptz not null default now(),
 *   primary key (user_id, id)
 *
 * - `sleep_entries`:
 *   user_id uuid not null references auth.users(id) on delete cascade,
 *   id text not null,
 *   date text not null,
 *   bedtime text not null,
 *   wake_time text not null,
 *   duration_hours numeric not null,
 *   quality integer not null,
 *   tags jsonb not null default '[]'::jsonb,
 *   notes text,
 *   created_at timestamptz not null default now(),
 *   updated_at timestamptz not null default now(),
 *   primary key (user_id, id)
 *
 * - `therapy_entries`:
 *   user_id uuid not null references auth.users(id) on delete cascade,
 *   id text not null,
 *   date text not null,
 *   mood text not null,
 *   stress_level integer not null,
 *   triggers jsonb not null default '[]'::jsonb,
 *   gratitude_or_note text,
 *   completed_breathing_minutes numeric,
 *   created_at timestamptz not null default now(),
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

interface CloudExerciseEntryRow {
  user_id: string
  id: string
  date: string
  activity_name: string
  category: string
  duration_minutes: number
  intensity: string
  calories_burned: number
  notes: string | null
  created_at: string
  updated_at?: string
}

interface CloudSleepEntryRow {
  user_id: string
  id: string
  date: string
  bedtime: string
  wake_time: string
  duration_hours: number
  quality: number
  tags: string[] | null
  notes: string | null
  created_at: string
  updated_at?: string
}

interface CloudTherapyEntryRow {
  user_id: string
  id: string
  date: string
  mood: string
  stress_level: number
  triggers: string[] | null
  gratitude_or_note: string | null
  completed_breathing_minutes: number | null
  created_at: string
  updated_at?: string
}

const VALID_SEX: ReadonlyArray<BiologicalSex> = ['male', 'female']
const VALID_ETHNICITY: ReadonlyArray<Ethnicity> = ['filipino-asian', 'other-asian', 'non-asian']
const VALID_ACTIVITY: ReadonlyArray<ActivityLevel> = ['sedentary', 'light', 'moderate', 'very-active']
const VALID_MEALS: ReadonlyArray<MealType> = ['Breakfast', 'Lunch', 'Dinner', 'Meryenda']
const VALID_SOURCES: ReadonlyArray<FoodSource> = ['database', 'manual', 'packaged', 'photo-ai']
const VALID_EXERCISE_CATEGORIES: ReadonlyArray<ExerciseCategory> = ['Cardio', 'Sports', 'Strength', 'Daily Activity']
const VALID_EXERCISE_INTENSITIES: ReadonlyArray<ExerciseIntensity> = ['Light', 'Moderate', 'Vigorous']
const VALID_THERAPY_MOODS: ReadonlyArray<TherapyMood> = ['Great', 'Good', 'Okay', 'Low', 'Stressed']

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

function rowToExerciseEntry(row: CloudExerciseEntryRow): ExerciseEntry | null {
  if (!row || typeof row.id !== 'string' || typeof row.date !== 'string' || typeof row.activity_name !== 'string') {
    return null
  }
  const activityName = row.activity_name.trim()
  if (!activityName) return null
  const notes = typeof row.notes === 'string' && row.notes.trim() ? row.notes.trim() : undefined

  return {
    id: row.id,
    date: row.date,
    activityName,
    category: VALID_EXERCISE_CATEGORIES.includes(row.category as ExerciseCategory)
      ? (row.category as ExerciseCategory)
      : 'Cardio',
    durationMinutes: Math.max(1, Math.round(safeNumber(row.duration_minutes, 1))),
    intensity: VALID_EXERCISE_INTENSITIES.includes(row.intensity as ExerciseIntensity)
      ? (row.intensity as ExerciseIntensity)
      : 'Moderate',
    caloriesBurned: Math.round(safeNumber(row.calories_burned)),
    ...(notes ? { notes } : {}),
    createdAt: typeof row.created_at === 'string' && row.created_at.trim() ? row.created_at : new Date().toISOString(),
  }
}

function exerciseEntryToRow(userId: string, entry: ExerciseEntry): CloudExerciseEntryRow {
  const trimmedNotes = entry.notes?.trim()
  return {
    user_id: userId,
    id: entry.id,
    date: entry.date,
    activity_name: entry.activityName.trim(),
    category: entry.category,
    duration_minutes: Math.max(1, Math.round(safeNumber(entry.durationMinutes, 1))),
    intensity: entry.intensity,
    calories_burned: Math.round(safeNumber(entry.caloriesBurned)),
    notes: trimmedNotes ? trimmedNotes : null,
    created_at: entry.createdAt || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }
}

function rowToSleepEntry(row: CloudSleepEntryRow): SleepEntry | null {
  if (
    !row ||
    typeof row.id !== 'string' ||
    typeof row.date !== 'string' ||
    typeof row.bedtime !== 'string' ||
    typeof row.wake_time !== 'string'
  ) {
    return null
  }
  const rawQuality = Math.round(safeNumber(row.quality, 3))
  const quality = Math.min(5, Math.max(1, rawQuality)) as SleepQuality
  const notes = typeof row.notes === 'string' && row.notes.trim() ? row.notes.trim() : undefined

  return {
    id: row.id,
    date: row.date,
    bedtime: row.bedtime,
    wakeTime: row.wake_time,
    durationHours: Math.round(safeNumber(row.duration_hours) * 100) / 100,
    quality,
    tags: Array.isArray(row.tags) ? row.tags.filter((tag): tag is string => typeof tag === 'string') : [],
    ...(notes ? { notes } : {}),
    createdAt: typeof row.created_at === 'string' && row.created_at.trim() ? row.created_at : new Date().toISOString(),
  }
}

function sleepEntryToRow(userId: string, entry: SleepEntry): CloudSleepEntryRow {
  const trimmedNotes = entry.notes?.trim()
  return {
    user_id: userId,
    id: entry.id,
    date: entry.date,
    bedtime: entry.bedtime,
    wake_time: entry.wakeTime,
    duration_hours: Math.round(safeNumber(entry.durationHours) * 100) / 100,
    quality: Math.min(5, Math.max(1, Math.round(safeNumber(entry.quality, 3)))),
    tags: Array.isArray(entry.tags) ? entry.tags : [],
    notes: trimmedNotes ? trimmedNotes : null,
    created_at: entry.createdAt || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }
}

function rowToTherapyEntry(row: CloudTherapyEntryRow): TherapyEntry | null {
  if (!row || typeof row.id !== 'string' || typeof row.date !== 'string') {
    return null
  }
  const mood: TherapyMood = VALID_THERAPY_MOODS.includes(row.mood as TherapyMood)
    ? (row.mood as TherapyMood)
    : 'Okay'
  const rawStress = Math.round(safeNumber(row.stress_level, 3))
  const stressLevel = Math.min(5, Math.max(1, rawStress)) as StressLevel
  const gratitudeOrNote =
    typeof row.gratitude_or_note === 'string' && row.gratitude_or_note.trim()
      ? row.gratitude_or_note.trim()
      : undefined
  const rawBreathing =
    row.completed_breathing_minutes !== null && row.completed_breathing_minutes !== undefined
      ? safeNumber(row.completed_breathing_minutes)
      : 0
  const completedBreathingMinutes = rawBreathing > 0 ? Math.round(rawBreathing * 10) / 10 : undefined

  return {
    id: row.id,
    date: row.date,
    mood,
    stressLevel,
    triggers: Array.isArray(row.triggers) ? row.triggers.filter((t): t is string => typeof t === 'string') : [],
    ...(gratitudeOrNote ? { gratitudeOrNote } : {}),
    ...(completedBreathingMinutes !== undefined ? { completedBreathingMinutes } : {}),
    createdAt: typeof row.created_at === 'string' && row.created_at.trim() ? row.created_at : new Date().toISOString(),
  }
}

function therapyEntryToRow(userId: string, entry: TherapyEntry): CloudTherapyEntryRow {
  const trimmedNote = entry.gratitudeOrNote?.trim()
  const breathing =
    entry.completedBreathingMinutes !== undefined && entry.completedBreathingMinutes > 0
      ? Math.round(safeNumber(entry.completedBreathingMinutes) * 10) / 10
      : null

  return {
    user_id: userId,
    id: entry.id,
    date: entry.date,
    mood: entry.mood,
    stress_level: Math.min(5, Math.max(1, Math.round(safeNumber(entry.stressLevel, 3)))),
    triggers: Array.isArray(entry.triggers) ? entry.triggers : [],
    gratitude_or_note: trimmedNote ? trimmedNote : null,
    completed_breathing_minutes: breathing,
    created_at: entry.createdAt || new Date().toISOString(),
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

export async function fetchCloudExerciseEntries(userId: string): Promise<ExerciseEntry[]> {
  const client = requireClient()
  const { data, error } = await client
    .from('exercise_entries')
    .select('user_id, id, date, activity_name, category, duration_minutes, intensity, calories_burned, notes, created_at')
    .eq('user_id', userId)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false })

  if (error) throw new Error(error.message)
  if (!Array.isArray(data)) return []
  return data
    .map((row) => rowToExerciseEntry(row as CloudExerciseEntryRow))
    .filter((entry): entry is ExerciseEntry => entry !== null)
}

export async function upsertCloudExerciseEntries(userId: string, entries: ExerciseEntry[]): Promise<void> {
  if (entries.length === 0) return
  const client = requireClient()
  const rows = entries.map((entry) => exerciseEntryToRow(userId, entry))

  const CHUNK_SIZE = 200
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE)
    const { error } = await client.from('exercise_entries').upsert(chunk)
    if (error) throw new Error(error.message)
  }
}

export async function deleteCloudExerciseEntry(userId: string, entryId: string): Promise<void> {
  const client = requireClient()
  const { error } = await client.from('exercise_entries').delete().eq('user_id', userId).eq('id', entryId)
  if (error) throw new Error(error.message)
}

export async function deleteCloudExerciseEntries(userId: string, entryIds: string[]): Promise<void> {
  if (entryIds.length === 0) return
  const client = requireClient()
  const CHUNK_SIZE = 200
  for (let i = 0; i < entryIds.length; i += CHUNK_SIZE) {
    const chunk = entryIds.slice(i, i + CHUNK_SIZE)
    const { error } = await client.from('exercise_entries').delete().eq('user_id', userId).in('id', chunk)
    if (error) throw new Error(error.message)
  }
}

export async function fetchCloudSleepEntries(userId: string): Promise<SleepEntry[]> {
  const client = requireClient()
  const { data, error } = await client
    .from('sleep_entries')
    .select('user_id, id, date, bedtime, wake_time, duration_hours, quality, tags, notes, created_at')
    .eq('user_id', userId)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false })

  if (error) throw new Error(error.message)
  if (!Array.isArray(data)) return []
  return data
    .map((row) => rowToSleepEntry(row as CloudSleepEntryRow))
    .filter((entry): entry is SleepEntry => entry !== null)
}

export async function upsertCloudSleepEntries(userId: string, entries: SleepEntry[]): Promise<void> {
  if (entries.length === 0) return
  const client = requireClient()
  const rows = entries.map((entry) => sleepEntryToRow(userId, entry))

  const CHUNK_SIZE = 200
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE)
    const { error } = await client.from('sleep_entries').upsert(chunk)
    if (error) throw new Error(error.message)
  }
}

export async function deleteCloudSleepEntry(userId: string, entryId: string): Promise<void> {
  const client = requireClient()
  const { error } = await client.from('sleep_entries').delete().eq('user_id', userId).eq('id', entryId)
  if (error) throw new Error(error.message)
}

export async function deleteCloudSleepEntries(userId: string, entryIds: string[]): Promise<void> {
  if (entryIds.length === 0) return
  const client = requireClient()
  const CHUNK_SIZE = 200
  for (let i = 0; i < entryIds.length; i += CHUNK_SIZE) {
    const chunk = entryIds.slice(i, i + CHUNK_SIZE)
    const { error } = await client.from('sleep_entries').delete().eq('user_id', userId).in('id', chunk)
    if (error) throw new Error(error.message)
  }
}

export async function fetchCloudTherapyEntries(userId: string): Promise<TherapyEntry[]> {
  const client = requireClient()
  const { data, error } = await client
    .from('therapy_entries')
    .select(
      'user_id, id, date, mood, stress_level, triggers, gratitude_or_note, completed_breathing_minutes, created_at',
    )
    .eq('user_id', userId)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false })

  if (error) throw new Error(error.message)
  if (!Array.isArray(data)) return []
  return data
    .map((row) => rowToTherapyEntry(row as CloudTherapyEntryRow))
    .filter((entry): entry is TherapyEntry => entry !== null)
}

export async function upsertCloudTherapyEntries(userId: string, entries: TherapyEntry[]): Promise<void> {
  if (entries.length === 0) return
  const client = requireClient()
  const rows = entries.map((entry) => therapyEntryToRow(userId, entry))

  const CHUNK_SIZE = 200
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE)
    const { error } = await client.from('therapy_entries').upsert(chunk)
    if (error) throw new Error(error.message)
  }
}

export async function deleteCloudTherapyEntry(userId: string, entryId: string): Promise<void> {
  const client = requireClient()
  const { error } = await client.from('therapy_entries').delete().eq('user_id', userId).eq('id', entryId)
  if (error) throw new Error(error.message)
}

export async function deleteCloudTherapyEntries(userId: string, entryIds: string[]): Promise<void> {
  if (entryIds.length === 0) return
  const client = requireClient()
  const CHUNK_SIZE = 200
  for (let i = 0; i < entryIds.length; i += CHUNK_SIZE) {
    const chunk = entryIds.slice(i, i + CHUNK_SIZE)
    const { error } = await client.from('therapy_entries').delete().eq('user_id', userId).in('id', chunk)
    if (error) throw new Error(error.message)
  }
}

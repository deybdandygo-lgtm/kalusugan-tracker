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
import { PRIVATE_STORAGE_KEYS } from './index'

/** Field names that must never be written to (or read from) a backup file. */
const PRIVATE_FIELD_NAMES = new Set<string>([...PRIVATE_STORAGE_KEYS, 'kalusugan:geminiApiKey', 'apiKey'])

export interface BackupPayload {
  version: 1
  exportedAt: string
  profile: UserProfile | null
  foodEntries: FoodEntry[]
  exerciseLogs?: ExerciseEntry[]
  sleepLogs?: SleepEntry[]
  therapyLogs?: TherapyEntry[]
}

const VALID_SEX: BiologicalSex[] = ['male', 'female']
const VALID_ETHNICITY: Ethnicity[] = ['filipino-asian', 'other-asian', 'non-asian']
const VALID_ACTIVITY: ActivityLevel[] = ['sedentary', 'light', 'moderate', 'very-active']
const VALID_MEALS: MealType[] = ['Breakfast', 'Lunch', 'Dinner', 'Meryenda']
const VALID_SOURCES: FoodSource[] = ['database', 'manual', 'packaged', 'photo-ai']
const VALID_EXERCISE_CATEGORIES: ExerciseCategory[] = ['Cardio', 'Sports', 'Strength', 'Daily Activity']
const VALID_EXERCISE_INTENSITIES: ExerciseIntensity[] = ['Light', 'Moderate', 'Vigorous']
const VALID_THERAPY_MOODS: TherapyMood[] = ['Great', 'Good', 'Okay', 'Low', 'Stressed']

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

export function exportBackupJson(
  profile: UserProfile | null,
  foodEntries: FoodEntry[],
  dateStamp: string,
  exerciseLogs: ExerciseEntry[] = [],
  sleepLogs: SleepEntry[] = [],
  therapyLogs: TherapyEntry[] = [],
) {
  // Only whitelisted fields are serialized. Private keys (PRIVATE_STORAGE_KEYS,
  // e.g. kalusugan:geminiApiKey) and AI caches are intentionally never included.
  const payload: BackupPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    profile,
    foodEntries,
    exerciseLogs,
    sleepLogs,
    therapyLogs,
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

export function exportExerciseLogCsv(exerciseLogs: ExerciseEntry[], dateStamp: string) {
  const header = ['date', 'activityName', 'category', 'durationMinutes', 'intensity', 'caloriesBurned', 'notes', 'createdAt']
  const rows = exerciseLogs.map((e) =>
    [
      e.date,
      e.activityName,
      e.category,
      e.durationMinutes,
      e.intensity,
      e.caloriesBurned,
      e.notes ?? '',
      e.createdAt,
    ]
      .map(csvCell)
      .join(','),
  )
  const csv = [header.join(','), ...rows].join('\r\n')
  triggerDownload(`kalusugan-exercise-log-${dateStamp}.csv`, csv, 'text/csv;charset=utf-8')
}

export function exportSleepLogCsv(sleepLogs: SleepEntry[], dateStamp: string) {
  const header = ['date', 'bedtime', 'wakeTime', 'durationHours', 'quality', 'tags', 'notes', 'createdAt']
  const rows = sleepLogs.map((e) =>
    [
      e.date,
      e.bedtime,
      e.wakeTime,
      e.durationHours,
      e.quality,
      e.tags.join('; '),
      e.notes ?? '',
      e.createdAt,
    ]
      .map(csvCell)
      .join(','),
  )
  const csv = [header.join(','), ...rows].join('\r\n')
  triggerDownload(`kalusugan-sleep-log-${dateStamp}.csv`, csv, 'text/csv;charset=utf-8')
}

export function exportTherapyLogCsv(therapyLogs: TherapyEntry[], dateStamp: string) {
  const header = [
    'date',
    'mood',
    'stressLevel',
    'triggers',
    'completedBreathingMinutes',
    'gratitudeOrNote',
    'createdAt',
  ]
  const rows = therapyLogs.map((e) =>
    [
      e.date,
      e.mood,
      e.stressLevel,
      e.triggers.join('; '),
      e.completedBreathingMinutes ?? '',
      e.gratitudeOrNote ?? '',
      e.createdAt,
    ]
      .map(csvCell)
      .join(','),
  )
  const csv = [header.join(','), ...rows].join('\r\n')
  triggerDownload(`kalusugan-wellness-log-${dateStamp}.csv`, csv, 'text/csv;charset=utf-8')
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

function sanitizeExerciseEntry(obj: unknown): ExerciseEntry | null {
  if (!obj || typeof obj !== 'object') return null
  const e = obj as Record<string, unknown>
  if (typeof e.id !== 'string' || typeof e.date !== 'string' || typeof e.activityName !== 'string') return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) return null
  const activityName = e.activityName.trim()
  if (!activityName) return null
  const category: ExerciseCategory = VALID_EXERCISE_CATEGORIES.includes(e.category as ExerciseCategory)
    ? (e.category as ExerciseCategory)
    : 'Cardio'
  const intensity: ExerciseIntensity = VALID_EXERCISE_INTENSITIES.includes(e.intensity as ExerciseIntensity)
    ? (e.intensity as ExerciseIntensity)
    : 'Moderate'
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0)
  const durationMinutes = Math.max(1, Math.round(num(e.durationMinutes)))
  const caloriesBurned = Math.round(num(e.caloriesBurned))
  const notes = typeof e.notes === 'string' && e.notes.trim() ? e.notes.trim() : undefined
  const createdAt =
    typeof e.createdAt === 'string' && e.createdAt.trim() ? e.createdAt.trim() : new Date().toISOString()

  return {
    id: e.id,
    date: e.date,
    activityName,
    category,
    durationMinutes,
    intensity,
    caloriesBurned,
    ...(notes ? { notes } : {}),
    createdAt,
  }
}

function sanitizeSleepEntry(obj: unknown): SleepEntry | null {
  if (!obj || typeof obj !== 'object') return null
  const e = obj as Record<string, unknown>
  if (typeof e.id !== 'string' || typeof e.date !== 'string') return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) return null
  if (typeof e.bedtime !== 'string' || typeof e.wakeTime !== 'string') return null
  if (!/^\d{2}:\d{2}$/.test(e.bedtime) || !/^\d{2}:\d{2}$/.test(e.wakeTime)) return null
  const rawQuality = typeof e.quality === 'number' ? Math.round(e.quality) : 3
  const quality = Math.min(5, Math.max(1, rawQuality)) as SleepQuality
  const rawDuration = typeof e.durationHours === 'number' && Number.isFinite(e.durationHours) && e.durationHours >= 0
    ? Math.round(e.durationHours * 100) / 100
    : 0
  const tags = Array.isArray(e.tags) ? e.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0) : []
  const notes = typeof e.notes === 'string' && e.notes.trim() ? e.notes.trim() : undefined
  const createdAt =
    typeof e.createdAt === 'string' && e.createdAt.trim() ? e.createdAt.trim() : new Date().toISOString()

  return {
    id: e.id,
    date: e.date,
    bedtime: e.bedtime,
    wakeTime: e.wakeTime,
    durationHours: rawDuration,
    quality,
    tags,
    ...(notes ? { notes } : {}),
    createdAt,
  }
}

function sanitizeTherapyEntry(obj: unknown): TherapyEntry | null {
  if (!obj || typeof obj !== 'object') return null
  const e = obj as Record<string, unknown>
  if (typeof e.id !== 'string' || typeof e.date !== 'string') return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) return null
  const mood: TherapyMood = VALID_THERAPY_MOODS.includes(e.mood as TherapyMood)
    ? (e.mood as TherapyMood)
    : 'Okay'
  const rawStress = typeof e.stressLevel === 'number' ? Math.round(e.stressLevel) : 3
  const stressLevel = Math.min(5, Math.max(1, rawStress)) as StressLevel
  const triggers = Array.isArray(e.triggers)
    ? e.triggers.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
    : []
  const gratitudeOrNote =
    typeof e.gratitudeOrNote === 'string' && e.gratitudeOrNote.trim()
      ? e.gratitudeOrNote.trim()
      : undefined
  const completedBreathingMinutes =
    typeof e.completedBreathingMinutes === 'number' &&
    Number.isFinite(e.completedBreathingMinutes) &&
    e.completedBreathingMinutes > 0
      ? Math.round(e.completedBreathingMinutes * 10) / 10
      : undefined
  const createdAt =
    typeof e.createdAt === 'string' && e.createdAt.trim() ? e.createdAt.trim() : new Date().toISOString()

  return {
    id: e.id,
    date: e.date,
    mood,
    stressLevel,
    triggers,
    ...(gratitudeOrNote ? { gratitudeOrNote } : {}),
    ...(completedBreathingMinutes !== undefined ? { completedBreathingMinutes } : {}),
    createdAt,
  }
}

export interface ParsedBackup {
  profile: UserProfile | null
  foodEntries: FoodEntry[]
  exerciseLogs: ExerciseEntry[]
  hasExerciseLogs: boolean
  sleepLogs: SleepEntry[]
  hasSleepLogs: boolean
  therapyLogs: TherapyEntry[]
  hasTherapyLogs: boolean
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
  const hasExerciseLogs = Array.isArray(data.exerciseLogs)
  const rawExercise = hasExerciseLogs ? (data.exerciseLogs as unknown[]) : []
  const exerciseLogs = rawExercise.map(sanitizeExerciseEntry).filter((e): e is ExerciseEntry => e !== null)
  const hasSleepLogs = Array.isArray(data.sleepLogs)
  const rawSleep = hasSleepLogs ? (data.sleepLogs as unknown[]) : []
  const sleepLogs = rawSleep.map(sanitizeSleepEntry).filter((e): e is SleepEntry => e !== null)
  const hasTherapyLogs = Array.isArray(data.therapyLogs)
  const rawTherapy = hasTherapyLogs ? (data.therapyLogs as unknown[]) : []
  const therapyLogs = rawTherapy.map(sanitizeTherapyEntry).filter((e): e is TherapyEntry => e !== null)

  if (
    !profile &&
    foodEntries.length === 0 &&
    exerciseLogs.length === 0 &&
    sleepLogs.length === 0 &&
    therapyLogs.length === 0
  ) {
    throw new Error('No valid profile, food, exercise, sleep, or wellness entries were found in this backup file.')
  }
  return {
    profile,
    foodEntries,
    exerciseLogs,
    hasExerciseLogs,
    sleepLogs,
    hasSleepLogs,
    therapyLogs,
    hasTherapyLogs,
  }
}

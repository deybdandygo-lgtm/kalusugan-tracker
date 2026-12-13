export type BiologicalSex = 'male' | 'female'
export type Ethnicity = 'filipino-asian' | 'other-asian' | 'non-asian'
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'very-active'
export type BmiCategory = 'underweight' | 'normal' | 'overweight' | 'obese'

export interface UserProfile {
  name: string
  age: number
  sex: BiologicalSex
  ethnicity: Ethnicity
  weightKg: number
  heightCm: number
  activity: ActivityLevel
}

export interface HealthTargets {
  bmi: number
  bmiCategory: BmiCategory
  bmr: number
  tdee: number
  calorieTarget: number
  calorieAdjustment: number
  proteinG: number
  carbsG: number
  fatG: number
  sodiumMg: number
}

export type MealType = 'Breakfast' | 'Lunch' | 'Dinner' | 'Meryenda'
export type FoodSource = 'database' | 'manual' | 'packaged' | 'photo-ai'

export interface FoodEntry {
  id: string
  date: string // YYYY-MM-DD
  mealType: MealType
  name: string
  servingSize: string
  calories: number
  protein: number // g
  carbs: number // g
  fat: number // g
  sodium: number // mg
  source: FoodSource
  healthTags: string[]
}

export type ExerciseCategory = 'Cardio' | 'Sports' | 'Strength' | 'Daily Activity'
export type ExerciseIntensity = 'Light' | 'Moderate' | 'Vigorous'

export interface ExerciseEntry {
  id: string
  date: string // YYYY-MM-DD
  activityName: string
  category: ExerciseCategory
  durationMinutes: number
  intensity: ExerciseIntensity
  caloriesBurned: number
  notes?: string
  createdAt: string
}

export type SleepQuality = 1 | 2 | 3 | 4 | 5

export interface SleepEntry {
  id: string
  date: string // YYYY-MM-DD (wake-up date)
  bedtime: string // HH:MM (24h, e.g. '23:15')
  wakeTime: string // HH:MM (24h, e.g. '06:45')
  durationHours: number
  quality: SleepQuality
  tags: string[]
  notes?: string
  createdAt: string
}

export type TherapyMood = 'Great' | 'Good' | 'Okay' | 'Low' | 'Stressed'
export type StressLevel = 1 | 2 | 3 | 4 | 5

export interface TherapyEntry {
  id: string
  date: string // YYYY-MM-DD
  mood: TherapyMood
  stressLevel: StressLevel
  triggers: string[]
  gratitudeOrNote?: string
  completedBreathingMinutes?: number
  createdAt: string
}

export type TabId = 'dashboard' | 'log' | 'exercise' | 'sleep' | 'therapy' | 'calendar' | 'insights' | 'profile'

/** Gemini models selectable in AI settings. First entry is the default. */
export const GEMINI_MODELS = ['gemini-4-hydrogen', 'gemini-3.8-flash'] as const
export type GeminiModel = (typeof GEMINI_MODELS)[number]
export const DEFAULT_GEMINI_MODEL: GeminiModel = 'gemini-4-hydrogen'
export const FALLBACK_GEMINI_MODEL: GeminiModel = 'gemini-3.8-flash'

export function isGeminiModel(value: unknown): value is GeminiModel {
  return typeof value === 'string' && (GEMINI_MODELS as readonly string[]).includes(value)
}

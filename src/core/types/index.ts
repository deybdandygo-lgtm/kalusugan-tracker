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
export type FoodSource = 'database' | 'manual' | 'packaged'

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

export type TabId = 'dashboard' | 'log' | 'calendar' | 'insights' | 'profile'

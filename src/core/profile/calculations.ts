import type { ActivityLevel, BmiCategory, HealthTargets, UserProfile } from '../types'

export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  'very-active': 1.725,
}

export const SODIUM_LIMIT_MG = 2000

/** WHO Asia-Pacific cutoffs. */
export function bmiCategory(bmi: number): BmiCategory {
  if (bmi < 18.5) return 'underweight'
  if (bmi < 23) return 'normal'
  if (bmi < 25) return 'overweight'
  return 'obese'
}

export function calcBmi(weightKg: number, heightCm: number): number {
  const m = heightCm / 100
  return weightKg / (m * m)
}

/** Mifflin-St Jeor */
export function calcBmr(p: Pick<UserProfile, 'weightKg' | 'heightCm' | 'age' | 'sex'>): number {
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age
  return p.sex === 'male' ? base + 5 : base - 161
}

const ADJUSTMENT: Record<BmiCategory, number> = {
  underweight: 300, // surplus
  normal: 0, // maintenance
  overweight: -300, // slight deficit
  obese: -500,
}

export function calcTargets(p: UserProfile): HealthTargets {
  const bmi = calcBmi(p.weightKg, p.heightCm)
  const category = bmiCategory(bmi)
  const bmr = calcBmr(p)
  const tdee = bmr * ACTIVITY_FACTORS[p.activity]
  const floor = p.sex === 'male' ? 1500 : 1200
  const calorieTarget = Math.max(floor, tdee + ADJUSTMENT[category])
  return {
    bmi,
    bmiCategory: category,
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    calorieTarget: Math.round(calorieTarget),
    calorieAdjustment: Math.round(calorieTarget - tdee),
    // 20% protein / 50% carbs / 30% fat; 4/4/9 kcal per gram
    proteinG: Math.round((calorieTarget * 0.2) / 4),
    carbsG: Math.round((calorieTarget * 0.5) / 4),
    fatG: Math.round((calorieTarget * 0.3) / 9),
    sodiumMg: SODIUM_LIMIT_MG,
  }
}

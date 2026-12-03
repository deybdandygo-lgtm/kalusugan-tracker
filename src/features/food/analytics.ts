import type { FoodEntry, HealthTargets, MealType } from '../../core/types'
import { shiftDate } from './useFoodLog'

export const MEAL_ORDER: MealType[] = ['Breakfast', 'Lunch', 'Dinner', 'Meryenda']

export interface Totals {
  calories: number
  protein: number
  carbs: number
  fat: number
  sodium: number
  count: number
}

export const EMPTY_TOTALS: Totals = { calories: 0, protein: 0, carbs: 0, fat: 0, sodium: 0, count: 0 }

export function sumEntries(list: FoodEntry[]): Totals {
  return list.reduce<Totals>(
    (t, e) => ({
      calories: t.calories + e.calories,
      protein: t.protein + e.protein,
      carbs: t.carbs + e.carbs,
      fat: t.fat + e.fat,
      sodium: t.sodium + e.sodium,
      count: t.count + 1,
    }),
    { ...EMPTY_TOTALS },
  )
}

/** Index entries by date once so range queries are cheap. */
export function totalsByDate(entries: FoodEntry[]): Map<string, Totals> {
  const grouped = new Map<string, FoodEntry[]>()
  for (const e of entries) {
    const arr = grouped.get(e.date)
    if (arr) arr.push(e)
    else grouped.set(e.date, [e])
  }
  const out = new Map<string, Totals>()
  grouped.forEach((list, date) => out.set(date, sumEntries(list)))
  return out
}

export type DayStatus = 'none' | 'within' | 'off'

/** Green: within ±15% of calorie goal. Amber: logged but outside. Gray: nothing logged. */
export function dayStatus(t: Totals | undefined, calorieTarget: number): DayStatus {
  if (!t || t.count === 0) return 'none'
  const ratio = t.calories / calorieTarget
  return ratio >= 0.85 && ratio <= 1.15 ? 'within' : 'off'
}

/** `n` consecutive dates ending at (and including) `end`, oldest first. */
export function lastNDays(end: string, n: number): string[] {
  return Array.from({ length: n }, (_, i) => shiftDate(end, i - (n - 1)))
}

export interface CalendarCell {
  date: string
  day: number
}

/** Sunday-first month grid; leading/trailing blanks are null. */
export function monthGrid(year: number, month: number): (CalendarCell | null)[] {
  const first = new Date(year, month, 1)
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells: (CalendarCell | null)[] = Array(first.getDay()).fill(null)
  for (let d = 1; d <= daysInMonth; d++) {
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    cells.push({ date: iso, day: d })
  }
  while (cells.length % 7 !== 0) cells.push(null)
  return cells
}

export function caloriesByMeal(list: FoodEntry[]): { name: MealType; value: number }[] {
  return MEAL_ORDER.map((m) => ({
    name: m,
    value: list.filter((e) => e.mealType === m).reduce((s, e) => s + e.calories, 0),
  }))
}

/** Calories contributed by each macro (4/4/9 kcal per gram). */
export function macroCalories(t: Totals): { name: string; value: number; grams: number }[] {
  return [
    { name: 'Protein', value: Math.round(t.protein * 4), grams: Math.round(t.protein) },
    { name: 'Carbs', value: Math.round(t.carbs * 4), grams: Math.round(t.carbs) },
    { name: 'Fat', value: Math.round(t.fat * 9), grams: Math.round(t.fat) },
  ]
}

export interface RangeStats {
  loggedDays: number
  totalDays: number
  currentStreak: number
  avg: Totals // averages over logged days only
  adherence: { label: string; pct: number }[] // avg intake as % of target
}

export function rangeStats(dates: string[], byDate: Map<string, Totals>, targets: HealthTargets): RangeStats {
  const logged = dates.filter((d) => (byDate.get(d)?.count ?? 0) > 0)
  const n = logged.length
  const sum = logged.reduce<Totals>(
    (a, d) => {
      const t = byDate.get(d)!
      return {
        calories: a.calories + t.calories,
        protein: a.protein + t.protein,
        carbs: a.carbs + t.carbs,
        fat: a.fat + t.fat,
        sodium: a.sodium + t.sodium,
        count: a.count + t.count,
      }
    },
    { ...EMPTY_TOTALS },
  )
  const div = n || 1
  const avg: Totals = {
    calories: sum.calories / div,
    protein: sum.protein / div,
    carbs: sum.carbs / div,
    fat: sum.fat / div,
    sodium: sum.sodium / div,
    count: n,
  }
  // Streak: consecutive logged days ending on the last date of the range.
  let streak = 0
  for (let i = dates.length - 1; i >= 0; i--) {
    if ((byDate.get(dates[i])?.count ?? 0) > 0) streak++
    else break
  }
  const pct = (v: number, target: number) => (n === 0 || target <= 0 ? 0 : Math.round((v / target) * 100))
  return {
    loggedDays: n,
    totalDays: dates.length,
    currentStreak: streak,
    avg,
    adherence: [
      { label: 'Calories', pct: pct(avg.calories, targets.calorieTarget) },
      { label: 'Protein', pct: pct(avg.protein, targets.proteinG) },
      { label: 'Carbs', pct: pct(avg.carbs, targets.carbsG) },
      { label: 'Fat', pct: pct(avg.fat, targets.fatG) },
      { label: 'Sodium', pct: pct(avg.sodium, targets.sodiumMg) },
    ],
  }
}

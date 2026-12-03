import type { FoodEntry, MealType } from '../../../core/types'
import { FILIPINO_FOODS } from '../filipinoFoods'
import { shiftDate, todayIsoDate } from '../useFoodLog'

interface SampleItemSpec {
  mealType: MealType
  foodId: string
  mult?: number
}

/**
 * 7 days of realistic Filipino meals (day 0 = 6 days ago ... day 6 = today).
 * Designed to exercise daily/weekly/monthly charts (varied calorie adherence)
 * and Insights triggers (consistent breakfast, gulay, white rice, 3-in-1 coffee,
 * instant pancit canton, etc.).
 */
const SAMPLE_WEEK_PLAN: SampleItemSpec[][] = [
  // Day -6 (within goal, balanced)
  [
    { mealType: 'Breakfast', foodId: 'pandesal', mult: 2 },
    { mealType: 'Breakfast', foodId: 'boiled-egg', mult: 2 },
    { mealType: 'Breakfast', foodId: 'black-coffee' },
    { mealType: 'Lunch', foodId: 'white-rice' },
    { mealType: 'Lunch', foodId: 'tinolang-manok' },
    { mealType: 'Meryenda', foodId: 'boiled-saba' },
    { mealType: 'Dinner', foodId: 'brown-rice' },
    { mealType: 'Dinner', foodId: 'fried-bangus' },
    { mealType: 'Dinner', foodId: 'pinakbet' },
  ],
  // Day -5 (higher calorie / sodium day)
  [
    { mealType: 'Breakfast', foodId: 'sinangag' },
    { mealType: 'Breakfast', foodId: 'longganisa', mult: 2 },
    { mealType: 'Breakfast', foodId: 'fried-egg' },
    { mealType: 'Breakfast', foodId: 'coffee-3in1' },
    { mealType: 'Lunch', foodId: 'white-rice', mult: 1.5 },
    { mealType: 'Lunch', foodId: 'chicken-adobo' },
    { mealType: 'Meryenda', foodId: 'pancit-canton-instant' },
    { mealType: 'Dinner', foodId: 'white-rice' },
    { mealType: 'Dinner', foodId: 'pork-sinigang' },
  ],
  // Day -4 (vegetable + fiber rich, within goal)
  [
    { mealType: 'Breakfast', foodId: 'oatmeal-cooked' },
    { mealType: 'Breakfast', foodId: 'boiled-egg' },
    { mealType: 'Lunch', foodId: 'white-rice' },
    { mealType: 'Lunch', foodId: 'monggo-guisado' },
    { mealType: 'Lunch', foodId: 'fried-bangus' },
    { mealType: 'Meryenda', foodId: 'taho' },
    { mealType: 'Dinner', foodId: 'white-rice' },
    { mealType: 'Dinner', foodId: 'chopsuey' },
    { mealType: 'Dinner', foodId: 'chicken-inasal' },
  ],
  // Day -3 (heavier ulam + sweet meryenda)
  [
    { mealType: 'Breakfast', foodId: 'sinangag' },
    { mealType: 'Breakfast', foodId: 'beef-tapa' },
    { mealType: 'Breakfast', foodId: 'fried-egg' },
    { mealType: 'Breakfast', foodId: 'coffee-3in1' },
    { mealType: 'Lunch', foodId: 'white-rice', mult: 1.5 },
    { mealType: 'Lunch', foodId: 'lechon-kawali' },
    { mealType: 'Meryenda', foodId: 'banana-cue' },
    { mealType: 'Meryenda', foodId: 'calamansi-juice' },
    { mealType: 'Dinner', foodId: 'white-rice' },
    { mealType: 'Dinner', foodId: 'ginisang-ampalaya' },
  ],
  // Day -2 (lighter balanced day)
  [
    { mealType: 'Breakfast', foodId: 'tortang-talong' },
    { mealType: 'Breakfast', foodId: 'white-rice' },
    { mealType: 'Breakfast', foodId: 'black-coffee' },
    { mealType: 'Lunch', foodId: 'brown-rice' },
    { mealType: 'Lunch', foodId: 'nilagang-baka' },
    { mealType: 'Meryenda', foodId: 'boiled-kamote' },
    { mealType: 'Meryenda', foodId: 'buko-juice' },
    { mealType: 'Dinner', foodId: 'white-rice' },
    { mealType: 'Dinner', foodId: 'pinakbet' },
    { mealType: 'Dinner', foodId: 'boiled-egg' },
  ],
  // Day -1 (yesterday — classic Pinoy breakfast + ulam)
  [
    { mealType: 'Breakfast', foodId: 'white-rice' },
    { mealType: 'Breakfast', foodId: 'tuyo' },
    { mealType: 'Breakfast', foodId: 'scrambled-egg' },
    { mealType: 'Breakfast', foodId: 'coffee-3in1' },
    { mealType: 'Lunch', foodId: 'white-rice' },
    { mealType: 'Lunch', foodId: 'bistek-tagalog' },
    { mealType: 'Meryenda', foodId: 'turon' },
    { mealType: 'Dinner', foodId: 'white-rice' },
    { mealType: 'Dinner', foodId: 'tinolang-manok' },
  ],
  // Day 0 (today)
  [
    { mealType: 'Breakfast', foodId: 'pandesal', mult: 2 },
    { mealType: 'Breakfast', foodId: 'boiled-egg', mult: 2 },
    { mealType: 'Breakfast', foodId: 'coffee-3in1' },
    { mealType: 'Lunch', foodId: 'white-rice' },
    { mealType: 'Lunch', foodId: 'chicken-adobo' },
    { mealType: 'Lunch', foodId: 'pinakbet' },
    { mealType: 'Meryenda', foodId: 'taho' },
    { mealType: 'Dinner', foodId: 'white-rice' },
    { mealType: 'Dinner', foodId: 'pork-sinigang' },
  ],
]

const round1 = (n: number) => Math.round(n * 10) / 10

export function generateSampleWeekEntries(endDate: string = todayIsoDate()): FoodEntry[] {
  const byId = new Map(FILIPINO_FOODS.map((f) => [f.id, f]))
  const out: FoodEntry[] = []

  SAMPLE_WEEK_PLAN.forEach((daySpecs, dayIndex) => {
    const date = shiftDate(endDate, dayIndex - (SAMPLE_WEEK_PLAN.length - 1))
    daySpecs.forEach((spec, idx) => {
      const food = byId.get(spec.foodId)
      if (!food) return
      const m = spec.mult ?? 1
      out.push({
        id: `sample-${date}-${idx}-${food.id}`,
        date,
        mealType: spec.mealType,
        name: food.name,
        servingSize: m === 1 ? food.servingSize : `${m}x (${food.servingSize})`,
        calories: Math.round(food.calories * m),
        protein: round1(food.protein * m),
        carbs: round1(food.carbs * m),
        fat: round1(food.fat * m),
        sodium: Math.round(food.sodium * m),
        source: 'database',
        healthTags: food.healthTags,
      })
    })
  })

  return out.reverse()
}

export { default as LogFoodPage } from './LogFoodPage'
export { default as DashboardPage } from './DashboardPage'
export { default as InsightsPage } from './InsightsPage'
export { default as FoodImpactDetail } from './FoodImpactDetail'
export { default as DateSwitcher } from './DateSwitcher'
export { useFoodLog, useSelectedDate, todayIsoDate, shiftDate } from './useFoodLog'
export { FILIPINO_FOODS, FOOD_CATEGORIES, type FilipinoFoodItem, type FoodCategory } from './filipinoFoods'
export { generateSampleWeekEntries } from './utils/sampleData'
export {
  analyzeMealPhoto,
  compressMealPhoto,
  type CompressedPhoto,
  type DetectedMealItem,
  type MealPhotoAnalysisResult,
  type PhotoConfidence,
} from './utils/mealPhotoAnalyzer'
export {
  analyzeFoodImpact,
  generateHealthInsights,
  insightsEngine,
  type FoodImpactAnalysis,
  type FilipinoSwap,
  type HealthInsightsReport,
  type InsightsContext,
  type InsightsEngine,
  type InsightsGeneratorOptions,
} from './utils/insightsEngine'

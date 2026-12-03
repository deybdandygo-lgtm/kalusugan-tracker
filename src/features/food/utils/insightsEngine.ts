import { SODIUM_LIMIT_MG } from '../../../core/profile/calculations'
import type { BmiCategory, FoodEntry, HealthTargets, UserProfile } from '../../../core/types'
import { EMPTY_TOTALS, lastNDays, rangeStats, totalsByDate } from '../analytics'

export interface FoodImpactAnalysis {
  benefits: string[]
  watchOuts: string[]
  summary: string
}

/**
 * Pure utility that generates plain-English Benefits and Watch-outs for a single
 * logged FoodEntry based on its macros, sodium, and healthTags.
 */
export function analyzeFoodImpact(
  entry: FoodEntry,
  dailySodiumLimit: number = SODIUM_LIMIT_MG,
): FoodImpactAnalysis {
  const benefits: string[] = []
  const watchOuts: string[] = []
  const tags = new Set(entry.healthTags.map((t) => t.toLowerCase()))
  const nameLower = entry.name.toLowerCase()

  // --- Benefits ---
  if (entry.protein >= 15) {
    benefits.push(`Strong protein source (${entry.protein}g) that supports muscle maintenance and keeps you full`)
  } else if (entry.protein >= 6) {
    benefits.push(`Provides ${entry.protein}g protein for muscle repair and steady satiety`)
  }

  if (tags.has('vegetable rich') || /pinakbet|monggo|chopsuey|ampalaya|talong|kangkong|tinola|sinigang|gulay/.test(nameLower)) {
    benefits.push('Includes vegetables that add micronutrients and volume without excessive calories')
  }

  if (tags.has('high fiber')) {
    benefits.push('Good fiber content to support digestion and steadier blood sugar')
  }

  if (tags.has('whole grain')) {
    benefits.push('Whole-grain carbohydrate that releases energy more gradually than refined grains')
  }

  if (tags.has('lean protein')) {
    benefits.push('Leaner protein preparation with moderate saturated fat')
  }

  if ((tags.has('low calorie') || (entry.calories > 0 && entry.calories <= 150)) && !tags.has('added sugar')) {
    benefits.push(`Light calorie option (${entry.calories} kcal) that fits easily into daily targets`)
  }

  if (entry.sodium <= 200 && entry.calories >= 50 && !tags.has('high sodium')) {
    benefits.push(`Low sodium (${entry.sodium}mg) — friendly for blood pressure management`)
  }

  // --- Watch-outs ---
  const sodiumPct = dailySodiumLimit > 0 ? Math.round((entry.sodium / dailySodiumLimit) * 100) : 0
  if (entry.sodium >= 400 || tags.has('high sodium')) {
    watchOuts.push(
      `High sodium — 1 serving uses ${sodiumPct}% (${entry.sodium}mg) of your ${dailySodiumLimit.toLocaleString()}mg daily limit`,
    )
  }

  if (tags.has('high sugar') || tags.has('added sugar')) {
    watchOuts.push('Contains added or high sugar — can spike blood sugar and add quick calories')
  }

  if (entry.fat >= 15 || tags.has('high fat')) {
    watchOuts.push(`Higher fat content (${entry.fat}g) — keep portions mindful if managing calorie intake`)
  } else if (entry.calories >= 350 || tags.has('energy dense')) {
    watchOuts.push(`Energy-dense (${entry.calories} kcal) — balance the plate with gulay or lighter ulam`)
  }

  if (entry.carbs >= 35 && entry.protein < 8 && !tags.has('whole grain') && !tags.has('high fiber')) {
    watchOuts.push(`Carb-heavy (${entry.carbs}g carbs) with modest protein — pair with protein or vegetables to stay full longer`)
  }

  if (benefits.length === 0) {
    benefits.push(`Supplies ${entry.calories} kcal of quick energy for your day`)
  }

  if (watchOuts.length === 0) {
    watchOuts.push('No major nutritional watch-outs for this serving size')
  }

  const summary =
    watchOuts.length === 1 && watchOuts[0].startsWith('No major')
      ? 'Balanced choice for your daily targets.'
      : benefits.length >= watchOuts.length
        ? 'Nutritious choice — just keep an eye on the flagged items.'
        : 'Enjoy mindfully and balance with lighter, nutrient-rich foods today.'

  return { benefits, watchOuts, summary }
}

// ============================================================================
// Daily & Weekly Health Advisor + Async AI Hook (Future Gemini Integration)
// ============================================================================

export interface InsightsContext {
  profile: UserProfile
  targets: HealthTargets
  entries: FoodEntry[]
  endDate: string // YYYY-MM-DD
}

export interface FilipinoSwap {
  id: string
  trigger: string
  swap: string
  reason: string
}

export interface HealthInsightsReport {
  provider: 'local' | 'gemini'
  generatedAt: string
  periodLabel: string
  loggedDaysCount: number
  todaySummary: {
    calories: number
    calorieTarget: number
    protein: number
    proteinTarget: number
    sodium: number
    sodiumLimit: number
    statusText: string
  }
  bmiGuidance: string
  workingWell: string[]
  areasToImprove: string[]
  swaps: FilipinoSwap[]
}

export interface InsightsGeneratorOptions {
  /** Optional Gemini API key for future AI-powered personalized coaching. */
  geminiApiKey?: string
  geminiModel?: string
  signal?: AbortSignal
}

export interface InsightsEngine {
  generate(context: InsightsContext, options?: InsightsGeneratorOptions): Promise<HealthInsightsReport>
}

const BMI_GUIDANCE: Record<BmiCategory, string> = {
  underweight:
    'Your Asia-Pacific BMI is in the Underweight range (< 18.5). Aim for a gentle calorie surplus with nutrient-dense Filipino meals — pair rice with protein-rich ulam (eggs, bangus, chicken, monggo) and wholesome meryenda like boiled saba or taho.',
  normal:
    'Your Asia-Pacific BMI is in the Normal range (18.5–22.9). Focus on steady maintenance calories, hitting daily protein goals, and keeping sodium below 2,000mg to protect long-term cardiometabolic health.',
  overweight:
    'Your Asia-Pacific BMI is in the Overweight range (23.0–24.9), where metabolic risk rises earlier in Filipino/Asian adults. A modest −300 kcal deficit works best: watch white-rice portions, cut liquid sugars, and fill half your plate with gulay.',
  obese:
    'Your Asia-Pacific BMI is in the Obese range (≥ 25.0). A steady −500 kcal deficit paired with high-protein, high-fiber ulam (tinola, sinigang, monggo, grilled fish) and lower-sodium choices will deliver sustainable progress.',
}

const VEG_PATTERN = /pinakbet|monggo|chopsuey|ampalaya|talong|kangkong|tinola|sinigang|gulay|salad/i
const WHITE_RICE_PATTERN = /white rice|sinangag|fried rice/i
const SUGARY_DRINK_PATTERN = /3-in-1|calamansi juice|halo-halo|soda|softdrink|milk tea|iced tea|juice/i
const SWEET_SNACK_PATTERN = /banana cue|turon|ensaymada|pan de coco|champorado|bibingka|puto/i
const FATTY_ULAM_PATTERN = /lechon|sisig|lumpia|longganisa|hotdog|tocino|corned beef|bicol express/i
const HIGH_SODIUM_CLASSIC_PATTERN = /tuyo|danggit|pancit canton|instant|longganisa|corned beef|adobo|bistek/i

function generateLocalInsights(ctx: InsightsContext): HealthInsightsReport {
  const { targets, entries, endDate } = ctx
  const weekDates = lastNDays(endDate, 7)
  const weekSet = new Set(weekDates)
  const weekEntries = entries.filter((e) => weekSet.has(e.date))
  const byDate = totalsByDate(weekEntries)
  const stats = rangeStats(weekDates, byDate, targets)

  const todayTotals = byDate.get(endDate) ?? EMPTY_TOTALS
  const todayCalDiff = Math.round(todayTotals.calories - targets.calorieTarget)
  let todayStatusText = 'No meals logged for this date yet.'
  if (todayTotals.count > 0) {
    if (todayTotals.sodium > targets.sodiumMg) {
      todayStatusText = `Sodium is over your ${targets.sodiumMg.toLocaleString()}mg limit today — balance dinner with low-sodium ulam and water.`
    } else if (todayCalDiff > targets.calorieTarget * 0.15) {
      todayStatusText = `You are ${todayCalDiff} kcal above today's target. Keep remaining meals light and protein-focused.`
    } else if (todayCalDiff < -targets.calorieTarget * 0.25) {
      todayStatusText = `You still have ${Math.abs(todayCalDiff)} kcal left today — make sure you get enough protein and fiber.`
    } else {
      todayStatusText = 'Today’s intake is tracking nicely with your daily targets.'
    }
  }

  const workingWell: string[] = []
  const areasToImprove: string[] = []
  const swaps: FilipinoSwap[] = []
  const addSwap = (swap: FilipinoSwap) => {
    if (!swaps.some((s) => s.id === swap.id)) swaps.push(swap)
  }

  if (stats.loggedDays === 0) {
    workingWell.push('Profile and Asia-Pacific BMI targets are set up and ready to guide your daily meals.')
    areasToImprove.push('Log at least 1–2 days of meals so the advisor can spot patterns in your Filipino diet.')
  } else {
    // 1. Logging consistency
    if (stats.loggedDays >= 4) {
      workingWell.push(`Consistent tracking — you logged meals on ${stats.loggedDays} of the last 7 days.`)
    }

    // 2. Breakfast habit
    const breakfastDays = new Set(weekEntries.filter((e) => e.mealType === 'Breakfast').map((e) => e.date)).size
    if (breakfastDays >= Math.max(2, Math.ceil(stats.loggedDays * 0.6)) || (stats.loggedDays === 1 && breakfastDays === 1)) {
      workingWell.push(`Consistent breakfast habit (${breakfastDays}/${stats.loggedDays} logged ${stats.loggedDays === 1 ? 'day' : 'days'}), helping steady daytime energy.`)
    } else if (stats.loggedDays >= 2 && breakfastDays / stats.loggedDays < 0.4) {
      areasToImprove.push(`Breakfast was logged on only ${breakfastDays} of ${stats.loggedDays} days — skipping breakfast can trigger heavier evening eating.`)
    }

    // 3. Protein goal
    const avgProtein = Math.round(stats.avg.protein)
    if (avgProtein >= targets.proteinG * 0.85) {
      workingWell.push(`Hitting protein goals — averaging ${avgProtein}g/day vs. your ${targets.proteinG}g target.`)
    } else {
      areasToImprove.push(`Protein is averaging ${avgProtein}g/day (below your ${targets.proteinG}g goal). Add an egg, fish, lean chicken, or monggo to meals.`)
    }

    // 4. Vegetable-rich dishes
    const vegEntries = weekEntries.filter(
      (e) => e.healthTags.some((t) => t === 'Vegetable Rich' || t === 'High Fiber') || VEG_PATTERN.test(e.name),
    )
    if (vegEntries.length > 0) {
      const sampleNames = Array.from(new Set(vegEntries.map((e) => e.name))).slice(0, 2).join(' and ')
      workingWell.push(`Great vegetable & fiber choices this week, including ${sampleNames}.`)
    } else {
      areasToImprove.push('Few vegetable or high-fiber dishes logged this week — aim to add at least one gulay dish daily.')
    }

    // 5. Sodium check
    const avgSodium = Math.round(stats.avg.sodium)
    if (avgSodium <= targets.sodiumMg) {
      workingWell.push(`Sodium is well-managed — averaging ${avgSodium.toLocaleString()}mg/day (under the ${targets.sodiumMg.toLocaleString()}mg WHO limit).`)
    } else {
      areasToImprove.push(
        `High average sodium (${avgSodium.toLocaleString()}mg/day vs. ${targets.sodiumMg.toLocaleString()}mg limit) — watch sauces (toyo, patis, bagoong), instant noodles, and cured meats.`,
      )
    }

    // 6. Refined carbs / white rice check
    const whiteRiceCount = weekEntries.filter((e) => WHITE_RICE_PATTERN.test(e.name)).length
    const macroKcal = stats.avg.protein * 4 + stats.avg.carbs * 4 + stats.avg.fat * 9
    const carbRatio = macroKcal > 0 ? (stats.avg.carbs * 4) / macroKcal : 0
    if (whiteRiceCount >= stats.loggedDays * 1.5 || carbRatio > 0.58) {
      areasToImprove.push(
        `High refined carb ratio (${Math.round(carbRatio * 100)}% of calories from carbs${whiteRiceCount > 0 ? `, with ${whiteRiceCount} white/fried rice servings` : ''}).`,
      )
      addSwap({
        id: 'rice-gulay',
        trigger: 'Multiple white rice / sinangag servings',
        swap: 'Swap 1 cup of white rice for half rice + extra gulay (pinakbet, chopsuey, or ginisang ampalaya)',
        reason: 'Cuts ~100 kcal of refined carbs while adding fiber to keep you full longer.',
      })
    }

    // 7. Sugary drinks & sweet meryenda
    const sugaryEntries = weekEntries.filter(
      (e) =>
        e.healthTags.some((t) => t === 'Added Sugar' || t === 'High Sugar') ||
        SUGARY_DRINK_PATTERN.test(e.name) ||
        SWEET_SNACK_PATTERN.test(e.name),
    )
    if (sugaryEntries.length >= 2 || (stats.loggedDays === 1 && sugaryEntries.length >= 1)) {
      const has3in1 = sugaryEntries.some((e) => /3-in-1/i.test(e.name))
      areasToImprove.push(
        `Frequent added-sugar items (${sugaryEntries.length} logged this week) can stall Asia-Pacific BMI goals and cause afternoon energy dips.`,
      )
      if (has3in1) {
        addSwap({
          id: 'coffee-barako',
          trigger: '3-in-1 coffee sachets',
          swap: 'Replace 3-in-1 coffee with brewed barako or black coffee + minimal sugar/milk',
          reason: 'Saves ~80 kcal and 15g added sugar per cup.',
        })
      } else {
        addSwap({
          id: 'sweet-meryenda',
          trigger: 'Sweetened drinks or meryenda',
          swap: 'Swap sweetened drinks or fried banana cue for fresh buko juice, unsweetened calamansi, or boiled saba',
          reason: 'Keeps Filipino meryenda satisfying with much less added sugar.',
        })
      }
    }

    // 8. High-sodium & fatty ulam swaps based on actual logs
    if (weekEntries.some((e) => /pancit canton/i.test(e.name))) {
      addSwap({
        id: 'canton-swap',
        trigger: 'Instant Pancit Canton',
        swap: 'Swap instant pancit canton for boiled kamote, boiled saba, or plain lugaw with a boiled egg',
        reason: 'Cuts 800–1,000mg of sodium in a single meryenda.',
      })
    }

    if (weekEntries.some((e) => FATTY_ULAM_PATTERN.test(e.name))) {
      addSwap({
        id: 'fatty-ulam-swap',
        trigger: 'Fried or fatty ulam (e.g., lechon kawali, sisig, longganisa)',
        swap: 'Rotate in tinolang manok, grilled chicken inasal (skinless), or fried/grilled bangus',
        reason: 'Preserves high protein while reducing excess saturated fat and calories.',
      })
    }

    if (weekEntries.some((e) => HIGH_SODIUM_CLASSIC_PATTERN.test(e.name)) && avgSodium > targets.sodiumMg * 0.85) {
      addSwap({
        id: 'sodium-swap',
        trigger: 'High-sodium ulam (tuyo, adobo, bistek, cured meats)',
        swap: 'Pair salty ulam with unsalted boiled egg or fresh tomatoes, and go easy on extra toyo/patis/bagoong',
        reason: 'Helps keep daily sodium below the 2,000mg WHO ceiling.',
      })
    }

    // 9. Calorie adherence vs BMI category
    const avgCal = Math.round(stats.avg.calories)
    const calRatio = targets.calorieTarget > 0 ? avgCal / targets.calorieTarget : 1
    if (calRatio >= 0.85 && calRatio <= 1.15) {
      workingWell.push(`Daily calories are right on target — averaging ${avgCal} kcal vs. your ${targets.calorieTarget} kcal goal.`)
    } else if ((targets.bmiCategory === 'overweight' || targets.bmiCategory === 'obese') && calRatio > 1.15) {
      areasToImprove.push(
        `Average intake (${avgCal} kcal) is above your Asia-Pacific BMI target (${targets.calorieTarget} kcal). Trim portion sizes on rice and fried dishes.`,
      )
    } else if (targets.bmiCategory === 'underweight' && calRatio < 0.85) {
      areasToImprove.push(
        `Average intake (${avgCal} kcal) is below your healthy weight-gain target (${targets.calorieTarget} kcal). Add a protein-rich meryenda.`,
      )
    }
  }

  // Ensure at least 2 actionable Filipino swaps tailored to BMI if user hasn't triggered enough specific ones
  if (swaps.length < 2) {
    if (targets.bmiCategory === 'overweight' || targets.bmiCategory === 'obese') {
      addSwap({
        id: 'default-rice',
        trigger: 'Standard rice meals',
        swap: 'Swap 1 cup of white rice for half rice + extra gulay (pinakbet or ginisang ampalaya)',
        reason: 'Supports your Asia-Pacific BMI calorie deficit without leaving you hungry.',
      })
      addSwap({
        id: 'default-coffee',
        trigger: 'Afternoon pick-me-up',
        swap: 'Replace 3-in-1 coffee with brewed barako + minimal sugar',
        reason: 'Avoids hidden liquid sugars and creamer fats.',
      })
    } else if (targets.bmiCategory === 'underweight') {
      addSwap({
        id: 'default-uw-snack',
        trigger: 'Light snacks',
        swap: 'Upgrade plain snacks to boiled eggs + pandesal, or taho + boiled saba',
        reason: 'Adds clean protein and complex carbs toward your surplus goal.',
      })
      addSwap({
        id: 'default-uw-ulam',
        trigger: 'Main meals',
        swap: 'Include hearty protein ulam like chicken adobo, bangus, or monggo guisado with rice',
        reason: 'Supports lean weight gain instead of empty sugar calories.',
      })
    } else {
      addSwap({
        id: 'default-normal-grain',
        trigger: 'Everyday staples',
        swap: 'Mix brown rice or boiled kamote into your week alongside white rice',
        reason: 'Boosts fiber for steady energy while maintaining your healthy Asia-Pacific BMI.',
      })
      addSwap({
        id: 'default-normal-broth',
        trigger: 'Daily ulam balance',
        swap: 'Balance richer dishes with broth-based ulam like tinolang manok or nilagang baka',
        reason: 'Delivers lean protein and vegetables in one bowl.',
      })
    }
  }

  if (workingWell.length === 0) {
    workingWell.push('You have started logging your meals — awareness is the strongest first step.')
  }

  return {
    provider: 'local',
    generatedAt: new Date().toISOString(),
    periodLabel: `Last 7 days ending ${endDate}`,
    loggedDaysCount: stats.loggedDays,
    todaySummary: {
      calories: Math.round(todayTotals.calories),
      calorieTarget: targets.calorieTarget,
      protein: Math.round(todayTotals.protein),
      proteinTarget: targets.proteinG,
      sodium: Math.round(todayTotals.sodium),
      sodiumLimit: targets.sodiumMg,
      statusText: todayStatusText,
    },
    bmiGuidance: BMI_GUIDANCE[targets.bmiCategory],
    workingWell,
    areasToImprove,
    swaps: swaps.slice(0, 4),
  }
}

/**
 * Future AI Hook: Async recommendation generator.
 * Uses the local deterministic Filipino nutrition engine by default.
 * When `options.geminiApiKey` is supplied in the future, this interface can
 * request deeper personalized coaching from Gemini and fall back locally on error.
 */
export async function generateHealthInsights(
  context: InsightsContext,
  options?: InsightsGeneratorOptions,
): Promise<HealthInsightsReport> {
  const localReport = generateLocalInsights(context)

  if (!options?.geminiApiKey) {
    return localReport
  }

  // Extension point for future Gemini API integration:
  // Build a compact prompt from `context` + `localReport`, call Gemini's
  // generateContent endpoint with `options.signal`, parse structured JSON,
  // and return `{ ...parsed, provider: 'gemini' }`. Fall back to `localReport` on failure.
  return localReport
}

export const insightsEngine: InsightsEngine = {
  generate: generateHealthInsights,
}

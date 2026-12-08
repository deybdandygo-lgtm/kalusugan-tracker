import { SODIUM_LIMIT_MG } from '../../../core/profile/calculations'
import { classifyGeminiError, generateGeminiJson, isAbortError } from '../../../core/ai/gemini'
import { storage } from '../../../core/storage'
import { DEFAULT_GEMINI_MODEL, type BmiCategory, type FoodEntry, type GeminiModel, type HealthTargets, type UserProfile } from '../../../core/types'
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
  /** "What's Working Well" (Gemini schema field: whatIsWorking). */
  workingWell: string[]
  areasToImprove: string[]
  /** Actionable swaps (Gemini schema field: filipinoSwaps). */
  swaps: FilipinoSwap[]
  /** Concise personalized coach summary (AI only; local engine leaves it undefined). */
  coachSummary?: string
  /** Gemini model that produced the report, when provider === 'gemini'. */
  model?: string
  /** Set when AI was requested but the local analyzer was used instead. */
  fallback?: InsightsFallback
}

export type InsightsFallbackReason = 'offline' | 'rate-limit' | 'invalid-key' | 'model-unavailable' | 'network' | 'bad-response' | 'unknown'

export interface InsightsFallback {
  reason: InsightsFallbackReason
  message: string
}

export interface InsightsGeneratorOptions {
  /** BYOK Google AI Studio key. When absent, the local offline analyzer is used. */
  geminiApiKey?: string
  geminiModel?: GeminiModel
  signal?: AbortSignal
}

export interface InsightsEngine {
  generate(
    context: InsightsContext,
    options?: InsightsGeneratorOptions & { forceRefresh?: boolean },
  ): Promise<HealthInsightsReport>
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

// ----------------------------------------------------------------------------
// Gemini AI coaching (BYOK) + per-date/log-signature cache
// ----------------------------------------------------------------------------

/** Raw structured JSON returned by Gemini (responseMimeType: application/json). */
interface GeminiInsightsJson {
  coachSummary: string
  whatIsWorking: string[]
  areasToImprove: string[]
  filipinoSwaps: { trigger: string; swap: string; reason: string }[]
}

const AI_CACHE_LIMIT = 12

/** Small, stable string hash (FNV-1a) used for cache signatures. */
function hashString(input: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 0).toString(36)
}

function weekEntriesFor(ctx: InsightsContext): FoodEntry[] {
  const weekSet = new Set(lastNDays(ctx.endDate, 7))
  return ctx.entries.filter((e) => weekSet.has(e.date))
}

/**
 * Signature of everything that affects the AI answer: selected date, model,
 * targets/profile biometrics, and the last 7 days of logs. Any change to a
 * logged meal (add / edit serving / delete) produces a new signature.
 */
export function insightsCacheKey(ctx: InsightsContext, model: GeminiModel): string {
  const t = ctx.targets
  const p = ctx.profile
  const logs = weekEntriesFor(ctx)
    .map((e) => `${e.id}:${e.date}:${e.mealType}:${e.calories}:${e.protein}:${e.carbs}:${e.fat}:${e.sodium}`)
    .sort()
    .join('|')
  const profileSig = `${p.age}:${p.sex}:${p.weightKg}:${p.heightCm}:${p.activity}:${t.calorieTarget}:${t.proteinG}:${t.carbsG}:${t.fatG}:${t.sodiumMg}`
  return `${ctx.endDate}|${model}|${hashString(profileSig + '#' + logs)}`
}

type AiCache = Record<string, HealthInsightsReport>

function readAiCache(): AiCache {
  const raw = storage.get('aiInsightsCache')
  return raw && typeof raw === 'object' ? (raw as AiCache) : {}
}

function writeAiCache(key: string, report: HealthInsightsReport) {
  const cache = readAiCache()
  cache[key] = report
  // Keep only the most recent entries to bound localStorage usage.
  const trimmed = Object.entries(cache)
    .sort(([, a], [, b]) => b.generatedAt.localeCompare(a.generatedAt))
    .slice(0, AI_CACHE_LIMIT)
  storage.set('aiInsightsCache', Object.fromEntries(trimmed))
}

/** Returns a cached AI report for this exact date + log signature, if any. */
export function getCachedAiInsights(ctx: InsightsContext, model: GeminiModel = DEFAULT_GEMINI_MODEL): HealthInsightsReport | null {
  return readAiCache()[insightsCacheKey(ctx, model)] ?? null
}

const COACH_SYSTEM_INSTRUCTION = `You are "Kalusugan Coach", a friendly, evidence-based nutrition coach for Filipino adults.
Rules:
- Use WHO Asia-Pacific BMI cutoffs (<18.5 underweight, 18.5-22.9 normal, 23.0-24.9 overweight, >=25.0 obese).
- Base every point ONLY on the provided targets and logged meals. Cite real numbers and real dish names from the logs.
- Recommend practical, affordable Filipino foods and swaps (e.g. half rice + extra gulay, brewed barako instead of 3-in-1, tinola/sinigang, grilled isda, monggo, kamote, saba).
- Keep sodium under the provided daily limit; call out toyo/patis/bagoong, instant noodles and cured meats when relevant.
- Be encouraging and non-judgmental. No medical diagnoses; suggest consulting a doctor or RND only for clear red flags.
- If few days are logged, say so and keep advice general but still Filipino-specific.
- Each list item is one short sentence (max ~30 words). Give 2-5 items per list and 2-4 swaps.
- coachSummary: 2-3 sentences, second person, mention their BMI category goal.`

function buildCoachPrompt(ctx: InsightsContext, local: HealthInsightsReport): string {
  const { profile, targets, endDate } = ctx
  const week = lastNDays(endDate, 7)
  const weekEntries = weekEntriesFor(ctx)
  const byDate = totalsByDate(weekEntries)
  const days = week.map((date) => {
    const t = byDate.get(date)
    const meals = weekEntries
      .filter((e) => e.date === date)
      .map((e) => ({
        meal: e.mealType,
        food: e.name,
        serving: e.servingSize,
        kcal: e.calories,
        protein_g: e.protein,
        carbs_g: e.carbs,
        fat_g: e.fat,
        sodium_mg: e.sodium,
        tags: e.healthTags,
      }))
    return {
      date,
      logged: meals.length > 0,
      totals: t
        ? { kcal: Math.round(t.calories), protein_g: Math.round(t.protein), carbs_g: Math.round(t.carbs), fat_g: Math.round(t.fat), sodium_mg: Math.round(t.sodium) }
        : null,
      meals,
    }
  })

  // Name is intentionally omitted — only the biometrics needed for coaching are sent.
  const payload = {
    user: {
      age: profile.age,
      sex: profile.sex,
      ethnicity: profile.ethnicity,
      activityLevel: profile.activity,
      weightKg: profile.weightKg,
      heightCm: profile.heightCm,
      bmi: Number(targets.bmi.toFixed(1)),
      bmiCategoryAsiaPacific: targets.bmiCategory,
    },
    dailyTargets: {
      calories: targets.calorieTarget,
      calorieAdjustmentVsTDEE: targets.calorieAdjustment,
      protein_g: targets.proteinG,
      carbs_g: targets.carbsG,
      fat_g: targets.fatG,
      sodiumLimit_mg: targets.sodiumMg,
    },
    selectedDate: endDate,
    loggedDays: local.loggedDaysCount,
    last7Days: days,
    offlineAnalyzerFindings: {
      whatIsWorking: local.workingWell,
      areasToImprove: local.areasToImprove,
    },
  }

  return `Analyze this user's last 7 days of logged Filipino meals against their targets and return personalized coaching.
The offlineAnalyzerFindings are rule-based hints; confirm, refine, or correct them using the actual data.

DATA:
${JSON.stringify(payload)}`
}

const cleanList = (v: unknown, max: number): string[] =>
  Array.isArray(v)
    ? v
        .filter((s): s is string => typeof s === 'string')
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, max)
    : []

function toReport(json: GeminiInsightsJson, local: HealthInsightsReport, model: GeminiModel): HealthInsightsReport {
  const workingWell = cleanList(json.whatIsWorking, 6)
  const areasToImprove = cleanList(json.areasToImprove, 6)
  const swaps: FilipinoSwap[] = (Array.isArray(json.filipinoSwaps) ? json.filipinoSwaps : [])
    .filter((s) => s && typeof s.swap === 'string' && s.swap.trim())
    .slice(0, 4)
    .map((s, i) => ({
      id: `ai-swap-${i}`,
      trigger: String(s.trigger ?? '').trim() || 'Based on your logs',
      swap: s.swap.trim(),
      reason: String(s.reason ?? '').trim(),
    }))
  const coachSummary = typeof json.coachSummary === 'string' ? json.coachSummary.trim() : ''

  if (!coachSummary && workingWell.length === 0 && swaps.length === 0) {
    throw new Error('Gemini response did not contain usable insights.')
  }

  return {
    ...local,
    provider: 'gemini',
    model,
    generatedAt: new Date().toISOString(),
    coachSummary: coachSummary || undefined,
    workingWell: workingWell.length ? workingWell : local.workingWell,
    areasToImprove,
    swaps: swaps.length ? swaps : local.swaps,
    fallback: undefined,
  }
}

async function generateGeminiInsights(
  ctx: InsightsContext,
  local: HealthInsightsReport,
  apiKey: string,
  model: GeminiModel,
  signal?: AbortSignal,
): Promise<HealthInsightsReport> {
  const { data, modelUsed } = await generateGeminiJson<GeminiInsightsJson>({
    apiKey,
    model,
    systemInstruction: COACH_SYSTEM_INSTRUCTION,
    prompt: buildCoachPrompt(ctx, local),
    temperature: 0.5,
    signal,
    buildSchema: (Type) => ({
      type: Type.OBJECT,
      properties: {
        coachSummary: { type: Type.STRING, description: '2-3 sentence personalized summary.' },
        whatIsWorking: { type: Type.ARRAY, items: { type: Type.STRING } },
        areasToImprove: { type: Type.ARRAY, items: { type: Type.STRING } },
        filipinoSwaps: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              trigger: { type: Type.STRING, description: 'The logged habit or food that prompts this swap.' },
              swap: { type: Type.STRING, description: 'The concrete Filipino swap to make.' },
              reason: { type: Type.STRING, description: 'Why it helps, with numbers where possible.' },
            },
            required: ['trigger', 'swap', 'reason'],
            propertyOrdering: ['trigger', 'swap', 'reason'],
          },
        },
      },
      required: ['coachSummary', 'whatIsWorking', 'areasToImprove', 'filipinoSwaps'],
      propertyOrdering: ['coachSummary', 'whatIsWorking', 'areasToImprove', 'filipinoSwaps'],
    }),
  })
  try {
    return toReport(data, local, modelUsed)
  } catch (err) {
    throw Object.assign(new Error(err instanceof Error ? err.message : 'Bad Gemini response'), { kind: 'bad-response' })
  }
}

const FALLBACK_MESSAGES: Record<InsightsFallbackReason, string> = {
  offline: "You're offline, so these insights come from the offline analyzer. Refresh when you're back online for AI coaching.",
  'rate-limit': 'Gemini rate limit or free-tier quota reached. Showing offline analyzer results — try Refresh AI Insights in a minute.',
  'invalid-key': 'Gemini rejected your API key. Showing offline analyzer results — check or replace the key in Profile & About.',
  'model-unavailable': 'The selected Gemini model is not available for your key. Showing offline analyzer results — try another model in Profile & About.',
  network: 'Could not reach the Gemini API. Showing offline analyzer results — check your connection and refresh.',
  'bad-response': 'Gemini returned an unexpected response. Showing offline analyzer results — try refreshing.',
  unknown: 'Gemini AI coaching is temporarily unavailable. Showing offline analyzer results.',
}

/**
 * Async recommendation generator.
 * - No key → local deterministic Filipino nutrition analyzer.
 * - Key present → Gemini structured-JSON coaching (cached per date + log signature).
 * - Offline / rate-limit / network / bad response → local analyzer with a `fallback` explanation.
 * Abort errors are re-thrown so callers can ignore superseded requests.
 */
export async function generateHealthInsights(
  context: InsightsContext,
  options?: InsightsGeneratorOptions & { forceRefresh?: boolean },
): Promise<HealthInsightsReport> {
  const localReport = generateLocalInsights(context)
  const apiKey = options?.geminiApiKey?.trim()
  if (!apiKey) return localReport

  const model = options?.geminiModel ?? DEFAULT_GEMINI_MODEL
  const cacheKey = insightsCacheKey(context, model)
  if (!options?.forceRefresh) {
    const cached = readAiCache()[cacheKey]
    if (cached) return cached
  }

  try {
    const report = await generateGeminiInsights(context, localReport, apiKey, model, options?.signal)
    writeAiCache(cacheKey, report)
    return report
  } catch (err) {
    if (isAbortError(err)) throw err
    const kind = (err as { kind?: string }).kind === 'bad-response' ? 'bad-response' : classifyGeminiError(err).kind
    const reason: InsightsFallbackReason = kind === 'no-key' ? 'unknown' : kind
    return { ...localReport, fallback: { reason, message: FALLBACK_MESSAGES[reason] } }
  }
}

export const insightsEngine: InsightsEngine = {
  generate: generateHealthInsights,
}

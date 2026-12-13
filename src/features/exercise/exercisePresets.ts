import type { ExerciseCategory, ExerciseIntensity } from '../../core/types'

export interface ExercisePreset {
  id: string
  name: string
  category: ExerciseCategory
  defaultIntensity: ExerciseIntensity
  met: number
  defaultDurationMinutes: number
  hint?: string
}

export const EXERCISE_CATEGORIES: ReadonlyArray<ExerciseCategory> = [
  'Cardio',
  'Sports',
  'Strength',
  'Daily Activity',
]

export const EXERCISE_INTENSITIES: ReadonlyArray<ExerciseIntensity> = ['Light', 'Moderate', 'Vigorous']

/** Fallback MET values when logging a custom activity without a preset. */
export const INTENSITY_DEFAULT_MET: Record<ExerciseIntensity, number> = {
  Light: 3.0,
  Moderate: 5.5,
  Vigorous: 8.5,
}

/**
 * 25 Filipino-friendly activity presets with Compendium of Physical Activities MET values.
 */
export const EXERCISE_PRESETS: ReadonlyArray<ExercisePreset> = [
  // Sports
  {
    id: 'basketball-full',
    name: 'Basketball (Full-Court / Pickup)',
    category: 'Sports',
    defaultIntensity: 'Vigorous',
    met: 8.0,
    defaultDurationMinutes: 45,
    hint: 'Barangay court or full-court game',
  },
  {
    id: 'basketball-half',
    name: 'Basketball (Half-Court / Shootaround)',
    category: 'Sports',
    defaultIntensity: 'Moderate',
    met: 6.5,
    defaultDurationMinutes: 40,
    hint: '3x3 or casual half-court run',
  },
  {
    id: 'badminton-singles',
    name: 'Badminton (Singles / Competitive)',
    category: 'Sports',
    defaultIntensity: 'Vigorous',
    met: 7.0,
    defaultDurationMinutes: 45,
  },
  {
    id: 'badminton-casual',
    name: 'Badminton (Casual / Doubles)',
    category: 'Sports',
    defaultIntensity: 'Moderate',
    met: 5.5,
    defaultDurationMinutes: 45,
  },
  {
    id: 'volleyball',
    name: 'Volleyball (Casual / Court)',
    category: 'Sports',
    defaultIntensity: 'Moderate',
    met: 4.0,
    defaultDurationMinutes: 45,
  },
  {
    id: 'pickleball-tennis',
    name: 'Pickleball / Tennis',
    category: 'Sports',
    defaultIntensity: 'Moderate',
    met: 6.0,
    defaultDurationMinutes: 45,
  },
  {
    id: 'table-tennis',
    name: 'Table Tennis (Ping Pong)',
    category: 'Sports',
    defaultIntensity: 'Light',
    met: 4.0,
    defaultDurationMinutes: 30,
  },
  {
    id: 'boxing-muay-thai',
    name: 'Boxing / Muay Thai Training',
    category: 'Sports',
    defaultIntensity: 'Vigorous',
    met: 7.8,
    defaultDurationMinutes: 45,
    hint: 'Heavy bag, mitts, or sparring',
  },

  // Cardio
  {
    id: 'jogging-running',
    name: 'Jogging / Running (Easy Pace)',
    category: 'Cardio',
    defaultIntensity: 'Vigorous',
    met: 8.0,
    defaultDurationMinutes: 30,
    hint: 'Road, oval, or treadmill jog',
  },
  {
    id: 'running-fast',
    name: 'Running (Fast Pace / Tempo)',
    category: 'Cardio',
    defaultIntensity: 'Vigorous',
    met: 10.0,
    defaultDurationMinutes: 30,
  },
  {
    id: 'brisk-walking',
    name: 'Brisk Walking',
    category: 'Cardio',
    defaultIntensity: 'Moderate',
    met: 4.3,
    defaultDurationMinutes: 30,
    hint: 'Park, neighborhood, or mall walk',
  },
  {
    id: 'cycling-leisure',
    name: 'Cycling (Leisure / Bike-to-Work)',
    category: 'Cardio',
    defaultIntensity: 'Moderate',
    met: 6.0,
    defaultDurationMinutes: 40,
  },
  {
    id: 'cycling-fast',
    name: 'Cycling (Fast / Road Ride)',
    category: 'Cardio',
    defaultIntensity: 'Vigorous',
    met: 8.5,
    defaultDurationMinutes: 60,
  },
  {
    id: 'swimming-laps',
    name: 'Swimming (Laps)',
    category: 'Cardio',
    defaultIntensity: 'Vigorous',
    met: 7.0,
    defaultDurationMinutes: 30,
  },
  {
    id: 'zumba-dance',
    name: 'Zumba / Dance Fitness',
    category: 'Cardio',
    defaultIntensity: 'Moderate',
    met: 6.5,
    defaultDurationMinutes: 45,
    hint: 'Community or home dance workout',
  },
  {
    id: 'jump-rope',
    name: 'Jump Rope',
    category: 'Cardio',
    defaultIntensity: 'Vigorous',
    met: 10.0,
    defaultDurationMinutes: 15,
  },
  {
    id: 'hiking-trail',
    name: 'Hiking / Trail Walking',
    category: 'Cardio',
    defaultIntensity: 'Moderate',
    met: 6.0,
    defaultDurationMinutes: 60,
    hint: 'Day hike or uphill trail',
  },

  // Strength
  {
    id: 'home-bodyweight',
    name: 'Home Bodyweight Circuit',
    category: 'Strength',
    defaultIntensity: 'Moderate',
    met: 5.5,
    defaultDurationMinutes: 30,
    hint: 'Push-ups, squats, lunges, planks',
  },
  {
    id: 'weightlifting-gym',
    name: 'Weightlifting / Gym Training',
    category: 'Strength',
    defaultIntensity: 'Moderate',
    met: 5.0,
    defaultDurationMinutes: 45,
  },
  {
    id: 'calisthenics-hiit',
    name: 'Calisthenics / HIIT',
    category: 'Strength',
    defaultIntensity: 'Vigorous',
    met: 8.0,
    defaultDurationMinutes: 25,
  },
  {
    id: 'yoga-stretching',
    name: 'Yoga / Mobility Stretching',
    category: 'Strength',
    defaultIntensity: 'Light',
    met: 2.8,
    defaultDurationMinutes: 30,
  },

  // Daily Activity
  {
    id: 'commute-walking',
    name: 'Commute Walking',
    category: 'Daily Activity',
    defaultIntensity: 'Light',
    met: 3.5,
    defaultDurationMinutes: 25,
    hint: 'MRT/LRT/jeepney walk segments',
  },
  {
    id: 'household-chores',
    name: 'Household Chores',
    category: 'Daily Activity',
    defaultIntensity: 'Light',
    met: 3.3,
    defaultDurationMinutes: 30,
    hint: 'Sweeping, mopping, laundry, cleaning',
  },
  {
    id: 'gardening-yard',
    name: 'Gardening / Yard Work',
    category: 'Daily Activity',
    defaultIntensity: 'Light',
    met: 3.8,
    defaultDurationMinutes: 30,
  },
  {
    id: 'taking-stairs',
    name: 'Taking the Stairs',
    category: 'Daily Activity',
    defaultIntensity: 'Moderate',
    met: 4.0,
    defaultDurationMinutes: 15,
  },
]

/**
 * Estimates calories burned using standard MET formula:
 * caloriesBurned = Math.round(MET * weightKg * (durationMinutes / 60))
 */
export function calculateCaloriesBurned(met: number, weightKg: number, durationMinutes: number): number {
  if (!(met > 0) || !(weightKg > 0) || !(durationMinutes > 0)) return 0
  return Math.round(met * weightKg * (durationMinutes / 60))
}

export function findPresetByName(activityName: string): ExercisePreset | undefined {
  const normalized = activityName.trim().toLowerCase()
  if (!normalized) return undefined
  return EXERCISE_PRESETS.find((preset) => preset.name.toLowerCase() === normalized)
}

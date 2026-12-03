import { useCallback, useState } from 'react'
import { storage } from '../../core/storage'
import type { FoodEntry } from '../../core/types'

function toIso(d: Date): string {
  return d.toLocaleDateString('en-CA')
}

export function todayIsoDate(): string {
  return toIso(new Date())
}

/** Shift a YYYY-MM-DD date by whole days (local time, DST-safe). */
export function shiftDate(iso: string, days: number): string {
  const [y, m, d] = iso.split('-').map(Number)
  return toIso(new Date(y, m - 1, d + days))
}

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

const round1 = (n: number) => Math.round(n * 10) / 10

export function useFoodLog() {
  const [entries, setEntries] = useState<FoodEntry[]>(() => storage.get('foodEntries') ?? [])

  const commit = useCallback((updater: (prev: FoodEntry[]) => FoodEntry[]) => {
    setEntries((prev) => {
      const next = updater(prev)
      storage.set('foodEntries', next)
      return next
    })
  }, [])

  const addEntry = useCallback(
    (entry: Omit<FoodEntry, 'id'>) => {
      commit((prev) => [{ ...entry, id: makeId() }, ...prev])
    },
    [commit],
  )

  const removeEntry = useCallback((id: string) => commit((prev) => prev.filter((e) => e.id !== id)), [commit])

  /** Scale an entry's nutrition by `factor` relative to its currently logged amount. */
  const scaleEntry = useCallback(
    (id: string, factor: number) => {
      if (!(factor > 0) || factor === 1) return
      const label = `${round1(factor)}x`
      commit((prev) =>
        prev.map((e) =>
          e.id !== id
            ? e
            : {
                ...e,
                servingSize: `${label} (${e.servingSize})`,
                calories: Math.round(e.calories * factor),
                protein: round1(e.protein * factor),
                carbs: round1(e.carbs * factor),
                fat: round1(e.fat * factor),
                sodium: Math.round(e.sodium * factor),
              },
        ),
      )
    },
    [commit],
  )

  const replaceEntries = useCallback((nextEntries: FoodEntry[]) => commit(() => nextEntries), [commit])

  /** Replaces any previous sample-* entries while preserving user-logged meals. */
  const loadSampleEntries = useCallback(
    (sampleEntries: FoodEntry[]) =>
      commit((prev) => [...sampleEntries, ...prev.filter((e) => !e.id.startsWith('sample-'))]),
    [commit],
  )

  return { entries, addEntry, removeEntry, scaleEntry, replaceEntries, loadSampleEntries }
}

/** Convenience hook for the shared selected date. */
export function useSelectedDate() {
  return useState<string>(todayIsoDate)
}

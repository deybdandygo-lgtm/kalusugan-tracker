import { useCallback, useEffect, useRef, useState } from 'react'
import { useCloudSync } from '../../core/auth'
import { getStoredFoodEntries, storage } from '../../core/storage'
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
  const { hydrationVersion, syncUpsertEntries, syncDeleteEntry, syncReplaceEntries } = useCloudSync()
  const [entries, setEntries] = useState<FoodEntry[]>(() => getStoredFoodEntries())
  const entriesRef = useRef<FoodEntry[]>(entries)
  entriesRef.current = entries
  const lastHydrationRef = useRef(hydrationVersion)

  useEffect(() => {
    if (hydrationVersion !== lastHydrationRef.current) {
      lastHydrationRef.current = hydrationVersion
      const hydrated = getStoredFoodEntries()
      entriesRef.current = hydrated
      setEntries(hydrated)
    }
  }, [hydrationVersion])

  const writeLocal = useCallback((next: FoodEntry[]) => {
    entriesRef.current = next
    storage.set('foodEntries', next)
    setEntries(next)
  }, [])

  const addEntry = useCallback(
    (entry: Omit<FoodEntry, 'id'>) => {
      const created: FoodEntry = { ...entry, id: makeId() }
      const next = [created, ...entriesRef.current]
      writeLocal(next)
      syncUpsertEntries([created])
    },
    [writeLocal, syncUpsertEntries],
  )

  const removeEntry = useCallback(
    (id: string) => {
      const next = entriesRef.current.filter((e) => e.id !== id)
      writeLocal(next)
      syncDeleteEntry(id)
    },
    [writeLocal, syncDeleteEntry],
  )

  /** Scale an entry's nutrition by `factor` relative to its currently logged amount. */
  const scaleEntry = useCallback(
    (id: string, factor: number) => {
      if (!(factor > 0) || factor === 1) return
      const label = `${round1(factor)}x`
      let updated: FoodEntry | null = null
      const next = entriesRef.current.map((e) => {
        if (e.id !== id) return e
        updated = {
          ...e,
          servingSize: `${label} (${e.servingSize})`,
          calories: Math.round(e.calories * factor),
          protein: round1(e.protein * factor),
          carbs: round1(e.carbs * factor),
          fat: round1(e.fat * factor),
          sodium: Math.round(e.sodium * factor),
        }
        return updated
      })
      writeLocal(next)
      if (updated) syncUpsertEntries([updated])
    },
    [writeLocal, syncUpsertEntries],
  )

  const replaceEntries = useCallback(
    (nextEntries: FoodEntry[]) => {
      const prev = entriesRef.current
      writeLocal(nextEntries)
      syncReplaceEntries(prev, nextEntries)
    },
    [writeLocal, syncReplaceEntries],
  )

  /** Replaces any previous sample-* entries while preserving user-logged meals. */
  const loadSampleEntries = useCallback(
    (sampleEntries: FoodEntry[]) => {
      const prev = entriesRef.current
      const next = [...sampleEntries, ...prev.filter((e) => !e.id.startsWith('sample-'))]
      writeLocal(next)
      syncReplaceEntries(prev, next)
    },
    [writeLocal, syncReplaceEntries],
  )

  return { entries, addEntry, removeEntry, scaleEntry, replaceEntries, loadSampleEntries }
}

/** Convenience hook for the shared selected date. */
export function useSelectedDate() {
  return useState<string>(todayIsoDate)
}

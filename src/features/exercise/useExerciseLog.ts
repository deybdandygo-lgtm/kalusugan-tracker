import { useCallback, useEffect, useRef, useState } from 'react'
import { useCloudSync } from '../../core/auth'
import { getStoredExerciseLogs, setStoredExerciseLogs } from '../../core/storage'
import type { ExerciseEntry } from '../../core/types'

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export type NewExerciseEntry = Omit<ExerciseEntry, 'id' | 'createdAt'> & {
  createdAt?: string
}

export type ExerciseEntryUpdate = Partial<Omit<ExerciseEntry, 'id' | 'createdAt'>>

export function useExerciseLog() {
  const {
    hydrationVersion,
    syncUpsertExerciseEntries,
    syncDeleteExerciseEntry,
    syncReplaceExerciseEntries,
  } = useCloudSync()

  const [entries, setEntries] = useState<ExerciseEntry[]>(() => getStoredExerciseLogs())
  const entriesRef = useRef<ExerciseEntry[]>(entries)
  entriesRef.current = entries
  const lastHydrationRef = useRef(hydrationVersion)

  useEffect(() => {
    if (hydrationVersion !== lastHydrationRef.current) {
      lastHydrationRef.current = hydrationVersion
      const hydrated = getStoredExerciseLogs()
      entriesRef.current = hydrated
      setEntries(hydrated)
    }
  }, [hydrationVersion])

  const writeLocal = useCallback((next: ExerciseEntry[]) => {
    entriesRef.current = next
    setStoredExerciseLogs(next)
    setEntries(next)
  }, [])

  const addEntry = useCallback(
    (entry: NewExerciseEntry) => {
      const trimmedNotes = entry.notes?.trim()
      const created: ExerciseEntry = {
        ...entry,
        activityName: entry.activityName.trim(),
        durationMinutes: Math.max(1, Math.round(entry.durationMinutes)),
        caloriesBurned: Math.max(0, Math.round(entry.caloriesBurned)),
        notes: trimmedNotes ? trimmedNotes : undefined,
        id: makeId(),
        createdAt: entry.createdAt ?? new Date().toISOString(),
      }
      const next = [created, ...entriesRef.current]
      writeLocal(next)
      syncUpsertExerciseEntries([created])
      return created
    },
    [writeLocal, syncUpsertExerciseEntries],
  )

  const updateEntry = useCallback(
    (id: string, patch: ExerciseEntryUpdate) => {
      let updated: ExerciseEntry | null = null
      const next = entriesRef.current.map((e) => {
        if (e.id !== id) return e
        const mergedNotes = patch.notes !== undefined ? patch.notes.trim() : e.notes
        updated = {
          ...e,
          ...patch,
          activityName: patch.activityName !== undefined ? patch.activityName.trim() : e.activityName,
          durationMinutes:
            patch.durationMinutes !== undefined
              ? Math.max(1, Math.round(patch.durationMinutes))
              : e.durationMinutes,
          caloriesBurned:
            patch.caloriesBurned !== undefined
              ? Math.max(0, Math.round(patch.caloriesBurned))
              : e.caloriesBurned,
          notes: mergedNotes ? mergedNotes : undefined,
        }
        return updated
      })
      if (!updated) return
      writeLocal(next)
      syncUpsertExerciseEntries([updated])
    },
    [writeLocal, syncUpsertExerciseEntries],
  )

  const removeEntry = useCallback(
    (id: string) => {
      const next = entriesRef.current.filter((e) => e.id !== id)
      writeLocal(next)
      syncDeleteExerciseEntry(id)
    },
    [writeLocal, syncDeleteExerciseEntry],
  )

  const replaceEntries = useCallback(
    (nextEntries: ExerciseEntry[]) => {
      const prev = entriesRef.current
      writeLocal(nextEntries)
      syncReplaceExerciseEntries(prev, nextEntries)
    },
    [writeLocal, syncReplaceExerciseEntries],
  )

  return { entries, addEntry, updateEntry, removeEntry, replaceEntries }
}

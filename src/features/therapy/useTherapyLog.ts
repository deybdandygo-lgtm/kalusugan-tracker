import { useCallback, useEffect, useRef, useState } from 'react'
import { useCloudSync } from '../../core/auth'
import { getStoredTherapyLogs, setStoredTherapyLogs } from '../../core/storage'
import type { StressLevel, TherapyEntry } from '../../core/types'

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

export type NewTherapyEntry = Omit<TherapyEntry, 'id' | 'createdAt'> & {
  createdAt?: string
}

export type TherapyEntryUpdate = Partial<Omit<TherapyEntry, 'id' | 'createdAt'>>

export function useTherapyLog() {
  const {
    hydrationVersion,
    syncUpsertTherapyEntries,
    syncDeleteTherapyEntry,
    syncReplaceTherapyEntries,
  } = useCloudSync()

  const [entries, setEntries] = useState<TherapyEntry[]>(() => getStoredTherapyLogs())
  const entriesRef = useRef<TherapyEntry[]>(entries)
  entriesRef.current = entries
  const lastHydrationRef = useRef(hydrationVersion)

  useEffect(() => {
    if (hydrationVersion !== lastHydrationRef.current) {
      lastHydrationRef.current = hydrationVersion
      const hydrated = getStoredTherapyLogs()
      entriesRef.current = hydrated
      setEntries(hydrated)
    }
  }, [hydrationVersion])

  const writeLocal = useCallback((next: TherapyEntry[]) => {
    entriesRef.current = next
    setStoredTherapyLogs(next)
    setEntries(next)
  }, [])

  const addEntry = useCallback(
    (entry: NewTherapyEntry) => {
      const trimmedNote = entry.gratitudeOrNote?.trim()
      const breathing =
        entry.completedBreathingMinutes !== undefined && entry.completedBreathingMinutes > 0
          ? Math.round(entry.completedBreathingMinutes * 10) / 10
          : undefined
      const clampedStress = Math.min(5, Math.max(1, Math.round(entry.stressLevel))) as StressLevel

      const created: TherapyEntry = {
        ...entry,
        stressLevel: clampedStress,
        triggers: Array.from(new Set(entry.triggers.map((t) => t.trim()).filter(Boolean))),
        gratitudeOrNote: trimmedNote ? trimmedNote : undefined,
        completedBreathingMinutes: breathing,
        id: makeId(),
        createdAt: entry.createdAt ?? new Date().toISOString(),
      }
      const next = [created, ...entriesRef.current]
      writeLocal(next)
      syncUpsertTherapyEntries([created])
      return created
    },
    [writeLocal, syncUpsertTherapyEntries],
  )

  const updateEntry = useCallback(
    (id: string, patch: TherapyEntryUpdate) => {
      let updated: TherapyEntry | null = null
      const next = entriesRef.current.map((e) => {
        if (e.id !== id) return e
        const mergedNote = patch.gratitudeOrNote !== undefined ? patch.gratitudeOrNote.trim() : e.gratitudeOrNote
        const mergedBreathing =
          patch.completedBreathingMinutes !== undefined
            ? patch.completedBreathingMinutes > 0
              ? Math.round(patch.completedBreathingMinutes * 10) / 10
              : undefined
            : e.completedBreathingMinutes
        const nextStress =
          patch.stressLevel !== undefined
            ? (Math.min(5, Math.max(1, Math.round(patch.stressLevel))) as StressLevel)
            : e.stressLevel

        updated = {
          ...e,
          ...patch,
          stressLevel: nextStress,
          triggers:
            patch.triggers !== undefined
              ? Array.from(new Set(patch.triggers.map((t) => t.trim()).filter(Boolean)))
              : e.triggers,
          gratitudeOrNote: mergedNote ? mergedNote : undefined,
          completedBreathingMinutes: mergedBreathing,
        }
        return updated
      })
      if (!updated) return
      writeLocal(next)
      syncUpsertTherapyEntries([updated])
    },
    [writeLocal, syncUpsertTherapyEntries],
  )

  const removeEntry = useCallback(
    (id: string) => {
      const next = entriesRef.current.filter((e) => e.id !== id)
      writeLocal(next)
      syncDeleteTherapyEntry(id)
    },
    [writeLocal, syncDeleteTherapyEntry],
  )

  const replaceEntries = useCallback(
    (nextEntries: TherapyEntry[]) => {
      const prev = entriesRef.current
      writeLocal(nextEntries)
      syncReplaceTherapyEntries(prev, nextEntries)
    },
    [writeLocal, syncReplaceTherapyEntries],
  )

  return { entries, addEntry, updateEntry, removeEntry, replaceEntries }
}

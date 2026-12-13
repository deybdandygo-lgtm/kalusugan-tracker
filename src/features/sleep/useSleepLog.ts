import { useCallback, useEffect, useRef, useState } from 'react'
import { useCloudSync } from '../../core/auth'
import { getStoredSleepLogs, setStoredSleepLogs } from '../../core/storage'
import type { SleepEntry, SleepQuality } from '../../core/types'

function makeId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
}

function parseTimeToMinutes(time: string): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim())
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null
  return hours * 60 + minutes
}

/**
 * Calculates sleep duration in hours between 24-hour `HH:MM` bedtime and wakeTime,
 * handling midnight rollover accurately (e.g. '23:15' -> '06:45' = 7.5 hours).
 */
export function calculateSleepDurationHours(bedtime: string, wakeTime: string): number {
  const bed = parseTimeToMinutes(bedtime)
  const wake = parseTimeToMinutes(wakeTime)
  if (bed === null || wake === null) return 0
  let diffMinutes = wake - bed
  if (diffMinutes < 0) diffMinutes += 24 * 60
  return Math.round((diffMinutes / 60) * 100) / 100
}

/** Formats decimal hours cleanly as e.g. `7h 30m` or `8h`. */
export function formatSleepDuration(hours: number): string {
  const totalMinutes = Math.max(0, Math.round(hours * 60))
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  if (h === 0) return `${m}m`
  if (m === 0) return `${h}h`
  return `${h}h ${m}m`
}

export type NewSleepEntry = Omit<SleepEntry, 'id' | 'createdAt' | 'durationHours'> & {
  durationHours?: number
  createdAt?: string
}

export type SleepEntryUpdate = Partial<Omit<SleepEntry, 'id' | 'createdAt'>>

export function useSleepLog() {
  const {
    hydrationVersion,
    syncUpsertSleepEntries,
    syncDeleteSleepEntry,
    syncReplaceSleepEntries,
  } = useCloudSync()

  const [entries, setEntries] = useState<SleepEntry[]>(() => getStoredSleepLogs())
  const entriesRef = useRef<SleepEntry[]>(entries)
  entriesRef.current = entries
  const lastHydrationRef = useRef(hydrationVersion)

  useEffect(() => {
    if (hydrationVersion !== lastHydrationRef.current) {
      lastHydrationRef.current = hydrationVersion
      const hydrated = getStoredSleepLogs()
      entriesRef.current = hydrated
      setEntries(hydrated)
    }
  }, [hydrationVersion])

  const writeLocal = useCallback((next: SleepEntry[]) => {
    entriesRef.current = next
    setStoredSleepLogs(next)
    setEntries(next)
  }, [])

  const addEntry = useCallback(
    (entry: NewSleepEntry) => {
      const trimmedNotes = entry.notes?.trim()
      const durationHours =
        entry.durationHours !== undefined
          ? Math.round(Math.max(0, entry.durationHours) * 100) / 100
          : calculateSleepDurationHours(entry.bedtime, entry.wakeTime)
      const clampedQuality = Math.min(5, Math.max(1, Math.round(entry.quality))) as SleepQuality

      const created: SleepEntry = {
        ...entry,
        durationHours,
        quality: clampedQuality,
        tags: Array.from(new Set(entry.tags.map((t) => t.trim()).filter(Boolean))),
        notes: trimmedNotes ? trimmedNotes : undefined,
        id: makeId(),
        createdAt: entry.createdAt ?? new Date().toISOString(),
      }
      const next = [created, ...entriesRef.current]
      writeLocal(next)
      syncUpsertSleepEntries([created])
      return created
    },
    [writeLocal, syncUpsertSleepEntries],
  )

  const updateEntry = useCallback(
    (id: string, patch: SleepEntryUpdate) => {
      let updated: SleepEntry | null = null
      const next = entriesRef.current.map((e) => {
        if (e.id !== id) return e
        const nextBedtime = patch.bedtime ?? e.bedtime
        const nextWakeTime = patch.wakeTime ?? e.wakeTime
        const nextDuration =
          patch.durationHours !== undefined
            ? Math.round(Math.max(0, patch.durationHours) * 100) / 100
            : patch.bedtime !== undefined || patch.wakeTime !== undefined
              ? calculateSleepDurationHours(nextBedtime, nextWakeTime)
              : e.durationHours
        const mergedNotes = patch.notes !== undefined ? patch.notes.trim() : e.notes
        const nextQuality =
          patch.quality !== undefined
            ? (Math.min(5, Math.max(1, Math.round(patch.quality))) as SleepQuality)
            : e.quality

        updated = {
          ...e,
          ...patch,
          bedtime: nextBedtime,
          wakeTime: nextWakeTime,
          durationHours: nextDuration,
          quality: nextQuality,
          tags:
            patch.tags !== undefined
              ? Array.from(new Set(patch.tags.map((t) => t.trim()).filter(Boolean)))
              : e.tags,
          notes: mergedNotes ? mergedNotes : undefined,
        }
        return updated
      })
      if (!updated) return
      writeLocal(next)
      syncUpsertSleepEntries([updated])
    },
    [writeLocal, syncUpsertSleepEntries],
  )

  const removeEntry = useCallback(
    (id: string) => {
      const next = entriesRef.current.filter((e) => e.id !== id)
      writeLocal(next)
      syncDeleteSleepEntry(id)
    },
    [writeLocal, syncDeleteSleepEntry],
  )

  const replaceEntries = useCallback(
    (nextEntries: SleepEntry[]) => {
      const prev = entriesRef.current
      writeLocal(nextEntries)
      syncReplaceSleepEntries(prev, nextEntries)
    },
    [writeLocal, syncReplaceSleepEntries],
  )

  return { entries, addEntry, updateEntry, removeEntry, replaceEntries }
}

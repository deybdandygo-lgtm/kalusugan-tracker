import {
  createContext,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  getStoredExerciseLogs,
  getStoredFoodEntries,
  getStoredSleepLogs,
  getStoredTherapyLogs,
  setStoredExerciseLogs,
  setStoredSleepLogs,
  setStoredTherapyLogs,
  storage,
} from '../storage'
import type { ExerciseEntry, FoodEntry, SleepEntry, TherapyEntry, UserProfile } from '../types'
import { useAuth } from './AuthContext'
import {
  deleteCloudExerciseEntries,
  deleteCloudExerciseEntry,
  deleteCloudFoodEntries,
  deleteCloudFoodEntry,
  deleteCloudSleepEntries,
  deleteCloudSleepEntry,
  deleteCloudTherapyEntries,
  deleteCloudTherapyEntry,
  fetchCloudExerciseEntries,
  fetchCloudFoodEntries,
  fetchCloudProfile,
  fetchCloudSleepEntries,
  fetchCloudTherapyEntries,
  isNetworkSyncError,
  upsertCloudExerciseEntries,
  upsertCloudFoodEntries,
  upsertCloudProfile,
  upsertCloudSleepEntries,
  upsertCloudTherapyEntries,
} from './cloudSync'

export type SyncStatus = 'idle' | 'syncing' | 'synced' | 'offline' | 'error'

export interface CloudSyncContextValue {
  status: SyncStatus
  lastSyncedAt: string | null
  errorMessage: string | null
  /** Increments whenever cloud data hydrates localStorage so hooks refresh React state. */
  hydrationVersion: number
  syncProfile: (profile: UserProfile) => void
  syncUpsertEntries: (entries: FoodEntry[]) => void
  syncDeleteEntry: (entryId: string) => void
  syncReplaceEntries: (prevEntries: FoodEntry[], nextEntries: FoodEntry[]) => void
  syncUpsertExerciseEntries: (entries: ExerciseEntry[]) => void
  syncDeleteExerciseEntry: (entryId: string) => void
  syncReplaceExerciseEntries: (prevEntries: ExerciseEntry[], nextEntries: ExerciseEntry[]) => void
  syncUpsertSleepEntries: (entries: SleepEntry[]) => void
  syncDeleteSleepEntry: (entryId: string) => void
  syncReplaceSleepEntries: (prevEntries: SleepEntry[], nextEntries: SleepEntry[]) => void
  syncUpsertTherapyEntries: (entries: TherapyEntry[]) => void
  syncDeleteTherapyEntry: (entryId: string) => void
  syncReplaceTherapyEntries: (prevEntries: TherapyEntry[], nextEntries: TherapyEntry[]) => void
  retrySync: () => Promise<void>
}

const CloudSyncContext = createContext<CloudSyncContextValue | undefined>(undefined)

function isBrowserOnline(): boolean {
  return typeof navigator === 'undefined' ? true : navigator.onLine
}

export function CloudSyncProvider({ children }: { children: ReactNode }) {
  const { user, isConfigured } = useAuth()
  const [status, setStatus] = useState<SyncStatus>('idle')
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [hydrationVersion, setHydrationVersion] = useState(0)

  const activeUserIdRef = useRef<string | null>(null)
  const inFlightRef = useRef(0)
  const needsInitialSyncRef = useRef(false)
  const pendingProfileRef = useRef(false)
  const pendingUpsertIdsRef = useRef<Set<string>>(new Set())
  const pendingDeleteIdsRef = useRef<Set<string>>(new Set())
  const pendingExerciseUpsertIdsRef = useRef<Set<string>>(new Set())
  const pendingExerciseDeleteIdsRef = useRef<Set<string>>(new Set())
  const pendingSleepUpsertIdsRef = useRef<Set<string>>(new Set())
  const pendingSleepDeleteIdsRef = useRef<Set<string>>(new Set())
  const pendingTherapyUpsertIdsRef = useRef<Set<string>>(new Set())
  const pendingTherapyDeleteIdsRef = useRef<Set<string>>(new Set())

  const hasPendingChanges = () =>
    pendingProfileRef.current ||
    pendingUpsertIdsRef.current.size > 0 ||
    pendingDeleteIdsRef.current.size > 0 ||
    pendingExerciseUpsertIdsRef.current.size > 0 ||
    pendingExerciseDeleteIdsRef.current.size > 0 ||
    pendingSleepUpsertIdsRef.current.size > 0 ||
    pendingSleepDeleteIdsRef.current.size > 0 ||
    pendingTherapyUpsertIdsRef.current.size > 0 ||
    pendingTherapyDeleteIdsRef.current.size > 0

  const beginRequest = useCallback(() => {
    inFlightRef.current += 1
    setStatus('syncing')
    setErrorMessage(null)
  }, [])

  const finishSuccess = useCallback((userId: string) => {
    inFlightRef.current = Math.max(0, inFlightRef.current - 1)
    if (activeUserIdRef.current !== userId) return
    setLastSyncedAt(new Date().toISOString())
    if (inFlightRef.current === 0) {
      setStatus(hasPendingChanges() || !isBrowserOnline() ? 'offline' : 'synced')
    }
  }, [])

  const finishFailure = useCallback((userId: string, err: unknown) => {
    inFlightRef.current = Math.max(0, inFlightRef.current - 1)
    if (activeUserIdRef.current !== userId) return
    if (isNetworkSyncError(err)) {
      setStatus('offline')
      setErrorMessage(null)
    } else {
      setStatus('error')
      setErrorMessage(err instanceof Error ? err.message : 'Unable to sync with cloud.')
    }
  }, [])

  const runInitialSync = useCallback(
    async (userId: string) => {
      if (!isConfigured) return
      if (!isBrowserOnline()) {
        needsInitialSyncRef.current = true
        setStatus('offline')
        return
      }

      beginRequest()
      try {
        const localProfile = storage.get('profile')
        const localEntries = getStoredFoodEntries()
        const localExerciseLogs = getStoredExerciseLogs()
        const localSleepLogs = getStoredSleepLogs()
        const localTherapyLogs = getStoredTherapyLogs()

        const [cloudProfile, cloudEntries, cloudExerciseEntries, cloudSleepEntries, cloudTherapyEntries] =
          await Promise.all([
            fetchCloudProfile(userId),
            fetchCloudFoodEntries(userId),
            fetchCloudExerciseEntries(userId),
            fetchCloudSleepEntries(userId),
            fetchCloudTherapyEntries(userId),
          ])
        if (activeUserIdRef.current !== userId) return

        const hasCloudData =
          cloudProfile !== null ||
          cloudEntries.length > 0 ||
          cloudExerciseEntries.length > 0 ||
          cloudSleepEntries.length > 0 ||
          cloudTherapyEntries.length > 0

        if (hasCloudData) {
          // Returning cloud account: hydrate localStorage and trigger React state refresh.
          if (cloudProfile !== null) {
            storage.set('profile', cloudProfile)
          } else if (localProfile !== null) {
            await upsertCloudProfile(userId, localProfile)
          }

          storage.set('foodEntries', cloudEntries)
          setStoredExerciseLogs(cloudExerciseEntries)
          setStoredSleepLogs(cloudSleepEntries)
          setStoredTherapyLogs(cloudTherapyEntries)
          storage.remove('aiInsightsCache')
          if (activeUserIdRef.current !== userId) return
          setHydrationVersion((v) => v + 1)
        } else if (
          localProfile !== null ||
          localEntries.length > 0 ||
          localExerciseLogs.length > 0 ||
          localSleepLogs.length > 0 ||
          localTherapyLogs.length > 0
        ) {
          // Brand-new cloud account with existing guest data: migrate local data to Supabase.
          const uploads: Promise<void>[] = []
          if (localProfile) uploads.push(upsertCloudProfile(userId, localProfile))
          if (localEntries.length > 0) uploads.push(upsertCloudFoodEntries(userId, localEntries))
          if (localExerciseLogs.length > 0) uploads.push(upsertCloudExerciseEntries(userId, localExerciseLogs))
          if (localSleepLogs.length > 0) uploads.push(upsertCloudSleepEntries(userId, localSleepLogs))
          if (localTherapyLogs.length > 0) uploads.push(upsertCloudTherapyEntries(userId, localTherapyLogs))
          await Promise.all(uploads)
          if (activeUserIdRef.current !== userId) return
        }

        needsInitialSyncRef.current = false
        finishSuccess(userId)
      } catch (err) {
        if (isNetworkSyncError(err)) {
          needsInitialSyncRef.current = true
        }
        finishFailure(userId, err)
      }
    },
    [isConfigured, beginRequest, finishSuccess, finishFailure],
  )

  const flushPendingChanges = useCallback(
    async (userId: string) => {
      if (!isConfigured || !isBrowserOnline()) {
        setStatus('offline')
        return
      }

      if (needsInitialSyncRef.current) {
        await runInitialSync(userId)
        if (needsInitialSyncRef.current || activeUserIdRef.current !== userId) return
      }

      if (!hasPendingChanges()) {
        setStatus('synced')
        return
      }

      const shouldSyncProfile = pendingProfileRef.current
      const upsertIds = new Set(pendingUpsertIdsRef.current)
      const deleteIds = Array.from(pendingDeleteIdsRef.current)
      const exerciseUpsertIds = new Set(pendingExerciseUpsertIdsRef.current)
      const exerciseDeleteIds = Array.from(pendingExerciseDeleteIdsRef.current)
      const sleepUpsertIds = new Set(pendingSleepUpsertIdsRef.current)
      const sleepDeleteIds = Array.from(pendingSleepDeleteIdsRef.current)
      const therapyUpsertIds = new Set(pendingTherapyUpsertIdsRef.current)
      const therapyDeleteIds = Array.from(pendingTherapyDeleteIdsRef.current)

      beginRequest()
      try {
        const tasks: Promise<void>[] = []
        if (shouldSyncProfile) {
          const currentProfile = storage.get('profile')
          if (currentProfile) tasks.push(upsertCloudProfile(userId, currentProfile))
        }
        if (upsertIds.size > 0) {
          const entriesToPush = getStoredFoodEntries().filter((e) => upsertIds.has(e.id))
          if (entriesToPush.length > 0) tasks.push(upsertCloudFoodEntries(userId, entriesToPush))
        }
        if (deleteIds.length > 0) {
          tasks.push(deleteCloudFoodEntries(userId, deleteIds))
        }
        if (exerciseUpsertIds.size > 0) {
          const exercisesToPush = getStoredExerciseLogs().filter((e) => exerciseUpsertIds.has(e.id))
          if (exercisesToPush.length > 0) tasks.push(upsertCloudExerciseEntries(userId, exercisesToPush))
        }
        if (exerciseDeleteIds.length > 0) {
          tasks.push(deleteCloudExerciseEntries(userId, exerciseDeleteIds))
        }
        if (sleepUpsertIds.size > 0) {
          const sleepToPush = getStoredSleepLogs().filter((e) => sleepUpsertIds.has(e.id))
          if (sleepToPush.length > 0) tasks.push(upsertCloudSleepEntries(userId, sleepToPush))
        }
        if (sleepDeleteIds.length > 0) {
          tasks.push(deleteCloudSleepEntries(userId, sleepDeleteIds))
        }
        if (therapyUpsertIds.size > 0) {
          const therapyToPush = getStoredTherapyLogs().filter((e) => therapyUpsertIds.has(e.id))
          if (therapyToPush.length > 0) tasks.push(upsertCloudTherapyEntries(userId, therapyToPush))
        }
        if (therapyDeleteIds.length > 0) {
          tasks.push(deleteCloudTherapyEntries(userId, therapyDeleteIds))
        }

        await Promise.all(tasks)
        if (activeUserIdRef.current !== userId) return

        if (shouldSyncProfile) pendingProfileRef.current = false
        upsertIds.forEach((id) => pendingUpsertIdsRef.current.delete(id))
        deleteIds.forEach((id) => pendingDeleteIdsRef.current.delete(id))
        exerciseUpsertIds.forEach((id) => pendingExerciseUpsertIdsRef.current.delete(id))
        exerciseDeleteIds.forEach((id) => pendingExerciseDeleteIdsRef.current.delete(id))
        sleepUpsertIds.forEach((id) => pendingSleepUpsertIdsRef.current.delete(id))
        sleepDeleteIds.forEach((id) => pendingSleepDeleteIdsRef.current.delete(id))
        therapyUpsertIds.forEach((id) => pendingTherapyUpsertIdsRef.current.delete(id))
        therapyDeleteIds.forEach((id) => pendingTherapyDeleteIdsRef.current.delete(id))
        finishSuccess(userId)
      } catch (err) {
        finishFailure(userId, err)
      }
    },
    [isConfigured, runInitialSync, beginRequest, finishSuccess, finishFailure],
  )

  // Run initial cloud sync / guest migration whenever the signed-in user changes.
  useEffect(() => {
    const userId = user?.id ?? null
    activeUserIdRef.current = userId
    inFlightRef.current = 0
    needsInitialSyncRef.current = false
    pendingProfileRef.current = false
    pendingUpsertIdsRef.current.clear()
    pendingDeleteIdsRef.current.clear()
    pendingExerciseUpsertIdsRef.current.clear()
    pendingExerciseDeleteIdsRef.current.clear()
    pendingSleepUpsertIdsRef.current.clear()
    pendingSleepDeleteIdsRef.current.clear()
    pendingTherapyUpsertIdsRef.current.clear()
    pendingTherapyDeleteIdsRef.current.clear()
    setErrorMessage(null)

    if (!userId || !isConfigured) {
      setStatus('idle')
      setLastSyncedAt(null)
      return
    }

    void runInitialSync(userId)
  }, [user?.id, isConfigured, runInitialSync])

  // Watch browser online/offline transitions to reflect status and auto-flush pending writes.
  useEffect(() => {
    if (!user?.id || !isConfigured) return
    const userId = user.id

    const handleOffline = () => {
      if (activeUserIdRef.current === userId) {
        setStatus('offline')
      }
    }

    const handleOnline = () => {
      if (activeUserIdRef.current === userId) {
        void flushPendingChanges(userId)
      }
    }

    window.addEventListener('offline', handleOffline)
    window.addEventListener('online', handleOnline)
    return () => {
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('online', handleOnline)
    }
  }, [user?.id, isConfigured, flushPendingChanges])

  const syncProfile = useCallback(
    (profile: UserProfile) => {
      const userId = activeUserIdRef.current
      if (!userId || !isConfigured) return

      if (!isBrowserOnline()) {
        pendingProfileRef.current = true
        setStatus('offline')
        return
      }

      beginRequest()
      void upsertCloudProfile(userId, profile)
        .then(() => {
          pendingProfileRef.current = false
          finishSuccess(userId)
        })
        .catch((err) => {
          pendingProfileRef.current = true
          finishFailure(userId, err)
        })
    },
    [isConfigured, beginRequest, finishSuccess, finishFailure],
  )

  const syncUpsertEntries = useCallback(
    (entries: FoodEntry[]) => {
      const userId = activeUserIdRef.current
      if (!userId || !isConfigured || entries.length === 0) return

      entries.forEach((e) => pendingDeleteIdsRef.current.delete(e.id))

      if (!isBrowserOnline()) {
        entries.forEach((e) => pendingUpsertIdsRef.current.add(e.id))
        setStatus('offline')
        return
      }

      beginRequest()
      void upsertCloudFoodEntries(userId, entries)
        .then(() => {
          entries.forEach((e) => pendingUpsertIdsRef.current.delete(e.id))
          finishSuccess(userId)
        })
        .catch((err) => {
          entries.forEach((e) => pendingUpsertIdsRef.current.add(e.id))
          finishFailure(userId, err)
        })
    },
    [isConfigured, beginRequest, finishSuccess, finishFailure],
  )

  const syncDeleteEntry = useCallback(
    (entryId: string) => {
      const userId = activeUserIdRef.current
      if (!userId || !isConfigured) return

      pendingUpsertIdsRef.current.delete(entryId)

      if (!isBrowserOnline()) {
        pendingDeleteIdsRef.current.add(entryId)
        setStatus('offline')
        return
      }

      beginRequest()
      void deleteCloudFoodEntry(userId, entryId)
        .then(() => {
          pendingDeleteIdsRef.current.delete(entryId)
          finishSuccess(userId)
        })
        .catch((err) => {
          pendingDeleteIdsRef.current.add(entryId)
          finishFailure(userId, err)
        })
    },
    [isConfigured, beginRequest, finishSuccess, finishFailure],
  )

  const syncReplaceEntries = useCallback(
    (prevEntries: FoodEntry[], nextEntries: FoodEntry[]) => {
      const userId = activeUserIdRef.current
      if (!userId || !isConfigured) return

      const nextIds = new Set(nextEntries.map((e) => e.id))
      const removedIds = prevEntries.filter((e) => !nextIds.has(e.id)).map((e) => e.id)

      removedIds.forEach((id) => pendingUpsertIdsRef.current.delete(id))
      nextEntries.forEach((e) => pendingDeleteIdsRef.current.delete(e.id))

      if (!isBrowserOnline()) {
        removedIds.forEach((id) => pendingDeleteIdsRef.current.add(id))
        nextEntries.forEach((e) => pendingUpsertIdsRef.current.add(e.id))
        setStatus('offline')
        return
      }

      beginRequest()
      void Promise.all([
        removedIds.length > 0 ? deleteCloudFoodEntries(userId, removedIds) : Promise.resolve(),
        nextEntries.length > 0 ? upsertCloudFoodEntries(userId, nextEntries) : Promise.resolve(),
      ])
        .then(() => {
          removedIds.forEach((id) => pendingDeleteIdsRef.current.delete(id))
          nextEntries.forEach((e) => pendingUpsertIdsRef.current.delete(e.id))
          finishSuccess(userId)
        })
        .catch((err) => {
          removedIds.forEach((id) => pendingDeleteIdsRef.current.add(id))
          nextEntries.forEach((e) => pendingUpsertIdsRef.current.add(e.id))
          finishFailure(userId, err)
        })
    },
    [isConfigured, beginRequest, finishSuccess, finishFailure],
  )

  const syncUpsertExerciseEntries = useCallback(
    (entries: ExerciseEntry[]) => {
      const userId = activeUserIdRef.current
      if (!userId || !isConfigured || entries.length === 0) return

      entries.forEach((e) => pendingExerciseDeleteIdsRef.current.delete(e.id))

      if (!isBrowserOnline()) {
        entries.forEach((e) => pendingExerciseUpsertIdsRef.current.add(e.id))
        setStatus('offline')
        return
      }

      beginRequest()
      void upsertCloudExerciseEntries(userId, entries)
        .then(() => {
          entries.forEach((e) => pendingExerciseUpsertIdsRef.current.delete(e.id))
          finishSuccess(userId)
        })
        .catch((err) => {
          entries.forEach((e) => pendingExerciseUpsertIdsRef.current.add(e.id))
          finishFailure(userId, err)
        })
    },
    [isConfigured, beginRequest, finishSuccess, finishFailure],
  )

  const syncDeleteExerciseEntry = useCallback(
    (entryId: string) => {
      const userId = activeUserIdRef.current
      if (!userId || !isConfigured) return

      pendingExerciseUpsertIdsRef.current.delete(entryId)

      if (!isBrowserOnline()) {
        pendingExerciseDeleteIdsRef.current.add(entryId)
        setStatus('offline')
        return
      }

      beginRequest()
      void deleteCloudExerciseEntry(userId, entryId)
        .then(() => {
          pendingExerciseDeleteIdsRef.current.delete(entryId)
          finishSuccess(userId)
        })
        .catch((err) => {
          pendingExerciseDeleteIdsRef.current.add(entryId)
          finishFailure(userId, err)
        })
    },
    [isConfigured, beginRequest, finishSuccess, finishFailure],
  )

  const syncReplaceExerciseEntries = useCallback(
    (prevEntries: ExerciseEntry[], nextEntries: ExerciseEntry[]) => {
      const userId = activeUserIdRef.current
      if (!userId || !isConfigured) return

      const nextIds = new Set(nextEntries.map((e) => e.id))
      const removedIds = prevEntries.filter((e) => !nextIds.has(e.id)).map((e) => e.id)

      removedIds.forEach((id) => pendingExerciseUpsertIdsRef.current.delete(id))
      nextEntries.forEach((e) => pendingExerciseDeleteIdsRef.current.delete(e.id))

      if (!isBrowserOnline()) {
        removedIds.forEach((id) => pendingExerciseDeleteIdsRef.current.add(id))
        nextEntries.forEach((e) => pendingExerciseUpsertIdsRef.current.add(e.id))
        setStatus('offline')
        return
      }

      beginRequest()
      void Promise.all([
        removedIds.length > 0 ? deleteCloudExerciseEntries(userId, removedIds) : Promise.resolve(),
        nextEntries.length > 0 ? upsertCloudExerciseEntries(userId, nextEntries) : Promise.resolve(),
      ])
        .then(() => {
          removedIds.forEach((id) => pendingExerciseDeleteIdsRef.current.delete(id))
          nextEntries.forEach((e) => pendingExerciseUpsertIdsRef.current.delete(e.id))
          finishSuccess(userId)
        })
        .catch((err) => {
          removedIds.forEach((id) => pendingExerciseDeleteIdsRef.current.add(id))
          nextEntries.forEach((e) => pendingExerciseUpsertIdsRef.current.add(e.id))
          finishFailure(userId, err)
        })
    },
    [isConfigured, beginRequest, finishSuccess, finishFailure],
  )

  const syncUpsertSleepEntries = useCallback(
    (entries: SleepEntry[]) => {
      const userId = activeUserIdRef.current
      if (!userId || !isConfigured || entries.length === 0) return

      entries.forEach((e) => pendingSleepDeleteIdsRef.current.delete(e.id))

      if (!isBrowserOnline()) {
        entries.forEach((e) => pendingSleepUpsertIdsRef.current.add(e.id))
        setStatus('offline')
        return
      }

      beginRequest()
      void upsertCloudSleepEntries(userId, entries)
        .then(() => {
          entries.forEach((e) => pendingSleepUpsertIdsRef.current.delete(e.id))
          finishSuccess(userId)
        })
        .catch((err) => {
          entries.forEach((e) => pendingSleepUpsertIdsRef.current.add(e.id))
          finishFailure(userId, err)
        })
    },
    [isConfigured, beginRequest, finishSuccess, finishFailure],
  )

  const syncDeleteSleepEntry = useCallback(
    (entryId: string) => {
      const userId = activeUserIdRef.current
      if (!userId || !isConfigured) return

      pendingSleepUpsertIdsRef.current.delete(entryId)

      if (!isBrowserOnline()) {
        pendingSleepDeleteIdsRef.current.add(entryId)
        setStatus('offline')
        return
      }

      beginRequest()
      void deleteCloudSleepEntry(userId, entryId)
        .then(() => {
          pendingSleepDeleteIdsRef.current.delete(entryId)
          finishSuccess(userId)
        })
        .catch((err) => {
          pendingSleepDeleteIdsRef.current.add(entryId)
          finishFailure(userId, err)
        })
    },
    [isConfigured, beginRequest, finishSuccess, finishFailure],
  )

  const syncReplaceSleepEntries = useCallback(
    (prevEntries: SleepEntry[], nextEntries: SleepEntry[]) => {
      const userId = activeUserIdRef.current
      if (!userId || !isConfigured) return

      const nextIds = new Set(nextEntries.map((e) => e.id))
      const removedIds = prevEntries.filter((e) => !nextIds.has(e.id)).map((e) => e.id)

      removedIds.forEach((id) => pendingSleepUpsertIdsRef.current.delete(id))
      nextEntries.forEach((e) => pendingSleepDeleteIdsRef.current.delete(e.id))

      if (!isBrowserOnline()) {
        removedIds.forEach((id) => pendingSleepDeleteIdsRef.current.add(id))
        nextEntries.forEach((e) => pendingSleepUpsertIdsRef.current.add(e.id))
        setStatus('offline')
        return
      }

      beginRequest()
      void Promise.all([
        removedIds.length > 0 ? deleteCloudSleepEntries(userId, removedIds) : Promise.resolve(),
        nextEntries.length > 0 ? upsertCloudSleepEntries(userId, nextEntries) : Promise.resolve(),
      ])
        .then(() => {
          removedIds.forEach((id) => pendingSleepDeleteIdsRef.current.delete(id))
          nextEntries.forEach((e) => pendingSleepUpsertIdsRef.current.delete(e.id))
          finishSuccess(userId)
        })
        .catch((err) => {
          removedIds.forEach((id) => pendingSleepDeleteIdsRef.current.add(id))
          nextEntries.forEach((e) => pendingSleepUpsertIdsRef.current.add(e.id))
          finishFailure(userId, err)
        })
    },
    [isConfigured, beginRequest, finishSuccess, finishFailure],
  )

  const syncUpsertTherapyEntries = useCallback(
    (entries: TherapyEntry[]) => {
      const userId = activeUserIdRef.current
      if (!userId || !isConfigured || entries.length === 0) return

      entries.forEach((e) => pendingTherapyDeleteIdsRef.current.delete(e.id))

      if (!isBrowserOnline()) {
        entries.forEach((e) => pendingTherapyUpsertIdsRef.current.add(e.id))
        setStatus('offline')
        return
      }

      beginRequest()
      void upsertCloudTherapyEntries(userId, entries)
        .then(() => {
          entries.forEach((e) => pendingTherapyUpsertIdsRef.current.delete(e.id))
          finishSuccess(userId)
        })
        .catch((err) => {
          entries.forEach((e) => pendingTherapyUpsertIdsRef.current.add(e.id))
          finishFailure(userId, err)
        })
    },
    [isConfigured, beginRequest, finishSuccess, finishFailure],
  )

  const syncDeleteTherapyEntry = useCallback(
    (entryId: string) => {
      const userId = activeUserIdRef.current
      if (!userId || !isConfigured) return

      pendingTherapyUpsertIdsRef.current.delete(entryId)

      if (!isBrowserOnline()) {
        pendingTherapyDeleteIdsRef.current.add(entryId)
        setStatus('offline')
        return
      }

      beginRequest()
      void deleteCloudTherapyEntry(userId, entryId)
        .then(() => {
          pendingTherapyDeleteIdsRef.current.delete(entryId)
          finishSuccess(userId)
        })
        .catch((err) => {
          pendingTherapyDeleteIdsRef.current.add(entryId)
          finishFailure(userId, err)
        })
    },
    [isConfigured, beginRequest, finishSuccess, finishFailure],
  )

  const syncReplaceTherapyEntries = useCallback(
    (prevEntries: TherapyEntry[], nextEntries: TherapyEntry[]) => {
      const userId = activeUserIdRef.current
      if (!userId || !isConfigured) return

      const nextIds = new Set(nextEntries.map((e) => e.id))
      const removedIds = prevEntries.filter((e) => !nextIds.has(e.id)).map((e) => e.id)

      removedIds.forEach((id) => pendingTherapyUpsertIdsRef.current.delete(id))
      nextEntries.forEach((e) => pendingTherapyDeleteIdsRef.current.delete(e.id))

      if (!isBrowserOnline()) {
        removedIds.forEach((id) => pendingTherapyDeleteIdsRef.current.add(id))
        nextEntries.forEach((e) => pendingTherapyUpsertIdsRef.current.add(e.id))
        setStatus('offline')
        return
      }

      beginRequest()
      void Promise.all([
        removedIds.length > 0 ? deleteCloudTherapyEntries(userId, removedIds) : Promise.resolve(),
        nextEntries.length > 0 ? upsertCloudTherapyEntries(userId, nextEntries) : Promise.resolve(),
      ])
        .then(() => {
          removedIds.forEach((id) => pendingTherapyDeleteIdsRef.current.delete(id))
          nextEntries.forEach((e) => pendingTherapyUpsertIdsRef.current.delete(e.id))
          finishSuccess(userId)
        })
        .catch((err) => {
          removedIds.forEach((id) => pendingTherapyDeleteIdsRef.current.add(id))
          nextEntries.forEach((e) => pendingTherapyUpsertIdsRef.current.add(e.id))
          finishFailure(userId, err)
        })
    },
    [isConfigured, beginRequest, finishSuccess, finishFailure],
  )

  const retrySync = useCallback(async () => {
    const userId = activeUserIdRef.current
    if (!userId || !isConfigured) return
    await flushPendingChanges(userId)
  }, [isConfigured, flushPendingChanges])

  const value = useMemo<CloudSyncContextValue>(
    () => ({
      status,
      lastSyncedAt,
      errorMessage,
      hydrationVersion,
      syncProfile,
      syncUpsertEntries,
      syncDeleteEntry,
      syncReplaceEntries,
      syncUpsertExerciseEntries,
      syncDeleteExerciseEntry,
      syncReplaceExerciseEntries,
      syncUpsertSleepEntries,
      syncDeleteSleepEntry,
      syncReplaceSleepEntries,
      syncUpsertTherapyEntries,
      syncDeleteTherapyEntry,
      syncReplaceTherapyEntries,
      retrySync,
    }),
    [
      status,
      lastSyncedAt,
      errorMessage,
      hydrationVersion,
      syncProfile,
      syncUpsertEntries,
      syncDeleteEntry,
      syncReplaceEntries,
      syncUpsertExerciseEntries,
      syncDeleteExerciseEntry,
      syncReplaceExerciseEntries,
      syncUpsertSleepEntries,
      syncDeleteSleepEntry,
      syncReplaceSleepEntries,
      syncUpsertTherapyEntries,
      syncDeleteTherapyEntry,
      syncReplaceTherapyEntries,
      retrySync,
    ],
  )

  return createElement(CloudSyncContext.Provider, { value }, children)
}

export function useCloudSync(): CloudSyncContextValue {
  const ctx = useContext(CloudSyncContext)
  if (!ctx) {
    throw new Error('useCloudSync must be used inside a <CloudSyncProvider>')
  }
  return ctx
}

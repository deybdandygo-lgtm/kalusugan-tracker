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
import { getStoredFoodEntries, storage } from '../storage'
import type { FoodEntry, UserProfile } from '../types'
import { useAuth } from './AuthContext'
import {
  deleteCloudFoodEntries,
  deleteCloudFoodEntry,
  fetchCloudFoodEntries,
  fetchCloudProfile,
  isNetworkSyncError,
  upsertCloudFoodEntries,
  upsertCloudProfile,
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

  const hasPendingChanges = () =>
    pendingProfileRef.current || pendingUpsertIdsRef.current.size > 0 || pendingDeleteIdsRef.current.size > 0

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

        const [cloudProfile, cloudEntries] = await Promise.all([
          fetchCloudProfile(userId),
          fetchCloudFoodEntries(userId),
        ])
        if (activeUserIdRef.current !== userId) return

        const hasCloudData = cloudProfile !== null || cloudEntries.length > 0

        if (hasCloudData) {
          // Returning cloud account: hydrate localStorage and trigger React state refresh.
          if (cloudProfile !== null) {
            storage.set('profile', cloudProfile)
          } else if (localProfile !== null) {
            await upsertCloudProfile(userId, localProfile)
          }

          storage.set('foodEntries', cloudEntries)
          storage.remove('aiInsightsCache')
          if (activeUserIdRef.current !== userId) return
          setHydrationVersion((v) => v + 1)
        } else if (localProfile !== null || localEntries.length > 0) {
          // Brand-new cloud account with existing guest data: migrate local data to Supabase.
          const uploads: Promise<void>[] = []
          if (localProfile) uploads.push(upsertCloudProfile(userId, localProfile))
          if (localEntries.length > 0) uploads.push(upsertCloudFoodEntries(userId, localEntries))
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

        await Promise.all(tasks)
        if (activeUserIdRef.current !== userId) return

        if (shouldSyncProfile) pendingProfileRef.current = false
        upsertIds.forEach((id) => pendingUpsertIdsRef.current.delete(id))
        deleteIds.forEach((id) => pendingDeleteIdsRef.current.delete(id))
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

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useCloudSync } from '../auth'
import { storage } from '../storage'
import type { UserProfile } from '../types'
import { calcTargets } from './calculations'

export function useProfile() {
  const { hydrationVersion, syncProfile } = useCloudSync()
  const [profile, setProfile] = useState<UserProfile | null>(() => storage.get('profile'))
  const lastHydrationRef = useRef(hydrationVersion)

  useEffect(() => {
    if (hydrationVersion !== lastHydrationRef.current) {
      lastHydrationRef.current = hydrationVersion
      setProfile(storage.get('profile'))
    }
  }, [hydrationVersion])

  const save = useCallback(
    (p: UserProfile) => {
      // Offline-first: write immediately to localStorage, then sync to Supabase in background.
      storage.set('profile', p)
      setProfile(p)
      syncProfile(p)
    },
    [syncProfile],
  )

  const targets = useMemo(() => (profile ? calcTargets(profile) : null), [profile])
  return { profile, targets, save }
}

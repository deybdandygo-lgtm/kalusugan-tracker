import { useCallback, useMemo, useState } from 'react'
import { storage } from '../storage'
import type { UserProfile } from '../types'
import { calcTargets } from './calculations'

export function useProfile() {
  const [profile, setProfile] = useState<UserProfile | null>(() => storage.get('profile'))
  const save = useCallback((p: UserProfile) => {
    storage.set('profile', p)
    setProfile(p)
  }, [])
  const targets = useMemo(() => (profile ? calcTargets(profile) : null), [profile])
  return { profile, targets, save }
}

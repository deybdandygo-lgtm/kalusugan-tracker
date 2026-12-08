import { useCallback, useState } from 'react'
import { clearGeminiApiKey, getGeminiApiKey, getGeminiModel, setGeminiApiKey, setGeminiModel } from '../storage'
import type { GeminiModel } from '../types'

export interface GeminiSettings {
  apiKey: string
  model: GeminiModel
  saveApiKey: (key: string) => void
  clearApiKey: () => void
  saveModel: (model: GeminiModel) => void
}

/** Shared BYOK settings state, persisted only to local browser storage. */
export function useGeminiSettings(): GeminiSettings {
  const [apiKey, setApiKeyState] = useState<string>(() => getGeminiApiKey())
  const [model, setModelState] = useState<GeminiModel>(() => getGeminiModel())

  const saveApiKey = useCallback((key: string) => {
    setGeminiApiKey(key)
    setApiKeyState(key.trim())
  }, [])

  const clearApiKey = useCallback(() => {
    clearGeminiApiKey()
    setApiKeyState('')
  }, [])

  const saveModel = useCallback((m: GeminiModel) => {
    setGeminiModel(m)
    setModelState(m)
  }, [])

  return { apiKey, model, saveApiKey, clearApiKey, saveModel }
}

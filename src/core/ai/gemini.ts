import { FALLBACK_GEMINI_MODEL, type GeminiModel } from '../types'

/**
 * Thin, lazily-loaded wrapper around the official @google/genai SDK.
 * The SDK is only downloaded when an AI feature is actually used, and the
 * BYOK API key is passed in per call — it is never bundled or hard-coded.
 */

export type GeminiFailureKind = 'no-key' | 'offline' | 'rate-limit' | 'invalid-key' | 'model-unavailable' | 'network' | 'bad-response' | 'unknown'

export class GeminiRequestError extends Error {
  readonly kind: GeminiFailureKind
  readonly status?: number
  constructor(kind: GeminiFailureKind, message: string, status?: number) {
    super(message)
    this.name = 'GeminiRequestError'
    this.kind = kind
    this.status = status
  }
}

export function isAbortError(err: unknown): boolean {
  return err instanceof Error && (err.name === 'AbortError' || /aborted/i.test(err.message))
}

/** Map SDK / fetch errors to a small set of user-explainable failure kinds. */
export function classifyGeminiError(err: unknown): GeminiRequestError {
  if (err instanceof GeminiRequestError) return err
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return new GeminiRequestError('offline', 'You appear to be offline.')
  }
  const status = typeof (err as { status?: unknown })?.status === 'number' ? (err as { status: number }).status : undefined
  const message = err instanceof Error ? err.message : String(err)

  if (status === 429 || /resource.?exhausted|quota|rate.?limit/i.test(message)) {
    return new GeminiRequestError('rate-limit', 'Gemini rate limit or quota reached. Try again in a minute.', status)
  }
  if (status === 401 || status === 403 || /api.?key.*(invalid|not valid)|permission.?denied|unauthenticated/i.test(message)) {
    return new GeminiRequestError('invalid-key', 'Gemini rejected the API key. Check it in Profile & About.', status)
  }
  if (status === 404 || /not.?found|is not supported|unknown model/i.test(message)) {
    return new GeminiRequestError('model-unavailable', 'The selected Gemini model is not available for this key.', status)
  }
  if (err instanceof TypeError || /failed to fetch|network|load failed|timed? ?out/i.test(message)) {
    return new GeminiRequestError('network', 'Could not reach the Gemini API (network error).', status)
  }
  return new GeminiRequestError('unknown', message || 'Unexpected Gemini error.', status)
}

export interface GeminiJsonRequest {
  apiKey: string
  model: GeminiModel
  systemInstruction: string
  prompt: string
  /** Schema in @google/genai `Schema` format (built with the SDK's `Type` enum). */
  buildSchema: (Type: typeof import('@google/genai').Type) => unknown
  temperature?: number
  signal?: AbortSignal
}

export interface GeminiJsonResult<T> {
  data: T
  modelUsed: GeminiModel
}

async function callJsonOnce<T>(req: GeminiJsonRequest, model: GeminiModel): Promise<T> {
  const { GoogleGenAI, Type } = await import('@google/genai')
  const ai = new GoogleGenAI({ apiKey: req.apiKey })
  const response = await ai.models.generateContent({
    model,
    contents: req.prompt,
    config: {
      systemInstruction: req.systemInstruction,
      responseMimeType: 'application/json',
      responseSchema: req.buildSchema(Type) as import('@google/genai').Schema,
      temperature: req.temperature ?? 0.4,
      abortSignal: req.signal,
    },
  })
  const text = response.text
  if (!text) throw new GeminiRequestError('bad-response', 'Gemini returned an empty response.')
  try {
    return JSON.parse(text) as T
  } catch {
    throw new GeminiRequestError('bad-response', 'Gemini returned malformed JSON.')
  }
}

/**
 * Structured-JSON generateContent call. If the selected model is unavailable,
 * retries once with the fallback model (gemini-3.8-flash).
 */
export async function generateGeminiJson<T>(req: GeminiJsonRequest): Promise<GeminiJsonResult<T>> {
  if (!req.apiKey) throw new GeminiRequestError('no-key', 'No Gemini API key configured.')
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new GeminiRequestError('offline', 'You appear to be offline.')
  }
  try {
    return { data: await callJsonOnce<T>(req, req.model), modelUsed: req.model }
  } catch (err) {
    if (isAbortError(err)) throw err
    const classified = classifyGeminiError(err)
    if (classified.kind === 'model-unavailable' && req.model !== FALLBACK_GEMINI_MODEL) {
      try {
        return { data: await callJsonOnce<T>(req, FALLBACK_GEMINI_MODEL), modelUsed: FALLBACK_GEMINI_MODEL }
      } catch (retryErr) {
        if (isAbortError(retryErr)) throw retryErr
        throw classifyGeminiError(retryErr)
      }
    }
    throw classified
  }
}

export interface ConnectionTestResult {
  ok: boolean
  message: string
}

/** Minimal round-trip used by the "Test Connection" button. */
export async function testGeminiConnection(apiKey: string, model: GeminiModel, signal?: AbortSignal): Promise<ConnectionTestResult> {
  try {
    const { data, modelUsed } = await generateGeminiJson<{ status?: string }>({
      apiKey,
      model,
      systemInstruction: 'You are a connectivity check. Respond only with the requested JSON.',
      prompt: 'Return {"status":"ok"}.',
      buildSchema: (Type) => ({
        type: Type.OBJECT,
        properties: { status: { type: Type.STRING } },
        required: ['status'],
      }),
      temperature: 0,
      signal,
    })
    const fellBack = modelUsed !== model
    return {
      ok: true,
      message:
        `Connected to ${modelUsed}${data.status ? '' : ' (unexpected reply, but the key works)'}.` +
        (fellBack ? ` ${model} wasn't available, so the fallback model was used.` : ''),
    }
  } catch (err) {
    if (isAbortError(err)) return { ok: false, message: 'Connection test cancelled.' }
    return { ok: false, message: classifyGeminiError(err).message }
  }
}

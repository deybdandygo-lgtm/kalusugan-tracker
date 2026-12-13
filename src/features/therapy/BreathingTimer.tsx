import { useEffect, useMemo, useState } from 'react'
import { Check, Pause, Play, RotateCcw, Wind } from 'lucide-react'

export type BreathingPatternId = 'box' | '478'

interface BreathingPhase {
  label: 'Inhale' | 'Hold' | 'Exhale'
  seconds: number
  hint: string
  scaleFrom: number
  scaleTo: number
  ringColor: string
}

interface BreathingPattern {
  id: BreathingPatternId
  name: string
  subtitle: string
  phases: ReadonlyArray<BreathingPhase>
}

const PATTERNS: Record<BreathingPatternId, BreathingPattern> = {
  box: {
    id: 'box',
    name: 'Box Breathing (4-4-4-4)',
    subtitle: 'Steady focus & stress reset',
    phases: [
      { label: 'Inhale', seconds: 4, hint: 'Breathe in slowly through your nose', scaleFrom: 0.65, scaleTo: 1.0, ringColor: 'from-emerald-400 to-teal-500' },
      { label: 'Hold', seconds: 4, hint: 'Hold gently without tension', scaleFrom: 1.0, scaleTo: 1.0, ringColor: 'from-teal-400 to-cyan-500' },
      { label: 'Exhale', seconds: 4, hint: 'Release slowly through your mouth', scaleFrom: 1.0, scaleTo: 0.65, ringColor: 'from-sky-400 to-indigo-500' },
      { label: 'Hold', seconds: 4, hint: 'Rest calmly before the next breath', scaleFrom: 0.65, scaleTo: 0.65, ringColor: 'from-slate-400 to-teal-400' },
    ],
  },
  '478': {
    id: '478',
    name: '4-7-8 Relaxing Breath',
    subtitle: 'Calm nerves & wind down for sleep',
    phases: [
      { label: 'Inhale', seconds: 4, hint: 'Breathe in quietly through your nose', scaleFrom: 0.65, scaleTo: 1.0, ringColor: 'from-emerald-400 to-teal-500' },
      { label: 'Hold', seconds: 7, hint: 'Hold your breath softly', scaleFrom: 1.0, scaleTo: 1.0, ringColor: 'from-indigo-400 to-violet-500' },
      { label: 'Exhale', seconds: 8, hint: 'Exhale completely with a soft whoosh', scaleFrom: 1.0, scaleTo: 0.65, ringColor: 'from-sky-400 to-indigo-500' },
    ],
  },
}

function formatTimer(totalSeconds: number): string {
  const whole = Math.floor(totalSeconds)
  const mins = Math.floor(whole / 60)
  const secs = whole % 60
  return `${mins}:${String(secs).padStart(2, '0')}`
}

export default function BreathingTimer({
  onLogSession,
}: {
  onLogSession: (minutes: number, patternName: string) => void
}) {
  const [patternId, setPatternId] = useState<BreathingPatternId>('box')
  const [running, setRunning] = useState(false)
  const [elapsedMs, setElapsedMs] = useState(0)
  const [loggedMessage, setLoggedMessage] = useState<string | null>(null)

  const pattern = PATTERNS[patternId]
  const cycleSeconds = useMemo(
    () => pattern.phases.reduce((sum, p) => sum + p.seconds, 0),
    [pattern],
  )

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => {
      setElapsedMs((prev) => prev + 100)
    }, 100)
    return () => window.clearInterval(timer)
  }, [running])

  const elapsedSeconds = elapsedMs / 1000
  const completedCycles = Math.floor(elapsedSeconds / cycleSeconds)
  const positionInCycle = elapsedSeconds % cycleSeconds

  const activePhaseState = useMemo(() => {
    let acc = 0
    for (const phase of pattern.phases) {
      if (positionInCycle < acc + phase.seconds) {
        const intoPhase = positionInCycle - acc
        const progress = phase.seconds > 0 ? intoPhase / phase.seconds : 0
        const remaining = Math.max(1, Math.ceil(phase.seconds - intoPhase))
        const scale = phase.scaleFrom + (phase.scaleTo - phase.scaleFrom) * progress
        return { phase, remaining, scale }
      }
      acc += phase.seconds
    }
    const first = pattern.phases[0]
    return { phase: first, remaining: first.seconds, scale: 0.65 }
  }, [pattern, positionInCycle])

  const switchPattern = (next: BreathingPatternId) => {
    setRunning(false)
    setElapsedMs(0)
    setLoggedMessage(null)
    setPatternId(next)
  }

  const handleReset = () => {
    setRunning(false)
    setElapsedMs(0)
    setLoggedMessage(null)
  }

  const sessionMinutes = Math.max(0.5, Math.round((elapsedSeconds / 60) * 10) / 10)
  const canLogSession = elapsedSeconds >= 12

  const handleLog = () => {
    if (!canLogSession) return
    setRunning(false)
    onLogSession(sessionMinutes, pattern.name)
    setLoggedMessage(`Logged ${sessionMinutes} min of ${pattern.name}.`)
    setElapsedMs(0)
  }

  const visualScale = running || elapsedMs > 0 ? activePhaseState.scale : 0.72

  return (
    <section className="space-y-4 rounded-2xl bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Wind size={18} className="text-teal-600" /> Guided Breathing Timer
          </h2>
          <p className="text-xs text-slate-500">{pattern.subtitle}</p>
        </div>

        <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
          {(Object.keys(PATTERNS) as BreathingPatternId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => switchPattern(id)}
              className={`rounded-md px-3 py-1 transition ${
                patternId === id ? 'bg-white text-teal-700 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {id === 'box' ? 'Box 4-4-4-4' : '4-7-8 Calm'}
            </button>
          ))}
        </div>
      </div>

      {/* Visual breathing circle */}
      <div className="flex flex-col items-center gap-4 py-2">
        <div className="relative flex h-44 w-44 items-center justify-center">
          {/* Outer soft halo */}
          <div
            className="absolute inset-0 rounded-full bg-teal-100/60 transition-transform duration-150 ease-linear"
            style={{ transform: `scale(${Math.min(1.08, visualScale + 0.08)})` }}
          />
          {/* Main breathing orb */}
          <div
            className={`relative flex h-36 w-36 flex-col items-center justify-center rounded-full bg-gradient-to-br text-white shadow-md transition-transform duration-150 ease-linear ${activePhaseState.phase.ringColor}`}
            style={{ transform: `scale(${visualScale})` }}
          >
            <span className="text-sm font-semibold uppercase tracking-wider">
              {running || elapsedMs > 0 ? activePhaseState.phase.label : 'Ready'}
            </span>
            <span className="text-3xl font-bold tabular-nums">
              {running || elapsedMs > 0 ? activePhaseState.remaining : pattern.phases[0].seconds}s
            </span>
          </div>
        </div>

        <div className="text-center">
          <p className="text-sm font-medium text-slate-700">
            {running || elapsedMs > 0
              ? activePhaseState.phase.hint
              : `Press Start to begin ${pattern.name}`}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Elapsed {formatTimer(elapsedSeconds)} · {completedCycles}{' '}
            {completedCycles === 1 ? 'cycle' : 'cycles'} completed
          </p>
        </div>

        {/* Phase breakdown strip */}
        <div className="flex flex-wrap justify-center gap-1.5">
          {pattern.phases.map((p, idx) => {
            const isCurrent = (running || elapsedMs > 0) && activePhaseState.phase === p
            return (
              <span
                key={`${p.label}-${idx}`}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium transition ${
                  isCurrent ? 'bg-teal-600 text-white' : 'bg-slate-100 text-slate-600'
                }`}
              >
                {p.label} {p.seconds}s
              </span>
            )
          })}
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={() => {
              setLoggedMessage(null)
              setRunning((r) => !r)
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-700"
          >
            {running ? <Pause size={15} /> : <Play size={15} />}
            {running ? 'Pause' : elapsedMs > 0 ? 'Resume' : 'Start'}
          </button>

          <button
            type="button"
            disabled={elapsedMs === 0 && !running}
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
          >
            <RotateCcw size={15} /> Reset
          </button>

          <button
            type="button"
            disabled={!canLogSession}
            onClick={handleLog}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3.5 py-2 text-sm font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:opacity-40"
          >
            <Check size={15} /> Log Session {canLogSession ? `(${sessionMinutes}m)` : ''}
          </button>
        </div>

        {loggedMessage && (
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
            <Check size={14} /> {loggedMessage}
          </div>
        )}
      </div>
    </section>
  )
}

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Icon from './Icon'
import {
  chime,
  loadSettings,
  POMODORO_STATE_KEY,
  type PomodoroSettings,
} from '../lib/pomodoro'

type Kind = 'study' | 'play'
type Phase = 'focus' | 'break' | 'longBreak'

type SavedState = {
  kind: Kind
  phase: Phase
  round: number
  running: boolean
  endsAt: number | null
  remaining: number
}

const PHASE_LABEL: Record<Phase, string> = {
  focus: 'تركيز',
  break: 'بريك',
  longBreak: 'بريك طويل',
}

function phaseMs(phase: Phase, settings: PomodoroSettings): number {
  const minutes = phase === 'focus' ? settings.work : phase === 'break' ? settings.break : settings.longBreak
  return Math.max(1, minutes) * 60_000
}

function fresh(kind: Kind, settings: PomodoroSettings): SavedState {
  return { kind, phase: 'focus', round: 0, running: false, endsAt: null, remaining: phaseMs('focus', settings) }
}

function restore(settings: PomodoroSettings): SavedState {
  try {
    const raw = localStorage.getItem(POMODORO_STATE_KEY)
    if (!raw) return fresh('study', settings)
    const saved = JSON.parse(raw) as Partial<SavedState>
    const kind: Kind = saved.kind === 'play' ? 'play' : 'study'
    const phase: Phase =
      saved.phase === 'break' || saved.phase === 'longBreak' ? saved.phase : 'focus'
    return {
      kind,
      phase,
      round: Number.isFinite(saved.round) ? Number(saved.round) : 0,
      running: Boolean(saved.running) && typeof saved.endsAt === 'number',
      endsAt: typeof saved.endsAt === 'number' ? saved.endsAt : null,
      remaining: Number.isFinite(saved.remaining) ? Number(saved.remaining) : phaseMs(phase, settings),
    }
  } catch {
    return fresh('study', settings)
  }
}

function persist(state: SavedState): void {
  try {
    localStorage.setItem(POMODORO_STATE_KEY, JSON.stringify(state))
  } catch {
    /* ignore */
  }
}

function clock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const m = Math.floor(total / 60)
  const s = total % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export default function Pomodoro({
  studyMinutes,
  playMinutes,
  onCredit,
  onAdjust,
}: {
  studyMinutes: number
  playMinutes: number
  onCredit: (kind: Kind, minutes: number) => void
  onAdjust: (kind: Kind, delta: number) => void
}) {
  const [settings, setSettings] = useState<PomodoroSettings>(() => loadSettings())
  const [state, setState] = useState<SavedState>(() => restore(loadSettings()))
  const [tick, setTick] = useState(() => Date.now())
  const [note, setNote] = useState<string | null>(null)
  const credited = useRef<string | null>(null)

  const remaining = state.running && state.endsAt ? Math.max(0, state.endsAt - tick) : state.remaining
  const total = phaseMs(state.phase, settings)
  const progress = Math.min(1, Math.max(0, 1 - remaining / total))

  const update = useCallback((next: SavedState) => {
    persist(next)
    setState(next)
  }, [])

  const finish = useCallback(
    (from: SavedState) => {
      const live = loadSettings()
      setSettings(live)
      const minutes = Math.round(phaseMs(from.phase, live) / 60_000)
      const stamp = `${from.kind}:${from.phase}:${from.round}:${from.endsAt ?? from.remaining}`
      if (from.phase === 'focus' && credited.current !== stamp) {
        credited.current = stamp
        onCredit(from.kind, minutes)
      }
      if (live.sound) chime()
      if ('Notification' in window && Notification.permission === 'granted') {
        const body =
          from.phase === 'focus'
            ? `اتحسبت ${minutes} دقيقة ${from.kind === 'study' ? 'مذاكرة' : 'لعب'}. خد بريك.`
            : 'البريك خلص، يلا نرجع.'
        new Notification(from.phase === 'focus' ? 'خلصت جلسة تركيز' : 'خلص البريك', { body })
      }
      const round = from.phase === 'focus' ? from.round + 1 : from.round
      const nextPhase: Phase =
        from.phase === 'focus'
          ? round % Math.max(1, live.longEvery) === 0
            ? 'longBreak'
            : 'break'
          : 'focus'
      setNote(
        from.phase === 'focus'
          ? `+${minutes} دقيقة ${from.kind === 'study' ? 'مذاكرة' : 'لعب'}`
          : 'البريك خلص',
      )
      update({
        kind: from.kind,
        phase: nextPhase,
        round,
        running: false,
        endsAt: null,
        remaining: phaseMs(nextPhase, live),
      })
    },
    [onCredit, update],
  )

  // one interval, based on wall-clock time so a slow or background tab cannot drift
  useEffect(() => {
    if (!state.running) return
    const id = window.setInterval(() => setTick(Date.now()), 500)
    return () => window.clearInterval(id)
  }, [state.running])

  useEffect(() => {
    if (state.running && state.endsAt && state.endsAt <= tick) finish(state)
  }, [state, tick, finish])

  function start() {
    const live = loadSettings()
    setSettings(live)
    setNote(null)
    const base = state.remaining > 0 ? state.remaining : phaseMs(state.phase, live)
    update({ ...state, running: true, endsAt: Date.now() + base })
  }

  function pause() {
    update({ ...state, running: false, endsAt: null, remaining })
  }

  function stop() {
    setNote(null)
    update({ ...state, running: false, endsAt: null, remaining: phaseMs(state.phase, settings) })
  }

  function switchKind(kind: Kind) {
    if (kind === state.kind) return
    update({ ...fresh(kind, settings), round: state.round })
  }

  const totalMinutes = state.kind === 'study' ? studyMinutes : playMinutes
  const radius = 54
  const circumference = 2 * Math.PI * radius
  const ringColor = state.phase === 'focus' ? '#E9A84A' : '#7CC0A0'

  const kindLabel = state.kind === 'study' ? 'مذاكرة' : 'لعب'
  const subtitle = useMemo(() => {
    if (state.running) return 'شغال'
    if (remaining < phaseMs(state.phase, settings)) return 'متوقف مؤقتًا'
    return `جلسة ${state.round + (state.phase === 'focus' ? 1 : 0)}`
  }, [state.running, state.phase, state.round, remaining, settings])

  return (
    <div className="card p-4">
      <div className="mb-3 flex gap-1 rounded-full border border-line bg-ink3/60 p-1">
        {(['study', 'play'] as Kind[]).map((kind) => (
          <button
            key={kind}
            type="button"
            onClick={() => switchKind(kind)}
            aria-pressed={state.kind === kind}
            className={`flex flex-1 items-center justify-center gap-1.5 rounded-full px-2 py-1.5 text-[11px] transition-colors ${
              state.kind === kind ? 'bg-gold/15 text-gold' : 'text-muted'
            }`}
          >
            <Icon name={kind === 'study' ? 'study' : 'play'} className="h-3.5 w-3.5" />
            {kind === 'study' ? 'مذاكرة' : 'لعب'}
          </button>
        ))}
      </div>

      <div className="flex items-center justify-center py-1">
        <div className="relative h-[136px] w-[136px]">
          <svg viewBox="0 0 128 128" className="h-full w-full -rotate-90">
            <circle cx="64" cy="64" r={radius} fill="none" stroke="rgba(246,239,230,0.08)" strokeWidth="6" />
            <circle
              cx="64"
              cy="64"
              r={radius}
              fill="none"
              stroke={ringColor}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progress)}
              style={{ transition: 'stroke-dashoffset .4s linear' }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="tabular text-[30px] leading-none text-cream">{clock(remaining)}</span>
            <span className="mt-1 text-[10px] text-muted">
              {PHASE_LABEL[state.phase]} · {kindLabel}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-center gap-2">
        {state.running ? (
          <button
            type="button"
            onClick={pause}
            className="flex items-center gap-1.5 rounded-full border border-line px-5 py-2 text-[12px] text-cream"
          >
            <Icon name="pauseMedia" className="h-3.5 w-3.5" />
            وقف مؤقت
          </button>
        ) : (
          <button
            type="button"
            onClick={start}
            className="flex items-center gap-1.5 rounded-full bg-gold px-5 py-2 text-[12px] font-semibold text-ink"
          >
            <Icon name="playMedia" className="h-3.5 w-3.5" />
            ابدأ
          </button>
        )}
        <button
          type="button"
          onClick={stop}
          className="rounded-full border border-line px-4 py-2 text-[12px] text-muted"
        >
          من الأول
        </button>
      </div>

      <p className="mt-2 text-center text-[10px] text-muted/80">{note ?? subtitle}</p>

      <div className="mt-3 flex items-center justify-between rounded-2xl border border-line bg-white/[0.02] px-3 py-2">
        <span className="text-[11px] text-muted">
          النهارده · {kindLabel} <span className="tabular text-cream">{totalMinutes}</span> دقيقة
        </span>
        <span className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onAdjust(state.kind, -5)}
            aria-label="ناقص ٥ دقايق"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-line text-muted"
          >
            −
          </button>
          <button
            type="button"
            onClick={() => onAdjust(state.kind, 5)}
            aria-label="زيد ٥ دقايق"
            className="flex h-7 w-7 items-center justify-center rounded-full border border-line text-muted"
          >
            +
          </button>
        </span>
      </div>
    </div>
  )
}

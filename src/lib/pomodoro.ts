/** Pomodoro settings + the tiny chime. Everything lives on the device. */

export type PomodoroSettings = {
  work: number
  break: number
  longBreak: number
  longEvery: number
  sound: boolean
}

export const POMODORO_KEY = 'habit:pomodoro'
export const POMODORO_STATE_KEY = 'habit:pomodoro:state'

export const DEFAULT_SETTINGS: PomodoroSettings = {
  work: 25,
  break: 5,
  longBreak: 15,
  longEvery: 4,
  sound: true,
}

const clamp = (value: number, min: number, max: number) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : min

export function loadSettings(): PomodoroSettings {
  try {
    const raw = localStorage.getItem(POMODORO_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw) as Partial<PomodoroSettings>
    return {
      work: clamp(Number(parsed.work ?? DEFAULT_SETTINGS.work), 1, 180),
      break: clamp(Number(parsed.break ?? DEFAULT_SETTINGS.break), 1, 60),
      longBreak: clamp(Number(parsed.longBreak ?? DEFAULT_SETTINGS.longBreak), 1, 120),
      longEvery: clamp(Number(parsed.longEvery ?? DEFAULT_SETTINGS.longEvery), 1, 12),
      sound: parsed.sound !== false,
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function saveSettings(settings: PomodoroSettings): void {
  try {
    localStorage.setItem(POMODORO_KEY, JSON.stringify(settings))
  } catch {
    /* ignore */
  }
}

/** A short, soft two-note chime made with the Web Audio API (no file, no network). */
export function chime(): void {
  try {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return
    const ctx = new Ctor()
    const start = ctx.currentTime
    ;[880, 1174.66].forEach((freq, index) => {
      const at = start + index * 0.2
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.0001, at)
      gain.gain.linearRampToValueAtTime(0.09, at + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.9)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(at)
      osc.stop(at + 1)
    })
    window.setTimeout(() => void ctx.close(), 2200)
  } catch {
    /* audio is a nice-to-have */
  }
}

export function minutesLabel(minutes: number): string {
  return `${minutes} دقيقة`
}

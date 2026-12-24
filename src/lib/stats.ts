import type { DailyLog } from './types'
import { BINARY_KEYS } from './types'
import { addDays, endOfMonth, startOfMonth, startOfWeek, rangeDates } from './date'

export const SCORE_MAX = BINARY_KEYS.length
export const GOOD_DAY_MIN = 5

export function dayScore(log?: DailyLog | null): number {
  if (!log) return 0
  return BINARY_KEYS.reduce((acc, key) => acc + (log[key] ? 1 : 0), 0)
}

export function isGoodDay(log?: DailyLog | null): boolean {
  return dayScore(log) >= GOOD_DAY_MIN
}

export function prayersDone(log?: DailyLog | null): number {
  if (!log) return 0
  return (log.fajr ? 1 : 0) + (log.dhuhr ? 1 : 0) + (log.asr ? 1 : 0) + (log.maghrib ? 1 : 0) + (log.isha ? 1 : 0)
}

export function toMap(logs: DailyLog[]): Map<string, DailyLog> {
  const map = new Map<string, DailyLog>()
  for (const log of logs) map.set(log.log_date, log)
  return map
}

export function currentStreak(map: Map<string, DailyLog>, todayIso: string): number {
  let streak = 0
  let cursor = todayIso
  if (!isGoodDay(map.get(cursor))) cursor = addDays(cursor, -1)
  while (isGoodDay(map.get(cursor))) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

export function bestStreak(map: Map<string, DailyLog>): number {
  const good = [...map.keys()].filter((d) => isGoodDay(map.get(d))).sort()
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const day of good) {
    if (prev && addDays(prev, 1) === day) run += 1
    else run = 1
    if (run > best) best = run
    prev = day
  }
  return best
}

export type Totals = {
  days: number
  logged: number
  gym: number
  prayers: number
  adhkar: number
  quran: number
  book: number
  study: number
  play: number
  goodDays: number
  score: number
}

export function totals(logs: DailyLog[]): Totals {
  const t: Totals = {
    days: logs.length,
    logged: 0,
    gym: 0,
    prayers: 0,
    adhkar: 0,
    quran: 0,
    book: 0,
    study: 0,
    play: 0,
    goodDays: 0,
    score: 0,
  }
  for (const log of logs) {
    t.logged += 1
    if (log.gym) t.gym += 1
    t.prayers += prayersDone(log)
    if (log.adhkar) t.adhkar += 1
    t.quran += log.quran_pages ?? 0
    t.book += log.book_pages ?? 0
    t.study += log.study_minutes ?? 0
    t.play += log.play_minutes ?? 0
    const score = dayScore(log)
    t.score += score
    if (score >= GOOD_DAY_MIN) t.goodDays += 1
  }
  return t
}

export function sliceRange(logs: DailyLog[], from: string, to: string): DailyLog[] {
  return logs.filter((l) => l.log_date >= from && l.log_date <= to)
}

export function weekRange(todayIso: string): { from: string; to: string } {
  return { from: startOfWeek(todayIso), to: todayIso }
}

export function monthRange(todayIso: string): { from: string; to: string } {
  return { from: startOfMonth(todayIso), to: endOfMonth(todayIso) }
}

export type HeatCell = { date: string; score: number; inRange: boolean }

export function heatmapWeeks(todayIso: string, weeks: number): HeatCell[][] {
  const start = addDays(startOfWeek(todayIso), -(weeks - 1) * 7)
  const dates = rangeDates(start, todayIso)
  const columns: HeatCell[][] = []
  for (let i = 0; i < dates.length; i += 7) {
    columns.push(dates.slice(i, i + 7).map((d) => ({ date: d, score: 0, inRange: true })))
  }
  return columns
}

export function fillHeat(columns: HeatCell[][], map: Map<string, DailyLog>): HeatCell[][] {
  return columns.map((col) =>
    col.map((cell) => ({ ...cell, score: dayScore(map.get(cell.date)), inRange: map.has(cell.date) })),
  )
}

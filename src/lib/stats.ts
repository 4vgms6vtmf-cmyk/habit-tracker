import type { DailyLog, PrayerKey } from './types'
import { BINARY_KEYS, PRAYERS } from './types'
import { addDays, endOfMonth, rangeDates, startOfMonth, startOfWeek, weekdayIndex } from './date'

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

/* A streak tolerates one missed day in any seven, so one bad evening
   does not wipe out a month of work. */
function runEndingAt(days: string[], map: Map<string, DailyLog>, endIndex: number): number {
  let run = 0
  let misses = 0
  let counted = 0
  for (let i = endIndex; i >= 0; i -= 1) {
    const day = days[i]
    const log = map.get(day)
    if (isGoodDay(log)) {
      run += 1
      counted += 1
    } else if (log) {
      if (misses >= 1) break
      misses += 1
      counted += 1
    } else {
      break
    }
    if (counted > 0 && counted % 7 === 0) misses = 0
  }
  return run
}

export function streaks(map: Map<string, DailyLog>, todayIso: string): { current: number; best: number } {
  const dates = [...map.keys()].sort()
  if (dates.length === 0) return { current: 0, best: 0 }
  const days = rangeDates(dates[0], todayIso)

  let best = 0
  for (let i = 0; i < days.length; i += 1) {
    if (!isGoodDay(map.get(days[i]))) continue
    const run = runEndingAt(days, map, i)
    if (run > best) best = run
  }

  let endIndex = days.length - 1
  if (endIndex >= 0 && !isGoodDay(map.get(days[endIndex]))) endIndex -= 1
  const current = endIndex >= 0 ? runEndingAt(days, map, endIndex) : 0

  return { current, best }
}

export function missedPrayers(logs: DailyLog[], todayIso: string): number {
  return logs
    .filter((log) => log.log_date < todayIso)
    .reduce((acc, log) => acc + (5 - prayersDone(log)), 0)
}

export function weakestPrayer(logs: DailyLog[]): { key: PrayerKey; label: string; pct: number } | null {
  if (logs.length === 0) return null
  let weakest: { key: PrayerKey; label: string; pct: number } | null = null
  for (const prayer of PRAYERS) {
    const done = logs.filter((log) => log[prayer.key]).length
    const pct = Math.round((done / logs.length) * 100)
    if (!weakest || pct < weakest.pct) {
      weakest = { key: prayer.key, label: prayer.label, pct }
    }
  }
  return weakest
}

const AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']

export function strongestWeekday(logs: DailyLog[]): string | null {
  if (logs.length < 7) return null
  const buckets: { total: number; count: number }[] = AR_DAYS.map(() => ({ total: 0, count: 0 }))
  for (const log of logs) {
    const idx = weekdayIndex(log.log_date)
    buckets[idx].total += dayScore(log)
    buckets[idx].count += 1
  }
  let best = -1
  let bestAvg = -1
  buckets.forEach((bucket, index) => {
    if (bucket.count === 0) return
    const avg = bucket.total / bucket.count
    if (avg > bestAvg) {
      bestAvg = avg
      best = index
    }
  })
  return best >= 0 ? AR_DAYS[best] : null
}

export type Totals = {
  gym: number
  prayers: number
  adhkar: number
  quran: number
  book: number
  study: number
  play: number
  goodDays: number
}

export function totals(logs: DailyLog[]): Totals {
  const t: Totals = { gym: 0, prayers: 0, adhkar: 0, quran: 0, book: 0, study: 0, play: 0, goodDays: 0 }
  for (const log of logs) {
    if (log.gym) t.gym += 1
    t.prayers += prayersDone(log)
    if (log.adhkar) t.adhkar += 1
    t.quran += log.quran_pages ?? 0
    t.book += log.book_pages ?? 0
    t.study += log.study_minutes ?? 0
    t.play += log.play_minutes ?? 0
    if (isGoodDay(log)) t.goodDays += 1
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

export type HeatCell = { date: string; score: number; has: boolean }

export function heatmap(todayIso: string, weeks: number, map: Map<string, DailyLog>): HeatCell[][] {
  const start = addDays(startOfWeek(todayIso), -(weeks - 1) * 7)
  const dates = rangeDates(start, todayIso)
  const columns: HeatCell[][] = []
  for (let i = 0; i < dates.length; i += 7) {
    columns.push(
      dates.slice(i, i + 7).map((date) => ({ date, score: dayScore(map.get(date)), has: map.has(date) })),
    )
  }
  return columns
}

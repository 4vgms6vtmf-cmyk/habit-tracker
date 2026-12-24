import { PRAYERS } from './types'
import type { PrayerKey } from './types'

export type DayTimings = {
  date: string
  timezone: string
  /** minutes since midnight, keyed by the API prayer name (Fajr … Isha) */
  minutes: Record<string, number>
  /** raw "HH:MM" strings as the API returned them */
  clock: Record<string, string>
  fetchedAt: number
}

const CACHE_PREFIX = 'habit:prayer:v1:'

function cacheKey(city: string, country: string, method: number, date: string): string {
  return `${CACHE_PREFIX}${city.trim().toLowerCase()}|${country.trim().toLowerCase()}|${method}|${date}`
}

function ddmmyyyy(iso: string): string {
  const [y, m, d] = iso.split('-')
  return `${d}-${m}-${y}`
}

export function parseClock(raw: string): number {
  const match = raw.match(/(\d{1,2}):(\d{2})/)
  if (!match) return NaN
  return Number(match[1]) * 60 + Number(match[2])
}

export function readCachedTimings(
  city: string,
  country: string,
  method: number,
  date: string,
): DayTimings | null {
  try {
    const raw = localStorage.getItem(cacheKey(city, country, method, date))
    if (!raw) return null
    const parsed = JSON.parse(raw) as DayTimings
    if (!parsed || parsed.date !== date || !parsed.minutes) return null
    return parsed
  } catch {
    return null
  }
}

export async function fetchTimings(
  city: string,
  country: string,
  method: number,
  date: string,
): Promise<DayTimings> {
  const params = new URLSearchParams({
    city,
    country,
    method: String(method),
    date: ddmmyyyy(date),
  })
  const res = await fetch(`https://api.aladhan.com/v1/timingsByCity?${params.toString()}`)
  if (!res.ok) throw new Error(`Aladhan ${res.status}`)
  const json = (await res.json()) as {
    code: number
    data?: {
      timings?: Record<string, string>
      meta?: { timezone?: string }
    }
  }
  if (!json.data?.timings) throw new Error('Aladhan: unexpected response')

  const clock: Record<string, string> = {}
  const minutes: Record<string, number> = {}
  for (const p of PRAYERS) {
    const raw = json.data.timings[p.api]
    if (!raw) continue
    const value = parseClock(raw)
    if (Number.isNaN(value)) continue
    minutes[p.api] = value
    clock[p.api] = raw.replace(/\s*\(.*\)\s*/, '').trim()
  }
  if (Object.keys(minutes).length === 0) throw new Error('Aladhan: no timings')

  const result: DayTimings = {
    date,
    timezone: json.data.meta?.timezone ?? 'Africa/Cairo',
    minutes,
    clock,
    fetchedAt: Date.now(),
  }
  try {
    localStorage.setItem(cacheKey(city, country, method, date), JSON.stringify(result))
  } catch {
    /* storage full or blocked: ignore, we still have the data */
  }
  return result
}

export async function getTimings(
  city: string,
  country: string,
  method: number,
  date: string,
): Promise<DayTimings | null> {
  const cached = readCachedTimings(city, country, method, date)
  if (cached) return cached
  try {
    return await fetchTimings(city, country, method, date)
  } catch {
    return null
  }
}

export type PrayerSlot = { key: PrayerKey; label: string; minutes: number; clock: string }

export function prayerSlots(t: DayTimings): PrayerSlot[] {
  return PRAYERS.flatMap((p) => {
    const minutes = t.minutes[p.api]
    if (typeof minutes !== 'number') return []
    return [{ key: p.key, label: p.label, minutes, clock: t.clock[p.api] ?? '' }]
  })
}

export function nextPrayer(
  slots: PrayerSlot[],
  nowMinutes: number,
): { label: string; inMinutes: number; clock: string; tomorrow: boolean } | null {
  if (slots.length === 0) return null
  const upcoming = slots.find((s) => s.minutes > nowMinutes)
  if (upcoming) {
    return {
      label: upcoming.label,
      inMinutes: upcoming.minutes - nowMinutes,
      clock: upcoming.clock,
      tomorrow: false,
    }
  }
  const first = slots[0]
  return {
    label: first.label,
    inMinutes: 1440 - nowMinutes + first.minutes,
    clock: first.clock,
    tomorrow: true,
  }
}

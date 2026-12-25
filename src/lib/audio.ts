/** Free-to-stream adhan file (islamcan public audio). Verified reachable as audio/mpeg. */
export const ADHAN_URL = 'https://www.islamcan.com/audio/adhan/azan1.mp3'

export const ADHAN_STORAGE_KEY = 'habit:adhan'
export const RECITER_STORAGE_KEY = 'habit:reciter'

export type Reciter = { id: number; name: string; moshaf: string; server: string }
export type Surah = { number: number; name: string }

const RECITER_CACHE = 'habit:reciters:v1'
const SURAH_CACHE = 'habit:suwar:v1'

type RawReciter = {
  id: number
  name: string
  moshaf?: { id: number; name: string; server: string; surah_total: number | string }[]
}

/** Every reciter on mp3quran that has a complete Quran (114 surahs), one voice each. */
export async function fetchReciters(): Promise<Reciter[]> {
  try {
    const cached = localStorage.getItem(RECITER_CACHE)
    if (cached) return JSON.parse(cached) as Reciter[]
  } catch {
    /* ignore */
  }
  const res = await fetch('https://www.mp3quran.net/api/v3/reciters?language=ar')
  if (!res.ok) throw new Error('reciters failed')
  const json = (await res.json()) as { reciters?: RawReciter[] }
  const list: Reciter[] = []
  for (const reciter of json.reciters ?? []) {
    const complete = (reciter.moshaf ?? []).filter((m) => Number(m.surah_total) >= 114)
    if (complete.length === 0) continue
    const pick = complete.find((m) => m.name.includes('مرتل')) ?? complete[0]
    list.push({ id: reciter.id, name: reciter.name, moshaf: pick.name, server: pick.server })
  }
  list.sort((a, b) => a.name.localeCompare(b.name, 'ar'))
  try {
    localStorage.setItem(RECITER_CACHE, JSON.stringify(list))
  } catch {
    /* ignore */
  }
  return list
}

export function surahAudioUrl(server: string, surah: number): string {
  return `${server}${String(surah).padStart(3, '0')}.mp3`
}

export async function fetchSurahs(): Promise<Surah[]> {
  try {
    const cached = localStorage.getItem(SURAH_CACHE)
    if (cached) return JSON.parse(cached) as Surah[]
  } catch {
    /* ignore */
  }
  const res = await fetch('https://www.mp3quran.net/api/v3/suwar?language=ar')
  if (!res.ok) throw new Error('surahs failed')
  const json = (await res.json()) as { suwar?: { id: number; name: string }[] }
  const list = (json.suwar ?? []).map((s) => ({ number: s.id, name: s.name }))
  try {
    localStorage.setItem(SURAH_CACHE, JSON.stringify(list))
  } catch {
    /* ignore */
  }
  return list
}

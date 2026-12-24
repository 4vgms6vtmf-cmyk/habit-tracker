/** Free-to-stream adhan file (islamcan public audio). Verified reachable as audio/mpeg. */
export const ADHAN_URL = 'https://www.islamcan.com/audio/adhan/azan1.mp3'

export const ADHAN_STORAGE_KEY = 'habit:adhan'

/** Only reciters whose surah files we verified on the islamic.network CDN. */
export const RECITERS: { id: string; label: string }[] = [
  { id: 'ar.alafasy', label: 'مشاري العفاسي' },
  { id: 'ar.abdulbasitmurattal', label: 'عبد الباسط' },
]

export function surahAudioUrl(reciter: string, surah: number): string {
  return `https://cdn.islamic.network/quran/audio-surah/128/${reciter}/${surah}.mp3`
}

export type Surah = { number: number; name: string }

const SURAH_CACHE = 'habit:surahs:v1'

export async function fetchSurahs(): Promise<Surah[]> {
  try {
    const cached = localStorage.getItem(SURAH_CACHE)
    if (cached) return JSON.parse(cached) as Surah[]
  } catch {
    /* ignore */
  }
  const res = await fetch('https://api.alquran.cloud/v1/surah')
  if (!res.ok) throw new Error('surah list failed')
  const json = (await res.json()) as { data?: { number: number; name: string }[] }
  const list = (json.data ?? []).map((s) => ({ number: s.number, name: s.name.replace(/^سُورَةُ\s*/, '') }))
  try {
    localStorage.setItem(SURAH_CACHE, JSON.stringify(list))
  } catch {
    /* ignore */
  }
  return list
}

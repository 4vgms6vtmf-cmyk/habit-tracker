export type PrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'

export const PRAYERS: { key: PrayerKey; label: string; api: string }[] = [
  { key: 'fajr', label: 'الفجر', api: 'Fajr' },
  { key: 'dhuhr', label: 'الظهر', api: 'Dhuhr' },
  { key: 'asr', label: 'العصر', api: 'Asr' },
  { key: 'maghrib', label: 'المغرب', api: 'Maghrib' },
  { key: 'isha', label: 'العشاء', api: 'Isha' },
]

export const BINARY_KEYS = ['gym', 'fajr', 'dhuhr', 'asr', 'maghrib', 'isha', 'adhkar'] as const
export type BinaryKey = (typeof BINARY_KEYS)[number]

export type DailyLog = {
  user_id: string
  log_date: string
  gym: boolean
  fajr: boolean
  dhuhr: boolean
  asr: boolean
  maghrib: boolean
  isha: boolean
  adhkar: boolean
  quran_pages: number
  book_title: string | null
  book_pages: number
  study_minutes: number
  play_minutes: number
  note: string | null
}

export type Profile = {
  id: string
  display_name: string | null
  city: string | null
  country: string | null
  method: number | null
  current_book: string | null
}

export function emptyLog(userId: string, date: string): DailyLog {
  return {
    user_id: userId,
    log_date: date,
    gym: false,
    fajr: false,
    dhuhr: false,
    asr: false,
    maghrib: false,
    isha: false,
    adhkar: false,
    quran_pages: 0,
    book_title: null,
    book_pages: 0,
    study_minutes: 0,
    play_minutes: 0,
    note: null,
  }
}

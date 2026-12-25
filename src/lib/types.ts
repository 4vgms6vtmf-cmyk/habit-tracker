export type PrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'

export const PRAYERS: { key: PrayerKey; label: string; short: string; api: string }[] = [
  { key: 'fajr', label: 'الفجر', short: 'فجر', api: 'Fajr' },
  { key: 'dhuhr', label: 'الظهر', short: 'ظهر', api: 'Dhuhr' },
  { key: 'asr', label: 'العصر', short: 'عصر', api: 'Asr' },
  { key: 'maghrib', label: 'المغرب', short: 'مغرب', api: 'Maghrib' },
  { key: 'isha', label: 'العشاء', short: 'عشا', api: 'Isha' },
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
  partner_id: string | null
  lat: number | null
  lon: number | null
  place_label: string | null
}

export type Assignee = 'me' | 'friend' | 'both'

export type Task = {
  id: string
  created_by: string
  assignee: string | null
  title: string
  due_date: string | null
  done: boolean
  done_at: string | null
  created_at: string
  is_private: boolean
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

export type Counter = {
  id: string
  user_id: string
  label: string
  unit: string | null
  step: number
  position: number
}

export type CounterValue = {
  counter_id: string
  log_date: string
  value: number
}

export type Challenge = {
  target: number
  id: string
  created_by: string
  opponent_id: string
  metric: 'study' | 'quran' | 'gym' | 'prayers'
  days: number
  starts_on: string
  ends_on: string
  status: 'pending' | 'active' | 'declined'
  created_at: string
  accepted_at: string | null
}

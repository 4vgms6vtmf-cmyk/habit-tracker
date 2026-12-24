export const DEFAULT_TZ = 'Africa/Cairo'

/** YYYY-MM-DD for a Date in the given IANA timezone. */
export function dateInZone(d: Date, tz: string = DEFAULT_TZ): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

/** Today's local date (YYYY-MM-DD) in the tracker timezone. */
export function todayStr(tz: string = DEFAULT_TZ): string {
  return dateInZone(new Date(), tz)
}

export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Minutes since midnight right now, in the given timezone. */
export function minutesInZone(tz: string, d: Date = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(d)
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? '0')
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? '0')
  return (h % 24) * 60 + m
}

const AR_WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
const AR_MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
]

function utcDate(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`)
}

function partsOf(iso: string): { y: number; m: number; d: number } {
  const [y, m, d] = iso.split('-').map(Number)
  return { y, m, d }
}

export function weekdayName(iso: string): string {
  return AR_WEEKDAYS[utcDate(iso).getUTCDay()]
}

export function weekdayIndex(iso: string): number {
  return utcDate(iso).getUTCDay()
}

export function monthName(iso: string): string {
  return AR_MONTHS[partsOf(iso).m - 1]
}

export function prettyDate(iso: string): string {
  const p = partsOf(iso)
  return `${weekdayName(iso)} ${p.d} ${monthName(iso)}`
}

export function shortDate(iso: string): string {
  const p = partsOf(iso)
  return `${p.d}/${p.m}`
}

export function monthLabel(iso: string): string {
  const p = partsOf(iso)
  return `${monthName(iso)} ${p.y}`
}

/** Week starts on Saturday (Egypt). */
export function startOfWeek(iso: string): string {
  const day = utcDate(iso).getUTCDay() // 0 = Sunday … 6 = Saturday
  const back = (day + 1) % 7
  return addDays(iso, -back)
}

export function startOfMonth(iso: string): string {
  const p = partsOf(iso)
  return `${p.y}-${String(p.m).padStart(2, '0')}-01`
}

export function endOfMonth(iso: string): string {
  const p = partsOf(iso)
  const next = p.m === 12 ? `${p.y + 1}-01-01` : `${p.y}-${String(p.m + 1).padStart(2, '0')}-01`
  return addDays(next, -1)
}

export function rangeDates(fromIso: string, toIso: string): string[] {
  const out: string[] = []
  let cur = fromIso
  let guard = 0
  while (cur <= toIso && guard < 2000) {
    out.push(cur)
    cur = addDays(cur, 1)
    guard += 1
  }
  return out
}

export function diffDays(a: string, b: string): number {
  return Math.round((utcDate(a).getTime() - utcDate(b).getTime()) / 86400000)
}

export function formatMinutes(mins: number): string {
  const m = Math.max(0, Math.round(mins || 0))
  const h = Math.floor(m / 60)
  const rest = m % 60
  if (h === 0) return `${rest} د`
  if (rest === 0) return `${h} س`
  return `${h} س ${rest} د`
}

export function formatClock(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440
  const h = Math.floor(m / 60)
  const mm = m % 60
  return `${String(h).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

export function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes))
  const h = Math.floor(m / 60)
  const mm = m % 60
  return `${h}:${String(mm).padStart(2, '0')}`
}

export const DEFAULT_TZ = 'Africa/Cairo'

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

export function todayStr(tz: string = DEFAULT_TZ): string {
  return dateInZone(new Date(), tz)
}

export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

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

const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩']

/** Arabic-Indic digits, for display type only. */
export function ar(value: number | string): string {
  return String(value).replace(/\d/g, (d) => AR_DIGITS[Number(d)])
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
  return `${weekdayName(iso)} ${ar(p.d)} ${monthName(iso)}`
}

export function monthLabel(iso: string): string {
  const p = partsOf(iso)
  return `${monthName(iso)} ${p.y}`
}

export function startOfWeek(iso: string): string {
  const day = utcDate(iso).getUTCDay()
  return addDays(iso, -((day + 1) % 7))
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

export function formatMinutes(mins: number): string {
  const m = Math.max(0, Math.round(mins || 0))
  const h = Math.floor(m / 60)
  const rest = m % 60
  if (h === 0) return `${ar(rest)} د`
  if (rest === 0) return `${ar(h)} س`
  return `${ar(h)} س ${ar(rest)} د`
}

export function formatDuration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes))
  const h = Math.floor(m / 60)
  const mm = m % 60
  return `${h}:${String(mm).padStart(2, '0')}`
}

export function formatDue(iso: string, todayIso: string): string {
  if (iso === todayIso) return 'النهارده'
  if (iso === addDays(todayIso, 1)) return 'بكرة'
  if (iso < todayIso) return `فات · ${ar(partsOf(iso).d)}/${ar(partsOf(iso).m)}`
  return `${ar(partsOf(iso).d)}/${ar(partsOf(iso).m)}`
}

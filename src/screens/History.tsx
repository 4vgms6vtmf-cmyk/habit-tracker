import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../lib/auth'
import { fetchLogs } from '../lib/db'
import type { DailyLog } from '../lib/types'
import {
  DEFAULT_TZ,
  addDays,
  ar,
  endOfMonth,
  formatMinutes,
  monthLabel,
  startOfMonth,
  todayStr,
} from '../lib/date'
import {
  heatmap,
  missedPrayers,
  sliceRange,
  streaks,
  strongestWeekday,
  toMap,
  totals,
  weakestPrayer,
  weekRange,
} from '../lib/stats'
import Card from '../components/Card'
import Section from '../components/Section'

const TZ = DEFAULT_TZ
const WEEK_LABELS = ['سبت', '', 'اتنين', '', 'أربع', '', 'جمعة']

function cellClass(score: number, has: boolean): string {
  if (!has) return 'bg-white/[0.035]'
  if (score === 0) return 'bg-white/[0.10]'
  if (score <= 2) return 'bg-gold/20'
  if (score <= 4) return 'bg-gold/40'
  if (score <= 6) return 'bg-gold/65'
  return 'bg-gold'
}

export default function History() {
  const { user } = useAuth()
  const today = todayStr(TZ)
  const [logs, setLogs] = useState<DailyLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    let alive = true
    fetchLogs(user.id, addDays(today, -120), today)
      .then((data) => {
        if (!alive) return
        setLogs(data)
        setLoading(false)
      })
      .catch((err) => {
        if (!alive) return
        setError(err instanceof Error ? err.message : 'حصلت مشكلة')
        setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [user, today])

  const map = useMemo(() => toMap(logs), [logs])
  const { current, best } = useMemo(() => streaks(map, today), [map, today])
  const weeks = useMemo(() => heatmap(today, 13, map), [map, today])
  const missed = useMemo(() => missedPrayers(logs, today), [logs, today])
  const weak = useMemo(() => weakestPrayer(logs), [logs])
  const strongDay = useMemo(() => strongestWeekday(logs), [logs])

  const week = weekRange(today)
  const weekTotals = useMemo(() => totals(sliceRange(logs, week.from, today)), [logs, week.from, today])
  const monthTotals = useMemo(
    () => totals(sliceRange(logs, startOfMonth(today), endOfMonth(today))),
    [logs, today],
  )

  const totalRows = [
    { label: 'أيام الجيم', w: ar(weekTotals.gym), m: ar(monthTotals.gym) },
    { label: 'صلوات', w: ar(weekTotals.prayers), m: ar(monthTotals.prayers) },
    { label: 'أذكار', w: ar(weekTotals.adhkar), m: ar(monthTotals.adhkar) },
    { label: 'صفحات قرآن', w: ar(weekTotals.quran), m: ar(monthTotals.quran) },
    { label: 'صفحات الكتاب', w: ar(weekTotals.book), m: ar(monthTotals.book) },
    { label: 'مذاكرة', w: formatMinutes(weekTotals.study), m: formatMinutes(monthTotals.study) },
    { label: 'لعب', w: formatMinutes(weekTotals.play), m: formatMinutes(monthTotals.play) },
  ]

  return (
    <div>
      <header className="mb-5 px-1 pt-1">
        <h1 className="font-display text-[27px] leading-none text-cream lg:text-[31px]">التاريخ</h1>
        <p className="mt-2 text-[11px] text-muted">{monthLabel(today)}</p>
      </header>

      {error ? <p className="mb-4 px-1 text-[12px] text-rose">{error}</p> : null}

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,360px)] lg:items-start lg:gap-x-10">
      <div className="mb-6 flex gap-2.5 lg:col-start-2 lg:row-start-1 lg:flex-col">
        <Card className="flex-1 border-gold/25 p-4">
          <p className="text-[10.5px] text-muted">ستريك دلوقتي</p>
          <p className="mt-2 font-display text-[34px] leading-none text-gold">{ar(current)}</p>
          <p className="mt-1 text-[10px] text-muted">يوم ورا بعض</p>
        </Card>
        <Card className="flex-1 p-4">
          <p className="text-[10.5px] text-muted">أطول ستريك</p>
          <p className="mt-2 font-display text-[34px] leading-none text-cream">{ar(best)}</p>
          <p className="mt-1 text-[10px] text-muted">يوم</p>
        </Card>
      </div>

      <Section title="آخر ١٣ أسبوع" className="lg:col-start-1 lg:row-start-1">
        <Card className="px-3 py-4 lg:max-w-[620px]">
          <div className="flex gap-1.5">
            <div className="flex flex-col gap-1">
              {WEEK_LABELS.map((label, index) => (
                <span key={index} className="h-3.5 w-7 text-[8px] leading-3.5 text-muted/70">
                  {label}
                </span>
              ))}
            </div>
            <div className="flex flex-1 gap-1">
              {weeks.map((column) => (
                <div key={column[0]?.date ?? ''} className="flex flex-1 flex-col gap-1">
                  {Array.from({ length: 7 }).map((_, rowIndex) => {
                    const cell = column[rowIndex]
                    if (!cell) return <span key={rowIndex} className="h-3.5 w-full" />
                    return (
                      <span
                        key={cell.date}
                        title={`${cell.date} · ${cell.score}/7`}
                        className={`h-3.5 w-full rounded-[3px] ${cellClass(cell.score, cell.has)}`}
                      />
                    )
                  })}
                </div>
              ))}
            </div>
          </div>
        </Card>
      </Section>

      <Section title="اللي بيحصل فعلاً" className="lg:col-start-1 lg:row-start-2">
        <Card className="divide-y divide-line px-4">
          <div className="flex items-center justify-between py-3">
            <span className="text-[12px] text-muted">صلوات فاتت من غير تعليم</span>
            <span className="tabular text-[13px] text-cream">{ar(missed)}</span>
          </div>
          {weak ? (
            <div className="flex items-center justify-between py-3">
              <span className="text-[12px] text-muted">أصعب صلاة عليك</span>
              <span className="text-[13px] text-cream">
                {weak.label} · {ar(weak.pct)}٪
              </span>
            </div>
          ) : null}
          {strongDay ? (
            <div className="flex items-center justify-between py-3">
              <span className="text-[12px] text-muted">أحسن يوم في الأسبوع</span>
              <span className="text-[13px] text-cream">{strongDay}</span>
            </div>
          ) : null}
        </Card>
      </Section>

      <Section title="إجماليات" className="lg:col-start-2 lg:row-start-2">
        <Card className="px-4">
          <div className="flex items-center justify-between border-b border-line py-2.5 text-[10px] text-muted">
            <span />
            <span>الأسبوع</span>
            <span>{monthLabel(today).split(' ')[0]}</span>
          </div>
          {totalRows.map((row) => (
            <div key={row.label} className="flex items-center justify-between border-b border-line py-2.5 last:border-0">
              <span className="text-[12px] text-muted">{row.label}</span>
              <span className="tabular w-16 text-center text-[12.5px] text-cream">{row.w}</span>
              <span className="tabular w-16 text-center text-[12.5px] text-cream/70">{row.m}</span>
            </div>
          ))}
        </Card>
      </Section>

      </div>

      <p className="px-1 pb-2 text-[10.5px] leading-6 text-muted">
        اليوم الكامل = ٥ من ٧ (الجيم + الصلوات الخمس + الأذكار). الستريك بيتسامح في يوم واحد كل أسبوع،
        عشان يوم وحش ما يضيّعش شهر.
      </p>

      {loading ? <p className="px-1 text-[12px] text-muted">بنحمل…</p> : null}
    </div>
  )
}

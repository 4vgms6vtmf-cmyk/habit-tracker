import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../lib/auth'
import { fetchLogs } from '../lib/db'
import type { DailyLog } from '../lib/types'
import {
  DEFAULT_TZ,
  addDays,
  endOfMonth,
  formatMinutes,
  monthLabel,
  startOfMonth,
  todayStr,
} from '../lib/date'
import {
  bestStreak,
  currentStreak,
  fillHeat,
  heatmapWeeks,
  sliceRange,
  toMap,
  totals,
  weekRange,
} from '../lib/stats'

const WEEKDAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة']
const SHORT_DAYS = ['سبت', '', 'اثنين', '', 'أربعاء', '', 'جمعة']

function cellClass(score: number, logged: boolean): string {
  if (!logged) return 'bg-slate-800/60'
  if (score === 0) return 'bg-slate-700'
  if (score <= 2) return 'bg-emerald-900'
  if (score <= 4) return 'bg-emerald-700'
  if (score <= 6) return 'bg-emerald-500'
  return 'bg-emerald-400'
}

export default function History() {
  const { user } = useAuth()
  const today = todayStr(DEFAULT_TZ)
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
  const weeks = useMemo(() => fillHeat(heatmapWeeks(today, 13), map), [map, today])
  const streakNow = useMemo(() => currentStreak(map, today), [map, today])
  const streakBest = useMemo(() => bestStreak(map), [map])

  const week = weekRange(today)
  const weekTotals = useMemo(() => totals(sliceRange(logs, week.from, today)), [logs, week.from, today])
  const monthTotals = useMemo(
    () => totals(sliceRange(logs, startOfMonth(today), endOfMonth(today))),
    [logs, today],
  )

  return (
    <div>
      <header className="mb-4 px-1">
        <p className="text-[12px] text-slate-400">{monthLabel(today)}</p>
        <h1 className="text-xl font-bold text-slate-50">التاريخ</h1>
      </header>

      {error ? (
        <div className="mb-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-[13px] text-rose-300">
          {error}
        </div>
      ) : null}

      <div className="mb-5 flex gap-3">
        <div className="flex-1 rounded-2xl border border-emerald-400/30 bg-emerald-400/[0.06] px-4 py-3">
          <p className="text-[11px] text-slate-400">ستريك دلوقتي</p>
          <p className="text-2xl font-bold tabular-nums text-emerald-300">{streakNow}</p>
          <p className="text-[11px] text-slate-400">يوم</p>
        </div>
        <div className="flex-1 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <p className="text-[11px] text-slate-400">أطول ستريك</p>
          <p className="text-2xl font-bold tabular-nums text-slate-100">{streakBest}</p>
          <p className="text-[11px] text-slate-400">يوم</p>
        </div>
      </div>

      <section className="mb-5 rounded-2xl border border-white/10 bg-white/[0.02] p-3">
        <div className="flex gap-1.5">
          <div className="flex flex-col gap-1">
            {WEEKDAYS.map((day, index) => (
              <span key={day} className="h-3.5 w-6 text-[8px] leading-3.5 text-slate-500">
                {SHORT_DAYS[index]}
              </span>
            ))}
          </div>
          <div className="flex flex-1 gap-1">
            {weeks.map((column) => (
              <div key={column[0]?.date ?? Math.random()} className="flex flex-1 flex-col gap-1">
                {Array.from({ length: 7 }).map((_, rowIndex) => {
                  const cell = column[rowIndex]
                  if (!cell) return <span key={rowIndex} className="h-3.5 w-full rounded-[3px]" />
                  return (
                    <span
                      key={cell.date}
                      title={`${cell.date} · ${cell.score}/7`}
                      className={`h-3.5 w-full rounded-[3px] ${cellClass(cell.score, cell.inRange)}`}
                    />
                  )
                })}
              </div>
            ))}
          </div>
        </div>
        <div className="mt-3 flex items-center justify-between px-1">
          <span className="text-[10px] text-slate-500">أقل</span>
          <div className="flex gap-1">
            {['bg-slate-800/60', 'bg-slate-700', 'bg-emerald-900', 'bg-emerald-700', 'bg-emerald-500', 'bg-emerald-400'].map(
              (cls) => (
                <span key={cls} className={`h-2.5 w-2.5 rounded-[2px] ${cls}`} />
              ),
            )}
          </div>
          <span className="text-[10px] text-slate-500">أكتر</span>
        </div>
      </section>

      <section className="mb-4">
        <h2 className="mb-2 px-1 text-[13px] font-semibold text-slate-400">إجماليات</h2>
        <div className="overflow-hidden rounded-2xl border border-white/10">
          <div className="grid grid-cols-3 border-b border-white/10 bg-white/[0.04] px-3 py-2 text-[11px] text-slate-400">
            <span />
            <span className="text-center">الأسبوع</span>
            <span className="text-center">{monthLabel(today).split(' ')[0]}</span>
          </div>
          {[
            { label: 'أيام الجيم', w: `${weekTotals.gym}`, m: `${monthTotals.gym}` },
            { label: 'صلوات', w: `${weekTotals.prayers}`, m: `${monthTotals.prayers}` },
            { label: 'أذكار', w: `${weekTotals.adhkar}`, m: `${monthTotals.adhkar}` },
            { label: 'قرآن', w: `${weekTotals.quran}`, m: `${monthTotals.quran}` },
            { label: 'رواية', w: `${weekTotals.book}`, m: `${monthTotals.book}` },
            {
              label: 'مذاكرة',
              w: formatMinutes(weekTotals.study),
              m: formatMinutes(monthTotals.study),
            },
            { label: 'لعب', w: formatMinutes(weekTotals.play), m: formatMinutes(monthTotals.play) },
            { label: 'أيام كاملة', w: `${weekTotals.goodDays}`, m: `${monthTotals.goodDays}` },
          ].map((row, index) => (
            <div
              key={row.label}
              className={`grid grid-cols-3 items-center px-3 py-2.5 text-[13px] ${
                index % 2 === 0 ? 'bg-white/[0.02]' : ''
              }`}
            >
              <span className="text-slate-400">{row.label}</span>
              <span className="text-center font-semibold tabular-nums text-slate-100">{row.w}</span>
              <span className="text-center font-semibold tabular-nums text-slate-300">{row.m}</span>
            </div>
          ))}
        </div>
      </section>

      <p className="px-1 text-[11px] leading-6 text-slate-500">
        اليوم بيتحسب "كامل" لو عملت 5 من 7: الجيم + الصلوات الخمس + الأذكار. الستريك بيتحسب على الأيام
        الكاملة ورا بعض.
      </p>

      {loading ? <p className="px-1 pt-2 text-[12px] text-slate-500">بنحمل…</p> : null}
    </div>
  )
}

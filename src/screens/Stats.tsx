import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../lib/auth'
import { fetchFriends, fetchLogs, fetchTasks } from '../lib/db'
import type { DailyLog, Profile, Task } from '../lib/types'
import { PRAYERS } from '../lib/types'
import {
  DEFAULT_TZ,
  addDays,
  ar,
  dateInZone,
  formatMinutes,
  monthLabel,
  startOfMonth,
  startOfWeek,
  todayStr,
  weekdayIndex,
} from '../lib/date'
import {
  SCORE_MAX,
  dayScore,
  heatmap,

  missedPrayers,

  sliceRange,
  streaks,
  toMap,
  totals,
  weakestPrayer,
} from '../lib/stats'
import Card from '../components/Card'
import Section from '../components/Section'
import Segmented from '../components/Segmented'

const TZ = DEFAULT_TZ
const WEEK_LABELS = ['سبت', '', 'اتنين', '', 'أربع', '', 'جمعة']
const AR_DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
const SHORT_DAYS = ['حد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة', 'سبت']

function cellClass(score: number, has: boolean): string {
  if (!has) return 'bg-white/[0.035]'
  if (score === 0) return 'bg-white/[0.10]'
  if (score <= 2) return 'bg-gold/20'
  if (score <= 4) return 'bg-gold/40'
  if (score <= 6) return 'bg-gold/65'
  return 'bg-gold'
}

function gymStreak(map: Map<string, DailyLog>, todayIso: string): number {
  let streak = 0
  let day = map.get(todayIso)?.gym ? todayIso : addDays(todayIso, -1)
  while (map.get(day)?.gym) {
    streak += 1
    day = addDays(day, -1)
  }
  return streak
}

function tasksDoneFor(tasks: Task[], who: string, from: string, to: string): number {
  return tasks.filter((task) => {
    if (!task.done || !task.done_at) return false
    const day = dateInZone(new Date(task.done_at), TZ)
    if (day < from || day > to) return false
    if (task.is_private) return task.created_by === who
    return task.assignee === who || (!task.assignee && task.created_by === who)
  }).length
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card className="px-4 py-3.5">
      <p className="text-[10.5px] text-muted">{label}</p>
      <p className="mt-1.5 font-display text-[26px] leading-none text-cream">{value}</p>
      {hint ? <p className="mt-1 text-[10px] text-muted/70">{hint}</p> : null}
    </Card>
  )
}

function Delta({ now, before }: { now: number; before: number }) {
  const diff = now - before
  if (diff === 0) return <span className="text-[10px] text-muted/60">زي الأسبوع اللي فات</span>
  const up = diff > 0
  return (
    <span className={`text-[10px] ${up ? 'text-mint' : 'text-rose/80'}`}>
      {up ? '▲' : '▼'} {ar(Math.abs(diff))}
    </span>
  )
}

export default function Stats() {
  const { user } = useAuth()
  const today = todayStr(TZ)

  const [logs, setLogs] = useState<DailyLog[]>([])
  const [partnerLogs, setPartnerLogs] = useState<DailyLog[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [partner, setPartner] = useState<Profile | null>(null)
  const [friends, setFriends] = useState<Profile[]>([])
  const [period, setPeriod] = useState<'week' | 'month'>('week')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    let alive = true
    Promise.all([
      fetchLogs(user.id, addDays(today, -180), today),
      fetchFriends(user.id).catch(() => [] as Profile[]),
      fetchTasks().catch(() => [] as Task[]),
    ])
      .then(async ([myLogs, list, allTasks]) => {
        if (!alive) return
        setLogs(myLogs)
        setTasks(allTasks)
        setFriends(list)
        let stored: string | null = null
        try {
          stored = window.localStorage.getItem('habit:friend')
        } catch {
          stored = null
        }
        const other = list.find((p) => p.id === stored) ?? list[0] ?? null
        setPartner(other)
        if (other) {
          const theirs = await fetchLogs(other.id, addDays(today, -180), today)
          if (alive) setPartnerLogs(theirs)
        }
        if (alive) setLoading(false)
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
  async function pickFriend(person: Profile) {
    setPartner(person)
    setPartnerLogs([])
    try {
      window.localStorage.setItem('habit:friend', person.id)
    } catch {
      /* private mode */
    }
    const theirs = await fetchLogs(person.id, addDays(today, -180), today).catch(() => [] as DailyLog[])
    setPartnerLogs(theirs)
  }

  const theirMap = useMemo(() => toMap(partnerLogs), [partnerLogs])

  const { current, best } = useMemo(() => streaks(map, today), [map, today])
  const weeks = useMemo(() => heatmap(today, 13, map), [map, today])
  const weak = useMemo(() => weakestPrayer(logs), [logs])
  const missed = useMemo(() => missedPrayers(logs, today), [logs, today])
  const gymRun = useMemo(() => gymStreak(map, today), [map, today])

  const weekStart = startOfWeek(today)
  const lastWeekStart = addDays(weekStart, -7)
  const weekTotals = useMemo(() => totals(sliceRange(logs, weekStart, today)), [logs, weekStart, today])
  const lastWeekTotals = useMemo(
    () => totals(sliceRange(logs, lastWeekStart, addDays(weekStart, -1))),
    [logs, lastWeekStart, weekStart],
  )
  const monthTotals = useMemo(
    () => totals(sliceRange(logs, startOfMonth(today), today)),
    [logs, today],
  )

  const last30 = useMemo(() => sliceRange(logs, addDays(today, -29), today), [logs, today])

  const prayerRows = PRAYERS.map((prayer) => {
    const done = last30.filter((log) => log[prayer.key]).length
    return { key: prayer.key, label: prayer.label, pct: last30.length ? Math.round((done / last30.length) * 100) : 0 }
  })

  const last7 = useMemo(
    () => Array.from({ length: 7 }).map((_, index) => addDays(today, index - 6)),
    [today],
  )
  const weekBars = last7.map((day) => ({
    day,
    mine: dayScore(map.get(day)),
    theirs: dayScore(theirMap.get(day)),
  }))

  const weekdayAvg = useMemo(() => {
    const buckets = AR_DAYS.map(() => ({ total: 0, count: 0 }))
    for (const log of logs) {
      const index = weekdayIndex(log.log_date)
      buckets[index].total += dayScore(log)
      buckets[index].count += 1
    }
    return buckets.map((bucket, index) => ({
      label: SHORT_DAYS[index],
      avg: bucket.count ? bucket.total / bucket.count : 0,
    }))
  }, [logs])

  const bestWeekday = weekdayAvg.reduce((acc, item) => (item.avg > acc.avg ? item : acc), weekdayAvg[0])
  const worstWeekday = weekdayAvg.reduce((acc, item) => (item.avg < acc.avg ? item : acc), weekdayAvg[0])

  const tasksWeek = user ? tasksDoneFor(tasks, user.id, weekStart, today) : 0
  const tasksLastWeek = user
    ? tasksDoneFor(tasks, user.id, lastWeekStart, addDays(weekStart, -1))
    : 0
  const tasksMonth = user ? tasksDoneFor(tasks, user.id, startOfMonth(today), today) : 0

  const periodFrom = period === 'week' ? weekStart : startOfMonth(today)
  const myPeriod = sliceRange(logs, periodFrom, today)
  const theirPeriod = sliceRange(partnerLogs, periodFrom, today)
  const myTotals = totals(myPeriod)
  const theirTotals = totals(theirPeriod)
  const rows = [
    { label: 'صلوات', mine: myTotals.prayers, theirs: theirTotals.prayers, minutes: false },
    { label: 'أيام الجيم', mine: myTotals.gym, theirs: theirTotals.gym, minutes: false },
    { label: 'صفحات قرآن', mine: myTotals.quran, theirs: theirTotals.quran, minutes: false },
    { label: 'مذاكرة', mine: myTotals.study, theirs: theirTotals.study, minutes: true },
    { label: 'لعب', mine: myTotals.play, theirs: theirTotals.play, minutes: true },
  ]
  const myName = user?.id && partner ? 'أنا' : 'أنا'
  const theirName = partner?.display_name?.trim() || 'صاحبك'

  return (
    <div>
      <header className="mb-5 px-1 pt-1">
        <h1 className="font-display text-[27px] leading-none text-cream lg:text-[31px]">الأرقام</h1>
        <p className="mt-2 text-[11px] text-muted">{monthLabel(today)} · بتتحسب لوحدها من اللي بتسجله</p>
      </header>

      {error ? <p className="mb-4 px-1 text-[12px] text-rose">{error}</p> : null}

      <div className="mb-6 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Tile label="ستريك دلوقتي" value={`${ar(current)} يوم`} hint={current > 0 ? 'كمّل' : 'ابدأ النهارده'} />
        <Tile label="أطول ستريك" value={`${ar(best)} يوم`} />
        <Tile label="ستريك الجيم" value={`${ar(gymRun)} يوم`} />
        <Tile label="أيام متسجلة" value={ar(map.size)} hint="من أول ما بدأت" />
      </div>

      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-10">
        <Section title="الصلوات" className="lg:col-start-1">
          <Card className="px-4 py-4">
            <div className="space-y-3">
              {prayerRows.map((row) => (
                <div key={row.key}>
                  <div className="flex items-baseline justify-between">
                    <span className="text-[11.5px] text-muted">{row.label}</span>
                    <span className="tabular text-[11px] text-cream/85">{ar(row.pct)}٪</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.05]">
                    <div
                      className={`h-full rounded-full ${row.pct >= 80 ? 'bg-mint' : row.pct >= 50 ? 'bg-gold/80' : 'bg-rose/60'}`}
                      style={{ width: `${Math.max(2, row.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-[10.5px] text-muted">
              <span>أضعف صلاة: {weak ? `${weak.label} (${ar(weak.pct)}٪)` : '—'}</span>
              <span>فاتت من غير تعليم: <span className="tabular text-cream/85">{ar(missed)}</span></span>
            </div>
          </Card>
        </Section>

        <Section title="الورد" className="lg:col-start-2">
          <Card className="px-4 py-4">
            <div className="flex items-end justify-between gap-1.5">
              {[0, 1, 2, 3, 4, 5, 6, 7].map((offset) => {
                const from = addDays(weekStart, -7 * (7 - offset))
                const to = addDays(from, 6)
                const sum = sliceRange(logs, from, to).reduce((acc, log) => acc + (log.quran_pages ?? 0), 0)
                return (
                  <div key={offset} className="flex flex-1 flex-col items-center gap-1.5">
                    <div className="flex h-16 w-full items-end justify-center">
                      <span
                        className="w-2.5 rounded-t-[3px] bg-gold/85"
                        style={{ height: `${Math.max(3, Math.min(100, (sum / 120) * 100))}%` }}
                        title={`${sum}`}
                      />
                    </div>
                    <span className="text-[8.5px] text-muted/70">{offset === 7 ? 'دلوقتي' : `-${8 - offset}`}</span>
                  </div>
                )
              })}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[10.5px] text-muted">
              <span>صفحات قرآن الأسبوع: <span className="tabular text-cream/85">{ar(weekTotals.quran)}</span></span>
              <span>الكتاب: <span className="tabular text-cream/85">{ar(weekTotals.book)}</span></span>
            </div>
          </Card>
        </Section>

        <Section title="الوقت" className="lg:col-start-1">
          <Card className="px-4 py-4">
            <div className="flex items-end justify-between gap-2">
              {weekBars.map((bar) => {
                const study = map.get(bar.day)?.study_minutes ?? 0
                const play = map.get(bar.day)?.play_minutes ?? 0
                const max = Math.max(study, play, 60)
                return (
                  <div key={bar.day} className="flex flex-1 flex-col items-center gap-1.5">
                    <div className="flex h-16 w-full items-end justify-center gap-1">
                      <span
                        className="w-2 rounded-t-[3px] bg-gold/85"
                        style={{ height: `${Math.max(3, (study / max) * 100)}%` }}
                        title={`مذاكرة ${study}`}
                      />
                      <span
                        className="w-2 rounded-t-[3px] bg-mint/80"
                        style={{ height: `${Math.max(3, (play / max) * 100)}%` }}
                        title={`لعب ${play}`}
                      />
                    </div>
                    <span className="text-[8.5px] text-muted/70">{SHORT_DAYS[weekdayIndex(bar.day)]}</span>
                  </div>
                )
              })}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[10.5px] text-muted">
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-3 rounded-full bg-gold/85" /> مذاكرة {formatMinutes(weekTotals.study)}
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-1.5 w-3 rounded-full bg-mint/80" /> لعب {formatMinutes(weekTotals.play)}
              </span>
            </div>
          </Card>
        </Section>

        <Section title="المهام" className="lg:col-start-2">
          <Card className="divide-y divide-line px-4">
            {[
              { label: 'خلصتها الأسبوع ده', value: tasksWeek, before: tasksLastWeek },
              { label: 'الشهر ده', value: tasksMonth },
              { label: 'أيام كاملة (٥ من ٧)', value: weekTotals.goodDays },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between py-3">
                <span className="text-[12px] text-muted">{row.label}</span>
                <span className="flex items-center gap-2">
                  <span className="tabular text-[13px] text-cream">{ar(row.value)}</span>
                  {typeof row.before === 'number' ? <Delta now={row.value} before={row.before} /> : null}
                </span>
              </div>
            ))}
          </Card>
        </Section>

        <Section title="أحسن وأوحش يوم" className="lg:col-start-1">
          <Card className="px-4 py-4">
            <div className="flex items-end justify-between gap-1.5">
              {weekdayAvg.map((item) => (
                <div key={item.label} className="flex flex-1 flex-col items-center gap-1.5">
                  <div className="flex h-14 w-full items-end justify-center">
                    <span
                      className={`w-2.5 rounded-t-[3px] ${
                        item.label === bestWeekday.label ? 'bg-gold' : 'bg-white/[0.12]'
                      }`}
                      style={{ height: `${Math.max(3, (item.avg / SCORE_MAX) * 100)}%` }}
                    />
                  </div>
                  <span className="text-[8.5px] text-muted/70">{item.label}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 border-t border-line pt-3 text-[10.5px] text-muted">
              أحسن يوم <span className="text-gold">{bestWeekday.label}</span> · أوحش يوم{' '}
              <span className="text-rose/80">{worstWeekday.label}</span>
            </p>
          </Card>
        </Section>

        <Section title="الأسبوع ده مقابل اللي فات" className="lg:col-start-2">
          <Card className="divide-y divide-line px-4">
            {[
              { label: 'صلوات', now: weekTotals.prayers, before: lastWeekTotals.prayers },
              { label: 'أيام الجيم', now: weekTotals.gym, before: lastWeekTotals.gym },
              { label: 'صفحات قرآن', now: weekTotals.quran, before: lastWeekTotals.quran },
              { label: 'صفحات كتاب', now: weekTotals.book, before: lastWeekTotals.book },
              { label: 'مذاكرة (دقيقة)', now: weekTotals.study, before: lastWeekTotals.study },
              { label: 'لعب (دقيقة)', now: weekTotals.play, before: lastWeekTotals.play },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between py-2.5">
                <span className="text-[12px] text-muted">{row.label}</span>
                <span className="flex items-center gap-2.5">
                  <span className="tabular text-[12.5px] text-cream">{ar(row.now)}</span>
                  <span className="tabular text-[10.5px] text-muted/60">{ar(row.before)}</span>
                  <Delta now={row.now} before={row.before} />
                </span>
              </div>
            ))}
          </Card>
        </Section>

        <Section title="الشهر" className="lg:col-start-1">
          <Card className="divide-y divide-line px-4">
            {[
              { label: 'صلوات', value: ar(monthTotals.prayers) },
              { label: 'أيام الجيم', value: ar(monthTotals.gym) },
              { label: 'أذكار', value: ar(monthTotals.adhkar) },
              { label: 'صفحات قرآن', value: ar(monthTotals.quran) },
              { label: 'صفحات كتاب', value: ar(monthTotals.book) },
              { label: 'مذاكرة', value: formatMinutes(monthTotals.study) },
              { label: 'لعب', value: formatMinutes(monthTotals.play) },
            ].map((row) => (
              <div key={row.label} className="flex items-center justify-between py-2.5">
                <span className="text-[12px] text-muted">{row.label}</span>
                <span className="tabular text-[12.5px] text-cream">{row.value}</span>
              </div>
            ))}
          </Card>
        </Section>

        {partner ? (
          <Section title={`أنا و${theirName}`} className="lg:col-start-2">
            <Card className="px-4 py-4">
              {friends.length > 1 ? (
                <div className="mb-3 flex flex-wrap gap-1.5">
                  {friends.map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => void pickFriend(person)}
                      className={`rounded-full border px-3 py-1.5 text-[11px] ${
                        partner?.id === person.id
                          ? 'border-gold/40 bg-gold/10 text-gold'
                          : 'border-line text-muted'
                      }`}
                    >
                      {person.display_name?.trim() || 'صاحب'}
                    </button>
                  ))}
                </div>
              ) : null}
              <Segmented
                className="mb-3 lg:max-w-[260px]"
                label="الفترة"
                value={period}
                onChange={setPeriod}
                options={[
                  { value: 'week', label: 'الأسبوع' },
                  { value: 'month', label: 'الشهر' },
                ]}
              />
              <div className="space-y-2.5">
                {rows.map((row) => {
                  const fmt = (value: number) => (row.minutes ? formatMinutes(value) : ar(value))
                  return (
                    <div key={row.label} className="flex items-center justify-between">
                      <span className="text-[11.5px] text-muted">{row.label}</span>
                      <span className="flex items-center gap-2 text-[11.5px]">
                        <span className={row.mine > row.theirs ? 'text-gold' : 'text-cream/80'}>
                          {fmt(row.mine)}
                        </span>
                        <span className="text-muted/40">·</span>
                        <span className={row.theirs > row.mine ? 'text-mint' : 'text-cream/80'}>
                          {fmt(row.theirs)}
                        </span>
                      </span>
                    </div>
                  )
                })}
              </div>
              <p className="mt-3 border-t border-line pt-3 text-[10px] text-muted/70">
                {myName} في الأول · {theirName} في الآخر
              </p>
            </Card>
          </Section>
        ) : null}

        <Section title="آخر ١٣ أسبوع" className="lg:col-span-2">
          <Card className="px-3 py-4 lg:max-w-[620px]">
            <div className="flex gap-1.5">
              <div className="flex flex-col gap-1">
                {WEEK_LABELS.map((label, index) => (
                  <span key={index} className="h-3.5 w-7 text-[8px] leading-3 text-muted/70">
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
      </div>

      <p className="px-1 pb-2 text-[10.5px] leading-6 text-muted">
        كل رقم هنا جاي من اللي بتسجله في النهارده ومن المؤقت — مفيش حاجة بتتكتب هنا بإيدك.
      </p>

      {loading ? <p className="px-1 text-[12px] text-muted">بنحمل…</p> : null}
    </div>
  )
}

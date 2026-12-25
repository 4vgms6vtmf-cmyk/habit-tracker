import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../lib/auth'
import { createInvite, fetchLogs, fetchOpenInvite, fetchProfiles, fetchTasks } from '../lib/db'
import type { DailyLog, Profile, Task } from '../lib/types'
import {
  DEFAULT_TZ,
  addDays,
  ar,
  dateInZone,
  formatMinutes,
  monthLabel,
  prettyDate,
  startOfMonth,
  todayStr,
  weekdayIndex,
} from '../lib/date'
import { SCORE_MAX, dayScore, prayersDone, sliceRange, toMap, totals, weekRange } from '../lib/stats'
import Card from '../components/Card'
import InviteCard from '../components/InviteCard'
import Section from '../components/Section'
import Segmented from '../components/Segmented'

const TZ = DEFAULT_TZ
const SHORT_DAYS = ['حد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة', 'سبت']

function buildLink(code: string): string {
  const { origin, pathname } = window.location
  return `${origin}${pathname}#/join/${code}`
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

export default function Us() {
  const { user } = useAuth()
  const today = todayStr(TZ)
  const week = weekRange(today)
  const monthFrom = startOfMonth(today)
  const from = week.from < monthFrom ? week.from : monthFrom

  const [me, setMe] = useState<Profile | null>(null)
  const [partner, setPartner] = useState<Profile | null>(null)
  const [myLogs, setMyLogs] = useState<DailyLog[]>([])
  const [theirLogs, setTheirLogs] = useState<DailyLog[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [period, setPeriod] = useState<'week' | 'month'>('week')
  const [link, setLink] = useState<string | null>(null)
  const [inviteBusy, setInviteBusy] = useState(false)
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [inviteDetail, setInviteDetail] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!user) return
    let alive = true
    ;(async () => {
      const profiles = await fetchProfiles()
      const mine = profiles.find((p) => p.id === user.id) ?? null
      const other = profiles.find((p) => p.id !== user.id) ?? null
      if (!alive) return
      setMe(mine)
      setPartner(other)

      const [a, b, t] = await Promise.all([
        fetchLogs(user.id, from, today),
        other ? fetchLogs(other.id, from, today) : Promise.resolve([] as DailyLog[]),
        fetchTasks().catch(() => [] as Task[]),
      ])
      if (!alive) return
      setMyLogs(a)
      setTheirLogs(b)
      setTasks(t)

      if (!other) {
        const code = await fetchOpenInvite()
        if (alive && code) setLink(buildLink(code))
      }
      if (alive) setLoading(false)
    })().catch(() => {
      if (alive) setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [user, from, today])

  async function makeInvite() {
    setInviteBusy(true)
    setInviteError(null)
    setInviteDetail(null)
    try {
      const code = await createInvite()
      setLink(buildLink(code))
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'مش قادر أعمل لينك')
      setInviteDetail(err instanceof Error ? (err as Error & { detail?: string }).detail ?? null : null)
    } finally {
      setInviteBusy(false)
    }
  }

  const myName = me?.display_name?.trim() || 'أنا'
  const theirName = partner?.display_name?.trim() || 'صاحبك'

  const periodFrom = period === 'week' ? week.from : monthFrom
  const myPeriod = useMemo(() => sliceRange(myLogs, periodFrom, today), [myLogs, periodFrom, today])
  const theirPeriod = useMemo(
    () => sliceRange(theirLogs, periodFrom, today),
    [theirLogs, periodFrom, today],
  )

  const myTotals = totals(myPeriod)
  const theirTotals = totals(theirPeriod)
  const myTasksDone = user ? tasksDoneFor(tasks, user.id, periodFrom, today) : 0
  const theirTasksDone = partner ? tasksDoneFor(tasks, partner.id, periodFrom, today) : 0

  const rows = [
    { label: 'صلوات', mine: myTotals.prayers, theirs: theirTotals.prayers, minutes: false },
    { label: 'أيام الجيم', mine: myTotals.gym, theirs: theirTotals.gym, minutes: false },
    { label: 'صفحات قرآن', mine: myTotals.quran, theirs: theirTotals.quran, minutes: false },
    { label: 'مذاكرة', mine: myTotals.study, theirs: theirTotals.study, minutes: true },
    { label: 'لعب', mine: myTotals.play, theirs: theirTotals.play, minutes: true },
    { label: 'مهام خلصت', mine: myTasksDone, theirs: theirTasksDone, minutes: false },
  ]

  const myWins = rows.filter((row) => row.mine > row.theirs).length
  const theirWins = rows.filter((row) => row.theirs > row.mine).length
  const ties = rows.length - myWins - theirWins

  const last7 = Array.from({ length: 7 }).map((_, index) => addDays(today, index - 6))
  const myMap = useMemo(() => toMap(myLogs), [myLogs])
  const theirMap = useMemo(() => toMap(theirLogs), [theirLogs])

  const myToday = myLogs.find((log) => log.log_date === today) ?? null
  const theirToday = theirLogs.find((log) => log.log_date === today) ?? null

  if (!partner && !loading) {
    return (
      <div>
        <header className="mb-5 px-1 pt-1">
          <h1 className="font-display text-[27px] leading-none text-cream lg:text-[31px]">إحنا</h1>
          <p className="mt-2 text-[11px] text-muted">{prettyDate(today)}</p>
        </header>
        <InviteCard
          link={link}
          busy={inviteBusy}
          error={inviteError}
          detail={inviteDetail}
          onCreate={() => void makeInvite()}
        />
        <p className="mt-4 px-1 text-[11px] leading-6 text-muted">
          لما صاحبك يدخل من اللينك، هيظهر هنا جنبك: مين صلى إيه، مين راح الجيم، ومين قرأ أكتر.
        </p>
      </div>
    )
  }

  return (
    <div>
      <header className="mb-5 px-1 pt-1">
        <h1 className="font-display text-[27px] leading-none text-cream lg:text-[31px]">إحنا</h1>
        <p className="mt-2 text-[11px] text-muted">{prettyDate(today)}</p>
      </header>

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,400px)] lg:items-start lg:gap-x-10">
      <div className="mb-6 flex gap-2.5 lg:col-start-1 lg:row-start-1">
        {[
          { name: myName, log: myToday, mine: true },
          { name: theirName, log: theirToday, mine: false },
        ].map((person) => (
          <Card key={person.name} className={`flex-1 p-4 ${person.mine ? 'border-gold/25' : ''}`}>
            <p className="truncate text-[12px] text-muted">{person.name}</p>
            <p className="mt-2 flex items-baseline gap-1">
              <span className="font-display text-[30px] leading-none text-cream">
                {ar(dayScore(person.log))}
              </span>
              <span className="text-[11px] text-muted">من {ar(SCORE_MAX)}</span>
            </p>
            <p className="mt-1.5 text-[10.5px] text-muted">{ar(prayersDone(person.log))} من ٥ صلوات</p>
          </Card>
        ))}
      </div>

      <Section title="المقارنة" className="lg:col-start-1 lg:row-start-2">
        <Segmented
          className="lg:max-w-[320px]"
          label="الفترة"
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'week', label: 'الأسبوع' },
            { value: 'month', label: 'الشهر' },
          ]}
        />

        <Card className="mt-3 p-4">
          <p className="text-[12.5px] leading-7 text-cream">
            {period === 'week' ? 'الأسبوع ده' : monthLabel(today)}: {myName} متقدم في {ar(myWins)} ·{' '}
            {theirName} في {ar(theirWins)}
            {ties > 0 ? ` · متعادل في ${ar(ties)}` : ''}
          </p>
          <p className="mt-1 text-[10.5px] text-muted">أرقام للاطلاع، مش للتنافس.</p>
        </Card>

        <div className="mt-4 space-y-4 px-1">
          {rows.map((row) => {
            const max = Math.max(row.mine, row.theirs, 1)
            const fmt = (value: number) => (row.minutes ? formatMinutes(value) : ar(value))
            const leader = row.mine > row.theirs ? 'mine' : row.theirs > row.mine ? 'theirs' : 'tie'
            return (
              <div key={row.label}>
                <div className="mb-1.5 flex items-baseline justify-between">
                  <span className="text-[11px] text-muted">{row.label}</span>
                  <span className="tabular text-[11px]">
                    <span className={leader === 'mine' ? 'text-gold' : 'text-cream'}>{fmt(row.mine)}</span>
                    <span className="mx-1 text-muted/50">·</span>
                    <span className={leader === 'theirs' ? 'text-mint' : 'text-cream/80'}>
                      {fmt(row.theirs)}
                    </span>
                  </span>
                </div>
                <div className="flex gap-1.5">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                    <div
                      className="h-full rounded-full bg-gold transition-all"
                      style={{ width: `${Math.round((row.mine / max) * 100)}%` }}
                    />
                  </div>
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                    <div
                      className="h-full rounded-full bg-mint transition-all"
                      style={{ width: `${Math.round((row.theirs / max) * 100)}%` }}
                    />
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </Section>

      <Section title="آخر ٧ أيام" className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <Card className="px-4 py-4">
          <div className="flex items-end justify-between gap-1.5">
            {last7.map((day) => {
              const mine = dayScore(myMap.get(day))
              const theirs = dayScore(theirMap.get(day))
              return (
                <div key={day} className="flex flex-1 flex-col items-center gap-1.5">
                  <div className="flex h-14 w-full items-end justify-center gap-0.5 lg:h-24">
                    <span
                      className="w-1.5 rounded-t-[2px] bg-gold"
                      style={{ height: `${Math.max(3, (mine / SCORE_MAX) * 100)}%` }}
                      title={`${myName}: ${mine}`}
                    />
                    <span
                      className="w-1.5 rounded-t-[2px] bg-mint"
                      style={{ height: `${Math.max(3, (theirs / SCORE_MAX) * 100)}%` }}
                      title={`${theirName}: ${theirs}`}
                    />
                  </div>
                  <span className="text-[8.5px] text-muted">{SHORT_DAYS[weekdayIndex(day)]}</span>
                </div>
              )
            })}
          </div>
          <div className="mt-3 flex items-center gap-4 text-[10px] text-muted">
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-3 rounded-full bg-gold" />
              {myName}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-3 rounded-full bg-mint" />
              {theirName}
            </span>
          </div>
        </Card>
      </Section>
      </div>
    </div>
  )
}

import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../lib/auth'
import {
  createChallenge,
  createInvite,
  deleteChallenge,
  fetchChallenges,
  fetchFriends,
  fetchInvites,
  fetchLogs,
  fetchOpenInvite,
  fetchProfiles,
  fetchTasks,
  respondChallenge,
  revokeInvite,
} from '../lib/db'
import type { InviteLink } from '../lib/db'
import type { Challenge, DailyLog, Profile, Task } from '../lib/types'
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
import Icon from '../components/Icon'
import InviteCard from '../components/InviteCard'
import Section from '../components/Section'
import Segmented from '../components/Segmented'

const TZ = DEFAULT_TZ
const SHORT_DAYS = ['حد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة', 'سبت']
const METRICS: { key: Challenge['metric']; label: string }[] = [
  { key: 'study', label: 'مذاكرة' },
  { key: 'quran', label: 'قرآن' },
  { key: 'gym', label: 'جيم' },
  { key: 'prayers', label: 'صلوات' },
]
const DURATIONS = [3, 7, 14, 30]

function metricValue(logs: DailyLog[], metric: Challenge['metric']): number {
  if (metric === 'study') return logs.reduce((acc, log) => acc + (log.study_minutes ?? 0), 0)
  if (metric === 'quran') return logs.reduce((acc, log) => acc + (log.quran_pages ?? 0), 0)
  if (metric === 'gym') return logs.filter((log) => log.gym).length
  return logs.reduce((acc, log) => acc + prayersDone(log), 0)
}

function metricLabel(metric: Challenge['metric']): string {
  return METRICS.find((item) => item.key === metric)?.label ?? metric
}

function metricText(metric: Challenge['metric'], value: number): string {
  return metric === 'study' ? formatMinutes(value) : ar(value)
}

const TARGET_UNITS: Record<Challenge['metric'], { unit: string; hours?: boolean }> = {
  study: { unit: 'ساعة', hours: true },
  quran: { unit: 'صفحة' },
  gym: { unit: 'يوم' },
  prayers: { unit: 'صلاة' },
}

/** the target is stored in the same unit the metric is measured in */
function targetValue(metric: Challenge['metric'], raw: string): number {
  const number = Number(raw.replace(/[^0-9]/g, ''))
  if (!number) return 0
  return metric === 'study' ? number * 60 : number
}

function targetText(challenge: Challenge): string {
  const units = TARGET_UNITS[challenge.metric]
  if (!challenge.target) return ''
  const value = units.hours ? challenge.target / 60 : challenge.target
  return `${ar(value)} ${units.unit}`
}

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
  const logFrom = addDays(today, -90)

  const [me, setMe] = useState<Profile | null>(null)
  const [friends, setFriends] = useState<Profile[]>([])
  const [partner, setPartner] = useState<Profile | null>(null)
  const [myLogs, setMyLogs] = useState<DailyLog[]>([])
  const [theirLogs, setTheirLogs] = useState<DailyLog[]>([])
  const [friendLogs, setFriendLogs] = useState<Record<string, DailyLog[]>>({})
  const [tasks, setTasks] = useState<Task[]>([])
  const [challenges, setChallenges] = useState<Challenge[]>([])
  const [invites, setInvites] = useState<InviteLink[]>([])
  const [period, setPeriod] = useState<'week' | 'month'>('week')
  const [link, setLink] = useState<string | null>(null)
  const [inviteBusy, setInviteBusy] = useState(false)
  const [inviteError, setInviteError] = useState<string | null>(null)
  const [inviteDetail, setInviteDetail] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [newOpen, setNewOpen] = useState(false)
  const [newMetric, setNewMetric] = useState<Challenge['metric']>('study')
  const [newDays, setNewDays] = useState(7)
  const [newTarget, setNewTarget] = useState('')
  const [challengeBusy, setChallengeBusy] = useState(false)
  const [challengeError, setChallengeError] = useState<string | null>(null)

  useEffect(() => {
    if (!user) return
    let alive = true
    ;(async () => {
      const profiles = await fetchProfiles()
      const mine = profiles.find((p) => p.id === user.id) ?? null
      const list = await fetchFriends(user.id).catch(() => [] as Profile[])
      let stored: string | null = null
      try {
        stored = window.localStorage.getItem('habit:friend')
      } catch {
        stored = null
      }
      const other = list.find((person) => person.id === stored) ?? list[0] ?? null
      if (!alive) return
      setMe(mine)
      setFriends(list)
      setPartner(other)
      const [a, all, t, c] = await Promise.all([
        fetchLogs(user.id, logFrom, today),
        Promise.all(list.map((person) => fetchLogs(person.id, logFrom, today).catch(() => [] as DailyLog[]))),
        fetchTasks().catch(() => [] as Task[]),
        fetchChallenges().catch(() => [] as Challenge[]),
      ])
      fetchInvites()
        .then((rows) => {
          if (alive) setInvites(rows)
        })
        .catch(() => undefined)
      if (!alive) return
      const byFriend: Record<string, DailyLog[]> = {}
      list.forEach((person, index) => {
        byFriend[person.id] = all[index] ?? []
      })
      setFriendLogs(byFriend)
      setMyLogs(a)
      setTheirLogs(other ? byFriend[other.id] ?? [] : [])
      setTasks(t)
      setChallenges(c)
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
  }, [user, logFrom, today])

  function pickFriend(person: Profile) {
    setPartner(person)
    setTheirLogs(friendLogs[person.id] ?? [])
    try {
      window.localStorage.setItem('habit:friend', person.id)
    } catch {
      /* private mode */
    }
  }

  async function dropInvite(code: string) {
    setInvites((prev) => prev.filter((row) => row.code !== code))
    try {
      await revokeInvite(code)
    } catch {
      setInvites(await fetchInvites().catch(() => []))
    }
  }

  async function makeInvite() {
    setInviteBusy(true)
    setInviteError(null)
    setInviteDetail(null)
    try {
      const code = await createInvite()
      setLink(buildLink(code))
      setInvites(await fetchInvites().catch(() => []))
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : 'مش قادر أعمل لينك')
      setInviteDetail(err instanceof Error ? (err as Error & { detail?: string }).detail ?? null : null)
    } finally {
      setInviteBusy(false)
    }
  }

  async function sendChallenge() {
    if (!partner) return
    setChallengeBusy(true)
    setChallengeError(null)
    try {
      await createChallenge({
        opponentId: partner.id,
        metric: newMetric,
        days: newDays,
        target: targetValue(newMetric, newTarget),
        startsOn: today,
        endsOn: addDays(today, newDays - 1),
      })
      setChallenges(await fetchChallenges())
      setNewOpen(false)
      setNewTarget('')
    } catch (err) {
      setChallengeError(err instanceof Error ? err.message : 'مش قادر أبعت التحدي')
    } finally {
      setChallengeBusy(false)
    }
  }

  async function answer(challenge: Challenge, accept: boolean) {
    setChallengeBusy(true)
    setChallengeError(null)
    try {
      await respondChallenge(challenge.id, accept)
      setChallenges(await fetchChallenges())
    } catch (err) {
      setChallengeError(err instanceof Error ? err.message : 'حصلت مشكلة')
    } finally {
      setChallengeBusy(false)
    }
  }

  async function dropChallenge(challenge: Challenge) {
    setChallenges((prev) => prev.filter((item) => item.id !== challenge.id))
    try {
      await deleteChallenge(challenge.id)
    } catch {
      setChallenges(await fetchChallenges().catch(() => []))
    }
  }

  const myName = me?.display_name?.trim() || 'أنا'
  const theirName = partner?.display_name?.trim() || 'صاحبك'
  const myId = user?.id ?? ''

  const periodFrom = period === 'week' ? week.from : monthFrom
  const myPeriod = useMemo(() => sliceRange(myLogs, periodFrom, today), [myLogs, periodFrom, today])
  const theirPeriod = useMemo(() => sliceRange(theirLogs, periodFrom, today), [theirLogs, periodFrom, today])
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
  const myPoints = myPeriod.reduce((acc, log) => acc + dayScore(log), 0)
  const theirPoints = theirPeriod.reduce((acc, log) => acc + dayScore(log), 0)
  const margin = Math.abs(myPoints - theirPoints)
  const share = myPoints + theirPoints > 0 ? Math.round((myPoints / (myPoints + theirPoints)) * 100) : 50
  const leader = myPoints === theirPoints ? 'tie' : myPoints > theirPoints ? 'me' : 'them'
  const leaderName = leader === 'me' ? myName : theirName

  const last7 = Array.from({ length: 7 }).map((_, index) => addDays(today, index - 6))
  const myMap = useMemo(() => toMap(myLogs), [myLogs])
  const theirMap = useMemo(() => toMap(theirLogs), [theirLogs])
  const myToday = myLogs.find((log) => log.log_date === today) ?? null
  const theirToday = theirLogs.find((log) => log.log_date === today) ?? null

  const incoming = challenges.filter((c) => c.status === 'pending' && c.opponent_id === myId)
  const outgoing = challenges.filter((c) => c.status === 'pending' && c.created_by === myId)
  const running = challenges.filter((c) => c.status === 'active' && c.ends_on >= today)
  const finished = challenges.filter((c) => c.status === 'active' && c.ends_on < today).slice(0, 4)

  function challengeValues(challenge: Challenge) {
    const to = challenge.ends_on < today ? challenge.ends_on : today
    return {
      mine: metricValue(sliceRange(myLogs, challenge.starts_on, to), challenge.metric),
      theirs: metricValue(sliceRange(theirLogs, challenge.starts_on, to), challenge.metric),
    }
  }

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
        <p className="mt-2 text-[11px] text-muted">
          {prettyDate(today)} · {period === 'week' ? 'الأسبوع ده' : monthLabel(today)}
        </p>
      </header>

      {friends.length > 0 ? (
        <div className="mb-5 flex items-center gap-1.5 overflow-x-auto px-1 pb-1">
          {friends.map((person) => (
            <button
              key={person.id}
              type="button"
              onClick={() => pickFriend(person)}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-[11px] transition-colors ${
                partner?.id === person.id
                  ? 'border-gold/40 bg-gold/10 text-gold'
                  : 'border-line text-muted'
              }`}
            >
              {person.display_name?.trim() || 'صاحب'}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void makeInvite()}
            disabled={inviteBusy}
            className="shrink-0 rounded-full border border-dashed border-line px-3 py-1.5 text-[11px] text-muted disabled:opacity-40"
          >
            + صاحب جديد
          </button>
        </div>
      ) : null}

      {link ? (
        <div className="mb-5">
          <InviteCard
            link={link}
            busy={inviteBusy}
            error={inviteError}
            detail={inviteDetail}
            onCreate={() => void makeInvite()}
          />
        </div>
      ) : null}

      {invites.length > 0 ? (
        <Section title="لينكات الأصحاب">
          <Card className="px-4 py-1">
            {invites.map((row) => {
              const pending = !row.used_at
              return (
                <div
                  key={row.code}
                  className="flex items-center justify-between gap-3 border-b border-line/60 py-2.5 last:border-0"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[12px] text-cream">{row.code}</p>
                    <p className="mt-0.5 text-[9.5px] text-muted/70">
                      {pending ? 'لسه محدش دخل منه' : 'اتستخدم — الشخص بقى من أصحابك'}
                    </p>
                  </div>
                  {pending ? (
                    <button
                      type="button"
                      onClick={() => void dropInvite(row.code)}
                      className="shrink-0 rounded-full border border-line px-3 py-1.5 text-[10px] text-muted"
                    >
                      إلغاء
                    </button>
                  ) : (
                    <span className="shrink-0 text-[9.5px] text-mint">تم</span>
                  )}
                </div>
              )
            })}
          </Card>
        </Section>
      ) : null}

      <div className="lg:grid lg:grid-cols-2 lg:items-start lg:gap-x-10">
        <div className="lg:col-span-2 lg:max-w-[820px]">
          <Card className="mb-6 overflow-hidden p-0">
            <div className="flex items-stretch">
              {[
                { name: myName, log: myToday, mine: true },
                { name: theirName, log: theirToday, mine: false },
              ].map((person) => (
                <div key={person.name} className="flex-1 px-4 py-4">
                  <p className="truncate text-[11px] text-muted">{person.name}</p>
                  <p className="mt-2 flex items-baseline gap-1">
                    <span
                      className={`font-display text-[34px] leading-none ${
                        person.mine ? 'text-gold' : 'text-cream'
                      }`}
                    >
                      {ar(dayScore(person.log))}
                    </span>
                    <span className="text-[10px] text-muted">/{ar(SCORE_MAX)}</span>
                  </p>
                  <p className="mt-1.5 text-[10px] text-muted">
                    {ar(prayersDone(person.log))} من ٥ صلوات النهارده
                  </p>
                </div>
              ))}
              <div className="flex flex-col items-center justify-center px-1">
                <span className="h-6 w-px bg-line" />
                <span className="my-1 font-display text-[11px] text-muted/60">ضد</span>
                <span className="h-6 w-px bg-line" />
              </div>
            </div>

            <div className="border-t border-line px-4 py-3.5">
              <Segmented
                className="mb-3"
                label="الفترة"
                value={period}
                onChange={setPeriod}
                options={[
                  { value: 'week', label: 'الأسبوع' },
                  { value: 'month', label: 'الشهر' },
                ]}
              />
              <div className="flex items-baseline justify-between">
                <p className="text-[12.5px] text-cream">
                  {leader === 'tie' ? (
                    'متعادلين'
                  ) : (
                    <>
                      <span className={leader === 'me' ? 'text-gold' : 'text-mint'}>{leaderName}</span> متقدم بـ{' '}
                      <span className="tabular">{ar(margin)}</span> نقطة
                    </>
                  )}
                </p>
                <p className="text-[10px] text-muted/70">
                  {ar(myWins)} · {ar(theirWins)} · {ar(ties)}
                </p>
              </div>
              <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-white/[0.05]">
                <div className="bg-gold" style={{ width: `${share}%` }} />
                <div className="bg-mint/85" style={{ width: `${100 - share}%` }} />
              </div>
              <div className="mt-1.5 flex items-center justify-between text-[9.5px] text-muted/70">
                <span>{myName}</span>
                <span>{theirName}</span>
              </div>
            </div>
          </Card>

        </div>

        <div className="lg:col-start-1 lg:row-start-2">
          <Section title="المواجهة">
            <Card className="px-4 py-4">
              <div className="space-y-3.5">
                {rows.map((row) => {
                  const fmt = (value: number) => (row.minutes ? formatMinutes(value) : ar(value))
                  const max = Math.max(row.mine, row.theirs, 1)
                  return (
                    <div key={row.label}>
                      <div className="flex items-baseline justify-between text-[11px]">
                        <span className={row.mine > row.theirs ? 'text-gold' : 'text-cream/75'}>
                          {fmt(row.mine)}
                        </span>
                        <span className="text-muted">{row.label}</span>
                        <span className={row.theirs > row.mine ? 'text-mint' : 'text-cream/75'}>
                          {fmt(row.theirs)}
                        </span>
                      </div>
                      <div className="mt-1.5 flex items-stretch">
                        <div className="flex flex-1 justify-end">
                          <span
                            className="h-1.5 rounded-full bg-gold"
                            style={{ width: `${Math.max(2, (row.mine / max) * 100)}%` }}
                          />
                        </div>
                        <span className="mx-1.5 w-px bg-line" />
                        <div className="flex flex-1 justify-start">
                          <span
                            className="h-1.5 rounded-full bg-mint/85"
                            style={{ width: `${Math.max(2, (row.theirs / max) * 100)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </Card>
          </Section>
        </div>

        <div className="lg:col-start-2 lg:row-start-2">
          <Section
            title="التحديات"
            action={
              <button
                type="button"
                onClick={() => setNewOpen((prev) => !prev)}
                className="flex items-center gap-1 text-[10px] text-gold"
              >
                <Icon name="plus" className="h-3 w-3" />
                تحدي جديد
              </button>
            }
          >
            {newOpen ? (
              <Card className="mb-2.5 space-y-3 p-4">
                <div>
                  <p className="mb-1.5 text-[10.5px] text-muted">على إيه</p>
                  <div className="flex flex-wrap gap-1.5">
                    {METRICS.map((metric) => (
                      <button
                        key={metric.key}
                        type="button"
                        onClick={() => setNewMetric(metric.key)}
                        className={`rounded-full border px-3 py-1.5 text-[11px] ${
                          newMetric === metric.key
                            ? 'border-gold/40 bg-gold/10 text-gold'
                            : 'border-line text-muted'
                        }`}
                      >
                        {metric.label}
                      </button>
                    ))}
                  </div>
                </div>
                {friends.length > 1 ? (
                  <div>
                    <p className="mb-1.5 text-[10.5px] text-muted">هتتحدى مين</p>
                    <div className="flex flex-wrap gap-1.5">
                      {friends.map((person) => (
                        <button
                          key={person.id}
                          type="button"
                          onClick={() => pickFriend(person)}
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
                  </div>
                ) : null}
                <div>
                  <p className="mb-1.5 text-[10.5px] text-muted">لمدة</p>
                  <div className="flex gap-1.5">
                    {DURATIONS.map((days) => (
                      <button
                        key={days}
                        type="button"
                        onClick={() => setNewDays(days)}
                        className={`flex-1 rounded-full border py-1.5 text-[11px] ${
                          newDays === days ? 'border-gold/40 bg-gold/10 text-gold' : 'border-line text-muted'
                        }`}
                      >
                        {ar(days)} أيام
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-[10.5px] text-muted">
                    الهدف ({TARGET_UNITS[newMetric].unit})
                  </p>
                  <input
                    inputMode="numeric"
                    value={newTarget}
                    onChange={(event) => setNewTarget(event.target.value)}
                    placeholder={newMetric === 'study' ? '٥' : '٣٠'}
                    className="w-full rounded-2xl border border-line bg-transparent px-3 py-2 text-[12px] text-cream outline-none placeholder:text-muted/40"
                  />
                  <p className="mt-1 text-[9.5px] text-muted/70">
                    إنت اللي بتحدد الشروط، والتاني بيقبل أو يرفض بس.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void sendChallenge()}
                  disabled={challengeBusy}
                  className="w-full rounded-full bg-gold py-2.5 text-[12px] font-semibold text-ink disabled:opacity-40"
                >
                  {challengeBusy ? 'بيبعت…' : `ابعت التحدي لـ${theirName}`}
                </button>
              </Card>
            ) : null}

            {challengeError ? <p className="mb-2 px-1 text-[11px] text-rose">{challengeError}</p> : null}

            {incoming.map((challenge) => (
              <Card key={challenge.id} className="mb-2.5 border-gold/25 px-4 py-3.5">
                <p className="text-[12.5px] text-cream">
                  {theirName} بيتحداك في <span className="text-gold">{metricLabel(challenge.metric)}</span> لمدة{' '}
                  {ar(challenge.days)} أيام
                </p>
                <p className="mt-1 text-[10px] leading-5 text-muted">
                  الهدف {challenge.target ? targetText(challenge) : 'مفتوح'} في {ar(challenge.days)} أيام · من{' '}
                  {prettyDate(challenge.starts_on)} لـ{prettyDate(challenge.ends_on)}
                </p>
                <p className="mt-1 text-[10px] text-muted/70">الشروط دي نهائية، تقدر بس تقبل أو ترفض.</p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => void answer(challenge, true)}
                    disabled={challengeBusy}
                    className="flex-1 rounded-full bg-gold py-2 text-[11.5px] font-semibold text-ink disabled:opacity-40"
                  >
                    اقبل
                  </button>
                  <button
                    type="button"
                    onClick={() => void answer(challenge, false)}
                    disabled={challengeBusy}
                    className="rounded-full border border-line px-4 py-2 text-[11.5px] text-muted"
                  >
                    لا
                  </button>
                </div>
              </Card>
            ))}

            {running.map((challenge) => {
              const { mine, theirs } = challengeValues(challenge)
              const max = Math.max(mine, theirs, 1)
              const left = Math.max(
                0,
                Math.round(
                  (new Date(challenge.ends_on).getTime() - new Date(today).getTime()) / 86400000,
                ),
              )
              return (
                <Card key={challenge.id} className="mb-2.5 px-4 py-3.5">
                  <div className="flex items-baseline justify-between">
                    <p className="text-[12.5px] text-cream">
                      {metricLabel(challenge.metric)}
                      <span className="ms-1.5 text-[10px] text-muted">
                        {left === 0 ? 'آخر يوم' : `فاضل ${ar(left)} أيام`}
                      </span>
                    </p>
                    <span className="max-w-[40%] truncate text-[10px] text-muted/70">
                      {mine > theirs ? `${myName} متقدم` : theirs > mine ? `${theirName} متقدم` : 'متعادلين'}
                    </span>
                  </div>
                  <div className="mt-2 flex items-baseline justify-between text-[11px]">
                    <span className={mine > theirs ? 'text-gold' : 'text-cream/75'}>
                      {metricText(challenge.metric, mine)}
                    </span>
                    <span className={theirs > mine ? 'text-mint' : 'text-cream/75'}>
                      {metricText(challenge.metric, theirs)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-stretch">
                    <div className="flex flex-1 justify-end">
                      <span
                        className="h-1.5 rounded-full bg-gold"
                        style={{ width: `${Math.max(2, (mine / max) * 100)}%` }}
                      />
                    </div>
                    <span className="mx-1.5 w-px bg-line" />
                    <div className="flex flex-1 justify-start">
                      <span
                        className="h-1.5 rounded-full bg-mint/85"
                        style={{ width: `${Math.max(2, (theirs / max) * 100)}%` }}
                      />
                    </div>
                  </div>
                </Card>
              )
            })}

            {outgoing.map((challenge) => (
              <Card key={challenge.id} className="mb-2.5 px-4 py-3.5">
                <div className="flex items-center justify-between">
                  <p className="text-[12px] text-cream">
                    {metricLabel(challenge.metric)} · {ar(challenge.days)} أيام
                  </p>
                  <span className="text-[10px] text-muted">مستني رد {theirName}</span>
                </div>
                <button
                  type="button"
                  onClick={() => void dropChallenge(challenge)}
                  className="mt-2 text-[10px] text-muted/60"
                >
                  إلغاء التحدي
                </button>
              </Card>
            ))}

            {finished.map((challenge) => {
              const { mine, theirs } = challengeValues(challenge)
              const winner = mine === theirs ? 'tie' : mine > theirs ? 'me' : 'them'
              return (
                <Card key={challenge.id} className="mb-2.5 px-4 py-3.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[12px] text-cream">{metricLabel(challenge.metric)}</p>
                    <span className="text-[10px] text-muted">{ar(challenge.days)} أيام · خلص</span>
                  </div>
                  <p className="mt-1.5 text-[11px]">
                    {winner === 'tie' ? (
                      <span className="text-muted">متعادلين</span>
                    ) : (
                      <span className={winner === 'me' ? 'text-gold' : 'text-mint'}>
                        {winner === 'me' ? myName : theirName} كسب
                      </span>
                    )}
                    <span className="ms-2 text-muted/70">
                      {metricText(challenge.metric, mine)} · {metricText(challenge.metric, theirs)}
                    </span>
                  </p>
                </Card>
              )
            })}

            {incoming.length + outgoing.length + running.length + finished.length === 0 && !newOpen ? (
              <div className="rounded-[26px] border border-dashed border-line px-4 py-6 text-center">
                <p className="text-[12px] text-cream">مفيش تحديات شغالة</p>
                <p className="mt-1.5 text-[10.5px] leading-6 text-muted">
                  اعمل تحدي على حاجة واحدة وخلّيها بينكوا.
                </p>
              </div>
            ) : null}
          </Section>

          <Section title="آخر ٧ أيام" className="lg:col-span-2 lg:row-start-3 lg:max-w-[520px]">
            <Card className="px-4 py-4">
              <div className="flex items-end justify-between gap-1.5">
                {last7.map((day) => {
                  const mine = dayScore(myMap.get(day))
                  const theirs = dayScore(theirMap.get(day))
                  return (
                    <div key={day} className="flex flex-1 flex-col items-center gap-1.5">
                      <div className="flex h-14 w-full items-end justify-center gap-0.5 lg:h-20">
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
              <div className="mt-3 flex items-center gap-4 border-t border-line pt-3 text-[10px] text-muted">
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

      <p className="px-1 pb-2 text-[10.5px] leading-6 text-muted">
        {myWins > theirWins
          ? `${myName} متقدم في ${ar(myWins)} حاجة من ${ar(rows.length)}. كمّل.`
          : theirWins > myWins
            ? `${theirName} متقدم في ${ar(theirWins)} حاجة. لسه فيه وقت.`
            : 'متعادلين في كل حاجة. أي حاجة صغيرة هتفرق.'}
      </p>
    </div>
  )
}

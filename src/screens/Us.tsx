import { useEffect, useState } from 'react'
import { useAuth } from '../lib/auth'
import { createInvite, fetchLogs, fetchOpenInvite, fetchProfiles } from '../lib/db'
import type { DailyLog, Profile } from '../lib/types'
import { DEFAULT_TZ, ar, formatMinutes, prettyDate, todayStr } from '../lib/date'
import { SCORE_MAX, dayScore, prayersDone, totals, weekRange } from '../lib/stats'
import Card from '../components/Card'
import InviteCard from '../components/InviteCard'

const TZ = DEFAULT_TZ

function buildLink(code: string): string {
  const { origin, pathname } = window.location
  return `${origin}${pathname}#/join/${code}`
}

export default function Us() {
  const { user } = useAuth()
  const today = todayStr(TZ)
  const week = weekRange(today)

  const [me, setMe] = useState<Profile | null>(null)
  const [partner, setPartner] = useState<Profile | null>(null)
  const [myLogs, setMyLogs] = useState<DailyLog[]>([])
  const [theirLogs, setTheirLogs] = useState<DailyLog[]>([])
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

      const [a, b] = await Promise.all([
        fetchLogs(user.id, week.from, week.to),
        other ? fetchLogs(other.id, week.from, week.to) : Promise.resolve([] as DailyLog[]),
      ])
      if (!alive) return
      setMyLogs(a)
      setTheirLogs(b)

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
  }, [user, week.from, week.to])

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

  if (!partner && !loading) {
    return (
      <div>
        <header className="mb-5 px-1 pt-1">
          <h1 className="font-display text-[27px] leading-none text-cream">إحنا</h1>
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

  const myTotals = totals(myLogs)
  const theirTotals = totals(theirLogs)
  const myToday = myLogs.find((log) => log.log_date === today) ?? null
  const theirToday = theirLogs.find((log) => log.log_date === today) ?? null

  const rows = [
    { label: 'أيام الجيم', mine: myTotals.gym, theirs: theirTotals.gym, text: false },
    { label: 'صلوات', mine: myTotals.prayers, theirs: theirTotals.prayers, text: false },
    { label: 'أذكار', mine: myTotals.adhkar, theirs: theirTotals.adhkar, text: false },
    { label: 'صفحات قرآن', mine: myTotals.quran, theirs: theirTotals.quran, text: false },
    { label: 'صفحات الكتاب', mine: myTotals.book, theirs: theirTotals.book, text: false },
    { label: 'مذاكرة', mine: myTotals.study, theirs: theirTotals.study, text: true },
    { label: 'لعب', mine: myTotals.play, theirs: theirTotals.play, text: true },
  ]

  return (
    <div>
      <header className="mb-5 px-1 pt-1">
        <h1 className="font-display text-[27px] leading-none text-cream">إحنا</h1>
        <p className="mt-2 text-[11px] text-muted">{prettyDate(today)} · من السبت لليوم</p>
      </header>

      <div className="mb-6 flex gap-2.5">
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

      <div className="space-y-4 px-1">
        {rows.map((row) => {
          const max = Math.max(row.mine, row.theirs, 1)
          const fmt = (value: number) => (row.text ? formatMinutes(value) : ar(value))
          return (
            <div key={row.label}>
              <div className="mb-1.5 flex items-baseline justify-between">
                <span className="text-[11px] text-muted">{row.label}</span>
                <span className="tabular text-[11px]">
                  <span className="text-cream">{fmt(row.mine)}</span>
                  <span className="mx-1 text-muted/60">·</span>
                  <span className="text-mint">{fmt(row.theirs)}</span>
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

      <div className="mt-6 flex items-center gap-4 px-1 text-[10px] text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-3 rounded-full bg-gold" />
          {myName}
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-3 rounded-full bg-mint" />
          {theirName}
        </span>
      </div>
    </div>
  )
}

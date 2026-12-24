import { useEffect, useMemo, useState } from 'react'
import { useAuth } from '../lib/auth'
import { fetchLogs, fetchProfiles } from '../lib/db'
import type { DailyLog, Profile } from '../lib/types'
import { DEFAULT_TZ, formatMinutes, prettyDate, todayStr } from '../lib/date'
import { dayScore, prayersDone, SCORE_MAX, totals, weekRange } from '../lib/stats'

function todayLog(logs: DailyLog[], date: string): DailyLog | null {
  return logs.find((l) => l.log_date === date) ?? null
}

function PersonCard({
  name,
  log,
  isMe,
}: {
  name: string
  log: DailyLog | null
  isMe: boolean
}) {
  const score = dayScore(log)
  return (
    <div
      className={`flex-1 rounded-2xl border px-4 py-3 ${
        isMe ? 'border-emerald-400/30 bg-emerald-400/[0.06]' : 'border-white/10 bg-white/[0.03]'
      }`}
    >
      <p className="mb-1 truncate text-[13px] font-semibold text-slate-200">{name}</p>
      <p className="text-2xl font-bold tabular-nums text-slate-50">
        {score}
        <span className="text-[13px] font-normal text-slate-400">/{SCORE_MAX}</span>
      </p>
      <p className="mt-1 text-[11px] text-slate-400">صلوات {prayersDone(log)}/5</p>
    </div>
  )
}

export default function Us() {
  const { user } = useAuth()
  const today = todayStr(DEFAULT_TZ)
  const week = weekRange(today)

  const [me, setMe] = useState<Profile | null>(null)
  const [partner, setPartner] = useState<Profile | null>(null)
  const [myLogs, setMyLogs] = useState<DailyLog[]>([])
  const [theirLogs, setTheirLogs] = useState<DailyLog[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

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
      setLoading(false)
    })().catch((err) => {
      if (!alive) return
      setError(err instanceof Error ? err.message : 'حصلت مشكلة')
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [user, week.from, week.to])

  const myTotals = useMemo(() => totals(myLogs), [myLogs])
  const theirTotals = useMemo(() => totals(theirLogs), [theirLogs])

  const rows: { label: string; mine: string; theirs: string }[] = [
    { label: 'أيام الجيم', mine: `${myTotals.gym}`, theirs: `${theirTotals.gym}` },
    { label: 'صلوات (من 35)', mine: `${myTotals.prayers}`, theirs: `${theirTotals.prayers}` },
    { label: 'أيام الأذكار', mine: `${myTotals.adhkar}`, theirs: `${theirTotals.adhkar}` },
    { label: 'صفحات قرآن', mine: `${myTotals.quran}`, theirs: `${theirTotals.quran}` },
    { label: 'صفحات رواية', mine: `${myTotals.book}`, theirs: `${theirTotals.book}` },
    { label: 'مذاكرة', mine: formatMinutes(myTotals.study), theirs: formatMinutes(theirTotals.study) },
    { label: 'لعب', mine: formatMinutes(myTotals.play), theirs: formatMinutes(theirTotals.play) },
    { label: 'أيام كاملة', mine: `${myTotals.goodDays}`, theirs: `${theirTotals.goodDays}` },
  ]

  const myName = me?.display_name?.trim() || 'أنا'
  const theirName = partner?.display_name?.trim() || 'صاحبك'

  return (
    <div>
      <header className="mb-4 px-1">
        <p className="text-[12px] text-slate-400">{prettyDate(today)}</p>
        <h1 className="text-xl font-bold text-slate-50">إحنا</h1>
      </header>

      {error ? (
        <div className="mb-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-[13px] text-rose-300">
          {error}
        </div>
      ) : null}

      <div className="mb-5 flex gap-3">
        <PersonCard name={myName} log={todayLog(myLogs, today)} isMe />
        <PersonCard name={theirName} log={todayLog(theirLogs, today)} isMe={false} />
      </div>

      {!partner && !loading ? (
        <div className="mb-5 rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-[13px] text-amber-200">
          لسه صاحبك مسجلش. ابعتله لينك الموقع وهو يعمل حساب، وبعدها هتشوفوا بعض هنا.
        </div>
      ) : null}

      <section className="mb-4">
        <h2 className="mb-2 px-1 text-[13px] font-semibold text-slate-400">
          الأسبوع ده (من السبت لليوم)
        </h2>
        <div className="overflow-hidden rounded-2xl border border-white/10">
          <div className="grid grid-cols-3 border-b border-white/10 bg-white/[0.04] px-3 py-2 text-[11px] text-slate-400">
            <span />
            <span className="text-center">{myName}</span>
            <span className="text-center">{theirName}</span>
          </div>
          {rows.map((row, index) => (
            <div
              key={row.label}
              className={`grid grid-cols-3 items-center px-3 py-2.5 text-[13px] ${
                index % 2 === 0 ? 'bg-white/[0.02]' : ''
              }`}
            >
              <span className="text-slate-400">{row.label}</span>
              <span className="text-center font-semibold tabular-nums text-emerald-300">{row.mine}</span>
              <span className="text-center font-semibold tabular-nums text-slate-200">{row.theirs}</span>
            </div>
          ))}
        </div>
      </section>

      {loading ? <p className="px-1 text-[12px] text-slate-500">بنحمل…</p> : null}
    </div>
  )
}

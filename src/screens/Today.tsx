import { useCallback, useEffect, useRef, useState } from 'react'
import { useAuth } from '../lib/auth'
import { fetchLog, fetchProfiles, saveLog } from '../lib/db'
import { emptyLog, PRAYERS } from '../lib/types'
import type { DailyLog, PrayerKey } from '../lib/types'
import { DEFAULT_TZ, formatDuration, minutesInZone, prettyDate, todayStr } from '../lib/date'
import { getTimings, nextPrayer, prayerSlots } from '../lib/prayerTimes'
import type { DayTimings } from '../lib/prayerTimes'
import Toggle from '../components/Toggle'
import Icon from '../components/Icon'
import NumberField from '../components/NumberField'
import Section from '../components/Section'
import SaveBadge from '../components/SaveBadge'
import type { SaveState } from '../components/SaveBadge'
import { dayScore, prayersDone, SCORE_MAX } from '../lib/stats'

const TZ = DEFAULT_TZ

export default function Today() {
  const { user } = useAuth()
  const today = todayStr(TZ)

  const [log, setLog] = useState<DailyLog | null>(null)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [timings, setTimings] = useState<DayTimings | null>(null)
  const [timingsFailed, setTimingsFailed] = useState(false)
  const [nowMin, setNowMin] = useState(() => minutesInZone(TZ))
  const [bookTitle, setBookTitle] = useState('')
  const [defaultBook, setDefaultBook] = useState('')
  const [loadError, setLoadError] = useState<string | null>(null)

  const logRef = useRef<DailyLog | null>(null)
  const saveTimer = useRef<number | null>(null)
  const pending = useRef<DailyLog | null>(null)

  const flush = useCallback(async () => {
    const target = pending.current
    if (!target) return
    pending.current = null
    setSaveState('saving')
    try {
      await saveLog(target)
      setSaveState('saved')
    } catch {
      setSaveState('error')
    }
  }, [])

  const patch = useCallback(
    (partial: Partial<DailyLog>) => {
      const current = logRef.current
      if (!current) return
      const next = { ...current, ...partial }
      logRef.current = next
      setLog(next)
      pending.current = next
      if (saveTimer.current) window.clearTimeout(saveTimer.current)
      saveTimer.current = window.setTimeout(() => {
        void flush()
      }, 600)
    },
    [flush],
  )

  const togglePrayer = useCallback(
    (key: PrayerKey, value: boolean) => {
      const partial: Partial<DailyLog> = {}
      partial[key] = value
      patch(partial)
    },
    [patch],
  )

  useEffect(() => {
    if (!user) return
    let alive = true

    ;(async () => {
      try {
        const profiles = await fetchProfiles()
        const mine = profiles.find((p) => p.id === user.id)
        if (alive) {
          setDefaultBook(mine?.current_book ?? '')
          setBookTitle(mine?.current_book ?? '')
        }

        const existing = await fetchLog(user.id, today)
        if (!alive) return
        const base = existing ?? emptyLog(user.id, today)
        const withBook = base.book_title ?? mine?.current_book ?? null
        const ready = { ...base, book_title: withBook }
        logRef.current = ready
        setLog(ready)
        if (!base.book_title && mine?.current_book) setBookTitle(mine.current_book)

        const city = mine?.city?.trim() || 'Cairo'
        const country = mine?.country?.trim() || 'Egypt'
        const method = mine?.method ?? 5
        const t = await getTimings(city, country, method, today)
        if (!alive) return
        if (t) setTimings(t)
        else setTimingsFailed(true)
      } catch (err) {
        if (alive) setLoadError(err instanceof Error ? err.message : 'حصلت مشكلة في التحميل')
      }
    })()

    return () => {
      alive = false
    }
  }, [user, today])

  useEffect(() => {
    const id = window.setInterval(() => setNowMin(minutesInZone(TZ)), 30000)
    return () => window.clearInterval(id)
  }, [])

  useEffect(() => {
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current)
      void flush()
    }
  }, [flush])

  const slots = timings ? prayerSlots(timings) : []
  const next = nextPrayer(slots, nowMin)
  const score = dayScore(log)
  const done = prayersDone(log)

  return (
    <div>
      <header className="mb-4 flex items-start justify-between px-1">
        <div>
          <p className="text-[12px] text-slate-400">{prettyDate(today)}</p>
          <h1 className="text-xl font-bold text-slate-50">النهارده</h1>
        </div>
        <div className="flex flex-col items-end gap-1">
          <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-[12px] font-semibold text-emerald-300">
            {score}/{SCORE_MAX}
          </span>
          <SaveBadge state={saveState} />
        </div>
      </header>

      {loadError ? (
        <div className="mb-4 rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-[13px] text-rose-300">
          {loadError}
        </div>
      ) : null}

      <div className="mb-5 rounded-2xl border border-white/10 bg-gradient-to-l from-emerald-500/10 to-transparent px-4 py-3">
        {next ? (
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[11px] text-slate-400">
                {next.tomorrow ? 'بكرة' : 'الصلاة الجاية'}
              </p>
              <p className="text-lg font-semibold text-slate-50">{next.label}</p>
            </div>
            <div className="text-left">
              <p className="text-lg font-semibold tabular-nums text-emerald-300" dir="ltr">
                {formatDuration(next.inMinutes)}
              </p>
              <p className="text-[11px] text-slate-400" dir="ltr">
                {next.clock}
              </p>
            </div>
          </div>
        ) : (
          <p className="text-[13px] text-slate-400">
            {timingsFailed ? 'مش قادرين نجيب مواعيد الصلاة دلوقتي' : 'بنجيب مواعيد الصلاة…'}
          </p>
        )}
      </div>

      <Section title={`الصلوات · ${done}/5`}>
        {PRAYERS.map((prayer) => {
          const checked = Boolean(log?.[prayer.key])
          const slot = slots.find((s) => s.key === prayer.key)
          const passed = slot ? slot.minutes <= nowMin : false
          return (
            <Toggle
              key={prayer.key}
              label={prayer.label}
              hint={slot?.clock || undefined}
              checked={checked}
              tone={passed && !checked ? 'passed' : 'default'}
              onChange={(next) => togglePrayer(prayer.key, next)}
            />
          )
        })}
      </Section>

      <Section title="عادات اليوم">
        <Toggle
          label="الجيم"
          icon={<Icon name="gym" />}
          checked={Boolean(log?.gym)}
          onChange={(v) => patch({ gym: v })}
        />
        <Toggle
          label="الأذكار"
          icon={<Icon name="adhkar" />}
          checked={Boolean(log?.adhkar)}
          onChange={(v) => patch({ adhkar: v })}
        />
      </Section>

      <Section title="القرآن والرواية">
        <NumberField
          label="صفحات القرآن"
          icon={<Icon name="quran" />}
          value={log?.quran_pages ?? 0}
          step={1}
          max={604}
          onChange={(v) => patch({ quran_pages: v })}
        />
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <div className="mb-2 flex items-center gap-2">
            <span className="text-slate-300">
              <Icon name="book" />
            </span>
            <span className="text-[13px] text-slate-300">الرواية الحالية</span>
          </div>
          <input
            type="text"
            value={bookTitle}
            placeholder={defaultBook || 'اسم الكتاب'}
            onChange={(e) => {
              setBookTitle(e.target.value)
              patch({ book_title: e.target.value })
            }}
            className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-[14px] text-slate-100 outline-none focus:border-emerald-400/60"
          />
        </div>
        <NumberField
          label="صفحات الرواية"
          icon={<Icon name="page" />}
          value={log?.book_pages ?? 0}
          step={1}
          max={2000}
          onChange={(v) => patch({ book_pages: v })}
        />
      </Section>

      <Section title="الوقت">
        <NumberField
          label="مذاكرة"
          icon={<Icon name="study" />}
          value={log?.study_minutes ?? 0}
          step={15}
          max={1440}
          suffix="دقيقة"
          onChange={(v) => patch({ study_minutes: v })}
        />
        <NumberField
          label="لعب"
          icon={<Icon name="play" />}
          value={log?.play_minutes ?? 0}
          step={15}
          max={1440}
          suffix="دقيقة"
          onChange={(v) => patch({ play_minutes: v })}
        />
      </Section>

      <Section title="ملاحظة">
        <textarea
          value={log?.note ?? ''}
          rows={3}
          placeholder="أي حاجة عايز تسجلها النهارده…"
          onChange={(e) => patch({ note: e.target.value })}
          className="w-full resize-none rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3 text-[14px] text-slate-100 outline-none focus:border-emerald-400/60"
        />
      </Section>
    </div>
  )
}

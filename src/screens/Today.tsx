import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import {
  fetchCounterValues,
  fetchCounters,
  fetchLog,
  fetchLogs,
  fetchProfiles,
  fetchTasks,
  saveLog,
  setCounterValue,
  setTaskDone,
} from '../lib/db'
import { emptyLog, PRAYERS } from '../lib/types'
import type { Counter, DailyLog, PrayerKey, Profile, Task } from '../lib/types'
import { DEFAULT_TZ, addDays, ar, formatDue, minutesInZone, prettyDate, todayStr } from '../lib/date'
import { getTimings, nextPrayer, prayerSlots } from '../lib/prayerTimes'
import { ADHAN_STORAGE_KEY, ADHAN_URL } from '../lib/audio'
import Pomodoro from '../components/Pomodoro'
import QuranPlayer from '../components/QuranPlayer'
import type { DayTimings } from '../lib/prayerTimes'
import Card from '../components/Card'
import HabitTile from '../components/HabitTile'
import NumberTile from '../components/NumberTile'
import PrayerRing from '../components/PrayerRing'
import SaveBadge from '../components/SaveBadge'
import type { SaveState } from '../components/SaveBadge'
import Section from '../components/Section'
import TaskRow from '../components/TaskRow'
import Icon from '../components/Icon'
import { SCORE_MAX, dayScore, prayersDone, streaks, toMap } from '../lib/stats'

const TZ = DEFAULT_TZ

export default function Today() {
  const { user } = useAuth()
  const today = todayStr(TZ)

  const [log, setLog] = useState<DailyLog | null>(null)
  const [saveState, setSaveState] = useState<SaveState>('idle')
  const [timings, setTimings] = useState<DayTimings | null>(null)
  const [nowMin, setNowMin] = useState(() => minutesInZone(TZ))
  const [bookTitle, setBookTitle] = useState('')
  const [defaultBook, setDefaultBook] = useState('')
  const [tasks, setTasks] = useState<Task[]>([])
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [streakNow, setStreakNow] = useState(0)
  const [counters, setCounters] = useState<Counter[]>([])
  const [place, setPlace] = useState('')
  const [adhanOn, setAdhanOn] = useState(false)
  const [counterValues, setCounterValues] = useState<Record<string, number>>({})
  const [loadError, setLoadError] = useState<string | null>(null)

  const logRef = useRef<DailyLog | null>(null)
  const pendingCredit = useRef<{ study: number; play: number }>({ study: 0, play: 0 })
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
        const [allProfiles, existing, myTasks, myCounters, values] = await Promise.all([
          fetchProfiles(),
          fetchLog(user.id, today),
          fetchTasks().catch(() => [] as Task[]),
          fetchCounters().catch(() => [] as Counter[]),
          fetchCounterValues(today).catch(() => [] as { counter_id: string; value: number }[]),
        ])
        if (!alive) return
        setProfiles(allProfiles)
        setTasks(myTasks.filter((task) => !task.done))
        setCounters(myCounters)
        setCounterValues(
          values.reduce<Record<string, number>>((acc, row) => {
            acc[row.counter_id] = row.value
            return acc
          }, {}),
        )

        const mine = allProfiles.find((p) => p.id === user.id)
        setDefaultBook(mine?.current_book ?? '')
        setBookTitle(existing?.book_title ?? mine?.current_book ?? '')

        const base = existing ?? emptyLog(user.id, today)
        const ready = { ...base, book_title: base.book_title ?? mine?.current_book ?? null }
        logRef.current = ready
        setLog(ready)

        setPlace(
          mine?.place_label?.trim() ||
            [mine?.city?.trim(), mine?.country?.trim()].filter(Boolean).join('، ') ||
            'القاهرة',
        )
        const t = await getTimings({
          date: today,
          method: mine?.method ?? 5,
          city: mine?.city?.trim() || 'Cairo',
          country: mine?.country?.trim() || 'Egypt',
          lat: typeof mine?.lat === 'number' ? mine.lat : null,
          lon: typeof mine?.lon === 'number' ? mine.lon : null,
        })
        if (!alive) return
        if (t) setTimings(t)

        const recent = await fetchLogs(user.id, addDays(today, -30), today)
        if (!alive) return
        setStreakNow(streaks(toMap(recent), today).current)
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
    setAdhanOn(window.localStorage.getItem(ADHAN_STORAGE_KEY) === '1')
  }, [])

  // minutes finished while the day was still loading are queued, not dropped
  const credit = useCallback(
    (kind: 'study' | 'play', minutes: number) => {
      const current = logRef.current
      if (!current) {
        pendingCredit.current[kind] += minutes
        return
      }
      patch(
        kind === 'study'
          ? { study_minutes: (current.study_minutes ?? 0) + minutes }
          : { play_minutes: (current.play_minutes ?? 0) + minutes },
      )
    },
    [patch],
  )

  const adjust = useCallback(
    (kind: 'study' | 'play', delta: number) => {
      const current = logRef.current
      if (!current) return
      patch(
        kind === 'study'
          ? { study_minutes: Math.max(0, (current.study_minutes ?? 0) + delta) }
          : { play_minutes: Math.max(0, (current.play_minutes ?? 0) + delta) },
      )
    },
    [patch],
  )

  useEffect(() => {
    const current = logRef.current
    const pending = pendingCredit.current
    if (!current || (pending.study === 0 && pending.play === 0)) return
    pendingCredit.current = { study: 0, play: 0 }
    patch({
      study_minutes: (current.study_minutes ?? 0) + pending.study,
      play_minutes: (current.play_minutes ?? 0) + pending.play,
    })
  }, [log, patch])

  // the adhan fires only while a tab is open; a closed app needs server push
  useEffect(() => {
    if (!adhanOn || !timings) return
    const slots = prayerSlots(timings)
    // browsers slow timers down in a background tab, so don't depend on hitting
    // the exact minute: anything up to 10 minutes late still rings, once.
    const check = () => {
      const now = minutesInZone(TZ)
      const hit = slots.find((slot) => now >= slot.minutes && now - slot.minutes <= 10)
      if (!hit) return
      const key = `${today}:${hit.key}`
      if (window.localStorage.getItem('habit:adhan-fired') === key) return
      window.localStorage.setItem('habit:adhan-fired', key)
      const audio = new Audio(ADHAN_URL)
      void audio.play().catch(() => {
        /* autoplay blocked until the user interacts with the page */
      })
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(`وقت ${hit.label}`, { body: `${hit.clock} · ${place}`, tag: key })
      }
    }
    check()
    const id = window.setInterval(check, 20000)
    const onVisible = () => {
      if (document.visibilityState === 'visible') check()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      window.clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [adhanOn, timings, today, place])

  useEffect(() => {
    return () => {
      if (saveTimer.current) window.clearTimeout(saveTimer.current)
      void flush()
    }
  }, [flush])

  const slots = timings ? prayerSlots(timings) : []
  const next = nextPrayer(slots, nowMin)
  const score = dayScore(log)
  const partner = profiles.find((p) => p.id !== user?.id) ?? null

  const checked = {
    fajr: Boolean(log?.fajr),
    dhuhr: Boolean(log?.dhuhr),
    asr: Boolean(log?.asr),
    maghrib: Boolean(log?.maghrib),
    isha: Boolean(log?.isha),
  }

  const todayTasks = tasks
    .filter((task) => !task.due_date || task.due_date <= today)
    .slice(0, 4)

  const assigneeLabel = (task: Task) => {
    if (!task.assignee) return 'الاتنين'
    if (task.assignee === user?.id) return 'أنا'
    return partner?.display_name?.trim() || 'صاحبك'
  }

  function updateCounter(counter: Counter, value: number) {
    setCounterValues((prev) => ({ ...prev, [counter.id]: value }))
    if (!user) return
    void setCounterValue(counter.id, user.id, today, value).catch(() => {
      /* keep the number on screen; the next change retries the save */
    })
  }

  async function complete(task: Task) {
    setTasks((prev) => prev.filter((item) => item.id !== task.id))
    try {
      await setTaskDone(task.id, true)
    } catch {
      setTasks((prev) => [task, ...prev])
    }
  }

  return (
    <div>
      <header className="mb-5 flex items-start justify-between px-1 pt-1">
        <div>
          <h1 className="font-display text-[27px] leading-none text-cream lg:text-[31px]">عادتنا</h1>
          <p className="mt-2 text-[11px] text-muted">{prettyDate(today)}</p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <span className="rounded-full border border-gold/25 bg-gold/[0.08] px-2.5 py-1 text-[10px] text-gold">
            {ar(score)} من {ar(SCORE_MAX)}
          </span>
          {streakNow > 1 ? (
            <span className="text-[10px] text-muted">{ar(streakNow)} يوم ورا بعض</span>
          ) : (
            <SaveBadge state={saveState} />
          )}
        </div>
      </header>

      {loadError ? (
        <div className="mb-4 rounded-2xl border border-rose/30 bg-rose/10 px-4 py-3 text-[12px] text-rose">
          {loadError}
        </div>
      ) : null}

      <div className="lg:grid lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] lg:items-start lg:gap-x-10">
        <div className="lg:sticky lg:top-8">
          <Card className="mb-6 px-4 pb-4 pt-5 lg:mb-0">
            <PrayerRing slots={slots} checked={checked} nowMin={nowMin} next={next} />

        <p className="mt-4 flex items-center justify-center gap-1.5 text-[10px] text-muted">
          <Icon name="pin" className="h-3 w-3" />
          {place}
          <Link to="/settings" className="text-gold/80 underline decoration-line underline-offset-2">
            غيّر
          </Link>
        </p>

        <div className="mt-3 grid grid-cols-5 gap-1.5">
          {PRAYERS.map((prayer) => {
            const slot = slots.find((s) => s.key === prayer.key)
            const done = checked[prayer.key]
            const missed = !done && slot ? slot.minutes <= nowMin : false
            return (
              <button
                key={prayer.key}
                type="button"
                onClick={() => togglePrayer(prayer.key, !done)}
                aria-pressed={done}
                className={`flex flex-col items-center gap-1 rounded-2xl border py-2 transition-colors ${
                  done
                    ? 'border-mint/40 bg-mint/[0.10]'
                    : missed
                      ? 'border-rose/25 bg-rose/[0.06]'
                      : 'border-line bg-white/[0.02]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    done ? 'bg-mint' : missed ? 'bg-rose/70' : 'bg-white/15'
                  }`}
                />
                <span className={`text-[10.5px] ${done ? 'text-cream' : 'text-muted'}`}>
                  {prayer.short}
                </span>
                <span className="tabular text-[9.5px] text-muted/70">{slot?.clock ?? '—'}</span>
              </button>
            )
          })}
        </div>
          </Card>
        </div>

        <div className="lg:grid lg:grid-cols-2 lg:gap-x-10 lg:content-start">
      <Section
        className="lg:col-span-2"
        title="مهام النهارده"
        action={
          <Link to="/tasks" className="text-[10px] text-gold">
            كل المهام
          </Link>
        }
      >
        {todayTasks.length === 0 ? (
          <div className="flex items-center justify-between rounded-2xl border border-dashed border-line px-4 py-3">
            <span className="text-[12px] text-muted">مفيش مهام النهارده</span>
            <Link to="/tasks" className="flex items-center gap-1 text-[11px] text-gold">
              <Icon name="plus" className="h-3.5 w-3.5" />
              ضيف
            </Link>
          </div>
        ) : (
          <Card className="px-4 py-1">
            {todayTasks.map((task) => (
              <TaskRow
                key={task.id}
                title={task.title}
                done={false}
                meta={[
                  assigneeLabel(task),
                  task.due_date ? formatDue(task.due_date, today) : '',
                ].filter(Boolean)}
                overdue={Boolean(task.due_date && task.due_date < today)}
                onToggle={() => void complete(task)}
                onDelete={() => void complete(task)}
                showDelete={false}
              />
            ))}
          </Card>
        )}
      </Section>

      <Section title="عادات اليوم">
        <div className="flex gap-2.5">
          <HabitTile
            label="الجيم"
            icon="gym"
            checked={Boolean(log?.gym)}
            onToggle={() => patch({ gym: !log?.gym })}
          />
          <HabitTile
            label="الأذكار"
            icon="adhkar"
            checked={Boolean(log?.adhkar)}
            onToggle={() => patch({ adhkar: !log?.adhkar })}
            delay={60}
          />
        </div>
      </Section>

      <Section title="الورد">
        <Card className="mb-2.5 px-4 py-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-muted">الكتاب اللي بتقراه</span>
            <Icon name="book" className="h-4 w-4 text-muted/70" />
          </div>
          <input
            type="text"
            value={bookTitle}
            placeholder={defaultBook || 'اسم الكتاب'}
            onChange={(e) => {
              setBookTitle(e.target.value)
              patch({ book_title: e.target.value })
            }}
            className="mt-1.5 w-full bg-transparent text-[15px] text-cream outline-none placeholder:text-muted/40"
          />
        </Card>
        <div className="flex gap-2.5">
          <div className="flex-1">
            <NumberTile
              label="صفحات قرآن"
              icon="quran"
              value={log?.quran_pages ?? 0}
              max={604}
              onChange={(v) => patch({ quran_pages: v })}
            />
          </div>
          <div className="flex-1">
            <NumberTile
              label="صفحات الكتاب"
              icon="page"
              value={log?.book_pages ?? 0}
              max={2000}
              onChange={(v) => patch({ book_pages: v })}
            />
          </div>
        </div>
        <div className="mt-2.5">
          <QuranPlayer />
        </div>
      </Section>

      <Section title="الوقت">
        <Pomodoro
          studyMinutes={log?.study_minutes ?? 0}
          playMinutes={log?.play_minutes ?? 0}
          onCredit={credit}
          onAdjust={adjust}
        />
      </Section>

      {counters.length > 0 ? (
        <Section title="عدادات اليوم">
          <div className="grid grid-cols-2 gap-2.5">
            {counters.map((counter) => (
              <NumberTile
                key={counter.id}
                label={counter.label}
                icon="spark"
                unit={counter.unit ?? undefined}
                step={counter.step}
                value={counterValues[counter.id] ?? 0}
                onChange={(value) => updateCounter(counter, value)}
              />
            ))}
          </div>
        </Section>
      ) : null}

      <Section title="ملاحظة" className="lg:col-span-2">
        <Card className="px-4 py-3">
          <textarea
            value={log?.note ?? ''}
            rows={3}
            placeholder="اكتب أي حاجة على بالك…"
            onChange={(e) => patch({ note: e.target.value })}
            className="w-full resize-none bg-transparent text-[13.5px] leading-7 text-cream outline-none placeholder:text-muted/40"
          />
        </Card>
      </Section>

        </div>
      </div>

      <p className="px-1 pb-2 text-[10.5px] leading-6 text-muted lg:mt-2">
        {ar(prayersDone(log))} من ٥ صلوات النهارده. الصلوات اللي وقتها عدّى ولسه مش متعلّمة بتظهر بلون
        مختلف.
      </p>
    </div>
  )
}

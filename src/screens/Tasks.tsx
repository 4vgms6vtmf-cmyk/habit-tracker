import { useEffect, useState } from 'react'
import { useAuth } from '../lib/auth'
import { createTask, deleteTask, fetchProfiles, fetchTasks, schemaSupport, setTaskDone } from '../lib/db'
import type { Assignee, Profile, Task } from '../lib/types'
import { DEFAULT_TZ, ar, formatDue, prettyDate, todayStr } from '../lib/date'
import Card from '../components/Card'
import Section from '../components/Section'
import Segmented from '../components/Segmented'
import TaskRow from '../components/TaskRow'
import Icon from '../components/Icon'

const TZ = DEFAULT_TZ

export default function Tasks() {
  const { user } = useAuth()
  const today = todayStr(TZ)

  const [tasks, setTasks] = useState<Task[]>([])
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [title, setTitle] = useState('')
  const [due, setDue] = useState('')
  const [assignee, setAssignee] = useState<Assignee>('both')
  const [isPrivate, setIsPrivate] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [composerOpen, setComposerOpen] = useState(false)

  useEffect(() => {
    if (!user) return
    let alive = true
    Promise.all([fetchTasks(), fetchProfiles()])
      .then(([allTasks, allProfiles]) => {
        if (!alive) return
        setTasks(allTasks)
        setProfiles(allProfiles)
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
  }, [user])

  const partner = profiles.find((p) => p.id !== user?.id) ?? null
  const partnerName = partner?.display_name?.trim() || 'صاحبي'

  const open = tasks.filter((task) => !task.done)
  const todayOpen = open.filter((task) => !task.due_date || task.due_date <= today)
  const laterOpen = open.filter((task) => task.due_date && task.due_date > today)
  const doneList = tasks.filter((task) => task.done).slice(0, 8)

  const labelFor = (task: Task) => {
    if (!task.assignee) return 'الاتنين'
    if (task.assignee === user?.id) return 'أنا'
    return partnerName
  }

  async function add() {
    if (!user || !title.trim()) return
    setBusy(true)
    setError(null)
    try {
      const target = assignee === 'me' ? user.id : assignee === 'friend' ? partner?.id ?? null : null
      const { privateStored } = await createTask({
        title: title.trim(),
        due_date: due || null,
        assignee: isPrivate ? user.id : target,
        created_by: user.id,
        is_private: isPrivate,
      })
      setTitle('')
      setDue('')
      setIsPrivate(false)
      setComposerOpen(false)
      setTasks(await fetchTasks())
      if (isPrivate && !privateStored)
        setError('المهمة اتحفظت عادية — صاحبك هيشوفها. عشان «خاصة بيا» تشتغل لازم تشغّل ملف SQL رقم ٣.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'مش قادر أضيف المهمة')
    } finally {
      setBusy(false)
    }
  }

  async function toggle(task: Task) {
    setTasks((prev) => prev.map((item) => (item.id === task.id ? { ...item, done: !item.done } : item)))
    try {
      await setTaskDone(task.id, !task.done)
    } catch {
      setTasks((prev) => prev.map((item) => (item.id === task.id ? { ...item, done: task.done } : item)))
    }
  }

  async function remove(task: Task) {
    setTasks((prev) => prev.filter((item) => item.id !== task.id))
    try {
      await deleteTask(task.id)
    } catch {
      setTasks(await fetchTasks())
    }
  }

  return (
    <div>
      <header className="mb-5 px-1 pt-1">
        <h1 className="font-display text-[27px] leading-none text-cream lg:text-[31px]">المهام</h1>
        <p className="mt-2 text-[11px] text-muted">
          {prettyDate(today)} · {ar(open.length)} مفتوحة
        </p>
      </header>

      <div className="lg:grid lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] lg:items-start lg:gap-x-10">
      <div className="lg:sticky lg:top-8">
      {!composerOpen ? (
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="mb-6 flex w-full items-center gap-3 rounded-[26px] border border-dashed border-line px-4 py-3.5 text-[13px] text-muted transition-colors active:bg-white/[0.02] lg:mb-0"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gold/12 text-gold">
            <Icon name="plus" className="h-3.5 w-3.5" strokeWidth={2.4} />
          </span>
          مهمة جديدة…
        </button>
      ) : (
      <Card className="mb-6 p-4 lg:mb-0">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') void add()
          }}
          placeholder="مهمة جديدة…"
          className="w-full bg-transparent text-[15px] text-cream outline-none placeholder:text-muted/50"
        />

        <div className="mt-3 flex items-center gap-2">
          <label className="relative flex items-center gap-2 rounded-full border border-line px-3 py-1.5 text-[11px] text-muted">
            <Icon name="page" className="h-3.5 w-3.5" />
            <input
              type="date"
              value={due}
              onChange={(e) => setDue(e.target.value)}
              className={`w-[104px] bg-transparent text-[11px] outline-none ${
                due ? 'text-cream' : 'text-transparent'
              }`}
              aria-label="تاريخ الاستحقاق"
            />
            {!due ? (
              <span className="pointer-events-none absolute inset-y-0 right-8 flex items-center text-[11px] text-muted">
                تاريخ
              </span>
            ) : null}
          </label>

          <button
            type="button"
            onClick={() => void add()}
            disabled={busy || !title.trim()}
            className="ms-auto flex items-center gap-1.5 rounded-full bg-gold px-4 py-2 text-[12px] font-semibold text-ink disabled:opacity-40"
          >
            <Icon name="plus" className="h-3.5 w-3.5" strokeWidth={2.2} />
            ضيف
          </button>
        </div>

        <div className="mt-3">
          <Segmented
            label="مين المسؤول"
            value={assignee}
            onChange={(next) => {
              setAssignee(next)
              if (next === 'both') setIsPrivate(false)
            }}
            options={[
              { value: 'me', label: 'أنا' },
              { value: 'friend', label: partnerName },
              { value: 'both', label: 'الاتنين' },
            ]}
          />
        </div>

        {!schemaSupport.taskPrivacy ? (
          <p className="mt-2 rounded-2xl border border-line/70 px-3 py-2 text-[10.5px] leading-relaxed text-muted">
            «خاصة بيا» محتاجة تشغيل ملف SQL رقم ٣ في Supabase. لحد ساعتها المهام بتتحفظ عادية.
          </p>
        ) : (
        <button
          type="button"
          onClick={() => {
            setIsPrivate((prev) => !prev)
            if (!isPrivate) setAssignee('me')
          }}
          aria-pressed={isPrivate}
          disabled={assignee === 'both'}
          className={`mt-2 flex w-full items-center justify-between rounded-2xl border px-3 py-2 text-[11px] transition-colors disabled:opacity-40 ${
            isPrivate ? 'border-gold/40 bg-gold/[0.08] text-gold' : 'border-line text-muted'
          }`}
        >
          <span className="flex items-center gap-2">
            <Icon name="lock" className="h-3.5 w-3.5" />
            خاصة بيا — صاحبك مش هيشوفها
          </span>
          <span className={`h-1.5 w-1.5 rounded-full ${isPrivate ? 'bg-gold' : 'bg-white/15'}`} />
        </button>
        )}

        <button
          type="button"
          onClick={() => setComposerOpen(false)}
          className="mt-1 w-full rounded-full py-2 text-[11px] text-muted/80"
        >
          إلغاء
        </button>
      </Card>
      )}

      {error ? <p className="mb-4 px-1 text-[12px] text-rose">{error}</p> : null}
      </div>

      <div>
      <Section title="النهارده">
        {todayOpen.length === 0 ? (
          <div className="rounded-[26px] border border-dashed border-line px-5 py-7 text-center">
            <p className="text-[13px] text-cream">مفيش مهام لسه</p>
            <p className="mt-1.5 text-[11px] leading-6 text-muted">
              ابدأ بحاجة صغيرة، زي «اقرأ ١٠ صفحات» أو «مكالمة لأمك».
            </p>
          </div>
        ) : (
          <Card className="px-4 py-1">
            {todayOpen.map((task) => (
              <TaskRow
                key={task.id}
                title={task.title}
                done={false}
                meta={[labelFor(task), task.due_date ? formatDue(task.due_date, today) : ''].filter(Boolean)}
                isPrivate={task.is_private}
                overdue={Boolean(task.due_date && task.due_date < today)}
                onToggle={() => void toggle(task)}
                onDelete={() => void remove(task)}
              />
            ))}
          </Card>
        )}
      </Section>

      {laterOpen.length > 0 ? (
        <Section title="بعدين">
          <Card className="px-4 py-1">
            {laterOpen.map((task) => (
              <TaskRow
                key={task.id}
                title={task.title}
                done={false}
                meta={[labelFor(task), task.due_date ? formatDue(task.due_date, today) : ''].filter(Boolean)}
                isPrivate={task.is_private}
                onToggle={() => void toggle(task)}
                onDelete={() => void remove(task)}
              />
            ))}
          </Card>
        </Section>
      ) : null}

      {doneList.length > 0 ? (
        <Section title="خلصت">
          <Card className="px-4 py-1">
            {doneList.map((task) => (
              <TaskRow
                key={task.id}
                title={task.title}
                done
                meta={[labelFor(task)].filter(Boolean)}
                onToggle={() => void toggle(task)}
                onDelete={() => void remove(task)}
              />
            ))}
          </Card>
        </Section>
      ) : null}

      </div>
      </div>

      {loading ? <p className="px-1 text-[12px] text-muted">بنحمل…</p> : null}
    </div>
  )
}

import { supabase } from './supabase'
import type { Challenge, Counter, CounterValue, DailyLog, Profile, Task } from './types'
import { dbError, inviteError, isMissingColumn, withDetail } from './errors'

function client() {
  if (!supabase) throw new Error('Supabase مش متظبط')
  return supabase
}

/** what the database can actually store right now, learned from its answers */
export const schemaSupport = { taskPrivacy: true }

const TASK_COLUMNS = 'id, created_by, assignee, title, due_date, done, done_at, created_at, is_private'
const TASK_COLUMNS_OLD = 'id, created_by, assignee, title, due_date, done, done_at, created_at'

/** true when the database has not had the newest migration applied yet */
function missing(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false
  const code = error.code ?? ''
  const text = (error.message ?? '').toLowerCase()
  return (
    code === '42P01' ||
    code === '42703' ||
    code === 'PGRST204' ||
    code === 'PGRST205' ||
    text.includes('does not exist') ||
    text.includes('could not find the table') ||
    text.includes('could not find')
  )
}

/* ---------------- logs ---------------- */

export async function fetchLog(userId: string, date: string): Promise<DailyLog | null> {
  const { data, error } = await client()
    .from('daily_logs')
    .select('*')
    .eq('user_id', userId)
    .eq('log_date', date)
    .maybeSingle()
  if (error) throw error
  return (data as DailyLog | null) ?? null
}

export async function fetchLogs(userId: string, from: string, to: string): Promise<DailyLog[]> {
  const { data, error } = await client()
    .from('daily_logs')
    .select('*')
    .eq('user_id', userId)
    .gte('log_date', from)
    .lte('log_date', to)
    .order('log_date', { ascending: true })
  if (error) throw error
  return (data ?? []) as DailyLog[]
}

export async function saveLog(log: DailyLog): Promise<void> {
  const payload = { ...log, updated_at: new Date().toISOString() }
  const { error } = await client()
    .from('daily_logs')
    .upsert(payload, { onConflict: 'user_id,log_date' })
  if (error) throw error
}

/* ---------------- profiles ---------------- */

export async function fetchProfiles(): Promise<Profile[]> {
  const withPartner = await client()
    .from('profiles')
    .select('id, display_name, city, country, method, current_book, partner_id, lat, lon, place_label')
  if (!withPartner.error) return (withPartner.data ?? []) as Profile[]

  // the pairing column is added by the invites migration; keep working without it
  if (!missing(withPartner.error)) throw withPartner.error
  const plain = await client()
    .from('profiles')
    .select('id, display_name, city, country, method, current_book')
  if (plain.error) throw plain.error
  return ((plain.data ?? []) as Omit<Profile, 'partner_id' | 'lat' | 'lon' | 'place_label'>[]).map(
    (row) => ({ ...row, partner_id: null, lat: null, lon: null, place_label: null }),
  )
}

export async function ensureProfile(id: string, email: string | null | undefined): Promise<void> {
  const fallbackName = email ? email.split('@')[0] : 'أنا'
  const { error } = await client()
    .from('profiles')
    .upsert({ id, display_name: fallbackName }, { onConflict: 'id', ignoreDuplicates: true })
  if (error) throw error
}

export async function updateProfile(
  id: string,
  patch: Partial<Omit<Profile, 'id' | 'partner_id'>>,
): Promise<void> {
  const { error } = await client().from('profiles').update(patch).eq('id', id)
  if (error) throw error
}

/* ---------------- invites ---------------- */

export async function createInvite(): Promise<string> {
  const { data, error } = await client().rpc('create_invite')
  if (error) {
    const mapped = inviteError(error.message, 'مش قادر أعمل لينك')
    throw withDetail(mapped.message, mapped.detail)
  }
  return String(data)
}

export async function fetchOpenInvite(): Promise<string | null> {
  const { data, error } = await client()
    .from('invites')
    .select('code')
    .is('used_by', null)
    .order('created_at', { ascending: false })
    .limit(1)
  if (error) return null
  const row = (data ?? [])[0] as { code?: string } | undefined
  return row?.code ?? null
}

export async function claimInvite(code: string): Promise<void> {
  const { error } = await client().rpc('claim_invite', { invite_code: code })
  if (error) {
    const mapped = inviteError(error.message, 'مش قادر أكمّل الدعوة')
    throw withDetail(mapped.message, mapped.detail)
  }
}

/* ---------------- tasks ---------------- */

export async function fetchTasks(): Promise<Task[]> {
  const query = (columns: string) =>
    client()
      .from('tasks')
      .select(columns)
      .order('done', { ascending: true })
      .order('due_date', { ascending: true, nullsFirst: false })
      .order('created_at', { ascending: false })

  let { data, error } = await query(TASK_COLUMNS)
  if (error && isMissingColumn(error, 'is_private')) {
    // 003 has not been run yet: the app keeps working, without private tasks
    schemaSupport.taskPrivacy = false
    const retry = await query(TASK_COLUMNS_OLD)
    data = retry.data
    error = retry.error
  }
  if (error) {
    if (missing(error)) return []
    throw dbError(error, { fallback: 'مش قادر أجيب المهام', sql: 3 })
  }
  return ((data ?? []) as unknown as Task[]).map((task) => ({ ...task, is_private: Boolean(task.is_private) }))
}

export async function createTask(input: {
  title: string
  due_date: string | null
  assignee: string | null
  created_by: string
  is_private: boolean
}): Promise<{ privateStored: boolean }> {
  const { error } = await client().from('tasks').insert(input)
  if (!error) return { privateStored: input.is_private }

  if (isMissingColumn(error, 'is_private')) {
    // the column is not there yet — save the task anyway and say so plainly
    schemaSupport.taskPrivacy = false
    const { title, due_date, assignee, created_by } = input
    const retry = await client().from('tasks').insert({ title, due_date, assignee, created_by })
    if (retry.error) throw dbError(retry.error, { fallback: 'مش قادر أضيف المهمة', sql: 3 })
    return { privateStored: false }
  }
  throw dbError(error, { fallback: 'مش قادر أضيف المهمة', sql: 3 })
}

export async function setTaskDone(id: string, done: boolean): Promise<void> {
  const { error } = await client()
    .from('tasks')
    .update({ done, done_at: done ? new Date().toISOString() : null })
    .eq('id', id)
  if (error) throw dbError(error, { fallback: 'مش قادر أحدّث المهمة', sql: 3 })
}

export async function deleteTask(id: string): Promise<void> {
  const { error } = await client().from('tasks').delete().eq('id', id)
  if (error) throw dbError(error, { fallback: 'مش قادر أمسح المهمة', sql: 3 })
}

/* ---------------- counters ---------------- */

export async function fetchCounters(): Promise<Counter[]> {
  const { data, error } = await client()
    .from('counters')
    .select('id, user_id, label, unit, step, position, archived')
    .eq('archived', false)
    .order('position', { ascending: true })
  if (error) {
    if (missing(error)) return []
    throw error
  }
  return (data ?? []) as Counter[]
}

export async function createCounter(input: {
  user_id: string
  label: string
  unit: string | null
  step: number
  position: number
}): Promise<void> {
  const { error } = await client().from('counters').insert(input)
  if (error) throw dbError(error, { fallback: 'مش قادر أضيف العداد', sql: 3 })
}

export async function deleteCounter(id: string): Promise<void> {
  const { error } = await client().from('counters').delete().eq('id', id)
  if (error) throw error
}

export async function fetchCounterValues(date: string): Promise<CounterValue[]> {
  const { data, error } = await client()
    .from('counter_values')
    .select('counter_id, log_date, value')
    .eq('log_date', date)
  if (error) {
    if (missing(error)) return []
    throw error
  }
  return (data ?? []) as CounterValue[]
}

export async function setCounterValue(
  counterId: string,
  userId: string,
  date: string,
  value: number,
): Promise<void> {
  const { error } = await client()
    .from('counter_values')
    .upsert(
      { counter_id: counterId, user_id: userId, log_date: date, value, updated_at: new Date().toISOString() },
      { onConflict: 'counter_id,log_date' },
    )
  if (error) throw dbError(error, { fallback: 'مش قادر أحفظ الرقم', sql: 3 })
}

/* ---------------- friends ---------------- */

export async function fetchFriends(myId: string): Promise<Profile[]> {
  const { data, error } = await client().from('friendships').select('user_a, user_b, created_at')

  if (error) {
    if (!missing(error)) throw dbError(error, { fallback: 'مش قادر أجيب الأصحاب', sql: 5 })
    // 005 has not been run yet: fall back to the single partner link
    const profiles = await fetchProfiles()
    return profiles.filter((person) => person.id !== myId && person.partner_id === myId)
  }

  const ids = new Set<string>()
  for (const row of (data ?? []) as { user_a: string; user_b: string }[]) {
    const other = row.user_a === myId ? row.user_b : row.user_a
    if (other && other !== myId) ids.add(other)
  }
  if (ids.size === 0) return []

  const profiles = await fetchProfiles()
  return profiles.filter((person) => ids.has(person.id))
}

export type InviteLink = {
  code: string
  created_at: string
  used_at: string | null
  used_by: string | null
}

export async function fetchInvites(): Promise<InviteLink[]> {
  const { data, error } = await client()
    .from('invites')
    .select('code, created_at, used_at, used_by')
    .order('created_at', { ascending: false })
    .limit(30)
  if (error) {
    if (missing(error)) return []
    throw dbError(error, { fallback: 'مش قادر أجيب اللينكات', sql: 5 })
  }
  return (data ?? []) as InviteLink[]
}

export async function revokeInvite(code: string): Promise<void> {
  const { error } = await client().rpc('revoke_invite', { invite_code: code })
  if (error) {
    const mapped = inviteError(error.message, 'مش قادر ألغي اللينك')
    throw withDetail(mapped.message, mapped.detail)
  }
}

/* ---------------- challenges ---------------- */

export async function fetchChallenges(): Promise<Challenge[]> {
  const { data, error } = await client()
    .from('challenges')
    .select('*')
    .order('created_at', { ascending: false })
    .limit(40)
  if (error) {
    if (missing(error)) return []
    throw dbError(error, { fallback: 'مش قادر أجيب التحديات', sql: 4 })
  }
  return (data ?? []) as Challenge[]
}

export async function createChallenge(input: {
  opponentId: string
  metric: Challenge['metric']
  days: number
  target: number
  startsOn: string
  endsOn: string
}): Promise<void> {
  const { data: auth } = await client().auth.getUser()
  const me = auth.user
  if (!me) throw new Error('مش مسجل دخول')
  const payload = {
    created_by: me.id,
    opponent_id: input.opponentId,
    metric: input.metric,
    days: input.days,
    target: input.target,
    starts_on: input.startsOn,
    ends_on: input.endsOn,
  }
  let { error } = await client().from('challenges').insert(payload)
  if (error && isMissingColumn(error, 'target')) {
    // 005 has not been run yet: the challenge still works, without a target
    const { target: _target, ...rest } = payload
    const retry = await client().from('challenges').insert(rest)
    error = retry.error
  }
  if (error) throw dbError(error, { fallback: 'مش قادر أبعت التحدي', sql: 4 })
}

export async function respondChallenge(id: string, accept: boolean): Promise<void> {
  const { error } = await client()
    .from('challenges')
    .update({ status: accept ? 'active' : 'declined', accepted_at: new Date().toISOString() })
    .eq('id', id)
  if (error) throw dbError(error, { fallback: 'مش قادر أرد على التحدي', sql: 4 })
}

export async function deleteChallenge(id: string): Promise<void> {
  const { error } = await client().from('challenges').delete().eq('id', id)
  if (error) throw dbError(error, { fallback: 'مش قادر أمسح التحدي', sql: 4 })
}

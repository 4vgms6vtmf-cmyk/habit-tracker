import { supabase } from './supabase'
import type { DailyLog, Profile } from './types'

function client() {
  if (!supabase) throw new Error('Supabase مش متظبط')
  return supabase
}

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

export async function fetchProfiles(): Promise<Profile[]> {
  const { data, error } = await client()
    .from('profiles')
    .select('id, display_name, city, country, method, current_book')
    .order('id', { ascending: true })
  if (error) throw error
  return (data ?? []) as Profile[]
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
  patch: Partial<Omit<Profile, 'id'>>,
): Promise<void> {
  const { error } = await client().from('profiles').update(patch).eq('id', id)
  if (error) throw error
}

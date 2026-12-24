import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from './supabase'
import { ensureProfile } from './db'

type AuthState = {
  session: Session | null
  user: User | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<string | null>
  signUp: (email: string, password: string) => Promise<string | null>
  signOut: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

function translateAuthError(message: string): string {
  const m = message.toLowerCase()
  if (m.includes('invalid login credentials')) return 'الإيميل أو الباسورد غلط'
  if (m.includes('email not confirmed')) return 'لازم تأكد الإيميل الأول من الرسالة اللي وصلتك'
  if (m.includes('user already registered')) return 'الإيميل ده مسجل قبل كده، جرب تسجل دخول'
  if (m.includes('password should be at least')) return 'الباسورد قصير، خليه 6 حروف أو أكتر'
  if (m.includes('signups not allowed') || m.includes('signup is disabled'))
    return 'التسجيل مقفول دلوقتي. الحسابين اتعملوا خلاص'
  if (m.includes('rate limit') || m.includes('too many requests')) return 'محاولات كتير، استنى شوية وجرب تاني'
  if (m.includes('invalid email')) return 'الإيميل مش صح'
  if (m.includes('failed to fetch') || m.includes('network')) return 'مشكلة في النت، جرب تاني'
  return message
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }
    let alive = true
    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!alive) return
        setSession(data.session ?? null)
        setLoading(false)
      })
      .catch(() => {
        if (alive) setLoading(false)
      })

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next ?? null)
    })
    return () => {
      alive = false
      sub.subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    const user = session?.user
    if (!user) return
    ensureProfile(user.id, user.email).catch(() => {
      /* profile row is created by the DB trigger too */
    })
  }, [session])

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) return 'Supabase مش متظبط'
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    return error ? translateAuthError(error.message) : null
  }, [])

  const signUp = useCallback(async (email: string, password: string) => {
    if (!supabase) return 'Supabase مش متظبط'
    const { error } = await supabase.auth.signUp({ email: email.trim(), password })
    return error ? translateAuthError(error.message) : null
  }, [])

  const signOut = useCallback(async () => {
    if (!supabase) return
    await supabase.auth.signOut()
  }, [])

  const value = useMemo<AuthState>(
    () => ({
      session,
      user: session?.user ?? null,
      loading,
      signIn,
      signUp,
      signOut,
    }),
    [session, loading, signIn, signUp, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}

import { useEffect, useState } from 'react'
import { useAuth } from '../lib/auth'
import { fetchProfiles, updateProfile } from '../lib/db'
import type { Profile } from '../lib/types'

const METHODS: { value: number; label: string }[] = [
  { value: 5, label: 'الهيئة المصرية العامة للمساحة (مصر)' },
  { value: 4, label: 'أم القرى (مكة)' },
  { value: 3, label: 'رابطة العالم الإسلامي' },
  { value: 2, label: 'الجمعية الإسلامية لأمريكا الشمالية' },
  { value: 1, label: 'جامعة العلوم الإسلامية بكراتشي' },
  { value: 8, label: 'منطقة الخليج' },
  { value: 13, label: 'ديانت (تركيا)' },
]

export default function Settings() {
  const { user, signOut } = useAuth()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')

  useEffect(() => {
    if (!user) return
    let alive = true
    fetchProfiles()
      .then((profiles) => {
        if (!alive) return
        const mine = profiles.find((p) => p.id === user.id)
        if (mine) setProfile(mine)
        else setProfile({ id: user.id, display_name: '', city: 'Cairo', country: 'Egypt', method: 5, current_book: '' })
      })
      .catch(() => {
        if (alive) setStatus('error')
      })
    return () => {
      alive = false
    }
  }, [user])

  async function save() {
    if (!profile) return
    setStatus('saving')
    try {
      await updateProfile(profile.id, {
        display_name: profile.display_name?.trim() || null,
        city: profile.city?.trim() || 'Cairo',
        country: profile.country?.trim() || 'Egypt',
        method: profile.method ?? 5,
        current_book: profile.current_book?.trim() || null,
      })
      setStatus('saved')
    } catch {
      setStatus('error')
    }
  }

  const field = 'w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-[14px] text-slate-100 outline-none focus:border-emerald-400/60'

  return (
    <div>
      <header className="mb-4 px-1">
        <p className="text-[12px] text-slate-400">{user?.email}</p>
        <h1 className="text-xl font-bold text-slate-50">الإعدادات</h1>
      </header>

      {profile ? (
        <div className="space-y-3">
          <label className="block">
            <span className="mb-1 block px-1 text-[12px] text-slate-400">اسمك</span>
            <input
              type="text"
              value={profile.display_name ?? ''}
              onChange={(e) => setProfile({ ...profile, display_name: e.target.value })}
              className={field}
              placeholder="اسمك اللي هيظهر لصاحبك"
            />
          </label>

          <div className="flex gap-3">
            <label className="block flex-1">
              <span className="mb-1 block px-1 text-[12px] text-slate-400">المدينة</span>
              <input
                type="text"
                dir="ltr"
                value={profile.city ?? ''}
                onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                className={`${field} text-left`}
                placeholder="Cairo"
              />
            </label>
            <label className="block flex-1">
              <span className="mb-1 block px-1 text-[12px] text-slate-400">البلد</span>
              <input
                type="text"
                dir="ltr"
                value={profile.country ?? ''}
                onChange={(e) => setProfile({ ...profile, country: e.target.value })}
                className={`${field} text-left`}
                placeholder="Egypt"
              />
            </label>
          </div>

          <label className="block">
            <span className="mb-1 block px-1 text-[12px] text-slate-400">طريقة حساب مواعيد الصلاة</span>
            <select
              value={profile.method ?? 5}
              onChange={(e) => setProfile({ ...profile, method: Number(e.target.value) })}
              className={field}
            >
              {METHODS.map((m) => (
                <option key={m.value} value={m.value} className="bg-slate-900">
                  {m.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1 block px-1 text-[12px] text-slate-400">الكتاب اللي بتقراه دلوقتي</span>
            <input
              type="text"
              value={profile.current_book ?? ''}
              onChange={(e) => setProfile({ ...profile, current_book: e.target.value })}
              className={field}
              placeholder="اسم الكتاب"
            />
          </label>

          <button
            type="button"
            onClick={save}
            disabled={status === 'saving'}
            className="w-full rounded-xl bg-emerald-500 py-3 font-semibold text-slate-950 transition active:scale-[0.99] disabled:opacity-60"
          >
            {status === 'saving' ? 'بيتحفظ…' : 'حفظ'}
          </button>
          {status === 'saved' ? (
            <p className="px-1 text-[12px] text-emerald-400">اتحفظ ✓</p>
          ) : null}
          {status === 'error' ? (
            <p className="px-1 text-[12px] text-rose-400">مش قادر يحفظ، جرب تاني</p>
          ) : null}
        </div>
      ) : (
        <p className="px-1 text-[13px] text-slate-400">بنحمل…</p>
      )}

      <div className="mt-8 space-y-2">
        <button
          type="button"
          onClick={() => void signOut()}
          className="w-full rounded-xl border border-white/10 bg-white/[0.03] py-3 text-[14px] text-slate-300 active:scale-[0.99]"
        >
          تسجيل خروج
        </button>
        <p className="px-1 pt-2 text-[11px] leading-6 text-slate-500">
          الموقع خاص بيكم إنتوا الاتنين. بعد ما تعملوا الحسابين، اقفلوا التسجيل من Supabase:
          <span dir="ltr" className="mt-1 block text-[11px] text-slate-500">
            Authentication → Sign In / Providers → Email → Disable sign ups
          </span>
        </p>
      </div>
    </div>
  )
}

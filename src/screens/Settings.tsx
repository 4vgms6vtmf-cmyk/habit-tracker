import { useEffect, useState } from 'react'
import { useAuth } from '../lib/auth'
import { fetchProfiles, updateProfile } from '../lib/db'
import type { Profile } from '../lib/types'
import Card from '../components/Card'
import Section from '../components/Section'

const METHODS: { value: number; label: string }[] = [
  { value: 5, label: 'الهيئة المصرية العامة للمساحة' },
  { value: 4, label: 'أم القرى — مكة' },
  { value: 3, label: 'رابطة العالم الإسلامي' },
  { value: 2, label: 'الجمعية الإسلامية لأمريكا الشمالية' },
  { value: 1, label: 'جامعة العلوم الإسلامية — كراتشي' },
  { value: 8, label: 'منطقة الخليج' },
  { value: 13, label: 'ديانت — تركيا' },
]

export default function Settings() {
  const { user, signOut } = useAuth()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [partner, setPartner] = useState<Profile | null>(null)
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle')

  useEffect(() => {
    if (!user) return
    let alive = true
    fetchProfiles()
      .then((profiles) => {
        if (!alive) return
        const mine = profiles.find((p) => p.id === user.id)
        const other = profiles.find((p) => p.id !== user.id) ?? null
        setPartner(other)
        setProfile(
          mine ?? {
            id: user.id,
            display_name: '',
            city: 'Cairo',
            country: 'Egypt',
            method: 5,
            current_book: '',
            partner_id: null,
          },
        )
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

  return (
    <div>
      <header className="mb-5 px-1 pt-1">
        <h1 className="font-display text-[27px] leading-none text-cream">الإعدادات</h1>
        <p className="mt-2 text-[11px] text-muted">{user?.email}</p>
      </header>

      {profile ? (
        <>
          <Section title="عنك">
            <Card className="space-y-3 p-4">
              <label className="block">
                <span className="mb-1.5 block text-[10.5px] text-muted">الاسم</span>
                <input
                  type="text"
                  value={profile.display_name ?? ''}
                  onChange={(e) => setProfile({ ...profile, display_name: e.target.value })}
                  className="field"
                  placeholder="اسمك اللي هيظهر لصاحبك"
                />
              </label>

              <div className="flex gap-2.5">
                <label className="block flex-1">
                  <span className="mb-1.5 block text-[10.5px] text-muted">المدينة</span>
                  <input
                    type="text"
                    dir="ltr"
                    value={profile.city ?? ''}
                    onChange={(e) => setProfile({ ...profile, city: e.target.value })}
                    className="field text-left"
                    placeholder="Cairo"
                  />
                </label>
                <label className="block flex-1">
                  <span className="mb-1.5 block text-[10.5px] text-muted">البلد</span>
                  <input
                    type="text"
                    dir="ltr"
                    value={profile.country ?? ''}
                    onChange={(e) => setProfile({ ...profile, country: e.target.value })}
                    className="field text-left"
                    placeholder="Egypt"
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1.5 block text-[10.5px] text-muted">حساب مواعيد الصلاة</span>
                <select
                  value={profile.method ?? 5}
                  onChange={(e) => setProfile({ ...profile, method: Number(e.target.value) })}
                  className="field"
                >
                  {METHODS.map((method) => (
                    <option key={method.value} value={method.value} className="bg-ink2">
                      {method.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="mb-1.5 block text-[10.5px] text-muted">الكتاب الحالي</span>
                <input
                  type="text"
                  value={profile.current_book ?? ''}
                  onChange={(e) => setProfile({ ...profile, current_book: e.target.value })}
                  className="field"
                  placeholder="اسم الكتاب"
                />
              </label>

              <button
                type="button"
                onClick={() => void save()}
                disabled={status === 'saving'}
                className="w-full rounded-full bg-gold py-3 text-[13px] font-semibold text-ink transition active:scale-[0.99] disabled:opacity-60"
              >
                {status === 'saving' ? 'بيتحفظ…' : 'حفظ'}
              </button>
              {status === 'saved' ? <p className="text-[11px] text-mint">اتحفظ</p> : null}
              {status === 'error' ? <p className="text-[11px] text-rose">مش قادر يحفظ</p> : null}
            </Card>
          </Section>

          <Section title="الشريك">
            <Card className="flex items-center justify-between px-4 py-3.5">
              <span className="text-[12.5px] text-cream">
                {partner?.display_name?.trim() || (partner ? 'صاحبك' : 'لسه مفيش حد مربوط')}
              </span>
              <span className={`text-[10.5px] ${partner ? 'text-mint' : 'text-muted'}`}>
                {partner ? 'مربوط' : 'من صفحة «إحنا»'}
              </span>
            </Card>
          </Section>
        </>
      ) : (
        <p className="px-1 text-[12px] text-muted">بنحمل…</p>
      )}

      <Section title="الحساب">
        <button
          type="button"
          onClick={() => void signOut()}
          className="w-full rounded-full border border-line py-3 text-[13px] text-muted transition active:bg-white/[0.03]"
        >
          تسجيل خروج
        </button>
      </Section>

      <p className="px-1 pb-2 text-[10.5px] leading-6 text-muted">
        بياناتكم محفوظة على Supabase، وكل واحد بيقدر يكتب بياناته هو بس. بعد ما تعملوا الحسابين اقفلوا
        التسجيل من لوحة Supabase.
      </p>
    </div>
  )
}

import { useState } from 'react'
import { useAuth } from '../lib/auth'

export default function Login() {
  const { signIn, signUp } = useAuth()
  const [mode, setMode] = useState<'in' | 'up'>('in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setDone(null)
    setBusy(true)
    const message = mode === 'in' ? await signIn(email, password) : await signUp(email, password)
    setBusy(false)
    if (message) {
      setError(message)
      return
    }
    if (mode === 'up') setDone('الحساب اتعمل. لو ظهرلك "اتأكد من الإيميل" افتح الرسالة وأكد، وبعدها سجل دخول.')
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-10">
      <div className="mb-8 text-center">
        <svg viewBox="0 0 24 24" className="mx-auto mb-3 h-10 w-10 text-emerald-400" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20.5 14.6A8.5 8.5 0 1 1 9.4 3.5a6.8 6.8 0 0 0 11.1 11.1Z" />
        </svg>
        <h1 className="text-2xl font-bold text-slate-50">عادتنا</h1>
        <p className="mt-1 text-[13px] text-slate-400">متابعة العادات بينك وبين صاحبك</p>
      </div>

      <form onSubmit={submit} className="space-y-3">
        <label className="block">
          <span className="mb-1 block text-[12px] text-slate-400">الإيميل</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            dir="ltr"
            className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left text-slate-100 outline-none focus:border-emerald-400/60"
            placeholder="you@example.com"
          />
        </label>

        <label className="block">
          <span className="mb-1 block text-[12px] text-slate-400">الباسورد</span>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            dir="ltr"
            className="w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-left text-slate-100 outline-none focus:border-emerald-400/60"
            placeholder="••••••"
          />
        </label>

        {error ? <p className="text-[13px] text-rose-400">{error}</p> : null}
        {done ? <p className="text-[13px] text-emerald-400">{done}</p> : null}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-emerald-500 py-3 font-semibold text-slate-950 transition active:scale-[0.99] disabled:opacity-60"
        >
          {busy ? 'لحظة…' : mode === 'in' ? 'دخول' : 'إنشاء حساب'}
        </button>
      </form>

      <button
        type="button"
        onClick={() => {
          setMode(mode === 'in' ? 'up' : 'in')
          setError(null)
          setDone(null)
        }}
        className="mt-5 text-center text-[13px] text-slate-400 underline decoration-dotted"
      >
        {mode === 'in' ? 'معندكش حساب؟ اعمل حساب جديد' : 'عندك حساب؟ سجل دخول'}
      </button>

      {mode === 'up' ? (
        <p className="mt-4 text-center text-[11px] leading-6 text-slate-500">
          اعملوا حسابين بس (إنت وصاحبك)، وبعدها اقفلوا التسجيل من Supabase:
          <span dir="ltr" className="mt-1 block text-[11px] text-slate-500">
            Authentication → Sign In / Providers → Email → Disable sign ups
          </span>
        </p>
      ) : null}
    </div>
  )
}

import { useState } from 'react'
import { useAuth } from '../lib/auth'
import Icon from '../components/Icon'

export default function Login({ inviteCode }: { inviteCode?: string }) {
  const { signIn, signUp } = useAuth()
  const [mode, setMode] = useState<'in' | 'up'>(inviteCode ? 'up' : 'in')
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
    if (mode === 'up') setDone('تمام. لو ظهرلك تأكيد إيميل، افتح الرسالة وأكد وبعدها سجّل دخول.')
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[430px] flex-col justify-center px-6 py-10">
      <div className="mb-9">
        <span className="text-gold">
          <Icon name="moon" className="h-7 w-7" strokeWidth={1.4} />
        </span>
        <h1 className="mt-4 font-display text-[38px] leading-none text-cream">عادتنا</h1>
        <p className="mt-2.5 text-[12.5px] leading-6 text-muted">
          {inviteCode
            ? 'صاحبك دعاك. اعمل حسابك وهنربطكوا على طول.'
            : 'متابعة العادات بينك وبين صاحبك.'}
        </p>
      </div>

      <form onSubmit={submit} className="space-y-3">
        <label className="block">
          <span className="mb-1.5 block text-[10.5px] text-muted">الإيميل</span>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            dir="ltr"
            className="field text-left"
            placeholder="you@example.com"
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-[10.5px] text-muted">الباسورد</span>
          <input
            type="password"
            required
            minLength={6}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            dir="ltr"
            className="field text-left"
            placeholder="••••••"
          />
        </label>

        {error ? <p className="text-[12px] text-rose">{error}</p> : null}
        {done ? <p className="text-[12px] text-mint">{done}</p> : null}

        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-full bg-gold py-3.5 text-[13.5px] font-semibold text-ink transition active:scale-[0.99] disabled:opacity-60"
        >
          {busy ? 'لحظة…' : mode === 'in' ? 'دخول' : 'اعمل الحساب'}
        </button>
      </form>

      <button
        type="button"
        onClick={() => {
          setMode(mode === 'in' ? 'up' : 'in')
          setError(null)
          setDone(null)
        }}
        className="mt-6 self-start text-[11.5px] text-muted underline decoration-line underline-offset-4"
      >
        {mode === 'in' ? 'معندكش حساب؟ اعمل واحد' : 'عندك حساب؟ سجّل دخول'}
      </button>
    </div>
  )
}

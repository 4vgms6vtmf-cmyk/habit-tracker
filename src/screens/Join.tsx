import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { claimInvite } from '../lib/db'
import Login from './Login'
import Icon from '../components/Icon'

function messageFor(raw: string): string {
  const text = raw.toLowerCase()
  if (text.includes('invalid_invite')) return 'اللينك مش صح أو خلص.'
  if (text.includes('invite_used')) return 'اللينك ده اتستخدم قبل كده.'
  if (text.includes('own_invite')) return 'ده لينكك إنت. ابعته لصاحبك.'
  if (text.includes('already_linked')) return 'إنت مربوط بشخص تاني بالفعل.'
  if (text.includes('host_already_linked')) return 'صاحب الدعوة مربوط بشخص تاني.'
  return 'مش قادر أكمّل الدعوة. جرّب تاني.'
}

export default function Join() {
  const { code } = useParams<{ code: string }>()
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [state, setState] = useState<'claiming' | 'error'>('claiming')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!user || !code) return
    let alive = true
    claimInvite(code)
      .then(() => {
        if (alive) navigate('/us', { replace: true })
      })
      .catch((err) => {
        if (!alive) return
        setError(messageFor(err instanceof Error ? err.message : ''))
        setState('error')
      })
    return () => {
      alive = false
    }
  }, [user, code, navigate])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-[12px] text-muted">لحظة…</div>
    )
  }

  if (!user) return <Login inviteCode={code} />

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[430px] flex-col justify-center px-6">
      {state === 'claiming' ? (
        <p className="text-[13px] text-muted">بنربط حسابك بصاحبك…</p>
      ) : (
        <div>
          <span className="text-rose">
            <Icon name="close" className="h-6 w-6" />
          </span>
          <h1 className="mt-4 font-display text-[26px] leading-tight text-cream">الدعوة مش ماشية</h1>
          <p className="mt-2 text-[12.5px] leading-6 text-muted">{error}</p>
          <button
            type="button"
            onClick={() => navigate('/', { replace: true })}
            className="mt-6 w-full rounded-full border border-line py-3 text-[12.5px] text-cream"
          >
            روح للرئيسية
          </button>
        </div>
      )}
    </div>
  )
}

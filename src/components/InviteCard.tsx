import { useState } from 'react'
import Card from './Card'
import Icon from './Icon'

export default function InviteCard({
  link,
  busy,
  error,
  detail,
  onCreate,
}: {
  link: string | null
  busy: boolean
  error: string | null
  detail?: string | null
  onCreate: () => void
}) {
  const [copied, setCopied] = useState(false)

  async function share() {
    if (!link) return
    const text = `يلا نتابع عاداتنا مع بعض: ${link}`
    if (navigator.share) {
      try {
        await navigator.share({ title: 'عادتنا', text, url: link })
        return
      } catch {
        /* user cancelled: fall through to copy */
      }
    }
    try {
      await navigator.clipboard.writeText(link)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2200)
    } catch {
      setCopied(false)
    }
  }

  return (
    <Card className="p-5">
      <div className="flex items-center gap-2 text-gold">
        <Icon name="users" className="h-4 w-4" />
        <span className="text-[11px]">دعوة</span>
      </div>

      <h2 className="mt-3 font-display text-[26px] leading-tight text-cream">ادعو صاحبك</h2>
      <p className="mt-2 text-[13px] leading-7 text-muted">
        ابعتله اللينك، يعمل حسابه في نص دقيقة، ويتربط بحسابك. اللينك بيتفتح مرة واحدة بس.
      </p>

      {link ? (
        <div className="mt-4">
          <div className="rounded-2xl border border-line bg-ink3/60 px-3 py-2.5">
            <p dir="ltr" className="truncate text-left text-[11px] text-muted">
              {link}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void share()}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-full bg-gold py-3 text-[13px] font-semibold text-ink transition active:scale-[0.99]"
          >
            <Icon name="share" className="h-4 w-4" strokeWidth={1.9} />
            {copied ? 'اتنسخ اللينك' : 'ابعت اللينك'}
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onCreate}
          disabled={busy}
          className="mt-4 w-full rounded-full bg-gold py-3 text-[13px] font-semibold text-ink transition active:scale-[0.99] disabled:opacity-60"
        >
          {busy ? 'بيجهز اللينك…' : 'اعمل لينك دعوة'}
        </button>
      )}

      {error ? (
        <div className="mt-3">
          <p className="text-[12px] text-rose">{error}</p>
          {detail ? (
            <p dir="ltr" className="mt-1 break-words text-left text-[9.5px] leading-4 text-muted/70">
              {detail}
            </p>
          ) : null}
        </div>
      ) : null}
    </Card>
  )
}

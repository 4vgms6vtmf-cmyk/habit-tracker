import Icon from './Icon'
import type { IconName } from './Icon'
import { ar } from '../lib/date'

const AR_DIGITS = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩']

function parse(raw: string): number {
  const western = raw.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))
  const digits = western.replace(/[^\d]/g, '')
  return digits ? Number(digits) : 0
}

export default function NumberTile({
  label,
  value,
  onChange,
  step = 1,
  max = 9999,
  icon,
  unit,
}: {
  label: string
  value: number
  onChange: (next: number) => void
  step?: number
  max?: number
  icon: IconName
  unit?: string
}) {
  const clamp = (n: number) => Math.min(max, Math.max(0, Math.round(n)))

  return (
    <div className="card p-4">
      <div className="flex items-center justify-between">
        <span className="text-[11px] text-muted">{label}</span>
        <span className="text-muted/70">
          <Icon name={icon} className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-2 flex items-center justify-between gap-1">
        <button
          type="button"
          aria-label={`نقص ${label}`}
          onClick={() => onChange(clamp(value - step))}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-muted active:bg-white/5"
        >
          <Icon name="minus" className="h-3.5 w-3.5" />
        </button>

        <div className="flex flex-1 items-baseline justify-center gap-1">
          <input
            type="text"
            inputMode="numeric"
            aria-label={label}
            value={value === 0 ? '' : ar(value)}
            placeholder="٠"
            onChange={(e) => onChange(clamp(parse(e.target.value)))}
            className="tabular w-full bg-transparent text-center font-display text-[30px] leading-none text-cream outline-none placeholder:text-muted/40"
          />
          {unit ? <span className="shrink-0 text-[10px] text-muted">{unit}</span> : null}
        </div>

        <button
          type="button"
          aria-label={`زود ${label}`}
          onClick={() => onChange(clamp(value + step))}
          className="flex h-8 w-8 items-center justify-center rounded-full border border-line text-muted active:bg-white/5"
        >
          <Icon name="plus" className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  )
}

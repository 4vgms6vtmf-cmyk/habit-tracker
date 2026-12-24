import type { ReactNode } from 'react'

type NumberFieldProps = {
  label: string
  value: number
  onChange: (next: number) => void
  step?: number
  max?: number
  icon?: ReactNode
  suffix?: string
}

export default function NumberField({
  label,
  value,
  onChange,
  step = 1,
  max = 9999,
  icon,
  suffix,
}: NumberFieldProps) {
  const clamp = (n: number) => Math.min(max, Math.max(0, Math.round(n)))

  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
      <div className="mb-2 flex items-center gap-2">
        {icon ? <span className="text-slate-300">{icon}</span> : null}
        <span className="text-[13px] text-slate-300">{label}</span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onChange(clamp(value + step))}
          className="h-9 w-9 rounded-xl border border-white/10 bg-white/5 text-lg font-semibold text-slate-200 active:scale-95"
          aria-label={`زود ${label}`}
        >
          +
        </button>
        <div className="flex flex-1 items-baseline justify-center gap-1">
          <input
            type="number"
            inputMode="numeric"
            value={value === 0 ? '' : value}
            placeholder="0"
            onChange={(e) => onChange(clamp(Number(e.target.value)))}
            className="w-full bg-transparent text-center text-2xl font-semibold text-slate-50 outline-none"
          />
          {suffix ? <span className="text-[11px] text-slate-400">{suffix}</span> : null}
        </div>
        <button
          type="button"
          onClick={() => onChange(clamp(value - step))}
          className="h-9 w-9 rounded-xl border border-white/10 bg-white/5 text-lg font-semibold text-slate-200 active:scale-95"
          aria-label={`نقص ${label}`}
        >
          −
        </button>
      </div>
    </div>
  )
}

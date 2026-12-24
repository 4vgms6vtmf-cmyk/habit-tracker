import type { ReactNode } from 'react'

type ToggleProps = {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  hint?: string
  icon?: ReactNode
  tone?: 'default' | 'passed'
}

export default function Toggle({ checked, onChange, label, hint, icon, tone = 'default' }: ToggleProps) {
  const ring =
    tone === 'passed' && !checked
      ? 'border-amber-400/60 bg-amber-400/5'
      : checked
        ? 'border-emerald-400/40 bg-emerald-400/10'
        : 'border-white/10 bg-white/[0.03]'

  return (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-right transition active:scale-[0.99] ${ring}`}
      aria-pressed={checked}
    >
      <span className="flex items-center gap-2.5">
        {icon ? <span className="text-slate-300">{icon}</span> : null}
        <span className="flex flex-col">
          <span className="text-[15px] font-medium text-slate-100">{label}</span>
          {hint ? <span className="text-[11px] text-slate-400">{hint}</span> : null}
        </span>
      </span>
      <span
        className={`relative h-7 w-12 shrink-0 rounded-full transition ${
          checked ? 'bg-emerald-500' : 'bg-slate-700'
        }`}
      >
        <span
          className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${
            checked ? 'right-6' : 'right-1'
          }`}
        />
      </span>
    </button>
  )
}

import Icon from './Icon'
import type { IconName } from './Icon'

export default function HabitTile({
  label,
  icon,
  checked,
  onToggle,
  delay = 0,
}: {
  label: string
  icon: IconName
  checked: boolean
  onToggle: () => void
  delay?: number
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={checked}
      style={{ animationDelay: `${delay}ms` }}
      className={`card animate-rise flex flex-1 flex-col items-start gap-2.5 p-4 text-right transition-colors ${
        checked ? 'border-mint/35 bg-mint/[0.07]' : ''
      }`}
    >
      <span
        className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
          checked ? 'bg-mint text-ink' : 'bg-white/[0.05] text-muted'
        }`}
      >
        <Icon name={icon} />
      </span>
      <span className="text-[14px] font-medium text-cream">{label}</span>
      <span className={`text-[11px] ${checked ? 'text-mint' : 'text-muted'}`}>
        {checked ? 'خلصت' : 'لسه'}
      </span>
    </button>
  )
}

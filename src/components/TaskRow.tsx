import Icon from './Icon'

export default function TaskRow({
  title,
  done,
  meta,
  overdue,
  onToggle,
  onDelete,
  showDelete = true,
}: {
  title: string
  done: boolean
  meta: string[]
  overdue?: boolean
  onToggle: () => void
  onDelete: () => void
  showDelete?: boolean
}) {
  return (
    <div className="flex items-start gap-3 border-b border-line px-1 py-3 last:border-0">
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={done}
        aria-label={done ? 'رجّعها' : 'خلصتها'}
        className={`mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full border transition-colors ${
          done ? 'border-mint bg-mint text-ink' : 'border-line text-transparent'
        }`}
      >
        <Icon name="check" className="h-3 w-3" strokeWidth={2.6} />
      </button>

      <div className="min-w-0 flex-1">
        <p className={`text-[14px] leading-6 ${done ? 'text-muted line-through' : 'text-cream'}`}>
          {title}
        </p>
        {meta.length > 0 ? (
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-muted">
            {meta.map((item, index) => (
              <span key={item} className={index === 0 ? '' : overdue ? 'text-rose' : 'text-muted'}>
                {index === 0 ? item : `· ${item}`}
              </span>
            ))}
          </p>
        ) : null}
      </div>

      {showDelete ? (
        <button
          type="button"
          onClick={onDelete}
          aria-label="امسح المهمة"
          className="mt-0.5 text-muted/40 transition-colors active:text-rose"
        >
          <Icon name="trash" className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  )
}

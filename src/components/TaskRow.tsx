import Icon from './Icon'

export default function TaskRow({
  title,
  done,
  meta,
  overdue,
  isPrivate,
  onToggle,
  onDelete,
  showDelete = true,
}: {
  title: string
  done: boolean
  meta: string[]
  overdue?: boolean
  isPrivate?: boolean
  onToggle: () => void
  onDelete: () => void
  showDelete?: boolean
}) {
  return (
    <div className="flex items-start gap-3 px-1 py-3.5">
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={done}
        aria-label={done ? 'رجّعها' : 'خلصتها'}
        className={`mt-[3px] flex h-[23px] w-[23px] shrink-0 items-center justify-center rounded-full border transition-colors ${
          done
            ? 'border-mint/60 bg-mint/85 text-ink'
            : 'border-line text-transparent active:border-mint/50'
        }`}
      >
        <Icon name="check" className="h-3 w-3" strokeWidth={2.6} />
      </button>

      <div className="min-w-0 flex-1">
        <p
          className={`text-[14px] leading-6 ${
            done ? 'text-muted/70 line-through decoration-muted/40' : 'text-cream'
          }`}
        >
          {title}
        </p>
        {isPrivate || meta.length > 0 ? (
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            {isPrivate ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-gold/20 px-1.5 py-[1px] text-[9.5px] leading-4 text-gold/80">
                <Icon name="lock" className="h-[9px] w-[9px]" />
                خاصة
              </span>
            ) : null}
            {meta.map((item, index) => (
              <span
                key={item}
                className={`text-[10.5px] leading-4 ${
                  overdue && index === meta.length - 1 ? 'text-rose/75' : 'text-muted/80'
                }`}
              >
                {index === 0 ? item : `· ${item}`}
              </span>
            ))}
          </div>
        ) : null}
      </div>

      {showDelete ? (
        <button
          type="button"
          onClick={onDelete}
          aria-label="امسح المهمة"
          className="-mr-1 mt-1 flex h-7 w-7 shrink-0 items-center justify-center text-muted/30 transition-colors active:text-rose"
        >
          <Icon name="trash" className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  )
}

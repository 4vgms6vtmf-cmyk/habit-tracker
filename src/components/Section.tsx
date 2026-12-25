import type { ReactNode } from 'react'

export default function Section({
  title,
  children,
  action,
  className = '',
}: {
  title: string
  children: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <section className={`mb-6 ${className}`}>
      <div className="mb-2.5 flex items-center gap-2 px-1">
        <span className="h-[3px] w-[3px] rounded-full bg-gold" />
        <h2 className="text-[11px] font-medium text-muted lg:text-[12px]">{title}</h2>
        <span className="h-px flex-1 bg-line" />
        {action}
      </div>
      {children}
    </section>
  )
}

import type { ReactNode } from 'react'

export default function Section({
  title,
  children,
  action,
}: {
  title: string
  children: ReactNode
  action?: ReactNode
}) {
  return (
    <section className="mb-5">
      <div className="mb-2 flex items-center justify-between px-1">
        <h2 className="text-[13px] font-semibold text-slate-400">{title}</h2>
        {action}
      </div>
      <div className="space-y-2">{children}</div>
    </section>
  )
}

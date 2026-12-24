import type { ReactNode } from 'react'

export default function Card({
  children,
  className = '',
  delay,
  as = 'div',
}: {
  children: ReactNode
  className?: string
  delay?: number
  as?: 'div' | 'section'
}) {
  const Tag = as
  return (
    <Tag
      className={`card animate-rise ${className}`}
      style={delay ? { animationDelay: `${delay}ms` } : undefined}
    >
      {children}
    </Tag>
  )
}

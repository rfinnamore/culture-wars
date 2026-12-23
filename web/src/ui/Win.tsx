import type { ReactNode } from 'react'

export interface WinProps {
  title?: ReactNode
  children: ReactNode
}

export function Win({ title, children }: WinProps) {
  return (
    <section className="win stack">
      {title && <h2>{title}</h2>}
      {children}
    </section>
  )
}

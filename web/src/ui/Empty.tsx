import type { ReactNode } from 'react'

export interface EmptyProps {
  title: ReactNode
  text?: ReactNode
  children?: ReactNode
}

export function Empty({ title, text, children }: EmptyProps) {
  return (
    <div className="empty">
      <p>{title}</p>
      {text && <p className="muted">{text}</p>}
      {children}
    </div>
  )
}

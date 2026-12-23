import type { ButtonHTMLAttributes, ReactNode } from 'react'

export interface BtnProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> {
  kind?: 'gold' | 'armed' | 'danger'
  note?: ReactNode
  wide?: boolean
  children?: ReactNode
}

export function Btn({ kind, note, wide, className, children, type = 'button', ...rest }: BtnProps) {
  const classes = ['btn', kind, wide ? 'wide' : '', className].filter(Boolean).join(' ')
  return (
    <button type={type} className={classes} {...rest}>
      {children}
      {note && <small>{note}</small>}
    </button>
  )
}

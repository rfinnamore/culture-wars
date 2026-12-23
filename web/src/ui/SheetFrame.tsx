import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'

export interface SheetFrameProps {
  title: string
  onClose: () => void
  back?: boolean
  children: ReactNode
}

export function SheetFrame({ title, onClose, back = false, children }: SheetFrameProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const behind = document.querySelectorAll<HTMLElement>('#app > header, #app > nav, #app > main')
    for (const el of behind) el.inert = true
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus({ preventScroll: true })
    return () => {
      for (const el of behind) el.inert = false
      document.body.style.overflow = previousOverflow
      if (previous?.isConnected) previous.focus({ preventScroll: true })
    }
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div
      className="veil"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        ref={dialogRef}
        tabIndex={-1}
      >
        <div className="sheet-top">
          <h2>{title}</h2>
          <button ref={closeRef} type="button" className="btn right" onClick={onClose}>
            {back ? 'Back' : 'Close'}
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}

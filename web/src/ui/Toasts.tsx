import { useEffect } from 'react'

export interface Toast {
  id: number
  text: string
  kind: 'success' | 'error'
}

export interface ToastsProps {
  toast: Toast | null
  onDismiss: () => void
}

export function Toasts({ toast, onDismiss }: ToastsProps) {
  useEffect(() => {
    if (!toast) return
    const timeout = window.setTimeout(onDismiss, toast.kind === 'error' ? 7000 : 4000)
    return () => window.clearTimeout(timeout)
  }, [toast, onDismiss])

  return (
    <div className="toasts" id="toasts">
      {toast && (
        <div
          key={toast.id}
          className={toast.kind === 'error' ? 'toast bad' : 'toast'}
          role={toast.kind === 'error' ? 'alert' : 'status'}
        >
          {toast.text}
        </div>
      )}
    </div>
  )
}

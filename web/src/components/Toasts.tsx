export interface ToastMessage {
  id: number
  text: string
  kind: 'success' | 'error'
}

interface ToastsProps {
  toast: ToastMessage | null
  onDismiss: () => void
}

export function Toasts({ toast, onDismiss }: ToastsProps) {
  return (
    <div className="toast-area" aria-live="polite" aria-atomic="true">
      {toast && (
        <div className={`toast ${toast.kind}`}>
          <span>{toast.text}</span>
          <button type="button" onClick={onDismiss} aria-label="Dismiss notification">Close</button>
        </div>
      )}
    </div>
  )
}

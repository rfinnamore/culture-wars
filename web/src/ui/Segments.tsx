export interface SegmentsProps {
  label: string
  items: readonly (readonly [string, string])[]
  value: string
  onPick: (id: string) => void
}

export function Segments({ label, items, value, onPick }: SegmentsProps) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {items.map(([id, text]) => (
        <button
          key={id}
          type="button"
          aria-pressed={id === value}
          data-key={`${label}:${id}`}
          onClick={() => onPick(id)}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

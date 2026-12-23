export type View = 'hubs' | 'cards' | 'vault'

interface TabsProps {
  active: View
  onChange: (view: View) => void
}

const views: { id: View; label: string }[] = [
  { id: 'hubs', label: 'Hubs' },
  { id: 'cards', label: 'Cards' },
  { id: 'vault', label: 'Vault' },
]

export function Tabs({ active, onChange }: TabsProps) {
  return (
    <nav className="view-tabs" aria-label="Game views">
      {views.map((view) => (
        <button
          type="button"
          key={view.id}
          className={active === view.id ? 'view-tab active' : 'view-tab'}
          aria-current={active === view.id ? 'page' : undefined}
          onClick={() => onChange(view.id)}
        >
          {view.label}
        </button>
      ))}
    </nav>
  )
}

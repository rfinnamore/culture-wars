export type View = 'map' | 'cards' | 'vault' | 'clans' | 'ranks' | 'admin'

interface TabsProps {
  active: View
  isAdmin: boolean
  onChange: (view: View) => void
}

const views: { id: View; label: string }[] = [
  { id: 'map', label: 'Map' },
  { id: 'cards', label: 'Cards' },
  { id: 'vault', label: 'Vault' },
  { id: 'clans', label: 'Clans' },
  { id: 'ranks', label: 'Ranks' },
  { id: 'admin', label: 'Admin' },
]

export function Tabs({ active, isAdmin, onChange }: TabsProps) {
  return (
    <nav className="view-tabs" aria-label="Game views">
      {views.filter((view) => view.id !== 'admin' || isAdmin).map((view) => (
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

import { useGame } from '../game'
import { Icon } from './Icon'

const TABS: readonly (readonly [string, string])[] = [
  ['map', 'Map'],
  ['exchange', 'Exchange'],
  ['vault', 'Vault'],
  ['clan', 'Clan'],
  ['ranks', 'Ranks'],
]

export function Tabs() {
  const game = useGame()
  return (
    <nav className="tabs" aria-label="Game">
      {TABS.map(([id, text]) => (
        <button
          key={id}
          type="button"
          className="tab"
          data-key={`tab:${id}`}
          aria-current={game.view === id ? 'page' : undefined}
          onClick={() => game.go(id as typeof game.view)}
        >
          <Icon name={id} size={24} />
          {text}
        </button>
      ))}
    </nav>
  )
}

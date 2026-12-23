import { useGame } from '../game'
import { unreadCount } from '../lib/activity'
import { Icon } from './Icon'
import { Tok } from './Tok'

export function Header() {
  const game = useGame()
  const unread = unreadCount(game)

  return (
    <header className="top">
      <span className="purse">
        {game.wallet === null ? <span className="muted">Loading</span> : <Tok n={game.wallet} size={20} />}
      </span>
      <span className="right" />
      <button
        className="icon"
        type="button"
        data-key="activity"
        aria-label={unread > 0 ? `Activity, ${unread} new` : 'Activity'}
        onClick={() => game.open({ name: 'activity' })}
      >
        <Icon name="bell" size={24} />
        {unread > 0 && (
          <span className="badge" aria-hidden="true">
            {unread}
          </span>
        )}
      </button>
      <button
        className="icon"
        type="button"
        data-key="settings"
        aria-label="Settings"
        onClick={() => game.open({ name: 'settings' })}
      >
        <Icon name="gear" size={24} />
      </button>
    </header>
  )
}

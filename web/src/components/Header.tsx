import { formatTokens } from '../lib/format'

interface HeaderProps {
  username: string
  balance: number
  onSignOut: () => void
}

export function Header({ username, balance, onSignOut }: HeaderProps) {
  return (
    <header className="game-header">
      <div className="wordmark">CULTURE WARS</div>
      <div className="player-status">
        <span className="username">{username}</span>
        <span className="balance" aria-label={`${formatTokens(balance)} Tokens`}>
          {formatTokens(balance)} <span>T</span>
        </span>
        <button className="text-button" type="button" onClick={onSignOut}>
          Sign out
        </button>
      </div>
    </header>
  )
}

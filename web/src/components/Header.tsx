import { formatTokens } from '../lib/format'

interface HeaderProps {
  username: string
  balance: number | null // null until the first load
  clanTag?: string
  onSignOut: () => void
}

export function Header({ username, balance, clanTag, onSignOut }: HeaderProps) {
  return (
    <header className="game-header">
      <div className="wordmark">CULTURE WARS</div>
      <div className="player-status">
        {clanTag && <span className="clan-tag">[{clanTag}]</span>}
        <span className="username">{username}</span>
        <span className="balance" aria-label={balance === null ? 'Balance loading' : `${formatTokens(balance)} Tokens`}>
          {balance === null ? '–' : formatTokens(balance)} <span>T</span>
        </span>
        <button className="text-button" type="button" onClick={onSignOut}>
          Sign out
        </button>
      </div>
    </header>
  )
}

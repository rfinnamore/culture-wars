import { formatTokens } from '../lib/format'
import type { Hub } from '../lib/api'

interface HubCardProps {
  hub: Hub
  isMine: boolean
  armed: boolean
  busy: boolean
  locked: boolean
  onBuyClick: (hub: Hub) => void
  onClaim: (assetId: string) => void
}

export function HubCard({ hub, isMine, armed, busy, locked, onBuyClick, onClaim }: HubCardProps) {
  const ownerName = isMine ? 'You' : hub.owner?.username ?? 'Unowned'

  return (
    <article className={`hub-card${isMine ? ' owned' : ''}`}>
      <div className="hub-card-topline">
        <span className="hub-rarity">{hub.rarity}</span>
        {isMine && <span className="owned-label">You own this</span>}
      </div>
      <h3>{hub.name}</h3>
      <div className="hub-price">
        {formatTokens(hub.current_price)} <span>T</span>
      </div>
      <div className="hub-meta">
        <span>Owner <strong>{ownerName}</strong></span>
        {isMine && <span>Earn {formatTokens(hub.rent_per_day)} T/day</span>}
      </div>
      {isMine ? (
        <button type="button" className="card-button claim-button" disabled={locked} onClick={() => onClaim(hub.id)}>
          {busy ? 'Claiming...' : 'Claim rent'}
        </button>
      ) : (
        <button
          type="button"
          className={`card-button${armed ? ' armed' : ''}`}
          disabled={locked}
          onClick={() => onBuyClick(hub)}
        >
          {busy ? 'Buying...' : armed ? `Confirm ${formatTokens(hub.current_price)} T` : `Buy for ${formatTokens(hub.current_price)} T`}
        </button>
      )}
    </article>
  )
}

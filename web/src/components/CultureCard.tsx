import { formatTokens } from '../lib/format'
import type { Card } from '../lib/api'

interface CultureCardProps {
  card: Card
  marketName: string
  isMine: boolean
  armed: boolean
  busy: boolean
  locked: boolean
  showAction?: boolean
  onBuyClick: (card: Card) => void
  onOpen: (assetId: string) => void
}

export function CultureCard({
  card,
  marketName,
  isMine,
  armed,
  busy,
  locked,
  showAction = true,
  onBuyClick,
  onOpen,
}: CultureCardProps) {
  const ownerName = isMine ? 'You' : card.owner?.username ?? 'Unowned'

  return (
    <article className={`culture-card rarity-${card.rarity}${isMine ? ' owned' : ''}`}>
      <button
        type="button"
        className="culture-card-open"
        onClick={() => onOpen(card.id)}
        aria-label={`View ${card.name} details`}
      >
        <span className="culture-card-topline">
          <span className={`rarity-badge rarity-${card.rarity}`}>{card.rarity}</span>
          <span className="card-market">{marketName}</span>
        </span>
        <span className="culture-card-name">{card.name}</span>
        <span className="culture-card-price">
          {formatTokens(card.current_price)} <span>T</span>
        </span>
        <span className="culture-card-owner">Owner <strong>{ownerName}</strong></span>
      </button>
      {showAction && (
        isMine ? (
          <span className="owned-card-label">You own this</span>
        ) : (
          <button
            type="button"
            className={`card-button${armed ? ' armed' : ''}`}
            disabled={locked}
            onClick={() => onBuyClick(card)}
          >
            {busy ? 'Buying...' : armed ? `Confirm ${formatTokens(card.current_price)} T` : `Buy for ${formatTokens(card.current_price)} T`}
          </button>
        )
      )}
    </article>
  )
}

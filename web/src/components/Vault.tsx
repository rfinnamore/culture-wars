import type { Card, Hub, Market } from '../lib/api'
import { formatTokens } from '../lib/format'
import { CultureCard } from './CultureCard'

interface VaultProps {
  cards: Card[]
  hubs: Hub[]
  markets: Market[]
  userId: string
  onBuyClick: (card: Card) => void
  onOpen: (assetId: string) => void
}

export function Vault({ cards, hubs, markets, userId, onBuyClick, onOpen }: VaultProps) {
  const ownedCards = cards.filter((card) => card.owner_id === userId)
  const ownedHubs = hubs.filter((hub) => hub.owner_id === userId)
  const marketName = (marketId: string) => markets.find((market) => market.id === marketId)?.name ?? 'Culture'

  return (
    <section className="vault" aria-labelledby="vault-heading">
      <div className="section-heading board-heading">
        <div>
          <span className="eyebrow">Trophy case</span>
          <h1 id="vault-heading">Vault</h1>
          <p className="vault-intro">What you own.</p>
        </div>
        <span className="hub-count">{ownedCards.length + ownedHubs.length} owned</span>
      </div>
      {ownedCards.length + ownedHubs.length === 0 ? (
        <p className="empty-state">Nothing yet. Go buy something.</p>
      ) : (
        <>
          <section className="vault-section" aria-labelledby="vault-cards-heading">
            <div className="market-section-heading">
              <h2 id="vault-cards-heading">Cards</h2>
              <span>{ownedCards.length}</span>
            </div>
            {ownedCards.length > 0 ? (
              <div className="culture-grid">
                {ownedCards.map((card) => (
                  <CultureCard
                    key={card.id}
                    card={card}
                    marketName={marketName(card.market_id)}
                    isMine
                    armed={false}
                    busy={false}
                    locked={false}
                    showAction={false}
                    onBuyClick={onBuyClick}
                    onOpen={onOpen}
                  />
                ))}
              </div>
            ) : <p className="empty-state">No cards yet.</p>}
          </section>
          <section className="vault-section" aria-labelledby="vault-hubs-heading">
            <div className="market-section-heading">
              <h2 id="vault-hubs-heading">Hubs</h2>
              <span>{ownedHubs.length}</span>
            </div>
            {ownedHubs.length > 0 ? (
              <div className="vault-hub-grid">
                {ownedHubs.map((hub) => (
                  <article className="hub-card owned" key={hub.id}>
                    <h3>{hub.name}</h3>
                    <div className="hub-price">{formatTokens(hub.current_price)} <span>T</span></div>
                    <div className="hub-meta"><span>Earn {formatTokens(hub.rent_per_day)} T/day</span></div>
                  </article>
                ))}
              </div>
            ) : <p className="empty-state">No hubs yet.</p>}
          </section>
        </>
      )}
    </section>
  )
}

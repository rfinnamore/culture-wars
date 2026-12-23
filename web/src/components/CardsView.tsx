import type { Card, Market } from '../lib/api'
import { formatTokens } from '../lib/format'
import { CultureCard } from './CultureCard'

interface CardsViewProps {
  cards: Card[]
  markets: Market[]
  userId: string
  activeMarket: string | null
  armedAssetId: string | null
  armedPrice: number | null
  busy: string | null
  onMarketSelect: (marketId: string | null) => void
  onBuyClick: (card: Card) => void
  onOpen: (assetId: string) => void
}

function MarketSummary({ market }: { market: Market }) {
  return (
    <div className="market-summary">
      <div className="market-summary-heading">
        <h2>{market.name}</h2>
        <span>Pool: {formatTokens(market.pool)} T</span>
      </div>
      <p>Pays out daily at 00:05 UTC</p>
      <p>Every card in this market is one share. The pool is split equally between its cards each day.</p>
    </div>
  )
}

export function CardsView({
  cards,
  markets,
  userId,
  activeMarket,
  armedAssetId,
  armedPrice,
  busy,
  onMarketSelect,
  onBuyClick,
  onOpen,
}: CardsViewProps) {
  const selectedMarket = markets.find((market) => market.id === activeMarket) ?? null
  const visibleMarkets = selectedMarket ? [selectedMarket] : markets
  const marketName = (marketId: string) => markets.find((market) => market.id === marketId)?.name ?? 'Culture'

  const renderCards = (marketCards: Card[], inVault = false) => (
    <div className="culture-grid">
      {marketCards.map((card) => (
        <CultureCard
          key={card.id}
          card={card}
          marketName={marketName(card.market_id)}
          isMine={card.owner_id === userId}
          armed={armedAssetId === card.id && armedPrice === card.current_price}
          busy={busy === `buy:${card.id}`}
          locked={busy !== null}
          showAction={!inVault}
          onBuyClick={onBuyClick}
          onOpen={onOpen}
        />
      ))}
    </div>
  )

  return (
    <section className="board-panel cards-board" aria-labelledby="cards-heading">
      <div className="section-heading board-heading">
        <div>
          <span className="eyebrow">Culture market</span>
          <h1 id="cards-heading">Cards</h1>
        </div>
        <span className="hub-count">{cards.length} cards</span>
      </div>
      <div className="market-strip" aria-label="Filter cards by market">
        <button
          type="button"
          className={activeMarket === null ? 'market-chip active' : 'market-chip'}
          aria-pressed={activeMarket === null}
          onClick={() => onMarketSelect(null)}
        >
          All
        </button>
        {markets.map((market) => (
          <button
            type="button"
            key={market.id}
            className={activeMarket === market.id ? 'market-chip active' : 'market-chip'}
            aria-pressed={activeMarket === market.id}
            onClick={() => onMarketSelect(market.id)}
          >
            {market.name}{market.pool > 0 && <span>{formatTokens(market.pool)} T</span>}
          </button>
        ))}
      </div>
      {selectedMarket ? (
        <>
          <MarketSummary market={selectedMarket} />
          {renderCards(cards.filter((card) => card.market_id === selectedMarket.id))}
        </>
      ) : (
        <div className="market-sections">
          {visibleMarkets.map((market) => {
            const marketCards = cards.filter((card) => card.market_id === market.id)
            return (
              <section className="market-section" key={market.id} aria-labelledby={`market-${market.id}`}>
                <div className="market-section-heading">
                  <h2 id={`market-${market.id}`}>{market.name}</h2>
                  <span>Pool: {formatTokens(market.pool)} T</span>
                </div>
                {marketCards.length > 0 ? renderCards(marketCards) : <p className="empty-state">No cards in this market.</p>}
              </section>
            )
          })}
        </div>
      )}
    </section>
  )
}

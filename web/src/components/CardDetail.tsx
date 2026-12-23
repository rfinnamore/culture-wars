import { useEffect, useState } from 'react'
import { fetchCardHistory } from '../lib/api'
import type { Card, CardSale, Market } from '../lib/api'
import { formatTokens, ownerLabel, timeAgo } from '../lib/format'

interface CardDetailProps {
  card: Card
  market: Market | undefined
  isMine: boolean
  armed: boolean
  busy: boolean
  locked: boolean
  onBuyClick: (card: Card) => void
  onClose: () => void
}

type HistoryState =
  | { status: 'loading'; sales: CardSale[] }
  | { status: 'ready'; sales: CardSale[] }
  | { status: 'error'; sales: CardSale[] }

export function CardDetail({ card, market, isMine, armed, busy, locked, onBuyClick, onClose }: CardDetailProps) {
  const [history, setHistory] = useState<HistoryState>({ status: 'loading', sales: [] })

  useEffect(() => {
    let active = true
    setHistory({ status: 'loading', sales: [] })
    void fetchCardHistory(card.id)
      .then((sales) => {
        if (active) setHistory({ status: 'ready', sales })
      })
      .catch((error: unknown) => {
        console.error(error)
        if (active) setHistory({ status: 'error', sales: [] })
      })
    return () => {
      active = false
    }
    // Refetch when a sale changes the owner or price so the new trade shows without reopening.
  }, [card.id, card.owner_id, card.current_price])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div className="detail-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className="card-detail" role="dialog" aria-modal="true" aria-labelledby="card-detail-name">
        <div className="detail-close-row">
          <button className="detail-close text-button" type="button" onClick={onClose} autoFocus>Close</button>
        </div>
        <div className={`detail-card rarity-${card.rarity}${isMine ? ' owned' : ''}`}>
          <div className="culture-card-topline">
            <span className={`rarity-badge rarity-${card.rarity}`}>{card.rarity}</span>
            <span className="card-market">{market?.name ?? 'Culture'}</span>
          </div>
          <h1 id="card-detail-name">{card.name}</h1>
          <div className="detail-price">{formatTokens(card.current_price)} <span>T</span></div>
          <p className="detail-owner">Owner <strong>{ownerLabel(card, isMine)}</strong></p>
        </div>
        {market && (
          <div className="detail-market-info">
            <p>Pool: <strong>{formatTokens(market.pool)} T</strong> · Pays out daily at 00:05 UTC</p>
            <p>Every card in this market is one share. The pool is split equally between its cards each day.</p>
          </div>
        )}
        {isMine ? (
          <span className="owned-card-label detail-owned">You own this</span>
        ) : (
          <button
            type="button"
            className={`card-button${armed ? ' armed' : ''}`}
            disabled={locked}
            onClick={() => onBuyClick(card)}
          >
            {busy ? 'Buying...' : armed ? `Confirm ${formatTokens(card.current_price)} T` : `Buy for ${formatTokens(card.current_price)} T`}
          </button>
        )}
        <div className="provenance">
          <h2>Provenance</h2>
          {history.status === 'loading' ? (
            <p className="history-status">Loading history...</p>
          ) : history.status === 'error' ? (
            <p className="history-status">Could not load history.</p>
          ) : history.sales.length === 0 ? (
            <p className="history-status">No sales recorded yet.</p>
          ) : (
            <ol className="history-list">
              {history.sales.map((sale) => (
                <li key={sale.id}>
                  <p>
                    <strong>{sale.buyer?.username ?? 'Unknown player'}</strong>{' '}
                    {sale.seller ? <>bought from <strong>{sale.seller.username}</strong></> : 'minted'} for{' '}
                    <span className="sale-price">{formatTokens(sale.price)} T</span>
                  </p>
                  <time dateTime={sale.created_at}>{timeAgo(sale.created_at)}</time>
                </li>
              ))}
            </ol>
          )}
        </div>
      </section>
    </div>
  )
}

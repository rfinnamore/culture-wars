import { formatTokens, timeAgo } from '../lib/format'
import type { Sale } from '../lib/api'

interface FeedProps {
  sales: Sale[]
}

export function Feed({ sales }: FeedProps) {
  return (
    <aside className="feed-panel" aria-labelledby="activity-heading">
      <div className="section-heading">
        <div>
          <span className="eyebrow">Live ledger</span>
          <h2 id="activity-heading">Activity</h2>
        </div>
        <span className="feed-count">{sales.length} / 30</span>
      </div>
      {sales.length === 0 ? (
        <p className="empty-state">No sales yet. Be the first.</p>
      ) : (
        <ol className="feed-list">
          {sales.map((sale) => (
            <li key={sale.id}>
              <p>
                <strong>{sale.buyer?.username ?? 'Unknown player'}</strong> bought {sale.asset?.name ?? 'a hub'}
                {sale.seller && <> from <strong>{sale.seller.username}</strong></>} for{' '}
                <span className="sale-price">{formatTokens(sale.price)} T</span>
              </p>
              <time dateTime={sale.created_at}>{timeAgo(sale.created_at)}</time>
            </li>
          ))}
        </ol>
      )}
    </aside>
  )
}

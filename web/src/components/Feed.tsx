import type { ReactNode } from 'react'
import { formatTokens, timeAgo } from '../lib/format'
import type { GameEvent, Sale } from '../lib/api'

interface FeedProps {
  sales: Sale[]
  events: GameEvent[]
}

type FeedItem =
  | { source: 'sale'; id: string; created_at: string; sale: Sale }
  | { source: 'event'; id: string; created_at: string; event: GameEvent }

const eventKinds = new Set([
  'clan_created',
  'clan_disbanded',
  'clan_joined',
  'clan_left',
  'clan_kicked',
  'clan_promoted',
  'clan_donated',
  'clan_withdrew',
  'stronghold_formed',
  'stronghold_broken',
  'hub_fortified',
  'siege_started',
  'siege_stripped',
  'siege_won',
])

function timestamp(value: string): number {
  const parsed = Date.parse(value)
  return Number.isNaN(parsed) ? 0 : parsed
}

function eventText(event: GameEvent): ReactNode {
  const username = event.user?.username ?? 'Unknown player'
  const tag = event.clan?.tag ?? '???'
  const clanName = event.clan?.name ?? 'Unknown clan'
  const amount = formatTokens(event.amount ?? 0)
  const hubName = event.asset?.name ?? 'a hub'
  switch (event.kind) {
    case 'clan_created':
      return (
        <>
          <strong>{username}</strong> founded [{tag}] {clanName}
        </>
      )
    case 'clan_disbanded':
      return (
        <>
          [{tag}] was disbanded
        </>
      )
    case 'clan_joined':
      return (
        <>
          <strong>{username}</strong> joined [{tag}]
        </>
      )
    case 'clan_left':
      return (
        <>
          <strong>{username}</strong> left [{tag}]
        </>
      )
    case 'clan_kicked':
      return (
        <>
          <strong>{username}</strong> was kicked from [{tag}]
        </>
      )
    case 'clan_promoted':
      return (
        <>
          <strong>{username}</strong> was promoted in [{tag}]
        </>
      )
    case 'clan_donated':
      return (
        <>
          <strong>{username}</strong> gave <span className="sale-price">{amount} T</span> to [{tag}]
        </>
      )
    case 'clan_withdrew':
      return (
        <>
          <strong>{username}</strong> took <span className="sale-price">{amount} T</span> from [{tag}]
        </>
      )
    case 'stronghold_formed':
      return (
        <>
          <strong>[{tag}]</strong> formed a Stronghold at {hubName}
        </>
      )
    case 'stronghold_broken':
      return (
        <>
          <strong>[{tag}]</strong> lost its Stronghold at {hubName}
        </>
      )
    case 'hub_fortified':
      return (
        <>
          <strong>{username}</strong> fortified {hubName}
        </>
      )
    case 'siege_started':
      return (
        <>
          <strong>[{tag}]</strong> laid siege to {hubName}
        </>
      )
    case 'siege_stripped':
      return (
        <>
          <strong>{username}</strong> stripped a layer from {hubName}
        </>
      )
    case 'siege_won':
      return (
        <>
          <strong>[{tag}]</strong> broke through at {hubName}. Anyone can buy it.
        </>
      )
    default:
      return null
  }
}

export function Feed({ sales, events }: FeedProps) {
  const items: FeedItem[] = [
    ...sales.map((sale): FeedItem => ({ source: 'sale', id: sale.id, created_at: sale.created_at, sale })),
    ...events
      .filter((event) => eventKinds.has(event.kind))
      .map((event): FeedItem => ({ source: 'event', id: event.id, created_at: event.created_at, event })),
  ]
    .sort((a, b) => timestamp(b.created_at) - timestamp(a.created_at))
    .slice(0, 30)

  return (
    <aside className="feed-panel" aria-labelledby="activity-heading">
      <div className="section-heading">
        <div>
          <span className="eyebrow">Live ledger</span>
          <h2 id="activity-heading">Activity</h2>
        </div>
        <span className="feed-count">{items.length} / 30</span>
      </div>
      {items.length === 0 ? (
        <p className="empty-state">No sales yet. Be the first.</p>
      ) : (
        <ol className="feed-list">
          {items.map((item) =>
            item.source === 'sale' ? (
              <li key={`sale:${item.id}`}>
                <p>
                  <strong>{item.sale.buyer?.username ?? 'Unknown player'}</strong> bought{' '}
                  {item.sale.asset?.name ?? 'a hub'}
                  {item.sale.seller && (
                    <>
                      {' '}from <strong>{item.sale.seller.username}</strong>
                    </>
                  )}{' '}
                  for <span className="sale-price">{formatTokens(item.sale.price)} T</span>
                </p>
                <time dateTime={item.sale.created_at}>{timeAgo(item.sale.created_at)}</time>
              </li>
            ) : (
              <li key={`event:${item.id}`}>
                <p>{eventText(item.event)}</p>
                <time dateTime={item.event.created_at}>{timeAgo(item.event.created_at)}</time>
              </li>
            ),
          )}
        </ol>
      )}
    </aside>
  )
}

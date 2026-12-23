import type { ReactNode } from 'react'
import { useGame } from '../game'
import type { Sheet } from '../game'
import type { GameEvent, Sale } from '../lib/api'
import { concernsMe, unreadCount, unreadLosses } from '../lib/activity'
import { formatTokens, timeAgo } from '../lib/format'
import { Btn } from '../ui/Btn'
import { Icon } from '../ui/Icon'
import './social.css'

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

function eventIcon(kind: string): string {
  if (kind.startsWith('clan_')) return 'clan'
  if (kind.startsWith('siege_')) return 'swords'
  if (kind.startsWith('stronghold_') || kind === 'hub_fortified') return 'shield'
  return 'bell'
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
      return <>[{tag}] was disbanded</>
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
          <strong>{username}</strong> gave <span className="so-price">{amount} Tokens</span> to [{tag}]
        </>
      )
    case 'clan_withdrew':
      return (
        <>
          <strong>{username}</strong> took <span className="so-price">{amount} Tokens</span> from [{tag}]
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

type Item =
  | { key: string; at: string; sale: Sale }
  | { key: string; at: string; event: GameEvent }

export function ActivitySheet() {
  const game = useGame()
  const unreadLossList = unreadLosses(game)
  const unreadLossIds = new Set(unreadLossList.map((sale) => sale.id))
  const unreadEvents = new Set(
    game.events
      .filter((event) => Date.parse(event.created_at) > game.seenAt && concernsMe(event, game))
      .map((event) => event.id),
  )
  const unreadTotal = unreadCount(game)

  const saleMap = new Map<string, Sale>()
  for (const sale of game.sales) saleMap.set(sale.id, sale)
  for (const sale of game.losses) saleMap.set(sale.id, sale)

  const saleItems: Item[] = [...saleMap.values()].map((sale) => ({
    key: `sale:${sale.id}`,
    at: sale.created_at,
    sale,
  }))
  const eventItems: Item[] = game.events
    .filter((event) => eventKinds.has(event.kind))
    .map((event) => ({ key: `event:${event.id}`, at: event.created_at, event }))

  const items = [...saleItems, ...eventItems].sort((a, b) => timestamp(b.at) - timestamp(a.at))
  const away = items.filter((item) => 'sale' in item && unreadLossIds.has(item.sale.id))
  const earlier = items.filter((item) => !('sale' in item && unreadLossIds.has(item.sale.id)))

  const targetFor = (sale: Sale): { name: string; sheet: Sheet } | null => {
    const hub = game.hubs.find((entry) => String(entry.id) === String(sale.asset_id))
    if (hub) return { name: hub.name, sheet: { name: 'hub', id: hub.id } }
    const card = game.cards.find((entry) => String(entry.id) === String(sale.asset_id))
    if (card) return { name: card.name, sheet: { name: 'creature', id: card.id } }
    return null
  }

  const renderSale = (sale: Sale) => {
    const unread = unreadLossIds.has(sale.id)
    const target = sale.seller_id === game.me ? targetFor(sale) : null
    return (
      <li key={`sale:${sale.id}`}>
        <div className="line so-activity-row">
          <Icon name={unread ? 'swords' : 'coin'} size={24} />
          <span className="grow">
            <span className="so-activity-text">
              <strong>{sale.buyer?.username ?? 'Unknown player'}</strong> bought{' '}
              {sale.asset?.name ?? 'a hub'}
              {sale.seller && (
                <>
                  {' '}from <strong>{sale.seller.username}</strong>
                </>
              )}{' '}
              for <span className="so-price">{formatTokens(sale.price)} Tokens</span>
            </span>
            {unread && <span className="tag so-unread">New</span>}
            <span className="small muted so-block">
              <time dateTime={sale.created_at}>{timeAgo(sale.created_at, game.now)}</time>
            </span>
          </span>
          {target && <Btn onClick={() => game.open(target.sheet)}>See {target.name}</Btn>}
        </div>
      </li>
    )
  }

  const renderEvent = (event: GameEvent) => {
    const unread = unreadEvents.has(event.id)
    return (
      <li key={`event:${event.id}`}>
        <div className="line so-activity-row">
          <Icon name={eventIcon(event.kind)} size={24} />
          <span className="grow">
            <span className="so-activity-text">{eventText(event)}</span>
            {unread && <span className="tag so-unread">New</span>}
            <span className="small muted so-block">
              <time dateTime={event.created_at}>{timeAgo(event.created_at, game.now)}</time>
            </span>
          </span>
        </div>
      </li>
    )
  }

  const renderItem = (item: Item) =>
    'sale' in item ? renderSale(item.sale) : renderEvent(item.event)

  if (items.length === 0) {
    return (
      <div className="empty">
        <p>Nothing yet. Buy something and people will notice.</p>
      </div>
    )
  }

  return (
    <div className="stack">
      {unreadTotal > 0 && (
        <Btn wide onClick={game.markSeen}>
          Mark all as read
        </Btn>
      )}
      {away.length > 0 && (
        <section className="stack">
          <h3>While you were away</h3>
          <div className="well">
            <ul className="list">{away.map(renderItem)}</ul>
          </div>
        </section>
      )}
      {earlier.length > 0 && (
        <section className="stack">
          <h3>Earlier</h3>
          <div className="well">
            <ul className="list">{earlier.map(renderItem)}</ul>
          </div>
        </section>
      )}
    </div>
  )
}

import { useGame } from '../game'
import type { Hub } from '../lib/api'
import { BIOMES } from '../lib/creatures'
import { activeLayers, clanColor } from '../lib/war'
import { Icon } from '../ui/Icon'
import { Segments } from '../ui/Segments'
import { Tok } from '../ui/Tok'
import { useState } from 'react'
import './map.css'

type Filter = 'all' | 'mine' | 'sale' | 'siege'

const FILTERS: readonly (readonly [string, string])[] = [
  ['all', 'All'],
  ['mine', 'Mine'],
  ['sale', 'For sale'],
  ['siege', 'Under siege'],
]

function layerWords(count: number): string {
  if (count === 0) return 'no layers'
  return count === 1 ? '1 layer' : `${count} layers`
}

function ownerName(hub: Hub, me: string): string {
  if (hub.owner_id === null) return 'Unowned'
  if (hub.owner_id === me) return 'You'
  return hub.owner?.username ?? 'Unknown owner'
}

export interface HubRowProps {
  hub: Hub
}

export function HubRow({ hub }: HubRowProps) {
  const game = useGame()
  const clan = hub.owner_id === null ? undefined : game.clanOf.get(hub.owner_id)
  const layers = activeLayers(hub, game.now).length
  const siege = game.sieges.some((entry) => String(entry.asset_id) === String(hub.id) && Date.parse(entry.ends_at) > game.now)
  const biome = hub.biome ?? 'solar-dunes'
  return (
    <button
      type="button"
      className="line mp-hub-row"
      onClick={() => game.open({ name: 'hub', id: hub.id })}
    >
      <Icon name={biome} size={18} label={BIOMES[hub.biome ?? ''] ?? 'Habitat'} />
      <span className="grow mp-hub-row-text">
        <b className="mp-hub-row-name">{hub.name}</b>
        <span className="mp-hub-row-meta small muted">
          <span>
            {ownerName(hub, game.me)}
            {clan && <span style={{ color: clanColor(clan.id) }}> [{clan.tag}]</span>}
          </span>
          <span aria-hidden="true"> · </span>
          <span>{layerWords(layers)}</span>
          {siege && <span className="tag bad">Under siege</span>}
        </span>
      </span>
      <Tok n={hub.current_price} size={16} />
    </button>
  )
}

export function HubList() {
  const game = useGame()
  const [filter, setFilter] = useState<Filter>('all')
  const siegeIds = new Set(
    game.sieges
      .filter((siege) => Date.parse(siege.ends_at) > game.now)
      .map((siege) => String(siege.asset_id)),
  )
  const rows = game.hubs
    .filter((hub) => {
      if (filter === 'mine') return hub.owner_id === game.me
      if (filter === 'sale') {
        return hub.owner_id !== game.me && activeLayers(hub, game.now).length === 0
      }
      if (filter === 'siege') return siegeIds.has(String(hub.id))
      return true
    })
    .sort((a, b) => b.current_price - a.current_price || a.name.localeCompare(b.name))

  return (
    <div className="stack">
      <Segments
        label="Filter"
        items={FILTERS}
        value={filter}
        onPick={(id) => setFilter(id as Filter)}
      />
      {rows.length === 0 ? (
        <p className="empty">No hubs match.</p>
      ) : (
        <ul className="list">
          {rows.map((hub) => (
            <li key={hub.id}>
              <HubRow hub={hub} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

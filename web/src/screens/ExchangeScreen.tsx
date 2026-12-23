import { useState } from 'react'
import { useGame } from '../game'
import type { Market } from '../lib/api'
import { BIOMES, STATS, readCreature } from '../lib/creatures'
import { Btn } from '../ui/Btn'
import { Empty } from '../ui/Empty'
import { Icon } from '../ui/Icon'
import { Tok } from '../ui/Tok'
import { Win } from '../ui/Win'
import { CreatureTile } from './CreatureTile'
import './market.css'

type ExchangeChoice = 'all' | 'dawn' | 'dusk'
type SortChoice = 'price-high' | 'price-low' | 'rarity' | 'might' | 'guard' | 'guile' | 'nerve'

const EXCHANGES: readonly (readonly [ExchangeChoice, string])[] = [
  ['all', 'Both'],
  ['dawn', 'Dawn'],
  ['dusk', 'Dusk'],
]

const SORTS: readonly (readonly [SortChoice, string])[] = [
  ['price-high', 'Price high'],
  ['price-low', 'Price low'],
  ['rarity', 'Rarity'],
  ['might', 'Might'],
  ['guard', 'Guard'],
  ['guile', 'Guile'],
  ['nerve', 'Nerve'],
]

const RANK: Record<string, number> = { common: 0, rare: 1, epic: 2, crown: 3 }

// Filters last for the browser session, even when the tab is left and reopened.
const saved = {
  habitat: 'all',
  exchange: 'all' as ExchangeChoice,
  sort: 'price-high' as SortChoice,
  afford: false,
}

function exchangeOf(market: Market | null): 'dawn' | 'dusk' | null {
  if (!market) return null
  if (market.name.endsWith(' Dawn')) return 'dawn'
  if (market.name.endsWith(' Dusk')) return 'dusk'
  return null
}

function habitatOf(market: Market): string | null {
  for (const [key, label] of Object.entries(BIOMES)) {
    if (market.name === `${label} Dawn` || market.name === `${label} Dusk`) return key
  }
  return null
}

export function ExchangeScreen() {
  const game = useGame()
  const [habitat, setHabitatState] = useState(saved.habitat)
  const [exchange, setExchangeState] = useState<ExchangeChoice>(saved.exchange)
  const [sort, setSortState] = useState<SortChoice>(saved.sort)
  const [afford, setAffordState] = useState(saved.afford)

  const setHabitat = (value: string) => {
    saved.habitat = value
    setHabitatState(value)
  }
  const setExchange = (value: ExchangeChoice) => {
    saved.exchange = value
    setExchangeState(value)
  }
  const setSort = (value: SortChoice) => {
    saved.sort = value
    setSortState(value)
  }
  const setAfford = (value: boolean) => {
    saved.afford = value
    setAffordState(value)
  }

  const marketsById = new Map(game.markets.map((market) => [market.id, market]))
  const all = game.cards.map((card) => {
    const creature = readCreature(card.genome)
    const market = marketsById.get(card.market_id) ?? null
    return {
      card,
      biome: creature.species?.biome ?? null,
      exchange: exchangeOf(market),
      stats: creature.stats,
    }
  })

  const filtered = all.filter((item) => {
    const habitatOk = habitat === 'all' || item.biome === habitat
    const exchangeOk = exchange === 'all' || item.exchange === exchange
    const affordOk = !afford || (game.wallet !== null && item.card.current_price <= game.wallet)
    return habitatOk && exchangeOk && affordOk
  })

  const statIndex = STATS.findIndex((item) => item.key === sort)
  const list = filtered.slice().sort((a, b) => {
    let primary = 0
    if (sort === 'price-low') primary = a.card.current_price - b.card.current_price
    else if (sort === 'rarity') primary = (RANK[b.card.rarity] ?? 0) - (RANK[a.card.rarity] ?? 0)
    else if (statIndex >= 0) {
      const av = a.stats ? a.stats[statIndex] : null
      const bv = b.stats ? b.stats[statIndex] : null
      if (av !== null && bv !== null) primary = bv - av
      else if (av !== null) primary = -1
      else if (bv !== null) primary = 1
    }
    else primary = b.card.current_price - a.card.current_price
    if (primary !== 0) return primary
    if (sort !== 'price-low') {
      const byPrice = b.card.current_price - a.card.current_price
      if (byPrice !== 0) return byPrice
    }
    return a.card.name.localeCompare(b.card.name)
  })

  const pools = habitat === 'all'
    ? []
    : game.markets
      .filter((market) => habitatOf(market) === habitat)
      .sort((a, b) => (exchangeOf(a) === 'dawn' ? 0 : 1) - (exchangeOf(b) === 'dawn' ? 0 : 1))
      .map((market) => {
        const shares = game.cards.filter((card) => card.market_id === market.id).length
        const label = exchangeOf(market) === 'dawn' ? 'Dawn' : 'Dusk'
        return (
          <p key={market.id} className="small mk-pool">
            <b>{label} pool </b>
            <Tok n={market.pool} size={13} />
            {` · ${shares} ${shares === 1 ? 'share' : 'shares'} · splits once a day`}
          </p>
        )
      })

  const clear = () => {
    saved.habitat = 'all'
    saved.exchange = 'all'
    saved.sort = 'price-high'
    saved.afford = false
    setHabitatState('all')
    setExchangeState('all')
    setSortState('price-high')
    setAffordState(false)
  }

  return (
    <div className="stack">
      <h1>Exchange</h1>
      <p className="muted">{`${all.length} creatures. Each one has a single owner.`}</p>
      <Win>
        <div className="mk-hab" role="group" aria-label="Habitat">
          <button
            type="button"
            className="mk-hab-btn"
            aria-pressed={habitat === 'all'}
            onClick={() => setHabitat('all')}
          >
            <Icon name="exchange" size={18} />
            All
          </button>
          {Object.entries(BIOMES).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className="mk-hab-btn"
              aria-pressed={habitat === key}
              onClick={() => setHabitat(key)}
            >
              <Icon name={key} size={18} />
              {label}
            </button>
          ))}
        </div>
        <div className="mk-filters">
          <label className="field">
            <span className="small muted">Exchange</span>
            <select value={exchange} onChange={(event) => setExchange(event.target.value as ExchangeChoice)}>
              {EXCHANGES.map(([value, text]) => (
                <option key={value} value={value}>{text}</option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="small muted">Sort</span>
            <select value={sort} onChange={(event) => setSort(event.target.value as SortChoice)}>
              {SORTS.map(([value, text]) => (
                <option key={value} value={value}>{text}</option>
              ))}
            </select>
          </label>
        </div>
      </Win>
      {pools}
      <div className="mk-exchange-count">
        <p className="muted small">{`${list.length} ${list.length === 1 ? 'creature' : 'creatures'}`}</p>
        <label className="mk-check">
          <input
            type="checkbox"
            checked={afford}
            onChange={(event) => setAfford(event.target.checked)}
          />
          Can afford
        </label>
      </div>
      {list.length === 0 ? (
        <Empty title="Nothing here right now.">
          <Btn kind="gold" onClick={clear}>Clear filters</Btn>
        </Empty>
      ) : (
        <div className="grid">
          {list.map((item) => (
            <CreatureTile key={String(item.card.id)} card={item.card} stat={statIndex >= 0 ? sort : undefined} />
          ))}
        </div>
      )}
    </div>
  )
}

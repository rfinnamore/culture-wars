import { useGame } from '../game'
import { fullName, namesOf, readCreature } from '../lib/creatures'
import { formatTokens } from '../lib/format'
import { rentDue, rentTotal } from '../lib/rent'
import { activeLayers } from '../lib/war'
import { Btn } from '../ui/Btn'
import { Empty } from '../ui/Empty'
import { Icon } from '../ui/Icon'
import { Rarity } from '../ui/Rarity'
import { Scene } from '../ui/Scene'
import { Sprite } from '../ui/Sprite'
import { Tok } from '../ui/Tok'
import { Win } from '../ui/Win'
import { CreatureTile } from './CreatureTile'
import './market.css'

const MUTATIONS: Record<string, string> = { shiny: 'Shiny', albino: 'Albino', glitch: 'Glitch' }

interface Risk {
  kind: 'hub' | 'creature'
  id: string
  name: string
  biome: string
  price: number
}

export function VaultScreen() {
  const game = useGame()

  const creatures = game.cards.flatMap((card) => {
    if (card.owner_id === null || String(card.owner_id) !== game.me) return []
    const creature = readCreature(card.genome)
    return [{ card, ...creature, biome: creature.species?.biome ?? null }]
  })
  const hubs = game.hubs.filter((hub) => hub.owner_id !== null && String(hub.owner_id) === game.me)

  if (creatures.length === 0 && hubs.length === 0) {
    return (
      <div className="stack">
        <h1>Vault</h1>
        <Win>
          <Empty
            title="Your Vault is empty."
            text="Everything you buy lives here until someone takes it."
          >
            <div className="row">
              <Btn kind="gold" onClick={() => game.go('exchange')}>Go to Exchange</Btn>
              <Btn onClick={() => game.go('map')}>Open the map</Btn>
            </div>
          </Empty>
        </Win>
      </div>
    )
  }

  const value = creatures.reduce((sum, item) => sum + item.card.current_price, 0)
    + hubs.reduce((sum, hub) => sum + hub.current_price, 0)
  const rent = rentTotal(game.hubs, game.me, game.now, game.config, game.strongholds)

  let claimNote: string | undefined
  if (rent <= 0) claimNote = 'Nothing to collect yet'
  else if (game.busy !== null) claimNote = 'Another action is still running.'
  else if (!game.online) claimNote = "You're offline. Try again in a moment."

  const byPrice = creatures.slice().sort((a, b) => b.card.current_price - a.card.current_price)
  const feature = byPrice[0]
  const rest = byPrice.slice(1)
  const featureMutation = feature?.genome ? MUTATIONS[feature.genome.mutation] : undefined

  const risks: Risk[] = [
    ...hubs
      .filter((hub) => activeLayers(hub, game.now).length === 0)
      .map((hub) => ({
        kind: 'hub' as const,
        id: String(hub.id),
        name: hub.name,
        biome: hub.biome ?? 'map',
        price: hub.current_price,
      })),
    ...creatures
      .filter((item) => item.card.current_price < item.card.base_price)
      .map((item) => ({
        kind: 'creature' as const,
        id: String(item.card.id),
        name: fullName(item.card),
        biome: item.biome ?? 'map',
        price: item.card.current_price,
      })),
  ].sort((a, b) => a.price - b.price).slice(0, 3)

  return (
    <div className="stack">
      <h1>Vault</h1>
      <Win>
        <div className="muted small">Everything you own is worth</div>
        <div className="mk-value"><Tok n={value} size={26} /></div>
        <p className="small muted">
          {`${creatures.length} ${creatures.length === 1 ? 'creature' : 'creatures'} · ${hubs.length} ${hubs.length === 1 ? 'hub' : 'hubs'}`}
        </p>
        <Btn
          kind="gold"
          wide
          disabled={rent <= 0 || game.busy !== null || !game.online}
          note={claimNote}
          onClick={() => game.claim()}
        >
          {rent > 0 ? `Collect ${formatTokens(rent)} Tokens rent` : 'Collect rent'}
        </Btn>
      </Win>
      {creatures.length > 0 && feature && (
        <div className="stack">
          <h2>Creatures</h2>
          <div className="well mk-shelf">
            <div className="mk-shelf-feature">
              <button
                type="button"
                className="tile mine mk-feature"
                onClick={() => game.open({ name: 'creature', id: String(feature.card.id) })}
              >
                <div className="stage">
                  <Scene biome={feature.biome ?? 'solar-dunes'} />
                  <span className="shade" aria-hidden="true" />
                  <div className="hero">
                    <Sprite genome={feature.card.genome} size={144} alive />
                  </div>
                </div>
                <span className="name">{namesOf(feature.card).lead}</span>
                {feature.species && <span className="given">{feature.card.name}</span>}
                <span className="row mk-marks">
                  <Rarity rarity={feature.card.rarity} />
                  {featureMutation && <span className="tag mk-mut">{featureMutation}</span>}
                </span>
                <Tok n={feature.card.current_price} size={16} />
              </button>
            </div>
            {rest.length > 0 && (
              <div className="mk-shelf-row">
                {rest.map((item) => (
                  <div className="mk-shelf-item" key={String(item.card.id)}>
                    <CreatureTile card={item.card} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
      {hubs.length > 0 && (
        <div className="stack">
          <h2>Hubs</h2>
          <div className="well">
            <ul className="list">
              {hubs.map((hub) => {
                const layers = activeLayers(hub, game.now).length
                return (
                  <li key={String(hub.id)}>
                    <button
                      type="button"
                      className="line"
                      onClick={() => game.open({ name: 'hub', id: String(hub.id) })}
                    >
                      <Icon name={hub.biome ?? 'map'} size={24} />
                      <span className="grow">
                        <b>{hub.name}</b>
                        <span className="small muted mk-sub">
                          {`${formatTokens(rentDue(hub, game.now, game.config, game.strongholds))} to collect · ${formatTokens(hub.rent_per_day)} a day · ${layers} ${layers === 1 ? 'layer' : 'layers'}`}
                        </span>
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      )}
      {risks.length > 0 && (
        <div className="stack">
          <h2>At risk</h2>
          <div className="well">
            <ul className="list">
              {risks.map((risk) => (
                <li key={`${risk.kind}:${risk.id}`}>
                  <button
                    type="button"
                    className="line"
                    onClick={() => {
                      if (risk.kind === 'hub') game.open({ name: 'hub', id: risk.id })
                      else game.open({ name: 'creature', id: risk.id })
                    }}
                  >
                    <Icon name={risk.biome} size={24} />
                    <span className="grow">
                      <b>{risk.name}</b>
                      <span className="small muted mk-sub">
                        {`Anyone can take it for ${formatTokens(risk.price)} Tokens`}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  )
}

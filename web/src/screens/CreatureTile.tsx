import { useGame } from '../game'
import type { Card } from '../lib/api'
import { STATS, readGenome, speciesOf, statsOf } from '../lib/creatures'
import { Rarity } from '../ui/Rarity'
import { Sprite } from '../ui/Sprite'
import { Tok } from '../ui/Tok'

const MUTATIONS: Record<string, string> = { shiny: 'Shiny', albino: 'Albino', glitch: 'Glitch' }

export interface CreatureTileProps {
  card: Card
  stat?: string
}

export function CreatureTile({ card, stat }: CreatureTileProps) {
  const game = useGame()
  const genome = readGenome(card.genome)
  if (!genome) return null

  const species = speciesOf(genome)
  const mine = card.owner_id !== null && String(card.owner_id) === game.me
  const owner = mine
    ? 'Yours'
    : card.owner_id === null
      ? 'No owner yet'
      : `Owned by ${card.owner?.username ?? 'Unknown owner'}`
  const statIndex = stat ? STATS.findIndex((item) => item.key === stat) : -1
  const statLine = statIndex >= 0 ? `${STATS[statIndex].name} ${statsOf(genome)[statIndex]}` : null
  const mutation = MUTATIONS[genome.mutation]

  return (
    <button
      type="button"
      className={`tile mk-tile${mine ? ' mine' : ''}`}
      onClick={() => game.open({ name: 'creature', id: String(card.id) })}
    >
      <Sprite genome={card.genome} size={96} />
      <span className="name">{card.name}</span>
      <span className="small muted">{species.name}</span>
      <span className="row mk-marks">
        <Rarity rarity={card.rarity} />
        {mutation && <span className="tag mk-mut">{mutation}</span>}
      </span>
      {statLine && <span className="small">{statLine}</span>}
      <Tok n={card.current_price} size={15} />
      <span className="small muted">{owner}</span>
    </button>
  )
}

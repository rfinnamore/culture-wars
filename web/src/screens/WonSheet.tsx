import { useGame } from '../game'
import { fullName, readCreature } from '../lib/creatures'
import { Btn } from '../ui/Btn'
import { Say } from '../ui/Say'
import { Scene } from '../ui/Scene'
import { Sprite } from '../ui/Sprite'
import { Tok } from '../ui/Tok'
import { Win } from '../ui/Win'
import './market.css'

export interface WonSheetProps {
  id: string
  from: string | null
  paid: number
}

function percent(bps: number): string {
  const whole = Math.floor(bps / 100)
  const rem = bps % 100
  if (rem === 0) return `${whole}%`
  return `${whole}.${String(rem).padStart(2, '0').replace(/0$/, '')}%`
}

export function WonSheet({ id, from, paid }: WonSheetProps) {
  const game = useGame()
  const card = game.cards.find((item) => String(item.id) === String(id)) ?? null
  const creature = card ? readCreature(card.genome) : null
  if (!card) {
    return (
      <div className="stack">
        <Win>
          <p>This one is gone.</p>
        </Win>
      </div>
    )
  }

  const species = creature?.species ?? null
  const line = species ? species.voice.bought ?? '' : ''

  return (
    <div className="stack">
      <div className="stage mk-stage">
        <Scene biome={species?.biome ?? 'solar-dunes'} />
        <span className="shade" aria-hidden="true" />
        <div className="hero">
          <Sprite genome={card.genome} size={216} alive />
        </div>
      </div>
      {creature?.genome && <Say name={card.name} line={line} />}
      <Win>
        <h3>{from ? `You took ${fullName(card)} from ${from}` : `${fullName(card)} is yours`}</h3>
        <div className="row">
          <span>Paid</span>
          <Tok n={paid} size={16} />
          <span className="right muted small">Next price</span>
          <Tok n={card.current_price} size={16} />
        </div>
        {game.config && (
          <p className="small muted">
            {`The price drops ${percent(game.config.decay_bps_per_day)} a day until someone buys it again.`}
          </p>
        )}
      </Win>
      <Btn kind="gold" wide onClick={() => game.go('vault')}>
        See it in your Vault
      </Btn>
    </div>
  )
}

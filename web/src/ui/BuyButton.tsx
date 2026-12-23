import { useGame } from '../game'
import type { Card, Hub } from '../lib/api'
import { formatTokens } from '../lib/format'
import { activeLayers } from '../lib/war'
import { Btn } from './Btn'

export interface BuyButtonProps {
  asset: Hub | Card
}

export function BuyButton({ asset }: BuyButtonProps) {
  const game = useGame()
  if (asset.owner_id === game.me) return null

  const price = asset.current_price
  const armed = game.armed !== null && String(game.armed.assetId) === String(asset.id) && game.armed.price === price
  const offline = !game.online
  const busy = game.busy !== null
  const fortified = asset.kind === 'hub' && activeLayers(asset as Hub, game.now).length > 0
  const loading = game.wallet === null
  const short = game.wallet !== null && game.wallet < price

  let note: string | undefined
  if (offline) note = "You're offline. Try again in a moment."
  else if (busy) note = 'One action at a time.'
  else if (loading) note = 'Loading your wallet.'
  else if (fortified) note = 'Fortified. Its layers have to go first.'
  else if (short && game.wallet !== null) note = `You need ${formatTokens(price - game.wallet)} more Tokens`
  else if (armed) note = 'Tap again to pay'

  const blocked = offline || busy || loading || fortified || short
  const label = armed && !blocked
    ? `Confirm: ${formatTokens(price)} Tokens`
    : asset.owner_id ? 'Buy it out' : 'Buy'

  return (
    <Btn
      kind={armed && !blocked ? 'armed' : 'gold'}
      wide
      disabled={blocked}
      note={note}
      onClick={() => {
        if (!blocked) game.buy(asset)
      }}
    >
      {label}
    </Btn>
  )
}

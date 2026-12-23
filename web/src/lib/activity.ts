import type { Game } from '../game'
import type { GameEvent, Sale } from './api'

type Reader = Pick<Game, 'me' | 'seenAt' | 'losses' | 'events' | 'hubs' | 'myClan' | 'clanOf'>

const isNew = (item: { created_at: string }, seenAt: number): boolean => Date.parse(item.created_at) > seenAt

/** Things taken from me since I last looked. */
export const unreadLosses = (game: Reader): Sale[] => game.losses.filter((sale) => isNew(sale, game.seenAt))

/** Whether an event happened to me or my clan. My own actions never count. */
export function concernsMe(event: GameEvent, game: Reader): boolean {
  if (event.user_id === game.me) return false
  const clanId = game.myClan?.id
  if (clanId !== undefined && event.clan_id === clanId) return true
  const owner = game.hubs.find((hub) => hub.id === event.asset_id)?.owner_id
  if (!owner) return false
  return owner === game.me || (clanId !== undefined && game.clanOf.get(owner)?.id === clanId)
}

/** The number on the bell. */
export const unreadCount = (game: Reader): number =>
  unreadLosses(game).length + game.events.filter((event) => isNew(event, game.seenAt) && concernsMe(event, game)).length

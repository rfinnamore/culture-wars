import type { Game } from '../game'
import type { GameEvent, Sale } from './api'

type Reader = Pick<Game, 'me' | 'seenAt' | 'losses' | 'events' | 'hubs' | 'myClan' | 'clanOf'>

const isNew = (item: { created_at: string }, seenAt: number): boolean => Date.parse(item.created_at) > seenAt

/** Things taken from me since I last looked. */
export const unreadLosses = (game: Reader): Sale[] => game.losses.filter((sale) => isNew(sale, game.seenAt))

/** Event kinds the feed can describe. Anything else is neither listed nor counted. */
export const FEED_KINDS: ReadonlySet<string> = new Set([
  'clan_created', 'clan_disbanded', 'clan_joined', 'clan_left', 'clan_kicked', 'clan_promoted', 'clan_donated', 'clan_withdrew',
  'stronghold_formed', 'stronghold_broken', 'hub_fortified', 'siege_started', 'siege_stripped', 'siege_won',
])

/** In these events the player named is the one it happened to, not the one who did it. */
const DONE_TO: ReadonlySet<string> = new Set(['clan_kicked', 'clan_promoted'])

/** Whether an event happened to me or my clan. My own actions never count. */
export function concernsMe(event: GameEvent, game: Reader): boolean {
  if (!FEED_KINDS.has(event.kind)) return false
  if (event.user_id === game.me && DONE_TO.has(event.kind)) return true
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

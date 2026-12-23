import type { Clan, Hub, HubEdge } from './api'

const palette = ['#5cc8ff', '#ff9f5c', '#c79bff', '#ff7ac6', '#ffd84d', '#4fe0b5', '#8fa4ff', '#d9a48f']

/** Stable colour per clan. Two clans can share one, so always show the tag too. */
export const clanColor = (clanId: string): string => palette[Number(clanId) % palette.length]

/** Each player's clan, by user id. */
export function clansByPlayer(clans: Clan[] | null): Map<string, Clan> {
  const map = new Map<string, Clan>()
  for (const clan of clans ?? []) for (const member of clan.members) map.set(member.user_id, clan)
  return map
}

/** Expiry times of the layers still standing, soonest first. */
export function activeLayers(hub: Hub, now: number): number[] {
  return hub.layers.map((layer) => Date.parse(layer.expires_at)).filter((time) => time > now).sort((a, b) => a - b)
}

/** Whether a clan holds any hub next to this one. For display; the database decides. */
export function clanTouches(hubId: string, clanId: string, hubs: Hub[], edges: HubEdge[], clanOf: Map<string, Clan>): boolean {
  const near = new Set(edges.flatMap((e) => (e.a_hub_id === hubId ? [e.b_hub_id] : e.b_hub_id === hubId ? [e.a_hub_id] : [])))
  return hubs.some((hub) => near.has(hub.id) && hub.owner_id !== null && clanOf.get(hub.owner_id)?.id === clanId)
}

/** "3h 05m", "14m" or "45s" until a time; "now" once it has passed. */
export function timeLeft(until: number, now: number): string {
  const seconds = Math.ceil((until - now) / 1000)
  if (seconds <= 0) return 'now'
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.ceil(seconds / 60)
  return minutes < 60 ? `${minutes}m` : `${Math.floor(minutes / 60)}h ${String(minutes % 60).padStart(2, '0')}m`
}

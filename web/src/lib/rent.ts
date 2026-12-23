import type { GameConfig, Hub, StrongholdHub } from './api'

/** Tokens one hub has ready to collect. Mirrors private.rent_due; the database pays the real amount. */
export function rentDue(hub: Hub, now: number, config: GameConfig | null, strongholds: StrongholdHub[]): number {
  if (config === null || hub.owner_id === null || hub.rent_from === null) return 0
  const seconds = Math.min(config.rent_cap_hours * 3600, Math.max(0, (now - Date.parse(hub.rent_from)) / 1000))
  const bonus = strongholds.some((entry) => entry.asset_id === hub.id) ? config.stronghold_bonus_bps : 0
  return Math.floor((hub.rent_per_day * seconds * (10000 + bonus)) / 864_000_000)
}

/** Everything the player can collect now, rounded per hub like the database does. */
export const rentTotal = (hubs: Hub[], me: string, now: number, config: GameConfig | null, strongholds: StrongholdHub[]): number =>
  hubs.filter((hub) => hub.owner_id === me).reduce((sum, hub) => sum + rentDue(hub, now, config, strongholds), 0)

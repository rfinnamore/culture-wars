import { createContext, useContext } from 'react'
import type { Context } from 'react'
import type { Card, Clan, ClanRole, GameConfig, GameEvent, Hub, HubEdge, Market, Sale, Siege, StrongholdHub } from './lib/api'

export type View = 'map' | 'exchange' | 'vault' | 'clan' | 'ranks'

export type Sheet =
  | { name: 'creature'; id: string }
  | { name: 'hub'; id: string }
  | { name: 'won'; id: string; from: string | null; paid: number }
  | { name: 'member'; userId: string }
  | { name: 'activity' | 'settings' | 'help' | 'admin' }

export interface Game {
  me: string
  username: string
  wallet: number | null
  isAdmin: boolean
  online: boolean
  ready: boolean
  now: number
  hubs: Hub[]
  cards: Card[]
  edges: HubEdge[]
  markets: Market[]
  clans: Clan[] | null
  sieges: Siege[]
  strongholds: StrongholdHub[]
  sales: Sale[]
  losses: Sale[]
  events: GameEvent[]
  config: GameConfig | null
  clanOf: Map<string, Clan>
  myClan: Clan | null
  myRole: ClanRole | null
  busy: string | null
  armed: { assetId: string; price: number } | null
  view: View
  go(view: View): void
  open(sheet: Sheet): void
  close(): void
  buy(asset: Hub | Card): void
  claim(): void
  act(key: string, action: () => Promise<void>, success: string): Promise<boolean>
  retire(asset: Hub | Card): void
  signOut(): void
  seenAt: number
  markSeen(): void
  motion: boolean
  setMotion(on: boolean): void
  plainText: boolean
  setPlainText(on: boolean): void
}

export const GameContext: Context<Game | null> = createContext<Game | null>(null)

export function useGame(): Game {
  const game = useContext(GameContext)
  if (!game) throw new Error('useGame must be used inside GameContext.Provider')
  return game
}

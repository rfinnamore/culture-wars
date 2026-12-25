// The rules and drawing helpers are classic scripts shared with the prototype. They put these on globalThis.
export {}
declare global {
  type Move = 'strike' | 'block' | 'trick'
  type Tier = 'common' | 'rare' | 'epic' | 'crown'
  interface Fighter { species: string; stats: number[] }
  interface FightState { sides: Fighter[]; score: number[]; rounds: { moves: Move[]; winner: 0 | 1 | null; points: number; myths: string[] }[] }
  var War: { MOVES: Move[]; step(s: FightState, a: Move, g: Move): FightState }
  var Fight: {
    TIERS: Record<Tier, { name: string; rest: number; legend: number; price: number }>
    EDGE: Record<'home' | 'away' | 'tired' | 'wild', number>
    begin(attacker: Fighter, guard: Fighter, edge: number): FightState
    odds(attacker: Fighter, guard: Fighter, edge: number, instinct: Move[] | null): number
    explain(s: FightState, names: string[], edge: number): { decided: string; instead: string | null }
  }
  var MANIFEST: { species: Record<string, { name: string; biome: string }>; natures: { key: string; instinct: Move[] | null }[] }
  var WORLD: { owners: Record<string, { name: string; colour: string; dark: string; banner: string[][] }>; territories: { key: string; name: string }[] }
  var FACTS: { links: Record<string, string[]>; lands: Record<string, string[]>; species: Record<string, string> }
  var SPRITES: unknown, WORLD_PNG: string, ART: Record<string, string>, FX: unknown
}

// Turns the server's answers into the state the screens read. No network and no DOM in here.
// It never decides anything: what it says is possible is only a guess at what the server will allow.

export interface Card {
  id: number; species: string; name: string; nature: string; parts: string; mutation: string; tier: Tier; stats: number[]
  founder: number | null; legend: number; best_legend: number; rests_until: string | null; stood: number | null; price: number | null; leaves_after: number | null
}
export interface FightView {
  id: number; land: string; what: 'attack' | 'hunt'; attacker: Card; foe: Card; edge: number; deadline: string; tell: Move | null
  peek: { round: number; move: Move } | null; settled: boolean; won: boolean | null; lapsed: boolean; rounds: { moves: Move[] }[]
}
export interface FeedRow { id: number; night: number; at: string; kind: string; player: number | null; land: string | null; [k: string]: unknown }
export interface World {
  ok: boolean; why?: string; now: string; last_season: number | null
  season: { id: number; state: 'open' | 'running' | 'paused' | 'done'; night: number; night_due: string | null; dials: Record<string, number> }
  seats: { player: number; name: string; home: string; rival: boolean; points: number; display: Card[] }[]
  lands: { key: string; owner: number | null; wall: boolean; walled: boolean; closed: boolean; hunted: boolean; lured: boolean; guard: Card | null; visitor: Card | null }[]
  fights: { player: number; land: string; what: string; attacker: number; foe: number; deadline: string }[]
  market: (Card & { seller: number | null })[]; feed: FeedRow[]
}
export interface Mine {
  ok: boolean; why?: string; player: number; name: string; tokens: number; home: string | null
  marches: { at: string; night: number; creature: number; land: string; what: string }[]
  uses: { what: string; night: number; creature: number | null; land: string | null }[]
  pay: { night: number; tokens: number }[]; fight: FightView | null
  creatures: (Card & { place: Place; land: string | null; given: boolean; plan: Move[] | null })[]
}
export interface Result { ok: boolean; seats: { player: number; rank: number | null; lands: number | null }[]; nights: { night: number; points: Record<string, number> }[] }

export type Place = 'vault' | 'guard' | 'display' | 'listed' | 'stock' | 'visit'
/** 'me', 'p12' for player 12, 'wild', or null for the market. */
export type Side = string
export interface Creature extends Card { owner: Side | null; place: Place; at: string | null; rested: number; plan: Move[] | null }
export interface LiveFight {
  id: number; key: string; what: 'attack' | 'hunt'; attacker: number; foe: number; cast: [Creature, Creature]; from: Side; edge: number; deadline: number
  s: FightState; tell: Move | null; peek: { round: number; move: Move } | null; done: boolean; won: boolean; lapsed: boolean; why: { decided: string; instead: string | null } | null
}

const HOUR = 3600e3, DAY = 24 * HOUR
/** Banners for the five others: a rival has its own, a person gets one that is left. */
const BANNERS = ['vesper', 'marrow', 'halloran', 'sable', 'corrigan', 'thessaly']
const oddsSeen = new Map<string, number>()

export function createGame(world: World, mine: Mine, result: Result | null, now: () => number, fight: LiveFight | null) {
  const me = mine.player, side = (player: number | null): Side => (player === null ? 'wild' : player === me ? 'me' : `p${player}`)
  const day = world.season.night, due = world.season.night_due ? Date.parse(world.season.night_due) : null
  const instinct = (nature: string) => MANIFEST.natures.find((n) => n.key === nature)?.instinct ?? null
  const make = (c: Card, owner: Side | null, place: Place, at: string | null, plan: Move[] | null = null): Creature =>
    ({ ...c, owner, place, at, plan, rested: c.rests_until ? Date.parse(c.rests_until) : 0 })

  const others = world.seats.filter((s) => s.player !== me), taken = new Set(others.filter((s) => s.rival).map((s) => s.name.toLowerCase()))
  const free = BANNERS.filter((b) => !taken.has(b))
  const SIDES: Side[] = ['me', ...others.map((s) => side(s.player))]
  const sides = Object.fromEntries(world.seats.map((s) => [side(s.player), {
    name: s.player === me ? 'You' : s.name, home: s.home, points: s.points, rival: s.rival,
    banner: s.player === me ? 'you' : s.rival && BANNERS.includes(s.name.toLowerCase()) ? s.name.toLowerCase() : free.shift() ?? 'thessaly',
    rank: result?.seats.find((x) => x.player === s.player)?.rank ?? null,
  }]))

  const creatures: Record<number, Creature> = {}, land: Record<string, { key: string; owner: Side | null; guard: number | null; visitor: number | null; wall: boolean; walled: boolean; closed: boolean; hunted: boolean; lured: boolean }> = {}
  for (const s of world.seats) for (const c of s.display) creatures[c.id] = make(c, side(s.player), 'display', null)
  for (const l of world.lands) {
    if (l.guard) creatures[l.guard.id] = make(l.guard, side(l.owner), 'guard', l.key)
    if (l.visitor) creatures[l.visitor.id] = make(l.visitor, 'wild', 'visit', l.key)
    land[l.key] = { key: l.key, owner: l.owner === null ? null : side(l.owner), guard: l.guard?.id ?? null, visitor: l.visitor?.id ?? null, wall: l.wall, walled: l.walled, closed: l.closed, hunted: l.hunted, lured: l.lured }
  }
  for (const c of world.market) creatures[c.id] = make(c, c.seller === null ? null : side(c.seller), c.seller === null ? 'stock' : 'listed', null)
  for (const c of mine.creatures) creatures[c.id] = make(c, 'me', c.place, c.land, c.plan)

  // Points after each night, added up.
  const history: { day: number; points: Record<Side, number> }[] = []
  for (const n of result?.nights ?? []) {
    const last = history.at(-1)?.points ?? {}
    history.push({ day: n.night, points: Object.fromEntries(world.seats.map((s) => [side(s.player), (last[side(s.player)] ?? 0) + (n.points[String(s.player)] ?? 0)])) })
  }

  const today = <T extends { night: number }>(list: T[]) => list.filter((x) => x.night === day), used = (what: string) => mine.uses.filter((u) => u.what === what)
  const recent = () => mine.marches.map((m) => Date.parse(m.at)).filter((at) => at > now() - 12 * HOUR).sort((a, b) => a - b)
  const busy = new Set(world.fights.flatMap((f) => [f.attacker, f.foe]))
  const state = {
    season: world.season.id, phase: world.season.state, day, days: 7, over: world.season.state === 'done', due, dials: world.season.dials, sides, SIDES, creatures, land, history, fight,
    tokens: mine.tokens, home: mine.home, pay: Object.fromEntries(mine.pay.map((p) => [p.night, p.tokens])), feed: world.feed.map((f) => ({ ...f, side: side(f.player), key: f.land })),
    fights: world.fights.map((f) => ({ side: side(f.player), key: f.land, what: f.what, foe: f.foe, deadline: Date.parse(f.deadline) })),
    winner: SIDES.find((s) => sides[s]?.rank === 1) ?? null,
  }
  type Target = { key: string; what: 'attack' | 'hunt'; foe: number | null }
  const get = {
    side,
    tired: (id: number) => (creatures[id]?.rested ?? 0) > now(),
    fits: (id: number, key: string) => !!creatures[id] && FACTS.lands[key].includes(FACTS.species[creatures[id].species]),
    /** It scores tonight only if it already stood there at the last nightfall. */
    standing: (id: number) => creatures[id]?.place === 'guard' && creatures[id].stood !== null && creatures[id].stood < day,
    next: (key: string) => FACTS.links[key],
    land: (s: Side) => Object.keys(land).filter((k) => land[k].owner === s),
    owned: (s: Side) => Object.values(creatures).filter((c) => c.owner === s),
    working: (s: Side) => get.owned(s).filter((c) => ['vault', 'guard', 'listed'].includes(c.place)),
    shown: (s: Side) => get.owned(s).filter((c) => c.place === 'display'),
    marchesLeft: () => Math.max(0, 3 - Math.max(today(mine.marches).length, recent().length)),
    /** When a march comes free again, if the twelve hours are what's in the way; null if only the night helps. */
    marchAt: () => (today(mine.marches).length < 3 && recent().length >= 3 ? recent()[recent().length - 3] + 12 * HOUR : null),
    /** No march starts in the last five minutes before night. */
    closing: () => due !== null && now() >= due - 5 * 60e3,
    awake: (s: Side) => get.owned(s).filter((c) => (c.place === 'vault' || c.place === 'guard') && !get.tired(c.id) && get.why(c.id) === null),
    /** Why a creature of mine that isn't tired still can't march, or null. */
    why(id: number): 'arrived' | 'marched' | 'fighting' | null {
      if (busy.has(id)) return 'fighting'
      if (today(mine.uses).some((u) => u.creature === id && ['stock', 'bought', 'trade'].includes(u.what))) return 'arrived'
      return today(mine.marches).filter((m) => m.creature === id).length > today(used('tonic')).filter((u) => u.creature === id).length ? 'marched' : null
    },
    reach(s: Side) {
      const own = get.land(s)
      return own.length ? [...new Set(own.flatMap((k) => FACTS.links[k]))].filter((k) => land[k].owner !== s) : Object.keys(land)
    },
    tried: (key: string) => today(mine.marches).some((m) => m.land === key && m.what === 'attack'),
    fighting: (key: string) => state.fights.find((f) => f.key === key) ?? null,
    targets(s: Side): Target[] {
      if (s !== 'me' || state.phase !== 'running' || get.closing()) return []
      const near = new Set(get.reach('me')), out: Target[] = []
      for (const l of Object.values(land)) {
        if (l.owner !== 'me' && near.has(l.key) && !l.closed && !get.tried(l.key) && !(l.guard && busy.has(l.guard))) out.push({ key: l.key, what: 'attack', foe: l.guard })
        if (l.visitor && !l.hunted && !busy.has(l.visitor) && (l.owner === 'me' || near.has(l.key))) out.push({ key: l.key, what: 'hunt', foe: l.visitor })
      }
      return out
    },
    edge(key: string, what: string) {
      const id = what === 'hunt' ? land[key].visitor : land[key].guard
      if (!id) return 0
      return creatures[id].owner === 'wild' ? Fight.EDGE.wild : get.tired(id) ? Fight.EDGE.tired : get.fits(id, key) ? Fight.EDGE.home : Fight.EDGE.away
    },
    odds(id: number, key: string, what: string) {
      const foe = creatures[(what === 'hunt' ? land[key].visitor : land[key].guard) ?? -1], a = creatures[id]
      if (!foe || !a) return 1
      const edge = get.edge(key, what), k = [a.species, a.stats, foe.species, foe.stats, edge, foe.nature].join('|')
      const p = oddsSeen.get(k) ?? Fight.odds(a, foe, edge, instinct(foe.nature))
      oddsSeen.set(k, p); return p
    },
    /** When a creature that marches now is ready again, given how many nightfalls it has to wait. */
    ready: (nights: number) => (nights > 0 && due !== null ? Math.max(due + (nights - 1) * DAY, now() + 12 * HOUR) : 0),
    view: (id: number) => creatures[id] ?? null,
    usedToday: (what: string) => today(used(what)).length,
    usedInSeason: (what: string) => used(what).length,
    /** Holds Signal Hill and hasn't looked today. */
    canPeek: () => land['signal-hill']?.owner === 'me' && today(used('peek')).length === 0,
    standings: () => SIDES.slice().sort((a, b) => (sides[a].rank ?? 9) - (sides[b].rank ?? 9) || sides[b].points - sides[a].points || get.land(b).length - get.land(a).length || SIDES.indexOf(a) - SIDES.indexOf(b)),
  }
  return { state, get, now }
}
export type Game = ReturnType<typeof createGame>

/** An open or just finished fight. The sums are done again here from the rounds, which a test holds equal to the server's. */
export function createFight(v: FightView, from: Side): LiveFight {
  const own = (c: Card, owner: Side): Creature => ({ ...c, owner, place: 'vault', at: null, plan: null, rested: c.rests_until ? Date.parse(c.rests_until) : 0 })
  const cast: [Creature, Creature] = [own(v.attacker, 'me'), own(v.foe, from)]
  const s = v.rounds.reduce((x, r) => War.step(x, r.moves[0], r.moves[1]), Fight.begin(cast[0], cast[1], v.edge))
  const names = cast.map((c) => MANIFEST.species[c.species].name + (cast[0].species === cast[1].species ? ` “${c.name}”` : ''))
  const why = !v.settled ? null : v.lapsed ? { decided: 'The clock ran out, and that counts as a loss.', instead: null } : Fight.explain(s, names, v.edge)
  return {
    id: v.id, key: v.land, what: v.what, attacker: v.attacker.id, foe: v.foe.id, cast, from, edge: v.edge, deadline: Date.parse(v.deadline), s, tell: v.tell,
    peek: v.peek && { round: v.peek.round - 1, move: v.peek.move }, done: v.settled, won: !!v.won, lapsed: v.lapsed, why,
  }
}

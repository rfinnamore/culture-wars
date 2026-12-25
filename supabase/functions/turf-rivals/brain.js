// How a computer rival plays its one turn a day. It sees what a player in its seat sees and makes the same moves.
// It goes for rivals' land first, which prototypes/turf/lab.mjs measured as the best play we know (docs/state/ECONOMY.md).
// Needs the globals War and Fight (rules.js, fight.js). No plan is ever sent to it except its own guards'.

const RANK = { common: 0, rare: 1, epic: 2, crown: 3 }
/** bold: how much more it wants a player's land than wild land. hunt: how much it likes visitors. slip: how often it plays a random round. least: chances below this aren't worth a march. most: marches a day, if fewer than three. */
export const STYLES = {
  vesper: { bold: 1, hunt: 0, slip: 0.2, least: 0.35 }, marrow: { bold: 0.3, hunt: 0.1, slip: 0.2, least: 0.5 }, halloran: { bold: 0.4, hunt: 0.35, slip: 0.15, least: 0.4 },
  sable: { bold: 0.7, hunt: 0.05, slip: 0.2, least: 0.4 }, corrigan: { bold: 0.6, hunt: 0.2, slip: 0.2, least: 0.4 }, thessaly: { bold: 0.8, hunt: 0.1, slip: 0.25, least: 0.35 },
}
const STOP = new Set(['no_marches_left', 'three_in_twelve_hours', 'too_late', 'paused', 'season_over', 'no_season', 'not_started', 'broken'])

/** api = { view(): { world, mine }, move(fn, args): answer }. facts = { links, lands: { key: habitats }, species: { key: habitat }, natures: { key: instinct } }. Returns what it did. */
export async function turn(api, facts, style, random = Math.random) {
  const { War, Fight } = globalThis, done = { marches: 0, won: 0, bought: 0, posted: 0, refused: [] }
  let v = await api.view()
  const look = async () => { v = await api.view() }
  const me = () => v.mine.player, now = () => Date.parse(v.world.now), land = (key) => v.world.lands.find((l) => l.key === key)
  const own = () => v.world.lands.filter((l) => l.owner === me()), fits = (c, key) => facts.lands[key].includes(facts.species[c.species])
  const tired = (c) => !!c.rests_until && Date.parse(c.rests_until) > now(), at = (...places) => v.mine.creatures.filter((c) => places.includes(c.place))
  const left = () => (style.most ?? 3) - Math.max(v.mine.marches.filter((m) => m.night === v.world.season.night).length, v.mine.marches.filter((m) => Date.parse(m.at) > now() - 12 * 3600e3).length)
  // How far ahead a side is, from 0 to 1. Land of whoever leads is worth taking; land of somebody who is struggling is just land.
  // Without this they pick on the weakest: a casual player ended half of all seasons under 5 points, now about one in eight (scripts/turf-odds.ts).
  const ahead = (id) => { const top = Math.max(...v.world.seats.map((s) => s.points)); return top ? v.world.seats.find((s) => s.player === id).points / top : 0.5 }
  const best = (a, b) => RANK[b.tier] - RANK[a.tier] || a.id - b.id
  const move = async (fn, args) => { const r = await api.move(fn, args); if (!r.ok) done.refused.push(`${fn}: ${r.why}`); return r }
  if (!v.world.ok || v.world.season.state !== 'running') return done
  const price = v.world.season.dials

  async function shop() {
    for (const c of v.world.market.filter((x) => !x.seller).sort(best)) {
      if (RANK[c.tier] < 2 || c.price > v.mine.tokens) continue
      if (at('vault', 'guard', 'listed').length >= 6) {
        const worst = at('vault').sort(best).pop()
        if (!worst || RANK[worst.tier] >= RANK[c.tier] || at('display').length >= 3 || !(await move('show', { creature: worst.id })).ok) continue
      }
      if ((await move('buy', { creature: c.id, most: c.price })).ok) done.bought++
      await look()
    }
    for (const l of own().filter((x) => x.guard && !x.walled)) {
      if (v.mine.tokens < price.wall_price + price.tonic_price || v.mine.uses.filter((u) => u.what === 'wall').length >= price.walls_a_season) break
      await move('use_item', { item: 'wall', land: l.key, most: price.wall_price }); await look()
    }
  }
  async function wake() {
    const c = at('vault', 'guard').filter(tired).sort(best)[0]
    if (!c || v.mine.tokens < price.tonic_price || v.mine.uses.filter((u) => u.what === 'tonic').length >= price.tonics_a_day) return false
    const r = await move('use_item', { item: 'tonic', creature: c.id, most: price.tonic_price }); await look(); return r.ok
  }

  function targets() {
    const mine = new Set(own().map((l) => l.key)), tried = new Set(v.mine.marches.filter((m) => m.night === v.world.season.night && m.what === 'attack').map((m) => m.land))
    const reach = (key) => !mine.size || facts.links[key].some((k) => mine.has(k)), busy = new Set(v.world.fights.flatMap((f) => [f.attacker, f.foe])), out = []
    for (const l of v.world.lands) {
      if (!mine.has(l.key) && reach(l.key) && !l.closed && !tried.has(l.key) && !(l.guard && busy.has(l.guard.id))) out.push({ land: l.key, what: 'attack', foe: l.guard, owner: l.owner })
      if (l.visitor && !l.hunted && !busy.has(l.visitor.id) && (mine.has(l.key) || reach(l.key))) out.push({ land: l.key, what: 'hunt', foe: l.visitor, owner: null })
    }
    return out
  }
  const edge = (t) => (t.what === 'hunt' || t.owner === null ? Fight.EDGE.wild : tired(t.foe) ? Fight.EDGE.tired : fits(t.foe, t.land) ? Fight.EDGE.home : Fight.EDGE.away)
  const odds = (c, t) => (t.foe ? Fight.odds(c, t.foe, edge(t), facts.natures[t.foe.nature]) : 1)

  async function fight(f) {
    let s = Fight.begin(f.attacker, f.foe, f.edge)
    for (let round = 1; round <= 3; round++) {
      const pick = random() < style.slip ? War.MOVES[Math.floor(random() * 3)] : Fight.advise(s, f.tell, facts.natures[f.foe.nature])[0].move
      const r = await move('play_round', { fight: f.id, round, move: pick }); if (!r.ok) return
      f = r.fight; s = War.step(s, ...f.rounds[round - 1].moves)
    }
    if (f.won) done.won++
  }
  async function march() {
    const skip = new Set()
    for (let tries = 0; tries < 8 && left() > 0; tries++) {
      const night = v.world.season.night, went = (c) => v.mine.marches.filter((m) => m.night === night && m.creature === c.id).length, fresh = new Set(v.mine.uses.filter((u) => u.night === night && ['stock', 'bought', 'trade'].includes(u.what)).map((u) => u.creature))
      const woken = (c) => v.mine.uses.filter((u) => u.night === night && u.what === 'tonic' && u.creature === c.id).length // each Tonic is worth one more march
      const team = at('vault', 'guard').filter((c) => !tired(c) && !fresh.has(c.id) && went(c) <= woken(c))
      const all = team.flatMap((c) => targets().map((t) => ({ c, t, p: odds(c, t) }))).filter((x) => x.p >= style.least && !skip.has(`${x.c.id} ${x.t.land} ${x.t.what}`))
      const worth = (x) => x.p + (x.t.what === 'hunt' ? style.hunt : x.t.owner ? style.bold * ahead(x.t.owner) : 0), top = all.sort((a, b) => worth(b) - worth(a))[0]
      if (!top) return
      const r = await move('march', { creature: top.c.id, land: top.t.land, what: top.t.what })
      if (r.ok) { done.marches++; if (r.fight) await fight(r.fight) } else if (STOP.has(r.why)) return
      skip.add(`${top.c.id} ${top.t.land} ${top.t.what}`); await look()
    }
  }
  async function guard() {
    if (v.world.season.night === 7) return // it could never score
    for (const c of at('vault').sort(best)) {
      const free = own().filter((l) => !l.guard), l = free.find((x) => fits(c, x.key)) ?? free[0]; if (!l) return
      if ((await move('post', { creature: c.id, land: l.key })).ok) done.posted++
      await look()
    }
  }

  await shop(); await march(); if (left() > 0 && await wake()) await march(); await guard()
  return done
}

/* Turf war prototype bots. Classic script; sets globalThis.TurfBot. No DOM. */
(function () {
  'use strict'
  const War = globalThis.War, Fight = globalThis.Fight
  const WORTH = { common: 2, rare: 4, epic: 6, crown: 9 }
  const SURVIVE = { home: 0.75, away: 0.6, tired: 0.45, safe: 0.95 }
  const STYLES = {
    me: { slip: 0.15, land: 1, creature: 1, hunt: 1, nerve: 0.5, walls: true, lures: true, floor: 0.05 },
    vesper: { slip: 0.2, land: 2, creature: 0.5, hunt: 0.5, nerve: 0.8, walls: false, lures: false, floor: 0 },
    marrow: { slip: 0.2, land: 0.8, creature: 0.6, hunt: 0.6, nerve: 0.2, walls: true, lures: false, floor: 0.1 },
    halloran: { slip: 0.15, land: 0.8, creature: 1.6, hunt: 1.8, nerve: 0.5, walls: false, lures: true, floor: 0 },
    sable: { slip: 0.2, land: 1.2, creature: 1, hunt: 0.6, nerve: 0.4, walls: true, lures: false, floor: 0.05 },
    corrigan: { slip: 0.2, land: 1, creature: 1.2, hunt: 1.2, nerve: 0.6, walls: false, lures: true, floor: 0 }
  }

  /** A first season: rivals march once a day, slip more in fights and never build walls. Simple habits then win 30% instead of 10%. */
  const EASY = { slip: 0.75, marches: 1, floor: 1.5, walls: false }

  function turn(game, side, style) {
    const state = game.state, get = game.get, sides = Object.keys(state.sides)
    if (state.over) return
    style = style || { ...STYLES[side], ...(state.level === 'easy' && side !== 'me' ? EASY : {}) }
    const play = (name, ...args) => game.play(side, name, ...args)
    const tokens = () => state.sides[side].tokens
    const hasPlace = (s) => get.working(s).length < (get.room ?? 6) || get.shown(s).length < 3
    const worth = (c) => (WORTH[c.tier] || 2) * (hasPlace(side) ? 1 : 0.4)
    const info = (id) => {
      const c = state.creatures[id]; if (!c) return null
      return { id: c.id, species: c.species, name: c.name, tier: c.tier, nature: c.nature, owner: c.owner,
        place: c.place, at: c.at, legend: c.legend, rested: c.rested, marched: c.marched, price: c.price, stats: c.stats }
    }
    const rivalOwned = (o) => sides.includes(o) && o !== side
    const neighbours = (key, test) => get.next(key).filter((k) => test(state.land[k])).length

    const shop = () => {
      if (get.working(side).length < (get.room ?? 6)) {
        const lands = get.land(side)
        const fits = (c) => lands.some((k) => get.fits(c.id, k)) ? 1 : 0
        const stock = Object.values(state.creatures).filter((c) => c.place === 'stock' && c.price <= tokens() - 20)
        stock.sort((a, b) => (WORTH[b.tier] - WORTH[a.tier]) || (fits(b) - fits(a)) || (a.price - b.price) || (a.id < b.id ? -1 : 1))
        if (stock[0]) play('buy', stock[0].id)
      }
      if (tokens() >= 90) {
        const sick = get.owned(side).filter((c) => (c.place === 'vault' || c.place === 'guard') && get.tired(c.id) && c.tier !== 'common')
        sick.sort((a, b) => (WORTH[b.tier] - WORTH[a.tier]) || (a.id < b.id ? -1 : 1))
        if (sick[0]) play('tonic', sick[0].id)
      }
    }

    const exposure = (c) => {
      if (c.place !== 'guard' || !c.at) return 0
      const l = state.land[c.at]
      const pts = get.fits(c.id, c.at) ? c.legend : 1
      const near = Math.min(2, neighbours(c.at, (x) => rivalOwned(x.owner)))
      return pts * near / (2 * style.nerve)
    }

    const chooseMarch = () => {
      const awake = get.awake(side), targets = get.targets(side)
      let best = null
      for (const c of awake) for (const t of targets) {
        const p = get.odds(c.id, t.key, t.what)
        let gain
        if (t.what === 'attack') {
          let land = 2 + (get.owned(side).some((x) => get.fits(x.id, t.key)) ? 2 : 0) + (t.key === 'the-gate' || t.key === 'signal-hill' ? 2 : 0)
          if (style.variety && get.scarce) land += style.variety * get.scarce(side, t.key)
          gain = style.land * land
          if (t.foe) {
            const f = info(t.foe)
            gain += style.creature * worth(f)
            if (f && rivalOwned(f.owner)) gain += f.legend
          }
        } else gain = style.hunt * worth(info(t.foe))
        const cost = 1 + Fight.TIERS[c.tier].rest
        const value = p * gain - (1 - p) * cost - exposure(c)
        if (!best || value > best.value) best = { c, t, value }
      }
      return best && best.value > style.floor ? best : null
    }

    const fight = () => {
      const f = state.fight
      while (f && !f.done && f.side === side) {
        const randomMove = game.random() < style.slip
        let move = War.MOVES[Math.floor(game.random() * 3)]
        if (!randomMove) {
          const inst = get.instinct ? get.instinct(f.foe) : null
          const list = Fight.advise(f.s, f.tell, inst)
          if (list && list[0]) move = list[0].move
        }
        if (!play('move', move).ok) break
      }
      if (state.fight && state.fight.done && state.fight.side === side) play('finish')
    }

    const defend = (key) => {
      const l = state.land[key]
      if (l.owner !== side || l.guard) return
      if (state.rules.standing && state.day === state.days) return
      const free = get.owned(side).filter((c) => c.place === 'vault')
      if (!free.length) return
      const fit = free.filter((c) => get.fits(c.id, key))
      const pool = fit.length ? fit : free
      pool.sort((a, b) => (fit.length ? (WORTH[b.tier] - WORTH[a.tier]) || (b.legend - a.legend) : (WORTH[a.tier] - WORTH[b.tier]) || (a.legend - b.legend)) || (a.id < b.id ? -1 : 1))
      if (pool[0]) play('post', pool[0].id, key)
    }

    const march = () => {
      for (let n = 0; n < (style.marches ?? 3); n++) {
        if (state.sides[side].marches <= 0) break
        const pick = chooseMarch()
        if (!pick) break
        if (!play('march', pick.c.id, pick.t.key, pick.t.what).ok) break
        if (state.fight && state.fight.side === side) fight()
        if (pick.t.what === 'attack' && state.land[pick.t.key].owner === side && !state.land[pick.t.key].guard) defend(pick.t.key)
      }
    }

    /** Hands every working creature the land where it is worth most tonight, best pair first. Moving a guard is free. */
    const guardUp = () => {
      const open = new Set(sides.filter((s) => s !== side).flatMap((s) => get.reach(s))), threat = (k) => open.has(k) // a rival with no land can reach everything
      const score = (c, k) => {
        const pts = get.fits(c.id, k) ? c.legend : 1, left = 1 + (state.days - state.day) / 2
        const survive = !threat(k) ? SURVIVE.safe : get.tired(c.id) ? SURVIVE.tired : get.fits(c.id, k) ? SURVIVE.home : SURVIVE.away
        let value = pts
        if (state.rules.standing) {
          const tonight = c.place === 'guard' && c.at === k && typeof c.stood === 'number' && c.stood < state.day ? pts : 0
          const later = state.day < state.days ? pts : 0
          value = (tonight + later) / 2
        }
        // Growing a legend is worth more early on; losing the creature costs less near the end.
        return value * survive + (get.fits(c.id, k) && !get.tired(c.id) ? 0.15 * left * survive : 0) - WORTH[c.tier] * (1 - survive) * (1 - style.nerve) * (left / 4)
      }
      const team = get.owned(side).filter((c) => c.place === 'vault' || c.place === 'guard')
      const lands = get.land(side)
      const lastStand = state.rules.standing && state.day === state.days
      const standingOn = (c, k) => state.rules.standing && c.place === 'guard' && c.at === k && typeof c.stood === 'number' && c.stood < state.day
      const pairs = team.flatMap((c) => lands.filter((k) => (!lastStand || (c.place === 'guard' && c.at === k)) && (!state.rules.standing || c.place !== 'guard' || c.at === k || !standingOn(c, c.at))).map((k) => ({ c, k, v: score(c, k) + (c.at === k ? 0.01 : 0) }))).sort((x, y) => y.v - x.v || (x.c.id + x.k < y.c.id + y.k ? -1 : 1))
      const placed = new Map(), taken = new Set()
      for (const { c, k, v } of pairs) if (v > 0 && !placed.has(c.id) && !taken.has(k)) { placed.set(c.id, k); taken.add(k) }
      for (const c of team) if (c.place === 'guard' && placed.get(c.id) !== c.at) play('recall', c.id)
      for (const [id, k] of placed) play('post', id, k) // also gives a guard that stays put a new plan, drawn from its habit
    }

    const items = () => {
      if (style.walls && tokens() >= get.wallPrice(side)) {
        const walls = get.land(side).filter((k) => {
          const l = state.land[k]
          if (!l.guard || l.walled) return false
          const g = state.creatures[l.guard]
          return g && g.owner === side && get.fits(g.id, k) && g.legend >= 3
        }).sort((a, b) => state.creatures[state.land[b].guard].legend - state.creatures[state.land[a].guard].legend || (a < b ? -1 : 1))
        if (walls[0]) play('wall', walls[0])
      }
      if (style.lures && tokens() >= 60) {
        const spots = get.land(side).filter((k) => state.land[k].guard && !state.land[k].visitor)
        spots.sort((a, b) => neighbours(a, (l) => rivalOwned(l.owner)) - neighbours(b, (l) => rivalOwned(l.owner)) || (a < b ? -1 : 1))
        if (spots[0]) play('lure', spots[0])
      }
    }

    shop()
    march()
    guardUp()
    items()
  }

  globalThis.TurfBot = { turn, STYLES, EASY }
})()

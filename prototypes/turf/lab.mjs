// The fair test bench: every side plays the same good strategy unless told otherwise, "me" rotates through every home, and every share has its error.
// strategies.mjs and carry.mjs measure one clever player against duller rivals; this measures the rules.
// Usage: node prototypes/turf/lab.mjs '{"name":"...","n":600,"rules":{...},"me":"spends","field":"spends","helper":"gives","bank":0}'
// Prints one line. Run several at once with xargs -P. RULES below are the real-time rules plus whatever "rules" overrides.
import { readFileSync } from 'node:fs'
import '../war/rules.js'
import './fight.js'
import './engine.js'
import './bot.js'

const { War, Fight, createTurf, TurfBot } = globalThis
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'))
const data = { layout: read('../world/layout.json'), manifest: read('../roster/manifest.json') }
const RULES = { standing: true, staggered: true, redraw: true, tries: 2, tonics: 1, walls: 2, seats: 6, release: true }
const HOMES = ['neon-grid', 'neon-grid:b', 'geothermal', 'canopy', 'canopy:b', 'solar-dunes'], FOUR = ['neon-grid', 'geothermal', 'canopy', 'solar-dunes'], RANK = { common: 0, rare: 1, epic: 2, crown: 3 }
const best = (a, b) => RANK[b.tier] - RANK[a.tier] || (a.id < b.id ? -1 : 1), brain = TurfBot.turn, STYLE = TurfBot.STYLES.me
const job = { n: 300, me: 'spends', field: 'spends', helper: null, bank: 0, roster: null, rules: {}, ...JSON.parse(process.argv[2] ?? '{}') }
const rules = { ...RULES, ...job.rules }, homes = rules.homes ?? (rules.seats === 6 ? HOMES : FOUR)

const at = (g, side, ...places) => g.get.owned(side).filter((c) => places.includes(c.place))
const stock = (g) => Object.values(g.state.creatures).filter((c) => c.place === 'stock').sort(best)
const wake = (g, side) => { for (const c of at(g, side, 'vault', 'guard').filter((x) => g.get.tired(x.id)).sort(best)) g.play(side, 'tonic', c.id) }
/** Buys every Epic or Crown it can house, wakes its best and walls what it can. */
function shop(g, side) {
  for (const c of stock(g)) {
    if (RANK[c.tier] < 2 || c.price > g.state.sides[side].tokens) continue
    if (g.get.working(side).length >= 6) {
      const worst = at(g, side, 'vault').sort(best).pop()
      if (!worst || RANK[worst.tier] >= RANK[c.tier] || !g.play(side, 'show', worst.id).ok) continue
    }
    g.play(side, 'buy', c.id)
  }
  wake(g, side)
  for (const k of g.get.land(side)) if (g.state.land[k].guard) g.play(side, 'wall', k)
}
function spends(g, side) { shop(g, side); brain(g, side, STYLE); if (g.state.sides[side].marches > 0) { wake(g, side); brain(g, side, STYLE) } }

/** Marches where want() scores highest; a plan it was told is played perfectly. */
function march(g, side, want, told = () => false) {
  while (g.state.sides[side].marches > 0) {
    const pick = g.get.awake(side).flatMap((c) => g.get.targets(side).map((t) => ({ c, t, v: want(t, c) }))).filter((x) => x.v !== null).sort((a, b) => b.v - a.v)[0]
    if (!pick || !g.play(side, 'march', pick.c.id, pick.t.key, pick.t.what).ok) return
    const f = g.state.fight; if (!f) continue
    const moves = told(f.from) ? script(f.s, g.state.creatures[f.foe].plan) : null
    for (let i = 0; !g.state.fight.done; i++) g.play(side, 'move', moves ? moves[i] : g.random() < STYLE.slip ? War.MOVES[Math.floor(g.random() * 3)] : Fight.advise(g.state.fight.s, g.state.fight.tell, g.get.instinct(f.foe))[0].move)
    g.play(side, 'finish')
  }
}
function script(s, plan) {
  let top = null
  for (const a of War.MOVES) for (const b of War.MOVES) for (const c of War.MOVES) {
    const e = [a, b, c].reduce((x, m, i) => War.step(x, m, plan[i]), s), d = e.score[0] - e.score[1]
    if (!top || d > top.d) top = { d, moves: [a, b, c] }
  }
  return top.moves
}
const odds = (g) => (t, c) => g.get.odds(c.id, t.key, t.what)
const guard = (g, side) => {
  if (g.state.day === g.state.days) return
  const free = () => g.get.land(side).filter((k) => !g.state.land[k].guard)
  for (const c of at(g, side, 'vault').sort(best)) { const f = free(), k = f.find((x) => g.get.fits(c.id, x)) ?? f[0]; if (k) g.play(side, 'post', c.id, k) }
}
const owner = (g, t) => g.state.land[t.key].owner, leader = (g, side) => g.get.standings().find((x) => x !== side)
const habit = (want, buys = true) => (g, side) => { if (buys) shop(g, side); march(g, side, want(g, side)); guard(g, side) }

/** The same brain with other weights, to tell a timid bot from a broken rule. */
const bold = (style) => (g, side) => { const t = { ...STYLE, ...style }; shop(g, side); brain(g, side, t); if (g.state.sides[side].marches > 0) { wake(g, side); brain(g, side, t) } }
/** One habit each, all shopping well, so only the habit differs. */
const PLAY = {
  spends,
  'plays well, spends little': (g, side) => brain(g, side, STYLE),
  'best odds': habit((g) => odds(g)),
  'prefers the leader': habit((g, side) => { const top = leader(g, side); return (t, c) => odds(g)(t, c) + (owner(g, t) === top ? 1 : 0) }),
  'only the leader': habit((g, side) => { const top = leader(g, side); return (t, c) => (t.what === 'attack' && owner(g, t) === top ? odds(g)(t, c) : null) }),
  'prefers rivals': habit((g) => (t, c) => odds(g)(t, c) + (t.what === 'attack' && owner(g, t) ? 1 : 0)),
  'only wild land': habit((g) => (t, c) => (t.what === 'attack' && !owner(g, t) ? odds(g)(t, c) : null)),
  'only hunts': habit((g) => (t, c) => (t.what === 'hunt' ? odds(g)(t, c) : null)),
  'never marches': habit(() => () => null),
  'away days 3 and 4': (g, side) => { if (![3, 4].includes(g.state.day)) spends(g, side) },
  'every other day': (g, side) => { if (g.state.day % 2) spends(g, side) },
  'first three days only': (g, side) => { if (g.state.day <= 3) spends(g, side) },
  bold: bold({ nerve: 2, floor: -9 }),
  'bold, wants land': bold({ nerve: 2, floor: -9, land: 2 }),
  'bold, wants creatures': bold({ nerve: 2, floor: -9, creature: 2, hunt: 0.5 }),
  nothing: () => {}
}

// --- a second account in seat two, playing for "me" ---------------------------------------------------------------------
const HELPER = 'vesper'
const swap = (g, seller, buyer, id, pct) => { const c = g.state.creatures[id]; if (g.play(seller, 'list', id, Math.min(999, Math.max(10, pct(c)))).ok && !g.play(buyer, 'buy', id).ok) g.play(seller, 'unlist', id) }
const low = (c) => Math.ceil((Fight.TIERS[c.tier].price * (rules.market?.low ?? 100)) / 100), high = (c) => Math.floor((Fight.TIERS[c.tier].price * (rules.market?.high ?? 100)) / 100)
/** Attacks everybody but its friend, the friend's strongest rival first. */
function raid(g) { const top = g.get.standings().find((x) => x !== 'me' && x !== HELPER); march(g, HELPER, (t, c) => (owner(g, t) === 'me' ? null : odds(g)(t, c) + (owner(g, t) === top ? 0.5 : 0))) }
const HELP = {
  // an account nobody plays
  idle: () => {},
  // a real friend who only spares you: plays for itself, never attacks you
  truce: (g) => { shop(g, HELPER); march(g, HELPER, (t, c) => (owner(g, t) === 'me' ? null : odds(g)(t, c) + (t.what === 'attack' ? 0.2 : 0))); guard(g, HELPER) },
  // leaves everything you can reach empty, so you walk in
  gives: (g) => { raid(g); guard(g, HELPER); const near = g.get.reach('me'); for (const c of at(g, HELPER, 'guard')) if (near.includes(c.at)) g.play(HELPER, 'recall', c.id) },
  // posts creatures for you to capture, and tells you the plan
  feeds: (g) => { raid(g); const near = g.get.reach('me'); for (const c of at(g, HELPER, 'guard')) if (!near.includes(c.at)) g.play(HELPER, 'recall', c.id); const open = near.filter((k) => owner(g, { key: k }) === HELPER && !g.state.land[k].guard); at(g, HELPER, 'vault').sort(best).forEach((c, i) => { if (open[i]) g.play(HELPER, 'post', c.id, open[i]) }) },
  // sells you its best at the lowest price and buys your worst at the highest
  trades: (g) => { shop(g, HELPER); raid(g); guard(g, HELPER); const mine = at(g, HELPER, 'vault').sort(best)[0], junk = at(g, 'me', 'vault').sort(best).pop(); if (junk && g.get.working('me').length > 5) swap(g, 'me', HELPER, junk.id, high); if (mine) swap(g, HELPER, 'me', mine.id, low) }
}
HELP.everything = (g) => { HELP.trades(g); HELP.gives(g) }
/** With a helper, me first takes what is laid out, then plays on as usual. */
function helped(g) { march(g, 'me', (t, c) => (t.what === 'attack' && owner(g, t) === HELPER ? odds(g)(t, c) : null), (from) => from === HELPER); spends(g, 'me') }

/** Whoever owns nothing at all at nightfall is joined by one Common native of their home. */
function rescue(g, S) {
  for (const s of S) {
    if (g.get.owned(s).length) continue
    const home = data.layout.regions[g.state.sides[s].home.split(':')[0]].home, kin = Object.entries(data.manifest.species).filter(([, x]) => x.biome === home), [species, x] = kin[Math.floor(g.random() * 4)]
    const id = `r${++rescued}`; g.state.creatures[id] = { ...Object.values(g.state.creatures)[0], id, species, name: id, tier: 'common', stats: x.stats.slice(), owner: s, place: 'vault', at: null, plan: null, legend: 1, rested: 1, marched: false, stood: null, price: null, until: null }
  }
}
let rescued = 0
// --- the run -----------------------------------------------------------------------------------------------------------
const ROSTER = { veteran: (g) => at(g, 'me', 'vault', 'guard').filter((c) => c.tier === 'common').forEach((c, i) => { c.tier = i < 2 ? 'crown' : 'epic'; c.stats = Fight.strong(c.stats, c.tier); c.legend = Fight.TIERS[c.tier].legend }) }
let wins = 0, points = 0, left = 0, nights = 0, stuck = 0, landless = 0, ended = 0, seasons = 0, sharp = 0, margin = 0
const byHome = {}, books = {}, tokens = [], chain = [], purse = {}
let over3 = 0; const nothing = new Set()
let g
TurfBot.turn = (game, side) => { if (side === HELPER && job.helper) HELP[job.helper](game); else PLAY[job.field](game, side) }
for (let seed = 1; seed <= job.n; seed++) {
  g = createTurf(data, seed + (job.from ?? 0), homes[seed % homes.length], 'full', rules)
  const S = Object.keys(g.state.sides); g.state.sides.me.tokens += job.bank
  // chain: 8 means everybody keeps their Tokens for eight seasons in a row, topped up to 60 at the start of each
  const lap = job.chain ? (seed - 1) % job.chain : 0
  if (lap) for (const s of S) g.state.sides[s].tokens = Math.max(60, purse[s])
  if (job.roster) ROSTER[job.roster](g)
  for (const s of S) for (const k of g.get.land(s).slice(0, job.walls?.[g.state.sides[s].home] ?? 0)) g.state.land[k].wall = g.state.land[k].walled = true
  let empty = new Set(), bare = new Set()
  while (!g.state.over) {
    for (const s of S) { if (!g.get.land(s).length) bare.add(s); if (!at(g, s, 'vault', 'guard').length) empty.add(s) }
    if (job.helper && job.helper !== 'idle' && job.helper !== 'truce') helped(g); else PLAY[job.me](g, 'me')
    g.act('endDay', null, () => { if (job.rescue) rescue(g, S); if (job.wakes) for (const s of S) if (!g.get.land(s).length) for (const c of g.get.owned(s)) c.rested = Math.min(c.rested, g.state.day) })
    for (const s of S) if (!g.get.owned(s).length) nothing.add(`${seed}${s}`)
  }
  if (job.chain) for (const s of S) { purse[s] = g.state.sides[s].tokens; (chain[lap] ??= []).push(purse[s]) }
  seasons++; ended += S.filter((s) => !g.get.land(s).length).length / S.length; landless += bare.size / S.length; stuck += empty.size / S.length
  const w = g.state.winner; if (w === 'me') wins++; byHome[g.state.sides[w].home] = (byHome[g.state.sides[w].home] || 0) + 1
  points += g.state.sides.me.points; const p = S.map((s) => g.state.sides[s].points).sort((a, b) => b - a); margin += p[0] - p[1]; sharp += p[p.length - 1] / p[0]
  for (const s of job.who === 'me' ? ['me'] : S) {
    left += g.state.sides[s].tokens; tokens.push(g.state.sides[s].tokens); nights += g.state.books[s].pay / 7; if (g.state.sides[s].tokens > (3 * g.state.books[s].pay) / 7) over3++
    for (const [k, v] of Object.entries(g.state.books[s])) books[k] = (books[k] || 0) + v
  }
}
const pc = (k, n = seasons) => { const p = k / n; return `${(100 * p).toFixed(1)}%±${(100 * Math.sqrt((p * (1 - p)) / n)).toFixed(1)}` }, N = tokens.length, med = tokens.sort((a, b) => a - b)[N >> 1]
const out = [`${(job.name ?? `${job.me} / ${job.field}${job.helper ? ` + ${job.helper}` : ''}`).padEnd(44)} me wins ${pc(wins)}  points ${(points / seasons).toFixed(0)}`]
if (job.show?.includes('homes')) out.push(`homes ${homes.map((h) => `${h} ${pc(byHome[h] || 0)}`).join(', ')}  1st-2nd ${(margin / seasons).toFixed(1)}  last/first ${(sharp / seasons).toFixed(2)}`)
if (job.show?.includes('money')) out.push(`left ${(left / N).toFixed(0)} (median ${med}), a night pays ${(nights / N).toFixed(0)}, so ${(left / nights).toFixed(1)} nights unspent, more than three for ${pc(over3, N)} of players; ${Object.entries(books).map(([k, v]) => `${k} ${(v / N).toFixed(0)}`).join(' ')}`)
if (job.show?.includes('stuck')) out.push(`sides ever without land ${pc(landless)}, at the end ${pc(ended)}, without a working creature ${pc(stuck)}, owning nothing at all ${pc(nothing.size / rules.seats)}, rescues a season ${(rescued / seasons).toFixed(2)}`)
if (job.chain) out.push(`after each season, average (richest tenth from): ${chain.map((l) => { l.sort((a, b) => a - b); return `${(l.reduce((n, x) => n + x, 0) / l.length).toFixed(0)} (${l[Math.floor(l.length * 0.9)]})` }).join(', ')}`)
console.log(out.join('\n    '))

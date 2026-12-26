// Does the tower pay? Whole seasons with gathering, brewing and selling (rules.craft), everybody fighting with the same brain so only the home habits differ.
// Usage: node prototypes/turf/craft-lab.mjs '{"n":300,"me":"never gathers","field":"sensible","craft":{...},"rules":{...},"chain":0}'
// "me" sits in every home in turn. Compare a row with the row where me and field are the same, not with 16.7%.
import { readFileSync } from 'node:fs'
import '../war/rules.js'
import './fight.js'
import './engine.js'
import './bot.js'

const { createTurf, TurfBot } = globalThis
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'))
const data = { layout: read('../world/layout.json'), manifest: read('../roster/manifest.json') }
const HOMES = ['neon-grid', 'neon-grid:b', 'geothermal', 'canopy', 'canopy:b', 'solar-dunes'], RANK = { common: 0, rare: 1, epic: 2, crown: 3 }
const job = { n: 300, me: 'sensible', field: 'sensible', chain: 0, craft: {}, rules: {}, ...JSON.parse(process.argv[2] ?? '{}') }
const RULES = { standing: true, staggered: true, redraw: true, tries: 2, tonics: 1, walls: 2, seats: 6, release: true, craft: job.craft, ...job.rules }
const brain = TurfBot.turn, STYLE = { ...TurfBot.STYLES.me, nerve: 2, floor: -9, walls: false, lures: false } // the bolder brain; potions are used below

/** gather: none, spare (whoever didn't march or guard) or first (before marching). trade, use and master: whether it does. */
const HABITS = {
  sensible: { gather: 'spare', trade: true, use: true, master: true },
  'gathers first': { gather: 'first', trade: true, use: true, master: true },
  'never gathers': { gather: 'none', trade: true, use: true, master: true },
  'wants variety': { gather: 'spare', trade: true, use: true, master: true, variety: 6 },
  'only the familiar': { gather: 'none', familiar: true, trade: true, use: true, master: true },
  'no tower at all': { gather: 'none', trade: false, use: false, master: false },
  'never trades': { gather: 'spare', trade: false, use: true, master: true },
  'only sells': { gather: 'spare', trade: true, use: false, master: true },
  'masters nothing': { gather: 'spare', trade: true, use: true, master: false },
  hides: { gather: 'first', trade: true, use: true, master: true, stay: true },
}
for (const m of ['tonic', 'ward', 'lure']) HABITS[`masters ${m}`] = { ...HABITS.sensible, master: m }
const best = (a, b) => RANK[b.tier] - RANK[a.tier] || (a.id < b.id ? -1 : 1)

let g, asks, stats
const potions = () => Object.keys(g.state.rules.craft.recipes), recipe = (p) => g.state.rules.craft.recipes[p], bag = (s) => g.state.sides[s].bag, tokens = (s) => g.state.sides[s].tokens
const usual = (good) => g.state.rules.craft.value[good]
const sick = (s) => g.get.owned(s).filter((c) => ['vault', 'guard'].includes(c.place) && g.get.tired(c.id)).sort(best)
const walls = (s) => g.get.land(s).filter((k) => { const l = g.state.land[k]; return l.guard && !l.wall && !l.walled }).sort((a, b) => g.state.creatures[g.state.land[b].guard].legend - g.state.creatures[g.state.land[a].guard].legend)
const wants = (s, p) => (p === 'tonic' ? sick(s).length > 0 : p === 'ward' ? walls(s).length > 0 : g.get.land(s).some((k) => !g.state.land[k].visitor)) && g.state.day < g.state.days
/** The recipe whose materials its own creatures bring; ties go to the dearer potion. */
function mastered(s, h) {
  if (typeof h.master === 'string') return h.master
  const kinds = g.get.owned(s).map((c) => g.get.kind(c.id)); return potions().map((p) => [p, recipe(p).filter((k) => kinds.includes(k)).length * 100 + usual(p)]).sort((a, b) => b[1] - a[1])[0][0]
}
function buy(s, good, cap) { const o = g.state.offers.filter((x) => x.good === good && x.seller !== s && x.price <= cap && x.price <= tokens(s)).sort((a, b) => a.price - b.price)[0]; return !!o && g.play(s, 'take', o.id).ok }
/** Has the potion, brews it, buys it, or buys the one material it lacks. */
function get(s, h, p) {
  if (bag(s)[p]) return true
  const lack = () => recipe(p).filter((k) => !bag(s)[k])
  if (h.trade && lack().length) { if (buy(s, p, usual(p) * 1.25)) return true; if (lack().length === 1) buy(s, lack()[0], usual(lack()[0]) * 2) }
  return g.play(s, 'brew', p).ok
}
function use(s, h) {
  if (!h.use) return
  for (const c of sick(s).slice(0, 1)) if (g.state.sides[s].tonicked !== g.state.day && get(s, h, 'tonic') && g.play(s, 'tonic', c.id).ok) { stats.tonic++ }
}
function late(s, h) {
  if (!h.use || g.state.day === g.state.days) return
  for (const k of walls(s).slice(0, 1)) if (g.state.creatures[g.state.land[k].guard].legend >= 2 && get(s, h, 'ward')) { if (g.play(s, 'wall', k).ok) stats.ward++ }
  const spot = g.get.land(s).find((k) => g.state.land[k].guard && !g.state.land[k].visitor); if (spot && get(s, h, 'lure') && g.play(s, 'lure', spot).ok) stats.lure++
}
function sell(s, h) {
  if (!h.trade) return
  const ask = (asks[s] ??= {}), b = bag(s), main = g.state.sides[s].master
  for (const o of g.state.offers.filter((x) => x.seller === s && x.day < g.state.day)) { ask[o.good] = Math.max(usual(o.good) * 0.5, o.price * 0.85); g.play(s, 'withdraw', o.id) } // unsold: cheaper tomorrow
  if (main) while (recipe(main).every((k) => b[k])) if (!g.play(s, 'brew', main).ok) break
  for (const good of Object.keys(g.state.rules.craft.value)) {
    const keep = potions().includes(good) ? (h.use && wants(s, good) ? 1 : 0) : main && recipe(main).includes(good) ? 1 : 0
    for (let n = b[good]; n > keep; n--) if (!g.play(s, 'offer', good, Math.round(Math.min(usual(good) * 2, ask[good] ?? usual(good)))).ok) break
  }
}
function gather(s) {
  const kinds = g.get.owned(s).filter((c) => c.place === 'vault' && (g.state.rules.craft.tired || !g.get.tired(c.id)) && !c.marched && !g.get.away(c.id)).sort((a, b) => g.get.tired(b.id) - g.get.tired(a.id) || -best(a, b)) // the tired first, then the least valuable
  for (const c of kinds) if (g.get.trips(s) > 0 && g.play(s, 'gather', c.id).ok) stats.trips++
}
function play(s, h) {
  if (h.master && !g.state.sides[s].master) g.play(s, 'master', mastered(s, h))
  if (g.state.day < g.state.days && (h.familiar ?? h.gather !== 'none')) g.play(s, 'send')
  if (g.state.day < g.state.days && h.gather === 'first') gather(s)
  use(s, h)
  if (h.stay) { /* guards only */ const free = () => g.get.land(s).filter((k) => !g.state.land[k].guard); for (const c of g.get.owned(s).filter((x) => x.place === 'vault' && !g.get.away(x.id))) if (free()[0]) g.play(s, 'post', c.id, free()[0]) } else brain(g, s, { ...STYLE, variety: h.variety })
  if (g.state.sides[s].marches > 0 && !h.stay) { use(s, h); brain(g, s, { ...STYLE, variety: h.variety }) }
  if (g.state.day < g.state.days && h.gather === 'spare') gather(s)
  late(s, h); sell(s, h)
}

let herd = 0, days = 0
const byHome = {}, chain = [], purse = {}, price = {}, sold = {}, masters = {}, incomes = []; let wins = 0, points = 0, left = 0, sets = 0, trades = 0, spread = 0
stats = { tonic: 0, ward: 0, lure: 0, trips: 0 }
TurfBot.turn = (game, side) => { g = game; play(side, HABITS[job.field]) } // the first rivals move while the game is still being made
for (let seed = 1; seed <= job.n; seed++) {
  asks = {}; g = createTurf(data, seed + (job.from ?? 0), HOMES[seed % 6], 'full', RULES)
  const S = Object.keys(g.state.sides), lap = job.chain ? (seed - 1) % job.chain : 0
  // herd: {"me":12,"field":6} starts them with that many creatures, the extra ones copies of what they have (a veteran's collection)
  if (job.herd) for (const s of S) { const own = g.get.owned(s), want = s === 'me' ? job.herd.me : job.herd.field; for (let i = own.length; i < want; i++) { const id = `h${s}${i}`; g.state.creatures[id] = { ...own[i % own.length], stats: own[i % own.length].stats.slice(), id, name: id, place: 'vault', at: null, plan: null, stood: null, marched: false, out: null } } }
  if (lap) for (const s of S) g.state.sides[s].tokens = Math.max(60, purse[s])
  while (!g.state.over) { play('me', HABITS[job.me]); for (const x of S) { herd += g.get.working(x).length; days++ } const r = g.act('endDay'); if (!r.ok) throw new Error(r.error) }
  for (const s of S) { const x = g.state.sides[s], b = g.state.books[s]; left += x.tokens; sets += Math.min(...Object.values(x.work)); purse[s] = x.tokens; if (job.chain) (chain[lap] ??= []).push(x.tokens); if (x.master) masters[x.master] = (masters[x.master] ?? 0) + 1; if (s !== 'me' || job.me === job.field) incomes.push([b.pay, b.goodsSold]) }
  for (const t of g.state.traded) { trades++; sold[t.good] = (sold[t.good] ?? 0) + 1; price[t.good] = (price[t.good] ?? 0) + t.price }
  const p = S.map((s) => g.state.sides[s].points).sort((a, b) => b - a); spread += p[5] / p[0]; points += g.state.sides.me.points
  if (g.state.winner === 'me') wins++; byHome[g.state.sides[g.state.winner].home] = (byHome[g.state.sides[g.state.winner].home] ?? 0) + 1
}
const N = job.n, pc = (k) => { const q = k / N; return `${(100 * q).toFixed(1)}%±${(100 * Math.sqrt((q * (1 - q)) / N)).toFixed(1)}` }, per = (x) => (x / N / 6).toFixed(1)
const out = [`${(job.name ?? `${job.me} v ${job.field}`).padEnd(38)} me wins ${pc(wins)}  points ${(points / N).toFixed(0)}`]
if (job.show) out.push(`homes ${HOMES.map((h) => `${h} ${((100 * (byHome[h] ?? 0)) / N).toFixed(0)}%`).join(', ')}; last/first ${(spread / N).toFixed(2)}; full sets each ${per(sets)}`,
  `each player: ${(herd / days).toFixed(1)} creatures on average; a season: ${per(stats.trips)} trips, ${per(stats.tonic)} Tonics, ${per(stats.ward)} Wards, ${per(stats.lure)} Lures used; ${per(trades)} goods bought; ${per(left)} Tokens left; land paid ${(incomes.reduce((n, x) => n + x[0], 0) / incomes.length).toFixed(0)}, selling ${(incomes.reduce((n, x) => n + x[1], 0) / incomes.length).toFixed(0)}`,
  `sold a season (average price): ${Object.keys(sold).map((k) => `${k} ${(sold[k] / N).toFixed(1)} (${(price[k] / sold[k]).toFixed(0)})`).join(', ')}; towers: ${Object.entries(masters).map(([k, v]) => `${k} ${per(v)}`).join(', ')}`)
if (job.chain) out.push(`Tokens after each season: ${chain.map((l) => (l.reduce((a, b) => a + b, 0) / l.length).toFixed(0)).join(', ')}`)
console.log(out.join('\n    '))

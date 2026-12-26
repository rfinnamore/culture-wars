// Does the tower pay? Whole seasons with gathering, brewing and selling (rules.craft), everybody fighting with the same brain so only the home habits differ.
// Usage: node prototypes/turf/craft-lab.mjs '{"n":300,"me":"never gathers","field":"sensible","craft":{...},"rules":{...},"chain":0}'
// "me" sits in every home in turn. Compare a row with the row where me and field are the same, not with 16.7%.
import { readFileSync } from 'node:fs'
import '../war/rules.js'
import './fight.js'
import './engine.js'
import './bot.js'
import './craft-bot.js'

const { createTurf, TurfBot, CraftBot } = globalThis, stats = CraftBot.stats
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'))
const data = { layout: read('../world/layout.json'), manifest: read('../roster/manifest.json') }
const FOUR = ['neon-grid', 'geothermal', 'canopy', 'solar-dunes'], HOMES = ['neon-grid', 'neon-grid:b', 'geothermal', 'canopy', 'canopy:b', 'solar-dunes']
const job = { n: 300, me: 'sensible', field: 'sensible', chain: 0, craft: {}, rules: {}, ...JSON.parse(process.argv[2] ?? '{}') }
const RULES = { standing: true, staggered: true, redraw: true, tries: 2, tonics: 1, walls: 2, seats: 6, release: true, craft: job.craft, ...job.rules }
const homes = RULES.seats === 6 ? HOMES : FOUR // seats: 4 is the prototype you can play

let herd = 0, days = 0
const byHome = {}, chain = [], purse = {}, price = {}, sold = {}, masters = {}, incomes = []; let wins = 0, points = 0, left = 0, sets = 0, trades = 0, spread = 0, names = 0
TurfBot.turn = (game, side) => CraftBot.turn(game, side, job.field)
let g
for (let seed = 1; seed <= job.n; seed++) {
  g = createTurf(data, seed + (job.from ?? 0), homes[seed % homes.length], 'full', RULES)
  const S = Object.keys(g.state.sides), lap = job.chain ? (seed - 1) % job.chain : 0
  // herd: {"me":12,"field":6} starts them with that many creatures, the extra ones copies of what they have (a veteran's collection)
  if (job.herd) for (const s of S) { const own = g.get.owned(s), want = s === 'me' ? job.herd.me : job.herd.field; for (let i = own.length; i < want; i++) { const id = `h${s}${i}`; g.state.creatures[id] = { ...own[i % own.length], stats: own[i % own.length].stats.slice(), id, name: id, place: 'vault', at: null, plan: null, stood: null, marched: false, out: null } } }
  if (lap) for (const s of S) g.state.sides[s].tokens = Math.max(60, purse[s])
  while (!g.state.over) { CraftBot.turn(g, 'me', job.me); for (const x of S) { herd += g.get.working(x).length; days++ } const r = g.act('endDay'); if (!r.ok) throw new Error(r.error) }
  for (const s of S) { const x = g.state.sides[s], b = g.state.books[s]; left += x.tokens; sets += Math.min(...Object.values(x.work)); purse[s] = x.tokens; if (job.chain) (chain[lap] ??= []).push(x.tokens); if (x.master) masters[x.master] = (masters[x.master] ?? 0) + 1; if (s !== 'me' || job.me === job.field) incomes.push([b.pay, b.goodsSold]) }
  names += Object.keys(g.state.names).length
  for (const t of g.state.traded) { trades++; sold[t.good] = (sold[t.good] ?? 0) + 1; price[t.good] = (price[t.good] ?? 0) + t.price }
  const p = S.map((s) => g.state.sides[s].points).sort((a, b) => b - a); spread += p.at(-1) / p[0]; points += g.state.sides.me.points
  if (g.state.winner === 'me') wins++; byHome[g.state.sides[g.state.winner].home] = (byHome[g.state.sides[g.state.winner].home] ?? 0) + 1
}
const N = job.n, pc = (k) => { const q = k / N; return `${(100 * q).toFixed(1)}%±${(100 * Math.sqrt((q * (1 - q)) / N)).toFixed(1)}` }, per = (x) => (x / N / homes.length).toFixed(1)
const out = [`${(job.name ?? `${job.me} v ${job.field}`).padEnd(38)} me wins ${pc(wins)}  points ${(points / N).toFixed(0)}`]
if (job.show) out.push(`homes ${homes.map((h) => `${h} ${((100 * (byHome[h] ?? 0)) / N).toFixed(0)}%`).join(', ')}; last/first ${(spread / N).toFixed(2)}; full sets each ${per(sets)}`,
  `each player: ${(herd / days).toFixed(1)} creatures on average; a season: ${per(stats.trips)} farm, ${per(stats.forest)} forest and ${per(stats.lake)} lake trips, ${per(stats.helped)} days with a helper, ${per(stats.tried)} mixtures tried, ${per(names)} secrets first found, ${per(stats.sips)} drunk, ${per(stats.tonic)} Tonics, ${per(stats.ward)} Wards, ${per(stats.lure)} Lures used; ${per(trades)} goods bought; ${per(left)} Tokens left; land paid ${(incomes.reduce((n, x) => n + x[0], 0) / incomes.length).toFixed(0)}, selling ${(incomes.reduce((n, x) => n + x[1], 0) / incomes.length).toFixed(0)}`,
  `sold a season (average price): ${Object.keys(sold).map((k) => `${k} ${(sold[k] / N).toFixed(1)} (${(price[k] / sold[k]).toFixed(0)})`).join(', ')}; towers: ${Object.entries(masters).map(([k, v]) => `${k} ${per(v)}`).join(', ')}`)
if (job.chain) out.push(`Tokens after each season: ${chain.map((l) => (l.reduce((a, b) => a + b, 0) / l.length).toFixed(0)).join(', ')}`)
console.log(out.join('\n    '))

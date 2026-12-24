// Can the rules be cheated? Plays simple strategies for "me" against the three rivals. A fair share is 25%.
// Usage: [LEVEL=easy] [RULES='{"standing":true,"staggered":true}'] node prototypes/turf/strategies.mjs [seasons] [only]
import { readFileSync } from 'node:fs'
import '../war/rules.js'
import './fight.js'
import './engine.js'
import './bot.js'

const { War, Fight, createTurf, TurfBot } = globalThis
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'))
const data = { layout: read('../world/layout.json'), manifest: read('../roster/manifest.json') }
const LEVEL = process.env.LEVEL || 'full', RULES = JSON.parse(process.env.RULES || '{}') // the real-time switches in engine.js
if (process.env.EASY) Object.assign(TurfBot.EASY, JSON.parse(process.env.EASY)) // try other numbers without editing bot.js
const SEASONS = Number(process.argv[2] ?? 200), ONLY = process.argv[3], // a third argument runs only strategies containing it; 'none' skips them
  HOMES = ['neon-grid', 'geothermal', 'canopy', 'solar-dunes'], SIDES = ['me', 'vesper', 'marrow', 'halloran']
let s = 1; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647, any = (l) => l[Math.floor(rnd() * l.length)]
const RANK = { common: 0, rare: 1, epic: 2, crown: 3 }, pct = (n, of) => `${String(Math.round((100 * n) / of)).padStart(3)}%`

/** March up to three times. want(target, creature) scores a target, or null to skip it. */
function march(g, want, skill = 1) {
  for (let n = 0; n < 3; n++) {
    const all = g.get.awake('me').flatMap((c) => g.get.targets('me').map((t) => ({ c, t, v: want(t, c) }))).filter((x) => x.v !== null).sort((a, b) => b.v - a.v)[0]
    if (!all || !g.act('march', all.c.id, all.t.key, all.t.what).ok) return
    while (g.state.fight && !g.state.fight.done) { const f = g.state.fight; g.act('move', rnd() < skill ? Fight.advise(f.s, f.tell, g.get.instinct(f.foe))[0].move : any(War.MOVES)) }
    if (g.state.fight) g.act('finish')
  }
}
const guardAll = (g, order) => {
  const land = g.get.land('me'), team = g.get.owned('me').filter((c) => c.place === 'vault').sort(order)
  for (const c of team) { const free = land.filter((k) => !g.state.land[k].guard), k = free.find((x) => g.get.fits(c.id, x)) ?? free[0]; if (k) g.act('post', c.id, k) }
}
/** Fills land so tonight's score is highest: the pair that scores most first. */
const guardPoints = (g) => {
  if (RULES.standing) return guardAll(g, (a, b) => b.legend - a.legend)
  const pts = (c, k) => (g.get.fits(c.id, k) ? c.legend + (g.get.tired(c.id) ? 0 : 0.5) : 1), used = new Set()
  recallAll(g)
  const pairs = g.get.owned('me').filter((c) => c.place === 'vault').flatMap((c) => g.get.land('me').map((k) => ({ c, k, v: pts(c, k) }))).sort((a, b) => b.v - a.v)
  for (const { c, k } of pairs) if (!used.has(c.id) && !used.has(k)) { used.add(c.id); used.add(k); g.act('post', c.id, k) }
}
const recallAll = (g) => { for (const c of g.get.owned('me')) if (c.place === 'guard') g.act('recall', c.id) }
const shop = (g) => { const c = Object.values(g.state.creatures).filter((x) => x.place === 'stock' && x.price <= g.state.sides.me.tokens).sort((a, b) => b.price - a.price)[0]; if (c && g.get.working('me').length < 6) g.act('buy', c.id) }
const odds = (g) => (t, c) => g.get.odds(c.id, t.key, t.what), best = (a, b) => RANK[b.tier] - RANK[a.tier], worst = (a, b) => RANK[a.tier] - RANK[b.tier]
const walls = (g) => { for (const k of g.get.land('me')) if (g.state.land[k].guard) g.act('wall', k) }
// Once a guard has to stand a night to score, pulling it in and out throws the night away, so nobody sensible does.
const rearrange = RULES.standing ? () => {} : recallAll

const PLANS = {
  'random everything': (g) => { shop(g); march(g, () => rnd(), 0); guardAll(g, () => rnd() - 0.5) },
  'plays well (the bots’ own brain)': (g) => TurfBot.turn(g, 'me'),
  '  the same, one move in three random': (g) => TurfBot.turn(g, 'me', { ...TurfBot.STYLES.me, slip: 0.33 }),
  '  the same, every move random': (g) => TurfBot.turn(g, 'me', { ...TurfBot.STYLES.me, slip: 1 }),
  'simple habits: best odds, guard at home': (g) => { shop(g); rearrange(g); march(g, odds(g)); guardAll(g, best) },
  'simple habits, but reads “tonight you score”': (g) => { shop(g); march(g, (t, c) => odds(g)(t, c) + (t.what === 'attack' && g.get.owned('me').some((x) => g.get.fits(x.id, t.key)) ? 0.15 : 0)); guardPoints(g) },
  'hides everything, only marches': (g) => { recallAll(g); shop(g); march(g, odds(g)) },
  'never marches, only guards': (g) => { shop(g); rearrange(g); guardAll(g, best); walls(g) },
  'hides its best, guards with Commons': (g) => { shop(g); rearrange(g); march(g, odds(g)); guardAll(g, worst); for (const c of g.get.owned('me')) if (c.place === 'guard' && c.tier !== 'common') g.act('recall', c.id) },
  'only hunts wild creatures': (g) => { shop(g); rearrange(g); march(g, (t, c) => (t.what === 'hunt' ? odds(g)(t, c) : null)); guardAll(g, best) },
  'only takes wild land': (g) => { shop(g); rearrange(g); march(g, (t, c) => (t.what === 'attack' && !g.state.land[t.key].owner ? odds(g)(t, c) : null)); guardAll(g, best) },
  'only attacks the leader': (g) => { const top = g.get.standings().find((x) => x !== 'me'); shop(g); rearrange(g); march(g, (t, c) => odds(g)(t, c) + (g.state.land[t.key].owner === top ? 1 : 0)); guardAll(g, best) },
  'plays well, away days 3 and 4': (g) => { if (g.state.day !== 3 && g.state.day !== 4) TurfBot.turn(g, 'me') },
  'plays well, looks every other day': (g) => { if (g.state.day % 2) TurfBot.turn(g, 'me') },
  'posts guards at the last minute': { day: (g) => { recallAll(g); shop(g); march(g, odds(g)) }, before: (g) => guardAll(g, best), after: recallAll },
  'hoards until day 5, then raids': (g) => { shop(g); if (g.state.day < 5) { rearrange(g); guardAll(g, best) } else { rearrange(g); march(g, (t, c) => odds(g)(t, c) + (g.state.land[t.key].owner ? 1 : 0)); guardAll(g, best) } }
}

console.log(`${SEASONS} seasons each. Points are averages.\n${'strategy'.padEnd(42)} wins   mine  best rival  land  fights won`)
for (const [name, day] of Object.entries(PLANS)) {
  if (ONLY && !name.includes(ONLY)) continue
  let wins = 0, mine = 0, rival = 0, land = 0, won = 0, fights = 0
  for (let seed = 1; seed <= SEASONS; seed++) {
    const g = createTurf(data, seed, HOMES[seed % 4], LEVEL, RULES), turn = day.day ?? day
    while (!g.state.over) { turn(g); g.act('endDay', day.before, day.after) }
    if (g.state.winner === 'me') wins++
    mine += g.state.sides.me.points; rival += Math.max(...SIDES.slice(1).map((x) => g.state.sides[x].points)); land += g.get.land('me').length; won += g.state.tally.won; fights += g.state.tally.won + g.state.tally.lost
  }
  console.log(`${name.padEnd(42)} ${pct(wins, SEASONS)}  ${(mine / SEASONS).toFixed(0).padStart(5)}  ${(rival / SEASONS).toFixed(0).padStart(10)}  ${(land / SEASONS).toFixed(1).padStart(4)}  ${pct(won, fights || 1)}`)
}

if (LEVEL !== 'full') process.exit(0) // the rest measures the full game

// Four bots with the same brain: is any home better, does an early lead decide it, and is the map ever quiet?
const byHome = {}, byStyle = {}, bySide = {}, lead = [0, 0, 0, 0, 0, 0, 0], n = SEASONS * 2
let taken = 0, guards = 0, bestGuard = 0, bestAll = 0, wild = 0, margin = 0, kept = 0
for (let seed = 1; seed <= n; seed++) {
  const even = seed % 2 === 0, styles = { ...TurfBot.STYLES } // every home gets both kinds of season
  if (even) for (const x of SIDES) TurfBot.STYLES[x] = styles.me
  const g = createTurf(data, seed + 5000, HOMES[(seed >> 1) % 4], 'full', RULES)
  while (!g.state.over) {
    TurfBot.turn(g, 'me')
    for (const c of g.get.owned('me')) if (c.tier !== 'common') { bestAll++; if (c.place === 'guard') bestGuard++ }
    g.act('endDay'); taken += g.state.report.filter((r) => r.kind === 'take' && r.from && r.from !== 'wild').length; guards += g.state.report.filter((r) => r.rounds).length
  }
  Object.assign(TurfBot.STYLES, styles)
  if (even) { const home = g.state.sides[g.state.winner].home; byHome[home] = (byHome[home] || 0) + 1; bySide[g.state.winner] = (bySide[g.state.winner] || 0) + 1 } else byStyle[g.state.winner] = (byStyle[g.state.winner] || 0) + 1
  g.state.history.forEach((h, i) => { const top = SIDES.slice().sort((a, b) => h.points[b] - h.points[a])[0]; if (top === g.state.winner) lead[i]++ })
  const p = SIDES.map((x) => g.state.sides[x].points).sort((a, b) => b - a); margin += p[0] - p[1]; wild += Object.values(g.state.land).filter((l) => !l.owner).length
}
console.log(`\nSame brain everywhere, wins by home: ${HOMES.map((h) => `${h} ${pct(byHome[h] || 0, n / 2)}`).join(', ')}`)
console.log(`Same brain everywhere, wins by side: ${SIDES.map((x) => `${x} ${pct(bySide[x] || 0, n / 2)}`).join(', ')}`)
console.log(`Own styles, wins by side: ${SIDES.map((x) => `${x} ${pct(byStyle[x] || 0, n / 2)}`).join(', ')}`)
console.log(`The leader after each night goes on to win: ${lead.map((x) => pct(x, n)).join(' ')}`)
console.log(`A season: ${(guards / n).toFixed(0)} rival fights, ${(taken / n).toFixed(1)} lands taken from a rival by rivals, ${(wild / n).toFixed(1)} still wild at the end, first beats second by ${(margin / n).toFixed(0)}`)
console.log(`Rare or better creatures are on guard ${pct(bestGuard, bestAll)} of the time`)

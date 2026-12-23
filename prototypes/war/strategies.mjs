// Does skill matter, and is any shortcut too strong? Plays simple strategies against RED. Every one shops for new creatures, as a person would. Usage: node prototypes/war/strategies.mjs
import { readFileSync } from 'node:fs'
import './rules.js'
import './engine.js'

const { War, createWar, WarBot } = globalThis
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'))
const founders = read('../roster/founders.json').founders, manifest = read('../roster/manifest.json')
const SEASONS = Number(process.argv[2] ?? 200)
let s = 1; const rnd = () => (s = (s * 48271) % 2147483647) / 2147483647, any = (l) => l[Math.floor(rnd() * l.length)]

/** Reads the guard: best average result over the moves it can still make. */
const read_ = (w) => {
  const f = w.state.fight, i = f.s.rounds.length, left = w.get.candidates(f.guard).filter((p) => f.s.rounds.every((r, k) => p[k] === r.moves[1]))
  return War.MOVES.map((m) => [m, left.reduce((sum, p) => { const n = War.step(f.s, m, p[i]).score; return sum + n[0] - n[1] }, 0)]).sort((a, b) => b[1] - a[1])[0][0]
}
function day(w, o) {
  const g = w.get, st = w.state
  const claim = () => Object.values(st.hubs).forEach((h) => { if (h.open === 'me') w.act('claim', h.slug) })
  claim()
  if (o.buyGuards) for (const slug of g.reach('me')) { const id = st.hubs[slug].guard; if (id && st.creatures[id].owner === 'red' && st.tokens.me >= st.creatures[id].price) w.act('buy', id) }
  if (!o.buyGuards || rnd() < 0.5) { const c = Object.values(st.creatures).filter((x) => x.owner === null && st.tokens.me - x.price >= 60).sort((x, y) => (o.match ? y.price - x.price : rnd() - 0.5))[0]; if (c) w.act('buy', c.id) }
  if (o.scout) { const c = g.ready('me'), t = g.reach('me').filter((x) => st.hubs[x].guard && !st.hubs[x].open); if (c.length > 1 && t.length) w.act('scout', c.at(-1).id, any(t)) }
  for (let n = 0; n < 8; n++) {
    const options = g.ready('me').flatMap((c) => g.reach('me').filter((x) => !st.hubs[x].open && !g.safe(x)).map((x) => [c.id, x, o.match ? WarBot.chance(w, c.id, x) : rnd()]))
    const best = options.sort((a, b) => b[2] - a[2])[0]
    if (!best || (o.match && best[2] < 0.4) || !w.act('attack', best[0], best[1]).ok) break
    if (st.fight) { while (!st.fight.done) w.act('move', o.read ? read_(w) : any(War.MOVES)); w.act('finish') }
    claim()
  }
  // Whoever is still awake stands guard for the night, the front first.
  if (o.guard) for (const h of Object.values(st.hubs).filter((x) => x.owner === 'me' && !x.guard && !x.open).sort((x, y) => g.reach('red').includes(y.slug) - g.reach('red').includes(x.slug))) { const c = g.postable('me').filter((x) => !x.post).sort((x, y) => y.stats[1] + y.stats[3] - x.stats[1] - x.stats[3])[0]; if (c) w.act('post', c.id, h.slug, any(War.PLANS)) }
}
const PLANS = {
  'button masher (random everything)': {},
  'picks matchups, random moves': { match: true, guard: true },
  'picks matchups, reads the guard': { match: true, read: true, guard: true },
  '  same, plus one scout a day': { match: true, read: true, guard: true, scout: true },
  '  same, never guards home': { match: true, read: true },
  'buys every guard it can, random moves': { buyGuards: true },
  'buys guards, picks matchups and reads': { buyGuards: true, match: true, read: true, guard: true }
}
for (const [name, o] of Object.entries(PLANS)) {
  let wins = 0, fights = 0, won = 0, pts = 0
  for (let seed = 1; seed <= SEASONS; seed++) {
    const w = createWar(founders, manifest, seed)
    for (let d = 0; d < 7; d++) { day(w, o); w.act('endDay') }
    if (w.state.winner === 'me') wins++
    fights += w.state.tally.attacks; won += w.state.tally.attacksWon; pts += w.state.points.me - w.state.points.red
  }
  console.log(`${name.padEnd(42)} wins ${String(Math.round((100 * wins) / SEASONS)).padStart(3)}%  average margin ${(pts / SEASONS).toFixed(0).padStart(4)}`)
}

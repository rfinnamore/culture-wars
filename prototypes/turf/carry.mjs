// Ryan's rule: Tokens and creatures carry into the next season. What does a veteran do to a season of newcomers?
// "me" brings a bank and maybe last season's creatures, and spends freely. A fair share of wins is 25%.
// Usage: [RULES='{...}'] node prototypes/turf/carry.mjs [seasons]
import { readFileSync } from 'node:fs'
import '../war/rules.js'
import './fight.js'
import './engine.js'
import './bot.js'

const { Fight, createTurf, TurfBot } = globalThis
const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8'))
const data = { layout: read('../world/layout.json'), manifest: read('../roster/manifest.json') }
const SEASONS = Number(process.argv[2] ?? 200), BASE = JSON.parse(process.env.RULES || '{"standing":true,"staggered":true,"redraw":true,"tries":2}')
const HOMES = ['neon-grid', 'geothermal', 'canopy', 'solar-dunes'], RANK = { common: 0, rare: 1, epic: 2, crown: 3 }
const best = (a, b) => RANK[b.tier] - RANK[a.tier]

/** A veteran's roster: the three Commons become two Crowns and an Epic. */
function veteran(g) {
  g.get.owned('me').filter((c) => c.tier === 'common').forEach((c, i) => {
    c.tier = i < 2 ? 'crown' : 'epic'; c.stats = Fight.strong(c.stats, c.tier); c.legend = Fight.TIERS[c.tier].legend
  })
}
/** A veteran with all six working places full: the roster above and two more Epics or better. */
function fullTeam(g) {
  veteran(g)
  Object.values(g.state.creatures).filter((c) => c.place === 'stock').slice(0, 2).forEach((c) => {
    if (RANK[c.tier] < 2) { c.tier = 'epic'; c.stats = Fight.strong(c.stats, c.tier); c.legend = Fight.TIERS[c.tier].legend }
    c.owner = 'me'; c.place = 'vault'; c.price = null
  })
}
const ROSTERS = [['four starters', () => {}], ['two Crowns, an Epic', veteran], ['six, all strong', fullTeam]]
const stock = (g) => Object.values(g.state.creatures).filter((c) => c.place === 'stock').sort(best)
/** Buys every Epic or Crown it can house, wakes everybody and walls everything. */
function spend(g) {
  for (const c of stock(g)) {
    if (RANK[c.tier] < 2 || c.price > g.state.sides.me.tokens) continue
    if (g.get.working('me').length >= 6) {
      const worst = g.get.owned('me').filter((x) => x.place === 'vault').sort(best).pop()
      if (!worst || RANK[worst.tier] >= RANK[c.tier] || !g.act('show', worst.id).ok) continue
    }
    g.act('buy', c.id)
  }
  wake(g)
  for (const k of g.get.land('me')) if (g.state.land[k].guard) g.act('wall', k)
}
function wake(g) {
  for (const c of g.get.owned('me').filter((x) => (x.place === 'vault' || x.place === 'guard') && g.get.tired(x.id)).sort(best)) g.act('tonic', c.id)
}
function season(seed, bank, roster, rules) {
  const g = createTurf(data, seed, HOMES[seed % 4], 'full', rules)
  g.state.sides.me.tokens += bank
  roster(g)
  let spent = 0
  while (!g.state.over) {
    const before = g.state.sides.me.tokens
    spend(g) // with or without a bank, so only the money differs
    TurfBot.turn(g, 'me')
    if (g.state.sides.me.marches > 0) { wake(g); TurfBot.turn(g, 'me') } // a Tonic buys a second march
    spent += before - g.state.sides.me.tokens
    g.act('endDay')
  }
  return { win: g.state.winner === 'me', spent, left: g.state.sides.me.tokens }
}

const RULESETS = { 'no limit on items': BASE, 'one Tonic a day and two walls a season': { ...BASE, tonics: 1, walls: 2 } }
console.log(`${SEASONS} seasons each, against three newcomers with 60 Tokens. Share of seasons won (Tokens spent / left).`)
for (const [label, rules] of Object.entries(RULESETS)) {
  console.log(`\n${label}\n${'brings from last season'.padEnd(26)}${ROSTERS.map(([name]) => name.padStart(24)).join('')}`)
  for (const bank of [0, 200, 500, 1000]) {
    const cells = ROSTERS.map(([, roster]) => {
      let wins = 0, spent = 0, left = 0
      for (let seed = 1; seed <= SEASONS; seed++) { const r = season(seed, bank, roster, rules); wins += r.win; spent += r.spent; left += r.left }
      return `${Math.round((100 * wins) / SEASONS)}% (${Math.round(spent / SEASONS)} / ${Math.round(left / SEASONS)})`
    })
    console.log(`${`${bank} Tokens`.padEnd(26)}${cells.map((c) => c.padStart(24)).join('')}`)
  }
}

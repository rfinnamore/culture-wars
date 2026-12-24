// Exact odds with best play, by an attacker who knows the guard's habit: how much ground, tiredness and rarity are worth. Usage: node prototypes/turf/balance.mjs
import { readFileSync } from 'node:fs'
import '../war/rules.js'
import './fight.js'

const { Fight } = globalThis
const manifest = JSON.parse(readFileSync(new URL('../roster/manifest.json', import.meta.url), 'utf8'))
const all = Object.entries(manifest.species).map(([species, s]) => ({ species, stats: s.stats }))
const at = (c, tier) => ({ species: c.species, stats: Fight.strong(c.stats, tier) }), mean = (l) => l.reduce((n, x) => n + x, 0) / l.length, pct = (x) => `${Math.round(100 * x)}%`
const natures = manifest.natures, odds = (a, g, e) => mean(natures.map((n) => Fight.odds(a, g, e, n.instinct)))
const cross = (fn) => all.flatMap((a) => all.map((g) => fn(a, g)))

console.log('Attacker wins, by how far ahead the guard starts:')
for (const edge of [0, 2, 4, 6, 8, 9, 10, 12, 14, 16, 18, 20]) { const l = cross((a, g) => odds(a, g, edge)); console.log(`  ${String(edge).padStart(2)}  ${pct(mean(l))}  worst ${pct(Math.min(...l))}  best ${pct(Math.max(...l))}`) }
console.log('Ground now:', Object.entries(Fight.EDGE).map(([k, e]) => `${k} ${pct(mean(cross((a, g) => odds(a, g, e))))}`).join(', '))
console.log('Same species, rarer against common. Wins on attack and in defence, averaged:')
for (const tier of ['rare', 'epic', 'crown']) {
  const e = Fight.EDGE.home, even = mean(all.map((c) => odds(c, c, e)))
  const hit = mean(all.map((c) => odds(at(c, tier), c, e))), hold = 1 - mean(all.map((c) => odds(c, at(c, tier), e)))
  console.log(`  ${tier.padEnd(5)} attack ${pct(hit)} (common ${pct(even)}), hold ${pct(hold)} (common ${pct(1 - even)}), overall ${pct((hit + hold) / 2)}`)
}
console.log('Species, average on attack / in defence at home:')
for (const c of all) console.log(`  ${c.species.padEnd(9)} ${pct(mean(all.map((g) => odds(c, g, Fight.EDGE.home))))} / ${pct(1 - mean(all.map((a) => odds(a, c, Fight.EDGE.home))))}`)

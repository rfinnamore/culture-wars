// Balance check for the proposed stats system (docs/state/STATS.md). No Tokens, no database.
// Usage: node scripts/simulate-stats.mjs [manifest.json]
//
// Showdown: both sides lock three moves. Strike beats Trick, Trick beats Block, Block beats Strike.
// A won exchange scores double the winner's stat. Same move: the higher stat scores the difference, doubled.
// Nerve is the head start. Highest score wins; a draw is a draw.
import { readFileSync } from 'node:fs'

const file = process.argv[2] ?? new URL('../prototypes/roster/manifest.json', import.meta.url).pathname
const { species, natures } = JSON.parse(readFileSync(file, 'utf8'))
const BEATS = [2, 0, 1] // strike > trick, block > strike, trick > block (0 strike, 1 block, 2 trick)
const PLANS = Array.from({ length: 27 }, (_, i) => [Math.floor(i / 9), Math.floor(i / 3) % 3, i % 3])

const score = (a, b, pa, pb) => {
  let s = a[3] - b[3]
  for (let i = 0; i < 3; i++) {
    const x = pa[i], y = pb[i]
    if (x === y) s += 2 * (a[x] - b[y])
    else s += BEATS[x] === y ? 2 * a[x] : -2 * b[y]
  }
  return s
}
const result = (a, b, pa, pb) => Math.sign(score(a, b, pa, pb))

/** Value of the locked-plan game for a, as a win share 0..1, by multiplicative weights. */
function duel(a, b, rounds = 1500) {
  const m = PLANS.map((p) => PLANS.map((q) => result(a, b, p, q)))
  let wa = new Array(27).fill(1), wb = new Array(27).fill(1), total = 0
  const eta = 0.06
  for (let r = 0; r < rounds; r++) {
    const sa = wa.reduce((x, y) => x + y), sb = wb.reduce((x, y) => x + y)
    const pa = wa.map((w) => w / sa), pb = wb.map((w) => w / sb)
    const ga = m.map((row) => row.reduce((s, v, j) => s + v * pb[j], 0))
    const gb = PLANS.map((_, j) => -m.reduce((s, row, i) => s + row[j] * pa[i], 0))
    total += ga.reduce((s, v, i) => s + v * pa[i], 0)
    wa = pa.map((w, i) => w * Math.exp(eta * ga[i])); wb = pb.map((w, j) => w * Math.exp(eta * gb[j]))
  }
  return (total / rounds + 1) / 2
}
const pct = (v) => `${(v * 100).toFixed(1)}%`

const keys = Object.keys(species), base = keys.map((k) => species[k].stats)
for (const k of keys) {
  const sum = species[k].stats.reduce((a, b) => a + b)
  if (sum !== 24 || species[k].stats.some((v) => v < 3 || v > 9)) throw Error(`${k}: stats must total 24, each 3 to 9`)
}
if (new Set(base.map(String)).size !== keys.length) throw Error('two species share a stat line')
const table = base.map((a, i) => base.map((b, j) => (i === j ? 0.5 : duel(a, b))))
const avg = table.map((row) => row.reduce((a, b) => a + b) / row.length)
console.log('Species, average result against the field with best play on both sides:')
keys.map((k, i) => [k, avg[i], Math.min(...table[i]), Math.max(...table[i])]).sort((a, b) => b[1] - a[1])
  .forEach(([k, v, lo, hi]) => console.log(`  ${k.padEnd(9)} ${species[k].stats.join('/')}  avg ${pct(v)}  worst ${pct(lo)}  best ${pct(hi)}`))

const swing = natures.map((n) => {
  const d = base.map((a) => { const t = [...a]; t[n.up]++; t[n.down]--; return base.reduce((s, b) => s + duel(t, b, 500), 0) / base.length - base.reduce((s, b) => s + duel(a, b, 500), 0) / base.length })
  return [n.key, d.reduce((a, b) => a + b) / d.length]
})
console.log('Nature, average change in result:')
swing.sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(`  ${k.padEnd(10)} ${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)} points`))

// Siege clocks with the most lopsided guards and champions.
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const all = base.flatMap((a) => natures.map((n) => { const t = [...a]; t[n.up]++; t[n.down]--; return t }))
const AVG = [6, 6, 6, 6]
let fast = Infinity, slow = 0, tight = Infinity
for (const g of [...all, AVG]) for (const c of [...all, AVG]) for (const native of [0, 1]) {
  const gap = clamp(15 + g[1] + native - c[0], 10, 20), first = clamp(15 + g[2] - c[2], 10, 20), length = clamp(240 + 10 * (c[3] - g[3]), 200, 280)
  const five = first + 4 * gap
  fast = Math.min(fast, five); slow = Math.max(slow, five); tight = Math.min(tight, length - five)
}
console.log(`Siege: five layers fall in ${fast} to ${slow} minutes (75 today); least time left over ${tight} minutes.`)
const ok = Math.max(...avg) <= 0.55 && Math.min(...avg) >= 0.45 && Math.max(...swing.map(([, v]) => Math.abs(v))) <= 0.05 && tight > 0
console.log(ok ? 'PASS' : 'FAIL')
process.exitCode = ok ? 0 : 1

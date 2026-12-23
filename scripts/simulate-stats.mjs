// Balance check for the proposed stats system (docs/state/STATS.md). No Tokens, no database.
// Usage: node scripts/simulate-stats.mjs [manifest.json]
//
// Showdown: both sides lock three moves. Strike beats Trick, Trick beats Block, Block beats Strike.
// A won exchange scores double the winner's stat. Same move: the higher stat scores the difference, doubled.
// Nerve is the head start. Highest score wins; a draw is a draw.
import { readFileSync } from 'node:fs'

const file = process.argv[2] ?? new URL('../prototypes/roster/manifest.json', import.meta.url)
const { species, natures } = JSON.parse(readFileSync(file, 'utf8'))
const BEATS = [2, 0, 1] // strike > trick, block > strike, trick > block (0 strike, 1 block, 2 trick)
const PLANS = Array.from({ length: 27 }, (_, i) => [Math.floor(i / 9), Math.floor(i / 3) % 3, i % 3])
const NPLAN = PLANS.length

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

/** Value and best-response gap of the locked-plan game for a, by multiplicative weights. */
function duel(a, b, rounds = 3000) {
  const m = new Int8Array(NPLAN * NPLAN)
  for (let i = 0; i < NPLAN; i++) {
    const p = PLANS[i]
    for (let j = 0; j < NPLAN; j++) m[i * NPLAN + j] = result(a, b, p, PLANS[j])
  }
  const wa = new Float64Array(NPLAN).fill(1)
  const wb = new Float64Array(NPLAN).fill(1)
  const suma = new Float64Array(NPLAN)
  const sumb = new Float64Array(NPLAN)
  const pa = new Float64Array(NPLAN)
  const pb = new Float64Array(NPLAN)
  const ga = new Float64Array(NPLAN)
  const gb = new Float64Array(NPLAN)
  const eta = 0.06
  for (let r = 0; r < rounds; r++) {
    let sa = 0, sb = 0
    for (let i = 0; i < NPLAN; i++) { sa += wa[i]; sb += wb[i] }
    for (let i = 0; i < NPLAN; i++) {
      pa[i] = wa[i] / sa
      pb[i] = wb[i] / sb
      suma[i] += pa[i]
      sumb[i] += pb[i]
    }
    ga.fill(0)
    gb.fill(0)
    for (let i = 0; i < NPLAN; i++) {
      const row = i * NPLAN
      const pai = pa[i]
      let s = 0
      for (let j = 0; j < NPLAN; j++) {
        const v = m[row + j]
        if (v !== 0) {
          s += v * pb[j]
          gb[j] -= v * pai
        }
      }
      ga[i] = s
    }
    for (let i = 0; i < NPLAN; i++) {
      wa[i] = pa[i] * Math.exp(eta * ga[i])
      wb[i] = pb[i] * Math.exp(eta * gb[i])
    }
  }
  for (let i = 0; i < NPLAN; i++) {
    suma[i] /= rounds
    sumb[i] /= rounds
  }
  const mpb = new Float64Array(NPLAN)
  const mtpa = new Float64Array(NPLAN)
  for (let i = 0; i < NPLAN; i++) {
    const row = i * NPLAN
    let s = 0
    for (let j = 0; j < NPLAN; j++) {
      const v = m[row + j]
      if (v !== 0) {
        s += v * sumb[j]
        mtpa[j] += v * suma[i]
      }
    }
    mpb[i] = s
  }
  let upper = -Infinity, lower = Infinity, value = 0
  for (let i = 0; i < NPLAN; i++) {
    if (mpb[i] > upper) upper = mpb[i]
    if (mtpa[i] < lower) lower = mtpa[i]
    value += suma[i] * mpb[i]
  }
  const win = (value + 1) / 2
  const gap = Math.max(upper - value, value - lower) / 2
  return { win, gap }
}

const MAX_GAP = 0.03
function solve(a, b, minRounds = 2000) {
  let rounds = minRounds
  let out = duel(a, b, rounds)
  while (out.gap > MAX_GAP && rounds < 12000) {
    rounds *= 2
    out = duel(a, b, rounds)
  }
  return out
}

const pct = (v) => `${(v * 100).toFixed(1)}%`

const keys = Object.keys(species), base = keys.map((k) => species[k].stats)
for (const k of keys) {
  const stats = species[k].stats
  if (!Array.isArray(stats) || stats.length !== 4 || !stats.every(Number.isInteger)) {
    throw Error(`${k}: need exactly four integer stats`)
  }
  const sum = stats.reduce((a, b) => a + b)
  if (sum !== 24 || stats.some((v) => v < 3 || v > 9)) throw Error(`${k}: stats must total 24, each 3 to 9`)
}
if (new Set(base.map(String)).size !== keys.length) throw Error('two species share a stat line')

if (!Array.isArray(natures) || natures.length !== 12) throw Error(`natures: expected 12, got ${natures?.length ?? 0}`)
const natureKeys = new Set()
const naturePairs = new Set()
for (const n of natures) {
  if (typeof n.key !== 'string' || n.key.length === 0) throw Error('nature: missing key')
  if (natureKeys.has(n.key)) throw Error(`duplicate nature key ${n.key}`)
  natureKeys.add(n.key)
  if (
    !Number.isInteger(n.up) || !Number.isInteger(n.down) ||
    n.up < 0 || n.up > 3 || n.down < 0 || n.down > 3 || n.up === n.down
  ) {
    throw Error(`nature ${n.key}: invalid raise/lower pair ${n.up}/${n.down}`)
  }
  const pair = `${n.up},${n.down}`
  if (naturePairs.has(pair)) throw Error(`nature ${n.key}: duplicate raise/lower pair ${pair}`)
  naturePairs.add(pair)
}
for (let up = 0; up < 4; up++) {
  for (let down = 0; down < 4; down++) {
    if (up !== down && !naturePairs.has(`${up},${down}`)) {
      throw Error(`natures: missing raise/lower pair ${up}/${down}`)
    }
  }
}

let largestGap = 0
let largestPair = ''
const track = (label, out) => {
  if (out.gap > largestGap) {
    largestGap = out.gap
    largestPair = label
  }
}

const table = Array.from({ length: keys.length }, () => new Array(keys.length).fill(0.5))
for (let i = 0; i < keys.length; i++) {
  for (let j = 0; j < keys.length; j++) {
    if (i === j) continue
    const out = solve(base[i], base[j], 3000)
    table[i][j] = out.win
    track(`${keys[i]} vs ${keys[j]}`, out)
  }
}
const avg = table.map((row) => row.reduce((a, b) => a + b) / row.length)
console.log('Species, estimated average result against the field with best play on both sides:')
keys.map((k, i) => [k, avg[i], Math.min(...table[i]), Math.max(...table[i])]).sort((a, b) => b[1] - a[1])
  .forEach(([k, v, lo, hi]) => console.log(`  ${k.padEnd(9)} ${species[k].stats.join('/')}  avg ${pct(v)}  worst ${pct(lo)}  best ${pct(hi)}`))

const swing = natures.map((n) => {
  const d = base.map((a, i) => {
    const t = [...a]; t[n.up]++; t[n.down]--
    let sum = 0
    for (let j = 0; j < base.length; j++) {
      const out = solve(t, base[j], 2000)
      track(`${n.key} ${keys[i]} vs ${keys[j]}`, out)
      sum += out.win - table[i][j]
    }
    return sum / base.length
  })
  return [n.key, d.reduce((a, b) => a + b) / d.length]
})
console.log('Nature, estimated average change in result:')
swing.sort((a, b) => b[1] - a[1]).forEach(([k, v]) => console.log(`  ${k.padEnd(10)} ${v >= 0 ? '+' : ''}${(v * 100).toFixed(1)} points`))
console.log(`Largest best-response gap: ${(largestGap * 100).toFixed(2)}% (${largestGap.toFixed(4)}; limit ${(MAX_GAP * 100).toFixed(0)}%, ${largestPair})`)

// Siege clocks with the most lopsided guards and champions.
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const all = base.flatMap((a) => natures.map((n) => { const t = [...a]; t[n.up]++; t[n.down]--; return t }))
const AVG = [6, 6, 6, 6]
const rows = all.map((stats) => ({ stats, garrison: true })).concat([{ stats: AVG, garrison: false }])
let fast = Infinity, slow = 0, tight = Infinity
for (const g of rows) for (const c of rows) for (const native of (g.garrison ? [0, 1] : [0])) {
  const gap = clamp(15 + g.stats[1] + native - c.stats[0], 10, 20), first = clamp(15 + g.stats[2] - c.stats[2], 10, 20), length = clamp(240 + 10 * (c.stats[3] - g.stats[3]), 200, 280)
  const five = first + 4 * gap
  fast = Math.min(fast, five); slow = Math.max(slow, five); tight = Math.min(tight, length - five)
}
console.log(`Siege (estimated): five layers fall in ${fast} to ${slow} minutes (75 today); least time left over ${tight} minutes.`)

let multiMin = Infinity, multiMax = 0, weakerChecks = 0
for (const g of rows) for (const c1 of rows) for (const c2 of rows) for (const native of (g.garrison ? [0, 1] : [0])) {
  const gapFor = (might) => clamp(15 + g.stats[1] + native - might, 10, 20)
  const one = gapFor(c1.stats[0])
  const both = gapFor(Math.max(c1.stats[0], c2.stats[0]))
  if (both > one) throw Error(`multi-attacker gap lengthened for ${c1.stats[0]} then ${c2.stats[0]}`)
  if (c2.stats[0] <= c1.stats[0]) {
    if (both !== one) throw Error(`adding weaker champion ${c2.stats[0]} changed gap from ${one} to ${both}`)
    weakerChecks += 1
  }
  multiMin = Math.min(multiMin, both)
  multiMax = Math.max(multiMax, both)
}
console.log(`Multi-attacker (estimated): gap uses the highest Might among besiegers (${multiMin}-${multiMax} minutes); adding a weaker champion never lengthens it.`)

const ok = Math.max(...avg) <= 0.55 && Math.min(...avg) >= 0.45 && Math.max(...swing.map(([, v]) => Math.abs(v))) <= 0.05 && tight > 0 && largestGap <= MAX_GAP
console.log(ok ? 'PASS' : 'FAIL')
process.exitCode = ok ? 0 : 1

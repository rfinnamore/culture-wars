// Solves all 256 matchups. The guard hides a fixed plan; the attacker picks each move after seeing the last round.
// Usage: node prototypes/war/balance.mjs [--grid]
import { readFileSync } from 'node:fs'
import './rules.js'

const { War } = globalThis
const manifest = JSON.parse(readFileSync(new URL('../roster/manifest.json', import.meta.url), 'utf8'))
const keys = Object.keys(manifest.species), side = (k) => ({ species: k, stats: manifest.species[k].stats })
const M = War.MOVES, ROUNDS = 1500

/** Chance the attacker wins when both play well, by fictitious play over guard plans and adaptive attacks. */
export function solve(a, g, { scouted = false } = {}) {
  const first = War.begin(side(a), side(g))
  // win[plan][a1][a2][a3]
  const win = War.PLANS.map((p) => M.map((x) => { const s1 = War.step(first, x, p[0]); return M.map((y) => { const s2 = War.step(s1, y, p[1]); return M.map((z) => (War.result(War.step(s2, z, p[2])).winner === 0 ? 1 : 0)) }) }))
  const plans = War.PLANS.map((p) => p.map((m) => M.indexOf(m))), n = plans.length
  const weight = new Float64Array(n).fill(1), lossFor = new Float64Array(n)
  const sees = scouted
  let lower = 0
  const opens = [0, 0, 0]
  for (let t = 0; t < ROUNDS; t++) {
    // Best adaptive attack against the guard's plan mix so far.
    const reply = (g1, list) => { // value and choices for each opening move, knowing which plans are possible
      let best = [-1]
      for (let x = 0; x < 3; x++) {
        let value = 0; const chosen = []
        for (let o = 0; o < 3; o++) {
          const l1 = list.filter((i) => plans[i][0] === o); if (!l1.length) continue
          let by = [-1]
          for (let y = 0; y < 3; y++) {
            let v2 = 0; const c2 = []
            for (let q = 0; q < 3; q++) {
              const l2 = l1.filter((i) => plans[i][1] === q); if (!l2.length) continue
              let bz = [-1]
              for (let z = 0; z < 3; z++) { let v = 0; for (const i of l2) v += weight[i] * win[i][x][y][z]; if (v > bz[0]) bz = [v, z] }
              v2 += bz[0]; for (const i of l2) c2.push([i, y, bz[1]])
            }
            if (v2 > by[0]) by = [v2, c2]
          }
          value += by[0]; chosen.push(...by[1])
        }
        if (value > best[0]) best = [value, x, chosen]
      }
      return best
    }
    const all = [...plans.keys()], groups = sees ? [0, 1, 2].map((o) => all.filter((i) => plans[i][0] === o)) : [all]
    let total = 0; for (const w of weight) total += w
    let v = 0
    for (const list of groups) { const [value, x, chosen] = reply(0, list); v += value; opens[x] += 1 / groups.length; for (const [i, y, z] of chosen) lossFor[i] += win[i][x][y][z] }
    lower = v / total
    let k = 0; for (let i = 1; i < n; i++) if (lossFor[i] < lossFor[k]) k = i
    weight[k] += 1
  }
  const floor = Math.min(...lossFor) / ROUNDS
  return { value: (floor + lower) / 2, gap: lower - floor, opens: opens.map((o) => o / ROUNDS), plans: [...weight].map((w) => w / (ROUNDS + n)) }
}

if (process.argv[1]?.endsWith('balance.mjs')) {
  const grid = Object.fromEntries(keys.map((a) => [a, Object.fromEntries(keys.map((g) => [g, solve(a, g)]))]))
  const pct = (v) => `${Math.round(v * 100)}`.padStart(3), mean = (l) => l.reduce((x, y) => x + y, 0) / l.length
  let worst = 0; for (const a of keys) for (const g of keys) worst = Math.max(worst, grid[a][g].gap)
  console.log('Estimated with near-perfect play on both sides.\nspecies     attack  guard-holds  overall')
  const rows = keys.map((k) => { const others = keys.filter((o) => o !== k); const at = mean(others.map((o) => grid[k][o].value)), hold = 1 - mean(others.map((o) => grid[o][k].value)); return [k, at, hold, (at + hold) / 2] })
  for (const [k, at, hold, all] of rows.sort((x, y) => y[3] - x[3])) console.log(k.padEnd(12), pct(at), '      ', pct(hold), '      ', pct(all))
  const flat = keys.flatMap((a) => keys.filter((g) => g !== a).map((g) => [a, g, grid[a][g].value])).sort((x, y) => y[2] - x[2])
  console.log(`attacker wins ${pct(mean(flat.map((f) => f[2])))}% overall · solver gap up to ${worst.toFixed(3)}`)
  const spread = [0, 0.1, 0.25, 0.4, 0.6, 0.75, 0.9, 1.01]; console.log('matchups by attacker chance:', spread.slice(1).map((hi, i) => `${Math.round(spread[i] * 100)}-${Math.min(100, Math.round(hi * 100))}%: ${flat.filter((f) => f[2] >= spread[i] && f[2] < hi).length}`).join('  '))
  console.log('best :', flat.slice(0, 6).map(([a, g, v]) => `${a}>${g} ${pct(v)}`).join(', ')); console.log('worst:', flat.slice(-6).map(([a, g, v]) => `${a}>${g} ${pct(v)}`).join(', '))
  // Is there a real choice? How often the best opening is nearly always the same move, and what one scouted move is worth.
  const pairs = keys.flatMap((a) => keys.filter((g) => g !== a).map((g) => grid[a][g])), sure = pairs.filter((r) => Math.max(...r.opens) > 0.9).length
  console.log(`one opening is right over 90% of the time in ${sure} of ${pairs.length} matchups · openings used: ${M.map((m, i) => `${m} ${pct(mean(pairs.map((r) => r.opens[i])))}%`).join(', ')}`)
  const seen = mean(keys.flatMap((a) => keys.filter((g) => g !== a).map((g) => solve(a, g, { scouted: true }).value)))
  console.log(`scouting the first move raises the attacker from ${pct(mean(flat.map((f) => f[2])))}% to ${pct(seen)}%`)
  if (process.argv.includes('--grid')) { console.log(''.padEnd(10), keys.map((k) => k.slice(0, 4)).join(' ')); for (const a of keys) console.log(a.padEnd(10), keys.map((g) => pct(grid[a][g].value) + ' ').join(' ')) }
}

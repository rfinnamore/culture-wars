// Rough month of play in memory, using the database's own formulas, to compare economy settings.
// Not a prediction: bots buy the best rent for the price and never coordinate.
//   node scripts/simulate-economy.ts
export interface Rules { starter: number; rentBps: number; feeBps: number; poolBps: number; bumpBps: number; decayBps: number }
interface Asset { base: number; list: number; setAt: number; rent: number; rentFrom: number; owner: number; market: number; walls: number[] }

const HUBS = [500, 450, 400, 350, 350, 350, 350, 300, 300, 300, 300, 250, 250, 250, 250, 250, 250, 200, 200, 200, 200, 200, 200, 200, 200,
  200, 200, 150, 150, 150, 150, 150, 150, 150, 100, 100, 100, 100, 100, 100]
const CARDS = [...Array(9).fill(75), ...Array(29).fill(135), ...Array(23).fill(235), ...Array(7).fill(475)]
const CAP_HOURS = 24

function random(seed: number) { // mulberry32, so runs repeat exactly
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

export function simulate(rules: Rules, players: number, days: number, seed: number) {
  const rnd = random(seed)
  const asset = (base: number, rent: number, market: number): Asset => ({ base, list: base, setAt: 0, rent, rentFrom: 0, owner: -1, market, walls: [] })
  const all = [...HUBS.map((b) => asset(b, Math.floor(b * rules.rentBps / 10000), -1)), ...CARDS.map((b, i) => asset(b, 0, i % 8))]
  const cash = Array<number>(players).fill(rules.starter)
  const logins = Array.from({ length: players }, () => 1 + Math.floor(rnd() * 4)) // visits a day
  const pools = Array<number>(8).fill(0)
  let minted = players * rules.starter, burned = 0, resales = 0, profitable = 0
  const paid = new Map<Asset, number>()
  const price = (a: Asset, h: number) => Math.max(a.base, Math.ceil(a.list * (1 - rules.decayBps / 10000) ** ((h - a.setAt) / 24)))
  const collect = (a: Asset, h: number) => {
    const due = Math.floor(a.rent * Math.min(CAP_HOURS, h - a.rentFrom) / 24); a.rentFrom = h; cash[a.owner] += due; minted += due
  }
  const supply: number[] = []
  for (let h = 1; h <= days * 24; h++) {
    for (let p = 0; p < players; p++) {
      if (rnd() > logins[p] / 24) continue
      for (const a of all) if (a.owner === p && a.rent) collect(a, h)
      for (let tries = 0; tries < 3; tries++) {
        const wantCard = rnd() < 0.35
        const options = all.filter((a) => a.owner !== p && (a.market >= 0) === wantCard && price(a, h) <= cash[p] * 0.7 && !a.walls.some((t) => t > h))
        if (!options.length) break
        const pick = wantCard ? options[Math.floor(rnd() * options.length)]
          : options.sort((x, y) => y.rent / price(y, h) - x.rent / price(x, h) || rnd() - 0.5)[Math.floor(rnd() * Math.min(5, options.length))]
        const cost = price(pick, h), pool = pick.market >= 0 ? Math.floor(cost * rules.poolBps / 10000) : 0
        cash[p] -= cost
        if (pool) pools[pick.market] += pool
        if (pick.owner < 0) burned += cost - pool
        else {
          const fee = Math.ceil(cost * rules.feeBps / 10000)
          if (pick.rent) collect(pick, h)
          cash[pick.owner] += cost - fee; burned += fee - pool; resales++
          if (cost - fee > paid.get(pick)!) profitable++
        }
        paid.set(pick, cost)
        Object.assign(pick, { owner: p, setAt: h, rentFrom: h, list: Math.max(cost + 1, Math.ceil(cost * (10000 + rules.bumpBps) / 10000)) })
      }
      const best = all.filter((a) => a.owner === p && a.rent && !a.walls.some((t) => t > h)).sort((a, b) => b.rent - a.rent)[0]
      const wall = best ? Math.ceil(price(best, h) / 10) : 0
      if (best && rnd() < 0.3 && cash[p] > wall * 5) { cash[p] -= wall; burned += wall; best.walls = [h + 24] }
    }
    if (h % 24 === 0) {
      pools.forEach((pool, m) => {
        const cards = all.filter((a) => a.market === m), share = Math.floor(pool / cards.length)
        pools[m] -= share * cards.length
        for (const c of cards) if (c.owner >= 0) cash[c.owner] += share; else burned += share
      })
      supply.push(minted - burned)
    }
  }
  const worth = cash.map((c, p) => c + all.filter((a) => a.owner === p).reduce((s, a) => s + price(a, days * 24), 0)).sort((a, b) => b - a)
  const hubs = all.filter((a) => a.rent || a.market < 0)
  return {
    supplyPerPlayer: { day1: Math.round(supply[0] / players), day7: Math.round(supply[6] / players), day30: Math.round(supply[days - 1] / players) },
    priceVsBase: +(hubs.reduce((s, a) => s + price(a, days * 24) / a.base, 0) / hubs.length).toFixed(2),
    resalesPerPlayerDay: +(resales / players / days).toFixed(2), sellerProfitPct: Math.round(100 * profitable / Math.max(1, resales)),
    topShare: Math.round(100 * worth[0] / worth.reduce((a, b) => a + b, 0)), poorestVsStart: +(worth[players - 1] / rules.starter).toFixed(2),
  }
}

if (process.argv[1]?.endsWith('simulate-economy.ts')) {
  const now: Rules = { starter: 1000, rentBps: 1000, feeBps: 500, poolBps: 300, bumpBps: 2500, decayBps: 500 }
  const cases: [string, Partial<Rules>][] = [['today', {}], ['rent 7%', { rentBps: 700 }], ['rent 5%', { rentBps: 500 }], ['fee 8%', { feeBps: 800 }],
    ['fee 10%', { feeBps: 1000 }], ['rent 7% fee 8%', { rentBps: 700, feeBps: 800 }], ['rent 5% fee 8%', { rentBps: 500, feeBps: 800 }], ['decay 8%', { decayBps: 800 }], ['start 600', { starter: 600 }]]
  for (const players of [6, 15, 40]) {
    console.log(`\n${players} players, 30 days, average of 20 runs`)
    console.table(Object.fromEntries(cases.map(([name, change]) => {
      const runs = Array.from({ length: 20 }, (_, i) => simulate({ ...now, ...change }, players, 30, i + 1))
      const avg = (f: (r: (typeof runs)[0]) => number) => +(runs.reduce((s, r) => s + f(r), 0) / runs.length).toFixed(2)
      return [name, { 'T/player d1': avg((r) => r.supplyPerPlayer.day1), d7: avg((r) => r.supplyPerPlayer.day7), d30: avg((r) => r.supplyPerPlayer.day30), 'hub price/base': avg((r) => r.priceVsBase),
        'resales/player/day': avg((r) => r.resalesPerPlayerDay), 'seller profits %': avg((r) => r.sellerProfitPct), 'top share %': avg((r) => r.topShare), 'poorest/start': avg((r) => r.poorestVsStart) }]
    })))
  }
}

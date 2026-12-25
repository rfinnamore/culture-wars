// How a person does against the server's rivals: whole seasons on a throwaway database, everybody moving once a day in a random order.
// Usage: node scripts/turf-odds.ts <seasons> <person> [rivals]     person: good, casual or absent; rivals: JSON merged into every rival's style
import { readFileSync } from 'node:fs'
import '../prototypes/war/rules.js'
import '../prototypes/turf/fight.js'
// @ts-ignore a plain script
import { STYLES, turn } from '../supabase/functions/turf-rivals/brain.js'
import { startTurf } from '../tests/db/turf.ts'

const PEOPLE: Record<string, { style: object; days: number }> = {
  good: { style: { bold: 0.7, hunt: 0.1, slip: 0.1, least: 0.4 }, days: 1 }, // plays about as well as we know how
  casual: { style: { bold: 0.2, hunt: 0.4, slip: 0.45, least: 0.45 }, days: 0.85 }, // half its rounds are guesses, it likes wild land and visitors, and it misses a day
  absent: { style: { bold: 0.2, hunt: 0.4, slip: 0.45, least: 0.45 }, days: 0.5 },
}
const N = Number(process.argv[2] ?? 40), who = process.argv[3] ?? 'good', person = PEOPLE[who], more = JSON.parse(process.argv[4] ?? '{}')
const facts = JSON.parse(readFileSync('supabase/functions/turf-rivals/facts.json', 'utf8'))
const db = await startTurf(), ranks: number[] = [], points: number[] = [], tops: number[] = []
let landless = 0
for (let n = 0; n < N; n++) {
  const u = await db.person(), id = await db.open()
  await db.call(u, 'join'); await db.start(id)
  const me = await db.playerOf(u), seats = await db.q('select p.id, p.rival_key as key from turf.seats s join turf.players p on p.id = s.player_id where season_id = $1', [id])
  for (let day = 1; day <= 7; day++) {
    await db.q("update turf.seasons set night_due = clock_timestamp() + interval '24 hours' where id = $1", [id])
    for (const s of seats.sort(() => Math.random() - 0.5)) {
      if (!s.key && Math.random() > person.days) continue
      await turn({
        view: async () => ({ world: (await db.one('select turf.see_world() as v')).v, mine: (await db.one('select turf.see_mine($1) as v', [s.id])).v }),
        move: async (fn: string, a: object) => (await db.one('select turf.act($1, gen_random_uuid(), $2, $3) as r', [s.id, fn, a])).r,
      }, facts, s.key ? { ...(STYLES as Record<string, object>)[s.key], ...more } : person.style)
    }
    if (Number((await db.one('select count(*) as n from turf.lands where season_id = $1 and owner_id = $2', [id, me])).n) === 0) landless++
    await db.dusk(id); await db.tick()
  }
  const res = await db.q('select player_id, points, rank from turf.seats where season_id = $1', [id]), my = res.find((r) => r.player_id === me)!
  ranks.push(my.rank); points.push(my.points); tops.push(Math.max(...res.map((r) => r.points)))
}
const mean = (l: number[]) => (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1), pct = (f: (r: number, i: number) => boolean) => `${Math.round((ranks.filter(f).length / N) * 100)}%`
console.log(`${who} ${JSON.stringify(more)}, ${N} seasons: wins ${pct((r) => r === 1)}, top three ${pct((r) => r <= 3)}, last ${pct((r) => r === 6)}, mean points ${mean(points)} against the winner's ${mean(tops)}, under 5 points ${pct((_, i) => points[i] < 5)}, days ending without land ${mean([landless / N])} of 7`)
await db.stop(); process.exit(0)

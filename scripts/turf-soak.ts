// Plays whole seasons of random moves on a throwaway database, looking for anything that jams: a broken move, a night that won't fall, books that don't balance.
// Usage: node scripts/turf-soak.ts [seasons]       about ten seconds a season
import { readFileSync } from 'node:fs'
import '../prototypes/war/rules.js'
import '../prototypes/turf/fight.js'
// @ts-expect-error a plain script
import { STYLES, turn } from '../supabase/functions/turf-rivals/brain.js'
import { startTurf } from '../tests/db/turf.ts'

const SEASONS = Number(process.argv[2] ?? 10), facts = JSON.parse(readFileSync('supabase/functions/turf-rivals/facts.json', 'utf8'))
const any = <T>(l: T[]) => l[Math.floor(Math.random() * l.length)], MOVES = ['strike', 'block', 'trick'], db = await startTurf(), us: string[] = [], tally: Record<string, number> = {}
for (let i = 0; i < 5; i++) us.push(await db.person()) // the sixth seat is a rival's
const check = async (when: string) => {
  for (const sql of ['select * from turf.check_books()', 'select fn, code, message from turf.faults',
    "select id from turf.creatures c where (place in ('guard', 'visit')) <> exists (select 1 from turf.plans p where p.creature_id = c.id)",
    "select c.id from turf.creatures c join turf.lands l on l.season_id = c.season_id and l.key = c.land where c.place = 'guard' and c.owner_id is distinct from l.owner_id",
    "select owner_id from turf.creatures where owner_id is not null group by 1 having count(*) filter (where place = 'display') > 3 or count(*) filter (where place in ('vault', 'guard', 'listed')) > 6",
    "select species, name from turf.creatures where place <> 'gone' or founder is not null group by 1, 2 having count(*) > 1"]) {
    const bad = await db.q(sql); if (bad.length) throw new Error(`${when}: ${sql}\n${JSON.stringify(bad, (_, v) => (typeof v === 'bigint' ? String(v) : v))}`)
  }
}
await db.q("insert into turf.creatures (species, name, nature, parts, tier, stats, founder, place, legend, best_legend) select f.key, f.names[n], 'stoic', '0000', t.key, turf.stats_of(f.key, 'stoic', t.key), row_number() over (), 'gone', t.legend, t.legend from turf.species_facts f, generate_series(1, 4) n join turf.tier_facts t on t.rank = n - 1")

async function noise(u: string, times: number) {
  for (let i = 0; i < times; i++) {
    const w = await db.call(u, 'world'), m = await db.call(u, 'mine'); if (!m.creatures?.length || !w.lands.length) return
    const c = any(m.creatures as any[]).id, own = w.lands.filter((l: any) => l.owner === m.player).map((l: any) => l.key), land = Math.random() < 0.8 && own.length ? any(own) : any(w.lands as any[]).key
    const [fn, args]: [string, any] = any([['post', { creature: c, land }], ['recall', { creature: c }], ['show', { creature: c }], ['unshow', { creature: c }], ['set_plan', { creature: c, plan: [any(MOVES), any(MOVES), any(MOVES)] }],
      ['use_item', { item: any(['tonic', 'lure', 'wall', 'lure']), creature: c, land, most: 999 }], ['buy', { creature: any(w.market.length ? w.market : m.creatures as any[]).id, most: 999 }], ['march', { creature: c, land: any(w.lands as any[]).key, what: any(['attack', 'hunt']) }]])
    const r = await db.move(u, fn, args); tally[r.ok ? fn : `no: ${r.why}`] = (tally[r.ok ? fn : `no: ${r.why}`] ?? 0) + 1; if (r.why === 'broken') throw new Error(`${fn} broke`)
    if (r.fight && Math.random() < 0.8) for (let k = 1; k <= 3; k++) await db.move(u, 'play_round', { fight: r.fight.id, round: k, move: any(MOVES) }) // otherwise its clock runs out
  }
}
for (let n = 1; n <= SEASONS; n++) {
  const season = await db.open(); for (const u of us) await db.call(u, 'join'); await db.start(season)
  const seats = await db.q('select p.id, p.rival_key as key, p.user_id as u from turf.seats s join turf.players p on p.id = s.player_id where season_id = $1', [season])
  for (let night = 1; night <= 7; night++) {
    await db.q("update turf.seasons set night_due = clock_timestamp() + interval '24 hours' where id = $1", [season]); if (n % 2) await db.q("select turf.mint(id, 200, 'admin', $2) from turf.players where id = any($1)", [seats.map((s) => s.id), season])
    await Promise.all(seats.map(async (s) => {
      if (s.u) await noise(s.u, 6)
      if (Math.random() < 0.7) await turn({ view: async () => ({ world: (await db.q('select turf.see_world() as v'))[0].v, mine: (await db.q('select turf.see_mine($1) as v', [s.id]))[0].v }), move: async (fn: string, args: object) => (await db.q('select turf.act($1, gen_random_uuid(), $2, $3) as r', [s.id, fn, args]))[0].r }, facts, STYLES.vesper)
      if (s.u) await noise(s.u, 6)
    }))
    if (Math.random() < 0.15) { await db.q('select turf.pause(true)'); await db.q('select turf.pause(false)') }
    await check(`season ${n}, day ${night}`); await db.dusk(season); if (Math.random() < 0.1 && night < 6) { await db.forward(season, 86400); night++ } await db.tick(); await check(`season ${n}, night ${night}`)
    const at = await db.one('select night, state from turf.seasons where id = $1', [season]); if (night < 7 ? at.night !== night + 1 : at.state !== 'done') throw new Error(`season ${n}: after night ${night} it is ${JSON.stringify(at)}`)
  }
  process.stdout.write('.')
}
console.log(`\n${SEASONS} seasons, nothing jammed.`); console.log(Object.entries(tally).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')); await db.stop()

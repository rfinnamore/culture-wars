// Helpers for the turf war tests: invited players, seasons and calls the way a browser makes them.
import { randomUUID } from 'node:crypto'
import { startDb } from './harness.ts'

export type Answer = { ok: boolean; why?: string; [k: string]: any }
export type Db = Awaited<ReturnType<typeof startDb>>
export const HOMES = ['canopy', 'canopy:b', 'geothermal', 'neon-grid', 'neon-grid:b', 'solar-dunes']
let discord = 100000

export async function startTurf() {
  const db = await startDb()
  const q = async (sql: string, args: unknown[] = []) => (await db.pool.query(sql, args)).rows
  /** Every answer and error any browser was given, for the leak test. */
  const heard: { who: string | null; fn: string; text: string }[] = []

  async function call(who: string | null, fn: string, args: Record<string, unknown> = {}): Promise<Answer> {
    const names = Object.keys(args)
    try {
      const rows = await db.as(who, `select turf_api.${fn}(${names.map((n, i) => `${n} => $${i + 1}`).join(', ')}) as r`, Object.values(args))
      heard.push({ who, fn, text: JSON.stringify(rows[0].r) })
      return rows[0].r
    } catch (e) {
      heard.push({ who, fn, text: String((e as Error).message) })
      throw e
    }
  }
  return {
    ...db, q, call, heard,
    /** A move with a fresh request id. */
    move: (who: string | null, fn: string, args: Record<string, unknown> = {}, request = randomUUID()) => call(who, fn, { request, ...args }),
    async person(invited = true, data: object = { full_name: 'Tester' }) {
      const id = await db.user(), provider = String(discord++)
      await q("insert into auth.identities values ($1, $2, 'discord', $3)", [provider, id, data])
      if (invited) await q('insert into turf.guest_list (discord_id) values ($1)', [provider])
      return id
    },
    /** Ends whatever is unfinished, so each test can open its own season. */
    async clear() {
      await q("update turf.creatures set place = case when owner_id is null then 'gone' when place = 'display' then 'display' else 'vault' end, season_id = null, land = null, stood = null, price = null, leaves_after = null where season_id is not null")
      await q("delete from turf.fighters; delete from turf.plans")
      await q("update turf.fights set settled_at = now(), won = false where settled_at is null")
      await q("update turf.seasons set state = 'done', night_due = null, ended_at = now(), started_at = coalesce(started_at, now()), night = greatest(night, 1) where state <> 'done'")
    },
    open: async () => (await db.one('select turf.open_season() as id')).id as bigint,
    start: (season: bigint) => q('select turf.start_season($1)', [season]),
    /** Lets time pass: everything the season remembers moves back by this many seconds. Under the season's lock like any move, or it deadlocks with one. */
    async forward(season: bigint, seconds: number) {
      const c = await db.pool.connect(), by = `$2 * interval '1 second'`
      try {
        await c.query('begin'); await c.query('select 1 from turf.seasons where id = $1 for no key update', [season])
        for (const sql of [`turf.seasons set night_due = night_due - ${by}, started_at = started_at - ${by} where id = $1`, `turf.marches set at = at - ${by} where season_id = $1`,
          `turf.fights set started_at = started_at - ${by}, deadline = deadline - ${by} where season_id = $1`, `turf.creatures set rests_until = rests_until - ${by} where season_id = $1`,
          `turf.seats set turn_at = turn_at - ${by} where season_id = $1`, `turf.plans p set set_at = set_at - ${by} from turf.creatures c where c.id = p.creature_id and c.season_id = $1`]) await c.query(`update ${sql}`, [season, seconds])
        await c.query('commit')
      } catch (e) { await c.query('rollback'); throw e } finally { c.release() }
    },
    /** Waits until just after the next nightfall. The night itself runs with the next move or tick. */
    async dusk(this: any, season: bigint) {
      const { s } = await db.one("select extract(epoch from night_due - clock_timestamp())::float8 as s from turf.seasons where id = $1", [season])
      await this.forward(season, s + 0.001)
    },
    tick: () => q('select turf.tick()'),
    playerOf: async (user: string) => (await db.one('select id from turf.players where user_id = $1', [user]))?.id as bigint,
  }
}
export type Turf = Awaited<ReturnType<typeof startTurf>>

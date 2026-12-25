// Plays the computer rivals whose turn it is. The scheduler calls it every few minutes; if nobody is due it does nothing.
// TURF_RIVAL_DB is a connection string for the database role turf_rival, which can do nothing but this. TURF_RIVAL_KEY keeps strangers from calling it.
import pg from 'npm:pg@8'
import './rules.js'
import './fight.js'
import { STYLES, turn } from './brain.js'
import facts from './facts.json' with { type: 'json' }

const pool = new pg.Pool({ connectionString: Deno.env.get('TURF_RIVAL_DB'), max: 1, connectionTimeoutMillis: 10000, query_timeout: 25000 })
pool.on('error', (e: Error) => console.error('database', e.message)) // a dropped idle connection is replaced by the next call

Deno.serve(async (request: Request) => {
  const key = Deno.env.get('TURF_RIVAL_KEY')
  if (!key || request.headers.get('x-turf-key') !== key) return new Response('no', { status: 401 })
  const one = async (sql: string, args: unknown[] = []) => (await pool.query(sql, args)).rows
  const played: unknown[] = []
  for (let i = 0; i < 6; i++) {
    const [{ due }] = await one('select turf_rivals.due()::text as due')
    if (due === null) break
    const api = {
      view: async () => (await one('select turf_rivals.view($1) as v', [due]))[0].v,
      move: async (fn: string, args: object) => (await one('select turf_rivals.move($1, $2, $3) as r', [due, fn, args]))[0].r,
    }
    try {
      const { world } = await api.view(), name = world.seats.find((s: { player: number }) => String(s.player) === due).name.toLowerCase()
      played.push({ name, ...(await turn(api, facts, STYLES[name as keyof typeof STYLES])) })
    } catch (e) { console.error('rival', due, e) } // the others still get their turn
  }
  return Response.json({ played })
})

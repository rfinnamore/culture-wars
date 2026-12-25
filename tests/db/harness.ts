// Starts a throwaway Postgres with the parts of Supabase the migrations rely on.
import EmbeddedPostgres from 'embedded-postgres'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import pg from 'pg'

pg.types.setTypeParser(20, BigInt) // int8
pg.types.setTypeParser(1700, String)

const SUPABASE_STUB = `
  create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  create schema auth; grant usage on schema auth to anon, authenticated;
  create table auth.users (id uuid primary key, raw_app_meta_data jsonb, raw_user_meta_data jsonb);
  create table auth.identities (provider_id text not null, user_id uuid not null references auth.users (id), provider text not null, identity_data jsonb not null,
    unique (provider_id, provider));
  create function auth.uid() returns uuid language sql stable as
    $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
`

/** Asks the OS for an unused port, so overlapping test runs never collide. */
const freePort = () => new Promise<number>((resolve, reject) => {
  const probe = createServer().on('error', reject).listen(0, () => {
    const { port } = probe.address() as { port: number }
    probe.close(() => resolve(port))
  })
})

/** A plain valid creature, for tests that need any card at all. */
export const GENOME = { v: 1, species: 'hart', parts: '0000', mutation: 'none', nature: 'stoic', note: 0 }

/** Something else can take the port between asking for it and using it; then Postgres dies and the library rejects with nothing at all. */
async function startServer(tries = 4) {
  const dir = mkdtempSync(join(tmpdir(), 'cw-pg-')), port = await freePort()
  const server = new EmbeddedPostgres({
    databaseDir: dir, port, user: 'postgres', password: 'test', persistent: false, autoRehydrateSymlinks: true,
    postgresFlags: ['-c', 'max_connections=120'], onLog: process.env.PGLOG ? console.error : () => {}, onError: () => {}, // PGLOG=1 shows what Postgres itself says
  })
  await server.initialise()
  try { await server.start() } catch (e) {
    rmSync(dir, { recursive: true, force: true })
    if (tries <= 1) throw e ?? new Error(`Postgres would not start on port ${port}`)
    return startServer(tries - 1)
  }
  return { dir, port, server }
}

/** `until` stops before the first migration whose name sorts at or after it; `migrate()` then applies the rest. */
export async function startDb({ seeds = false, until = '~' } = {}) {
  const { dir, port, server } = await startServer()
  const pool = new pg.Pool({ host: 'localhost', port, user: 'postgres', password: 'test', database: 'postgres', max: 60 })
  let stopping = false // shutting the server down kills idle connections; that is not a failure
  pool.on('connect', (c) => c.on('error', (e) => { if (!stopping) throw e }))
  pool.on('error', (e) => { if (!stopping) throw e })
  await pool.query(SUPABASE_STUB)
  // Everything except pg_cron schedules, which only Supabase has. Seeds are opt-in: most tests make their own rows.
  const files = readdirSync('supabase/migrations').sort()
    .filter((file) => file.endsWith('.sql') && !file.endsWith('_schedule.sql') && (seeds || !file.includes('_seed_')))
  const apply = async (list: string[]) => {
    for (const file of list) await pool.query(readFileSync(`supabase/migrations/${file}`, 'utf8'))
  }
  let next = files.filter((file) => file < until).length
  await apply(files.slice(0, next))

  const one = async (sql: string, args: unknown[] = []) => (await pool.query(sql, args)).rows[0]

  /** Runs one statement the way the API would: as a role, with a user id. */
  async function as(user: string | null, sql: string, args: unknown[] = []) {
    const c = await pool.connect()
    try {
      await c.query('begin')
      await c.query("select set_config('request.jwt.claim.sub', $1, true)", [user ?? ''])
      await c.query(`set local role ${user ? 'authenticated' : 'anon'}`)
      const r = await c.query(sql, args)
      await c.query('commit')
      return r.rows
    } catch (e) {
      await c.query('rollback')
      throw e
    } finally {
      c.release()
    }
  }

  let clanTags = 0
  async function user(provider = 'discord') {
    const id = randomUUID()
    await pool.query('insert into auth.users values ($1, $2, $3)', [id, { provider }, { full_name: 'Tester' }])
    return id
  }

  return {
    pool, one, as, user,
    /** Applies the pending migrations that sort before `to`, each one once. */
    migrate: async (to = '~') => {
      while (next < files.length && files[next] < to) {
        await apply([files[next]])
        next += 1
      }
    },
    async admin() {
      const id = await user()
      await pool.query('update profiles set is_admin = true where id = $1', [id])
      return id
    },
    async asset(o: { market?: string; price?: bigint; rent?: bigint } = {}) {
      if (o.market) await pool.query('insert into markets (id, name) values ($1, $1) on conflict do nothing', [o.market])
      const price = o.price ?? 100n
      return (await one(
        `insert into assets (kind, market_id, slug, name, base_price, list_price, rent_per_day, biome, genome)
         values ($1, $2, $3, 'Test', $4, $4, $5, $6, $7) returning id`,
        [o.market ? 'card' : 'hub', o.market ?? null, randomUUID(), price, o.rent ?? 0n, o.market ? null : 'canopy', o.market ? GENOME : null])).id as bigint
    },
    /** Makes a clan with a unique tag and returns its id. */
    clan: async (leader: string, name = randomUUID().slice(0, 30)) => {
      const tag = (clanTags++).toString(36).toUpperCase().padStart(4, '0')
      return (await as(leader, 'select create_clan($1, $2) as id', [tag, name]))[0].id as bigint
    },
    buy: (user: string | null, asset: bigint, max = 10n ** 15n) =>
      as(user, 'select buyout($1, $2) as paid', [asset, max]).then((r) => r[0].paid as bigint),
    balance: async (user: string) => (await one('select balance from wallets where user_id = $1', [user])).balance as bigint,
    async stop() {
      stopping = true
      await pool.end()
      await server.stop()
      rmSync(dir, { recursive: true, force: true })
    },
  }
}

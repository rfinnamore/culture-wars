// The real app on a throwaway database: every migration and seed, PostgREST in front, the built
// web app served beside it, and a login page that signs you in without Discord.
//
//   VITE_SUPABASE_URL=http://127.0.0.1:4199 VITE_SUPABASE_PUBLISHABLE_KEY=local \
//     npm --prefix web run build -- --outDir "$TMPDIR/cw-dist"
//   POSTGREST=/path/to/postgrest DIST="$TMPDIR/cw-dist" node scripts/local-stack.ts
//
// Then open /login/admin or /login/player. Data is gone when the process stops.
// /war sets up two clans, a Stronghold and a fortified border hub; /skip/<minutes> moves siege clocks on.
// /fail/<table> makes that table's queries fail until /fail/none (for testing partial refresh).
import { spawn } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { createServer, request } from 'node:http'
import { extname, join, normalize } from 'node:path'
import { startDb } from '../tests/db/harness.ts'

const PORT = 4199
const API_PORT = 4198
const dist = process.env.DIST
const postgrest = process.env.POSTGREST
if (!dist || !postgrest) throw new Error('set DIST and POSTGREST')

const secret = randomBytes(32).toString('hex')
const b64 = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
const jwt = (sub: string, exp: number) => {
  const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, role: 'authenticated', exp })}`
  return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}`
}

const db = await startDb({ seeds: true })
// PostgREST passes claims as one JSON setting; the test stub reads the older per-claim one.
await db.pool.query(`create or replace function auth.uid() returns uuid language sql stable as
  $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$`)

const users: Record<string, string> = { admin: await db.admin(), player: await db.user() }
await db.pool.query("update profiles set username = case when is_admin then 'finnalips' else 'A Very Long Discord Name 32 char' end")

const { port } = db.pool.options
const api = spawn(postgrest, [], { stdio: 'inherit', env: {
  PGRST_DB_URI: `postgres://postgres:test@localhost:${port}/postgres`, PGRST_DB_SCHEMAS: 'public',
  PGRST_DB_ANON_ROLE: 'anon', PGRST_JWT_SECRET: secret, PGRST_SERVER_PORT: String(API_PORT),
  PGRST_SERVER_HOST: '127.0.0.1', PGRST_LOG_LEVEL: 'error',
} })

/** admin leads [LIME] with a European Stronghold; player leads [RED] and holds fortified Istanbul beside it. */
async function startWar() {
  // Same auth.uid() the app gets, so the real RPCs run with their real rules.
  const as = async (user: string, sql: string) => {
    const client = await db.pool.connect()
    try {
      await client.query('begin')
      await client.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: users[user] })])
      await client.query(sql)
      await client.query('commit')
    } catch (e) { await client.query('rollback'); throw e } finally { client.release() }
  }
  const own = (user: string, slugs: string[]) => db.pool.query(
    'update assets set owner_id = $1, last_paid = base_price, rent_from = now() where slug = any($2)', [users[user], slugs])
  await as('admin', "select create_clan('LIME', 'Lime Street')")
  await as('admin', 'select donate_clan(200)')
  await as('player', "select create_clan('RED', 'Red Square')")
  await own('admin', ['london', 'paris', 'berlin', 'madrid', 'rome'])
  await own('player', ['istanbul', 'moscow', 'cairo'])
  for (let i = 0; i < 2; i++) await as('player', "select fortify(id, 1000) from assets where slug = 'istanbul'")
}

let failTable = 'none'
const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }
const server = createServer((req, res) => {
  const path = new URL(req.url ?? '/', 'http://x').pathname
  const [, route, name] = path.split('/')
  if (path.startsWith('/rest/v1/')) {
    if (path === `/rest/v1/${failTable}` || failTable === 'all') { res.writeHead(500).end('{"message":"forced"}'); return }
    const { apikey: _apikey, ...headers } = req.headers
    req.pipe(request({ port: API_PORT, host: '127.0.0.1', method: req.method, path: req.url?.slice(8), headers }, (r) => {
      res.writeHead(r.statusCode ?? 502, r.headers); r.pipe(res)
    }).on('error', () => res.writeHead(502).end()))
  } else if (route === 'login' && users[name]) {
    const exp = Math.floor(Date.now() / 1000) + 86400
    const session = { access_token: jwt(users[name], exp), refresh_token: 'local', token_type: 'bearer', expires_in: 86400, expires_at: exp,
      user: { id: users[name], aud: 'authenticated', app_metadata: {}, user_metadata: { full_name: name }, created_at: new Date().toISOString() } }
    res.writeHead(200, { 'content-type': 'text/html' }).end(
      `<script>localStorage.setItem('sb-127-auth-token', ${JSON.stringify(JSON.stringify(session))}); location.replace('/')</script>`)
  } else if (route === 'war' || route === 'skip') {
    const job = route === 'war' ? startWar() : db.pool.query(`update sieges set ends_at = ends_at - $1 * interval '1 minute',
      next_strip_at = next_strip_at - $1 * interval '1 minute'`, [Number(name)])
    job.then(() => res.end('ok\n'), (e) => res.writeHead(500).end(`${e}\n`))
  } else if (route === 'fail') {
    failTable = name; res.end(`failing: ${name}\n`)
  } else {
    // The production build is served under /culture-wars/.
    const file = join(dist, normalize(path.replace(/^\/culture-wars/, '')))
    const found = extname(file) && existsSync(file) ? file : join(dist, 'index.html')
    res.writeHead(200, { 'content-type': types[extname(found)] ?? 'application/octet-stream' }).end(readFileSync(found))
  }
})
server.listen(PORT, '127.0.0.1', () => console.log(`ready http://127.0.0.1:${PORT}/login/admin  db port ${port}`))

const stop = async () => { api.kill(); server.close(); await db.stop(); process.exit(0) }
process.on('SIGINT', stop)
process.on('SIGTERM', stop)

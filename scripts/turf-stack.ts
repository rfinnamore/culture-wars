// The turf war on a throwaway database: every migration, PostgREST in front, the built web app beside it, and a login page without Discord.
//
//   VITE_TURF=1 VITE_SUPABASE_URL=http://127.0.0.1:4199 VITE_SUPABASE_PUBLISHABLE_KEY=local npm --prefix web run build -- --outDir "$TMPDIR/turf-dist" --emptyOutDir
//   POSTGREST=/path/to/postgrest DIST="$TMPDIR/turf-dist" node scripts/turf-stack.ts
//
// /login/one, /login/two and so on sign somebody in (everybody but /login/stranger is on the guest list). Two people at once need two browsers.
// /do/open, /do/start, /do/dusk (skip to just after the next nightfall), /do/skip/<hours>, /do/rivals (every rival plays its turn now), /do/pause, /do/resume, /do/rich/<name>, /do/books.
// The clock and the scheduler run as they would for real: the night within a second here instead of a minute. Data is gone when the process stops.
import { spawn } from 'node:child_process'
import { createHmac, randomBytes } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { createServer, request } from 'node:http'
import { extname, join, normalize } from 'node:path'
import '../prototypes/war/rules.js'
import '../prototypes/turf/fight.js'
// @ts-expect-error a plain script
import { STYLES, turn } from '../supabase/functions/turf-rivals/brain.js'
import { startTurf } from '../tests/db/turf.ts'

const PORT = 4199, API_PORT = 4198, dist = process.env.DIST, postgrest = process.env.POSTGREST
if (!dist || !postgrest) throw new Error('set DIST and POSTGREST')
const facts = JSON.parse(readFileSync('supabase/functions/turf-rivals/facts.json', 'utf8'))
const secret = randomBytes(32).toString('hex'), b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url')
const jwt = (sub: string, exp: number) => { const body = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, role: 'authenticated', exp })}`; return `${body}.${createHmac('sha256', secret).update(body).digest('base64url')}` }

const db = await startTurf()
// PostgREST passes claims as one JSON setting; the test stub reads the older per-claim one.
await db.q(`create or replace function auth.uid() returns uuid language sql stable as $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$`)
const { port, password } = db.pool.options
const api = spawn(postgrest, [], { stdio: 'inherit', env: {
  PGRST_DB_URI: `postgres://postgres:${password}@localhost:${port}/postgres`, PGRST_DB_SCHEMAS: 'public,turf_api', PGRST_DB_ANON_ROLE: 'anon', PGRST_JWT_SECRET: secret,
  PGRST_SERVER_PORT: String(API_PORT), PGRST_SERVER_HOST: '127.0.0.1', PGRST_LOG_LEVEL: 'error',
} })

const people = new Map<string, string>()
async function person(name: string) {
  if (!people.has(name)) people.set(name, await db.person(name !== 'stranger', { full_name: name[0].toUpperCase() + name.slice(1) }))
  return people.get(name)!
}
const season = async () => (await db.one("select id from turf.seasons where state <> 'done'"))?.id as bigint
/** Every rival whose turn it is plays it, through the same three functions as the real one. */
async function rivals(all: boolean) {
  if (all) await db.q('update turf.seats set turn_at = now() where season_id = $1 and turn_at is not null', [await season()])
  const did: unknown[] = []
  for (;;) {
    const { d } = await db.one('select turf_rivals.due() as d'); if (d === null) return did
    const { key } = await db.one('select rival_key as key from turf.players where id = $1', [d])
    did.push({ key, ...(await turn({ view: async () => (await db.one('select turf_rivals.view($1) as v', [d])).v, move: async (fn: string, args: object) => (await db.one('select turf_rivals.move($1, $2, $3) as r', [d, fn, args])).r }, facts, STYLES[key])) })
  }
}
const JOBS: Record<string, (arg: string) => Promise<unknown>> = {
  open: () => db.open(), start: async () => db.start(await season()), dusk: async () => { await db.dusk(await season()); await db.tick() }, skip: async (h) => { await db.forward(await season(), Number(h) * 3600); await db.tick() },
  rivals: () => rivals(true), pause: () => db.q('select turf.pause(true)'), resume: () => db.q('select turf.pause(false)'),
  rich: async (name) => db.q("select turf.mint($1, 1000, 'admin', null)", [await db.playerOf(await person(name))]),
  books: async () => ({ wrong: await db.q('select * from turf.check_books()'), faults: await db.q('select fn, code, message from turf.faults') }),
}
const beat = setInterval(() => { void db.tick().then(() => rivals(false)).catch((e) => console.error('tick', e.message)) }, 1000)

const types: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' }
const server = createServer((req, res) => {
  const path = new URL(req.url ?? '/', 'http://x').pathname, [, route, name, arg] = path.split('/')
  const fail = (e: unknown) => { res.writeHead(500).end(`${e}\n`) }
  if (path.startsWith('/rest/v1/')) {
    const headers = { ...req.headers }; delete headers.apikey
    req.pipe(request({ port: API_PORT, host: '127.0.0.1', method: req.method, path: req.url?.slice(8), headers }, (r) => { res.writeHead(r.statusCode ?? 502, r.headers); r.pipe(res) }).on('error', () => res.writeHead(502).end()))
  } else if (route === 'login' && /^[a-z]{2,20}$/.test(name)) {
    person(name).then((id) => {
      const exp = Math.floor(Date.now() / 1000) + 86400
      const session = { access_token: jwt(id, exp), refresh_token: 'local', token_type: 'bearer', expires_in: 86400, expires_at: exp, user: { id, aud: 'authenticated', app_metadata: {}, user_metadata: { full_name: name }, created_at: new Date().toISOString() } }
      res.writeHead(200, { 'content-type': 'text/html' }).end(`<script>localStorage.setItem('sb-127-auth-token', ${JSON.stringify(JSON.stringify(session))}); location.replace('/culture-wars/')</script>`)
    }).catch(fail)
  } else if (route === 'do' && JOBS[name]) {
    JOBS[name](arg).then((r) => res.end(`${JSON.stringify(r ?? 'ok', (_, v) => (typeof v === 'bigint' ? Number(v) : v))}\n`)).catch(fail)
  } else {
    // The production build is served under /culture-wars/.
    const file = join(dist, normalize(path.replace(/^\/culture-wars/, ''))), found = extname(file) && existsSync(file) ? file : join(dist, 'index.html')
    res.writeHead(200, { 'content-type': types[extname(found)] ?? 'application/octet-stream' }).end(readFileSync(found))
  }
})
server.listen(PORT, '127.0.0.1', () => console.log(`ready http://127.0.0.1:${PORT}/login/one`))
const stop = async () => { clearInterval(beat); api.kill(); server.close(); await db.stop(); process.exit(0) }
process.on('SIGINT', stop)
process.on('SIGTERM', stop)

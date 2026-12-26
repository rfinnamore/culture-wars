// Packs the wizard's home and the turf war into one offline page. Usage: node prototypes/tower/build.mjs
// The turf war's own page (/turf/) isn't touched: it is built by prototypes/turf/ui/build.mjs without MODE.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { SCRIPTS as TURF, globals as turfGlobals, page as turfPage } from '../turf/ui/build.mjs'

const at = (p) => new URL(p, import.meta.url), read = (p) => readFileSync(at(p), 'utf8')
export const RULES = { standing: true, staggered: true, redraw: true, tries: 2, tonics: 1, walls: 2, release: true, craft: true }
/** The shared world: the same rules, six seats, and friends may buy two creatures a season from each other. calm: nobody moves before the first night. */
export const WORLD_RULES = { ...RULES, seats: 6, calm: true, market: { low: 50, high: 150, buys: 2 } }
/** Ryan's choice, 2026-12-26: an old word for a week, and a season is seven nights. This is the only place to change it. */
export const TITLE = 'Sennight', LINK = 'https://rfinnamore.github.io/culture-wars/wizards/'
/** Solo seasons are replayed from their moves, so this may only change when a rule of the solo game does (test_solo.mjs proves it hasn't). */
const SOLO = '76bf9fbb2755'
/** The same for the shared world, worked out from the rules: a phone with other rules can't play along. */
export const WORLD_BUILD = createHash('sha256').update(['../war/rules.js', '../turf/fight.js', '../turf/engine.js', '../turf/bot.js', '../turf/craft-bot.js', 'people.js', '../world/layout.json', '../roster/manifest.json'].map(read).join('\n') + JSON.stringify(WORLD_RULES)).digest('hex').slice(0, 12)
/** Where the shared world lives. Both ship in the live game's page as well; neither is a secret. The world's own code is one: it is only in the link. */
const env = read('../../.github/workflows/deploy-web.yml'), API = { url: env.match(/VITE_SUPABASE_URL: (\S+)/)[1], key: env.match(/VITE_SUPABASE_PUBLISHABLE_KEY: (\S+)/)[1] }
/** Runs before the shared screens. */
export const MODE = `globalThis.MODE = {
  save: 'cw-tower-season', first: 'home', door: true, title: '${TITLE}', quiet: true, rules: ${JSON.stringify(RULES)},
  world: ${JSON.stringify(WORLD_RULES)}, build: '${WORLD_BUILD}', api: ${JSON.stringify(API)},
  tabs: [['home', 'Home', 'tower'], ['map', 'Map', 'map'], ['creatures', 'Creatures', 'vault'], ['season', 'Season', 'ranks']]
}`
const urls = TURF.map((p) => new URL(`../turf/ui/${p}`, import.meta.url)), bot = urls.findIndex((u) => u.pathname.endsWith('/turf/bot.js'))
export const SCRIPTS = [...urls.slice(0, bot + 1), at('../turf/craft-bot.js'), ...urls.slice(bot + 1), at('tower.js'), at('people.js'), at('world.js'), at('title.js'), at('door.js'), at('lesson.js')]
export function globals() {
  const g = turfGlobals()
  for (const f of readdirSync(at('art/')).filter((x) => x.endsWith('.png')).sort()) g.ART[f.slice(0, -4)] = `data:image/png;base64,${readFileSync(at(`art/${f}`)).toString('base64')}`
  g.BUILD = SOLO
  return g
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c'), old = await turfPage()
  const styles = old.slice(old.indexOf('<style>') + 7, old.indexOf('</style>')), fx = old.slice(old.lastIndexOf('<script>'))
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>${TITLE}</title>
<meta name="robots" content="noindex"><meta name="theme-color" content="#0b0a1e">
<meta property="og:title" content="${TITLE}"><meta property="og:description" content="Raise a tower. Take the map."><meta property="og:image" content="${LINK}preview.png"><meta property="og:url" content="${LINK}"><meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="data:,">
<style>${styles}\n${read('tower.css')}</style></head><body>
<script>${Object.entries(globals()).map(([k, v]) => `globalThis.${k}=${json(v)}`).join(';')};${MODE}</script>
${SCRIPTS.map((u) => `<script>\n${readFileSync(u, 'utf8')}</script>`).join('\n')}
<script>App.render();World.wake()</script>
${fx}`
  writeFileSync(at('index.html'), html); console.log(`index.html ${(html.length / 1024).toFixed(0)} KB, ${SCRIPTS.length} scripts`)
}

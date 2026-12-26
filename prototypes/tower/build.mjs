// Packs the wizard's home and the turf war into one offline page. Usage: node prototypes/tower/build.mjs
// The turf war's own page (/turf/) isn't touched: it is built by prototypes/turf/ui/build.mjs without MODE.
import { createHash } from 'node:crypto'
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { SCRIPTS as TURF, globals as turfGlobals, page as turfPage } from '../turf/ui/build.mjs'

const at = (p) => new URL(p, import.meta.url), read = (p) => readFileSync(at(p), 'utf8')
export const RULES = { standing: true, staggered: true, redraw: true, tries: 2, tonics: 1, walls: 2, release: true, craft: true }
/** Ryan's choice, 2026-12-26: an old word for a week, and a season is seven nights. This is the only place to change it. */
export const TITLE = 'Sennight', LINK = 'https://rfinnamore.github.io/culture-wars/wizards/'
/** Runs before the shared screens. */
export const MODE = `globalThis.MODE = {
  save: 'cw-tower-season', first: 'home', door: true, title: '${TITLE}', quiet: true, rules: ${JSON.stringify(RULES)},
  tabs: [['home', 'Home', 'tower'], ['map', 'Map', 'map'], ['creatures', 'Creatures', 'vault'], ['season', 'Season', 'ranks']]
}`
const urls = TURF.map((p) => new URL(`../turf/ui/${p}`, import.meta.url)), bot = urls.findIndex((u) => u.pathname.endsWith('/turf/bot.js'))
export const SCRIPTS = [...urls.slice(0, bot + 1), at('../turf/craft-bot.js'), ...urls.slice(bot + 1), at('tower.js'), at('title.js'), at('door.js'), at('lesson.js')]
export function globals() {
  const g = turfGlobals()
  for (const f of readdirSync(at('art/')).filter((x) => x.endsWith('.png')).sort()) g.ART[f.slice(0, -4)] = `data:image/png;base64,${readFileSync(at(`art/${f}`)).toString('base64')}`
  // The title is not a rule: a new name must not end anybody's season, so the hash still sees the first one.
  g.BUILD = createHash('sha256').update(g.BUILD + read('../turf/craft-bot.js') + MODE.replace(`title: '${TITLE}'`, "title: 'Untitled Wizard Game'")).digest('hex').slice(0, 12)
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
<script>App.render()</script>
${fx}`
  writeFileSync(at('index.html'), html); console.log(`index.html ${(html.length / 1024).toFixed(0)} KB, ${SCRIPTS.length} scripts`)
}

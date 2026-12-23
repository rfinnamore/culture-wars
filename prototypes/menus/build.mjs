// Packs the menu prototype into one offline file. Usage: node prototypes/menus/build.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { link, MAP_HEIGHT, MAP_WIDTH, placeLabels, project, spread } from '../../web/src/lib/geo.ts'
import { LAND_PATH } from '../../web/src/lib/land.ts'

const at = (p) => new URL(p, import.meta.url)
const read = (p) => readFileSync(at(p), 'utf8')
const data = JSON.parse(read('../roster/founders.json')), manifest = JSON.parse(read('../roster/manifest.json'))
const sprites = JSON.parse(read('../roster/sprites.js').replace(/^window\.SPRITES = /, '').replace(/;\s*$/, ''))

// Only the looks the 68 founders use, plus each species' plain look for the title screen.
const used = {}
for (const [key, all] of Object.entries(sprites)) {
  const wanted = new Set(['0000', ...data.founders.filter((f) => f.species === key).map((f) => f.parts)])
  used[key] = { v: Object.fromEntries(Object.entries(all.v).filter(([p]) => wanted.has(p))), b: Object.fromEntries(Object.entries(all.b).filter(([p]) => wanted.has(p))) }
}
const hubs = [...data.hubs].sort((a, b) => a.slug.localeCompare(b.slug))
const spots = spread(hubs.map((hub) => project(hub.lat, hub.lon)), 46)
const points = Object.fromEntries(hubs.map((hub, i) => [hub.slug, spots[i]]))
const spot = (hub) => ({ point: points[hub.slug], radius: 23 })
const places = placeLabels(hubs.map((hub) => ({ ...spot(hub), text: hub.name })), hubs.map(spot))
const labels = Object.fromEntries(hubs.map((hub, i) => [hub.slug, places[i]]))
const geo = { width: MAP_WIDTH, height: MAP_HEIGHT, land: LAND_PATH, points, labels, links: data.edges.map(([a, b]) => ({ a, b, lines: link(points[a], points[b]) })) }
const founders = { ...data, founders: data.founders.map(({ oldSlug, ...f }) => f) }

const font = `@font-face{font-family:"Jersey 10";font-weight:400 700;font-display:block;src:url(data:font/woff2;base64,${readFileSync(at('fonts/jersey-10-latin-400-normal.woff2')).toString('base64')}) format("woff2")}`
const css = [font, read('shell.css'), ...['screens/map.css', 'screens/social.css', 'screens/market.css'].filter((f) => existsSync(at(f))).map(read)].join('\n')
const scripts = ['kit.js', 'store.js', 'app.js', 'screens/creature.js', 'screens/frame.js', 'screens/map.js', 'screens/market.js', 'screens/social.js', 'start.js'].filter((f) => existsSync(at(f))).map(read)
const json = (v) => JSON.stringify(v).replace(/</g, '\\u003c')
const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Culture Wars menus</title>
<style>${css}</style></head><body><div id="app"></div><div class="toasts" id="toasts"></div>
<script>const MANIFEST=${json(manifest)},SPRITES=${json(used)},FOUNDERS=${json(founders)},GEO=${json(geo)}</script>
${scripts.map((s) => `<script>\n${s}</script>`).join('\n')}
</body></html>
`
writeFileSync(at('index.html'), html)
console.log(`index.html ${(html.length / 1024).toFixed(0)} KB`)

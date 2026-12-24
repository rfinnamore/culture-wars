// Packs the turf war into one offline page. Usage: node prototypes/turf/ui/build.mjs
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const at = (p) => new URL(p, import.meta.url), read = (p) => readFileSync(at(p), 'utf8'), b64 = (p) => readFileSync(at(p)).toString('base64'), json = (v) => JSON.stringify(v).replace(/</g, '\\u003c')
const png = (dir, keep = () => true) => Object.fromEntries(readdirSync(at(dir)).filter((f) => f.endsWith('.png') && keep(f)).sort().map((f) => [f.slice(0, -4), `data:image/png;base64,${b64(dir + f)}`]))

export const RULES = ['../../war/rules.js', '../fight.js', '../engine.js', '../bot.js'], SCREENS = ['start.js', 'map.js', 'place.js', 'battle.js', 'night.js', 'creatures.js', 'exchange.js']
export const SCRIPTS = ['../../menus/kit.js', '../../war/icons.js', ...RULES, '../../world/map.js', 'kit.js', 'app.js', ...SCREENS].filter((p) => existsSync(at(p)))
/** Everything the page expects as a global. BUILD changes when the rules do, so an old saved season is never replayed by new rules. */
export function globals() {
  const layout = JSON.parse(read('../../world/layout.json')), manifest = JSON.parse(read('../../roster/manifest.json'))
  const SPRITES = JSON.parse(read('../../roster/sprites.js').trim().replace(/^window\.SPRITES = /, '').replace(/;$/, ''))
  const BUILD = createHash('sha256').update(RULES.map(read).join() + JSON.stringify(layout) + JSON.stringify(manifest)).digest('hex').slice(0, 12)
  return { LAYOUT: layout, MANIFEST: manifest, SPRITES, WORLD: JSON.parse(read('../../world/world.json')), WORLD_PNG: `data:image/png;base64,${b64('../../world/world.png')}`, ART: { ...png('../../look/art/', (f) => !f.startsWith('scene-')), ...png('art/') }, BUILD }
}
export function page() {
  const font = `@font-face{font-family:"Jersey 10";font-weight:400 700;font-display:block;src:url(data:font/woff2;base64,${b64('../../menus/fonts/jersey-10-latin-400-normal.woff2')}) format("woff2")}`
  const css = [font, read('../../menus/shell.css'), read('ui.css'), ...SCREENS.map((f) => f.replace('.js', '.css')).filter((f) => existsSync(at(f))).map(read)].join('\n')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Turf War</title>
<link rel="icon" href="data:,">
<style>${css}</style></head><body>
<script>${Object.entries(globals()).map(([k, v]) => `globalThis.${k}=${json(v)}`).join(';')}</script>
${SCRIPTS.map((p) => `<script>\n${read(p)}</script>`).join('\n')}
<script>App.render()</script>
</body></html>
`
}
if (process.argv[1] === fileURLToPath(import.meta.url)) { const html = page(); writeFileSync(at('index.html'), html); console.log(`index.html ${(html.length / 1024).toFixed(0)} KB, ${SCRIPTS.length} scripts`) }

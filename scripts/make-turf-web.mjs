// Copies what the real turf war shares with the prototype into web/src/turf/shared: the rules, the drawing helpers, the map, the art and the locked styles.
// The screens themselves (web/src/turf/*.js) are not copies: they wait for a server.
// Usage: node scripts/make-turf-web.mjs            tests/web/turf-app.test.ts fails when a copy is stale
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { copies } from './make-turf-facts.mjs'

const at = (p) => new URL(`../prototypes/${p}`, import.meta.url)
export const DIR = new URL('../web/src/turf/shared/', import.meta.url)
const STYLES = ['map', 'place', 'battle', 'night', 'creatures', 'exchange', 'start']

export function files() {
  const raw = (p) => readFileSync(at(p)), out = {
    'rules.js': raw('war/rules.js'), 'fight.js': raw('turf/fight.js'), 'drawing.js': raw('menus/kit.js'), 'icons.js': raw('war/icons.js'), 'map-maths.js': raw('world/map.js'),
    'world.json': raw('world/world.json'), 'manifest.json': raw('roster/manifest.json'), 'facts.json': Buffer.from(copies()['facts.json']),
    'sprites.json': Buffer.from(raw('roster/sprites.js').toString().trim().replace(/^window\.SPRITES = /, '').replace(/;$/, '') + '\n'),
    'world.png': raw('world/world.png'), 'shell.css': raw('menus/shell.css'), 'ui.css': raw('turf/ui/ui.css'),
  }
  for (const s of STYLES) out[`${s}.css`] = raw(`turf/ui/${s}.css`)
  for (const f of readdirSync(at('look/art/')).filter((x) => x.endsWith('.png') && !x.startsWith('scene-'))) out[`art/${f}`] = raw(`look/art/${f}`)
  for (const f of readdirSync(at('turf/ui/art/')).filter((x) => x.endsWith('.png'))) out[`art/${f}`] = raw(`turf/ui/art/${f}`)
  return out
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  rmSync(DIR, { recursive: true, force: true }); mkdirSync(new URL('art/', DIR), { recursive: true })
  for (const [name, body] of Object.entries(files())) writeFileSync(new URL(name, DIR), body)
  console.log(`${Object.keys(files()).length} files`)
}

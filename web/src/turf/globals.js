// Puts the map, the species and the art where the shared classic scripts look for them. Has to be imported first.
import facts from './shared/facts.json'
import manifest from './shared/manifest.json'
import sprites from './shared/sprites.json'
import world from './shared/world.json'
import worldPng from './shared/world.png'
import { BANNERS } from './banners.js'

const art = import.meta.glob('./shared/art/*.png', { eager: true, query: '?url', import: 'default' })
Object.assign(globalThis, {
  FACTS: facts, MANIFEST: manifest, SPRITES: sprites, WORLD: { ...world, owners: { ...world.owners, ...BANNERS } }, WORLD_PNG: worldPng,
  ART: Object.fromEntries(Object.entries(art).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -4), url])),
})

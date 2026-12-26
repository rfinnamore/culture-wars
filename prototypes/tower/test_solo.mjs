// The solo game must not change when the shared world does: saved solo seasons are replayed from their moves. Usage: node --test prototypes/tower/test_solo.mjs
// If a rule of the solo game changes on purpose: new digest here, new SOLO in build.mjs, and tell Ryan, because it ends running solo seasons.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import '../war/rules.js'
import '../turf/fight.js'
import '../turf/engine.js'
import '../turf/bot.js'
import '../turf/craft-bot.js'
import { RULES } from './build.mjs'

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), 'utf8')), HOMES = ['neon-grid', 'geothermal', 'canopy', 'solar-dunes']
const data = { layout: read('../world/layout.json'), manifest: read('../roster/manifest.json') }, PAL = { species: 'hart', name: 'Moss', nature: 'loyal', parts: '0000' }

test('solo seasons play out exactly as the published ones do', () => {
  const h = createHash('sha256')
  for (let seed = 1; seed <= 24; seed++) {
    const first = seed % 2 === 0, g = globalThis.createTurf(data, seed, HOMES[seed % 4], first ? 'easy' : 'full', { ...RULES, calm: first, ...(first ? { craft: { pal: PAL } } : {}) })
    while (!g.state.over) { globalThis.CraftBot.turn(g, 'me'); g.act('endDay'); h.update(JSON.stringify(g.state)) }
  }
  assert.equal(h.digest('hex').slice(0, 16), '5bde2df1b1b47a81')
})

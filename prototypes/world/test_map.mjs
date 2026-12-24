// Rules the map page must follow. Usage: node --test prototypes/world/test_map.mjs
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import './map.js'

const { decode, fit, outline, pick } = globalThis.WorldMap
const at = (p) => new URL(p, import.meta.url)
const world = JSON.parse(readFileSync(at('world.json'), 'utf8'))
const [W, H] = world.size

test('decode unpacks the runs, row by row', () => {
  assert.deepEqual([...decode([[2, -1], [3, 0], [1, 5]], 3, 2)], [-1, -1, 0, 0, 0, 5])
  const cells = decode(world.cells, W, H)
  assert.equal(cells.length, W * H)
  world.territories.forEach((t, i) => assert.equal(cells[t.at[1] * W + t.at[0]], i, `${t.name} sits on its own land`))
})

test('fit fills the space, and snaps to whole device pixels when that costs little', () => {
  assert.equal(fit(402, 520, 3, 300, 380), 4 / 3, '4.02 device pixels becomes 4')
  assert.equal(fit(620, 760, 1, 300, 380), 2)
  assert.equal(fit(620, 752, 1, 300, 380), 2, 'a hair too tall still snaps, trimming sea')
  assert.equal(fit(375, 493, 2, 300, 380), 1.25, 'snapping to 2 would waste a fifth of a small phone')
  for (const [w, h, d] of [[375, 493, 2], [390, 490, 3], [320, 394, 2], [412, 560, 2.625], [768, 850, 2], [960, 680, 1], [560, 640, 1]]) {
    const s = fit(w, h, d, 300, 380), used = Math.max((s * 300) / w, (s * 380) / h)
    assert.ok(used >= 0.919 && used <= 1.021, `${w}x${h}@${d} uses ${used.toFixed(3)} of the space`)
  }
})

test('outline rings an owner, and never draws a line between two territories they both hold', () => {
  // 6 x 5, sea round the outside; territory 0 on the left two columns of land, 1 on the right two
  const cells = Int8Array.from([-1, -1, -1, -1, -1, -1, -1, 0, 0, 1, 1, -1, -1, 0, 0, 1, 1, -1, -1, 0, 0, 1, 1, -1, -1, -1, -1, -1, -1, -1])
  const rings = (owners) => new Map(outline(cells, 6, 5, owners).map((p) => [p.i, [p.ring, p.owner]]))
  const both = rings(['a', 'a'])
  assert.equal(both.size, 12)
  assert.deepEqual(both.get(14), [2, 'a'])
  assert.deepEqual(both.get(15), [2, 'a'])
  assert.deepEqual(both.get(7), [1, 'a'])
  const split = rings(['a', 'b'])
  assert.deepEqual(split.get(14), [1, 'a'])
  assert.deepEqual(split.get(15), [1, 'b'])
  const half = rings(['a', null])
  assert.equal(half.size, 6, 'wild land gets no ring')
  assert.deepEqual(rings([null, null]).size, 0)
})

test('outline treats the edge of the grid as water', () => {
  const p = outline(Int8Array.from([0, 0, 0, 0, 0, 0, 0, 0, 0]), 3, 3, ['a'])
  assert.equal(p.filter((q) => q.ring === 1).length, 8)
  assert.equal(p.find((q) => q.i === 4).ring, 2)
})

test('pick returns the territory under a tap, and forgives a near miss at the coast', () => {
  const cells = Int8Array.from([0, -1, -1, -1, -1, -1, -1, -1, -1, 1])
  assert.equal(pick(cells, 10, 1, 0, 0), 0)
  assert.equal(pick(cells, 10, 1, 3, 0), 0, 'three pixels out still counts')
  assert.equal(pick(cells, 10, 1, 5.5, 0), 1)
  assert.equal(pick(cells, 10, 1, -2, 0), 0, 'just off the grid counts too')
  assert.equal(pick(cells, 10, 1, -9, 0), -1)
  const real = decode(world.cells, W, H)
  world.territories.forEach((t, i) => assert.equal(pick(real, W, H, t.at[0], t.at[1]), i))
})

test('islands are reached only by the bridges and ferries they are drawn with', () => {
  for (const key of ['kilnmouth', 'lantern-reef']) {
    const t = world.territories.find((o) => o.key === key)
    assert.deepEqual(t.ways, [])
    assert.equal(t.bridges.length, 2)
    assert.ok(t.ferry)
    for (const other of t.bridges) assert.ok(world.territories.find((o) => o.key === other).bridges.includes(key))
  }
})

test('the page is one offline file with nothing loaded from elsewhere', () => {
  assert.ok(existsSync(at('index.html')), 'run node prototypes/world/build.mjs first')
  const html = readFileSync(at('index.html'), 'utf8')
  assert.ok(html.includes('data:image/png;base64,'))
  assert.ok(html.includes('data:font/woff2;base64,'))
  assert.ok(!/(?:src|href)=["'](?!data:|#)/.test(html))
  assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(html))
  for (const t of world.territories) assert.ok(html.includes(t.name))
})

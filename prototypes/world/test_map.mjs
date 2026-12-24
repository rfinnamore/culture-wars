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

test('fit gives the largest scale where every native pixel is a whole number of device pixels', () => {
  assert.equal(fit(375, 543, 2, 160, 236), 2)
  assert.equal(fit(320, 480, 1, 160, 236), 2)
  assert.equal(fit(390, 720, 3, 160, 236), 7 / 3)
  assert.equal(fit(1280, 740, 1, 160, 236), 3)
  assert.equal(fit(100, 100, 1, 160, 236), 1, 'never below one device pixel')
  for (const [w, h, d] of [[375, 543, 2], [412, 700, 2.625], [360, 560, 3]]) {
    const s = fit(w, h, d, 160, 236)
    assert.ok(Math.abs(s * d - Math.round(s * d)) < 1e-9 && s * 160 <= w && s * 236 <= h)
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

test('the page is one offline file with nothing loaded from elsewhere', () => {
  assert.ok(existsSync(at('index.html')), 'run node prototypes/world/build.mjs first')
  const html = readFileSync(at('index.html'), 'utf8')
  assert.ok(html.includes('data:image/png;base64,'))
  assert.ok(html.includes('data:font/woff2;base64,'))
  assert.ok(!/(?:src|href)=["'](?!data:|#)/.test(html))
  assert.ok(!/https?:\/\/(?!www\.w3\.org)/.test(html))
  for (const t of world.territories) assert.ok(html.includes(t.name))
})

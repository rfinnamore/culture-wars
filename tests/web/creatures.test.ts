import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  BIOMES,
  STATS,
  frameColours,
  fullName,
  namesOf,
  natureOf,
  readGenome,
  speciesOf,
  statsOf,
  unpack,
} from '../../web/src/lib/creatures.ts'
import type { Genome } from '../../web/src/lib/creatures.ts'

const manifest = JSON.parse(readFileSync('prototypes/roster/manifest.json', 'utf8'))
const founders = JSON.parse(readFileSync('prototypes/roster/founders.json', 'utf8')).founders as {
  species: string
  parts: string
  mutation: 'none' | 'shiny' | 'albino' | 'glitch'
  nature: string
  note: 0 | 1
  name: string
}[]
const sprites = JSON.parse(readFileSync('web/src/data/sprites.json', 'utf8')) as Record<
  string,
  { v: Record<string, string>; b: Record<string, unknown> }
>

test('statsOf, speciesOf and natureOf match the manifest for all species and natures', () => {
  const speciesKeys = Object.keys(manifest.species)
  assert.equal(speciesKeys.length, 16)
  assert.equal(manifest.natures.length, 12)
  assert.deepEqual(BIOMES, manifest.biomes)
  assert.deepEqual(STATS.map((stat) => stat.key), manifest.stats.map((stat: { key: string }) => stat.key))
  for (const key of speciesKeys) {
    for (const nature of manifest.natures) {
      const genome: Genome = {
        v: 1,
        species: key,
        parts: '0000',
        mutation: 'none',
        nature: nature.key,
        note: 0,
      }
      const expected = manifest.species[key].stats.slice() as number[]
      expected[nature.up] += 1
      expected[nature.down] -= 1
      assert.deepEqual(statsOf(genome), expected, `${key}/${nature.key}`)
      assert.equal(speciesOf(genome).name, manifest.species[key].name)
      assert.equal(natureOf(genome).key, nature.key)
    }
  }
})

test('readGenome rejects malformed input and never throws', () => {
  const good: Genome = { v: 1, species: 'hart', parts: '0000', mutation: 'none', nature: 'stoic', note: 0 }
  const { note: _note, ...short } = good
  void _note
  const bad: unknown[] = [
    null, undefined, 'x', 7, true, [], {}, [good], short,
    { ...good, extra: 1 },
    { ...good, v: 2 }, { ...good, v: '1' }, { ...good, v: null },
    { ...good, species: 'dragon' }, { ...good, species: null }, { ...good, species: ['hart'] },
    { ...good, nature: 'greedy' }, { ...good, nature: null }, { ...good, nature: ['stoic'] },
    { ...good, note: 2 }, { ...good, note: 0.5 }, { ...good, note: '0' }, { ...good, note: null },
    { ...good, parts: '0002' }, { ...good, parts: '000' }, { ...good, parts: '00000' }, { ...good, parts: '0000\n' },
    { ...good, parts: 0 }, { ...good, parts: null }, { ...good, parts: 'glitch' },
    { ...good, mutation: 'void' }, { ...good, mutation: 'void', parts: 'void' }, { ...good, mutation: null },
    { ...good, mutation: 'glitch' }, { ...good, mutation: 'glitch', parts: 'glitch' },
    { ...good, species: 'omen', mutation: 'glitch' },
  ]
  for (const value of bad) {
    assert.equal(readGenome(value), null, JSON.stringify(value))
  }
  const throwing = new Proxy(good, {
    ownKeys() {
      throw new Error('boom')
    },
  })
  assert.doesNotThrow(() => readGenome(throwing))
  assert.equal(readGenome(throwing), null)
  assert.deepEqual(readGenome(good), good)
  assert.deepEqual(
    readGenome({ ...good, species: 'omen', mutation: 'glitch', parts: 'glitch' }),
    { ...good, species: 'omen', mutation: 'glitch', parts: 'glitch' },
  )
  assert.deepEqual(readGenome({ ...good, mutation: 'shiny', parts: '1011', note: 1 }), {
    ...good,
    mutation: 'shiny',
    parts: '1011',
    note: 1,
  })
})

test('every founder sprite unpacks to a 48 x 48 grid of coloured cells', () => {
  for (const key of Object.keys(manifest.species)) {
    assert.ok(sprites[key]?.v?.['0000'], `missing plain sprite for ${key}`)
    const expected = new Set(['0000', ...founders.filter((f) => f.species === key).map((f) => f.parts)])
    assert.deepEqual(new Set(Object.keys(sprites[key].v)), expected, `parts for ${key}`)
  }
  for (const founder of founders) {
    const set = sprites[founder.species]
    assert.ok(set, `missing sprite species ${founder.species}`)
    const code = set.v[founder.parts]
    assert.equal(typeof code, 'string', `${founder.species}/${founder.parts}`)
    const cells = [...unpack(code)]
    assert.equal(cells.length, 48 * 48, `${founder.name}: cell count`)
    assert.ok(!/[0-9]/.test(cells.join('')), `${founder.name}: unpack left a count`)
    const genome = readGenome({
      v: 1,
      species: founder.species,
      parts: founder.parts,
      mutation: founder.mutation,
      nature: founder.nature,
      note: founder.note,
    })
    if (!genome) throw new Error(`${founder.name}: genome is unreadable`)
    const colours = frameColours(genome)
    for (const letter of new Set(cells)) {
      if (letter === '.') continue
      assert.ok(colours[letter], `${founder.species}/${founder.parts}: no colour for ${letter}`)
    }
  }
})

test('data files contain no old card slug or name from the seed migration', () => {
  const seed = readFileSync('supabase/migrations/20261223000400_seed_cards.sql', 'utf8')
  const oldCards = [...seed.matchAll(/\('card', '(\w+)', '([^']+)', '((?:''|[^'])+)', '(\w+)', (\d+)/g)].map(
    (match) => ({ slug: match[2], name: match[3].replaceAll("''", "'") }),
  )
  assert.equal(oldCards.length, 68)
  for (const file of ['web/src/data/creatures.json', 'web/src/data/sprites.json']) {
    const text = readFileSync(file, 'utf8')
    for (const card of oldCards) {
      for (const value of [card.slug, card.name]) {
        assert.ok(!text.includes(JSON.stringify(value)), `${file} contains ${value}`)
      }
    }
  }
})

test('the species leads, and an unreadable creature still has a name', () => {
  for (const f of founders) {
    const card = { name: f.name, genome: { v: 1, species: f.species, parts: f.parts, mutation: f.mutation, nature: f.nature, note: f.note } }
    assert.deepEqual(namesOf(card), { lead: manifest.species[f.species].name, given: f.name })
    assert.equal(fullName(card), `${manifest.species[f.species].name} “${f.name}”`)
  }
  assert.deepEqual(namesOf({ name: 'Altar Light', genome: { v: 2 } }), { lead: 'Altar Light', given: null })
  assert.equal(fullName({ name: 'Altar Light', genome: null }), 'Altar Light')
})

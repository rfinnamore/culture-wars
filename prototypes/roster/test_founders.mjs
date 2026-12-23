import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');
const read = (p) => readFileSync(join(root, p), 'utf8');
const unquote = (s) => s.replace(/''/g, "'").replace(/\\'/g, "'");

const cardsSql = read('supabase/migrations/20261223000400_seed_cards.sql');
const hubsSql = read('supabase/migrations/20261223000300_seed_hubs.sql');
const mapSql = read('supabase/migrations/20261224000300_seed_map.sql');
const habitats = JSON.parse(read('prototypes/roster/habitats.json'));
const manifest = JSON.parse(read('prototypes/roster/manifest.json'));
const rawOut = readFileSync(join(here, 'founders.json'), 'utf8');
const data = JSON.parse(rawOut);

// --- parse seed inputs independently ---
const cards = [];
for (const m of cardsSql.matchAll(
  /\(\s*'card'\s*,\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*'((?:\\.|''|[^'])*)'\s*,\s*'([^']*)'\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/g,
)) {
  cards.push({
    market: m[1],
    slug: m[2],
    name: unquote(m[3]),
    rarity: m[4],
    basePrice: Number(m[5]),
    listPrice: Number(m[6]),
  });
}
assert.equal(cards.length, 68, 'seed has 68 cards');

const hubBase = new Map();
for (const m of hubsSql.matchAll(
  /\(\s*'hub'\s*,\s*'([^']+)'\s*,\s*'((?:\\.|''|[^'])*)'\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/g,
)) {
  hubBase.set(m[1], { slug: m[1], name: unquote(m[2]), basePrice: Number(m[3]) });
}
assert.equal(hubBase.size, 12, 'seed_hubs has 12 hubs');

const updateStart = mapSql.indexOf('from (values');
const insertStart = mapSql.indexOf('insert into public.assets', updateStart);
const edgeStart = mapSql.indexOf('insert into public.hub_edges', insertStart);
const updatePart = mapSql.slice(updateStart, insertStart);
const insertPart = mapSql.slice(insertStart, edgeStart);
const edgePart = mapSql.slice(edgeStart);

const mapCoords = new Map();
for (const m of updatePart.matchAll(
  /\(\s*'([^']+)'\s*,\s*'([A-Z]{2})'\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/g,
)) {
  mapCoords.set(m[1], { country: m[2], lat: Number(m[3]), lon: Number(m[4]) });
}
assert.equal(mapCoords.size, 12, 'map updates 12 hubs');

const mapInserts = [];
for (const m of insertPart.matchAll(
  /\(\s*'([^']+)'\s*,\s*'((?:\\.|''|[^'])*)'\s*,\s*(\d+)\s*,\s*'([A-Z]{2})'\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/g,
)) {
  mapInserts.push({
    slug: m[1],
    name: unquote(m[2]),
    basePrice: Number(m[3]),
    country: m[4],
    lat: Number(m[5]),
    lon: Number(m[6]),
  });
}
assert.equal(mapInserts.length, 28, 'map inserts 28 hubs');

const seedEdges = [];
for (const m of edgePart.matchAll(/\(\s*'([^']+)'\s*,\s*'([^']+)'\s*\)/g)) {
  seedEdges.push([m[1], m[2]]);
}
assert.equal(seedEdges.length, 80, 'seed has 80 edges');

// --- shape and counts ---
assert.deepEqual(Object.keys(data).sort(), ['edges', 'founders', 'hubs']);
const { founders, hubs, edges } = data;
assert.equal(founders.length, 68, '68 founders');
assert.equal(hubs.length, 40, '40 hubs');
assert.equal(edges.length, 80, '80 edges');

const poolExpected = {
  politicians: 10,
  celebrities: 8,
  athletes: 8,
  countries: 10,
  parties: 8,
  religions: 8,
  memes: 8,
  eras: 8,
};
const poolCounts = {};
for (const f of founders) poolCounts[f.pool] = (poolCounts[f.pool] || 0) + 1;
assert.deepEqual(poolCounts, poolExpected, 'pool counts');

const POOLS = {
  'neon-grid': { dawn: 'politicians', dusk: 'celebrities' },
  canopy: { dawn: 'countries', dusk: 'athletes' },
  geothermal: { dawn: 'memes', dusk: 'eras' },
  'solar-dunes': { dawn: 'parties', dusk: 'religions' },
};
const speciesKeys = Object.keys(manifest.species);
const biomeSpecies = {};
for (const biome of Object.keys(POOLS)) {
  biomeSpecies[biome] = speciesKeys.filter((k) => manifest.species[k].biome === biome);
  assert.equal(biomeSpecies[biome].length, 4, `biome ${biome} has 4 species`);
}

const byNode = new Map();
const names = new Set();
const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const sortPool = (market) =>
  cards.filter((c) => c.market === market).sort((a, b) => b.basePrice - a.basePrice || byCodePoint(a.slug, b.slug));
const placeOfCard = new Map();
const cardByNode = new Map();
for (const market of Object.keys(poolExpected)) {
  sortPool(market).forEach((c, i) => {
    placeOfCard.set(c.slug, i + 1);
    cardByNode.set(`${market}\0${i + 1}`, c);
  });
}
const cardFor = (f) => cardByNode.get(`${f.pool}\0${f.place}`);
for (const f of founders) {
  assert.deepEqual(Object.keys(f).sort(), [
    'basePrice',
    'biome',
    'exchange',
    'mutation',
    'name',
    'nature',
    'note',
    'parts',
    'place',
    'pool',
    'rarity',
    'species',
    'stats',
  ]);
  assert.equal(Number.isInteger(f.place) && f.place >= 1, true, `positive integer place for ${f.pool}`);
  const key = `${f.pool}\0${f.place}`;
  assert.ok(!byNode.has(key), `duplicate pool/place ${f.pool} ${f.place}`);
  byNode.set(key, f);
  assert.ok(!names.has(f.name), `duplicate founder name ${f.name}`);
  names.add(f.name);
}
assert.equal(byNode.size, cards.length, 'one founder per seed card');
for (const c of cards) {
  const place = placeOfCard.get(c.slug);
  const f = byNode.get(`${c.market}\0${place}`);
  assert.ok(f, `missing founder for ${c.market} place ${place}`);
  const label = `${c.market} ${place}`;
  assert.equal(f.pool, c.market, `pool copied for ${label}`);
  assert.equal(f.rarity, c.rarity, `rarity copied for ${label}`);
  assert.equal(f.basePrice, c.basePrice, `basePrice copied for ${label}`);
  const biome = Object.keys(POOLS).find((b) => POOLS[b].dawn === c.market || POOLS[b].dusk === c.market);
  assert.equal(f.biome, biome, `biome for ${label}`);
  const exchange = POOLS[biome].dawn === c.market ? 'dawn' : 'dusk';
  assert.equal(f.exchange, exchange, `exchange for ${label}`);
  assert.ok(manifest.species[f.species], `known species ${f.species}`);
  assert.equal(manifest.species[f.species].biome, biome, `species biome for ${label}`);
}

// --- rule 2: neutral assignment ---
for (const [biome, pools] of Object.entries(POOLS)) {
  const order = biomeSpecies[biome];
  const dawn = sortPool(pools.dawn);
  const dusk = sortPool(pools.dusk);
  const expected = [];
  if (biome === 'solar-dunes') {
    const dawnSpecies = ['ammit', 'ares'];
    const duskSpecies = ['sphinx', 'sirocco'];
    dawn.forEach((c, i) => expected.push([`${c.market}\0${placeOfCard.get(c.slug)}`, dawnSpecies[i % 2]]));
    dusk.forEach((c, i) => expected.push([`${c.market}\0${placeOfCard.get(c.slug)}`, duskSpecies[i % 2]]));
  } else {
    let n = 0;
    for (const c of dawn) {
      expected.push([`${c.market}\0${placeOfCard.get(c.slug)}`, order[n % order.length]]);
      n += 1;
    }
    for (const c of dusk) {
      expected.push([`${c.market}\0${placeOfCard.get(c.slug)}`, order[n % order.length]]);
      n += 1;
    }
  }
  for (const [key, species] of expected) {
    assert.equal(byNode.get(key).species, species, `species assignment for ${key}`);
  }
}

// --- rule 3: species names in order across dawn then dusk ---
const bySpecies = new Map(speciesKeys.map((k) => [k, []]));
for (const f of founders) bySpecies.get(f.species).push(f);

for (const [biome, pools] of Object.entries(POOLS)) {
  const dawn = sortPool(pools.dawn);
  const dusk = sortPool(pools.dusk);
  for (const key of biomeSpecies[biome]) {
    const ordered = [...dawn, ...dusk]
      .map((c) => byNode.get(`${c.market}\0${placeOfCard.get(c.slug)}`))
      .filter((f) => f.species === key);
    const sp = manifest.species[key];
    assert.equal(ordered.length, bySpecies.get(key).length);
    ordered.forEach((f, i) => {
      assert.equal(f.name, sp.names[i], `name order for ${key} index ${i}`);
    });
    assert.ok(ordered.length <= sp.names.length, `not out of species names for ${key}`);
  }
}
assert.equal(new Set(founders.map((f) => f.name)).size, 68, '68 unique names');

// --- rule 4 and stats ---
const natureByKey = new Map(manifest.natures.map((n) => [n.key, n]));
const natureCounts = {};
for (const n of manifest.natures) natureCounts[n.key] = 0;
for (const f of founders) {
  const nat = natureByKey.get(f.nature);
  assert.ok(nat, `known nature ${f.nature}`);
  natureCounts[f.nature] += 1;
  const sp = manifest.species[f.species];
  const expectedStats = sp.stats.slice();
  expectedStats[nat.up] += 1;
  expectedStats[nat.down] -= 1;
  assert.deepEqual(f.stats, expectedStats, `stats for ${f.pool} ${f.place}`);
  assert.equal(f.stats.reduce((a, b) => a + b, 0), 24, `stats total 24 for ${f.pool} ${f.place}`);
  assert.equal(f.stats.length, 4);
  for (const v of f.stats) assert.equal(Number.isInteger(v), true);
}
for (const key of speciesKeys) {
  const natures = bySpecies.get(key).map((f) => f.nature);
  assert.equal(new Set(natures).size, natures.length, `distinct natures within ${key}`);
}
for (const [key, count] of Object.entries(natureCounts)) {
  assert.ok(count === 5 || count === 6, `nature ${key} used 5 or 6 times, got ${count}`);
}
assert.equal(Object.values(natureCounts).reduce((a, b) => a + b, 0), 68);

// --- rule 5: parts ---
const ones = [0, 0, 0, 0];
let digitFounders = 0;
let glitchParts = 0;
for (const f of founders) {
  if (f.mutation === 'glitch') {
    assert.equal(f.parts, 'glitch', `glitch parts for ${f.pool} ${f.place}`);
    glitchParts += 1;
    continue;
  }
  assert.equal(typeof f.parts, 'string');
  assert.match(f.parts, /^[01]{4}$/, `parts format for ${f.pool} ${f.place}`);
  digitFounders += 1;
  for (let i = 0; i < 4; i++) if (f.parts[i] === '1') ones[i] += 1;
}
assert.equal(glitchParts, 2, 'two glitch founders use the fixed glitch parts');
assert.equal(digitFounders, 66, 'the other 66 founders use four-digit parts');
for (const key of speciesKeys) {
  const list = bySpecies.get(key).filter((f) => f.parts !== 'glitch');
  for (let i = 0; i < list.length; i++) {
    for (let j = i + 1; j < list.length; j++) {
      assert.notEqual(list[i].parts, list[j].parts, `parts unique in ${key}`);
      let diff = 0;
      for (let p = 0; p < 4; p++) if (list[i].parts[p] !== list[j].parts[p]) diff += 1;
      assert.ok(diff >= 2, `parts distance >=2 in ${key}: ${list[i].parts} vs ${list[j].parts}`);
    }
  }
}
for (let p = 0; p < 4; p++) {
  const ratio = ones[p] / digitFounders;
  assert.ok(ratio >= 0.4 && ratio <= 0.6, `part digit ${p} ones ratio ${ratio}`);
}

// --- rule 6: mutations ---
const mutationCounts = { none: 0, shiny: 0, albino: 0, glitch: 0 };
for (const f of founders) {
  assert.ok(Object.hasOwn(mutationCounts, f.mutation), `known mutation ${f.mutation}`);
  mutationCounts[f.mutation] += 1;
  if (f.mutation !== 'none') {
    assert.ok(!manifest.species[f.species].noCorruption, `no corruption mutation on ${f.species}`);
  }
}
assert.deepEqual(mutationCounts, { none: 60, shiny: 4, albino: 2, glitch: 2 });
for (const f of founders.filter((x) => x.pool === 'religions')) {
  assert.equal(f.mutation, 'none', `religions founder stays plain at place ${f.place}`);
}

const mutated = founders.filter((f) => f.mutation !== 'none');
const speciesOf = (mutation, species) => mutated.filter((f) => f.mutation === mutation && f.species === species);
const shinySpecies = [...new Set(mutated.filter((f) => f.mutation === 'shiny').map((f) => f.species))].sort();
assert.deepEqual(shinySpecies, ['ares', 'kraken', 'lerna', 'talaria']);
const albinoSpecies = [...new Set(mutated.filter((f) => f.mutation === 'albino').map((f) => f.species))].sort();
assert.deepEqual(albinoSpecies, ['ammit', 'mandrake']);
const glitchSpecies = [...new Set(mutated.filter((f) => f.mutation === 'glitch').map((f) => f.species))].sort();
assert.deepEqual(glitchSpecies, ['filament', 'omen']);
assert.equal(speciesOf('glitch', 'omen').length, 1);
assert.equal(speciesOf('glitch', 'filament').length, 1);
assert.equal(speciesOf('shiny', 'talaria').length, 1);
assert.equal(speciesOf('shiny', 'lerna').length, 1);
assert.equal(speciesOf('shiny', 'kraken').length, 1);
assert.equal(speciesOf('shiny', 'ares').length, 1);
assert.equal(speciesOf('albino', 'mandrake').length, 1);
assert.equal(speciesOf('albino', 'ammit').length, 1);
assert.equal(mutated.length, 8, 'each mutation on a distinct founder');

const omenGlitch = speciesOf('glitch', 'omen')[0];
const filamentGlitch = speciesOf('glitch', 'filament')[0];
assert.notEqual(omenGlitch.pool, filamentGlitch.pool, 'glitches in different pools');

const lowest = (species, predicate = () => true) =>
  bySpecies
    .get(species)
    .filter(predicate)
    .sort((a, b) => a.basePrice - b.basePrice || byCodePoint(cardFor(a).slug, cardFor(b).slug))[0];

assert.equal(omenGlitch, lowest('omen'));
assert.equal(filamentGlitch, lowest('filament', (f) => f.pool !== omenGlitch.pool));
for (const f of mutated) {
  if (f.species === 'omen' || f.species === 'filament') continue;
  assert.equal(f, lowest(f.species), `lowest-priced founder for ${f.species}`);
}

// --- rule 7: notes alternate within a species ---
for (const key of speciesKeys) {
  const list = bySpecies.get(key);
  for (const f of list) assert.ok(f.note === 0 || f.note === 1, `note 0/1 for ${f.pool} ${f.place}`);
  for (let i = 1; i < list.length; i++) {
    assert.notEqual(list[i].note, list[i - 1].note, `note alternates in ${key}`);
  }
}

// --- hubs ---
const hubSlugs = new Set();
const biomeHubCounts = {};
for (const h of hubs) {
  assert.deepEqual(Object.keys(h).sort(), [
    'basePrice',
    'biome',
    'country',
    'lat',
    'lon',
    'name',
    'rent',
    'slug',
  ]);
  assert.ok(!hubSlugs.has(h.slug), `duplicate hub ${h.slug}`);
  hubSlugs.add(h.slug);
  assert.ok(Object.hasOwn(habitats, h.slug), `habitat exists for ${h.slug}`);
  assert.equal(h.biome, habitats[h.slug], `hub biome ${h.slug}`);
  biomeHubCounts[h.biome] = (biomeHubCounts[h.biome] || 0) + 1;
  if (hubBase.has(h.slug)) {
    const base = hubBase.get(h.slug);
    const c = mapCoords.get(h.slug);
    assert.equal(h.name, base.name);
    assert.equal(h.basePrice, base.basePrice);
    assert.equal(h.country, c.country);
    assert.equal(h.lat, c.lat);
    assert.equal(h.lon, c.lon);
  } else {
    const ins = mapInserts.find((x) => x.slug === h.slug);
    assert.ok(ins, `hub ${h.slug} comes from seed`);
    assert.equal(h.name, ins.name);
    assert.equal(h.basePrice, ins.basePrice);
    assert.equal(h.country, ins.country);
    assert.equal(h.lat, ins.lat);
    assert.equal(h.lon, ins.lon);
  }
  assert.equal(h.rent, h.basePrice / 10, `rent is basePrice/10 for ${h.slug}`);
}
assert.equal(hubSlugs.size, 40);
assert.equal(hubSlugs.size, hubBase.size + mapInserts.length);
assert.deepEqual(biomeHubCounts, {
  'neon-grid': 10,
  canopy: 10,
  geothermal: 10,
  'solar-dunes': 10,
});

// --- edges ---
const seenEdges = new Set();
for (const e of edges) {
  assert.ok(Array.isArray(e) && e.length === 2, 'edge is a pair');
  assert.ok(hubSlugs.has(e[0]), `edge hub exists ${e[0]}`);
  assert.ok(hubSlugs.has(e[1]), `edge hub exists ${e[1]}`);
  assert.notEqual(e[0], e[1]);
  const key = [...e].sort().join('|');
  assert.ok(!seenEdges.has(key), `duplicate edge ${key}`);
  seenEdges.add(key);
}
assert.deepEqual(edges, seedEdges, 'edges match seed map');

// --- deterministic bytes across runs ---
const before = readFileSync(join(here, 'founders.json'));
const run = spawnSync(process.execPath, [join(here, 'founders.mjs')], {
  cwd: root,
  encoding: 'utf8',
});
assert.equal(run.status, 0, `generator rerun failed: ${run.stderr}`);
const after = readFileSync(join(here, 'founders.json'));
assert.ok(before.equals(after), 'two runs produce identical bytes');

// --- no seed card identity leaks into generated output ---
const generated = [
  join(here, 'founders.json'),
  join(root, 'prototypes', 'menus', 'index.html'),
  join(root, 'prototypes', 'showdown', 'index.html'),
];
for (const file of generated) {
  const text = readFileSync(file, 'utf8');
  for (const c of cards) {
    assert.equal(text.includes(JSON.stringify(c.slug)), false, `${file} contains a quoted old card slug`);
    assert.equal(text.includes(`'${c.slug}'`), false, `${file} contains a quoted old card slug`);
    assert.equal(text.includes(JSON.stringify(c.name)), false, `${file} contains a quoted old card name`);
    assert.equal(text.includes(`'${c.name}'`), false, `${file} contains a quoted old card name`);
    if (c.name.length >= 4) {
      assert.equal(text.includes(c.name), false, `${file} contains an old card name`);
    }
  }
}

console.log('founders tests passed');

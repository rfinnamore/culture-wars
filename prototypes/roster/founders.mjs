import { chmodSync, existsSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative, resolve } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..', '..');

const read = (p) => readFileSync(join(root, p), 'utf8');
const unquote = (s) => s.replace(/''/g, "'").replace(/\\'/g, "'");

const cardsSql = read('supabase/migrations/20261223000400_seed_cards.sql');
const hubsSql = read('supabase/migrations/20261223000300_seed_hubs.sql');
const mapSql = read('supabase/migrations/20261224000300_seed_map.sql');
const habitats = JSON.parse(read('prototypes/roster/habitats.json'));
const manifest = JSON.parse(read('prototypes/roster/manifest.json'));

function parseCards(sql) {
  const out = [];
  const re = /\(\s*'card'\s*,\s*'([^']*)'\s*,\s*'([^']*)'\s*,\s*'((?:\\.|''|[^'])*)'\s*,\s*'([^']*)'\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/g;
  for (const m of sql.matchAll(re)) {
    out.push({
      market: m[1],
      slug: m[2],
      name: unquote(m[3]),
      rarity: m[4],
      basePrice: Number(m[5]),
      listPrice: Number(m[6]),
    });
  }
  return out;
}

function parseHubs(sql) {
  const out = new Map();
  const re = /\(\s*'hub'\s*,\s*'([^']+)'\s*,\s*'((?:\\.|''|[^'])*)'\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)/g;
  for (const m of sql.matchAll(re)) {
    out.set(m[1], {
      slug: m[1],
      name: unquote(m[2]),
      basePrice: Number(m[3]),
    });
  }
  return out;
}

function parseMap(sql) {
  const coords = new Map();
  const inserts = [];
  const edges = [];

  const updateStart = sql.indexOf('from (values');
  if (updateStart < 0) throw new Error('seed map: coordinates update section not found');
  const insertStart = sql.indexOf('insert into public.assets', updateStart);
  if (insertStart < 0) throw new Error('seed map: assets insert section not found');
  const edgeStart = sql.indexOf('insert into public.hub_edges', insertStart);
  if (edgeStart < 0) throw new Error('seed map: hub_edges insert section not found');
  const updatePart = sql.slice(updateStart, insertStart);
  const insertPart = sql.slice(insertStart, edgeStart);
  const edgePart = sql.slice(edgeStart);

  const coordRe = /\(\s*'([^']+)'\s*,\s*'([A-Z]{2})'\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/g;
  for (const m of updatePart.matchAll(coordRe)) {
    coords.set(m[1], { country: m[2], lat: Number(m[3]), lon: Number(m[4]) });
  }

  const insertRe = /\(\s*'([^']+)'\s*,\s*'((?:\\.|''|[^'])*)'\s*,\s*(\d+)\s*,\s*'([A-Z]{2})'\s*,\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)/g;
  for (const m of insertPart.matchAll(insertRe)) {
    inserts.push({
      slug: m[1],
      name: unquote(m[2]),
      basePrice: Number(m[3]),
      country: m[4],
      lat: Number(m[5]),
      lon: Number(m[6]),
    });
  }

  const edgeRe = /\(\s*'([^']+)'\s*,\s*'([^']+)'\s*\)/g;
  for (const m of edgePart.matchAll(edgeRe)) {
    edges.push([m[1], m[2]]);
  }

  return { coords, inserts, edges };
}

const cards = parseCards(cardsSql);
const hubBase = parseHubs(hubsSql);
const { coords, inserts, edges } = parseMap(mapSql);

const check = (condition, message) => {
  if (!condition) throw new Error(message);
};

check(cards.length === 68, `seed_cards: expected 68 cards, found ${cards.length}`);
check(hubBase.size === 12, `seed_hubs: expected 12 hubs, found ${hubBase.size}`);
check(coords.size === 12, `seed map: expected 12 coordinate updates, found ${coords.size}`);
check(inserts.length === 28, `seed map: expected 28 asset inserts, found ${inserts.length}`);
check(edges.length === 80, `seed map: expected 80 hub edges, found ${edges.length}`);

// Biome pools: dawn pool first, dusk pool second, and the biome's species in
// manifest order.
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
}

const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const sortPool = (market) =>
  cards
    .filter((c) => c.market === market)
    .sort((a, b) => b.basePrice - a.basePrice || byCodePoint(a.slug, b.slug));

const placeInPool = new Map();
for (const market of Object.keys(POOLS).flatMap((biome) => [POOLS[biome].dawn, POOLS[biome].dusk])) {
  sortPool(market).forEach((card, i) => placeInPool.set(card.slug, i + 1));
}

// Solar Dunes alternates two species per exchange; other biomes keep the walk.
const SOLAR_SPECIES = {
  parties: ['ammit', 'ares'],
  religions: ['sphinx', 'sirocco'],
};

const founders = [];
const bySpecies = new Map();
for (const key of speciesKeys) bySpecies.set(key, []);

for (const [biome, pools] of Object.entries(POOLS)) {
  const order = biomeSpecies[biome];
  const dawn = sortPool(pools.dawn);
  const dusk = sortPool(pools.dusk);

  const take = (card, exchange, species) => {
    const sp = manifest.species[species];
    const f = {
      oldSlug: card.slug,
      place: placeInPool.get(card.slug),
      pool: card.market,
      exchange,
      biome,
      species,
      name: '',
      rarity: card.rarity,
      basePrice: card.basePrice,
      nature: '',
      parts: '',
      mutation: 'none',
      note: 0,
      stats: [...sp.stats],
    };
    bySpecies.get(species).push(f);
    founders.push(f);
  };

  if (biome === 'solar-dunes') {
    dawn.forEach((card, i) => take(card, 'dawn', SOLAR_SPECIES[pools.dawn][i % 2]));
    dusk.forEach((card, i) => take(card, 'dusk', SOLAR_SPECIES[pools.dusk][i % 2]));
  } else {
    let cursor = 0; // dawn starts at species 0
    for (const card of dawn) {
      take(card, 'dawn', order[cursor % order.length]);
      cursor += 1;
    }
    // cursor naturally continues where dawn stopped
    for (const card of dusk) {
      take(card, 'dusk', order[cursor % order.length]);
      cursor += 1;
    }
  }
}

check(founders.length === 68, `founders: expected 68, got ${founders.length}`);
const cardSlugs = new Set(cards.map((c) => c.slug));
check(cardSlugs.size === 68, `seed_cards: expected 68 unique slugs, got ${cardSlugs.size}`);
const seenSlugs = new Set();
for (const f of founders) {
  check(!seenSlugs.has(f.oldSlug), 'duplicate founder seed card');
  seenSlugs.add(f.oldSlug);
  check(cardSlugs.has(f.oldSlug), 'founder has no seed card');
}
for (const c of cards) {
  const count = founders.filter((f) => f.oldSlug === c.slug).length;
  check(count === 1, 'seed card assigned to wrong number of founders (expected 1)');
}
const solarCounts = {};
for (const f of founders.filter((x) => x.biome === 'solar-dunes')) {
  solarCounts[f.species] = (solarCounts[f.species] || 0) + 1;
}
for (const species of ['ammit', 'ares', 'sphinx', 'sirocco']) {
  check(solarCounts[species] === 4, `solar-dunes ${species}: expected 4 founders`);
}

const POOL_COUNTS = {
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
for (const [pool, count] of Object.entries(POOL_COUNTS)) {
  check(poolCounts[pool] === count, `pool ${pool}: expected ${count} founders, got ${poolCounts[pool] ?? 0}`);
}
for (const pool of Object.keys(poolCounts)) {
  check(pool in POOL_COUNTS, `unexpected pool ${pool}`);
}

// Names in species order across dawn then dusk.
for (const key of speciesKeys) {
  const sp = manifest.species[key];
  const list = bySpecies.get(key);
  if (list.length > sp.names.length) {
    throw new Error(`species ${key} needs ${list.length} names, has ${sp.names.length}`);
  }
  list.forEach((f, i) => {
    f.name = sp.names[i];
  });
}

// Natures: cycle the 12 natures across species in manifest order, founders in
// species/name order. Each species has at most 5 founders, so all differ.
const natures = manifest.natures;
let natureCursor = 0;
for (const key of speciesKeys) {
  for (const f of bySpecies.get(key)) {
    const nat = natures[natureCursor % natures.length];
    natureCursor += 1;
    f.nature = nat.key;
    f.stats = manifest.species[key].stats.slice();
    f.stats[nat.up] += 1;
    f.stats[nat.down] -= 1;
  }
}

// Parts: even-parity binary code, offset every second species so global bit
// counts stay near 50%. Any two distinct even-parity words differ by >= 2 bits.
const EVEN_CODES = ['0000', '0011', '0101', '0110', '1001', '1010', '1100', '1111'];
speciesKeys.forEach((key, speciesIndex) => {
  const list = bySpecies.get(key);
  const offset = speciesIndex % 2 === 1 ? 4 : 0;
  list.forEach((f, i) => {
    f.parts = EVEN_CODES[(offset + i) % EVEN_CODES.length];
  });
});

// Notes alternate within a species, starting at 0.
for (const key of speciesKeys) {
  bySpecies.get(key).forEach((f, i) => {
    f.note = i % 2;
  });
}

// Mutations: lowest-priced founder of each species, tie-break slug.
function lowestFounder(species, excludePool) {
  return bySpecies
    .get(species)
    .filter((f) => f.mutation === 'none' && (excludePool === undefined || f.pool !== excludePool))
    .sort((a, b) => a.basePrice - b.basePrice || byCodePoint(a.oldSlug, b.oldSlug))[0];
}

const omenGlitch = lowestFounder('omen');
if (!omenGlitch) throw new Error('no omen founder for glitch');
omenGlitch.mutation = 'glitch';
omenGlitch.parts = 'glitch';

const filamentGlitch = lowestFounder('filament', omenGlitch.pool);
if (!filamentGlitch) throw new Error('no filament founder outside omen pool');
filamentGlitch.mutation = 'glitch';
filamentGlitch.parts = 'glitch';

for (const species of ['talaria', 'lerna', 'kraken', 'ares']) {
  const f = lowestFounder(species);
  if (!f) throw new Error(`no founder for shiny ${species}`);
  f.mutation = 'shiny';
}
for (const species of ['mandrake', 'ammit']) {
  const f = lowestFounder(species);
  if (!f) throw new Error(`no founder for albino ${species}`);
  f.mutation = 'albino';
}
for (const f of founders) {
  if (f.pool === 'religions' && f.mutation !== 'none') {
    throw new Error('religions pool must contain only unmutated founders');
  }
}

// Safety: mutations never land on noCorruption species.
for (const f of founders) {
  if (f.mutation !== 'none' && manifest.species[f.species].noCorruption) {
    throw new Error(`mutation on noCorruption species ${f.species}`);
  }
}

// Hubs: first 12 from seed_hubs with map coordinates, then 28 from the map.
const hubs = [];
for (const [slug, base] of hubBase) {
  const c = coords.get(slug);
  if (!c) throw new Error(`missing coordinates for hub ${slug}`);
  hubs.push({
    slug,
    name: base.name,
    country: c.country,
    lat: c.lat,
    lon: c.lon,
    basePrice: base.basePrice,
    rent: Math.floor(base.basePrice / 10),
    biome: habitats[slug],
  });
}
for (const h of inserts) {
  hubs.push({
    slug: h.slug,
    name: h.name,
    country: h.country,
    lat: h.lat,
    lon: h.lon,
    basePrice: h.basePrice,
    rent: Math.floor(h.basePrice / 10),
    biome: habitats[h.slug],
  });
}

for (const h of hubs) {
  if (!h.biome) throw new Error(`missing biome for hub ${h.slug}`);
}

check(hubs.length === 40, `hubs: expected 40, got ${hubs.length}`);
const hubSlugs = new Set(hubs.map((h) => h.slug));
check(hubSlugs.size === 40, `hubs: expected 40 unique slugs, got ${hubSlugs.size}`);
const HABITATS = ['neon-grid', 'canopy', 'geothermal', 'solar-dunes'];
check(
  HABITATS.every((biome) => biome in manifest.biomes) && Object.keys(manifest.biomes).length === 4,
  `manifest biomes: expected the four known keys ${HABITATS.join(', ')}`,
);
for (const [slug, biome] of Object.entries(habitats)) {
  check(HABITATS.includes(biome), `habitat ${slug}: unknown biome ${biome}`);
}
const habitatCounts = {};
for (const h of hubs) {
  check(HABITATS.includes(h.biome), `hub ${h.slug}: unknown biome ${h.biome}`);
  habitatCounts[h.biome] = (habitatCounts[h.biome] || 0) + 1;
}
for (const biome of HABITATS) {
  check(habitatCounts[biome] === 10, `habitat ${biome}: expected 10 hubs, got ${habitatCounts[biome] ?? 0}`);
}
const habitatSlugs = new Set(Object.keys(habitats));
check(
  habitatSlugs.size === hubSlugs.size && [...habitatSlugs].every((slug) => hubSlugs.has(slug)),
  'habitat slugs must equal hub slugs',
);

const cardBySlug = new Map(cards.map((c) => [c.slug, c]));
const pairs = founders.map((f) => {
  const card = cardBySlug.get(f.oldSlug);
  return {
    oldSlug: f.oldSlug,
    oldName: card.name,
    pool: f.pool,
    place: f.place,
    name: f.name,
    species: f.species,
    biome: f.biome,
    exchange: f.exchange,
  };
});

const cwPairs = process.env.CW_PAIRS;
if (cwPairs) {
  const repo = realpathSync(root);
  const abs = resolve(cwPairs);
  let existing = abs;
  while (!existsSync(existing) && dirname(existing) !== existing) existing = dirname(existing);
  const target = resolve(realpathSync(existing), relative(existing, abs));
  if (target === repo || target.startsWith(repo + '/')) {
    throw new Error('CW_PAIRS path must be outside the repository');
  }
  writeFileSync(abs, JSON.stringify(pairs, null, 2) + '\n', { mode: 0o600 });
  chmodSync(abs, 0o600);
}

const out = {
  founders: founders.map((f) => ({
    place: f.place,
    pool: f.pool,
    exchange: f.exchange,
    biome: f.biome,
    species: f.species,
    name: f.name,
    rarity: f.rarity,
    basePrice: f.basePrice,
    nature: f.nature,
    parts: f.parts,
    mutation: f.mutation,
    note: f.note,
    stats: f.stats,
  })),
  hubs,
  edges,
};

writeFileSync(join(here, 'founders.json'), JSON.stringify(out, null, 2) + '\n');

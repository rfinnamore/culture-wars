import { readFileSync, writeFileSync } from 'node:fs';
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
  const insertStart = sql.indexOf('insert into public.assets', updateStart);
  const updatePart = sql.slice(updateStart, insertStart);
  const insertPart = sql.slice(insertStart, sql.indexOf('insert into public.hub_edges', insertStart));
  const edgePart = sql.slice(sql.indexOf('insert into public.hub_edges'));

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

const sortPool = (market) =>
  cards
    .filter((c) => c.market === market)
    .sort((a, b) => b.basePrice - a.basePrice || a.slug.localeCompare(b.slug));

const founders = [];
const bySpecies = new Map();
for (const key of speciesKeys) bySpecies.set(key, []);

for (const [biome, pools] of Object.entries(POOLS)) {
  const order = biomeSpecies[biome];
  const dawn = sortPool(pools.dawn);
  const dusk = sortPool(pools.dusk);

  let cursor = 0; // dawn starts at species 0
  const take = (card, exchange) => {
    const species = order[cursor % order.length];
    cursor += 1;
    const sp = manifest.species[species];
    const f = {
      oldSlug: card.slug,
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

  for (const card of dawn) take(card, 'dawn');
  // cursor naturally continues where dawn stopped
  for (const card of dusk) take(card, 'dusk');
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
    .sort((a, b) => a.basePrice - b.basePrice || a.oldSlug.localeCompare(b.oldSlug))[0];
}

const omenGlitch = lowestFounder('omen');
if (!omenGlitch) throw new Error('no omen founder for glitch');
omenGlitch.mutation = 'glitch';

const filamentGlitch = lowestFounder('filament', omenGlitch.pool);
if (!filamentGlitch) throw new Error('no filament founder outside omen pool');
filamentGlitch.mutation = 'glitch';

for (const species of ['talaria', 'lerna', 'kraken', 'sphinx']) {
  const f = lowestFounder(species);
  if (!f) throw new Error(`no founder for shiny ${species}`);
  f.mutation = 'shiny';
}
for (const species of ['mandrake', 'sirocco']) {
  const f = lowestFounder(species);
  if (!f) throw new Error(`no founder for albino ${species}`);
  f.mutation = 'albino';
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

const out = {
  founders: founders.map((f) => ({
    oldSlug: f.oldSlug,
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

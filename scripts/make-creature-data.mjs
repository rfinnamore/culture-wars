// Writes web/src/data/creatures.json and web/src/data/sprites.json from the roster prototype.
// Run from anywhere: node scripts/make-creature-data.mjs
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (path) => JSON.parse(readFileSync(join(root, path), 'utf8'));
const byCodePoint = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const check = (condition, message) => {
  if (!condition) throw new Error(message);
};

const manifest = readJson('prototypes/roster/manifest.json');
const founders = readJson('prototypes/roster/founders.json').founders;
const spritesSource = readFileSync(join(root, 'prototypes/roster/sprites.js'), 'utf8');
const spritesMatch = spritesSource.match(/window\.SPRITES\s*=\s*([\s\S]*?);?\s*$/);
check(spritesMatch, 'sprites.js: could not read window.SPRITES');
const sourceSprites = JSON.parse(spritesMatch[1].replace(/;\s*$/, ''));

check(founders.length === 68, `founders: expected 68, got ${founders.length}`);
check(manifest.species && Object.keys(manifest.species).length === 16, 'manifest: expected 16 species');

const species = {};
for (const key of Object.keys(manifest.species).sort(byCodePoint)) {
  const s = manifest.species[key];
  species[key] = {
    name: s.name,
    biome: s.biome,
    kind: s.kind,
    look: s.look,
    temper: s.temper,
    role: s.role,
    floats: s.floats,
    stats: s.stats.slice(),
    parts: s.parts,
    notes: s.notes.slice(),
    voice: s.voice,
    palette: {
      name: s.palette.name,
      colours: s.palette.colours,
    },
    ...(s.glitch
      ? { glitch: { parts: s.glitch.parts.slice(), colours: s.glitch.colours } }
      : {}),
    noCorruption: s.noCorruption === true,
  };
}

const natures = manifest.natures.map((n) => ({
  key: n.key,
  name: n.name,
  up: n.up,
  down: n.down,
  blurb: n.blurb,
  instinct: n.instinct.slice(),
  idle: n.idle,
}));

const stats = manifest.stats.map((s) => ({
  key: s.key,
  name: s.name,
  short: s.short,
  help: s.help,
}));

const creatures = {
  species,
  natures,
  stats,
  biomes: manifest.biomes,
};

// Only the part sets the 68 founders use, plus the plain 0000 set for every species.
const usedParts = new Map(Object.keys(species).map((key) => [key, new Set(['0000'])]));
for (const f of founders) {
  check(usedParts.has(f.species), `founder ${f.name}: unknown species ${f.species}`);
  usedParts.get(f.species).add(f.parts);
}

const sprites = {};
for (const key of Object.keys(species).sort(byCodePoint)) {
  const source = sourceSprites[key];
  check(source && source.v && source.b, `sprites.js: missing species ${key}`);
  const v = {};
  const b = {};
  for (const part of [...usedParts.get(key)].sort(byCodePoint)) {
    check(typeof source.v[part] === 'string', `sprites.js: missing ${key}/${part}`);
    check(source.b[part] !== undefined, `sprites.js: missing blink ${key}/${part}`);
    v[part] = source.v[part];
    b[part] = source.b[part];
  }
  sprites[key] = { v, b };
}

const outDir = join(root, 'web/src/data');
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'creatures.json'), `${JSON.stringify(creatures, null, 2)}\n`);
writeFileSync(join(outDir, 'sprites.json'), `${JSON.stringify(sprites, null, 2)}\n`);

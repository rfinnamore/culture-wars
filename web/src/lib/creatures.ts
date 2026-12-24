import creaturesData from '../data/creatures.json' with { type: 'json' }

export type SpeciesKey = string
export type Mutation = 'none' | 'shiny' | 'albino' | 'glitch'

export interface Genome {
  v: 1
  species: SpeciesKey
  parts: string
  mutation: Mutation
  nature: string
  note: 0 | 1
}

export interface Species {
  name: string
  biome: string
  kind: string
  look: string
  temper: string
  role: string
  floats: boolean
  stats: [number, number, number, number]
  parts: Record<string, string[]>
  notes: string[]
  voice: Record<string, string>
  palette: { name: string; colours: Record<string, string> }
  glitch?: { parts: string[]; colours: Record<string, string> }
  noCorruption: boolean
}

export interface Nature {
  key: string
  name: string
  up: number
  down: number
  blurb: string
  instinct: string[]
  idle: string
}

interface StatInfo {
  key: string
  name: string
  short: string
  help: string
}

interface CreatureData {
  species: Record<string, Species>
  natures: Nature[]
  stats: StatInfo[]
  biomes: Record<string, string>
}

const data = creaturesData as unknown as CreatureData
const speciesMap = data.species
const natureMap = new Map(data.natures.map((nature) => [nature.key, nature]))
const validParts = /^[01]{4}$/
const mutations = new Set<string>(['none', 'shiny', 'albino', 'glitch'])

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function readGenome(value: unknown): Genome | null {
  try {
    if (!isRecord(value)) return null
    const keys = Object.keys(value)
    if (keys.length !== 6) return null
    for (const key of ['v', 'species', 'parts', 'mutation', 'nature', 'note']) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) return null
    }
    const v = value.v
    const species = value.species
    const parts = value.parts
    const mutation = value.mutation
    const nature = value.nature
    const note = value.note
    if (v !== 1) return null
    if (typeof species !== 'string' || !Object.prototype.hasOwnProperty.call(speciesMap, species)) return null
    if (typeof nature !== 'string' || !natureMap.has(nature)) return null
    if (typeof mutation !== 'string' || !mutations.has(mutation)) return null
    if (typeof parts !== 'string') return null
    if (mutation === 'glitch') {
      if (parts !== 'glitch' || (species !== 'omen' && species !== 'filament')) return null
    } else if (!validParts.test(parts)) {
      return null
    }
    if (note !== 0 && note !== 1) return null
    return { v: 1, species, parts, mutation: mutation as Mutation, nature, note }
  } catch {
    return null
  }
}

export function speciesOf(g: Genome): Species {
  return speciesMap[g.species]
}

export interface Creature {
  genome: Genome | null
  species: Species | null
  stats: [number, number, number, number] | null
}

/** Everything a screen may need, with nulls instead of hiding an unreadable creature. */
export function readCreature(value: unknown): Creature {
  const genome = readGenome(value)
  if (!genome) return { genome: null, species: null, stats: null }
  return { genome, species: speciesOf(genome), stats: statsOf(genome) }
}

/** The species leads everywhere. `given` is what this one is called, or null if we can't read the species. */
export function namesOf(card: { name: string; genome: unknown }): { lead: string; given: string | null } {
  const { species } = readCreature(card.genome)
  return species ? { lead: species.name, given: card.name } : { lead: card.name, given: null }
}

/** For sentences: Seraph “Altar Light”. */
export function fullName(card: { name: string; genome: unknown }): string {
  const { lead, given } = namesOf(card)
  return given ? `${lead} “${given}”` : lead
}

export function natureOf(g: Genome): Nature {
  const nature = natureMap.get(g.nature)
  if (!nature) throw new Error(`Unknown nature: ${g.nature}`)
  return nature
}

export function statsOf(g: Genome): [number, number, number, number] {
  const base = speciesOf(g).stats
  const nature = natureOf(g)
  const out: [number, number, number, number] = [base[0], base[1], base[2], base[3]]
  out[nature.up] += 1
  out[nature.down] -= 1
  return out
}

export const BIOMES: Record<string, string> = data.biomes

export const STATS: { key: string; name: string; help: string }[] = data.stats.map((stat) => ({
  key: stat.key,
  name: stat.name,
  help: stat.help,
}))

export function frameColours(g: Genome): Record<string, string> {
  const species = speciesOf(g)
  if (g.mutation === 'glitch') {
    return { ...(species.glitch?.colours ?? species.palette.colours) }
  }
  const colours = { ...species.palette.colours }
  const own = colours.a
  if (g.mutation === 'shiny') {
    Object.assign(colours, { a: '#ffca49', d: '#fffcb1', c: '#df7841', b: '#883d4e', h: own })
  }
  if (g.mutation === 'albino') {
    Object.assign(colours, {
      a: '#ffe6df',
      d: '#fffdf6',
      c: '#e996a5',
      b: '#965273',
      e: '#ff517a',
      s: '#ffc8ca',
      h: own,
    })
  }
  return colours
}

export function unpack(code: string): string {
  return code.replace(/(\d+)(\D)/g, (_match, count: string, letter: string) => letter.repeat(Number(count)))
}

// Map geometry. The projection must match scripts/make-land.py.
export const MAP_WIDTH = 1200
const NORTH = 76
const SOUTH = -56

const mercator = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))
export const MAP_HEIGHT = Math.round(((mercator(NORTH) - mercator(SOUTH)) * MAP_WIDTH) / (2 * Math.PI))

export interface Point {
  x: number
  y: number
}

export function project(rawLat: number, lon: number): Point {
  const lat = Math.min(NORTH, Math.max(SOUTH, rawLat))
  return { x: ((lon + 180) / 360) * MAP_WIDTH, y: ((mercator(NORTH) - mercator(lat)) * MAP_WIDTH) / (2 * Math.PI) }
}

/**
 * Pushes markers apart until every pair is at least `gap` apart, so crowded cities stay tappable.
 * Deterministic for a given order: pass places sorted by id and a marker never moves between polls.
 */
export function spread(places: Point[], gap: number): Point[] {
  const margin = gap / 2
  const inside = (p: Point): Point => ({
    x: Math.min(MAP_WIDTH - margin, Math.max(margin, p.x)),
    y: Math.min(MAP_HEIGHT - margin, Math.max(margin, p.y)),
  })
  const out = places.map(inside)
  for (let round = 0; round < 200; round++) {
    let moved = false
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const dx = out[j].x - out[i].x
        const dy = out[j].y - out[i].y
        const distance = Math.hypot(dx, dy)
        if (distance >= gap - 0.01) continue
        const push = (gap - distance) / 2
        const ux = distance > 0 ? dx / distance : 1
        const uy = distance > 0 ? dy / distance : 0
        out[i].x -= ux * push
        out[i].y -= uy * push
        out[j].x += ux * push
        out[j].y += uy * push
        out[i] = inside(out[i])
        out[j] = inside(out[j])
        moved = true
      }
    }
    if (!moved) break
  }
  return out
}

/** A line between two markers; two pieces when the short way round crosses the date line. */
export function link(a: Point, b: Point): [Point, Point][] {
  if (Math.abs(a.x - b.x) <= MAP_WIDTH / 2) return [[a, b]]
  const [west, east] = a.x < b.x ? [a, b] : [b, a]
  return [
    [west, { x: east.x - MAP_WIDTH, y: east.y }],
    [{ x: west.x + MAP_WIDTH, y: west.y }, east],
  ]
}

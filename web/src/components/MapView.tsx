import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import '../Map.css'
import type { Hub, HubEdge } from '../lib/api'
import { formatTokens, ownerLabel } from '../lib/format'
import { link, MAP_HEIGHT, MAP_WIDTH, placeLabels, project, spread } from '../lib/geo'
import type { Point } from '../lib/geo'
import { LAND_PATH } from '../lib/land'

interface MapViewProps {
  hubs: Hub[]
  edges: HubEdge[]
  userId: string
  selectedId: string | null
  onSelect: (id: string) => void
}

type PlacedHub = Hub & { lat: number; lon: number }

interface MarkerLayout {
  id: string
  actual: Point
  point: Point
}

const isPlaced = (hub: Hub): hub is PlacedHub => hub.lat !== null && hub.lon !== null

const Land = memo(function Land() {
  return <path className="map-land" d={LAND_PATH} />
})

function radiusFor(basePrice: number): number {
  if (basePrice < 200) return 7
  if (basePrice < 350) return 9
  return 11
}

export function MapView({ hubs, edges, userId, selectedId, onSelect }: MapViewProps) {
  const scrollRef = useRef<HTMLDivElement>(null)

  // Only ids and coordinates affect layout, not the fresh hubs array that arrives every poll.
  const layoutKey = useMemo(
    () =>
      hubs
        .filter(isPlaced)
        .slice()
        .sort((a, b) => Number(a.id) - Number(b.id))
        .map((hub) => `${hub.id}:${hub.lat}:${hub.lon}`)
        .join('|'),
    [hubs],
  )

  const layout = useMemo(() => {
    const placed = hubs
      .filter(isPlaced)
      .slice()
      .sort((a, b) => Number(a.id) - Number(b.id))
    const points = spread(placed.map((hub) => project(hub.lat, hub.lon)), 34)
    const markers: MarkerLayout[] = placed.map((hub, index) => ({
      id: hub.id,
      actual: project(hub.lat, hub.lon),
      point: points[index],
    }))
    const positionById = new Map<string, Point>()
    for (const marker of markers) positionById.set(marker.id, marker.point)
    return { markers, positionById }
    // Memoised on layoutKey alone so poll refreshes do not recompute or move markers.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutKey])

  const byId = new Map(hubs.map((hub) => [hub.id, hub]))
  const shown = layout.markers.flatMap(({ id, point }) => {
    const hub = byId.get(id)
    return hub ? [{ hub, point, radius: radiusFor(hub.base_price) }] : []
  })
  const labelled = shown
    .slice()
    .sort((a, b) => b.hub.base_price - a.hub.base_price || Number(a.hub.id) - Number(b.hub.id))
    .filter(({ hub }, index) => index < 10 || hub.id === selectedId)
  const labelPoints = placeLabels(labelled.map(({ hub, point, radius }) => ({ point, radius, text: hub.name })), shown)

  const edgeSegments = useMemo(() => {
    const segments: { key: string; x1: number; y1: number; x2: number; y2: number }[] = []
    for (const edge of edges) {
      const a = layout.positionById.get(edge.a_hub_id)
      const b = layout.positionById.get(edge.b_hub_id)
      if (!a || !b) continue
      link(a, b).forEach(([start, end], index) => {
        segments.push({ key: `${segments.length}-${index}`, x1: start.x, y1: start.y, x2: end.x, y2: end.y })
      })
    }
    return segments
  }, [edges, layout.positionById])

  useLayoutEffect(() => {
    const scroller = scrollRef.current
    if (!scroller) return
    const x = project(0, 10).x
    const scale = scroller.scrollWidth > 0 ? scroller.scrollWidth / MAP_WIDTH : 1
    scroller.scrollLeft = Math.max(0, x * scale - scroller.clientWidth / 2)
  }, [])

  return (
    <div className="map-wrap">
      <div className="map-scroll" ref={scrollRef}>
        <svg
          className="map-svg"
          viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
          role="group"
          aria-label="World map of hubs"
          style={{ aspectRatio: `${MAP_WIDTH} / ${MAP_HEIGHT}` }}
        >
          <Land />
          <g className="map-edges" aria-hidden="true">
            {edgeSegments.map((line) => (
              <line key={line.key} x1={line.x1} y1={line.y1} x2={line.x2} y2={line.y2} />
            ))}
          </g>
          <g className="map-drift" aria-hidden="true">
            {layout.markers.map((marker) => {
              const moved = Math.hypot(marker.point.x - marker.actual.x, marker.point.y - marker.actual.y)
              if (moved <= 4) return null
              return (
                <g key={marker.id}>
                  <line x1={marker.actual.x} y1={marker.actual.y} x2={marker.point.x} y2={marker.point.y} />
                  <circle cx={marker.actual.x} cy={marker.actual.y} r={2.5} />
                </g>
              )
            })}
          </g>
          <g className="map-markers">
            {shown.map(({ hub, point, radius }) => {
              const isMine = hub.owner_id === userId
              const isSelected = hub.id === selectedId
              const stateClass = isMine ? 'mine' : hub.owner_id === null ? 'unowned' : 'owned'
              const labelText = `${hub.name}, ${formatTokens(hub.current_price)} T, owned by ${ownerLabel(hub, isMine)}`
              return (
                <g
                  key={hub.id}
                  id={`hub-marker-${hub.id}`}
                  className={`map-marker ${stateClass}${isSelected ? ' selected' : ''}`}
                  role="button"
                  tabIndex={0}
                  aria-label={labelText}
                  aria-pressed={isSelected}
                  transform={`translate(${point.x} ${point.y})`}
                  onClick={() => onSelect(hub.id)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      onSelect(hub.id)
                    } else if (event.key === ' ') {
                      event.preventDefault()
                      onSelect(hub.id)
                    }
                  }}
                >
                  {isMine && <circle className="marker-own-ring" r={radius + 4} />}
                  {isSelected && <circle className="marker-select-ring" r={radius + 6} />}
                  <circle className="marker-hit" r={17} />
                  <circle className="marker-focus-ring" r={17} />
                  <circle className="marker-dot" r={radius} />
                </g>
              )
            })}
          </g>
          <g aria-hidden="true">
            {labelled.map(({ hub }, index) => (
              <text key={hub.id} className="map-label" x={labelPoints[index].x} y={labelPoints[index].y} textAnchor="middle">
                {hub.name}
              </text>
            ))}
          </g>
        </svg>
      </div>
      <div className="map-legend" aria-label="Map legend">
        <span className="map-legend-item">
          <span className="map-legend-dot unowned" aria-hidden="true" />
          Unowned
        </span>
        <span className="map-legend-item">
          <span className="map-legend-dot owned" aria-hidden="true" />
          Owned
        </span>
        <span className="map-legend-item">
          <span className="map-legend-dot mine" aria-hidden="true" />
          Yours
        </span>
      </div>
    </div>
  )
}

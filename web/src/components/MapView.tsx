import { memo, useLayoutEffect, useMemo, useRef } from 'react'
import '../Map.css'
import type { Clan, Hub, HubEdge, Siege, StrongholdHub } from '../lib/api'
import { formatTokens, ownerLabel } from '../lib/format'
import { link, MAP_HEIGHT, MAP_WIDTH, placeLabels, project, spread } from '../lib/geo'
import type { Point } from '../lib/geo'
import { LAND_PATH } from '../lib/land'
import { activeLayers, clanColor } from '../lib/war'

interface MapViewProps {
  hubs: Hub[]
  edges: HubEdge[]
  userId: string
  selectedId: string | null
  onSelect: (id: string) => void
  clanOf: Map<string, Clan>
  sieges: Siege[]
  strongholds: StrongholdHub[]
  now: number
}

type PlacedHub = Hub & { lat: number; lon: number }

interface MarkerLayout {
  id: string
  actual: Point
  point: Point
}

interface EdgeSegment {
  key: string
  x1: number
  y1: number
  x2: number
  y2: number
  color: string | null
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

export function MapView({ hubs, edges, userId, selectedId, onSelect, clanOf, sieges, strongholds, now }: MapViewProps) {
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

  const strongholdByAsset = useMemo(() => {
    const map = new Map<string, StrongholdHub>()
    for (const stronghold of strongholds) map.set(stronghold.asset_id, stronghold)
    return map
  }, [strongholds])

  const landClans = useMemo(() => {
    const found = new Map<string, Clan>()
    for (const hub of hubs) {
      if (hub.owner_id === null) continue
      const clan = clanOf.get(hub.owner_id)
      if (clan && !found.has(clan.id)) found.set(clan.id, clan)
    }
    return [...found.values()].sort((a, b) => Number(a.id) - Number(b.id))
  }, [hubs, clanOf])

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
    const segments: EdgeSegment[] = []
    for (const edge of edges) {
      const a = layout.positionById.get(edge.a_hub_id)
      const b = layout.positionById.get(edge.b_hub_id)
      if (!a || !b) continue
      const strongA = strongholdByAsset.get(edge.a_hub_id)
      const strongB = strongholdByAsset.get(edge.b_hub_id)
      const color = strongA && strongB && strongA.block === strongB.block ? clanColor(strongA.clan_id) : null
      link(a, b).forEach(([start, end], index) => {
        segments.push({
          key: `${segments.length}-${index}`,
          x1: start.x,
          y1: start.y,
          x2: end.x,
          y2: end.y,
          color,
        })
      })
    }
    return segments
  }, [edges, layout.positionById, strongholdByAsset])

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
              <line
                key={line.key}
                x1={line.x1}
                y1={line.y1}
                x2={line.x2}
                y2={line.y2}
                style={line.color ? { stroke: line.color, strokeWidth: 3 } : undefined}
              />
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
              const ownerClan = hub.owner_id === null ? undefined : clanOf.get(hub.owner_id)
              const color = ownerClan ? clanColor(ownerClan.id) : null
              const layers = activeLayers(hub, now)
              const layerCount = layers.length
              const stronghold = strongholdByAsset.get(hub.id)
              const besieged = sieges.some((siege) => siege.asset_id === hub.id && Date.parse(siege.ends_at) > now)
              const labelParts = [
                hub.name,
                `${formatTokens(hub.current_price)} T`,
                `owned by ${ownerLabel(hub, isMine)}`,
              ]
              if (ownerClan) labelParts.push(`[${ownerClan.tag}]`)
              if (layerCount > 0) labelParts.push(`fortified, ${layerCount} ${layerCount === 1 ? 'layer' : 'layers'}`)
              if (besieged) labelParts.push('under siege')
              if (stronghold) labelParts.push('in a Stronghold')
              const labelText = labelParts.join(', ')
              const layerRadius = radius + 9
              const circumference = 2 * Math.PI * layerRadius
              const segment = layerCount > 0 ? circumference / layerCount : 0
              const gap = layerCount > 1 ? 4 : 0
              const dash = Math.max(1, segment - gap)
              const siegeRadius = radius + 13
              const diamondY = -(radius + 18)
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
                  {layerCount > 0 && layers.map((_, index) => (
                    <circle
                      key={index}
                      className="marker-layer"
                      r={layerRadius}
                      transform={`rotate(${-90 + (index * 360) / layerCount} 0 0)`}
                      strokeDasharray={layerCount === 1 ? undefined : `${dash} ${circumference - dash}`}
                    />
                  ))}
                  {besieged && <circle className="marker-siege" r={siegeRadius} />}
                  <circle className="marker-hit" r={17} />
                  <circle className="marker-focus-ring" r={17} />
                  <circle
                    className="marker-dot"
                    r={radius}
                    style={color ? { fill: color, stroke: color } : undefined}
                  />
                  {stronghold && (
                    <path
                      className="marker-stronghold"
                      d={`M 0 ${diamondY - 3.5} L 3.5 ${diamondY} L 0 ${diamondY + 3.5} L -3.5 ${diamondY} Z`}
                      style={{ fill: clanColor(stronghold.clan_id) }}
                    />
                  )}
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
        {landClans.slice(0, 6).map((clan) => (
          <span className="map-legend-item" key={clan.id}>
            <span
              className="map-legend-dot clan"
              style={{ background: clanColor(clan.id), borderColor: clanColor(clan.id) }}
              aria-hidden="true"
            />
            [{clan.tag}]
          </span>
        ))}
        {landClans.length > 6 && (
          <span className="map-legend-item">+{landClans.length - 6} more</span>
        )}
        <span className="map-legend-item">
          <span className="map-legend-dot fortified" aria-hidden="true" />
          Fortified
        </span>
        <span className="map-legend-item">
          <span className="map-legend-dot besieged" aria-hidden="true" />
          Under siege
        </span>
        <span className="map-legend-item">
          <span className="map-legend-dot stronghold" aria-hidden="true" />
          Stronghold
        </span>
      </div>
    </div>
  )
}

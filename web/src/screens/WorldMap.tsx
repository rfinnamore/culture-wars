import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import type { CSSProperties, UIEvent } from 'react'
import { useGame } from '../game'
import type { Hub } from '../lib/api'
import { formatTokens } from '../lib/format'
import { link, MAP_HEIGHT, MAP_WIDTH, placeLabels, project, spread } from '../lib/geo'
import type { Point } from '../lib/geo'
import { LAND_PATH } from '../lib/land'
import { activeLayers, clanColor } from '../lib/war'
import { Icon } from '../ui/Icon'

const SCROLL_PREFIX = 'cw-map-scroll:'

interface ScrollSpot {
  left: number
  top: number
}

let memoryScroll: { me: string; spot: ScrollSpot } | null = null

function readScroll(me: string): ScrollSpot | null {
  try {
    const raw = window.localStorage.getItem(`${SCROLL_PREFIX}${me}`)
    if (raw) {
      const parsed: unknown = JSON.parse(raw)
      if (
        typeof parsed === 'object' && parsed !== null
        && typeof (parsed as { left?: unknown }).left === 'number'
        && typeof (parsed as { top?: unknown }).top === 'number'
      ) {
        return { left: (parsed as { left: number }).left, top: (parsed as { top: number }).top }
      }
    }
  } catch {
    // Fall through to the in-memory copy.
  }
  return memoryScroll?.me === me ? memoryScroll.spot : null
}

function writeScroll(me: string, spot: ScrollSpot): void {
  memoryScroll = { me, spot }
  try {
    window.localStorage.setItem(`${SCROLL_PREFIX}${me}`, JSON.stringify(spot))
  } catch {
    // Keep the in-memory copy for this visit.
  }
}

type PlacedHub = Hub & { lat: number; lon: number }
const isPlaced = (hub: Hub): hub is PlacedHub => hub.lat !== null && hub.lon !== null

interface Placed {
  id: string
  point: Point
  label: Point
}

interface MapLayout {
  placed: Placed[]
  byId: Map<string, Placed>
}

let landCache: HTMLCanvasElement | null = null

function landSource(): HTMLCanvasElement {
  if (landCache) return landCache
  const width = 300
  const height = Math.round((width * MAP_HEIGHT) / MAP_WIDTH)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return canvas
  context.fillStyle = '#11142e'
  context.fillRect(0, 0, width, height)
  context.fillStyle = '#191c3a'
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if ((x * 7 + y * 11) % 23 === 0) context.fillRect(x, y, 1, 1)
    }
  }
  const mask = document.createElement('canvas')
  mask.width = width
  mask.height = height
  const maskContext = mask.getContext('2d')
  if (!maskContext) return canvas
  maskContext.save()
  maskContext.scale(width / MAP_WIDTH, height / MAP_HEIGHT)
  maskContext.fillStyle = '#000'
  maskContext.fill(new Path2D(LAND_PATH))
  maskContext.restore()
  const pixels = maskContext.getImageData(0, 0, width, height).data
  const isLand = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < width && y < height && pixels[(y * width + x) * 4 + 3] > 127
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!isLand(x, y)) continue
      context.fillStyle = isLand(x, y - 1) ? '#356a6e' : '#7ab8a0'
      context.fillRect(x, y, 1, 1)
    }
  }
  landCache = canvas
  return canvas
}

function LandCanvas() {
  const ref = useRef<HTMLCanvasElement>(null)
  const width = 300
  const height = Math.round((width * MAP_HEIGHT) / MAP_WIDTH)
  useEffect(() => {
    const context = ref.current?.getContext('2d')
    if (!context) return
    context.clearRect(0, 0, width, height)
    context.drawImage(landSource(), 0, 0)
  }, [height])
  return <canvas ref={ref} width={width} height={height} className="mp-map-land" aria-hidden="true" />
}

function layerWords(count: number): string {
  if (count === 0) return 'no layers'
  return count === 1 ? '1 layer' : `${count} layers`
}

function ownerText(hub: Hub, me: string): string {
  if (hub.owner_id === null) return 'Unowned'
  if (hub.owner_id === me) return 'You'
  return hub.owner?.username ?? 'Unknown owner'
}

export function WorldMap() {
  const game = useGame()
  const wellRef = useRef<HTMLDivElement>(null)
  const restoredRef = useRef(false)

  // Only ids and coordinates affect placement; a fresh hubs array every poll must not move markers.
  const layoutKey = useMemo(
    () =>
      game.hubs
        .filter(isPlaced)
        .slice()
        .sort((a, b) => String(a.id).localeCompare(String(b.id)))
        .map((hub) => `${hub.id}:${hub.lat}:${hub.lon}`)
        .join('|'),
    [game.hubs],
  )

  const layout = useMemo<MapLayout>(() => {
    const sorted = game.hubs
      .filter(isPlaced)
      .slice()
      .sort((a, b) => String(a.id).localeCompare(String(b.id)))
    const spots = spread(sorted.map((hub) => project(hub.lat, hub.lon)), 46)
    const points = new Map<string, Point>()
    sorted.forEach((hub, index) => points.set(String(hub.id), spots[index]))
    const markers = sorted.map((hub) => ({ point: points.get(String(hub.id)) as Point, radius: 23 }))
    const labelSpots = placeLabels(
      sorted.map((hub, index) => ({ point: markers[index].point, radius: 23, text: hub.name })),
      markers,
    )
    const placed = sorted.map((hub, index) => ({
      id: String(hub.id),
      point: markers[index].point,
      label: labelSpots[index],
    }))
    return { placed, byId: new Map(placed.map((item) => [item.id, item])) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [layoutKey])

  const edgeLines = useMemo(() => {
    return game.edges.flatMap((edge) => {
      const a = layout.byId.get(String(edge.a_hub_id))
      const b = layout.byId.get(String(edge.b_hub_id))
      if (!a || !b) return []
      return [{
        key: `${edge.a_hub_id}-${edge.b_hub_id}`,
        a: String(edge.a_hub_id),
        b: String(edge.b_hub_id),
        lines: link(a.point, b.point),
      }]
    })
  }, [layout, game.edges])

  const strongholdByAsset = useMemo(() => {
    const map = new Map<string, { clan_id: string; block: string }>()
    for (const stronghold of game.strongholds) map.set(String(stronghold.asset_id), stronghold)
    return map
  }, [game.strongholds])

  const landClans = useMemo(() => {
    const found = new Map<string, { id: string; tag: string }>()
    for (const hub of game.hubs) {
      if (hub.owner_id === null) continue
      const clan = game.clanOf.get(hub.owner_id)
      if (clan && !found.has(clan.id)) found.set(clan.id, { id: clan.id, tag: clan.tag })
    }
    return [...found.values()].sort((a, b) => String(a.id).localeCompare(String(b.id)))
  }, [game.hubs, game.clanOf])

  const siegedIds = useMemo(
    () => new Set(
      game.sieges
        .filter((siege) => Date.parse(siege.ends_at) > game.now)
        .map((siege) => String(siege.asset_id)),
    ),
    [game.sieges, game.now],
  )

  useLayoutEffect(() => {
    if (restoredRef.current || layout.placed.length === 0) return
    const well = wellRef.current
    if (!well) return
    const saved = readScroll(game.me)
    if (saved) {
      well.scrollLeft = saved.left
      well.scrollTop = saved.top
      restoredRef.current = true
      return
    }
    const world = well.querySelector<HTMLElement>('.mp-map-world')
    const xScale = world && world.clientWidth > 0 ? world.clientWidth / MAP_WIDTH : 1
    const yScale = world && world.clientHeight > 0 ? world.clientHeight / MAP_HEIGHT : xScale
    const sortedHubs = game.hubs.slice().sort((a, b) => String(a.id).localeCompare(String(b.id)))
    const mine = sortedHubs.find((hub) => hub.owner_id === game.me)
    const affordable = game.wallet === null
      ? undefined
      : sortedHubs
        .filter((hub) => hub.owner_id === null && hub.current_price <= (game.wallet ?? 0))
        .sort((a, b) => a.current_price - b.current_price)[0]
    const london = sortedHubs.find((hub) => hub.name.toLowerCase() === 'london')
    const targetHub = mine ?? affordable ?? london
    const point = targetHub
      ? layout.byId.get(String(targetHub.id))?.point
      : undefined
    const spot = point ?? project(51.5019, -0.1187)
    well.scrollLeft = Math.max(0, spot.x * xScale - (well.clientWidth || 0) / 2)
    well.scrollTop = Math.max(0, spot.y * yScale - (well.clientHeight || 0) / 2)
    writeScroll(game.me, { left: well.scrollLeft, top: well.scrollTop })
    restoredRef.current = true
  }, [layout, game.hubs, game.me, game.wallet])

  const onScroll = (event: UIEvent<HTMLDivElement>) => {
    const target = event.currentTarget
    writeScroll(game.me, { left: target.scrollLeft, top: target.scrollTop })
  }

  const hubsById = new Map(game.hubs.map((hub) => [String(hub.id), hub]))

  return (
    <div className="mp-map-wrap">
      <div
        className="mp-map-well"
        role="group"
        aria-label="World map of hubs"
        ref={wellRef}
        onScroll={onScroll}
      >
        <div
          className="mp-map-world"
          style={{ aspectRatio: `${MAP_WIDTH} / ${MAP_HEIGHT}` }}
        >
          <LandCanvas />
          <svg
            className="mp-map-links"
            viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
            aria-hidden="true"
          >
            {edgeLines.map((edge) => {
              const strongA = strongholdByAsset.get(edge.a)
              const strongB = strongholdByAsset.get(edge.b)
              const same = strongA !== undefined && strongB !== undefined && strongA.block === strongB.block
              const stroke = same && strongA ? clanColor(strongA.clan_id) : '#3c3668'
              return edge.lines.map(([start, end], index) => (
                <line
                  key={`${edge.key}-${index}`}
                  x1={start.x}
                  y1={start.y}
                  x2={end.x}
                  y2={end.y}
                  stroke={stroke}
                  strokeWidth={same ? 4 : 1.5}
                />
              ))
            })}
          </svg>
          {layout.placed.map(({ id: hubId, point }) => {
            const hub = hubsById.get(hubId)
            if (!hub) return null
            const mine = hub.owner_id === game.me
            const ownerClan = hub.owner_id === null ? undefined : game.clanOf.get(hub.owner_id)
            const colour = ownerClan ? clanColor(ownerClan.id) : '#6d6590'
            const layers = activeLayers(hub, game.now).length
            const besieged = siegedIds.has(String(hub.id))
            const stronghold = strongholdByAsset.get(String(hub.id))
            const breachedUntil = hub.breached_until === null ? 0 : Date.parse(hub.breached_until)
            const breached = breachedUntil > game.now
            const owner = hub.owner_id === null
              ? 'unowned'
              : `owned by ${mine ? 'you' : ownerText(hub, game.me)}`
            const label = [
              hub.name,
              owner,
              ownerClan ? `[${ownerClan.tag}]` : '',
              `${formatTokens(hub.current_price)} Tokens`,
              layerWords(layers),
              stronghold ? 'Stronghold' : '',
              besieged ? 'under siege' : 'not under siege',
              breached ? 'breached' : '',
            ].filter(Boolean).join(', ')
            const biome = hub.biome ?? 'solar-dunes'
            return (
              <button
                key={hub.id}
                type="button"
                className={`mp-hub${mine ? ' mine' : ''}`}
                style={{
                  left: `${(point.x / MAP_WIDTH) * 100}%`,
                  top: `${(point.y / MAP_HEIGHT) * 100}%`,
                }}
                aria-label={label}
                onClick={() => game.open({ name: 'hub', id: hub.id })}
              >
                <span className="mp-marker" style={{ '--c': colour } as CSSProperties}>
                  <Icon name={biome} size={14} />
                </span>
                {layers > 0 && (
                  <span className="mp-pips" aria-hidden="true">
                    {Array.from({ length: layers }, (_, index) => <i key={index} />)}
                  </span>
                )}
                {besieged && (
                  <span className="mp-siege" aria-hidden="true">
                    <Icon name="swords" size={12} />
                  </span>
                )}
                {stronghold && (
                  <span className="mp-strong" aria-hidden="true">◆</span>
                )}
                {breached && (
                  <span className="mp-breach" aria-hidden="true">×</span>
                )}
              </button>
            )
          })}
          {layout.placed.map(({ id: hubId, label }) => {
            const hub = hubsById.get(hubId)
            if (!hub) return null
            return (
              <span
                key={`label-${hub.id}`}
                className="mp-label"
                aria-hidden="true"
                style={{
                  left: `${(label.x / MAP_WIDTH) * 100}%`,
                  top: `${(label.y / MAP_HEIGHT) * 100}%`,
                }}
              >
                {hub.name}
              </span>
            )
          })}
        </div>
      </div>
      <div className="mp-map-legend" aria-label="Map legend">
        <p>
          Grey: no clan. Cream ring: yours. Thick line: Stronghold.
          {' '}Pips: layers. Swords: under siege. Diamond: Stronghold. ×: breached.
        </p>
        {landClans.length > 0 && (
          <div className="mp-legend-items">
            {landClans.slice(0, 8).map((clan) => (
              <span className="mp-legend-item" key={clan.id}>
                <span
                  className="mp-legend-dot"
                  style={{ background: clanColor(clan.id) }}
                  aria-hidden="true"
                />
                [{clan.tag}]
              </span>
            ))}
            {landClans.length > 8 && (
              <span className="mp-legend-item">+{landClans.length - 8} more</span>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

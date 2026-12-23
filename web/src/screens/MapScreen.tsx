import { useState } from 'react'
import { useGame } from '../game'
import { Segments } from '../ui/Segments'
import { Guide } from './Guide'
import { HubList } from './HubList'
import { WorldMap } from './WorldMap'
import './map.css'

type Tab = 'map' | 'list'

const TABS: readonly (readonly [string, string])[] = [
  ['map', 'Map'],
  ['list', 'List'],
]

export function MapScreen() {
  const game = useGame()
  const [tab, setTab] = useState<Tab>('map')

  if (!game.ready) {
    return (
      <div className="mp-map">
        <div className="mp-map-head">
          <h1 className="mp-map-heading">Map</h1>
        </div>
        <div className="mp-loading">
          <h2 role="status">Opening the market</h2>
        </div>
      </div>
    )
  }

  return (
    <div className="mp-map">
      <div className="mp-map-head">
        <h1 className="mp-map-heading">Map</h1>
        <Segments
          label="Map or list"
          items={TABS}
          value={tab}
          onPick={(id) => setTab(id as Tab)}
        />
      </div>
      <Guide onShowMap={() => setTab('map')} />
      {tab === 'list' ? (
        <HubList />
      ) : game.hubs.length === 0 ? (
        <p className="empty">No hubs yet.</p>
      ) : (
        <WorldMap />
      )}
    </div>
  )
}

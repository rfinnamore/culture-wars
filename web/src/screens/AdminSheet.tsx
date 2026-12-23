import { useEffect, useState } from 'react'
import { useGame } from '../game'
import type { Card, Hub } from '../lib/api'
import { BIOMES, readGenome, speciesOf } from '../lib/creatures'
import { Btn } from '../ui/Btn'
import './social.css'

type Asset = Hub | Card

interface AssetInfo {
  asset: Asset
  species: string
  habitatId: string
  habitat: string
  owner: string
}

function infoFor(asset: Asset, me: string, username: string): AssetInfo {
  const owner =
    asset.owner_id === null
      ? 'Nobody'
      : asset.owner?.username ?? (asset.owner_id === me ? username : 'Nobody')
  if (!('genome' in asset)) {
    const habitatId = asset.biome ?? ''
    return {
      asset,
      species: 'Hub',
      habitatId,
      habitat: BIOMES[habitatId] ?? habitatId,
      owner,
    }
  }
  const genome = readGenome(asset.genome)
  const species = genome ? speciesOf(genome) : null
  const habitatId = species?.biome ?? ''
  return {
    asset,
    species: species?.name ?? '',
    habitatId,
    habitat: BIOMES[habitatId] ?? habitatId,
    owner,
  }
}

export function AdminSheet() {
  const game = useGame()
  const [query, setQuery] = useState('')
  const [armedId, setArmedId] = useState<string | null>(null)

  const all: AssetInfo[] = [...game.hubs, ...game.cards].map((asset) =>
    infoFor(asset, game.me, game.username),
  )

  useEffect(() => {
    if (armedId !== null && !all.some((entry) => String(entry.asset.id) === armedId)) {
      setArmedId(null)
    }
  }, [armedId, all])

  useEffect(() => {
    if (armedId === null) return
    const timeout = window.setTimeout(() => setArmedId(null), 5000)
    return () => window.clearTimeout(timeout)
  }, [armedId])

  const needle = query.trim().toLocaleLowerCase()
  const matches = all
    .filter((entry) => {
      if (needle === '') return true
      const hay = [
        entry.asset.name,
        entry.species,
        entry.habitat,
        entry.habitatId,
        entry.owner,
      ]
        .join(' ')
        .toLocaleLowerCase()
      return hay.includes(needle)
    })
    .sort(
      (a, b) =>
        a.asset.name.localeCompare(b.asset.name)
        || Number(a.asset.id) - Number(b.asset.id),
    )
  const shown = matches.slice(0, 20)
  const countText =
    matches.length === 0
      ? 'No matches.'
      : matches.length > 20
        ? `Showing 20 of ${matches.length}.`
        : `${matches.length} ${matches.length === 1 ? 'result' : 'results'}.`

  const busyNote = !game.online
    ? "You're offline. Try again in a moment."
    : game.busy !== null
      ? 'One action at a time.'
      : undefined

  return (
    <div className="stack">
      <div className="note warn">
        Retiring removes it for good. The owner gets back what they last paid.
      </div>
      <label className="field">
        <span>Search</span>
        <input
          type="search"
          value={query}
          placeholder="Name, species, habitat or owner"
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      <p className="small muted" aria-live="polite">
        {countText}
      </p>
      <ul className="list">
        {shown.map((entry) => {
          const id = String(entry.asset.id)
          const armed = armedId === id
          const meta = `${entry.species} · ${entry.habitat} · Owner ${entry.owner}`
          return (
            <li key={id} className="so-admin-row" data-key={`admin-row:${id}`}>
              <div className="grow">
                <b>{entry.asset.name}</b>
                <div className="small muted">{meta}</div>
              </div>
              <div className="so-admin-actions">
                {armed ? (
                  <>
                    <Btn onClick={() => setArmedId(null)}>Cancel</Btn>
                    <Btn
                      kind="danger"
                      disabled={busyNote !== undefined}
                      note={busyNote}
                      onClick={() => {
                        setArmedId(null)
                        game.retire(entry.asset)
                      }}
                    >
                      Retire {entry.asset.name} for good
                    </Btn>
                  </>
                ) : (
                  <Btn
                    disabled={busyNote !== undefined}
                    note={busyNote}
                    onClick={() => setArmedId(id)}
                  >
                    Retire
                  </Btn>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

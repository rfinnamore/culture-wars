import { useMemo, useState } from 'react'
import { useGame } from '../game'
import type { Card, Clan, Hub } from '../lib/api'
import { clanColor } from '../lib/war'
import { Segments } from '../ui/Segments'
import { Tok } from '../ui/Tok'
import './social.css'

interface PlayerTotal {
  id: string
  name: string
  hubs: number
  creatures: number
  holdings: number
}

interface PlayerRow extends PlayerTotal {
  rank: number
}

interface ClanRow {
  clan: Clan
  rank: number
  hubs: number
  strongholds: number
  members: number
  holdings: number
}

const plural = (n: number, one: string, many: string): string =>
  `${n} ${n === 1 ? one : many}`

function RankPlate({ rank }: { rank: number }) {
  const metal = rank === 1 ? 'so-gold' : rank === 2 ? 'so-silver' : rank === 3 ? 'so-bronze' : ''
  return <span className={`so-rank-plate ${metal}`.trim()}>{rank}</span>
}

export function RanksScreen() {
  const game = useGame()
  const [tab, setTab] = useState<'players' | 'clans'>('players')
  const { hubs, cards, clans, strongholds } = game

  const playerTotals = useMemo(() => {
    const totals = new Map<string, PlayerTotal>()
    const add = (asset: Hub | Card, isHub: boolean) => {
      if (asset.owner_id === null) return
      let row = totals.get(asset.owner_id)
      if (row === undefined) {
        row = {
          id: asset.owner_id,
          name: asset.owner?.username ?? 'Unknown player',
          hubs: 0,
          creatures: 0,
          holdings: 0,
        }
        totals.set(asset.owner_id, row)
      } else if (row.name === 'Unknown player' && asset.owner?.username) {
        row.name = asset.owner.username
      }
      if (isHub) row.hubs += 1
      else row.creatures += 1
      row.holdings += asset.current_price
    }
    for (const hub of hubs) add(hub, true)
    for (const card of cards) add(card, false)
    return totals
  }, [hubs, cards])

  const playerRows = useMemo<PlayerRow[]>(() => {
    const sorted = [...playerTotals.values()].sort(
      (a, b) => b.holdings - a.holdings || a.name.localeCompare(b.name),
    )
    let previousHoldings: number | null = null
    let previousRank = 0
    return sorted.map((player, index) => {
      const rank =
        previousHoldings !== null && player.holdings === previousHoldings ? previousRank : index + 1
      previousHoldings = player.holdings
      previousRank = rank
      return { ...player, rank }
    })
  }, [playerTotals])

  const topPlayers = useMemo(() => {
    const top = playerRows.slice(0, 50)
    const own = playerRows.find((player) => player.id === game.me)
    if (own && !top.includes(own)) return [...top, own]
    return top
  }, [playerRows, game.me])

  const ownRanked = playerRows.some((player) => player.id === game.me)

  const clanRows = useMemo<ClanRow[]>(() => {
    if (clans === null) return []
    return clans
      .map((clan) => {
        let hubCount = 0
        let holdings = 0
        for (const member of clan.members) {
          const total = playerTotals.get(member.user_id)
          if (total) {
            hubCount += total.hubs
            holdings += total.holdings
          }
        }
        const blocks = new Set(
          strongholds.filter((entry) => entry.clan_id === clan.id).map((entry) => entry.block),
        )
        return {
          clan,
          rank: 0,
          hubs: hubCount,
          strongholds: blocks.size,
          members: clan.members.length,
          holdings,
        }
      })
      .sort(
        (a, b) =>
          b.hubs - a.hubs
          || b.holdings - a.holdings
          || a.clan.name.localeCompare(b.clan.name),
      )
      .map((row, index) => ({ ...row, rank: index + 1 }))
  }, [clans, strongholds, playerTotals])

  return (
    <div className="stack">
      <h1>Ranks</h1>
      <Segments
        label="Ranks"
        items={[['players', 'Players'], ['clans', 'Clans']]}
        value={tab}
        onPick={(next) => setTab(next === 'clans' ? 'clans' : 'players')}
      />

      {tab === 'players' && (
        playerRows.length === 0 ? (
          <p className="muted">Nobody owns anything yet.</p>
        ) : (
          <>
            {!ownRanked && (
              <p className="note">
                You're not ranked yet. Buy a hub or a creature to get on the board.
              </p>
            )}
            <ul className="list">
              {topPlayers.map((row) => {
                const clan = game.clanOf.get(row.id)
                const mine = row.id === game.me
                return (
                  <li key={row.id} data-key={`rank-player:${row.id}`}>
                    <div className="line">
                      <RankPlate rank={row.rank} />
                      <span className="grow">
                        <span className="so-rank-name">
                          <b>{row.name}</b>
                          {clan && <span className="muted px">[{clan.tag}]</span>}
                          {mine && <span className="tag mine">You</span>}
                        </span>
                        <span className="small muted so-block">
                          {plural(row.hubs, 'hub', 'hubs')}, {plural(row.creatures, 'creature', 'creatures')}
                        </span>
                      </span>
                      <Tok n={row.holdings} />
                    </div>
                  </li>
                )
              })}
            </ul>
          </>
        )
      )}

      {tab === 'clans' && (
        clans === null ? (
          <p className="muted">Loading clans...</p>
        ) : clanRows.length === 0 ? (
          <p className="muted">No clans yet.</p>
        ) : (
          <ul className="list">
            {clanRows.map((row) => (
              <li key={row.clan.id} data-key={`rank-clan:${row.clan.id}`}>
                <div className="line">
                  <RankPlate rank={row.rank} />
                  <span className="grow">
                    <span className="so-rank-name">
                      <span
                        className="so-rank-swatch"
                        style={{ background: clanColor(row.clan.id) }}
                        aria-hidden="true"
                      />
                      <b>{row.clan.name}</b>
                      <span className="muted px">[{row.clan.tag}]</span>
                    </span>
                    <span className="small muted so-block">
                      {plural(row.hubs, 'hub', 'hubs')}
                      {row.strongholds > 0
                        ? `, ${plural(row.strongholds, 'Stronghold', 'Strongholds')}`
                        : ''}
                      , {plural(row.members, 'member', 'members')}
                    </span>
                  </span>
                  <Tok n={row.holdings} />
                </div>
              </li>
            ))}
          </ul>
        )
      )}

      <p className="small muted">
        Holdings are the current prices of what someone owns. Wallets are private.
      </p>
    </div>
  )
}

import { useMemo, useState } from 'react'
import type { Card, Clan, Hub, StrongholdHub } from '../lib/api'
import { formatTokens } from '../lib/format'
import { clanColor } from '../lib/war'

interface RanksViewProps {
  hubs: Hub[]
  cards: Card[]
  clans: Clan[] | null
  clanOf: Map<string, Clan>
  strongholds: StrongholdHub[]
  userId: string
}

interface PlayerTotal {
  id: string
  name: string
  hubCount: number
  cardCount: number
  holdings: number
}

interface PlayerRow extends PlayerTotal {
  rank: number
}

interface ClanRow {
  clan: Clan
  rank: number
  hubCount: number
  strongholdCount: number
  memberCount: number
  holdings: number
}

export function RanksView({ hubs, cards, clans, clanOf, strongholds, userId }: RanksViewProps) {
  const [mode, setMode] = useState<'players' | 'clans'>('players')

  const playerTotals = useMemo(() => {
    const totals = new Map<string, PlayerTotal>()
    const add = (asset: Hub | Card, isHub: boolean) => {
      if (asset.owner_id === null) return
      let row = totals.get(asset.owner_id)
      if (row === undefined) {
        row = {
          id: asset.owner_id,
          name: asset.owner?.username || 'Unknown player',
          hubCount: 0,
          cardCount: 0,
          holdings: 0,
        }
        totals.set(asset.owner_id, row)
      } else if (row.name === 'Unknown player' && asset.owner?.username) {
        row.name = asset.owner.username
      }
      if (isHub) row.hubCount += 1
      else row.cardCount += 1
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
    const rows: PlayerRow[] = []
    let previousHoldings: number | null = null
    let previousRank = 0
    sorted.forEach((player, index) => {
      const rank = previousHoldings !== null && player.holdings === previousHoldings ? previousRank : index + 1
      previousHoldings = player.holdings
      previousRank = rank
      rows.push({ ...player, rank })
    })
    return rows
  }, [playerTotals])

  const topPlayers = useMemo(() => {
    const top = playerRows.slice(0, 50)
    const own = playerRows.find((player) => player.id === userId)
    if (own && !top.includes(own)) return [...top, own]
    return top
  }, [playerRows, userId])

  const ownRanked = useMemo(() => playerRows.some((player) => player.id === userId), [playerRows, userId])

  const clanRows = useMemo<ClanRow[]>(() => {
    if (clans === null) return []
    const rows: ClanRow[] = clans.map((clan) => {
      let hubCount = 0
      let holdings = 0
      for (const member of clan.members) {
        const total = playerTotals.get(member.user_id)
        if (total) {
          hubCount += total.hubCount
          holdings += total.holdings
        }
      }
      const blocks = new Set(
        strongholds.filter((stronghold) => stronghold.clan_id === clan.id).map((stronghold) => stronghold.block),
      )
      return {
        clan,
        rank: 0,
        hubCount,
        strongholdCount: blocks.size,
        memberCount: clan.members.length,
        holdings,
      }
    })
    rows.sort((a, b) => b.hubCount - a.hubCount || b.holdings - a.holdings || a.clan.name.localeCompare(b.clan.name))
    return rows.map((row, index) => ({ ...row, rank: index + 1 }))
  }, [clans, playerTotals, strongholds])

  return (
    <section className="board-panel ranks-board" aria-labelledby="ranks-heading">
      <div className="section-heading board-heading ranks-heading">
        <div>
          <span className="eyebrow">Standings</span>
          <h1 id="ranks-heading">Ranks</h1>
        </div>
        <div className="map-mode-toggle ranks-toggle" role="group" aria-label="Players or clans">
          <button type="button" aria-pressed={mode === 'players'} onClick={() => setMode('players')}>
            Players
          </button>
          <button type="button" aria-pressed={mode === 'clans'} onClick={() => setMode('clans')}>
            Clans
          </button>
        </div>
      </div>

      {mode === 'players' && (
        <>
          <p className="ranks-intro">
            Holdings are the current prices of a player's hubs and cards. Wallets are private.
          </p>
          {playerRows.length === 0 ? (
            <p className="empty-state">Nobody owns anything yet.</p>
          ) : (
            <>
              {!ownRanked && (
                <p className="ranks-note">You are not ranked yet. Buy a hub or a card to get on the board.</p>
              )}
              <ul className="rank-list">
                {topPlayers.map((player) => {
                  const clan = clanOf.get(player.id) ?? null
                  const isMine = player.id === userId
                  return (
                    <li key={player.id} className={isMine ? 'rank-row is-mine' : 'rank-row'}>
                      <span className="rank-number">{player.rank}</span>
                      <span className="rank-identity">
                        <span className="rank-name">{player.name}</span>
                        {isMine && <span className="rank-you">You</span>}
                        {clan && (
                          <span className="rank-clan" style={{ color: clanColor(clan.id) }}>
                            [{clan.tag}]
                          </span>
                        )}
                      </span>
                      <span className="rank-holdings">{formatTokens(player.holdings)} T</span>
                      <span className="rank-details">
                        {player.hubCount} {player.hubCount === 1 ? 'hub' : 'hubs'}, {player.cardCount}{' '}
                        {player.cardCount === 1 ? 'card' : 'cards'}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </>
      )}

      {mode === 'clans' && (
        <>
          {clans === null ? (
            <p className="empty-state">Loading clans...</p>
          ) : clanRows.length === 0 ? (
            <p className="empty-state">No clans yet.</p>
          ) : (
            <ul className="rank-list">
              {clanRows.map((row) => (
                <li key={row.clan.id} className="rank-row rank-clan-row">
                  <span className="rank-number">{row.rank}</span>
                  <span className="rank-identity">
                    <span className="rank-swatch" style={{ background: clanColor(row.clan.id) }} aria-hidden="true" />
                    <span className="rank-clan">[{row.clan.tag}]</span>
                    <span className="rank-name">{row.clan.name}</span>
                  </span>
                  <span className="rank-holdings">{formatTokens(row.holdings)} T</span>
                  <span className="rank-details">
                    <span>
                      {row.hubCount} {row.hubCount === 1 ? 'hub' : 'hubs'}
                    </span>
                    {row.strongholdCount > 0 && (
                      <span>
                        {row.strongholdCount} {row.strongholdCount === 1 ? 'Stronghold' : 'Strongholds'}
                      </span>
                    )}
                    <span>
                      {row.memberCount} {row.memberCount === 1 ? 'member' : 'members'}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  )
}

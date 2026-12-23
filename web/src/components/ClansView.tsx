import { useState } from 'react'
import { createClan, joinClan } from '../lib/api'
import type { Clan, GameConfig } from '../lib/api'
import { formatTokens } from '../lib/format'
import { ClanHome } from './ClanHome'

export type ClanAction = (key: string, action: () => Promise<void>, success: string) => void

interface ClansViewProps {
  clans: Clan[] | null
  userId: string
  balance: number | null
  config: GameConfig | null
  busy: string | null
  onAction: ClanAction
}

interface ClanListProps {
  clans: Clan[]
  config: GameConfig | null
  busy: string | null
  onJoin?: (clan: Clan) => void
}

function ClanList({ clans, config, busy, onJoin }: ClanListProps) {
  if (clans.length === 0) {
    return <p className="empty-state">No clans yet. Start the first one.</p>
  }
  return (
    <ul className="clan-list">
      {clans.map((clan) => {
        const full = config !== null && clan.members.length >= config.clan_max_members
        const memberCount = config
          ? `${clan.members.length} / ${config.clan_max_members} members`
          : `${clan.members.length} members`
        return (
          <li className="clan-row" key={clan.id}>
            <div className="clan-row-main">
              <div className="clan-row-name">
                <span className="clan-tag">[{clan.tag}]</span>
                <strong className="clan-name-text">{clan.name}</strong>
              </div>
              <div className="clan-row-meta">
                <span>{memberCount}</span>
                <span>
                  Treasury <span className="clan-treasury-inline">{formatTokens(clan.treasury)} T</span>
                </span>
              </div>
            </div>
            {onJoin && (
              <button
                type="button"
                className="clan-button clan-primary"
                disabled={busy !== null || full}
                onClick={() => onJoin(clan)}
              >
                {full ? 'Full' : 'Join'}
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

export function ClansView({ clans, userId, balance, config, busy, onAction }: ClansViewProps) {
  const [tag, setTag] = useState('')
  const [name, setName] = useState('')

  if (clans === null) {
    return (
      <section className="board-panel clan-board">
        <p className="empty-state">Loading clans...</p>
      </section>
    )
  }

  const myClan = clans.find((clan) => clan.members.some((member) => member.user_id === userId)) ?? null

  if (myClan) {
    const others = clans.filter((clan) => clan.id !== myClan.id)
    return (
      <section className="board-panel clan-board">
        <ClanHome
          clan={myClan}
          userId={userId}
          balance={balance}
          config={config}
          busy={busy}
          onAction={onAction}
        />
        <h2 className="clan-section-heading">Other clans</h2>
        {others.length === 0 ? (
          <p className="empty-state">No other clans yet.</p>
        ) : (
          <ClanList clans={others} config={config} busy={busy} />
        )}
      </section>
    )
  }

  const trimmedName = name.trim()
  const canCreate = tag.length >= 2 && trimmedName.length >= 2 && config !== null && busy === null

  const handleCreate = () => {
    if (!canCreate || config === null) return
    const nextTag = tag
    const nextName = trimmedName
    setTag('')
    setName('')
    onAction(
      `clan-create`,
      () => createClan(nextTag, nextName),
      `Founded [${nextTag}]`,
    )
  }

  const handleJoin = (clan: Clan) => {
    onAction(
      `clan-join:${clan.id}`,
      () => joinClan(clan.id),
      `Joined [${clan.tag}]`,
    )
  }

  return (
    <section className="board-panel clan-board" aria-labelledby="clans-heading">
      <div className="section-heading board-heading">
        <div>
          <span className="eyebrow">Together</span>
          <h1 id="clans-heading">Clans</h1>
        </div>
      </div>
      <p className="clan-intro">Clans pool Tokens and hold land together.</p>
      <div className="clan-panel">
        <div className="clan-form">
          <div className="clan-field">
            <label htmlFor="clan-tag-input">Tag</label>
            <input
              id="clan-tag-input"
              className="clan-input"
              type="text"
              value={tag}
              maxLength={4}
              autoComplete="off"
              autoCapitalize="characters"
              placeholder="TAG"
              onChange={(event) => {
                const next = event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4)
                setTag(next)
              }}
            />
          </div>
          <div className="clan-field">
            <label htmlFor="clan-name-input">Name</label>
            <input
              id="clan-name-input"
              className="clan-input"
              type="text"
              value={name}
              maxLength={32}
              autoComplete="off"
              placeholder="Clan name"
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="clan-actions">
            <button type="button" className="clan-button clan-primary" disabled={!canCreate} onClick={handleCreate}>
              {config ? `Start clan for ${formatTokens(config.clan_cost)} T` : 'Start clan'}
            </button>
          </div>
        </div>
      </div>
      <p className="clan-hint">
        {config
          ? `You can switch clans ${config.clan_wait_hours} hours after leaving one.`
          : 'You can switch clans a day after leaving one.'}
      </p>
      <ClanList clans={clans} config={config} busy={busy} onJoin={handleJoin} />
    </section>
  )
}

import { useState } from 'react'
import {
  disbandClan,
  donateClan,
  kickMember,
  leaveClan,
  setClanRole,
  withdrawClan,
} from '../lib/api'
import type { Clan, ClanMember, ClanRole, GameConfig, Hub, Siege, StrongholdHub } from '../lib/api'
import { formatTokens, ownerLabel } from '../lib/format'
import { activeLayers, clanColor } from '../lib/war'
import type { ClanAction } from './ClansView'

interface ClanHomeProps {
  clan: Clan
  userId: string
  balance: number | null
  config: GameConfig | null
  busy: string | null
  onAction: ClanAction
  hubs: Hub[]
  strongholds: StrongholdHub[]
  sieges: Siege[]
  now: number
  onOpenHub: (hubId: string) => void
}

const roleRank: Record<ClanRole, number> = {
  leader: 0,
  officer: 1,
  member: 2,
}

function memberName(member: ClanMember): string {
  return member.profile?.username ?? 'Unknown player'
}

export function ClanHome({ clan, userId, balance, config, busy, onAction, hubs, strongholds, sieges, now, onOpenHub }: ClanHomeProps) {
  const [amountInput, setAmountInput] = useState('')
  const [confirming, setConfirming] = useState<string | null>(null)

  const me = clan.members.find((member) => member.user_id === userId)
  const isLeader = me?.role === 'leader'
  const isOfficer = me?.role === 'officer'
  const canWithdraw = isLeader || isOfficer

  const memberIds = new Set(clan.members.map((member) => member.user_id))
  const landHubs = hubs
    .filter((hub) => hub.owner_id !== null && memberIds.has(hub.owner_id))
    .sort((a, b) => Number(a.id) - Number(b.id))
  const strongholdBlocks = new Set(
    strongholds.filter((stronghold) => stronghold.clan_id === clan.id).map((stronghold) => stronghold.block),
  )
  const hubCount = landHubs.length
  const strongholdCount = strongholdBlocks.size

  const sortedMembers = [...clan.members].sort((a, b) => {
    const byRole = roleRank[a.role] - roleRank[b.role]
    if (byRole !== 0) return byRole
    return memberName(a).localeCompare(memberName(b)) || a.user_id.localeCompare(b.user_id)
  })

  const parsedAmount = Number(amountInput)
  const amountValid = amountInput.length > 0 && Number.isSafeInteger(parsedAmount) && parsedAmount > 0
  const donateDisabled = busy !== null || !amountValid || balance === null || parsedAmount > balance
  const withdrawDisabled = busy !== null || !amountValid || parsedAmount > clan.treasury

  const handleDonate = () => {
    if (donateDisabled) return
    const amount = parsedAmount
    setAmountInput('')
    onAction(
      `clan-donate:${clan.id}`,
      () => donateClan(amount),
      `Donated ${formatTokens(amount)} T`,
    )
  }

  const handleWithdraw = () => {
    if (withdrawDisabled) return
    const amount = parsedAmount
    setAmountInput('')
    onAction(
      `clan-withdraw:${clan.id}`,
      () => withdrawClan(amount),
      `Withdrew ${formatTokens(amount)} T`,
    )
  }

  const clearConfirm = () => setConfirming(null)

  return (
    <div className="clan-home">
      <div className="clan-hero">
        <div className="clan-hero-identity">
          <span className="clan-swatch" style={{ background: clanColor(clan.id) }} aria-hidden="true" />
          <span className="clan-hero-tag">[{clan.tag}]</span>
        </div>
        <h1 className="clan-hero-name">{clan.name}</h1>
        <div className="clan-hero-meta">
          <span>
            {clan.members.length} {clan.members.length === 1 ? 'member' : 'members'}
          </span>
          <span>{hubCount} {hubCount === 1 ? 'hub' : 'hubs'}</span>
          {strongholdCount > 0 && (
            <span>{strongholdCount} {strongholdCount === 1 ? 'Stronghold' : 'Strongholds'}</span>
          )}
          <span>Treasury</span>
        </div>
        <div className="clan-treasury">
          {formatTokens(clan.treasury)} <span>T</span>
        </div>
      </div>

      <h2 className="clan-section-heading">Land</h2>
      {landHubs.length === 0 ? (
        <p className="empty-state">No land yet. Hubs your members buy count for the clan.</p>
      ) : (
        <ul className="clan-land-list">
          {landHubs.map((hub) => {
            const layerCount = activeLayers(hub, now).length
            const besieged = sieges.some((siege) => siege.asset_id === hub.id && Date.parse(siege.ends_at) > now)
            return (
              <li key={hub.id}>
                <button type="button" className="clan-land-row" onClick={() => onOpenHub(hub.id)}>
                  <span className="clan-land-main">
                    <strong className="clan-land-name">{hub.name}</strong>
                    <span className="clan-land-meta">
                      <span>{ownerLabel(hub, hub.owner_id === userId)}</span>
                      <span>{layerCount} {layerCount === 1 ? 'layer' : 'layers'}</span>
                      {besieged && <span className="clan-land-siege">Under siege</span>}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <div className="clan-panel">
        <div className="clan-field">
          <label className="clan-field-label" htmlFor="clan-amount-input">
            Amount
          </label>
          <div className="clan-amount-row">
            <input
              id="clan-amount-input"
              className="clan-input"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={amountInput}
              autoComplete="off"
              placeholder="0"
              onChange={(event) => setAmountInput(event.target.value.replace(/\D/g, ''))}
            />
          </div>
        </div>
        <div className="clan-actions">
          <button type="button" className="clan-button clan-primary" disabled={donateDisabled} onClick={handleDonate}>
            Donate
          </button>
          {canWithdraw && (
            <button type="button" className="clan-button" disabled={withdrawDisabled} onClick={handleWithdraw}>
              Withdraw
            </button>
          )}
        </div>
        {!canWithdraw && <p className="clan-note">The leader and officers can withdraw.</p>}
      </div>

      <h2 className="clan-section-heading">Members</h2>
      <ul className="clan-member-list">
        {sortedMembers.map((member) => {
          const name = memberName(member)
          const isSelf = member.user_id === userId
          const kickKey = `kick:${member.user_id}`
          const leaderKey = `leader:${member.user_id}`
          const canKick = !isSelf && (isLeader || (isOfficer && member.role === 'member'))
          const showPromote = isLeader && !isSelf
          const confirmingKick = confirming === kickKey
          const confirmingLeader = confirming === leaderKey
          return (
            <li className="clan-member" key={member.user_id}>
              <div className="clan-member-info">
                <strong className="clan-member-name">
                  {name}
                  {isSelf && <span className="clan-you"> (You)</span>}
                </strong>
                <span className="clan-member-role">{member.role}</span>
              </div>
              {confirmingKick ? (
                <div className="clan-confirm">
                  <p className="clan-confirm-text">Kick {name} from [{clan.tag}]?</p>
                  <div className="clan-actions">
                    <button type="button" className="clan-button" onClick={clearConfirm}>
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="clan-button clan-danger"
                      disabled={busy !== null}
                      onClick={() => {
                        clearConfirm()
                        onAction(
                          `clan-kick:${member.user_id}`,
                          () => kickMember(member.user_id),
                          `Kicked ${name}`,
                        )
                      }}
                    >
                      Yes, kick
                    </button>
                  </div>
                </div>
              ) : confirmingLeader ? (
                <div className="clan-confirm">
                  <p className="clan-confirm-text">Hand the clan to {name}? You become an officer.</p>
                  <div className="clan-actions">
                    <button type="button" className="clan-button" onClick={clearConfirm}>
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="clan-button clan-danger"
                      disabled={busy !== null}
                      onClick={() => {
                        clearConfirm()
                        onAction(
                          `clan-role:${member.user_id}`,
                          () => setClanRole(member.user_id, 'leader'),
                          `Made ${name} leader`,
                        )
                      }}
                    >
                      Yes, hand over
                    </button>
                  </div>
                </div>
              ) : (
                (showPromote || canKick) && (
                  <div className="clan-actions">
                    {showPromote && (
                      <button
                        type="button"
                        className="clan-button"
                        disabled={busy !== null}
                        onClick={() => {
                          const nextRole: ClanRole = member.role === 'member' ? 'officer' : 'member'
                          onAction(
                            `clan-role:${member.user_id}`,
                            () => setClanRole(member.user_id, nextRole),
                            nextRole === 'officer' ? `Promoted ${name}` : `Demoted ${name}`,
                          )
                        }}
                      >
                        {member.role === 'member' ? 'Promote' : 'Demote'}
                      </button>
                    )}
                    {showPromote && (
                      <button
                        type="button"
                        className="clan-button"
                        disabled={busy !== null}
                        onClick={() => setConfirming(leaderKey)}
                      >
                        Make leader
                      </button>
                    )}
                    {canKick && (
                      <button
                        type="button"
                        className="clan-button clan-danger"
                        disabled={busy !== null}
                        onClick={() => setConfirming(kickKey)}
                      >
                        Kick
                      </button>
                    )}
                  </div>
                )
              )}
            </li>
          )
        })}
      </ul>

      <div className="clan-footer">
        {isLeader ? (
          <>
            {confirming === 'disband' ? (
              <div className="clan-confirm">
                <p className="clan-confirm-text">Disband [{clan.tag}] for good? The treasury comes to you.</p>
                <div className="clan-actions">
                  <button type="button" className="clan-button" onClick={clearConfirm}>
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="clan-button clan-danger"
                    disabled={busy !== null}
                    onClick={() => {
                      clearConfirm()
                      onAction(`clan-disband:${clan.id}`, disbandClan, `Disbanded [${clan.tag}]`)
                    }}
                  >
                    Yes, disband
                  </button>
                </div>
              </div>
            ) : (
              <div className="clan-actions">
                <button
                  type="button"
                  className="clan-button clan-danger"
                  disabled={busy !== null}
                  onClick={() => setConfirming('disband')}
                >
                  Disband
                </button>
              </div>
            )}
            {clan.members.length > 1 && (
              <p className="clan-note">To leave, make someone else leader first.</p>
            )}
          </>
        ) : confirming === 'leave' ? (
          <div className="clan-confirm">
            <p className="clan-confirm-text">
              Leave [{clan.tag}]? You wait {config ? config.clan_wait_hours : 24} hours before joining another.
            </p>
            <div className="clan-actions">
              <button type="button" className="clan-button" onClick={clearConfirm}>
                Cancel
              </button>
              <button
                type="button"
                className="clan-button clan-danger"
                disabled={busy !== null}
                onClick={() => {
                  clearConfirm()
                  onAction(`clan-leave:${clan.id}`, leaveClan, `Left [${clan.tag}]`)
                }}
              >
                Yes, leave
              </button>
            </div>
          </div>
        ) : (
          <div className="clan-actions">
            <button
              type="button"
              className="clan-button clan-danger"
              disabled={busy !== null}
              onClick={() => setConfirming('leave')}
            >
              Leave
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

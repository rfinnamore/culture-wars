import { useEffect, useState } from 'react'
import type { CSSProperties } from 'react'
import { useGame } from '../game'
import {
  createClan,
  disbandClan,
  donateClan,
  joinClan,
  leaveClan,
  withdrawClan,
} from '../lib/api'
import type { Clan, ClanRole, Siege } from '../lib/api'
import { parseTokens } from '../lib/amount'
import { formatTokens, ownerLabel } from '../lib/format'
import { activeLayers, clanColor, timeLeft } from '../lib/war'
import { Btn } from '../ui/Btn'
import { Icon } from '../ui/Icon'
import { Tok } from '../ui/Tok'
import { Win } from '../ui/Win'
import './social.css'

const ROLE: Record<ClanRole, string> = { leader: 'Leader', officer: 'Officer', member: 'Member' }
const roleRank: Record<ClanRole, number> = { leader: 0, officer: 1, member: 2 }

const roleName = (role: ClanRole): string => ROLE[role]
const plural = (n: number, one: string, many: string): string =>
  `${formatTokens(n)} ${n === 1 ? one : many}`

const memberIds = (clan: Clan): Set<string> => new Set(clan.members.map((member) => member.user_id))

const swatchStyle = (clan: Clan): CSSProperties =>
  ({ '--c': clanColor(clan.id) }) as CSSProperties

const memberName = (member: Clan['members'][number]): string =>
  member.profile?.username ?? 'Unknown player'

export function ClanScreen() {
  const game = useGame()
  if (game.clans === null) {
    return (
      <div className="stack">
        <h1>Clans</h1>
        <p className="muted">Loading clans...</p>
      </div>
    )
  }
  return game.myClan ? <ClanHome clan={game.myClan} /> : <ClanBrowse />
}

function ClanBrowse() {
  const game = useGame()
  const { config, wallet, busy, online, hubs, strongholds } = game
  const [tag, setTag] = useState('')
  const [name, setName] = useState('')
  const [foundArmed, setFoundArmed] = useState<{ price: number; tag: string; name: string } | null>(null)

  const cost = config === null ? null : config.clan_cost
  const trimmedName = name.trim()
  const tagValid = /^[A-Z0-9]{2,4}$/.test(tag)
  const nameValid = trimmedName.length >= 2 && trimmedName.length <= 32
  const armed =
    foundArmed !== null
    && cost !== null
    && foundArmed.price === cost
    && foundArmed.tag === tag
    && foundArmed.name === trimmedName

  useEffect(() => {
    if (!foundArmed) return
    if (
      cost === null
      || foundArmed.price !== cost
      || foundArmed.tag !== tag
      || foundArmed.name !== trimmedName
    ) {
      setFoundArmed(null)
      return
    }
    const timeout = window.setTimeout(() => setFoundArmed(null), 5000)
    return () => window.clearTimeout(timeout)
  }, [foundArmed, cost, tag, trimmedName])

  let foundNote: string | undefined
  if (cost === null) foundNote = 'Loading costs.'
  else if (!online) foundNote = "You're offline. Try again in a moment."
  else if (busy !== null) foundNote = 'One action at a time.'
  else if (!tagValid) foundNote = 'Tags are 2 to 4 letters or numbers.'
  else if (!nameValid) foundNote = 'Names are 2 to 32 characters.'
  else if (wallet === null) foundNote = 'Loading your wallet.'
  else if (wallet < cost) foundNote = `You need ${formatTokens(cost - wallet)} more Tokens`
  const foundBlocked = foundNote !== undefined

  const handleFound = async () => {
    if (foundBlocked || cost === null) return
    if (!armed) {
      setFoundArmed({ price: cost, tag, name: trimmedName })
      return
    }
    setFoundArmed(null)
    const ok = await game.act(
      'clan-found',
      () => createClan(tag, trimmedName),
      `Founded [${tag}]`,
    )
    if (ok) {
      setTag('')
      setName('')
    }
  }

  const clans = game.clans ?? []
  const intro =
    config === null
      ? 'Hold land together.'
      : `Hold land together. ${config.stronghold_min_hubs} connected hubs make a Stronghold.`

  return (
    <div className="stack">
      <h1>Clans</h1>
      <p className="muted">{intro}</p>
      <Win>
        {clans.length === 0 ? (
          <p className="muted">No clans yet. Found one below.</p>
        ) : (
          <ul className="list so-clan-list">
            {clans.map((clan) => {
              const ids = memberIds(clan)
              const hubCount = hubs.filter((hub) => hub.owner_id !== null && ids.has(hub.owner_id)).length
              const strongCount = new Set(
                strongholds.filter((entry) => entry.clan_id === clan.id).map((entry) => entry.block),
              ).size
              const full = config !== null && clan.members.length >= config.clan_max_members
              let joinNote: string | undefined
              if (full) joinNote = 'That clan is full.'
              else if (!online) joinNote = "You're offline. Try again in a moment."
              else if (busy !== null) joinNote = 'One action at a time.'
              const membersText =
                config === null
                  ? `${clan.members.length} members`
                  : `${clan.members.length} of ${config.clan_max_members} members`
              return (
                <li key={clan.id} data-key={`clan:${clan.id}`}>
                  <div className="line">
                    <span className="so-clan-swatch" style={swatchStyle(clan)} aria-hidden="true">
                      <span>{clan.tag}</span>
                    </span>
                    <div className="grow">
                      <b className="px">{clan.name}</b>
                      <div className="small muted">{membersText}</div>
                      <div className="small muted">
                        {plural(hubCount, 'hub', 'hubs')} · {plural(strongCount, 'Stronghold', 'Strongholds')}
                      </div>
                    </div>
                    <Btn
                      disabled={joinNote !== undefined}
                      note={joinNote}
                      onClick={() => {
                        if (joinNote !== undefined) return
                        void game.act(
                          `clan-join:${clan.id}`,
                          () => joinClan(clan.id),
                          `Joined [${clan.tag}]`,
                        )
                      }}
                    >
                      Join
                    </Btn>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </Win>
      <Win title="Found a clan">
        <label className="field">
          <span>Tag</span>
          <input
            type="text"
            value={tag}
            maxLength={4}
            autoComplete="off"
            autoCapitalize="characters"
            onChange={(event) => {
              setTag(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4))
            }}
          />
          <small className="muted">2 to 4 letters or numbers</small>
        </label>
        <label className="field">
          <span>Name</span>
          <input
            type="text"
            value={name}
            maxLength={32}
            autoComplete="off"
            onChange={(event) => setName(event.target.value)}
          />
          <small className="muted">2 to 32 characters</small>
        </label>
        <Btn
          kind={armed ? 'armed' : 'gold'}
          wide
          disabled={foundBlocked}
          note={foundNote}
          onClick={() => {
            void handleFound()
          }}
        >
          {armed && cost !== null
            ? `Confirm: ${formatTokens(cost)} Tokens`
            : cost === null
              ? 'Found a clan'
              : `Found it for ${formatTokens(cost)} Tokens`}
        </Btn>
      </Win>
    </div>
  )
}

function ClanHome({ clan }: { clan: Clan }) {
  const game = useGame()
  const { config, busy, online, now } = game
  const role: ClanRole = game.myRole ?? 'member'
  const ids = memberIds(clan)
  const myHubs = game.hubs.filter((hub) => hub.owner_id !== null && ids.has(hub.owner_id))
  const strongCount = new Set(
    game.strongholds.filter((entry) => entry.clan_id === clan.id).map((entry) => entry.block),
  ).size

  const [amount, setAmount] = useState('')
  const [leaveArmed, setLeaveArmed] = useState<{ clanId: string; kind: 'disband' | 'leave' } | null>(null)
  const leaveKind: 'disband' | 'leave' = role === 'leader' ? 'disband' : 'leave'
  const armedLeave = leaveArmed?.clanId === clan.id && leaveArmed.kind === leaveKind

  useEffect(() => {
    if (!leaveArmed) return
    const timeout = window.setTimeout(() => setLeaveArmed(null), 5000)
    return () => window.clearTimeout(timeout)
  }, [leaveArmed])

  useEffect(() => {
    if (leaveArmed && (leaveArmed.clanId !== clan.id || leaveArmed.kind !== leaveKind)) {
      setLeaveArmed(null)
    }
  }, [leaveArmed, clan.id, leaveKind])

  const activeSieges = game.sieges.filter((siege) => Date.parse(siege.ends_at) > game.now)
  const siegeRows: { hub: (typeof game.hubs)[number]; siege: Siege }[] = []
  for (const siege of activeSieges) {
    const hub = game.hubs.find((entry) => String(entry.id) === String(siege.asset_id))
    if (!hub) continue
    const ours = hub.owner_id !== null && ids.has(hub.owner_id)
    if (siege.clan_id === clan.id || ours) siegeRows.push({ hub, siege })
  }

  const parsedAmount = parseTokens(amount)
  const amountEmpty = amount === ''
  const amountInvalid = !amountEmpty && parsedAmount === null

  let donateNote: string | undefined
  if (!online) donateNote = "You're offline. Try again in a moment."
  else if (busy !== null) donateNote = 'One action at a time.'
  else if (amountInvalid) donateNote = 'Enter a whole number of Tokens above zero.'
  else if (parsedAmount !== null && game.wallet === null) donateNote = 'Loading your wallet.'
  else if (parsedAmount !== null && game.wallet !== null && parsedAmount > game.wallet) {
    donateNote = `You need ${formatTokens(parsedAmount - game.wallet)} more Tokens`
  }
  const donateBlocked = donateNote !== undefined || parsedAmount === null

  const canWithdraw = role === 'leader' || role === 'officer'
  let withdrawNote: string | undefined
  if (!canWithdraw) withdrawNote = 'Only officers and leaders can withdraw.'
  else if (!online) withdrawNote = "You're offline. Try again in a moment."
  else if (busy !== null) withdrawNote = 'One action at a time.'
  else if (amountInvalid) withdrawNote = 'Enter a whole number of Tokens above zero.'
  else if (parsedAmount !== null && parsedAmount > clan.treasury) withdrawNote = 'The treasury does not have that much.'
  const withdrawBlocked = withdrawNote !== undefined || parsedAmount === null

  const handleDonate = async () => {
    if (donateBlocked || parsedAmount === null) return
    const ok = await game.act(
      'clan-donate',
      () => donateClan(parsedAmount),
      `Donated ${formatTokens(parsedAmount)} Tokens`,
    )
    if (ok) setAmount('')
  }

  const handleWithdraw = async () => {
    if (withdrawBlocked || parsedAmount === null) return
    const ok = await game.act(
      'clan-withdraw',
      () => withdrawClan(parsedAmount),
      `Withdrew ${formatTokens(parsedAmount)} Tokens`,
    )
    if (ok) setAmount('')
  }

  const handleLeave = async () => {
    if (busy !== null || !online) return
    if (!armedLeave) {
      setLeaveArmed({ clanId: clan.id, kind: leaveKind })
      return
    }
    setLeaveArmed(null)
    const action = role === 'leader' ? disbandClan : leaveClan
    const key = role === 'leader' ? 'clan-disband' : 'clan-leave'
    const success = role === 'leader' ? `Disbanded [${clan.tag}]` : `Left [${clan.tag}]`
    await game.act(key, action, success)
  }

  let leaveNote: string | undefined
  if (!online) leaveNote = "You're offline. Try again in a moment."
  else if (busy !== null) leaveNote = 'One action at a time.'
  const leaveBlocked = leaveNote !== undefined

  const sortedMembers = [...clan.members].sort((a, b) => {
    const byRole = roleRank[a.role] - roleRank[b.role]
    if (byRole !== 0) return byRole
    return memberName(a).localeCompare(memberName(b)) || a.user_id.localeCompare(b.user_id)
  })

  const leaveLine =
    role === 'leader'
      ? `Disband [${clan.tag}] for good? The treasury comes to you.`
      : `Leave [${clan.tag}]?${
        config === null ? '' : ` You wait ${config.clan_wait_hours} hours before joining another.`
      }`

  return (
    <div className="stack">
      <Win>
        <div className="so-clan-pennant" style={swatchStyle(clan)}>
          <span>{clan.tag}</span>
        </div>
        <h1>{clan.name}</h1>
        <dl className="so-facts">
          <div className="well">
            <dt>Your role</dt>
            <dd>{roleName(role)}</dd>
          </div>
          <div className="well">
            <dt>Members</dt>
            <dd>{config === null ? clan.members.length : `${clan.members.length} of ${config.clan_max_members}`}</dd>
          </div>
          <div className="well">
            <dt>Hubs</dt>
            <dd>{formatTokens(myHubs.length)}</dd>
          </div>
          <div className="well">
            <dt>Strongholds</dt>
            <dd>{formatTokens(strongCount)}</dd>
          </div>
          <div className="well">
            <dt>Treasury</dt>
            <dd><Tok n={clan.treasury} /></dd>
          </div>
        </dl>
      </Win>

      {siegeRows.length > 0 && (
        <Win title="Under siege">
          <ul className="list">
            {siegeRows.map(({ hub, siege }) => {
              const attacking = siege.clan_id === clan.id
              const status = attacking ? 'Besieging' : 'Under siege'
              const nextStrip = Date.parse(siege.next_strip_at)
              const strike =
                nextStrip <= now ? 'Strike ready' : `Next strike in ${timeLeft(nextStrip, now)}`
              return (
                <li key={hub.id} data-key={`siege-row:${hub.id}`}>
                  <button
                    type="button"
                    className="line"
                    onClick={() => game.open({ name: 'hub', id: hub.id })}
                  >
                    <Icon name="swords" size={20} />
                    <span className="grow">
                      <b>{hub.name}</b>
                      <span className="small muted so-block">
                        Time left {timeLeft(Date.parse(siege.ends_at), now)}. {strike}.
                      </span>
                    </span>
                    <span className={`tag ${attacking ? 'mine' : 'bad'}`}>{status}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </Win>
      )}

      <Win title="Treasury">
        <label className="field">
          <span>Amount</span>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            autoComplete="off"
            value={amount}
            onChange={(event) => setAmount(event.target.value)}
          />
        </label>
        <div className="so-actions">
          <Btn
            kind="gold"
            disabled={donateBlocked}
            note={donateNote}
            onClick={() => {
              void handleDonate()
            }}
          >
            Donate
          </Btn>
          <Btn
            disabled={withdrawBlocked}
            note={withdrawNote}
            onClick={() => {
              void handleWithdraw()
            }}
          >
            Withdraw
          </Btn>
        </div>
      </Win>

      <Win title="Land">
        {myHubs.length === 0 ? (
          <p className="muted">No land yet. Hubs your members buy count for the clan.</p>
        ) : (
          <ul className="list">
            {myHubs.map((hub) => {
              const layers = activeLayers(hub, now).length
              const siege = activeSieges.find((entry) => String(entry.asset_id) === String(hub.id))
              const status = siege ? (siege.clan_id === clan.id ? 'Besieging' : 'Under siege') : null
              return (
                <li key={hub.id} data-key={`land-row:${hub.id}`}>
                  <button
                    type="button"
                    className="line"
                    onClick={() => game.open({ name: 'hub', id: hub.id })}
                  >
                    <span className="grow">
                      <b>{hub.name}</b>
                      <span className="small muted so-block">
                        Owner {ownerLabel(hub, hub.owner_id === game.me)} · {plural(layers, 'layer', 'layers')}
                      </span>
                    </span>
                    {status && (
                      <span className={`tag ${status === 'Besieging' ? 'mine' : 'bad'}`}>{status}</span>
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </Win>

      <Win title="Members">
        <ul className="list">
          {sortedMembers.map((member) => {
            const name = memberName(member)
            const isSelf = member.user_id === game.me
            const held = game.hubs.filter((hub) => hub.owner_id === member.user_id).length
            const canManage = role === 'leader' && !isSelf
            return (
              <li key={member.user_id} data-key={`member-row:${member.user_id}`}>
                <div className="line">
                  <span className="grow">
                    <b>{name}{isSelf ? ' (You)' : ''}</b>
                    <span className="small muted so-block">{plural(held, 'hub', 'hubs')} held</span>
                  </span>
                  <span className="tag">{roleName(member.role)}</span>
                  {canManage && (
                    <Btn onClick={() => game.open({ name: 'member', userId: member.user_id })}>
                      Manage
                    </Btn>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      </Win>

      <Win>
        <Btn
          kind={armedLeave ? 'armed' : 'danger'}
          wide
          disabled={leaveBlocked}
          note={leaveNote}
          onClick={() => {
            void handleLeave()
          }}
        >
          {armedLeave
            ? role === 'leader' ? 'Confirm: disband clan' : 'Confirm: leave clan'
            : role === 'leader' ? 'Disband' : 'Leave clan'}
        </Btn>
        <p className="small muted">{leaveLine}</p>
        {role === 'leader' && clan.members.length > 1 && (
          <p className="small muted">To leave, make someone else leader first.</p>
        )}
      </Win>
    </div>
  )
}

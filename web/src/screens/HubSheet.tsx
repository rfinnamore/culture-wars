import type { CSSProperties, ReactNode } from 'react'
import { useGame } from '../game'
import { fortify, startSiege, stripLayer } from '../lib/api'
import type { GameConfig, Hub } from '../lib/api'
import { BIOMES } from '../lib/creatures'
import { formatTokens } from '../lib/format'
import { activeLayers, clanColor, clanTouches, timeLeft } from '../lib/war'
import { Btn } from '../ui/Btn'
import { BuyButton } from '../ui/BuyButton'
import { Habitat } from '../ui/Habitat'
import { Icon } from '../ui/Icon'
import { Scene } from '../ui/Scene'
import { Tok } from '../ui/Tok'
import { Win } from '../ui/Win'
import { HubRow } from './HubList'
import './map.css'

export interface HubSheetProps {
  id: string
}

// economy_config.rent_cap_hours is not exposed by GameConfig; the database default is 24 hours.
const RENT_CAP_SECONDS = 24 * 3600

function bps(value: number): string {
  return `${Number((value / 100).toFixed(2))}%`
}

function rentDue(hub: Hub, now: number, isStronghold: boolean, config: GameConfig | null): number {
  if (hub.owner_id === null || hub.rent_per_day === 0 || hub.rent_from === null) return 0
  const started = Date.parse(hub.rent_from)
  if (!Number.isFinite(started)) return 0
  const elapsed = Math.max(0, (now - started) / 1000)
  const capped = Math.min(elapsed, RENT_CAP_SECONDS)
  const bonus = isStronghold && config ? 10000 + config.stronghold_bonus_bps : 10000
  return Math.floor((hub.rent_per_day * capped * bonus) / (86400 * 10000))
}

function ownerName(hub: Hub, mine: string): string {
  if (hub.owner_id === null) return 'Nobody'
  if (hub.owner_id === mine) return hub.owner?.username ?? 'You'
  return hub.owner?.username ?? 'Unknown owner'
}

function neighbours(hubId: string, edges: { a_hub_id: string; b_hub_id: string }[]): string[] {
  return edges.flatMap((edge) => (
    String(edge.a_hub_id) === String(hubId)
      ? [String(edge.b_hub_id)]
      : String(edge.b_hub_id) === String(hubId)
        ? [String(edge.a_hub_id)]
        : []
  ))
}

export function HubSheet({ id }: HubSheetProps) {
  const game = useGame()
  const hub = game.hubs.find((candidate) => String(candidate.id) === String(id))
  if (!hub) return <p className="muted">Hub not found.</p>

  const now = game.now
  const config = game.config
  const mine = hub.owner_id === game.me
  const ownerClan = hub.owner_id === null ? undefined : game.clanOf.get(hub.owner_id)
  const myClan = game.myClan
  const stronghold = game.strongholds.find((entry) => String(entry.asset_id) === String(hub.id))
  const inStrong = stronghold !== undefined
  const active = activeLayers(hub, now)
  const layerCount = active.length
  const fortified = layerCount > 0
  const breachedUntil = hub.breached_until === null ? 0 : Date.parse(hub.breached_until)
  const breached = breachedUntil > now
  const sameClan = myClan !== null && ownerClan !== undefined && ownerClan.id === myClan.id
  const canManage = mine || sameClan
  const officer = game.myRole === 'officer' || game.myRole === 'leader'
  const offline = !game.online
  const busy = game.busy !== null
  const wallet = game.wallet
  const offlineNote = "You're offline. Try again in a moment."
  const busyNote = 'One action at a time.'
  const walletNote = 'Your wallet is still loading.'

  const activeSieges = game.sieges.filter(
    (siege) => String(siege.asset_id) === String(hub.id) && Date.parse(siege.ends_at) > now,
  )
  const siege = activeSieges[0]
  const mySiege = myClan ? activeSieges.find((entry) => entry.clan_id === myClan.id) : undefined

  const rentBase = Math.floor(hub.rent_per_day || 0)
  const layerCost = hub.layer_cost

  const totalDue = game.hubs
    .filter((entry) => entry.owner_id === game.me)
    .reduce((sum, entry) => sum + rentDue(
      entry,
      now,
      game.strongholds.some((item) => String(item.asset_id) === String(entry.id)),
      config,
    ), 0)

  const colour = ownerClan ? clanColor(ownerClan.id) : '#6d6590'
  const biome = hub.biome ?? 'solar-dunes'
  const owner = ownerName(hub, game.me)

  let action: ReactNode = null

  if (hub.owner_id === null) {
    action = null
  } else if (canManage) {
    const maxed = config !== null && layerCount >= config.max_layers
    const shortBy = wallet !== null ? layerCost - wallet : 0
    const why = offline
      ? offlineNote
      : busy
        ? busyNote
        : wallet === null
          ? walletNote
          : breached
            ? 'That hub is breached. Wait for it to settle.'
            : maxed
              ? 'That hub is already at maximum layers.'
              : shortBy > 0
                ? `You need ${formatTokens(shortBy)} more Tokens`
                : undefined
    action = (
      <>
        <Btn
          kind="gold"
          wide
          disabled={why !== undefined}
          note={why}
          onClick={() => {
            if (why !== undefined) return
            void game.act(
              `fortify:${hub.id}`,
              () => fortify(hub.id, layerCost),
              `Added a layer to ${hub.name}`,
            )
          }}
        >
          Fortify for {formatTokens(layerCost)} Tokens
        </Btn>
        {config && <p className="small muted">Each layer lasts {config.layer_hours} hours.</p>}
      </>
    )
  } else if (mySiege) {
    const nextStrip = Date.parse(mySiege.next_strip_at)
    const wait = nextStrip > now
    const shortBy = wallet !== null ? layerCost - wallet : 0
    const why = offline
      ? offlineNote
      : busy
        ? busyNote
        : wait
          ? `Costs ${formatTokens(layerCost)} Tokens.`
          : wallet === null
            ? walletNote
            : shortBy > 0
              ? `You need ${formatTokens(shortBy)} more Tokens`
              : undefined
    action = (
      <Btn
        kind="gold"
        wide
        disabled={why !== undefined}
        note={why}
        onClick={() => {
          if (why !== undefined) return
          void game.act(
            `strip:${hub.id}`,
            () => stripLayer(hub.id, layerCost),
            `Stripped a layer from ${hub.name}`,
          )
        }}
      >
        {wait ? `Next strike in ${timeLeft(nextStrip, now)}` : `Strike for ${formatTokens(layerCost)} Tokens`}
      </Btn>
    )
  } else if (config) {
    const treasury = myClan ? myClan.treasury : 0
    const touches = myClan !== null && clanTouches(hub.id, myClan.id, game.hubs, game.edges, game.clanOf)
    let why: string | undefined
    if (offline) why = offlineNote
    else if (busy) why = busyNote
    else if (!myClan) why = 'Join a clan to besiege this hub.'
    else if (!officer) why = 'Only your leader or an officer can start a siege.'
    else if (layerCount === 0) why = 'That hub is not fortified.'
    else if (ownerClan && ownerClan.id === myClan.id) why = 'That hub belongs to your clan.'
    else if (!ownerClan) why = 'That hub is not held by a rival clan.'
    else if (!touches) why = "Your clan needs a hub next to this one to besiege it."
    else if (siege) {
      why = myClan && siege.clan_id === myClan.id
        ? 'Your clan is already besieging that hub.'
        : 'That hub is already under siege.'
    } else if (treasury < config.siege_cost) {
      why = `The treasury needs ${formatTokens(config.siege_cost - treasury)} more Tokens.`
    }
    action = (
      <>
        <Btn
          kind="gold"
          wide
          disabled={why !== undefined}
          note={why}
          onClick={() => {
            if (why !== undefined) return
            void game.act(
              `siege:${hub.id}`,
              () => startSiege(hub.id),
              `Siege started on ${hub.name}`,
            )
          }}
        >
          Start a siege for {formatTokens(config.siege_cost)} Tokens
        </Btn>
        {myClan && (
          <p className="small muted">
            Your treasury pays and holds {formatTokens(treasury)} Tokens.
            {' '}Lasts {config.siege_hours} hours, one strike every {config.strip_minutes} minutes.
          </p>
        )}
      </>
    )
  }

  const nextHubs = neighbours(hub.id, game.edges)
    .map((neighbourId) => game.hubs.find((entry) => String(entry.id) === String(neighbourId)))
    .filter((entry): entry is Hub => entry !== undefined)

  const collectWhy = offline
    ? offlineNote
    : busy
      ? busyNote
      : totalDue <= 0
        ? 'Nothing to collect yet.'
        : undefined

  return (
    <div className="hub-sheet stack mp-hub-sheet">
      <div className="stage mp-hub-stage" style={{ height: 236 }}>
        <Scene biome={biome} />
        <span className="shade" />
        <div className="hero">
          <div
            className={`mp-crest${mine ? ' mine' : ''}`}
            style={{ '--c': colour } as CSSProperties}
          >
            <Icon name={biome} size={44} label={BIOMES[hub.biome ?? ''] ?? 'Habitat'} />
          </div>
        </div>
      </div>

      <div className="row">
        {hub.biome && <Habitat biome={hub.biome} />}
        {inStrong && (
          <span className="tag" style={{ '--c': 'var(--gold)' } as CSSProperties}>Stronghold</span>
        )}
        {siege && (
          <span className="tag bad">
            <Icon name="swords" size={14} />
            Under siege
          </span>
        )}
        {breached && <span className="tag bad">Breached</span>}
      </div>

      <div className="win stack">
        <div className="mp-price-row">
          <div>
            <div className="muted small">
              {mine && !fortified ? 'Anyone can take it for' : 'Price'}
            </div>
            <div style={{ fontSize: 24 }}><Tok n={hub.current_price} size={24} /></div>
          </div>
          <div className="mp-price-owner">
            <div className="muted small">Owner</div>
            <b className={mine ? 'tag mine' : undefined}>{owner}</b>
            {ownerClan && <span className="muted small mp-owner-tag"> [{ownerClan.tag}]</span>}
          </div>
        </div>
        {fortified && (
          <p className="note warn">Fortified. It can't be bought until its layers are gone.</p>
        )}
        <p className="small muted">
          Pays {formatTokens(rentBase)} Tokens a day
          {inStrong && config ? ` +${bps(config.stronghold_bonus_bps)} Stronghold` : ''}
        </p>
        {mine && !fortified && config && (
          <p className="small muted">
            If someone takes it, you get the price minus a {bps(config.fee_bps)} fee.
          </p>
        )}
        {mine ? (
          <Btn
            kind="gold"
            wide
            disabled={collectWhy !== undefined}
            note={collectWhy}
            onClick={() => {
              if (collectWhy !== undefined) return
              game.claim()
            }}
          >
            Collect {formatTokens(totalDue)} Tokens rent
          </Btn>
        ) : (
          <BuyButton asset={hub} />
        )}
      </div>

      <Win title="Defences">
        <div className="row mp-defence-meta">
          {config && (
            <span
              className="pips mp-layer-pips"
              style={{ '--c': 'var(--ink)' } as CSSProperties}
              aria-hidden="true"
            >
              {Array.from({ length: config.max_layers }, (_, index) => (
                <i key={index} className={index < layerCount ? 'on' : ''} />
              ))}
            </span>
          )}
          <span className="px">
            {config ? `${layerCount} of ${config.max_layers} layers` : `${layerCount} layers`}
          </span>
        </div>
        {layerCount > 0 && (
          <p className="small muted">Next layer crumbles in {timeLeft(active[0], now)}</p>
        )}
        {activeSieges.map((entry) => {
          const tag = game.clans?.find((clan) => clan.id === entry.clan_id)?.tag ?? '???'
          return (
            <p key={entry.id} className="small">
              [{tag}] is besieging this hub. {timeLeft(Date.parse(entry.ends_at), now)} left.
            </p>
          )
        })}
        {breached && (
          <p className="small">
            Breached. Nobody can fortify it for {timeLeft(breachedUntil, now)}.
          </p>
        )}
        {action}
      </Win>

      <Win title="Next door">
        {nextHubs.length === 0 ? (
          <p className="muted">No hubs next door.</p>
        ) : (
          <ul className="list">
            {nextHubs.map((entry) => (
              <li key={entry.id}><HubRow hub={entry} /></li>
            ))}
          </ul>
        )}
      </Win>
    </div>
  )
}

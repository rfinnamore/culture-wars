import '../War.css'
import { fortify, startSiege, stripLayer } from '../lib/api'
import type { Clan, GameConfig, Hub, HubEdge, Siege } from '../lib/api'
import { formatTokens } from '../lib/format'
import { activeLayers, clanTouches, timeLeft } from '../lib/war'

interface WarPanelProps {
  hub: Hub
  userId: string
  myClan: Clan | null
  clanOf: Map<string, Clan>
  sieges: Siege[]
  hubs: Hub[]
  edges: HubEdge[]
  clans: Clan[]
  config: GameConfig | null
  now: number
  balance: number | null
  busy: string | null
  onAction: (key: string, action: () => Promise<void>, success: string) => void
}

export function WarPanel({
  hub,
  userId,
  myClan,
  clanOf,
  sieges,
  hubs,
  edges,
  clans,
  config,
  now,
  balance,
  busy,
  onAction,
}: WarPanelProps) {
  if (hub.owner_id === null || config === null) return null

  const layers = activeLayers(hub, now)
  const layerCount = layers.length
  const breachedUntil = hub.breached_until === null ? 0 : Date.parse(hub.breached_until)
  const breached = breachedUntil > now
  const ownerClan = hub.owner_id === null ? undefined : clanOf.get(hub.owner_id)
  const isOwner = hub.owner_id === userId
  const sameClan = myClan !== null && ownerClan?.id === myClan.id
  const canManage = isOwner || sameClan
  const runningSieges = sieges.filter((siege) => Date.parse(siege.ends_at) > now)

  if (!canManage && layerCount === 0) {
    if (!breached) return null
    return (
      <section className="war-panel" aria-labelledby="war-heading">
        <h3 id="war-heading" className="war-heading">Defences</h3>
        <p className="war-line war-breach">Breached. Nobody can fortify it for {timeLeft(breachedUntil, now)}.</p>
      </section>
    )
  }

  const myRole = myClan?.members.find((member) => member.user_id === userId)?.role
  const mySiege = myClan ? runningSieges.find((siege) => siege.clan_id === myClan.id) : undefined
  const nextStrip = mySiege ? Date.parse(mySiege.next_strip_at) : 0
  const stripWaiting = mySiege !== undefined && nextStrip > now
  const touches = myClan !== null && clanTouches(hub.id, myClan.id, hubs, edges, clanOf)
  const canStart = !canManage && myClan !== null && layerCount > 0 && (myRole === 'leader' || myRole === 'officer') && touches && mySiege === undefined
  const treasuryShort = myClan !== null && myClan.treasury < config.siege_cost

  let whyNot: string | null = null
  if (!canManage && myClan === null) {
    whyNot = 'Join a clan to besiege this hub.'
  } else if (!canManage && myRole !== 'leader' && myRole !== 'officer') {
    whyNot = 'Only your leader or an officer can start a siege.'
  } else if (!canManage && !touches) {
    whyNot = 'Your clan needs a hub next to this one to besiege it.'
  }

  const fortifyDisabled = busy !== null
    || layerCount >= config.max_layers
    || breached
    || balance === null
    || balance < hub.layer_cost

  return (
    <section className="war-panel" aria-labelledby="war-heading">
      <h3 id="war-heading" className="war-heading">Defences</h3>
      <div className="war-layers">
        <span className="war-pips" aria-hidden="true">
          {Array.from({ length: config.max_layers }, (_, index) => (
            <span key={index} className={`war-pip${index < layerCount ? ' filled' : ''}`} />
          ))}
        </span>
        <span className="war-layers-text">{layerCount} of {config.max_layers} layers</span>
      </div>
      {layerCount > 0 && (
        <p className="war-line">Next one crumbles in {timeLeft(layers[0], now)}</p>
      )}
      {breached && (
        <p className="war-line war-breach">Breached. Nobody can fortify it for {timeLeft(breachedUntil, now)}.</p>
      )}
      {runningSieges.map((siege) => {
        const tag = clans.find((clan) => clan.id === siege.clan_id)?.tag ?? '???'
        return (
          <p key={siege.id} className="war-line war-siege-line">
            [{tag}] is besieging this hub. Ends in {timeLeft(Date.parse(siege.ends_at), now)}.
          </p>
        )
      })}
      {canManage && (
        <>
          <button
            type="button"
            className="war-button"
            disabled={fortifyDisabled}
            onClick={() => onAction(
              `fortify:${hub.id}`,
              () => fortify(hub.id, hub.layer_cost),
              `Added a layer to ${hub.name}`,
            )}
          >
            Add a layer for {formatTokens(hub.layer_cost)} T
          </button>
          <p className="war-note">Each layer lasts {config.layer_hours} hours.</p>
        </>
      )}
      {!canManage && mySiege && (
        <button
          type="button"
          className="war-button"
          disabled={busy !== null || stripWaiting}
          onClick={() => onAction(
            `strip:${hub.id}`,
            () => stripLayer(hub.id, hub.layer_cost),
            `Stripped a layer from ${hub.name}`,
          )}
        >
          {stripWaiting
            ? `Next strike in ${timeLeft(nextStrip, now)}`
            : `Strip a layer for ${formatTokens(hub.layer_cost)} T`}
        </button>
      )}
      {!canManage && !mySiege && canStart && myClan && (
        <>
          <button
            type="button"
            className="war-button"
            disabled={busy !== null || treasuryShort}
            onClick={() => onAction(
              `siege:${hub.id}`,
              () => startSiege(hub.id),
              `Siege started on ${hub.name}`,
            )}
          >
            Start a siege for {formatTokens(config.siege_cost)} T
          </button>
          <p className="war-note">
            Your treasury pays and holds {formatTokens(myClan.treasury)} T.
            {' '}Lasts {config.siege_hours} hours, one strike every {config.strip_minutes} minutes.
          </p>
        </>
      )}
      {!canManage && !mySiege && !canStart && whyNot !== null && layerCount > 0 && (
        <p className="war-line">{whyNot}</p>
      )}
    </section>
  )
}

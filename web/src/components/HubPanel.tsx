import { useCallback, useEffect, useRef } from 'react'
import '../Map.css'
import type { Clan, GameConfig, Hub, HubEdge, Siege, StrongholdHub } from '../lib/api'
import { formatTokens, ownerLabel } from '../lib/format'
import { activeLayers } from '../lib/war'
import { WarPanel } from './WarPanel'

interface HubPanelProps {
  hub: Hub
  isMine: boolean
  armed: boolean
  busy: boolean
  locked: boolean
  onBuyClick: (hub: Hub) => void
  onClaim: (assetId: string) => void
  onClose: () => void
  userId: string
  myClan: Clan | null
  clanOf: Map<string, Clan>
  sieges: Siege[]
  strongholds: StrongholdHub[]
  hubs: Hub[]
  edges: HubEdge[]
  clans: Clan[]
  config: GameConfig | null
  now: number
  balance: number | null
  actionBusy: string | null
  onAction: (key: string, action: () => Promise<void>, success: string) => void
}

function formatBps(bps: number): string {
  const whole = Math.floor(bps / 100)
  const fraction = bps % 100
  if (fraction === 0) return `${whole}%`
  return `${whole}.${String(fraction).padStart(2, '0').replace(/0+$/, '')}%`
}

export function HubPanel({
  hub,
  isMine,
  armed,
  busy,
  locked,
  onBuyClick,
  onClaim,
  onClose,
  userId,
  myClan,
  clanOf,
  sieges,
  strongholds,
  hubs,
  edges,
  clans,
  config,
  now,
  balance,
  actionBusy,
  onAction,
}: HubPanelProps) {
  const panelRef = useRef<HTMLElement>(null)

  // Keyboard players land in the panel when it opens and back on the marker when it closes.
  useEffect(() => panelRef.current?.focus({ preventScroll: true }), [hub.id])
  const close = useCallback(() => {
    document.getElementById(`hub-marker-${hub.id}`)?.focus({ preventScroll: true })
    onClose()
  }, [hub.id, onClose])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [close])

  const ownerClan = hub.owner_id === null ? undefined : clanOf.get(hub.owner_id)
  const isStronghold = strongholds.some((stronghold) => stronghold.asset_id === hub.id)
  const fortified = activeLayers(hub, now).length > 0
  const hubSieges = sieges.filter((siege) => siege.asset_id === hub.id)

  return (
    <section className="hub-panel" ref={panelRef} tabIndex={-1} aria-labelledby="hub-panel-name">
      <div className="hub-panel-top">
        <div>
          {hub.country_code && <span className="hub-panel-country">{hub.country_code}</span>}
          <h2 id="hub-panel-name" className="hub-panel-name">{hub.name}</h2>
        </div>
        <button type="button" className="hub-panel-close" onClick={close}>
          Close
        </button>
      </div>
      <div className="hub-panel-price">
        {formatTokens(hub.current_price)} <span>T</span>
      </div>
      <div className="hub-panel-meta">
        <span>
          Owner <strong>{ownerLabel(hub, isMine)}</strong>
          {ownerClan && <> <span className="hub-owner-tag">[{ownerClan.tag}]</span></>}
        </span>
        <span>
          Earns {formatTokens(hub.rent_per_day)} T/day
          {isStronghold && config !== null && (
            <> <span className="hub-rent-bonus">+{formatBps(config.stronghold_bonus_bps)} Stronghold bonus</span></>
          )}
        </span>
      </div>
      {fortified && (
        <p className="hub-fortified-note">Fortified. It cannot be bought until its layers are gone.</p>
      )}
      {isMine ? (
        <button type="button" className="card-button claim-button" disabled={locked} onClick={() => onClaim(hub.id)}>
          {busy ? 'Claiming...' : 'Claim rent'}
        </button>
      ) : !fortified && (
        <button
          type="button"
          className={`card-button${armed ? ' armed' : ''}`}
          disabled={locked}
          onClick={() => onBuyClick(hub)}
        >
          {busy ? 'Buying...' : armed ? `Confirm ${formatTokens(hub.current_price)} T` : `Buy for ${formatTokens(hub.current_price)} T`}
        </button>
      )}
      <WarPanel
        hub={hub}
        userId={userId}
        myClan={myClan}
        clanOf={clanOf}
        sieges={hubSieges}
        hubs={hubs}
        edges={edges}
        clans={clans}
        config={config}
        now={now}
        balance={balance}
        busy={actionBusy}
        onAction={onAction}
      />
    </section>
  )
}

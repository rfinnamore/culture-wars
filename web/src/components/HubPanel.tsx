import { useCallback, useEffect, useRef } from 'react'
import '../Map.css'
import type { Hub } from '../lib/api'
import { formatTokens, ownerLabel } from '../lib/format'

interface HubPanelProps {
  hub: Hub
  isMine: boolean
  armed: boolean
  busy: boolean
  locked: boolean
  onBuyClick: (hub: Hub) => void
  onClaim: (assetId: string) => void
  onClose: () => void
}

export function HubPanel({ hub, isMine, armed, busy, locked, onBuyClick, onClaim, onClose }: HubPanelProps) {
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
        <span>Owner <strong>{ownerLabel(hub, isMine)}</strong></span>
        <span>Earns {formatTokens(hub.rent_per_day)} T/day</span>
      </div>
      {isMine ? (
        <button type="button" className="card-button claim-button" disabled={locked} onClick={() => onClaim(hub.id)}>
          {busy ? 'Claiming...' : 'Claim rent'}
        </button>
      ) : (
        <button
          type="button"
          className={`card-button${armed ? ' armed' : ''}`}
          disabled={locked}
          onClick={() => onBuyClick(hub)}
        >
          {busy ? 'Buying...' : armed ? `Confirm ${formatTokens(hub.current_price)} T` : `Buy for ${formatTokens(hub.current_price)} T`}
        </button>
      )}
    </section>
  )
}

import { useState } from 'react'
import type { Card, Hub, Market } from '../lib/api'
import { formatTokens, ownerLabel } from '../lib/format'

interface AdminViewProps {
  assets: (Hub | Card)[]
  markets: Market[]
  userId: string
  busy: string | null
  onRetire: (asset: Hub | Card) => void
}

export function AdminView({ assets, markets, userId, busy, onRetire }: AdminViewProps) {
  const [query, setQuery] = useState('')
  const [confirmingId, setConfirmingId] = useState<string | null>(null)
  const normalizedQuery = query.trim().toLocaleLowerCase()
  const marketName = (asset: Hub | Card) => asset.kind === 'hub'
    ? 'Hub'
    : markets.find((market) => market.id === (asset as Card).market_id)?.name ?? 'Culture'
  const visibleAssets = assets
    .filter((asset) => {
      if (!normalizedQuery) return true
      return [asset.name, marketName(asset), ownerLabel(asset, asset.owner_id === userId), asset.owner?.username ?? '']
        .some((value) => value.toLocaleLowerCase().includes(normalizedQuery))
    })
    .sort((a, b) => a.name.localeCompare(b.name) || Number(a.id) - Number(b.id))

  return (
    <section className="board-panel admin-board" aria-labelledby="admin-heading">
      <div className="section-heading board-heading">
        <div>
          <span className="eyebrow">Admin</span>
          <h1 id="admin-heading">Retire</h1>
        </div>
        <span className="hub-count">{assets.length} assets</span>
      </div>
      <p className="admin-help">Retiring removes it from the game for good. The owner gets back what they last paid, plus rent owed.</p>
      <div className="admin-search">
        <label htmlFor="admin-asset-search">Search assets</label>
        <input
          id="admin-asset-search"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Name, market or owner"
          autoComplete="off"
        />
      </div>
      {visibleAssets.length === 0 ? (
        <p className="empty-state">No assets match your search.</p>
      ) : (
        <ul className="admin-list">
          {visibleAssets.map((asset) => {
            const confirming = confirmingId === asset.id
            const retiring = busy === `retire:${asset.id}`
            return (
              <li className="admin-row" key={asset.id}>
                <div className="admin-asset">
                  <strong className="admin-asset-name">{asset.name}</strong>
                  <span className="admin-asset-meta">
                    #{asset.id} · {marketName(asset)} · {ownerLabel(asset, asset.owner_id === userId)} · {formatTokens(asset.current_price)} T
                  </span>
                </div>
                {confirming && <p className="admin-confirm">Retire {asset.name} for good?</p>}
                <div className="admin-row-actions">
                  {confirming ? (
                    <>
                      <button
                        type="button"
                        className="admin-danger"
                        disabled={busy !== null}
                        onClick={() => {
                          setConfirmingId(null)
                          onRetire(asset)
                        }}
                      >
                        Yes, retire
                      </button>
                      {/* Same size and place as Retire, so a double tap cancels. */}
                      <button type="button" className="admin-retire" onClick={() => setConfirmingId(null)}>Cancel</button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="admin-retire"
                      disabled={busy !== null}
                      onClick={() => setConfirmingId(asset.id)}
                    >
                      {retiring ? 'Retiring...' : 'Retire'}
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}

import { useState } from 'react'
import { useGame } from '../game'
import { activeLayers } from '../lib/war'
import { Btn } from '../ui/Btn'

type StepId = 'hub' | 'card' | 'clan' | 'warn'

interface Step {
  id: StepId
  text: string
  action?: { label: string; run: () => void }
}

function storageKey(userId: string): string {
  return `cw-steps:${userId}`
}

function readDismissed(userId: string): StepId[] {
  try {
    const raw = window.localStorage.getItem(storageKey(userId))
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    const valid: StepId[] = ['hub', 'card', 'clan', 'warn']
    return parsed.filter((value): value is StepId => typeof value === 'string' && (valid as string[]).includes(value))
  } catch {
    return []
  }
}

function writeDismissed(userId: string, dismissed: StepId[]): void {
  try {
    window.localStorage.setItem(storageKey(userId), JSON.stringify(dismissed))
  } catch {
    // Ignore storage failures; the step can show again later.
  }
}

function bps(value: number): string {
  return `${Number((value / 100).toFixed(2))}%`
}

export interface GuideProps {
  onShowMap?: () => void
}

export function Guide({ onShowMap }: GuideProps) {
  const game = useGame()
  const [saved, setSaved] = useState<{ userId: string; ids: StepId[] }>(() => ({
    userId: game.me,
    ids: readDismissed(game.me),
  }))
  const dismissed = saved.userId === game.me ? saved.ids : readDismissed(game.me)

  if (!game.ready) return null

  const mine = game.hubs.filter((hub) => hub.owner_id === game.me)
  const ownsHub = mine.length > 0
  const ownsCard = game.cards.some((card) => card.owner_id === game.me)
  const inClan = game.myClan !== null
  const canAfford = game.wallet === null ? null : [...game.hubs]
    .filter((hub) => hub.owner_id === null && hub.current_price <= (game.wallet ?? 0))
    .sort((a, b) => a.current_price - b.current_price || String(a.id).localeCompare(String(b.id)))[0] ?? null

  const steps: Step[] = []

  if (!ownsHub) {
    steps.push({
      id: 'hub',
      text: 'Buy your first hub. It pays rent every day.',
      action: canAfford
        ? { label: `Open ${canAfford.name}`, run: () => game.open({ name: 'hub', id: canAfford.id }) }
        : { label: 'Open the map', run: () => (onShowMap ? onShowMap() : game.go('map')) },
    })
  }
  if (!ownsCard) {
    steps.push({
      id: 'card',
      text: 'Pick a creature at the Exchange. Its pool splits a share each day.',
      action: { label: 'Go to Exchange', run: () => game.go('exchange') },
    })
  }
  if (!inClan) {
    const clanText = game.config
      ? `Join a clan. ${game.config.stronghold_min_hubs} connected hubs make a Stronghold and pay ${bps(game.config.stronghold_bonus_bps)} more rent.`
      : 'Join a clan. Connected hubs make a Stronghold.'
    steps.push({
      id: 'clan',
      text: clanText,
      action: { label: 'See clans', run: () => game.go('clan') },
    })
  }
  if (ownsHub) {
    let exposed: string | null = null
    if (game.myClan) {
      for (const hub of mine) {
        if (activeLayers(hub, game.now).length > 0) continue
        const breachedUntil = hub.breached_until === null ? 0 : Date.parse(hub.breached_until)
        if (breachedUntil > game.now) continue
        const near = game.edges.flatMap((edge) => (
          edge.a_hub_id === hub.id ? [edge.b_hub_id] : edge.b_hub_id === hub.id ? [edge.a_hub_id] : []
        ))
        const rival = near.some((id) => {
          const other = game.hubs.find((candidate) => String(candidate.id) === String(id))
          if (!other || other.owner_id === null) return false
          const clan = game.clanOf.get(other.owner_id)
          return clan !== undefined && clan.id !== game.myClan?.id
        })
        if (rival) {
          exposed = hub.name
          break
        }
      }
    }
    const vulnerable = exposed ? mine.find((hub) => hub.name === exposed) ?? null : null
    steps.push({
      id: 'warn',
      text: vulnerable
        ? `${vulnerable.name} has no layers. Anyone can buy it.`
        : 'Anyone can buy your hubs at their price. Add layers to one you want to keep.',
      action: vulnerable
        ? { label: `Open ${vulnerable.name}`, run: () => game.open({ name: 'hub', id: vulnerable.id }) }
        : undefined,
    })
  }

  const active = steps.find((step) => !dismissed.includes(step.id))
  if (!active) return null

  const dismiss = () => {
    if (dismissed.includes(active.id)) return
    const next = [...dismissed, active.id]
    setSaved({ userId: game.me, ids: next })
    writeDismissed(game.me, next)
  }

  return (
    <aside className="note good mp-guide" aria-label="Next step">
      <p>{active.text}</p>
      <div className="mp-guide-actions">
        {active.action && (
          <Btn onClick={active.action.run}>{active.action.label}</Btn>
        )}
        <Btn onClick={dismiss}>Dismiss</Btn>
      </div>
    </aside>
  )
}

import { useState } from 'react'
import type { Card, GameConfig, Hub } from '../lib/api'
import type { View } from './Tabs'

interface NextStepProps {
  userId: string
  hubs: Hub[]
  cards: Card[]
  inClan: boolean
  config: GameConfig | null
  ready: boolean
  onGo: (view: View) => void
}

type StepId = 'hub' | 'card' | 'clan' | 'warn'

interface Step {
  id: StepId
  label: string
  text: string
  action?: { label: string; view: View }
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
    // Ignore storage failures; the step can simply show again later.
  }
}

export function NextStep({ userId, hubs, cards, inClan, config, ready, onGo }: NextStepProps) {
  const [saved, setSaved] = useState<{ userId: string; ids: StepId[] }>(() => ({
    userId,
    ids: readDismissed(userId),
  }))
  const dismissed = saved.userId === userId ? saved.ids : readDismissed(userId)

  if (!ready) return null

  const ownsHub = hubs.some((hub) => hub.owner_id === userId)
  const ownsCard = cards.some((card) => card.owner_id === userId)

  const steps: Step[] = []
  if (!ownsHub) {
    steps.push({
      id: 'hub',
      label: 'STEP 1 OF 3',
      text: 'Start here: tap a grey hub on the map and buy it. It pays you rent every day.',
    })
  }
  if (!ownsCard) {
    steps.push({
      id: 'card',
      label: 'STEP 2 OF 3',
      text: 'Next: buy a card. Its market pays a share to every card owner each day.',
      action: { label: 'See cards', view: 'cards' },
    })
  }
  if (!inClan) {
    steps.push({
      id: 'clan',
      label: 'STEP 3 OF 3',
      text: config
        ? `Next: join a clan. ${config.stronghold_min_hubs} connected hubs earn ${config.stronghold_bonus_bps / 100}% more, and only clans can lay siege.`
        : 'Next: join a clan. Connected hubs earn more, and only clans can lay siege.',
      action: { label: 'See clans', view: 'clans' },
    })
  }
  if (ownsHub) {
    steps.push({
      id: 'warn',
      label: 'TIP',
      text: 'Anyone can buy your hubs at their price. Add layers to one you want to keep.',
    })
  }

  const active = steps.find((step) => !dismissed.includes(step.id))
  if (!active) return null
  const action = active.action

  const dismiss = () => {
    if (dismissed.includes(active.id)) return
    const next = [...dismissed, active.id]
    setSaved({ userId, ids: next })
    writeDismissed(userId, next)
  }

  return (
    <aside className="next-step" aria-label="Next step">
      <div className="next-step-body">
        <span className="next-step-label">{active.label}</span>
        <p className="next-step-text">{active.text}</p>
      </div>
      <div className="next-step-actions">
        {action && (
          <button type="button" className="next-step-go" onClick={() => onGo(action.view)}>
            {action.label}
          </button>
        )}
        <button type="button" className="next-step-dismiss" onClick={dismiss}>
          Dismiss
        </button>
      </div>
    </aside>
  )
}

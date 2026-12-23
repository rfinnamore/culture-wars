import { useGame } from '../game'
import { STATS } from '../lib/creatures'
import { formatTokens } from '../lib/format'
import './social.css'

function percent(bps: number): string {
  const value = bps / 100
  return `${Number.isInteger(value) ? value : Number(value.toFixed(2))}%`
}

export function HelpSheet() {
  const game = useGame()
  const config = game.config
  const rules =
    config === null
      ? []
      : [
          {
            id: 'buying',
            text: `Anyone can buy anything you own at its price. The price goes up ${percent(config.bump_bps)} after each sale and falls ${percent(config.decay_bps_per_day)} a day.`,
          },
          {
            id: 'hubs',
            text: `Hubs earn rent all day. It stops building up after ${config.rent_cap_hours} hours, so come back and collect. A Stronghold adds ${percent(config.stronghold_bonus_bps)}.`,
          },
          {
            id: 'pools',
            text: `A pool gathers ${percent(config.pool_bps)} of every creature sale and splits once a day. An amount is never guaranteed.`,
          },
          {
            id: 'clans',
            text: `A clan costs ${formatTokens(config.clan_cost)} Tokens to found and holds up to ${config.clan_max_members} members. ${config.stronghold_min_hubs} connected hubs held by one clan make a Stronghold.`,
          },
          {
            id: 'sieges',
            text: `A hub can hold up to ${config.max_layers} layers. A siege lasts ${config.siege_hours} hours and can strike every ${config.strip_minutes} minutes to strip one layer.`,
          },
        ]

  return (
    <div className="stack">
      {rules.length > 0 && (
        <ol className="list so-rules">
          {rules.map((rule) => (
            <li key={rule.id} data-key={`rule:${rule.id}`}>
              {rule.text}
            </li>
          ))}
        </ol>
      )}
      <h3>Stats and natures</h3>
      <ul className="list">
        {STATS.map((stat) => (
          <li key={stat.key} data-key={`stat:${stat.key}`} className="line">
            <span className="grow">
              <b>{stat.name}</b> <span className="muted small">{stat.help}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="small muted">They don't change price, dividends or rent.</p>
    </div>
  )
}

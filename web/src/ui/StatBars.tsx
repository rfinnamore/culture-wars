import type { CSSProperties } from 'react'
import { STATS, natureOf, statsOf } from '../lib/creatures'
import type { Genome } from '../lib/creatures'

const COLOURS = ['#ff8a5c', '#7db8f5', '#c79bff', '#8be36a']

export interface StatBarsProps {
  genome: Genome
}

export function StatBars({ genome }: StatBarsProps) {
  const values = statsOf(genome)
  const nature = natureOf(genome)
  return (
    <div className="stack" style={{ gap: 9 }}>
      {STATS.map((stat, i) => (
        <div className="stat" title={stat.help} key={stat.key}>
          {stat.name}
          <span className="pips" style={{ '--c': COLOURS[i] } as CSSProperties} aria-hidden="true">
            {Array.from({ length: 10 }, (_, n) => (
              <i key={n} className={n < values[i] ? 'on' : ''} />
            ))}
          </span>
          <span>
            {values[i]}
            {i === nature.up && (
              <span className="up">
                ▲<span className="sr"> raised by nature</span>
              </span>
            )}
            {i === nature.down && (
              <span className="down">
                ▼<span className="sr"> lowered by nature</span>
              </span>
            )}
          </span>
        </div>
      ))}
    </div>
  )
}

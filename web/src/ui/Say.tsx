import { useContext, useEffect, useRef, useState } from 'react'
import { GameContext } from '../game'

let lastSaid = ''

function stillNow(): boolean {
  if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true
  return typeof document !== 'undefined' && document.body.classList.contains('still')
}

export interface SayProps {
  name: string
  line: string
}

/** Keyed by its text, so a new line always starts over instead of keeping the old one. */
export function Say(props: SayProps) {
  return <Line key={`${props.name}:${props.line}`} {...props} />
}

function Line({ name, line }: SayProps) {
  const key = `${name}\u0000${line}`
  const game = useContext(GameContext)
  const motion = game?.motion ?? true
  const [shown, setShown] = useState(() => (stillNow() || lastSaid === key ? line : ''))
  const doneRef = useRef(shown === line)
  const clickRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (doneRef.current) return
    if (!motion || stillNow() || lastSaid === key) {
      doneRef.current = true
      lastSaid = key
      setShown(line)
      return
    }
    let i = 0
    const timer = window.setInterval(() => {
      i += 1
      setShown(line.slice(0, i))
      if (i >= line.length) {
        window.clearInterval(timer)
        lastSaid = key
        doneRef.current = true
      }
    }, 28)
    clickRef.current = () => {
      window.clearInterval(timer)
      i = line.length
      setShown(line)
      lastSaid = key
      doneRef.current = true
    }
    return () => window.clearInterval(timer)
  }, [key, line, motion])

  return (
    <div className="say" onClick={() => clickRef.current?.()}>
      <b>{name}</b>
      <span aria-hidden="true">{shown}</span>
      <span className="sr">{line}</span>
    </div>
  )
}

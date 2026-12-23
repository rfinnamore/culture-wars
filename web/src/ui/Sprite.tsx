import { useContext, useEffect, useMemo, useRef } from 'react'
import { GameContext } from '../game'
import { frameColours, readCreature, speciesOf, unpack } from '../lib/creatures'
import type { Genome } from '../lib/creatures'

interface SpriteSet {
  v: Record<string, string>
  b: Record<string, unknown>
}

type SpriteData = Record<string, SpriteSet>

let spriteData: SpriteData | null = null
let spriteLoad: Promise<void> | null = null
let spriteTick = 0
let timer: number | null = null
let motionAllowed = true
let nextId = 1
let attached = false
const subscribers = new Map<number, { draw: (tick: number) => void; alive: () => boolean }>()
const frameCache = new Map<string, HTMLCanvasElement>()
const reduceQuery =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null

function ensureSprites(): void {
  if (spriteData || spriteLoad) return
  spriteLoad = import('../data/sprites.json', { with: { type: 'json' } })
    .then((mod) => {
      const loaded = (mod as { default?: SpriteData }).default ?? (mod as unknown as SpriteData)
      spriteData = loaded
      notifyAll()
      syncTimer()
    })
    .catch((error: unknown) => {
      console.error(error)
      spriteLoad = null
    })
}

function hasAlive(): boolean {
  for (const sub of subscribers.values()) if (sub.alive()) return true
  return false
}

function canRun(): boolean {
  if (!motionAllowed || !hasAlive()) return false
  if (typeof document === 'undefined' || document.hidden) return false
  if (reduceQuery?.matches) return false
  if (document.body.classList.contains('still')) return false
  return true
}

function stopTimer(): void {
  if (timer !== null && typeof window !== 'undefined') {
    window.clearInterval(timer)
    timer = null
  }
}

function syncTimer(): void {
  if (!canRun()) {
    stopTimer()
    return
  }
  if (timer !== null || typeof window === 'undefined') return
  timer = window.setInterval(() => {
    if (!canRun()) {
      stopTimer()
      return
    }
    spriteTick += 1
    for (const sub of subscribers.values()) sub.draw(spriteTick)
  }, 520)
}

function notifyAll(): void {
  for (const sub of subscribers.values()) sub.draw(spriteTick)
}

function attachOnce(): void {
  if (attached || typeof document === 'undefined') return
  attached = true
  document.addEventListener('visibilitychange', syncTimer)
  reduceQuery?.addEventListener('change', syncTimer)
}

function subscribe(draw: (tick: number) => void, alive: () => boolean): () => void {
  attachOnce()
  ensureSprites()
  const id = nextId++
  subscribers.set(id, { draw, alive })
  draw(spriteTick)
  syncTimer()
  return () => {
    subscribers.delete(id)
    syncTimer()
  }
}

function setMotionAllowed(on: boolean): void {
  motionAllowed = on
  syncTimer()
}

function getFrame(g: Genome, blink: boolean): HTMLCanvasElement | null {
  const parts = g.mutation === 'glitch' ? 'glitch' : g.parts
  const key = [g.species, parts, g.mutation, blink ? 1 : 0].join('|')
  const cached = frameCache.get(key)
  if (cached) return cached
  const source = spriteData?.[g.species]?.v[parts]
  if (!source) return null
  const cells = [...unpack(source)]
  if (blink) {
    const diff = spriteData?.[g.species]?.b[parts]
    if (Array.isArray(diff)) {
      for (let i = 0; i + 1 < diff.length; i += 2) {
        const index = Number(diff[i])
        const letter = String(diff[i + 1])
        if (Number.isInteger(index) && index >= 0 && index < cells.length) cells[index] = letter
      }
    }
  }
  const canvas = document.createElement('canvas')
  canvas.width = 48
  canvas.height = 48
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const palette = frameColours(g)
  cells.forEach((p, i) => {
    if (p === '.') return
    const colour = palette[p]
    if (colour) {
      ctx.fillStyle = colour
      ctx.fillRect(i % 48, Math.floor(i / 48), 1, 1)
    }
  })
  frameCache.set(key, canvas)
  return canvas
}

function drawSilhouette(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = '#3a2f5e'
  ctx.fillRect(12, 10, 24, 24)
  ctx.fillRect(8, 16, 32, 14)
  ctx.fillRect(14, 34, 7, 10)
  ctx.fillRect(27, 34, 7, 10)
  ctx.fillRect(10, 14, 4, 6)
  ctx.fillRect(34, 14, 4, 6)
}

function drawSprite(
  canvas: HTMLCanvasElement,
  genome: Genome | null,
  alive: boolean,
  tick: number,
): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, 48, 50)
  if (!genome) {
    drawSilhouette(ctx)
    return
  }
  if (!spriteData) return
  const source = getFrame(genome, alive && tick % 9 === 4)
  if (!source) {
    drawSilhouette(ctx)
    return
  }
  const floats = speciesOf(genome).floats
  const down = alive && tick % 2 === 1
  if (alive && floats) {
    ctx.drawImage(source, 0, down ? 2 : 0)
  } else if (down) {
    ctx.drawImage(source, 0, 0, 48, 30, 0, 3, 48, 30)
    ctx.drawImage(source, 0, 31, 48, 17, 0, 33, 48, 17)
  } else {
    ctx.drawImage(source, 0, 2)
  }
}

export interface SpriteProps {
  genome: unknown
  size?: number
  alive?: boolean
}

export function Sprite({ genome, size = 96, alive = false }: SpriteProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  const game = useContext(GameContext)
  const motion = game?.motion ?? true
  const creature = useMemo(() => readCreature(genome), [genome])
  const parsed = creature.genome
  const parsedRef = useRef<Genome | null>(null)
  const aliveRef = useRef(false)
  const drawRef = useRef<(tick?: number) => void>(() => {})

  useEffect(() => subscribe((tick) => drawRef.current(tick), () => aliveRef.current), [])

  useEffect(() => {
    parsedRef.current = parsed
    aliveRef.current = alive
    drawRef.current = (tick = spriteTick) => {
      if (ref.current) drawSprite(ref.current, parsedRef.current, aliveRef.current, tick)
    }
    drawRef.current()
    syncTimer()
  }, [parsed, alive])

  useEffect(() => {
    setMotionAllowed(motion)
  }, [motion])

  const label = creature.species?.name ?? 'Creature'
  return (
    <canvas
      ref={ref}
      width={48}
      height={50}
      style={{ width: size, height: (size * 50) / 48, flex: 'none' }}
      role="img"
      aria-label={label}
    />
  )
}

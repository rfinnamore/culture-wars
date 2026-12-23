import { useEffect, useRef } from 'react'

function drawScene(ctx: CanvasRenderingContext2D, biome: string): void {
  let seed = 4711
  const rnd = (n: number) => {
    seed = (seed * 16807) % 2147483647
    return seed % n
  }
  const box = (x: number, y: number, w: number, h: number, col: string) => {
    ctx.fillStyle = col
    ctx.fillRect(x, y, w, h)
  }
  const sky = (list: string[]) =>
    list.forEach((col, i) => box(0, Math.round((i * 64) / list.length), 96, 64, col))

  if (biome === 'neon-grid') {
    sky(['#10112d', '#181844', '#29245f', '#523174', '#a3537c', '#ff957c'])
    const layers: [string, number, string][] = [['#432967', 26, '#955284'], ['#292051', 34, '#e57798'], ['#110f2a', 44, '#53abc0']]
    for (const [col, base, lit] of layers) {
      for (let x = 0; x < 96;) {
        const w = 6 + rnd(9)
        const y = base + rnd(12)
        box(x, y, w, 64, col)
        for (let i = 0; i < 7; i += 1) box(x + 1 + rnd(w - 2), y + 2 + rnd(20), 1, 1, lit)
        x += w
      }
    }
  } else if (biome === 'canopy') {
    sky(['#0c2420', '#113229', '#1a4633', '#2a603d', '#4c8447'])
    const trunks: [string, number, number][] = [['#17402f', 9, 4], ['#0f2c25', 6, 6]]
    for (const [col, n, w] of trunks) {
      for (let i = 0; i < n; i += 1) box(rnd(94), 0, w, 64, col)
    }
    for (let i = 0; i < 13; i += 1) {
      const x = rnd(96)
      box(x, 0, 1, 8 + rnd(26), '#6cae54')
      box(x - 1, 8 + rnd(12), 3, 2, '#8fd35f')
    }
    for (let i = 0; i < 30; i += 1) box(rnd(96), rnd(7), 5 + rnd(9), 3, rnd(2) ? '#0a1f1b' : '#17402f')
    for (let i = 0; i < 12; i += 1) box(rnd(96), 16 + rnd(36), 1, 1, '#f3ffa0')
    box(0, 56, 96, 8, '#0a1f1b')
  } else if (biome === 'geothermal') {
    sky(['#170d1c', '#241226', '#3a1a2e', '#5e2532', '#8d3730'])
    for (let i = 0; i < 9; i += 1) {
      const x = rnd(92)
      const t = 24 + rnd(20)
      for (let y = t; y < 64; y += 1) box(x - (y - t) / 3, y, 4 + ((y - t) * 2) / 3, 1, i % 2 ? '#1d1220' : '#2c1826')
    }
    for (let i = 0; i < 6; i += 1) {
      const x = rnd(90)
      box(x, 50 + rnd(8), 6 + rnd(12), 1, '#ff9a3d')
      box(x + 2, 58, 9, 2, '#ffd36b')
    }
    for (let i = 0; i < 5; i += 1) {
      let x = 8 + rnd(80)
      for (let y = 44; y > 6; y -= 3) {
        x += rnd(3) - 1
        box(x, y, 3, 2, '#6d5566')
      }
    }
    box(0, 60, 96, 4, '#120a14')
  } else {
    sky(['#1b1440', '#3a1f58', '#74305f', '#b9525a', '#ee8f56', '#ffc874'])
    for (let i = 0; i < 24; i += 1) box(rnd(96), rnd(24), 1, 1, '#ffe7b0')
    box(68, 14, 10, 10, '#fff0c0')
    box(70, 12, 6, 14, '#fff0c0')
    box(66, 16, 14, 6, '#fff0c0')
    const hills: [number, number, number][] = [[22, 30, 16], [40, 37, 10]]
    for (const [cx, top, half] of hills) {
      for (let y = top; y < 50; y += 1) {
        const w = ((y - top) * half) / (50 - top)
        box(cx - w, y, w * 2, 1, '#7c3a55')
        box(cx, y, w, 1, '#5b2a4c')
      }
    }
    const bands: [string, number, number, number][] = [['#a8584c', 47, 3, 15], ['#7a3b46', 53, 4, 21], ['#4d2538', 59, 2, 12]]
    for (const [col, y0, a, f] of bands) {
      for (let x = 0; x < 96; x += 1) box(x, y0 + a * Math.sin(x / f + y0), 1, 64, col)
    }
  }
}

export interface SceneProps {
  biome: string
}

export function Scene({ biome }: SceneProps) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const ctx = ref.current?.getContext('2d')
    if (!ctx) return
    ctx.clearRect(0, 0, 96, 64)
    drawScene(ctx, biome)
  }, [biome])

  return <canvas ref={ref} width={96} height={64} className="scene" aria-hidden="true" />
}

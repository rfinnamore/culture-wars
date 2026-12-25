/* Pure map helpers. Classic script; exports one global, WorldMap. No DOM. */
(function () {
  'use strict'

  function decode(runs, w, h) {
    const out = new Int8Array(w * h)
    let p = 0
    for (const [n, v] of runs) {
      out.fill(v, p, p + n)
      p += n
    }
    return out
  }

  /**
   * CSS pixels per native pixel, so the map fills the space. Snaps to a whole number of device pixels when that costs little:
   * up to 8% smaller, or up to 2% bigger, which only trims open sea.
   */
  function fit(width, height, dpr, w, h) {
    const fill = Math.min(width / w, height / h) * dpr
    const n = Math.floor(fill * 1.02)
    return Math.max(n >= fill * 0.92 ? n : fill, 0.5) / dpr
  }

  function outline(cells, w, h, owners) {
    const out = []
    const ring = new Uint8Array(w * h)
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]]
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        const t = cells[i]
        if (t < 0) continue
        const o = owners[t]
        if (o === null || o === undefined) continue
        for (const [dx, dy] of dirs) {
          const nx = x + dx, ny = y + dy
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) {
            out.push({ i, owner: o, ring: 1 })
            ring[i] = 1
            break
          }
          const n = cells[ny * w + nx]
          if (n < 0 || owners[n] !== o) {
            out.push({ i, owner: o, ring: 1 })
            ring[i] = 1
            break
          }
        }
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        if (ring[i]) continue
        const t = cells[i]
        if (t < 0) continue
        const o = owners[t]
        if (o === null || o === undefined) continue
        for (const [dx, dy] of dirs) {
          const nx = x + dx, ny = y + dy
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
          const j = ny * w + nx
          if (ring[j] === 1 && owners[cells[j]] === o) {
            out.push({ i, owner: o, ring: 2 })
            break
          }
        }
      }
    }
    return out
  }

  function pick(cells, w, h, x, y) {
    const fx = Math.floor(x), fy = Math.floor(y)
    if (fx >= 0 && fy >= 0 && fx < w && fy < h) {
      const v = cells[fy * w + fx]
      if (v >= 0) return v
    }
    let best = -1, bestD = 17
    for (let dy = -4; dy <= 4; dy++) {
      for (let dx = -4; dx <= 4; dx++) {
        if (dx === 0 && dy === 0) continue
        const d = dx * dx + dy * dy
        if (d > 16 || d >= bestD) continue
        const nx = fx + dx, ny = fy + dy
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue
        const v = cells[ny * w + nx]
        if (v >= 0) {
          best = v
          bestD = d
        }
      }
    }
    return best
  }

  globalThis.WorldMap = { decode, fit, outline, pick }
})()

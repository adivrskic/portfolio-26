/**
 * The loader: a cube of pixels where the cube will rest, drawn before any of the site's own code is in. It is a small
 * script of its own, asked for ahead of the rest, and the canvas it draws on is in the page itself (both put there by
 * bootScript in plugins/boot.ts, with the cube's numbers from config). It turns a quarter turn at a time until the page
 * is ready and calls window.__boot.finish(): then it ends the turn it is in, so it rests as the cube does, and breaks
 * up into its pixels while the cube itself blurs in under it (see Loader). Under reduced motion it holds still and
 * fades.
 */

/** the cube's resting turn and tilt as it first appears, its side as a share of its spot, and the field's blocks'
 *  gap and corners */
type Numbers = { yaw: number; pitch: number; side: number; gap: number; round: number }
/** what it gives the page, as window.__boot (see Loader) */
export type Boot = { finish: () => Promise<void> }

/** how much larger the canvas is than the cube's spot, for its pixels to scatter in (as .boot in layout.css) */
const ROOM = 1.6
/** a quarter turn and the rest after it, coming in, and breaking up, s */
const TURN = 0.72
const REST = 0.38
const BUILD = 0.55
const LEAVE = 0.62
/** the light on its faces, from the upper left and in front */
const LIGHT = (() => {
  const l = [-0.3, 0.7, 0.65]
  const n = Math.hypot(l[0], l[1], l[2])
  return l.map((v) => v / n)
})()
/** the plaster in shadow and in the light */
const LO = [150, 146, 139]
const HI = [252, 250, 245]

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)
/** a stable random number per cell (i, j) and per use (k) */
function hash(i: number, j: number, k: number) {
  let h = Math.imul(i + 1013, 374761393) ^ Math.imul(j + 1013, 668265263) ^ Math.imul(k + 1, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1103515245)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

function start() {
  const canvas = document.querySelector<HTMLCanvasElement>('canvas.boot')
  const ctx = canvas?.getContext('2d')
  if (!canvas || !ctx) return
  let K: Numbers
  try {
    K = JSON.parse(canvas.dataset.cube ?? '')
  } catch {
    return
  }
  // (where the cube rests: beside the text on About, Contact and the chat, otherwise in the middle)
  if (/^\/(about|contact|chat)\/?$/.test(location.pathname)) canvas.dataset.at = 'panel'
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const rounded = typeof ctx.roundRect === 'function'

  // its size: the canvas's, the cube's spot inside it, and the pixels', about a sixteenth of the spot
  let W = 0
  let H = 0
  let dpr = 1
  let cell = 12
  let n = 0
  const fit = () => {
    // (only once the page's styles have placed it: unstyled, its size is that of its own drawing, which fitting it
    // would make larger each time, without end)
    if (getComputedStyle(canvas).position !== 'fixed') return
    const r = canvas.getBoundingClientRect()
    if (r.width < 2 || r.height < 2) return
    dpr = Math.min(2, window.devicePixelRatio || 1)
    W = r.width
    H = r.height
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
    cell = Math.max(7, Math.min(16, Math.round(W / ROOM / 16)))
    n = Math.ceil(W / 2 / cell)
  }
  fit()
  new ResizeObserver(fit).observe(canvas)

  const t0 = performance.now()
  /** when it came to rest for good (it breaks up from then), s, and who waits to be told then */
  let stopAt = -1
  let stopYaw = K.yaw
  const waiting: (() => void)[] = []
  let told = false
  const tell = () => {
    told = true
    for (const go of waiting.splice(0)) go()
  }
  let raf = 0

  // where it is in its turns at t: how far turned, and whether it is resting between turns
  const turnAt = (t: number) => {
    if (still) return { yaw: K.yaw, k: 0, resting: true }
    const k = Math.floor(t / (TURN + REST))
    const f = (t - k * (TURN + REST)) / TURN
    return { yaw: K.yaw + (k + inOut(clamp01(f))) * (Math.PI / 2), k, resting: f >= 1 }
  }

  const samples = 3
  const hits = new Float32Array(6)
  function draw(now: number) {
    const t = (now - t0) / 1000
    if (stopAt >= 0 && t >= stopAt && !told) tell()
    if (stopAt >= 0 && t > stopAt + LEAVE) {
      canvas!.remove()
      return
    }
    raf = requestAnimationFrame(draw)
    if (W < 2) return fit()
    const yaw = stopAt >= 0 && t >= stopAt ? stopYaw : turnAt(t).yaw
    const leaving = stopAt >= 0 && t >= stopAt ? t - stopAt : -1

    // turned (about the upright) and then tilted towards us, as the cube is: rows of its turn
    const ca = Math.cos(K.pitch)
    const sa = Math.sin(K.pitch)
    const cb = Math.cos(yaw)
    const sb = Math.sin(yaw)
    const R = [cb, 0, sb, sa * sb, ca, -sa * cb, -ca * sb, sa, ca * cb]
    // each face's tone, by how much it faces the light (+x, +y, +z, then -x, -y, -z)
    const tone: string[] = []
    for (let f = 0; f < 6; f++) {
      const k = f % 3
      const s = f < 3 ? 1 : -1
      const lit = s * (R[k] * LIGHT[0] + R[3 + k] * LIGHT[1] + R[6 + k] * LIGHT[2])
      const v = clamp01(0.52 + 0.7 * lit)
      tone.push(LO.map((lo, c) => Math.round(lo + (HI[c] - lo) * v)).join(','))
    }
    // a ray through a point on the screen (in half-sides of the cube from its middle, y up), in the cube's own
    // terms: which face it meets first, if any
    const d = [-R[6], -R[7], -R[8]]
    const face = (X: number, Y: number) => {
      const o = [R[0] * X + R[3] * Y + R[6] * 9, R[1] * X + R[4] * Y + R[7] * 9, R[2] * X + R[5] * Y + R[8] * 9]
      let enter = -Infinity
      let leave = Infinity
      let hit = -1
      for (let k = 0; k < 3; k++) {
        if (Math.abs(d[k]) < 1e-9) {
          if (Math.abs(o[k]) > 1) return -1
          continue
        }
        const a = (-1 - o[k]) / d[k]
        const b = (1 - o[k]) / d[k]
        const near = Math.min(a, b)
        if (near > enter) {
          enter = near
          hit = d[k] < 0 ? k : k + 3
        }
        leave = Math.min(leave, Math.max(a, b))
      }
      return enter <= leave ? hit : -1
    }

    const half = ((W / ROOM) * K.side) / 2
    const reach = half * 1.75
    const size = cell * (1 - K.gap)
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx!.clearRect(0, 0, W, H)
    for (let j = -n; j < n; j++)
      for (let i = -n; i < n; i++) {
        const x = (i + 0.5) * cell
        const y = (j + 0.5) * cell
        const r = Math.hypot(x, y)
        if (r > reach) continue
        // which face covers most of the cell, and how much of it the cube covers
        hits.fill(0)
        let covered = 0
        for (let v = 0; v < samples; v++)
          for (let u = 0; u < samples; u++) {
            const f = face((x + ((u + 0.5) / samples - 0.5) * cell) / half, -(y + ((v + 0.5) / samples - 0.5) * cell) / half)
            if (f < 0) continue
            hits[f]++
            covered++
          }
        if (covered * 2 < samples * samples) continue
        let f = 0
        for (let k = 1; k < 6; k++) if (hits[k] > hits[f]) f = k

        // coming in, one after another; breaking up, the outermost first, each shrinking and drifting off
        let grow = 1
        let alpha = 1
        let dx = 0
        let dy = 0
        if (!still) {
          const a = easeOut(clamp01((t - 0.3 * hash(i, j, 1)) / (BUILD - 0.3)))
          grow = 0.35 + 0.65 * a
          alpha = a
        } else alpha = clamp01(t / 0.4)
        if (leaving >= 0) {
          const first = 0.28 * (0.5 * hash(i, j, 2) + 0.5 * (1 - Math.min(1, r / reach)))
          const l = still ? clamp01(leaving / 0.3) : easeOut(clamp01((leaving - first) / (LEAVE - 0.3)))
          alpha *= 1 - l
          if (!still) {
            grow *= 1 - 0.65 * l
            const away = (0.6 * cell * l) / Math.max(r, 1)
            dx = x * away
            dy = y * away
          }
        }
        if (alpha < 0.01) continue
        const s = size * grow
        ctx!.globalAlpha = alpha
        ctx!.fillStyle = `rgb(${tone[f]})`
        const px = W / 2 + x + dx - s / 2
        const py = H / 2 + y + dy - s / 2
        if (rounded) {
          ctx!.beginPath()
          ctx!.roundRect(px, py, s, s, (K.round * s) / 2)
          ctx!.fill()
        } else ctx!.fillRect(px, py, s, s)
      }
    ctx!.globalAlpha = 1
  }
  raf = requestAnimationFrame(draw)

  const boot: Boot = {
    finish: () =>
      new Promise<void>((resolve) => {
        if (told) return resolve()
        waiting.push(resolve)
        if (stopAt >= 0) return
        // at rest, or as soon as the turn under way ends (and once it has come in)
        const t = (performance.now() - t0) / 1000
        const now = turnAt(t)
        stopAt = Math.max(BUILD, now.resting ? t : now.k * (TURN + REST) + TURN)
        stopYaw = now.resting ? now.yaw : K.yaw + (now.k + 1) * (Math.PI / 2)
        // (without frames, in a tab out of sight, the page needn't wait for them)
        window.setTimeout(() => told || tell(), (stopAt - t) * 1000 + 400)
      }),
  }
  ;(window as Window & { __boot?: Boot }).__boot = boot
  // (a page that never calls it, without its script, say, has no use for it after a while)
  window.setTimeout(() => {
    cancelAnimationFrame(raf)
    canvas.remove()
  }, 60000)
}

start()

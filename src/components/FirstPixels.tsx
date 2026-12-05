import { useEffect, useRef, useState } from 'react'
import { config } from '../config'
import { clamp01, columnRide, FIELD_START, fieldGrid, fieldSpread, hash, mix, shedBand, shedRate, smooth } from '../data/field'
import { PROJECTS } from '../data/projects'
import { loadStrip, type Strip } from '../data/strip'
import { SCENE_FADE_MS, sceneAt, whenIn } from '../state/loading'
import { bus, useUI } from '../state/store'
import { isDark } from '../state/theme'

/**
 * The home page's pixels before the 3D scene is in. The scene is most of the page's weight; these need only the
 * pictures' strip (a small file, asked for before any script runs), so they show long before it. They are the
 * field round the cube as it stands when the scene starts it, drawn once and flat, the same blocks in the same
 * places and colours: the scene fades in over them with the cube, its own field exactly where these are (see
 * PixelField), and these go.
 */
export function FirstPixels({ home }: { home: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [phase, setPhase] = useState<'wait' | 'in' | 'out' | 'gone'>(home ? 'wait' : 'gone')

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    let on = true
    let strip: Strip | null = null
    const redraw = () => void (on && strip && draw(canvas, strip))
    loadStrip().then(
      (s) => {
        if (!on) return
        // (not once the scene is in: it has its own)
        if (sceneAt() !== null || !draw(canvas, s)) return setPhase('gone')
        strip = s
        bus.firstPixels = true
        setPhase('in')
      },
      () => on && setPhase('gone'),
    )
    // under the scene once it has faded in over them, they go unseen; without one, they fade out
    whenIn('scene').then(() => {
      const gl = !document.documentElement.hasAttribute('data-no-webgl')
      window.setTimeout(() => on && setPhase((p) => (p === 'gone' ? p : gl ? 'gone' : 'out')), gl ? SCENE_FADE_MS + 250 : 0)
    })
    window.addEventListener('resize', redraw)
    const scheme = window.matchMedia('(prefers-color-scheme: dark)')
    scheme.addEventListener('change', redraw)
    return () => {
      on = false
      window.removeEventListener('resize', redraw)
      scheme.removeEventListener('change', redraw)
    }
  }, [])

  // (off the home page before the scene is in: they fade out, and the scene's field comes in as it would have)
  useEffect(() => {
    if (home) return
    if (sceneAt() === null) bus.firstPixels = false
    setPhase((p) => (p === 'in' ? 'out' : p === 'wait' ? 'gone' : p))
  }, [home])

  useEffect(() => {
    if (phase !== 'out') return
    const t = window.setTimeout(() => setPhase('gone'), 800)
    return () => window.clearTimeout(t)
  }, [phase])

  if (phase === 'gone') return null
  return <canvas ref={ref} className="first-pixels" data-phase={phase} aria-hidden="true" />
}

// ---------- drawing them: PixelField's shaders for the home page at rest, at the moment the field starts ----------

/** a byte of sRGB as linear light, and back */
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => {
  const c = i / 255
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)
})
const toByte = (x: number) => {
  const c = clamp01(x)
  return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055))
}
const linearOf = (hex: string) => [1, 3, 5].map((i) => LINEAR[parseInt(hex.slice(i, i + 2), 16)])

type Level = { w: number; h: number; rgb: Float32Array }

/** one picture of the strip as the graphics card filters it: in linear light, halved and halved again */
function levelsOf({ data, w, h }: Strip, layer: number, deepest: number) {
  const rgb = new Float32Array(w * h * 3)
  const from = layer * w * h * 4
  for (let i = 0; i < w * h; i++)
    for (let k = 0; k < 3; k++) rgb[i * 3 + k] = LINEAR[data[from + i * 4 + k]]
  const out: Level[] = [{ w, h, rgb }]
  for (let a = out[0]; out.length <= deepest && (a.w > 1 || a.h > 1); ) {
    const nw = Math.max(1, a.w >> 1)
    const nh = Math.max(1, a.h >> 1)
    const b = new Float32Array(nw * nh * 3)
    for (let y = 0; y < nh; y++) {
      const y0 = Math.min(a.h - 1, y * 2) * a.w
      const y1 = Math.min(a.h - 1, y * 2 + 1) * a.w
      for (let x = 0; x < nw; x++) {
        const x0 = Math.min(a.w - 1, x * 2)
        const x1 = Math.min(a.w - 1, x * 2 + 1)
        for (let k = 0; k < 3; k++)
          b[(y * nw + x) * 3 + k] = (a.rgb[(y0 + x0) * 3 + k] + a.rgb[(y0 + x1) * 3 + k] + a.rgb[(y1 + x0) * 3 + k] + a.rgb[(y1 + x1) * 3 + k]) / 4
      }
    }
    out.push((a = { w: nw, h: nh, rgb: b }))
  }
  return out
}

const at = (i: number, n: number) => (i < 0 ? 0 : i >= n ? n - 1 : i)

/** adds a level's colour at (u, v), filtered between its four nearest texels, times `weight` */
function bilinear({ w, h, rgb }: Level, u: number, v: number, weight: number, out: Float32Array) {
  const x = u * w - 0.5
  const y = v * h - 0.5
  const x0 = Math.floor(x)
  const y0 = Math.floor(y)
  const fx = x - x0
  const fy = y - y0
  const a = at(x0, w)
  const b = at(x0 + 1, w)
  const top = at(y0, h) * w
  const bottom = at(y0 + 1, h) * w
  for (let k = 0; k < 3; k++) {
    const t = rgb[(top + a) * 3 + k] * (1 - fx) + rgb[(top + b) * 3 + k] * fx
    const d = rgb[(bottom + a) * 3 + k] * (1 - fx) + rgb[(bottom + b) * 3 + k] * fx
    out[k] += (t * (1 - fy) + d * fy) * weight
  }
}

/** the picture's colour at (u, v) and level of detail `lod`, linear, between two levels (trilinear) */
function sample(levels: Level[], u: number, v: number, lod: number, out: Float32Array) {
  const l0 = Math.min(levels.length - 1, Math.floor(lod))
  const f = l0 === levels.length - 1 ? 0 : lod - l0
  out.fill(0)
  bilinear(levels[l0], u, v, 1 - f, out)
  if (f > 0) bilinear(levels[l0 + 1], u, v, f, out)
}

/** draws the first pixels; false if the page isn't laid out yet */
function draw(canvas: HTMLCanvasElement, strip: Strip) {
  const box = canvas.getBoundingClientRect()
  const anchor = document.querySelector('[data-cube-anchor]')?.getBoundingClientRect()
  const probe = document.querySelector('.field-probe')?.getBoundingClientRect()
  const project = PROJECTS[useUI.getState().active]
  const layer = project ? strip.slugs.indexOf(project.slug) : -1
  const ctx = canvas.getContext('2d')
  if (!ctx || !anchor || !probe || box.width < 1 || anchor.width < 1 || probe.width < 1 || layer < 0) return false

  // the page and the field as the scene measures them (see LayoutSync and CameraRig), at its resolution
  const W = box.width
  const H = box.height
  const dpr = Math.min(window.devicePixelRatio || 1, 1.6)
  canvas.width = Math.round(W * dpr)
  canvas.height = Math.round(H * dpr)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, W, H)
  const field = { x: probe.left, y: probe.top, w: probe.width, h: probe.height }
  const cube = { x: anchor.left + anchor.width / 2, y: anchor.top + anchor.height / 2, base: Math.min(anchor.width, anchor.height) }

  const cfg = config.pixels
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const dark = isDark()
  const T = FIELD_START
  const { cols: gc, rows: gr } = fieldGrid(field, W)
  const cell = { w: field.w / gc, h: field.h / gr }
  const { across, upDown } = fieldSpread(cube.base, field, 1)

  // the picture, cut to the field's shape: its top kept, and across, the part its focus gives
  const aspect = field.w / Math.max(1, field.h)
  const cx = Math.min(1, aspect / (strip.w / strip.h))
  const cy = Math.min(1, strip.w / strip.h / aspect)
  const lod = Math.max(0, Math.log2(Math.max((strip.w * cx) / gc, (strip.h * cy) / gr)) + 0.1)
  const levels = levelsOf(strip, layer, Math.floor(lod) + 1)
  const heart = mix(0.5 * cx, 1 - 0.5 * cx, project.picture.focus ?? 0.5)

  const clear = cfg.clear
  const clearSoft = Math.max(0.01, cfg.clearSoft)
  const thinFrom = Math.min(0.95, Math.max(0, cfg.thinFrom))
  const thinSize = clamp01(cfg.thinSize)
  const thinFade = Math.max(0.1, cfg.thinFade)
  const gap = Math.min(0.9, Math.max(0, cfg.gap))
  const rounding = clamp01(cfg.rounding)
  const breathe = reduced ? 0 : cfg.breathe
  const drift = reduced ? 0 : cfg.drift
  const whites = dark ? cfg.whitesDark : cfg.whites
  const bg = linearOf(dark ? config.backdrop.dark : config.backdrop.color)
  const shed = clamp01(cfg.shed)
  const rate = Math.fround(shedRate())
  const travel = Math.max(0, cfg.shedTravel)
  const [shedFrom, shedAll] = shedBand()
  // (square, where the browser can't round them)
  const rounded = typeof ctx.roundRect === 'function'
  const col = new Float32Array(3)
  // a block's colour with the light along its top (times `lit`), seen through its fade over the page
  const shade = (lit: number, fade: number) =>
    `rgb(${toByte(fade * Math.min(1, col[0] * lit) + (1 - fade) * bg[0])},${toByte(fade * Math.min(1, col[1] * lit) + (1 - fade) * bg[1])},${toByte(fade * Math.min(1, col[2] * lit) + (1 - fade) * bg[2])})`
  const blocks: { x: number; y: number; w: number; h: number; fade: number; top: string; bottom: string }[] = []

  for (let c = 0; c < gc; c++) {
    const ride = reduced ? 0 : Math.fround(columnRide(T, (2 * (c + 0.5)) / gc - 1))
    for (let row = 0; row < gr; row++) {
      // (the scene's blocks are numbered from a spare row over the top)
      const r = row + 1
      const x = field.x + ((c + 0.5) / gc) * field.w
      const y = field.y + ((row + 0.5) / gr) * field.h
      const [r1, r2, r3] = [Math.fround(hash(c, r, 2)), Math.fround(hash(c, r, 3)), Math.fround(hash(c, r, 4))]

      // its size: swelling as a wave passes, keeping off the cube, and fewer, smaller and fainter further out,
      // where they come loose as particles, each part of the way through a life of drifting out and fading
      const wave = 0.5 + 0.5 * Math.sin(c * 0.21 + row * 0.13 - T * 1.7 + 1.9 * Math.sin(row * 0.09 - c * 0.06 + T * 0.8))
      let size = 1 - breathe * wave * (0.6 + 0.4 * r1)
      size *= mix(cfg.clearSize, 1, smooth(clear, clear + clearSoft, Math.hypot(x - cube.x, y - cube.y) / Math.max(cube.base, 1)))
      const thin = smooth(thinFrom, 1, Math.hypot((x - cube.x) / Math.max(across, 1), (y - cube.y) / Math.max(upDown, 1)))
      const own = Math.fround(hash(c, r, 5))
      size *= (1 - smooth(own - 0.06, own + 0.06, thin * 1.06)) * mix(1, thinSize, thin) * (1 - gap)
      const loose = smooth(shedFrom, shedAll, thin) * shed
      const t = T * rate * (0.6 + 0.8 * r2) + r3
      const life = t - Math.floor(t)
      const alive = smooth(0, 0.15, life) * (1 - smooth(0.15, 1, life))
      size *= mix(1, 0.4 + 0.6 * alive, loose)
      const w = cell.w * size
      const h = cell.h * size
      if (w < 0.35) continue

      // where it is: riding with its column (more towards the ends), drifting from side to side, and come
      // loose, out from the cube, a little off straight out
      const across2 = Math.abs((row + 0.5) / gr - 0.5) * 2
      let px = x + Math.sin(row * 0.27 + c * 0.12 + T * 1.3 + r2 * 1.2) * drift * cell.w
      let py = y + ride * cell.h * mix(0.45, 1, across2 * across2)
      if (loose > 0.001) {
        const len = Math.max(Math.hypot(x - cube.x, y - cube.y), 1)
        const [ox, oy] = [(x - cube.x) / len, (y - cube.y) / len]
        const turn = (r1 - 0.5) * 0.8
        const go = life * (1.5 - 0.5 * life) * travel * loose * Math.min(cell.w, cell.h) * smooth(0, 1, thin)
        px += (ox * Math.cos(turn) - oy * Math.sin(turn)) * go
        py += (ox * Math.sin(turn) + oy * Math.cos(turn)) * go
      }

      // its one colour, from its part of the picture
      sample(levels, heart + cx * ((c + 0.5) / gc - 0.5), (cy * (row + 0.5)) / gr, lod, col)
      const luma = 0.2126 * col[0] + 0.7152 * col[1] + 0.0722 * col[2]
      const white = mix(1, whites, smooth(0.3, 1, luma))
      for (let k = 0; k < 3; k++) {
        const s = Math.max(0, luma + (col[k] - luma) * cfg.saturation)
        col[k] = Math.max(0, (s - 0.18) * cfg.contrast + 0.18) * white
      }
      const fade = Math.pow(1 - thin, thinFade * mix(1, 0.5, loose)) * mix(1, alive, loose)
      blocks.push({ x: px, y: py, w, h, fade, top: shade(1 + cfg.light, fade), bottom: shade(1 - cfg.light, fade) })
    }
  }

  // Each is drawn as it shows over the page alone, so where a particle drifts over another block, the fainter
  // goes under: much as the scene shows the two, where the fainter lets the other through
  blocks.sort((a, b) => a.fade - b.fade)
  for (const b of blocks) {
    const fill = ctx.createLinearGradient(0, b.y - b.h / 2, 0, b.y + b.h / 2)
    fill.addColorStop(0, b.top)
    fill.addColorStop(1, b.bottom)
    ctx.fillStyle = fill
    ctx.beginPath()
    if (rounded) ctx.roundRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, (rounding * Math.min(b.w, b.h)) / 2)
    else ctx.rect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h)
    ctx.fill()
  }
  return true
}

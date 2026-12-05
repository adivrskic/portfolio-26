import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer, PerformanceMonitor } from '@react-three/drei'
import { EffectComposer } from '@react-three/postprocessing'
import { BloomEffect } from 'postprocessing'
import * as THREE from 'three'
import { reportLoad } from '../state/loading'
import { bus, markLayoutDirty } from '../state/store'
import { Backdrop } from './Backdrop'
import { PixelField } from './PixelField'
import { config } from '../config'
import { VoxelCube } from './VoxelCube'
import { TiltShiftEffect } from './TiltShiftEffect'

/** the size of cube the lens's blur is meant for, px: a smaller one (in the dock) is blurred less */
const LENS_SIZE = 260
const TAU = Math.PI * 2
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}

/**
 * A curve that starts where something is, as fast as it is going and speeding up as it is, and comes to rest at
 * `to` with no jolt: the smoothest way there (the least jerk). Its six coefficients, over time running 0 to 1
 * (speed and push are per that time).
 */
type Curve = [number, number, number, number, number, number]
function curve(from: number, speed: number, push: number, to: number): Curve {
  const c2 = push / 2
  const d = to - from - speed - c2
  const e = -speed - 2 * c2
  const f = -2 * c2
  return [from, speed, c2, 10 * d - 4 * e + f / 2, 7 * e - 15 * d - f, 6 * d - 3 * e + f / 2]
}
const still = (at: number): Curve => [at, 0, 0, 0, 0, 0]
/** where a curve is at s, how fast it is going there, and how fast it is speeding up */
const along = (c: Curve, s: number) => c[0] + s * (c[1] + s * (c[2] + s * (c[3] + s * (c[4] + s * c[5]))))
const pace = (c: Curve, s: number) => c[1] + s * (2 * c[2] + s * (3 * c[3] + s * (4 * c[4] + s * 5 * c[5])))
const push = (c: Curve, s: number) => 2 * c[2] + s * (6 * c[3] + s * (12 * c[4] + s * 20 * c[5]))
/** how far back into the page the cube is, s of the way through a move (none at either end, all of it halfway),
 *  with how fast that changes and how fast that speeds up */
function dive(s: number): [number, number, number] {
  const e = s * s * s * (10 - 15 * s + 6 * s * s)
  const e1 = 30 * s * s * (1 - s) * (1 - s)
  const e2 = 60 * s * (1 - s) * (1 - 2 * s)
  return [4 * e * (1 - e), 4 * e1 * (1 - 2 * e), 4 * (e2 * (1 - 2 * e) - 2 * e1 * e1)]
}

/** Reads DOM anchors into the bus, but only while something might be moving. */
function LayoutSync() {
  const width = useThree((s) => s.size.width)
  const height = useThree((s) => s.size.height)
  useEffect(() => markLayoutDirty(90), [width, height])
  useEffect(() => {
    document.fonts?.ready.then(() => markLayoutDirty(30))
  }, [])

  useFrame(() => {
    if (bus.dirty <= 0) return
    bus.dirty--
    const anchor = document.querySelector<HTMLElement>('[data-cube-anchor]')
    if (anchor) {
      const r = anchor.getBoundingClientRect()
      if (r.width > 0) {
        bus.cube.x = r.left + r.width / 2
        bus.cube.y = r.top + r.height / 2
        bus.cube.size = Math.min(r.width, r.height)
        bus.cube.ready = true
      }
    }
    const field = document.querySelector('.field-probe')?.getBoundingClientRect()
    if (field && field.width > 0) bus.field = { x: field.left, y: field.top, w: field.width, h: field.height }
  }, -2)
  return null
}

function PointerTracker() {
  useEffect(() => {
    const move = (e: PointerEvent) => {
      bus.pointer.x = e.clientX
      bus.pointer.y = e.clientY
      bus.pointer.active = true
      // (what the pointer is over decides whether the field peeks: only the gallery itself)
      bus.peek = e.pointerType === 'mouse' && !!(e.target as Element | null)?.closest?.('[data-field]')
    }
    const leave = () => {
      bus.pointer.active = false
    }
    const up = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') bus.pointer.active = false
    }
    window.addEventListener('pointermove', move, { passive: true })
    window.addEventListener('pointerdown', move, { passive: true })
    window.addEventListener('pointerup', up, { passive: true })
    document.documentElement.addEventListener('pointerleave', leave)
    window.addEventListener('blur', leave)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerdown', move)
      window.removeEventListener('pointerup', up)
      document.documentElement.removeEventListener('pointerleave', leave)
      window.removeEventListener('blur', leave)
    }
  }, [])
  return null
}

/**
 * Moves the cube to its anchor: shifts the projection centre there (no perspective skew, unlike moving
 * the cube) and eases its size. Every move speeds up and slows down evenly, the smoothest way there, with no
 * jolt at either end (a move that takes over from one under way starts where the cube is, as fast as it is
 * going). On the way it goes back into the page, spinning, and comes forward again where it lands: halfway it is
 * smaller than at either end. A small move (the page settling, or the window changing size) is quicker, and
 * keeps to the page. It starts where it rests (the cube fades in there). Publishes the spot as drawn, so the
 * tilt-shift focus and the glow travel with it; its size without the dive back (`base`), for the room the field
 * keeps round it; and the turn the move has given it (`spin`).
 */
function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  // the move under way: its clock, when it started and how long it takes, where to, and its curves (the size's
  // in log units, so it grows and shrinks evenly; `back` is what is left of the dive of a move it took over from)
  const move = useRef({
    ready: false,
    t: 0,
    t0: 0,
    T: 1,
    to: { x: 0, y: 0, size: 0 },
    x: still(0),
    y: still(0),
    size: still(0),
    back: still(0),
    spin: still(0),
    deep: 0,
    W: 0,
    H: 0,
    resizedAt: -9,
  })
  useEffect(() => () => camera.clearViewOffset(), [camera])
  useFrame((state, delta) => {
    const c = bus.cube
    if (!c.ready) return
    const v = bus.view
    const m = move.current
    const { width: W, height: H } = state.size
    m.t += Math.min(delta, 1 / 30)
    if (W !== m.W || H !== m.H) {
      m.W = W
      m.H = H
      m.resizedAt = m.t
    }
    if (!m.ready) {
      m.ready = v.ready = true
      m.x = still(c.x)
      m.y = still(c.y)
      m.size = still(Math.log(Math.max(1, c.size)))
      m.to = { x: c.x, y: c.y, size: c.size }
      m.t0 = m.t - 1
    }
    // somewhere new to go: a new move, from where the cube is drawn now and as fast as it is going (so it never
    // jumps or jolts)
    if (Math.abs(c.x - m.to.x) > 0.5 || Math.abs(c.y - m.to.y) > 0.5 || Math.abs(c.size - m.to.size) > 0.5) {
      const s = clamp01((m.t - m.t0) / m.T)
      const [d0, d1, d2] = dive(s)
      const x = along(m.x, s)
      const y = along(m.y, s)
      const from = along(m.size, s)
      const to = Math.log(Math.max(1, c.size))
      const cfg = config.cube
      // (how much of a move it is: a small one, or one while the window changes size, is quick and stays put)
      const far = reduced || m.t - m.resizedAt < 0.4 ? 0 : Math.max(smooth(16, 220, Math.hypot(c.x - x, c.y - y)), smooth(0.05, 0.5, Math.abs(to - from)))
      const T = Math.max(0.3, cfg.travel) * mix(0.45, 1, far)
      // (the old move's pace and push, per second, are the new one's to start with)
      const r = T / m.T
      const r2 = r * r
      m.x = curve(x, pace(m.x, s) * r, push(m.x, s) * r2, c.x)
      m.y = curve(y, pace(m.y, s) * r, push(m.y, s) * r2, c.y)
      m.size = curve(from, pace(m.size, s) * r, push(m.size, s) * r2, to)
      m.back = curve(along(m.back, s) + m.deep * d0, (pace(m.back, s) + m.deep * d1) * r, (push(m.back, s) + m.deep * d2) * r2, 0)
      // halfway it is this much smaller than the smaller of where it is and where it goes
      m.deep = far * (Math.abs(to - from) / 2 - Math.log(1 - Math.min(0.9, Math.max(0, cfg.travelDepth))))
      const a = along(m.spin, s)
      m.spin = curve(a, pace(m.spin, s) * r, push(m.spin, s) * r2, a + far * cfg.travelSpin * TAU * bus.spinDir)
      m.to = { x: c.x, y: c.y, size: c.size }
      m.t0 = m.t
      m.T = T
    }
    const s = clamp01((m.t - m.t0) / m.T)
    const size = along(m.size, s)
    v.x = along(m.x, s)
    v.y = along(m.y, s)
    v.base = Math.exp(size)
    v.size = Math.exp(size - along(m.back, s) - m.deep * dive(s)[0])
    v.spin = along(m.spin, s)
    camera.setViewOffset(W, H, W / 2 - v.x, H / 2 - v.y, W, H)
  }, -1)
  return null
}

/** fades the canvas in once a few frames have rendered (shaders compiled, environment baked) and, over the first
 *  pixels, with its own field among them (it takes over from them; a second and a half at most) */
function FirstFrames({ onReady }: { onReady: () => void }) {
  const count = useRef(0)
  const t0 = useRef(0)
  useFrame(() => {
    if (count.current < 0) return
    const now = performance.now()
    t0.current ||= now
    if (bus.firstPixels && !bus.fieldIn && now - t0.current < 1500) return
    if (++count.current >= 4) {
      count.current = -1
      onReady()
    }
  })
  return null
}

function Effects() {
  const tilt = useMemo(() => new TiltShiftEffect(), [])
  useEffect(() => () => tilt.dispose(), [tilt])
  // only what is brighter than white blooms: the cube's glowing core while it is open (see coreHeat and
  // config.bloom)
  const bloom = useMemo(
    () =>
      new BloomEffect({
        mipmapBlur: true,
        luminanceThreshold: config.bloom.threshold,
        luminanceSmoothing: config.bloom.smoothing,
        intensity: 1,
        radius: 0.72,
      }),
    [],
  )
  useEffect(() => () => bloom.dispose(), [bloom])
  useFrame((state) => {
    const { width: W, height: H } = state.size
    const c = bus.view
    if (!c.ready || c.size < 1) return
    const lens = config.lens
    const blur = config.cube.tiltShift * Math.min(1, c.size / LENS_SIZE) * state.viewport.dpr
    tilt.set(
      [c.x / W, 1 - c.y / H],
      [c.size / W, c.size / H],
      Math.max(0, lens.band),
      Math.max(0.01, lens.ramp),
      blur,
      [Math.max(0, lens.reach), Math.max(0.01, lens.edge)],
    )
    bloom.intensity = config.cube.coreBloom
    bloom.mipmapBlurPass.radius = config.cube.coreBloomRadius
    bloom.luminanceMaterial.threshold = config.bloom.threshold
    bloom.luminanceMaterial.smoothing = config.bloom.smoothing
  })
  // the bloom after the lens (which draws its blur from the frame as rendered, so it would drop a glow
  // added before it)
  return (
    <EffectComposer multisampling={4}>
      <primitive object={tilt} />
      <primitive object={bloom} />
    </EffectComposer>
  )
}

function Studio() {
  // procedural light box for the glass reflections (no HDR download)
  return (
    <Environment resolution={256} frames={1}>
      <color attach="background" args={['#8d8d8a']} />
      <Lightformer form="rect" intensity={4} position={[0, 6, 2]} rotation-x={Math.PI / 2} scale={[12, 3, 1]} />
      <Lightformer form="rect" intensity={2.2} position={[-6, 1, 2]} rotation-y={Math.PI / 2} scale={[2.5, 9, 1]} />
      <Lightformer form="rect" intensity={2.2} position={[6, 1, 2]} rotation-y={-Math.PI / 2} scale={[2.5, 9, 1]} />
      <Lightformer form="ring" intensity={1.4} position={[2.5, 2, 8]} scale={3.5} />
      <Lightformer form="rect" intensity={0.6} position={[0, -6, 0]} rotation-x={-Math.PI / 2} scale={[10, 10, 1]} />
    </Environment>
  )
}

/** three needs WebGL 2; without it the page goes on without the cube */
function hasWebGL() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2')
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!gl
  } catch {
    return false
  }
}

export default function Scene() {
  const [root] = useState(() => document.getElementById('root')!)
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio || 1, 1.6))
  const [visible, setVisible] = useState(false)
  const [webgl] = useState(hasWebGL)
  useEffect(() => {
    if (!webgl) {
      document.documentElement.setAttribute('data-no-webgl', '')
      reportLoad('scene', 1)
    }
  }, [webgl])
  if (!webgl) return null
  return (
    <div className={visible ? 'scene is-visible' : 'scene'} aria-hidden="true">
      <Canvas
        eventSource={root}
        eventPrefix="client"
        dpr={dpr}
        flat
        // soft shadow maps, for the cube's shadow (variance maps blur nicely)
        shadows="variance"
        gl={{ antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false }}
        camera={{ fov: 24, position: [0, 0, 16], near: 0.1, far: 60 }}
        // (sized as soon as the page is: it is fixed, so scrolling never moves it)
        resize={{ scroll: false, debounce: 0 }}
        fallback={<div className="scene-fallback" />}
      >
        <PerformanceMonitor onDecline={() => setDpr(1)} onIncline={() => setDpr(Math.min(window.devicePixelRatio, 1.6))} />
        <LayoutSync />
        <PointerTracker />
        <CameraRig />
        <Backdrop />
        <PixelField />
        <Studio />
        <VoxelCube />
        <Effects />
        <FirstFrames
          onReady={() => {
            setVisible(true)
            reportLoad('scene', 1)
          }}
        />
      </Canvas>
    </div>
  )
}

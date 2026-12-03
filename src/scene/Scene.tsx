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
/** how far the cube's path bows out to one side halfway through a move, as a share of the move's length */
const BEND = 0.2
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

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
 * the cube) and eases its size, on a critically damped spring, so it glides without overshooting; and its path
 * is an arc, not a straight line, bowing out to one side most at its middle (down, on a move across; on a move
 * up or down, to one side going and the other coming back). It starts there (the cube fades in where it rests).
 * Publishes the spot as drawn, so the tilt-shift focus, the glow and the room the field keeps round it travel
 * with it.
 */
function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const vel = useRef({ x: 0, y: 0, size: 0 })
  // where the spring has it, on the straight line; and the move under way: where to, how long, which way it bows
  const line = useRef({ x: 0, y: 0, size: 0, ready: false })
  const leg = useRef({ x: 0, y: 0, len: 0, nx: 0, ny: 0 })
  useEffect(() => () => camera.clearViewOffset(), [camera])
  useFrame((state, delta) => {
    const c = bus.cube
    if (!c.ready) return
    const v = bus.view
    const st = line.current
    const L = leg.current
    if (!st.ready) {
      st.x = v.x = c.x
      st.y = v.y = c.y
      st.size = v.size = c.size
      st.ready = v.ready = true
      L.x = c.x
      L.y = c.y
    }
    // somewhere new to go: a new arc, from where it is drawn now (so it never jumps)
    if (Math.hypot(c.x - L.x, c.y - L.y) > 1) {
      st.x = v.x
      st.y = v.y
      const dx = c.x - st.x
      const dy = c.y - st.y
      const len = Math.hypot(dx, dy)
      let nx = -dy / Math.max(len, 1e-6)
      let ny = dx / Math.max(len, 1e-6)
      if (ny < -0.2) {
        nx = -nx
        ny = -ny
      }
      Object.assign(L, { x: c.x, y: c.y, len, nx, ny })
    }
    const dt = Math.min(delta, 1 / 30)
    const sv = vel.current
    const w = 4.6
    for (const key of ['x', 'y', 'size'] as const) {
      sv[key] += ((c[key] - st[key]) * w * w - sv[key] * 2 * w) * dt
      st[key] += sv[key] * dt
    }
    // how far along the move it is, and so how far out to the side: not at all at either end, most halfway
    const p = L.len > 4 ? clamp01(1 - Math.hypot(c.x - st.x, c.y - st.y) / L.len) : 1
    const bow = reduced ? 0 : 4 * p * (1 - p) * BEND * L.len
    v.x = st.x + L.nx * bow
    v.y = st.y + L.ny * bow
    v.size = st.size
    const { width: W, height: H } = state.size
    camera.setViewOffset(W, H, W / 2 - v.x, H / 2 - v.y, W, H)
  }, -1)
  return null
}

/** fades the canvas in once a few frames have rendered (shaders compiled, environment baked) */
function FirstFrames({ onReady }: { onReady: () => void }) {
  const count = useRef(0)
  useFrame(() => {
    if (count.current < 0) return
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

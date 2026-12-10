import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Canvas, createPortal, useFrame, useThree } from '@react-three/fiber'
import { Lightformer, PerformanceMonitor } from '@react-three/drei'
import { BloomEffect, EffectComposer, EffectPass, RenderPass } from 'postprocessing'
import * as THREE from 'three'
import { config } from '../config'
import { clamp01 } from '../data/field'
import { reportLoad } from '../state/loading'
import { reducedMotion } from '../state/reducedMotion'
import { bus, markLayoutDirty, useUI } from '../state/store'
import { Backdrop } from './Backdrop'
import { CubePixels } from './CubePixels'
import './elements'
import { PixelField } from './PixelField'
import { TiltShiftEffect } from './TiltShiftEffect'
import { VoxelCube } from './VoxelCube'

/** the size of cube the lens's blur is meant for, px: a smaller one (in the dock) is blurred less */
const LENS_SIZE = 260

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
 * Puts the cube at its anchor: shifts the projection centre there (no perspective skew, unlike moving the cube) at
 * its size. From one page's spot to another's it doesn't travel: it breaks up into pixels where it is and comes
 * together from them where it goes (`bus.pixelate`, drawn by CubePixels). A small move (the page settling, or the
 * window changing size) is a quick glide instead, speeding up and slowing down evenly, with no jolt at either end (a
 * move that takes over from one under way starts where the cube is, as fast as it is going). It starts where it
 * rests (the cube blurs in there). Publishes the spot as drawn, so the tilt-shift focus and the glow are with it.
 */
function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const reduced = useMemo(reducedMotion, [])
  // the glide under way: its clock, when it started and how long it takes, where to, and its curves (the size's in
  // log units, so it grows and shrinks evenly); and where it comes together, once it has broken up here
  const move = useRef({
    ready: false,
    t: 0,
    t0: 0,
    T: 1,
    to: { x: 0, y: 0, size: 0 },
    x: still(0),
    y: still(0),
    size: still(0),
    there: null as { x: number; y: number; size: number } | null,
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
    const fx = bus.pixelate
    const { width: W, height: H } = state.size
    const dt = Math.min(delta, 1 / 30)
    m.t += dt
    if (W !== m.W || H !== m.H) {
      m.W = W
      m.H = H
      m.resizedAt = m.t
    }
    const settle = (x: number, y: number, size: number) => {
      m.x = still(x)
      m.y = still(y)
      m.size = still(Math.log(Math.max(1, size)))
      m.t0 = m.t - 1
    }
    if (!m.ready) {
      m.ready = v.ready = true
      settle(c.x, c.y, c.size)
      m.to = { x: c.x, y: c.y, size: c.size }
    }
    // somewhere new to go
    if (Math.abs(c.x - m.to.x) > 0.5 || Math.abs(c.y - m.to.y) > 0.5 || Math.abs(c.size - m.to.size) > 0.5) {
      const s = clamp01((m.t - m.t0) / m.T)
      const x = along(m.x, s)
      const y = along(m.y, s)
      const from = along(m.size, s)
      const to = Math.log(Math.max(1, c.size))
      m.to = { x: c.x, y: c.y, size: c.size }
      // (another page's spot: not while the window changes size, which moves it a little at a time, nor before the
      // page has come in round it; and before the cube shows at all it is simply there)
      const { intro, ready } = useUI.getState()
      const far = ready && m.t - m.resizedAt > 0.4 && (Math.hypot(c.x - x, c.y - y) > 48 || Math.abs(to - from) > 0.15)
      if (intro === 'loading') {
        settle(c.x, c.y, c.size)
      } else if (far || fx.phase === 'out') {
        // it breaks up here (going on with it, if it already is) and comes together there
        m.there = { x: c.x, y: c.y, size: c.size }
        fx.phase = 'out'
      } else {
        // a glide, from where the cube is drawn now and as fast as it is going (so it never jumps or jolts)
        const T = Math.max(0.1, config.cube.glide)
        const r = T / m.T
        const r2 = r * r
        m.x = curve(x, pace(m.x, s) * r, push(m.x, s) * r2, c.x)
        m.y = curve(y, pace(m.y, s) * r, push(m.y, s) * r2, c.y)
        m.size = curve(from, pace(m.size, s) * r, push(m.size, s) * r2, to)
        m.t0 = m.t
        m.T = T
      }
    }
    // breaking up, and coming together
    const cfg = config.cube
    if (fx.phase === 'out') {
      const t = m.there
      // (sent back where it is before it has gone: it comes together again here)
      if (t && Math.hypot(t.x - v.x, t.y - v.y) < 2 && Math.abs(t.size - v.size) < 2) {
        m.there = null
        fx.phase = 'in'
      } else {
        fx.p = Math.min(1, fx.p + dt / Math.max(0.05, reduced ? 0.2 : cfg.pixelOut))
        if (fx.p >= 1) {
          if (t) settle(t.x, t.y, t.size)
          m.there = null
          fx.phase = 'in'
        }
      }
    } else if (fx.phase === 'in') {
      fx.p = Math.max(0, fx.p - dt / Math.max(0.05, reduced ? 0.2 : cfg.pixelIn))
      if (fx.p <= 0) fx.phase = 'rest'
    }
    const s = clamp01((m.t - m.t0) / m.T)
    v.x = along(m.x, s)
    v.y = along(m.y, s)
    v.size = v.base = Math.exp(along(m.size, s))
    camera.setViewOffset(W, H, W / 2 - v.x, H / 2 - v.y, W, H)
  }, -1)
  return null
}

/** the scene is there once a few frames have rendered (shaders compiled, environment baked) */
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

/**
 * The frame as drawn, through the lens (the tilt-shift's blur round the cube, see TiltShiftEffect) and then the bloom
 * (only what is brighter than white blooms: the cube's glowing core while it is open, see coreHeat and config.bloom).
 * The bloom comes after the lens, which draws its blur from the frame as rendered and so would drop a glow added
 * before it; the two run in one pass. This draws every frame (at priority 1, so R3F's own drawing stands aside).
 */
function Effects() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const reduced = useMemo(reducedMotion, [])
  const fx = useRef<{ composer: EffectComposer; tilt: TiltShiftEffect; size: THREE.Vector2; dpr: number } | null>(null)
  useEffect(() => {
    const tilt = new TiltShiftEffect()
    const bloom = new BloomEffect({
      mipmapBlur: true,
      luminanceThreshold: config.bloom.threshold,
      luminanceSmoothing: config.bloom.smoothing,
      intensity: config.cube.coreBloom,
      radius: config.cube.coreBloomRadius,
    })
    const composer = new EffectComposer(gl, { multisampling: 4, frameBufferType: THREE.HalfFloatType })
    composer.addPass(new RenderPass(scene, camera))
    composer.addPass(new EffectPass(camera, tilt, bloom))
    fx.current = { composer, tilt, size: new THREE.Vector2(-1, -1), dpr: -1 }
    return () => {
      fx.current = null
      // (its passes and their effects go with it)
      composer.dispose()
    }
  }, [gl, scene, camera])

  useFrame((state, delta) => {
    const f = fx.current
    if (!f) return
    const c = bus.view
    if (c.ready && c.size >= 1) {
      const { width: W, height: H } = state.size
      const lens = config.lens
      const dpr = state.viewport.dpr
      const blur = config.cube.tiltShift * Math.min(1, c.size / LENS_SIZE) * dpr
      // (the intro: the cube blurs in, from a blur all over it to the lens's own; see Loader)
      const intro = config.intro
      const since = bus.cubeAt ? clamp01((performance.now() - bus.cubeAt) / Math.max(1, intro.cubeBlurMs)) : 0
      const veil = reduced ? 0 : (1 - since) * (1 - since) * intro.cubeBlur * Math.min(1, c.size / LENS_SIZE) * dpr
      f.tilt.set(
        [c.x / W, 1 - c.y / H],
        [c.size / W, c.size / H],
        Math.max(0, lens.band),
        Math.max(0.01, lens.ramp),
        blur,
        [Math.max(0, lens.reach), Math.max(0.01, lens.edge)],
        veil,
      )
    }
    // (its buffers follow the canvas, in device pixels)
    const { width, height } = gl.getSize(tmpSize)
    const dpr = gl.getPixelRatio()
    if (width !== f.size.x || height !== f.size.y || dpr !== f.dpr) {
      f.composer.setSize(width, height)
      f.size.set(width, height)
      f.dpr = dpr
    }
    f.composer.render(delta)
  }, 1)
  return null
}
const tmpSize = new THREE.Vector2()

/**
 * The light the cube's plaster reflects: a box of soft lights round it, drawn once into a cube map as the scene
 * mounts (so there is no light map to download).
 */
function Studio() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const [studio] = useState(() => new THREE.Scene())
  const [camera] = useState(() => {
    const target = new THREE.WebGLCubeRenderTarget(256)
    target.texture.type = THREE.HalfFloatType
    return new THREE.CubeCamera(0.1, 1000, target)
  })
  useEffect(() => () => camera.renderTarget.dispose(), [camera])
  // (after the lights below are in place: a parent's layout effects run after its children's)
  useLayoutEffect(() => {
    const autoClear = gl.autoClear
    gl.autoClear = true
    camera.update(gl, studio)
    gl.autoClear = autoClear
    const before = scene.environment
    scene.environment = camera.renderTarget.texture
    return () => {
      scene.environment = before
    }
  }, [gl, scene, studio, camera])
  return createPortal(
    <>
      <color attach="background" args={['#8d8d8a']} />
      <Lightformer form="rect" intensity={4} position={[0, 6, 2]} rotation-x={Math.PI / 2} scale={[12, 3, 1]} />
      <Lightformer form="rect" intensity={2.2} position={[-6, 1, 2]} rotation-y={Math.PI / 2} scale={[2.5, 9, 1]} />
      <Lightformer form="rect" intensity={2.2} position={[6, 1, 2]} rotation-y={-Math.PI / 2} scale={[2.5, 9, 1]} />
      <Lightformer form="ring" intensity={1.4} position={[2.5, 2, 8]} scale={3.5} />
      <Lightformer form="rect" intensity={0.6} position={[0, -6, 0]} rotation-x={-Math.PI / 2} scale={[10, 10, 1]} />
    </>,
    studio,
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
  const [rendered, setRendered] = useState(false)
  const [webgl] = useState(hasWebGL)
  // it fades in once it has rendered and the intro has got to the cube (the loader's cube is at rest, breaking up
  // over it), the cube blurring in as it does (see Effects)
  const shown = useUI((s) => s.intro !== 'loading')
  const visible = rendered && shown
  useEffect(() => {
    if (visible) bus.cubeAt = performance.now()
  }, [visible])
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
        <CubePixels />
        <Effects />
        <FirstFrames
          onReady={() => {
            setRendered(true)
            reportLoad('scene', 1)
          }}
        />
      </Canvas>
    </div>
  )
}

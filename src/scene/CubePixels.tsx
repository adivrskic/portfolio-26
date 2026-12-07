import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { config } from '../config'
import { blockSize, BREAKPOINT } from '../data/field'
import { bus } from '../state/store'
import { precompile } from './precompile'
import { CUBE_LAYER } from './VoxelCube'

/**
 * The cube in pixels, as it goes from one spot to another (see CameraRig, and `bus.pixelate`). While it is broken up
 * at all it is drawn on its own, offscreen (its parts are on a layer of their own, see VoxelCube), and shown here.
 * Breaking up, its pixels grow, a step at a time, from the screen's own into blocks about the field's size, each the
 * colours under it as one; then the blocks go, the outermost first, each shrinking and drifting out as it fades.
 * Coming together it is the same the other way round, so it builds up from the middle and sharpens. Under reduced
 * motion it fades out and in instead.
 */

/** how much of the way out the blocks take to reach their largest (the rest is their going), and in how many steps */
const GROW = 0.4
const STEPS = 4
/** how long the offscreen picture is kept after a move, s (a quick move back needn't make it again) */
const KEEP = 2

const vertexShader = /* glsl */ `
  uniform vec4 uBox;
  uniform vec2 uBuffer;
  void main() {
    // the square round the cube, in the frame's own pixels (from its lower left)
    vec2 px = uBox.xy + (position.xy + 0.5) * uBox.zw;
    gl_Position = vec4(px / uBuffer * 2.0 - 1.0, 0.0, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec4 uBox;
  uniform float uCell;
  uniform float uShape;
  uniform float uGone;
  uniform float uReach;
  uniform float uFade;
  uniform float uGap;
  uniform float uRound;
  uniform float uLight;

  float hash(vec2 p) {
    p = fract(p * vec2(0.1031, 0.1030));
    p += dot(p, p.yx + 33.33);
    return fract((p.x + p.y) * p.x);
  }
  // a rounded square's edge, from its middle (negative inside)
  float box(vec2 p, float h, float r) {
    vec2 d = abs(p) - (h - r);
    return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
  }

  void main() {
    // where this pixel is in the square, and which block it is in (the blocks are laid out from the cube's
    // middle, so they sit evenly round it): the block's middle, from the cube's, and where in the block it is
    vec2 q = gl_FragCoord.xy - uBox.xy;
    vec2 mid = uBox.zw * 0.5;
    vec2 cell = floor((q - mid) / uCell);
    vec2 at = (cell + 0.5) * uCell;
    vec2 f = (q - mid - at) / uCell;

    // its colour: the screen's own pixel, or all of the block's as one (premultiplied, so they average evenly)
    vec4 col;
    if (uCell < 1.5) {
      gl_FragColor = texelFetch(uMap, ivec2(q), 0) * uFade;
      return;
    }
    vec2 uv = (mid + at) / uBox.zw;
    vec2 d = 0.25 * uCell / uBox.zw;
    float lod = log2(uCell) - 1.0;
    col = 0.25 * (textureLod(uMap, uv - d, lod) + textureLod(uMap, uv + d, lod)
      + textureLod(uMap, uv + vec2(d.x, -d.y), lod) + textureLod(uMap, uv + vec2(-d.x, d.y), lod));

    // going: the outermost first (and a little at random), each shrinking, drifting out (within its own room) and
    // fading as it goes
    float r = length(at);
    float order = mix(hash(cell + 17.0), 1.0 - clamp(r / uReach, 0.0, 1.0), 0.6);
    float gone = smoothstep(order * 0.6, order * 0.6 + 0.4, uGone);
    float size = (1.0 - uGap * uShape) * (1.0 - 0.6 * gone);
    vec2 away = r > 0.0 ? at / r : vec2(0.0);
    vec2 p = f - away * (1.0 - size) * 0.45 * gone;

    // its shape, as it grows into one of the field's blocks: a gap round it, rounded corners and a faint light
    // along its upper edge
    float aa = 0.5 / uCell;
    float inside = 1.0 - smoothstep(-aa, aa, box(p, size * 0.5, uRound * uShape * size * 0.5));
    col.rgb *= 1.0 + uLight * uShape * (p.y / max(size, 0.01) + 0.5) * 2.0;
    gl_FragColor = col * inside * (1.0 - gone) * uFade;
  }
`

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

export function CubePixels() {
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const quad = useRef<THREE.Mesh>(null)
  const target = useRef<THREE.WebGLRenderTarget | null>(null)
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.NormalBlending,
        premultipliedAlpha: true,
        uniforms: {
          uMap: { value: null as THREE.Texture | null },
          uBox: { value: new THREE.Vector4() },
          uBuffer: { value: new THREE.Vector2(1, 1) },
          uCell: { value: 1 },
          uShape: { value: 0 },
          uGone: { value: 0 },
          uReach: { value: 1 },
          uFade: { value: 1 },
          uGap: { value: 0 },
          uRound: { value: 0 },
          uLight: { value: 0 },
        },
      }),
    [],
  )
  // the camera that sees only the cube, and only the square round it
  const camera = useMemo(() => {
    const c = new THREE.PerspectiveCamera()
    c.layers.set(CUBE_LAYER)
    return c
  }, [])
  const tmp = useMemo(() => ({ buffer: new THREE.Vector2(), clear: new THREE.Color(), idle: 0 }), [])
  // (its shader made ready ahead of the first move)
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const view = useThree((s) => s.camera)
  useEffect(() => {
    if (quad.current) precompile(gl, quad.current, view, scene)
  }, [gl, scene, view])
  useEffect(
    () => () => {
      material.dispose()
      target.current?.dispose()
      target.current = null
    },
    [material],
  )

  useFrame((state, delta) => {
    const q = quad.current
    if (!q) return
    const fx = bus.pixelate
    const v = bus.view
    const apart = fx.p > 0.0005 && v.ready && v.size > 1
    q.visible = apart
    if (!apart) {
      // (let the picture go a while after)
      tmp.idle += delta
      if (tmp.idle > KEEP && target.current) {
        target.current.dispose()
        target.current = null
        material.uniforms.uMap.value = null
      }
      return
    }
    tmp.idle = 0
    const gl = state.gl
    const { width: W, height: H } = state.size
    gl.getDrawingBufferSize(tmp.buffer)
    // (the frame's pixels per page px, across and down)
    const rx = tmp.buffer.x / W
    const ry = tmp.buffer.y / H

    // the blocks' largest: about the field's, and never more than a seventh of the cube (frame pixels)
    const cssCell = Math.min(W < BREAKPOINT ? blockSize(W) : config.cube.pixelSize, v.size / 7)
    const maxCell = Math.max(2, cssCell * rx)
    // the square round it: as far as the cube reaches, and a block and a half more, in steps (so a small change
    // keeps the same picture)
    const need = Math.ceil((2 * (fx.reach * rx + maxCell * 1.5 + 2)) / 64) * 64
    const limit = Math.min(gl.capabilities.maxTextureSize, 4096)
    let t = target.current
    if (!t || t.width < need || t.width > need + 128) {
      t?.dispose()
      const side = Math.min(limit, Math.max(64, need))
      t = new THREE.WebGLRenderTarget(side, side, {
        type: THREE.HalfFloatType,
        samples: 4,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
        magFilter: THREE.LinearFilter,
      })
      target.current = t
    }
    const side = t.width
    const x0 = Math.round(v.x * rx - side / 2)
    const y0 = Math.round(v.y * ry - side / 2)

    // what the page's camera sees in that square, and nothing but the cube
    const main = state.camera as THREE.PerspectiveCamera
    camera.position.copy(main.position)
    camera.quaternion.copy(main.quaternion)
    camera.fov = main.fov
    camera.near = main.near
    camera.far = main.far
    camera.zoom = main.zoom
    camera.setViewOffset(W, H, x0 / rx + W / 2 - v.x, y0 / ry + H / 2 - v.y, side / rx, side / ry)

    const before = gl.getRenderTarget()
    gl.getClearColor(tmp.clear)
    const alpha = gl.getClearAlpha()
    const shadows = gl.shadowMap.autoUpdate
    const background = state.scene.background
    gl.setRenderTarget(t)
    gl.setClearColor(0x000000, 0)
    gl.clear(true, true, false)
    // (the cube casts its shadow for the page, which draws it: none is needed here)
    gl.shadowMap.autoUpdate = false
    state.scene.background = null
    gl.render(state.scene, camera)
    state.scene.background = background
    gl.shadowMap.autoUpdate = shadows
    gl.setRenderTarget(before)
    gl.setClearColor(tmp.clear, alpha)

    // how far it has broken up: its pixels growing a step at a time, then the blocks going
    const u = material.uniforms
    const grown = clamp01(fx.p / GROW)
    const step = Math.ceil(grown * STEPS - 1e-6)
    const cell = reduced ? 1 : Math.max(1, Math.round(Math.pow(maxCell, step / STEPS)))
    u.uMap.value = t.texture
    u.uBox.value.set(x0, tmp.buffer.y - y0 - side, side, side)
    u.uBuffer.value.copy(tmp.buffer)
    u.uCell.value = cell
    u.uShape.value = cell > 1 ? Math.log(cell) / Math.log(maxCell) : 0
    u.uGone.value = reduced ? 0 : clamp01((fx.p - GROW) / (1 - GROW))
    u.uReach.value = Math.max(1, fx.reach * rx)
    u.uFade.value = reduced ? 1 - fx.p : 1
    const px = config.pixels
    u.uGap.value = px.gap
    u.uRound.value = px.rounding
    u.uLight.value = px.light
  }, 0)

  // (over everything else on the page, as the cube itself is)
  return (
    <mesh ref={quad} frustumCulled={false} renderOrder={10} visible={false} material={material}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  )
}

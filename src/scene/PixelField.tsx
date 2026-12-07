import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { config } from '../config'
import { PROJECTS } from '../data/projects'
import { bus, useUI, type Morph, type Rect } from '../state/store'
import { useChat } from '../state/chat'
import { isDark } from '../state/theme'
import { blockSize, BREAKPOINT, clamp01, columnRide, FIELD_START, fieldGrid, fieldSpread, hash, mix, shedBand, shedRate, smooth } from '../data/field'
import { fullPicture, smallPictures, smallPicturesNow, THUMB } from './pictures'

/**
 * The field behind the cube: the picture of the project in focus, as small blocks. On the home page they
 * gather round the cube, thick round it and fewer, smaller and fainter further out, until there are none; on
 * About, Contact and the chat they draw in to a small round beside the text. Each column of blocks rides up
 * and down in slow waves and is a bar of an equalizer (beats ripple along them), its ends jumping up and
 * falling back like a meter where they show: at the edge of a panel's round, and on a next-project card. The
 * blocks swell, drift, and keep clear of the cube. Scrolling the gallery rolls the columns, out of step, on to
 * the next project's picture.
 *
 * Every block is a window on to its own small part of the picture, shown as one flat colour. Where the field
 * is sharp (a round under the pointer, and everywhere once a project is opened) the block settles into its
 * place, grows until it meets its neighbours, and shows that part in finer and finer steps, 2×2, 4×4, 8×8,
 * until it is the picture itself. Opening a project is that round growing from the click to cover the field
 * while the field settles into the frame at the top of the project's page, where the page's own picture takes
 * over (see Morph); closing one is the same, backwards.
 */

const COUNT = PROJECTS.length
/** a project page's next-project card (see NextProject): the field draws itself there, on a grid of its own,
 *  while the card is on screen. Its columns stand taller than the home page's, and shorter towards the sides */
const CARD = { reach: 0.9, taper: 0.35 }

const opacityOf = (el: Element | null) => (el ? parseFloat(getComputedStyle(el).opacity) : 1)

/** the card for the project after this one, if it is on screen: where it is, how faded in, and the edges of
 *  the page it scrolls in (the field keeps under its top and fades with it at its foot) */
function cardSlot(slug: string, H: number) {
  const el = document.querySelector<HTMLElement>(`.next-pixels[data-next="${slug}"]`)
  if (!el) return null
  const r = el.getBoundingClientRect()
  if (r.width < 8 || r.bottom < 0 || r.top > H) return null
  const page = el.closest('.detail')
  const pr = page?.getBoundingClientRect()
  const fade = page ? parseFloat(getComputedStyle(page).getPropertyValue('--fade-b')) || 64 : 64
  return {
    slug,
    rect: { x: r.left, y: r.top, w: r.width, h: r.height } as Rect,
    page: { top: pr?.top ?? 0, bottom: pr?.bottom ?? H, fade },
    alpha: opacityOf(el.closest('.next')) * opacityOf(page),
  }
}

const vertexShader = /* glsl */ `
  attribute vec2 aCell;
  attribute vec4 aRand;
  attribute float aOwn;
  uniform vec2 uView;
  uniform vec4 uRect;
  uniform vec2 uGrid;
  uniform vec2 uCover;
  uniform highp sampler2D uColumns;
  uniform highp sampler2DArray uPix;
  uniform float uPixLod;
  uniform float uBase;
  uniform float uPeriod;
  uniform float uTime;
  uniform float uMotion;
  uniform vec3 uLens;
  uniform float uLensSoft;
  uniform float uPush;
  uniform vec3 uCube;
  uniform vec3 uClear;
  uniform float uGap;
  uniform float uEnds;
  uniform float uEndSize;
  uniform float uRagged;
  uniform float uBreathe;
  uniform float uDrift;
  uniform float uDisc;
  uniform vec3 uTone;
  uniform float uFocus[${COUNT}];
  uniform vec4 uFlow;
  uniform float uFlowHalo;
  uniform vec4 uSpread;
  uniform vec4 uThin;
  uniform vec3 uShed;
  uniform vec2 uShedBand;
  uniform float uBlur;
  uniform vec3 uGone;
  varying vec2 vLocal;
  varying vec2 vSize;
  varying vec2 vUv0;
  varying vec2 vUvSize;
  varying vec2 vPage;
  varying vec3 vColor;
  varying float vSharp;
  varying float vLayer;
  varying float vLift;
  varying float vFade;

  const float COUNT = ${COUNT.toFixed(1)};

  void main() {
    float c = aCell.x;
    float j = aCell.y - 1.0; // (one spare row over the top, for a row rolling in)
    // (past the grid in use: a next-project card's is smaller than the field's)
    if (c > uGrid.x - 0.5) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    vec4 column = texelFetch(uColumns, ivec2(int(c), 0), 0);
    float level = column.x; // how tall the column stands, 1 being the whole field
    float shift = column.y; // how far it has rolled towards the next picture, in rows
    float ride = column.z;  // how far it rides up or down, in rows
    float lift = column.w;  // a beat passing

    // the row of the picture this block shows, the pictures following each other down the column
    float whole = floor(shift);
    float belt = j + whole;
    float turn = floor(belt / uPeriod);
    float row = belt - turn * uPeriod;
    vec2 at = vec2((c + 0.5) / uGrid.x, (j - (shift - whole) + 0.5) / uGrid.y);
    vec2 home = uRect.xy + at * uRect.zw;
    vec2 cell = uRect.zw / uGrid;
    float layer = mod(uBase + turn, COUNT);

    // how sharp it is here
    float sharp = uLens.z > 0.5 ? 1.0 - smoothstep(uLens.z * (1.0 - uLensSoft), uLens.z, distance(home, uLens.xy)) : 0.0;
    float calm = 1.0 - smoothstep(0.0, 0.45, sharp);

    // how far it is from the end of its column (or, drawn in round the cube, from the edge of the round)
    float across = abs(at.y - 0.5) * 2.0;
    float out_ = length((at - 0.5) * 2.0 * uRect.zw / min(uRect.z, uRect.w));
    float room = mix((level - across) * uGrid.y, (level - out_) * min(uGrid.x, uGrid.y), uDisc) * 0.5;
    // (gathered round the cube on the home page, the field's edge is that round's, thinning out, rather than
    // its columns' ends: see below)
    room = mix(room, max(room, uEnds + 1.0), uThin.w);
    float in_ = clamp(room / uEnds, 0.0, 1.0);
    float there = clamp(room + 0.5, 0.0, 1.0) * step(aRand.x, 1.0 - uRagged * (1.0 - in_) * (1.0 - in_));

    // the chat: round the cube the blocks come and go as particles, each living a cycle along its ray from the
    // cube: born small, it grows as it drifts in or out, and fades away. Towards the round's edge more of them
    // come and go, and further, and a scatter of them reaches past it (uFlow: how much, the clock, which way:
    // -1 in, 1 out, 0 either, and how far at the edge, in blocks)
    float pop = 1.0;
    vec2 stream = vec2(0.0);
    if (uFlow.x > 0.001) {
      float life = fract(uFlow.y * (0.55 + 0.9 * aRand.z) + aRand.w);
      float way = mix(aRand.y < 0.5 ? -1.0 : 1.0, uFlow.z < 0.0 ? -1.0 : 1.0, abs(uFlow.z));
      float rim = smoothstep(0.55, 1.05, out_ / max(level, 0.05));
      float scatter = (1.0 - smoothstep(0.0, uFlowHalo, -room)) * step(room, 0.0) * step(aRand.x, 0.45);
      there = max(there, scatter * uFlow.x);
      pop = mix(1.0, pow(sin(3.14159 * life), 0.45), uFlow.x * mix(0.12, 1.0, rim));
      vec2 off = (at - 0.5) * uRect.zw;
      stream = off / max(length(off), 1.0) * (life - 0.5) * mix(0.35, uFlow.w, rim) * way * uFlow.x;
    }

    // the blocks swell and shrink as slow waves pass, and keep off the cube
    float wave = 0.5 + 0.5 * sin(c * 0.21 + row * 0.13 - uTime * 1.7 + 1.9 * sin(row * 0.09 - c * 0.06 + uTime * 0.8));
    float q = distance(home, uCube.xy) / max(uCube.z, 1.0);
    float off = smoothstep(uClear.x, uClear.x + uClear.y, q);
    float size = there * mix(room < 0.0 ? mix(uEndSize, 0.62, uFlow.x) : uEndSize, 1.0, in_) * (1.0 - uBreathe * uMotion * wave * (0.6 + 0.4 * aRand.y)) * pop;
    size *= mix(uClear.z, 1.0, off);

    // on the home page the field gathers round the cube: further out its blocks are fewer, smaller and
    // fainter, until there are none (uSpread: the cube's middle, and how far the field reaches across and up
    // and down; uThin: where it starts to thin, as a share of that, how small the blocks get at the edge, how
    // soon they fade, and how much of this applies). Each block has its own place in the thinning (aOwn), so
    // they go one by one rather than all at once
    float thin = 0.0;
    // Towards the edge they come loose as particles: each in turn drifts out from the cube, shrinking and fading
    // as it goes until it is gone, then fades in again where it was. Their own fading stands in for some of the
    // thinning's, so each sets off brighter and is seen to fade (uShed: how much, its clock's rate, and how far
    // one drifts, in blocks; uShedBand: where in the thinning they start to come loose, and where all of them are)
    float shed = 0.0;
    float life = 0.0;
    if (uThin.w > 0.001) {
      thin = smoothstep(uThin.x, 1.0, length((home - uSpread.xy) / max(uSpread.zw, vec2(1.0)))) * uThin.w;
      size *= (1.0 - smoothstep(aOwn - 0.06, aOwn + 0.06, thin * 1.06)) * mix(1.0, uThin.y, thin);
      shed = smoothstep(uShedBand.x, uShedBand.y, thin) * uShed.x;
      life = fract(uTime * uShed.y * (0.6 + 0.8 * aRand.z) + aRand.w);
    }
    // (in quickly, then out slowly as it goes)
    float alive = smoothstep(0.0, 0.15, life) * (1.0 - smoothstep(0.15, 1.0, life));
    size *= mix(1.0, 0.4 + 0.6 * alive, shed);
    vFade = pow(1.0 - thin, uThin.z * mix(1.0, 0.5, shed)) * mix(1.0, alive, shed * (1.0 - smoothstep(0.0, 0.5, sharp)));
    size = mix(size * (1.0 - uGap), 1.0, smoothstep(0.0, 0.5, sharp));
    // (past the end of a picture is nothing, until the next one)
    if (row > uGrid.y - 0.5) size = 0.0;

    // moving on, the field breaks up where it is: the outermost blocks first (and a little at random), each
    // drifting out from the cube, a little off straight out, shrinking and fading as it goes; and it gathers again
    // the same way, backwards, so the middle first (uGone: how far, how far they drift, in blocks, and how much
    // one after another rather than all at once)
    vec2 leave = vec2(0.0);
    if (uGone.x > 0.001) {
      vec2 fromCube = home - uCube.xy;
      float spot = mix(length(fromCube / max(uSpread.zw, vec2(1.0))), out_ / max(level, 0.05), uDisc);
      float order = mix(fract(aRand.w * 7.31 + aRand.z * 3.17), 1.0 - clamp(spot, 0.0, 1.0), 0.65);
      float gone = mix(uGone.x, smoothstep(order * 0.6, order * 0.6 + 0.4, uGone.x), uGone.z);
      size *= 1.0 - 0.55 * gone * uGone.z;
      float bend = (aRand.y - 0.5) * 0.7;
      vec2 way = fromCube / max(length(fromCube), 1.0);
      way = vec2(way.x * cos(bend) - way.y * sin(bend), way.x * sin(bend) + way.y * cos(bend));
      leave = way * gone * (0.4 + 0.6 * gone) * uGone.y;
      vFade *= 1.0 - gone;
    }

    vec2 px = cell * size;
    if (px.x < 0.35) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    // how it moves: riding with its column (more towards the ends), drifting from side to side, and, round
    // what the pointer has made sharp, pushed out of the way
    vec2 move = vec2(0.0);
    move.y += ride * cell.y * mix(0.45, 1.0, across * across);
    move.x += sin(row * 0.27 + c * 0.12 + uTime * 1.3 + aRand.z * 1.2) * uDrift * cell.x * uMotion;
    vec2 from = home - uLens.xy;
    float far = length(from);
    float ring = smoothstep(uLens.z * 2.1, uLens.z * 0.95, far) * smoothstep(uLens.z * 0.35, uLens.z * 0.95, far);
    move += (far > 0.5 ? from / far : vec2(0.0)) * ring * uPush;
    // (come loose, it drifts out from the cube, each a little off straight out)
    if (shed > 0.001) {
      vec2 way = home - uSpread.xy;
      way /= max(length(way), 1.0);
      float turn = (aRand.y - 0.5) * 0.8;
      way = vec2(way.x * cos(turn) - way.y * sin(turn), way.x * sin(turn) + way.y * cos(turn));
      move += way * life * (1.5 - 0.5 * life) * uShed.z * shed * min(cell.x, cell.y) * smoothstep(0.0, 1.0, thin);
    }
    vec2 p = home + move * calm + (stream + leave) * min(cell.x, cell.y);

    // the quad: the block and a pixel round it for its soft edge (sharp, the tiles overlap by a hair instead,
    // so no line shows between them)
    float bleed = mix(1.0, 0.35, step(0.5, sharp));
    // (and blurred, as it first comes in, room for the blur)
    vec2 quad = px + (bleed + uBlur) * 2.0;
    vec2 corner = vec2(position.x, -position.y);
    vec2 page = p + corner * quad;
    vLocal = corner * quad / px + 0.5;
    vSize = px;
    vPage = page;
    vSharp = sharp;
    vLayer = layer;
    vLift = lift * calm;
    vUvSize = uCover / uGrid;
    // (across, where its focus is; down, from its top: a site's first screen keeps its menu and headline)
    vec2 heart = vec2(mix(0.5 * uCover.x, 1.0 - 0.5 * uCover.x, uFocus[int(layer + 0.5)]), 0.5 * uCover.y);
    vUv0 = (vec2(c / uGrid.x, row / uGrid.y) - 0.5) * uCover + heart;

    // its one colour
    vec3 flat_ = textureLod(uPix, vec3(vUv0 + 0.5 * vUvSize, layer), uPixLod).rgb;
    float luma = dot(flat_, vec3(0.2126, 0.7152, 0.0722));
    flat_ = max(vec3(0.0), mix(vec3(luma), flat_, uTone.x));
    flat_ = max(vec3(0.0), (flat_ - 0.18) * uTone.y + 0.18);
    // (a white wall of them would be lost on a white page)
    vColor = flat_ * mix(1.0, uTone.z, smoothstep(0.3, 1.0, luma));

    gl_Position = vec4(page.x / uView.x * 2.0 - 1.0, 1.0 - page.y / uView.y * 2.0, 0.9995, 1.0);
  }
`

const fragmentShader = /* glsl */ `
  uniform highp sampler2DArray uPix;
  uniform sampler2D uFull;
  uniform float uFullLayer;
  uniform vec2 uFullSize;
  uniform float uFullLod;
  uniform float uSteps;
  uniform float uRound;
  uniform float uLight;
  uniform float uAlpha;
  uniform float uMotion;
  uniform vec4 uRect;
  uniform float uClip;
  uniform float uCorner;
  uniform vec4 uPage;
  uniform float uBlur;
  varying vec2 vLocal;
  varying vec2 vSize;
  varying vec2 vUv0;
  varying vec2 vUvSize;
  varying vec2 vPage;
  varying vec3 vColor;
  varying float vSharp;
  varying float vLayer;
  varying float vLift;
  varying float vFade;

  float box(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  // the picture at a point, as sharp as that point's footprint needs (the full one if it is in)
  vec3 look(vec2 uv, float lod) {
    vec3 seen = textureLod(uPix, vec3(uv, vLayer), 0.0).rgb;
    if (abs(vLayer - uFullLayer) < 0.5) seen = textureLod(uFull, uv, lod).rgb;
    return seen;
  }

  // this block's part of the picture, in n by n flat steps
  vec3 stepped(float n) {
    vec2 uv = vUv0 + (floor(clamp(vLocal, 0.0, 0.9999) * n) + 0.5) / n * vUvSize;
    float texels = max(uFullSize.x * vUvSize.x, uFullSize.y * vUvSize.y) / n;
    return look(uv, max(0.0, log2(max(texels, 1.0))));
  }

  void main() {
    float a = 1.0;
    if (vSharp < 0.995) {
      float r = uRound * min(vSize.x, vSize.y) * 0.5 * (1.0 - smoothstep(0.1, 0.5, vSharp));
      float edge = 1.0 - smoothstep(-0.55 - uBlur, 0.55 + uBlur, box((vLocal - 0.5) * vSize, vSize * 0.5, r));
      // (met by its neighbours, it has no edge of its own)
      a = mix(edge, 1.0, smoothstep(0.5, 0.65, vSharp));
    }
    // in its frame, the field has the frame's corners
    if (uClip > 0.001) {
      float m = 1.0 - smoothstep(-0.6, 0.6, box(vPage - uRect.xy - uRect.zw * 0.5, uRect.zw * 0.5, uCorner));
      a *= mix(1.0, m, uClip);
    }
    // on a project's page, under its top edge and fading out with it at its foot (uPage: the page's top, its
    // bottom, the fade, and how much of this applies)
    if (uPage.w > 0.001) {
      float inPage = step(uPage.x, vPage.y) * clamp((uPage.y - vPage.y) / max(uPage.z, 1.0), 0.0, 1.0);
      a *= mix(1.0, inPage, uPage.w);
    }
    a *= uAlpha * vFade;
    if (a < 0.004) discard;

    vec3 col = vColor;
    if (vSharp > 0.03) {
      // finer and finer, a doubling at a time, each giving way quickly to the next
      float d = smoothstep(0.03, 0.97, vSharp) * uSteps;
      float n = floor(d);
      vec3 fine = mix(n < 0.5 ? col : stepped(exp2(n)), stepped(exp2(n + 1.0)), smoothstep(0.25, 0.75, d - n));
      float all_ = smoothstep(0.82, 1.0, vSharp);
      if (all_ > 0.0) fine = mix(fine, look(vUv0 + clamp(vLocal, 0.0, 1.0) * vUvSize, uFullLod), all_);
      col = fine;
    }
    // a faint light along the top edge, like the big cube's blocks, and a little more as a beat passes
    float calm = 1.0 - smoothstep(0.0, 0.5, vSharp);
    col *= 1.0 + calm * (uLight * (0.5 - vLocal.y) * 2.0 * uMotion + vLift);
    gl_FragColor = vec4(min(col, vec3(1.0)), a);
    #include <colorspace_fragment>
  }
`

const inOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const mixRect = (a: Rect, b: Rect, t: number): Rect => ({ x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), w: mix(a.w, b.w, t), h: mix(a.h, b.h, t) })
const mod = (a: number, n: number) => ((a % n) + n) % n

const rectOf = (el: Element): Rect => {
  const r = el.getBoundingClientRect()
  return { x: r.left, y: r.top, w: r.width, h: r.height }
}

/** where a project's picture sits on its page: its frame once that has mounted, until then the frame's CSS twin */
function heroSpot(slug: string): Rect | null {
  const el = document.querySelector(`[data-hero="${slug}"]`) ?? document.querySelector('.hero-probe')
  return el ? rectOf(el) : null
}

type Beat = { t: number; amp: number; at: number }

export function PixelField() {
  const gl = useThree((s) => s.gl)
  const width = useThree((s) => s.size.width)
  const height = useThree((s) => s.size.height)
  const reduced = useMemo(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, [])
  const cfg = config.pixels

  // (usually in already, so the field is there from the scene's first frame)
  const [pix, setPix] = useState<THREE.DataArrayTexture | null>(smallPicturesNow)
  useEffect(() => {
    if (pix) return
    let on = true
    smallPictures().then((t) => on && setPix(t), () => {})
    return () => {
      on = false
    }
  }, [pix])

  // the grid: as many blocks as fit the field at their size, square (the field's place is CSS's: .field-probe)
  const [frame, setFrame] = useState<Rect | null>(() => {
    const el = document.querySelector('.field-probe')
    return el ? rectOf(el) : null
  })
  useEffect(() => {
    const measure = () => {
      const el = document.querySelector('.field-probe')
      if (!el) return
      const r = rectOf(el)
      bus.field = r
      setFrame((was) => (was && Math.abs(was.w - r.w) < 1 && Math.abs(was.h - r.h) < 1 ? was : r))
    }
    measure()
    const el = document.querySelector('.field-probe')
    const ro = new ResizeObserver(measure)
    if (el) ro.observe(el)
    return () => ro.disconnect()
  }, [width, height])
  const { cols, rows } = frame ? fieldGrid(frame, width) : { cols: 8, rows: 6 }

  const geometry = useMemo(() => {
    const base = new THREE.PlaneGeometry(1, 1)
    const g = new THREE.InstancedBufferGeometry()
    g.index = base.index
    g.setAttribute('position', base.getAttribute('position'))
    const tall = rows + 2
    const n = cols * tall
    const cell = new Float32Array(n * 2)
    const rand = new Float32Array(n * 4)
    const own = new Float32Array(n)
    let i = 0
    for (let c = 0; c < cols; c++)
      for (let r = 0; r < tall; r++, i++) {
        cell[i * 2] = c
        cell[i * 2 + 1] = r
        for (let k = 0; k < 4; k++) rand[i * 4 + k] = hash(c, r, k + 1)
        own[i] = hash(c, r, 5)
      }
    g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cell, 2))
    g.setAttribute('aRand', new THREE.InstancedBufferAttribute(rand, 4))
    g.setAttribute('aOwn', new THREE.InstancedBufferAttribute(own, 1))
    g.instanceCount = n
    base.dispose()
    return g
  }, [cols, rows])
  useEffect(() => () => geometry.dispose(), [geometry])

  // what each column is doing (its height, roll, ride and beat), read by the vertex shader
  const columns = useMemo(() => {
    const tex = new THREE.DataTexture(new Float32Array(cols * 4), cols, 1, THREE.RGBAFormat, THREE.FloatType)
    tex.magFilter = THREE.NearestFilter
    tex.minFilter = THREE.NearestFilter
    tex.needsUpdate = true
    return tex
  }, [cols])
  useEffect(() => () => columns.dispose(), [columns])

  // (stands in until a full picture is in)
  const blank = useMemo(() => {
    const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1)
    t.needsUpdate = true
    return t
  }, [])
  useEffect(() => () => blank.dispose(), [blank])

  // we own the material (R3F would copy a uniforms prop, and later values would never reach the GPU)
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        uniforms: {
          uView: { value: new THREE.Vector2(1, 1) },
          uRect: { value: new THREE.Vector4(0, 0, 1, 1) },
          uGrid: { value: new THREE.Vector2(1, 1) },
          uCover: { value: new THREE.Vector2(1, 1) },
          uColumns: { value: null as THREE.Texture | null },
          uPix: { value: null as THREE.Texture | null },
          uPixLod: { value: 0 },
          uBase: { value: 0 },
          uPeriod: { value: 1 },
          uTime: { value: 0 },
          uMotion: { value: 1 },
          uLens: { value: new THREE.Vector3(-9999, -9999, 0) },
          uLensSoft: { value: 0.8 },
          uPush: { value: 0 },
          uCube: { value: new THREE.Vector3() },
          uClear: { value: new THREE.Vector3(0.4, 0.5, 0.1) },
          uGap: { value: 0.1 },
          uEnds: { value: 6 },
          uEndSize: { value: 0.2 },
          uRagged: { value: 0.5 },
          uBreathe: { value: 0.3 },
          uDrift: { value: 0.2 },
          uDisc: { value: 0 },
          uTone: { value: new THREE.Vector3(1, 1, 1) },
          uFocus: { value: PROJECTS.map((p) => p.picture.focus ?? 0.5) },
          uFull: { value: null as THREE.Texture | null },
          uFullLayer: { value: -1 },
          uFullSize: { value: new THREE.Vector2(THUMB.w, THUMB.h) },
          uFullLod: { value: 0 },
          uSteps: { value: 4 },
          uRound: { value: 0.3 },
          uLight: { value: 0.1 },
          uAlpha: { value: 1 },
          uClip: { value: 0 },
          uCorner: { value: 0 },
          uFlow: { value: new THREE.Vector4() },
          uFlowHalo: { value: 6 },
          uSpread: { value: new THREE.Vector4(0, 0, 1, 1) },
          uThin: { value: new THREE.Vector4(0, 1, 1, 0) },
          uShed: { value: new THREE.Vector3() },
          uShedBand: { value: new THREE.Vector2(0, 1) },
          uPage: { value: new THREE.Vector4() },
          uBlur: { value: 0 },
          uGone: { value: new THREE.Vector3() },
        },
      }),
    [],
  )
  useEffect(() => () => material.dispose(), [material])
  const mesh = useRef<THREE.Mesh>(null)

  const sim = useRef({
    level: new Float32Array(0),
    delay: new Float32Array(0),
    time: FIELD_START,
    /** how far it has grown in (0: not there), and drawn in round the cube (1) */
    vis: 0,
    disc: 0,
    /** the gallery's position, as the field shows it */
    v: Number.NaN,
    /** the round under the pointer */
    lens: { x: 0, y: 0, r: 0 },
    beats: [] as Beat[],
    nextBeat: FIELD_START + 0.4,
    /** the flight under way, and how many frames longer a landed one is drawn (until its page's own picture
     *  is over it) */
    flight: null as Morph | null,
    hold: 0,
    /** where it is: the home page's field (and the panels'), or a next-project card */
    mode: 'field' as 'field' | 'card',
    /** the page the card was last on (a flight off it starts out keeping to it) */
    page: { top: 0, bottom: 0, fade: 64 },
    /** what it is laid out as (the home page's field, or a panel's round), the cube's spot it is laid round, and
     *  how far it has broken up moving on from one to the other (`going` while it breaks up: see config.pixels) */
    layout: 'home' as 'home' | 'disc',
    spot: { x: 0, y: 0, base: 0 },
    away: 0,
    going: false,
    /** the chat's particles: how much, which way, how fast, and their clock */
    flow: 0,
    flowDir: 0,
    flowRate: 0,
    flowT: 0,
  })
  if (sim.current.level.length !== cols) {
    const s = sim.current
    s.level = new Float32Array(cols)
    // when each column sets off, rolling: from the middle out, and by chance (neighbours not too far apart)
    s.delay = new Float32Array(cols)
    const rough = Array.from({ length: cols + 4 }, (_, i) => hash(i, 7, 3))
    for (let c = 0; c < cols; c++) {
      const u = Math.abs((2 * (c + 0.5)) / cols - 1)
      const r = rough[c] * 0.5 + rough[c + 1] * 0.2 + rough[c + 2] * 0.2 + rough[c + 3] * 0.1
      s.delay[c] = mix(u, clamp01((r - 0.18) / 0.64), config.pixels.chance)
    }
  }

  // a new project in focus sends a beat out from the middle, a little stronger than the field's own
  useEffect(
    () =>
      useUI.subscribe((s, prev) => {
        if (s.active === prev.active || reduced) return
        const sm = sim.current
        sm.beats.push({ t: sm.time, amp: Math.min(0.5, config.pixels.beatStrength * 1.2), at: 0 })
      }),
    [reduced],
  )

  useFrame((state, delta) => {
    const m = mesh.current
    if (!m) return
    const s = sim.current
    const ui = useUI.getState()
    const flight = ui.morph
    const onProject = ui.view === 'project'
    const dt = Math.min(delta, 1 / 30)
    const { width: W, height: H } = state.size
    const dpr = state.viewport.dpr

    // ---- where it is: the home page's field (drawn in round the cube on About, Contact and the chat); on a
    // project's page, the next project's card at its foot while that is on screen; or on its way to a
    // project's picture and back. A flight off a card starts out on the card's own grid, as the card was drawn
    const slot = onProject && !flight && ui.ready ? cardSlot(PROJECTS[(ui.active + 1) % COUNT].slug, H) : null
    const fromCard = !!flight && flight.dir === 'open' && !!flight.from
    const mode = slot ? 'card' : 'field'
    if (flight !== s.flight) {
      if (flight) s.hold = 8
      s.flight = flight
    }
    if (!flight && mode !== s.mode) {
      // (from the field to a card, or back: it grows in afresh where it goes)
      s.mode = mode
      s.vis = 0
      s.lens.r = 0
      s.level.fill(0)
    }
    if (slot) s.page = slot.page
    // (it comes in after the cube, as the intro has it: see Loader)
    const begun = ui.intro === 'field' || ui.intro === 'done'
    const wanted = begun && (flight ? true : !onProject || !!slot) && (cfg.show === 'always' || !ui.panel || !!flight)
    if (flight) s.vis = 1
    else if (onProject && s.hold > 0) {
      // landed: drawn a few frames longer, until its page's own picture is surely over it
      s.hold--
      return
    } else if (onProject && !slot) s.vis = 0
    else s.vis = THREE.MathUtils.damp(s.vis, wanted ? 1 : 0, wanted ? 2.6 / Math.max(0.2, config.motion.rise) : 5, dt)
    m.visible = !!pix && !!frame && bus.cube.ready && s.vis > 0.004
    if (!pix || !frame) return

    if (!onProject && !flight) s.hold = 0

    // which picture: a flight's or a card's, still; the gallery's, rolling between them; or, with no gallery, on
    // to the project in focus. And that one at full size, for the pixels to resolve into (fetched a moment after
    // the first screen is in, and as each comes into focus)
    const pinned = flight ? PROJECTS.findIndex((p) => p.slug === flight.slug) : slot ? PROJECTS.findIndex((p) => p.slug === slot.slug) : -1
    const drum = bus.drum
    if ((fromCard || slot) && pinned >= 0) s.v = pinned
    else if (Number.isFinite(drum)) s.v = drum
    else {
      const near = Number.isFinite(s.v) ? Math.round(s.v) : ui.active
      const to = near + (mod(ui.active - near + COUNT / 2, COUNT) - COUNT / 2)
      s.v = Number.isFinite(s.v) ? THREE.MathUtils.damp(s.v, Math.round(to), 7, dt) : Math.round(to)
      if (Math.abs(s.v - to) < 0.0015) s.v = Math.round(to)
    }
    const shown = pinned >= 0 ? pinned : ui.active
    const big = ui.ready && shown >= 0 ? fullPicture(PROJECTS[shown], gl) : null
    if (!m.visible) return

    if (!reduced) s.time += dt * cfg.speed
    const T = s.time

    // ---- the grid it is laid on: the field's, or a card's own, its blocks as big as the field's
    const card = slot?.rect ?? (fromCard ? flight.from : null)
    const block = blockSize(W)
    const gc = card ? Math.max(4, Math.min(cols, Math.round(card.w / block))) : cols
    const gr = card ? Math.max(3, Math.min(rows, Math.round(card.h / block))) : rows

    // ---- how far a project has opened, and where the field is
    const k = flight ? clamp01(bus.flight) : 0
    const open = flight ? (flight.dir === 'open' ? k : 1 - k) : 0
    // ---- moving on: it doesn't follow the cube, it breaks up where it is and gathers again round the cube where
    // that has gone, once it is there (out of sight, flying or on a card, it is simply laid out as it is wanted;
    // out of sight with the page in, it gathers as it comes back)
    const want = ui.panel && !onProject ? 'disc' : 'home'
    const moving = bus.pixelate.phase === 'out'
    if (flight || slot || s.vis < 0.01) {
      if (!flight && want !== s.layout) {
        s.layout = want
        s.away = ui.ready && !slot ? 1 : 0
      }
      if (flight || slot) s.away = 0
      s.going = false
    } else if (!s.going && (want !== s.layout || moving)) s.going = true
    if (s.going) {
      s.away = Math.min(1, s.away + dt / Math.max(0.05, reduced ? 0.2 : cfg.leave))
      if (s.away >= 1 && !moving) {
        s.layout = want
        s.going = false
      }
    } else if (!moving) s.away = Math.max(0, s.away - dt / Math.max(0.05, reduced ? 0.25 : cfg.gather))
    // (round the cube's spot as it was, while it breaks up and until the cube is where it goes)
    if (!s.going && !(moving && s.away > 0)) {
      s.spot.x = bus.view.x
      s.spot.y = bus.view.y
      s.spot.base = bus.view.base
    }
    s.disc = s.layout === 'disc' ? 1 : 0
    const disc = s.disc
    const cube = s.spot
    let rect = slot ? slot.rect : bus.field
    if (disc > 0.001 && !slot) {
      // (the same grid, so its blocks stay square: the round is cut out of the middle of it)
      const d = cube.base * (W < BREAKPOINT ? 2.1 : 2.7)
      const w = cols >= rows ? (d * cols) / rows : d
      const h = cols >= rows ? d : (d * rows) / cols
      rect = mixRect(rect, { x: cube.x - w / 2, y: cube.y - h / 2, w, h }, disc)
    }
    const settle = inOut(clamp01((open - 0.06) / 0.94))
    if (flight) {
      const gallery = rect
      const hero = heroSpot(flight.slug)
      if (flight.dir === 'open') rect = mixRect(flight.from ?? gallery, hero ?? gallery, settle)
      else rect = mixRect(gallery, flight.from ?? hero ?? gallery, settle)
    }

    // ---- what is sharp: a round under the pointer (over the field, or a card), growing from there to
    // everything as a project opens
    const peek = !flight && bus.peek && !bus.onCube && bus.pointer.active && !ui.panel && !reduced && (!onProject || !!slot)
    if (peek) {
      const snap = s.lens.r < 4
      const ease = snap ? 1 : 1 - Math.exp(-dt * 12)
      s.lens.x += (bus.pointer.x - s.lens.x) * ease
      s.lens.y += (bus.pointer.y - s.lens.y) * ease
    }
    if (!flight) s.lens.r = THREE.MathUtils.damp(s.lens.r, peek ? Math.max(1, cfg.lens) : 0, peek ? 7 : 5, dt)
    let lens = s.lens.r
    let soft = cfg.lensSoft
    if (flight) {
      const { x, y } = flight.at
      const far = Math.max(Math.hypot(x, y), Math.hypot(W - x, y), Math.hypot(x, H - y), Math.hypot(W - x, H - y))
      // (out from the click at once; and back, from the far corners in, as soon as it sets off. Turned round on
      // the way, it goes back the way it came)
      const t = clamp01(open / 0.88)
      const back = flight.dir === 'close' && !flight.start
      const reach = back ? Math.pow(t, 1.7) : t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t)
      soft = mix(cfg.lensSoft, Math.min(0.9, Math.max(0.05, cfg.openSoft)), smooth(0, 0.2, open))
      // (far enough past the furthest corner that all of it is wholly sharp)
      lens = mix(s.lens.r, (far / (1 - soft)) * (back ? 1 : 1.02), reach)
      if (flight.dir === 'open' && s.lens.r < 1) {
        s.lens.x = x
        s.lens.y = y
      } else {
        s.lens.x += (x - s.lens.x) * (1 - Math.exp(-dt * 10))
        s.lens.y += (y - s.lens.y) * (1 - Math.exp(-dt * 10))
      }
      if (flight.dir === 'close') {
        s.lens.x = x
        s.lens.y = y
        s.lens.r = 0
      }
    }

    // ---- the columns (a card's stand taller, and shorter towards its sides)
    const data = columns.image.data as Float32Array
    const base = Math.floor(s.v + 1e-6)
    const frac = Math.max(0, s.v - base)
    const period = gr + Math.max(0, Math.round(cfg.rollGap))
    const stagger = reduced ? 0 : Math.min(0.92, Math.max(0, cfg.stagger))
    if (!reduced && cfg.beats > 0 && T >= s.nextBeat) {
      s.beats.push({ t: T, amp: (0.2 + Math.random() * 0.35) * cfg.beatStrength, at: Math.random() * 1.6 - 0.8 })
      s.nextBeat = T + (0.5 + Math.random() * 0.9) / cfg.beats
    }
    for (let i = s.beats.length - 1; i >= 0; i--) if (T - s.beats[i].t > 2) s.beats.splice(i, 1)
    const grown = s.vis * s.vis * (3 - 2 * s.vis)
    const full = smooth(0, 0.42, open)
    // (resolving, the pixels settle)
    const loose = 1 - smooth(0, 0.35, open)

    // ---- round the cube: on the home page the field gathers round it, thinning out further away, never past
    // the field's edges, and further across where the field is wide. It grows out from the cube as it comes
    // in. (Not on a card; giving way as a project opens, and once the field has mostly drawn in to a panel's
    // round, which has an edge of its own)
    const { across, upDown } = fieldSpread(cube.base, bus.field, grown)
    const gather = card ? 0 : (1 - full) * (1 - smooth(0.5, 1, disc))

    const reach = card ? CARD.reach : cfg.reach
    const taper = card ? CARD.taper : cfg.taper
    for (let c = 0; c < gc; c++) {
      const u = (2 * (c + 0.5)) / gc - 1
      let e = reach * (1 - taper * u * u)
      let beat = 0
      if (!reduced) {
        e +=
          cfg.waves *
          0.36 *
          (0.15 * Math.sin(T * 1.25 + c * 0.16) + 0.11 * Math.sin(T * 2.3 - c * 0.29 + 1.7) + 0.08 * Math.sin(T * 3.7 + c * 0.71 + 0.6))
        for (const b of s.beats) {
          const age = T - b.t
          const front = Math.abs(u - b.at) - age * 1.5
          beat += b.amp * Math.exp(-front * front * 70) * Math.exp(-age * 2.2)
        }
        e += beat * 0.55
      }
      // growing in from the middle out; and opening, every column stands to its full height
      const come = smooth(0, 1, clamp01(grown * 1.6 - Math.abs(u) * 0.6))
      const target = mix(Math.max(0, e) * come, 1.35, full)
      const lv = s.level[c]
      // a quick attack and a slow release, like a meter (a flight sets its own pace)
      const next = flight ? mix(lv, target, flight.dir === 'open' ? Math.max(full, 1 - Math.exp(-dt * 20)) : 1) : lv + (target - lv) * (1 - Math.exp(-dt * (target > lv ? cfg.attack : cfg.release)))
      s.level[c] = next
      const roll = smooth(0, 1, clamp01((frac - s.delay[c] * stagger) / (1 - stagger)))
      data[c * 4] = next
      data[c * 4 + 1] = roll * period
      data[c * 4 + 2] = reduced ? 0 : columnRide(T, u) - beat * 1.6
      data[c * 4 + 3] = Math.min(0.5, beat * 0.5)
    }
    columns.needsUpdate = true

    // ---- the chat: round the cube the blocks come and go as particles, streaming both ways at rest, in
    // towards the cube while Qb thinks, and out as it answers
    const reply = useChat.getState().reply
    const chatting = ui.panel === 'chat' && !onProject && !flight && !reduced
    s.flow = THREE.MathUtils.damp(s.flow, chatting ? 1 : 0, 2.2, dt)
    s.flowDir = THREE.MathUtils.damp(s.flowDir, reply === null ? 0 : reply === '' ? -1 : 1, 1.6, dt)
    s.flowRate = THREE.MathUtils.damp(s.flowRate, reply === null ? cfg.flow : reply === '' ? cfg.flowThinking : cfg.flowAnswering, 1.6, dt)
    s.flowT += dt * s.flowRate

    // ---- and all of it to the shader
    const uu = material.uniforms
    uu.uView.value.set(W, H)
    uu.uRect.value.set(rect.x, rect.y, rect.w, rect.h)
    uu.uGrid.value.set(gc, gr)
    const imgAspect = THUMB.w / THUMB.h
    const aspect = rect.w / Math.max(1, rect.h)
    const cx = Math.min(1, aspect / imgAspect)
    const cy = Math.min(1, imgAspect / aspect)
    uu.uCover.value.set(cx, cy)
    uu.uPix.value = pix
    uu.uPixLod.value = Math.max(0, Math.log2(Math.max((THUMB.w * cx) / gc, (THUMB.h * cy) / gr)) + 0.1)
    uu.uColumns.value = columns
    uu.uBase.value = mod(base, COUNT)
    uu.uPeriod.value = period
    uu.uTime.value = T
    uu.uMotion.value = loose
    uu.uLens.value.set(s.lens.x, s.lens.y, lens)
    uu.uLensSoft.value = Math.min(0.98, Math.max(0.02, soft))
    uu.uPush.value = cfg.push * Math.min(1, s.lens.r / Math.max(1, cfg.lens)) * (1 - smooth(0, 0.5, open))
    // (its size without the dive back into the page on a move: the field keeps its place)
    uu.uCube.value.set(cube.x, cube.y, cube.base)
    uu.uClear.value.set(cfg.clear, Math.max(0.01, cfg.clearSoft), mix(cfg.clearSize, 1, smooth(0, 0.25, open)))
    uu.uGap.value = Math.min(0.9, Math.max(0, cfg.gap))
    uu.uEnds.value = Math.max(0.5, cfg.ends)
    uu.uEndSize.value = mix(cfg.endSize, 1, full)
    uu.uRagged.value = cfg.ragged * (1 - full)
    uu.uBreathe.value = reduced ? 0 : cfg.breathe
    uu.uDrift.value = reduced ? 0 : cfg.drift
    uu.uDisc.value = disc * (1 - smooth(0, 0.3, open))
    uu.uTone.value.set(cfg.saturation, cfg.contrast, isDark() ? cfg.whitesDark : cfg.whites)
    uu.uFull.value = big ?? blank
    uu.uFullLayer.value = big ? shown : -1
    const img = big?.image as { width: number; height: number } | undefined
    uu.uFullSize.value.set(img?.width ?? THUMB.w, img?.height ?? THUMB.h)
    // (half a level finer than the texels ask for: the page's own picture, which takes over, is that crisp)
    uu.uFullLod.value = Math.max(0, Math.log2(((img?.width ?? THUMB.w) * cx) / Math.max(1, rect.w * dpr)) - 0.5)
    uu.uSteps.value = Math.max(2, Math.min(6, Math.round(Math.log2((rect.w / gc) * dpr))))
    uu.uRound.value = Math.min(1, Math.max(0, cfg.rounding))
    uu.uFlow.value.set(s.flow * disc, s.flowT, s.flowDir, Math.max(0.5, cfg.flowTravel))
    uu.uFlowHalo.value = Math.max(0.5, cfg.flowHalo)
    uu.uSpread.value.set(cube.x, cube.y, across, upDown)
    uu.uThin.value.set(Math.min(0.95, Math.max(0, cfg.thinFrom)), clamp01(cfg.thinSize), Math.max(0.1, cfg.thinFade), gather)
    // (on the field's clock, so it holds still where that does: taking over from the first pixels, and for
    // reduced motion)
    uu.uShed.value.set(clamp01(cfg.shed), shedRate(), Math.max(0, cfg.shedTravel))
    uu.uShedBand.value.set(...shedBand())
    // (a card keeps to its page; a flight off one lets go of it as it sets off)
    uu.uPage.value.set(s.page.top, s.page.bottom, s.page.fade, slot ? 1 : fromCard ? 1 - smooth(0, 0.2, open) : 0)
    uu.uLight.value = cfg.light
    uu.uGone.value.set(s.away, reduced ? 0 : cfg.leaveDrift, reduced ? 0 : 1)
    // (as it first comes in, its blocks blur in: see Loader)
    const intro = config.intro
    const since = bus.fieldAt ? clamp01((performance.now() - bus.fieldAt) / Math.max(1, intro.fieldBlurMs)) : 0
    uu.uBlur.value = reduced ? 0 : (1 - since) * (1 - since) * intro.fieldBlur
    uu.uAlpha.value = smooth(0, 0.12, s.vis) * (slot ? slot.alpha : 1)
    // in flight, it takes on the frame's corners (a card has none, and keeps to its box)
    const corner = flight ? parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--hero-round')) || 0 : 0
    uu.uClip.value = card ? 1 : flight ? smooth(0.02, 0.3, open) : 0
    uu.uCorner.value = corner * settle
  }, -1)

  return (
    <mesh ref={mesh} geometry={geometry} frustumCulled={false} renderOrder={-500} visible={false}>
      <primitive object={material} attach="material" />
    </mesh>
  )
}

import { create } from 'zustand'

export type Panel = 'about' | 'contact' | 'chat' | null
export type View = 'home' | 'project'
/** the intro: the loader's pixel cube while the page waits for its first screen; then the cube blurring in where it
 *  was, the pixel field after it, and last the page round them (see Loader) */
export type Intro = 'loading' | 'cube' | 'field' | 'done'
/** a box in viewport px */
export type Rect = { x: number; y: number; w: number; h: number }
/** an element's box, or a measured one, as a Rect */
export const rectOf = (of: Element | DOMRect): Rect => {
  const r = of instanceof Element ? of.getBoundingClientRect() : of
  return { x: r.left, y: r.top, w: r.width, h: r.height }
}
/**
 * A project's picture on its way between the pixel field and the top of its page (see Morph and PixelField):
 * 'open', its pixels resolving into the picture; 'close', the picture going back to pixels.
 */
export type Morph = {
  dir: 'open' | 'close'
  slug: string
  /** where it sets off from: a next-project card's picture, or where the picture will be (opening from the dock's
   *  link to the next project while its card is out of sight), or the picture as it is (closing). Opening without
   *  one, it is the field itself */
  from: Rect | null
  /** where it starts resolving from (the click), in viewport px */
  at: { x: number; y: number }
  /** how far along it starts (0 to 1): turned round on the way, it carries on from where it was */
  start?: number
}

type UIState = {
  /** project index in focus in the field (also the project open on a project page) */
  active: number
  setActive: (i: number) => void
  view: View
  panel: Panel
  setRoute: (view: View, panel: Panel) => void
  /** bumps whenever the cube should spin a slice on its own (cube click, project-page navigation);
   *  on the home page the gallery drives the spin directly, see bus.drum */
  twist: number
  requestTwist: () => void
  /** bumps when the cube is clicked: the chat opens (or closes, if it is open), see App */
  chatAsk: number
  askChat: () => void
  intro: Intro
  setIntro: (intro: Intro) => void
  /** the intro has finished: the page is in */
  ready: boolean
  morph: Morph | null
  setMorph: (morph: Morph | null) => void
}

export const useUI = create<UIState>((set) => ({
  active: 0,
  setActive: (active) => set((s) => (s.active === active ? s : { active })),
  view: 'home',
  panel: null,
  setRoute: (view, panel) => set({ view, panel }),
  twist: 0,
  requestTwist: () => set((s) => ({ twist: s.twist + 1 })),
  chatAsk: 0,
  askChat: () => set((s) => ({ chatAsk: s.chatAsk + 1 })),
  intro: 'loading',
  setIntro: (intro) => set({ intro, ready: intro === 'done' }),
  ready: false,
  morph: null,
  setMorph: (morph) => set({ morph }),
}))

/**
 * Per-frame data shared between the DOM and the WebGL scene.
 * Mutated in place and read inside animation loops, so it never triggers React renders.
 */
export const bus = {
  /** where the cube should sit, in CSS px (viewport space), measured from [data-cube-anchor] */
  cube: { x: 0, y: 0, size: 0, ready: false },
  /** where the cube is drawn right now, so effects are with it: it glides towards `cube` on a small move, and on a
   *  move from one spot to another it is in one until it has broken up there, then in the other (see CameraRig).
   *  `base` is its size too (for the room the field keeps round it) */
  view: { x: 0, y: 0, size: 0, base: 0, ready: false },
  /** where the field's picture sits on the home page (measured from .field-probe) */
  field: { x: 0, y: 0, w: 0, h: 0 } as Rect,
  /** the gallery's continuous position (virtual index); NaN when no gallery is driving the cube */
  drum: Number.NaN,
  /** how far a picture's flight has come, 0 to 1 (see Morph) */
  flight: 0,
  pointer: { x: -9999, y: -9999, active: false },
  /** the pointer is over the field (so it peeks), and over (or holding) the cube (so it doesn't); and the press
   *  under way, or just over, was on the cube (so the click it ends in isn't the field's) */
  peek: false,
  onCube: false,
  pressedCube: false,
  /** a drag is turning the gallery (a swipe that started on the cube lets go of it) */
  swiping: false,
  /** frames left during which anchors are re-measured every frame (to follow CSS transitions) */
  dirty: 90,
  /** when the cube began to blur in, and the field after it (on the page's clock, ms; 0 until then): see Loader */
  cubeAt: 0,
  fieldAt: 0,
  /**
   * The cube going from one spot to another: it breaks up into pixels where it is ('out'), and comes together from
   * them where it goes ('in'), `p` being how far it is broken up (0: whole, 1: gone). See CameraRig and CubePixels.
   * `reach` is how far the cube reaches from its middle on the page, px (see VoxelCube)
   */
  pixelate: { phase: 'rest' as 'rest' | 'out' | 'in', p: 0, reach: 0 },
}

export function markLayoutDirty(frames = 60) {
  bus.dirty = Math.max(bus.dirty, frames)
}

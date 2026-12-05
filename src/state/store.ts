import { create } from 'zustand'

export type Panel = 'about' | 'contact' | 'chat' | null
export type View = 'home' | 'project'
/** the intro: the page waiting for its first screen while the cube fades in, then the page appearing */
export type Intro = 'loading' | 'done'
/** a box in viewport px */
export type Rect = { x: number; y: number; w: number; h: number }
/**
 * A project's picture on its way between the pixel field and the top of its page (see Morph and PixelField):
 * 'open', its pixels resolving into the picture; 'close', the picture going back to pixels.
 */
export type Morph = {
  dir: 'open' | 'close'
  slug: string
  /** where it sets off from: a next-project card's picture (opening), or the picture as it is (closing).
   *  Opening without one, it is the field itself */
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
  /** where the cube is drawn right now: eases towards `cube`, so effects can follow it in flight. `size` is as
   *  drawn, smaller while a move takes it back into the page; `base` is without that dive (for the room the
   *  field keeps round it); `spin` is the turn its moves have given it, radians (see CameraRig) */
  view: { x: 0, y: 0, size: 0, base: 0, spin: 0, ready: false },
  /** which way the cube spins (a fling turns it round), so a move spins it the same way */
  spinDir: 1,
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
  /** the first pixels are on the page, drawn before the scene was in (see FirstPixels): the scene's field takes
   *  over from them as they are; and it has (it is drawn) */
  firstPixels: false,
  fieldIn: false,
}

export function markLayoutDirty(frames = 60) {
  bus.dirty = Math.max(bus.dirty, frames)
}

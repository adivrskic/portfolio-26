import type { NavigateFunction } from 'react-router'
import { pictureFor } from '../data/pictures'
import type { Project } from '../data/types'
import { bus, useUI, type Rect } from './store'

/** whether a project's picture can fly between the field and its page: not for anyone who asked for less
 *  motion, nor where there is no WebGL to draw it */
export const canFly = () =>
  !window.matchMedia('(prefers-reduced-motion: reduce)').matches && !document.documentElement.hasAttribute('data-no-webgl')

/**
 * Opens a project: its pixels resolve into its picture from `at` (the click) and it settles at the top of its
 * page. `from` is where the pixels are, when that isn't the field (a next-project card).
 */
export function openProject(navigate: NavigateFunction, slug: string, at: { x: number; y: number }, from: Rect | null = null) {
  if (canFly()) {
    const ui = useUI.getState()
    // (clicked while the picture was still on its way back to pixels: it turns round where it is)
    const back = ui.morph?.dir === 'close' && ui.morph.slug === slug
    const start = back ? 1 - bus.flight : 0
    bus.flight = start
    ui.setMorph({ dir: 'open', slug, from, at: back ? ui.morph!.at : at, start })
  }
  navigate(`/work/${slug}`)
}

const rectOf = (r: DOMRect): Rect => ({ x: r.left, y: r.top, w: r.width, h: r.height })

/**
 * Opens the next project from elsewhere on a project's page (the dock's link to it). If enough of its card at
 * the foot of the page is on screen, the card's pixels fly, as a click on the card has them; otherwise its
 * pixels come in where its picture will be, at the top of the page, and resolve there. `at` is the click, or
 * none from the keyboard (the middle of where the pixels are).
 */
export function openNext(navigate: NavigateFunction, slug: string, at: { x: number; y: number } | null) {
  const card = document.querySelector(`.next-pixels[data-next="${slug}"]`)
  const page = card?.closest('.detail')?.getBoundingClientRect()
  const r = card?.getBoundingClientRect()
  const seen = r && page ? Math.min(r.bottom, page.bottom) - Math.max(r.top, page.top) : 0
  const spot = r && seen > r.height * 0.3 ? r : document.querySelector('.hero-probe')?.getBoundingClientRect()
  const from = spot ? rectOf(spot) : null
  const middle = from ? { x: from.x + from.w / 2, y: from.y + from.h / 2 } : { x: innerWidth / 2, y: innerHeight / 2 }
  openProject(navigate, slug, at ?? middle, from)
}

/** fetches a project's picture ahead of its opening, so its pixels resolve into it sharp (the field and the
 *  page take it from the browser's cache) */
const warmed = new Set<string>()
export function warmPicture(p: Project) {
  const src = pictureFor(p)
  if (!src || warmed.has(src)) return
  warmed.add(src)
  const img = new Image()
  img.decoding = 'async'
  img.src = src
}

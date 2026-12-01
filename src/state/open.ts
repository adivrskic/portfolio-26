import type { NavigateFunction } from 'react-router'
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

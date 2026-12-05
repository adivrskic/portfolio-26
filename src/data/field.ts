import { config } from '../config'
import type { Rect } from '../state/store'

/**
 * The pixel field's layout, without three: the scene's field (see PixelField) lays its blocks out by these, and the
 * first pixels (see FirstPixels) draw the same blocks before the scene is in, so the one takes over from the other
 * where it stands.
 */

/** below this width the page is a phone's (as in layout.css) */
export const BREAKPOINT = 860

/** where the field's clock starts */
export const FIELD_START = 11

/** a stable random number per block (c, r) and per use (k) */
export function hash(a: number, b: number, c: number) {
  let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 1, 668265263) ^ Math.imul(c + 1, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1103515245)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a))
  return t * t * (3 - 2 * t)
}
export const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** how big a block is, px, at this width of page */
export const blockSize = (width: number) => Math.max(4, width < BREAKPOINT ? config.pixels.phoneSize : config.pixels.size)

/** the field's grid: as many square blocks as fit it at their size */
export function fieldGrid(frame: Rect, width: number) {
  const cols = Math.min(220, Math.max(8, Math.round(frame.w / blockSize(width))))
  const rows = Math.max(6, Math.round(frame.h / (frame.w / cols)))
  return { cols, rows }
}

/**
 * How far the home page's field reaches from the cube's middle, across and up and down: never past the field's
 * edges, and further across where the field is wide. `grown` is how far it has grown in (1: all the way).
 */
export function fieldSpread(base: number, field: Rect, grown: number) {
  const cfg = config.pixels
  const upDown = Math.max(1, Math.min(cfg.spread * base, field.h / 2) * mix(0.25, 1, grown))
  const across = Math.min(upDown * mix(1, Math.max(0.2, cfg.spreadWide), smooth(1, 1.6, field.w / Math.max(1, field.h))), field.w / 2)
  return { across, upDown }
}

/** how many lives a particle at the home field's edge lives per unit of the field's clock, on average (the
 *  clock runs at config.pixels.speed a second) */
export const shedRate = () => 1 / (Math.max(0.5, config.pixels.shedLife) * Math.max(0.01, config.pixels.speed))

/** where in the home field's thinning its blocks start to come loose as particles, and where all of them are */
export function shedBand(): [number, number] {
  const from = Math.min(0.95, Math.max(0, config.pixels.shedFrom))
  return [from, Math.min(1, Math.max(from + 0.05, config.pixels.shedAll))]
}

/** how far a column rides up or down at a time on the field's clock, in rows (u: where it is across, -1 to 1) */
export const columnRide = (time: number, u: number) =>
  config.pixels.sway * (0.62 * Math.sin(time * 1.15 + u * 5.2) + 0.38 * Math.sin(time * 1.9 - u * 8.3 + 1.1))

/** What the intro waits for: the 3D scene's first frames (the cube fades in then), the fonts, and the
 *  projects' pictures as the pixel field has them (see Loader). */
type Task = 'scene' | 'fonts' | 'images'

const done: Record<Task, number> = { scene: 0, fonts: 0, images: 0 }
/** when each was in, on the page's clock (ms) */
const at: Partial<Record<Task, number>> = {}
const waiting: Partial<Record<Task, (() => void)[]>> = {}

/** how long the scene takes to fade in once it is there, ms (as .scene's transition in global.css) */
export const SCENE_FADE_MS = 900

export function reportLoad(task: Task, fraction: number) {
  done[task] = Math.max(done[task], Math.min(1, fraction))
  if (done[task] >= 1 && at[task] === undefined) {
    at[task] = performance.now()
    for (const go of waiting[task]?.splice(0) ?? []) go()
  }
}

/** when it is in (at once, if it is already) */
export function whenIn(task: Task) {
  return new Promise<void>((resolve) => {
    if (at[task] !== undefined) resolve()
    else (waiting[task] ??= []).push(resolve)
  })
}

/** when the scene was in, so the cube began to fade in (ms on the page's clock), or null */
export function sceneAt() {
  return at.scene ?? null
}

/** whether everything is in */
export function allIn() {
  return done.scene >= 1 && done.fonts >= 1 && done.images >= 1
}

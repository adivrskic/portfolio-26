/** What the intro waits for: the 3D scene's first frames, the fonts, and the projects' pictures as the pixel field
 *  has them (see Loader). */
type Task = 'scene' | 'fonts' | 'images'

const done: Record<Task, number> = { scene: 0, fonts: 0, images: 0 }

export function reportLoad(task: Task, fraction: number) {
  done[task] = Math.max(done[task], Math.min(1, fraction))
}

/** whether everything is in */
export function allIn() {
  return done.scene >= 1 && done.fonts >= 1 && done.images >= 1
}

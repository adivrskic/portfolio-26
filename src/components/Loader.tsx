import { useEffect } from 'react'
import { config } from '../config'
import sprite from '../data/pixels.generated.json'
import { allIn, reportLoad, sceneAt } from '../state/loading'
import { markLayoutDirty, useUI } from '../state/store'

/* how long the cube has to fade in (see .scene) before the rest of the page follows, and the longest the
   page waits however slow the rest is (it comes in anyway): config.intro */

/**
 * Runs the intro, drawing nothing of its own: the page waits for what its first screen shows (the 3D
 * scene's first frames, the fonts, and the projects' pictures as the pixel field has them, all in one file).
 * The cube fades in where it rests as soon as the scene is there (see Scene), and a beat after, once the rest
 * is in too, the page comes in around it: the pixel field grows out from behind the cube, and the dock comes
 * in (the store's `ready`).
 */
export function Loader() {
  const setIntro = useUI((s) => s.setIntro)

  // preload what the first screen shows: fonts (including the heavy weight pressed into the cube), and the
  // pictures' strip
  useEffect(() => {
    Promise.allSettled([document.fonts?.ready, document.fonts?.load('900 64px "Geist Variable"')]).then(() =>
      reportLoad('fonts', 1),
    )
    const img = new Image()
    img.decoding = 'async'
    img.onload = img.onerror = () => reportLoad('images', 1)
    img.src = sprite.src
  }, [])

  useEffect(() => {
    const cubeMs = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 200 : config.intro.cubeMs
    const t0 = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const scene = sceneAt()
      if ((allIn() && scene !== null && now - scene >= cubeMs) || now - t0 > config.intro.maxMs) {
        markLayoutDirty(240)
        setIntro('done')
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [setIntro])

  return null
}

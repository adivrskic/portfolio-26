import { useEffect } from 'react'
import type { Boot } from '../boot/boot'
import { config } from '../config'
import { loadStrip } from '../data/strip'
import { allIn, reportLoad } from '../state/loading'
import { reducedMotion } from '../state/reducedMotion'
import { bus, markLayoutDirty, useUI } from '../state/store'

/**
 * Runs the intro, drawing nothing of its own. While the page waits for what its first screen shows (the 3D scene's
 * first frames, the fonts, and the projects' pictures as the pixel field has them, all in one file), the loader's
 * pixel cube turns where the cube will be (see src/boot/boot.ts). Once they are in, it comes to rest and breaks up
 * into its pixels as the cube blurs in under it (see Scene); a beat later the pixel field blurs in round the cube
 * (see PixelField), and last the page itself (the store's `ready`). After config.intro.maxMs the page goes ahead
 * without what is missing.
 */
export function Loader() {
  const setIntro = useUI((s) => s.setIntro)

  // preload what the first screen shows: fonts (including the heavy weight pressed into the cube), and the
  // pictures' strip
  useEffect(() => {
    Promise.allSettled([document.fonts?.ready, document.fonts?.load('900 64px "Geist Variable"')]).then(() =>
      reportLoad('fonts', 1),
    )
    const images = () => reportLoad('images', 1)
    loadStrip().then(images, images)
  }, [])

  useEffect(() => {
    const still = reducedMotion()
    const { maxMs, fieldAfter, pageAfter } = config.intro
    let on = true
    const timers: number[] = []
    const later = (ms: number, go: () => void) => timers.push(window.setTimeout(() => on && go(), ms))
    const reveal = () => {
      // (without WebGL there is no cube or field to wait for: the page comes straight in, as under reduced motion)
      const quick = still || document.documentElement.hasAttribute('data-no-webgl')
      setIntro('cube')
      later(quick ? 0 : fieldAfter, () => {
        bus.fieldAt = performance.now()
        setIntro('field')
      })
      later(quick ? 150 : fieldAfter + pageAfter, () => {
        markLayoutDirty(240)
        setIntro('done')
      })
    }
    const t0 = performance.now()
    let raf = 0
    const tick = (now: number) => {
      if (allIn() || now - t0 > maxMs) {
        const boot = (window as Window & { __boot?: Boot }).__boot
        ;(boot ? boot.finish() : Promise.resolve()).then(() => on && reveal())
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => {
      on = false
      cancelAnimationFrame(raf)
      timers.forEach((t) => window.clearTimeout(t))
    }
  }, [setIntro])

  return null
}

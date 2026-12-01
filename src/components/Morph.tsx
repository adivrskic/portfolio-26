import { useLayoutEffect, useRef } from 'react'
import { animate } from 'motion/react'
import { config } from '../config'
import type { Project } from '../data/types'
import { canFly } from '../state/open'
import { bus, useUI, type Panel, type Rect } from '../state/store'

const rectOf = (el: Element): Rect => {
  const r = el.getBoundingClientRect()
  return { x: r.left, y: r.top, w: r.width, h: r.height }
}

/** a picture's frame on its project's page */
const heroOf = (slug: string) => document.querySelector(`[data-hero="${slug}"]`)

/** longest a landed picture waits for the page's own to have loaded, ms */
const PATIENCE = 6000

/**
 * Keeps time for a picture's flight between the pixel field and the top of its project's page (PixelField
 * draws it): opening, the pixels resolve into the picture, which then hands over to the page's own; leaving a
 * project for the gallery, the picture goes back to pixels. Turned back on the way, it carries on from where
 * it was. Draws nothing itself.
 */
export function Morph({ project, panel }: { project: Project | null; panel: Panel }) {
  const morph = useUI((s) => s.morph)
  const setMorph = useUI((s) => s.setMorph)

  // leaving a project for the gallery: its picture goes back to pixels, if enough of it is on screen
  // (opening one starts its own flight, see openProject)
  const prev = useRef(project)
  useLayoutEffect(() => {
    const was = prev.current
    prev.current = project
    if (was === project) return
    const now = useUI.getState().morph
    if (!was || project || panel || !canFly()) {
      // somewhere else entirely: drop a flight that no longer has a destination
      if (now && now.slug !== project?.slug) setMorph(null)
      return
    }
    const hero = heroOf(was.slug)
    if (now?.dir === 'open' && now.slug === was.slug && !now.from) {
      // turned back on the way
      const start = 1 - bus.flight
      bus.flight = start
      setMorph({ dir: 'close', slug: was.slug, from: hero ? rectOf(hero) : null, at: now.at, start })
      return
    }
    const r = hero ? rectOf(hero) : null
    const seen = r && Math.min(r.y + r.h, window.innerHeight) - Math.max(r.y, 0) > r.h * 0.2
    // (to the pointer, if it is over the picture; otherwise to the middle of it)
    const p = bus.pointer
    const over = !!r && p.active && p.x > r.x && p.x < r.x + r.w && p.y > r.y && p.y < r.y + r.h
    bus.flight = 0
    setMorph(
      r && seen
        ? { dir: 'close', slug: was.slug, from: r, at: over ? { x: p.x, y: p.y } : { x: r.x + r.w / 2, y: r.y + r.h / 2 } }
        : null,
    )
  }, [project, panel, setMorph])

  // the flight
  useLayoutEffect(() => {
    if (!morph) return
    const start = Math.min(1, Math.max(0, morph.start ?? 0))
    bus.flight = start
    let raf = 0
    const m = config.motion
    const whole = morph.dir === 'close' ? m.close : morph.from ? m.next : m.open
    const flight = animate(start, 1, {
      duration: Math.max(0.05, whole * (1 - start)),
      ease: 'linear',
      onUpdate: (k) => {
        bus.flight = k
      },
      onComplete: () => {
        bus.flight = 1
        if (morph.dir === 'close') return setMorph(null)
        // hand over to the page's own picture as soon as that is there (it normally is by now)
        const t0 = performance.now()
        const settle = () => {
          const img = heroOf(morph.slug)?.querySelector('img')
          if ((img?.complete && img.naturalWidth > 0) || performance.now() - t0 > PATIENCE) setMorph(null)
          else raf = requestAnimationFrame(settle)
        }
        settle()
      },
    })
    return () => {
      flight.stop()
      cancelAnimationFrame(raf)
    }
  }, [morph, setMorph])

  return null
}

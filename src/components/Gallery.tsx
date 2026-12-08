import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { animate, motion, useMotionValue, useTransform, type AnimationPlaybackControls, type MotionValue } from 'motion/react'
import { useNavigate } from 'react-router'
import { config } from '../config'
import { PROJECTS } from '../data/projects'
import { openProject } from '../state/open'
import { bus, useUI } from '../state/store'
import { heart } from './ProjectPage'
import { useUpright } from './useUpright'
import './gallery.css'

const COUNT = PROJECTS.length
const mod = (i: number, m: number) => ((i % m) + m) % m
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/**
 * The home page: the pixel field is the gallery (drawn in the scene, see PixelField), and this is what turns
 * it. A wheel, a swipe or drag, or the arrow keys roll it on to the next project, and a click (or Enter on the
 * project's name in the dock) opens the one in focus.
 */
export function Gallery() {
  const navigate = useNavigate()
  const setActive = useUI((s) => s.setActive)
  const active = useUI((s) => s.active)

  const [initial] = useState(() => useUI.getState().active)
  const pos = useMotionValue(initial)
  const target = useRef(initial)
  const region = useRef<HTMLDivElement>(null)
  const anim = useRef<AnimationPlaybackControls | null>(null)
  const drag = useRef({ id: -1, x: 0, y: 0, start: 0, moved: 0, down: false, held: false, last: 0, lastT: 0, vel: 0, along: 0 as 0 | 1 | 2 })
  const suppressClick = useRef(false)

  // the gallery's position drives the field, and the cube's slices
  useEffect(() => {
    bus.drum = pos.get()
    const off = pos.on('change', (v) => {
      bus.drum = v
    })
    return () => {
      off()
      anim.current?.stop()
      bus.drum = Number.NaN
      bus.swiping = false
    }
  }, [pos])

  // heavy: a soft, slightly under-damped spring with mass, so steps glide in (~1s) and settle without a snap.
  // Without an explicit velocity, motion carries over the current one, so a new step while one is still moving
  // keeps its momentum instead of restarting from rest.
  const goTo = useCallback(
    (t: number, velocity?: number) => {
      // (a project is opening: it stays where it is)
      if (useUI.getState().view === 'project') return
      target.current = t
      anim.current?.stop()
      anim.current = animate(
        pos,
        t,
        reducedMotion()
          ? { duration: 0.01 }
          : {
              type: 'spring',
              stiffness: config.gallery.stiffness,
              damping: config.gallery.damping,
              mass: config.gallery.mass,
              restDelta: 0.0004,
              restSpeed: 0.002,
              ...(velocity !== undefined ? { velocity } : {}),
            },
      )
      setActive(mod(t, COUNT))
    },
    [pos, setActive],
  )
  const step = useCallback((dir: number) => goTo(target.current + dir), [goTo])

  // wheel / trackpad: one project per gesture, inertia tails don't skip ahead
  useEffect(() => {
    let acc = 0
    let lastEvt = 0
    let lockUntil = 0
    let lastMag = 0
    const onWheel = (e: WheelEvent) => {
      if (useUI.getState().panel) return
      if ((e.target as HTMLElement)?.closest?.('[data-scroll-own]')) return
      e.preventDefault()
      const raw = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX
      const d = raw * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? 400 : 1)
      const now = performance.now()
      const mag = Math.abs(d)
      if (now < lockUntil) {
        if (mag < lastMag * 0.98 || mag < 3) lockUntil = Math.max(lockUntil, now + 90)
        lastMag = mag
        return
      }
      lastMag = mag
      acc = now - lastEvt > 220 ? d : acc + d
      lastEvt = now
      if (Math.abs(acc) >= config.gallery.wheel) {
        step(Math.sign(acc))
        acc = 0
        // one project per gesture, and a beat before the next one so it never races
        lockUntil = now + 700
      }
    }
    window.addEventListener('wheel', onWheel, { passive: false })
    return () => window.removeEventListener('wheel', onWheel)
  }, [step])

  // keyboard (held keys step at a calm pace rather than auto-repeat speed)
  useEffect(() => {
    let last = 0
    const onKey = (e: KeyboardEvent) => {
      if (useUI.getState().panel || e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target instanceof Element ? e.target : null
      if (t?.closest('input, textarea, [contenteditable], [data-scroll-own]')) return
      const next = ['ArrowDown', 'ArrowRight', 'PageDown', 'j'].includes(e.key)
      const prev = ['ArrowUp', 'ArrowLeft', 'PageUp', 'k'].includes(e.key)
      if (!next && !prev) return
      e.preventDefault()
      const now = performance.now()
      if (e.repeat && now - last < 520) return
      last = now
      step(next ? 1 : -1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [step])

  // drag (mouse and touch), up and down or from side to side, whichever it sets off along
  const unit = () => Math.max(220, window.innerHeight * config.gallery.drag)
  const onPointerDown = (e: React.PointerEvent) => {
    // (the cube, which hears of a press after this does, says so if it was on it)
    bus.pressedCube = false
    if (e.button !== 0 || !useUI.getState().ready) return
    // (a mouse on the cube turns the cube; a finger on it may still be a swipe)
    if (e.pointerType === 'mouse' && bus.onCube) return
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, start: pos.get(), moved: 0, down: true, held: false, last: 0, lastT: performance.now(), vel: 0, along: 0 }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d.down || e.pointerId !== d.id) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    d.moved = Math.max(d.moved, Math.hypot(dx, dy))
    if (!d.along) {
      if (d.moved < 7) return
      d.along = Math.abs(dy) >= Math.abs(dx) ? 1 : 2
      // (from side to side on the cube is the cube's to turn)
      if (d.along === 2 && bus.onCube) {
        d.down = false
        return
      }
    }
    const delta = d.along === 1 ? dy : dx
    if (!d.held) {
      d.held = true
      bus.swiping = true
      region.current?.setPointerCapture(e.pointerId)
      anim.current?.stop()
      d.start = pos.get() + delta / unit()
      d.last = delta
    }
    pos.set(d.start - delta / unit())
    const now = performance.now()
    const dt = (now - d.lastT) / 1000
    if (dt > 0.001) d.vel = d.vel * 0.6 + (-(delta - d.last) / unit() / dt) * 0.4
    d.last = delta
    d.lastT = now
    const nearest = mod(Math.round(pos.get()), COUNT)
    if (nearest !== useUI.getState().active) setActive(nearest)
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d.down || e.pointerId !== d.id) return
    d.down = false
    if (!d.held) return
    suppressClick.current = true
    setTimeout(() => {
      suppressClick.current = false
      bus.swiping = false
    }, 0)
    const vel = Math.max(-12, Math.min(12, d.vel))
    const projected = pos.get() + vel * 0.22
    const from = Math.round(d.start)
    goTo(Math.max(from - 2, Math.min(from + 2, Math.round(projected))), vel)
  }

  const onClick = (e: React.MouseEvent) => {
    // (the end of a drag, or the cube's: clicking that opens its chat)
    if (suppressClick.current || bus.pressedCube || e.button !== 0) return
    const p = PROJECTS[mod(target.current, COUNT)]
    if (p) openProject(navigate, p.slug, { x: e.clientX, y: e.clientY })
  }

  const nearestVirtual = (i: number) => {
    let delta = i - mod(target.current, COUNT)
    if (delta > COUNT / 2) delta -= COUNT
    if (delta < -COUNT / 2) delta += COUNT
    return target.current + delta
  }

  return (
    <motion.section
      className="gallery"
      aria-roledescription="carousel"
      aria-label="Selected projects"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.8, delay: 0.5 } }}
      exit={{ opacity: 0, transition: { duration: 0.2 } }}
    >
      {/* where there is no WebGL to draw the field: the picture's pixels, as they are */}
      {PROJECTS[active] && (
        <img className="gallery-still" src={PROJECTS[active].picture.pixels} alt="" aria-hidden="true" style={heart(PROJECTS[active].picture)} />
      )}
      <div
        ref={region}
        className="gallery-field"
        data-field
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onClick={onClick}
      />
      <Progress active={active} pos={pos} onSeek={(i) => goTo(nearestVirtual(i))} />
      <p className="sr-only" aria-live="polite">
        Project {active + 1} of {COUNT}: {PROJECTS[active]?.title}
      </p>
    </motion.section>
  )
}

/** the projects as a row of short steps along the foot of the page (on a phone, a short row over the name), and
 *  over the one in focus a mark that glides on to the next as the gallery turns: off one end and on again at the
 *  other. Click along it to go to a project, or drag; with a mouse over a step, its project's name shows over it */
function Progress({ active, pos, onSeek }: { active: number; pos: MotionValue<number>; onSeek: (i: number) => void }) {
  const track = useRef<HTMLDivElement>(null)
  const scrubbing = useRef(false)
  const upright = useUpright()
  // the step under the mouse (-1: none), and the last one named, which stays while its name fades
  const [over, setOver] = useState(-1)
  const [named, setNamed] = useState(0)
  const gap = config.gallery.stepGap
  // (the mark is a step long and moves on a step and a gap at a time, in its own widths; a second one follows a
  // whole line behind)
  const along = (m: number) => `calc(${m * 100}% + ${m * gap}px)`
  const at = useTransform(pos, (v) => along(mod(v, COUNT)))
  const again = useTransform(pos, (v) => along(mod(v, COUNT) - COUNT))
  // the step at a point on the line (each one's share reaches to the middle of the gaps either side)
  const stepAt = (x: number) => {
    const r = track.current?.getBoundingClientRect()
    if (!r?.width) return -1
    return Math.max(0, Math.min(COUNT - 1, Math.floor(((x - r.left + gap / 2) * COUNT) / (r.width + gap))))
  }
  const seek = (x: number) => {
    const i = stepAt(x)
    if (i >= 0 && i !== useUI.getState().active) onSeek(i)
  }
  const hover = (i: number) => {
    setOver(i)
    if (i >= 0) setNamed(i)
  }
  const tip = over >= 0 && over !== active
  return (
    <div
      ref={track}
      className="progress"
      style={{ '--n': COUNT, '--gap': `${gap}px` } as CSSProperties}
      role="slider"
      tabIndex={0}
      aria-label="Projects"
      aria-orientation="horizontal"
      aria-valuemin={1}
      aria-valuemax={COUNT}
      aria-valuenow={active + 1}
      aria-valuetext={`${PROJECTS[active]?.title}, ${active + 1} of ${COUNT}`}
      onPointerDown={(e) => {
        if (e.button !== 0) return
        scrubbing.current = true
        e.currentTarget.setPointerCapture(e.pointerId)
        seek(e.clientX)
      }}
      onPointerMove={(e) => {
        if (scrubbing.current) seek(e.clientX)
        if (e.pointerType === 'mouse') hover(stepAt(e.clientX))
      }}
      onPointerLeave={() => hover(-1)}
      onPointerUp={() => (scrubbing.current = false)}
      onPointerCancel={() => (scrubbing.current = false)}
    >
      <span className="progress-line">
        {PROJECTS.map((p, k) => (
          <span key={p.slug} className="progress-step" data-over={(tip && k === over) || undefined} />
        ))}
        <motion.span className="progress-mark" style={{ x: at }} />
        <motion.span className="progress-mark" style={{ x: again }} />
      </span>
      {upright && (
        <span
          className="progress-tip"
          aria-hidden="true"
          data-show={tip || undefined}
          data-end={named >= COUNT / 2 || undefined}
          style={{ '--k': named } as CSSProperties}
        >
          {PROJECTS[named]?.title}
        </span>
      )}
    </div>
  )
}

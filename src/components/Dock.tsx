import { useEffect, useLayoutEffect, useRef, type MouseEvent } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Link, useNavigate } from 'react-router'
import { config } from '../config'
import { PROJECTS } from '../data/projects'
import { SITE } from '../data/site'
import type { Project, Social } from '../data/types'
import { canFly, openNext, openProject, warmPicture } from '../state/open'
import { markLayoutDirty, useUI } from '../state/store'
import { IconChat, IconClose, IconGitHub, IconLinkedIn, IconMail, IconUser, IconWindow, IconX } from './Icons'
import { Roll } from './Roll'
import { useUpright } from './useUpright'

const EASE_OUT = [0.16, 1, 0.3, 1] as const
const EASE_IN = [0.7, 0, 0.84, 0] as const

/**
 * A row of icons (they come in one after another, see layout.css), for the home page (and its panels) or for a
 * project's. It fades as it goes, but on a wide screen, where the icons are at the right of the home page and in
 * the middle of a project's, a row that goes as they move between the two goes at once: fading, it would be seen
 * to jump with them. It learns where the dock is going from its AnimatePresence (`custom`: the page, or null on a
 * phone).
 */
const row = (home: boolean) =>
  ({
    initial: { opacity: 0 },
    animate: { opacity: 1, transition: { duration: 0.3 } },
    exit: 'out',
    variants: {
      out: (to: string | null) =>
        to && (to === 'project') === home
          ? { opacity: 0, transition: { duration: 0 } }
          : { opacity: 0, y: 6, filter: 'blur(5px)', transition: { duration: 0.2 } },
    },
  }) as const

const SOCIAL_ICONS: Record<Social['icon'], typeof IconGitHub> = {
  github: IconGitHub,
  linkedin: IconLinkedIn,
  mail: IconMail,
  x: IconX,
}

/** the middle of the screen, for a project opened from the keyboard */
const middle = () => ({ x: window.innerWidth / 2, y: window.innerHeight / 2 })

/** how far the home page's name ends short of the first icon (the glyph), px */
const NAME_CLEAR = 40

/**
 * The bar along the bottom of every page. On a wide screen's home page (and its panels) it is the line of
 * projects along the foot of the page (see Gallery), and over it the name of the one in focus, standing on its
 * step, and the icons in a row at the right. On a project's page it is the project's name at its left, the icons
 * in its middle (either side of the cube, which comes down between them), and the next project at its right.
 */
export function Dock({ project, missing }: { project: Project | null; missing: boolean }) {
  const navigate = useNavigate()
  const panel = useUI((s) => s.panel)
  const active = useUI((s) => s.active)
  const ready = useUI((s) => s.ready)
  const upright = useUpright()
  const home = !project && !panel && !missing
  const at = project || missing ? 'project' : panel ? 'panel' : 'home'
  const named = project ?? (home ? PROJECTS[active] : null)
  const next = project ? PROJECTS[(PROJECTS.indexOf(project) + 1) % PROJECTS.length] : null

  // the cube's spot moves with the page it is on: follow it there
  useEffect(() => markLayoutDirty(120), [at, upright])

  // on a wide screen the home page's name stands on its project's step of the line, as far along as it can go and
  // still end well short of the icons (--shift, see layout.css). It glides there when the project changes, and
  // is simply put there otherwise (arriving at the page, the window's size)
  const nameBox = useRef<HTMLDivElement>(null)
  const iconsBox = useRef<HTMLElement>(null)
  const placed = useRef({ at, upright, active })
  useLayoutEffect(() => {
    const was = placed.current
    placed.current = { at, upright, active }
    const box = nameBox.current
    if (!box || at !== 'home' || !upright) return
    const place = (glide: boolean) => {
      if (!glide) box.removeAttribute('data-glide')
      const dock = box.parentElement
      const words = box.querySelector<HTMLElement>('.name .roll')
      const glyph = iconsBox.current?.querySelector('svg')
      if (!dock || !words || !glyph) return
      const pad = parseFloat(getComputedStyle(dock).paddingLeft)
      const gap = config.gallery.stepGap
      // (the line runs the dock's width less its padding, as the name's box does from the same left)
      const step = (dock.clientWidth - 2 * pad + gap) / PROJECTS.length
      const left = box.getBoundingClientRect().left
      const room = glyph.getBoundingClientRect().left - NAME_CLEAR - left
      const x = Math.max(0, Math.min(active * step, room - words.getBoundingClientRect().width))
      const shift = `${Math.round(x * 10) / 10}px`
      if (box.style.getPropertyValue('--shift') === shift) return
      if (glide) box.setAttribute('data-glide', '')
      box.style.setProperty('--shift', shift)
    }
    place(was.at === at && was.upright === upright && was.active !== active)
    // (a new size of window, or of the name as its font comes in or a new one rolls in: put again, gliding only
    // while it still is, so a window's new size doesn't leave the name trailing behind)
    const seen = new ResizeObserver(() => place(box.hasAttribute('data-glide')))
    const landed = (e: TransitionEvent) => {
      if (e.propertyName === 'translate' && e.target === box.firstElementChild) box.removeAttribute('data-glide')
    }
    seen.observe(box)
    const words = box.querySelector('.name .roll')
    if (words) seen.observe(words)
    box.addEventListener('transitionend', landed)
    return () => {
      seen.disconnect()
      box.removeEventListener('transitionend', landed)
    }
  }, [at, upright, active, ready])

  const open = (e: MouseEvent<HTMLAnchorElement>) => {
    // (a new tab, or a window: the link as it is)
    if (!named || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    openProject(navigate, named.slug, e.detail === 0 ? middle() : { x: e.clientX, y: e.clientY })
  }
  // the next project, in pixels as from its card (see openNext); its picture fetched as the pointer comes
  const openNextOne = (e: MouseEvent<HTMLAnchorElement>) => {
    if (!next || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !canFly()) return
    e.preventDefault()
    openNext(navigate, next.slug, e.detail === 0 ? null : { x: e.clientX, y: e.clientY })
  }
  const warmNext = () => {
    if (next) warmPicture(next)
  }

  return (
    <>
      {/* the cube's spot */}
      <div className="cube-anchor" data-cube-anchor data-at={at} aria-hidden="true" />
      {/* where the field's picture is on the home page, and a project's picture on its own (until that mounts):
          both measured by the scene */}
      <div className="field-probe" aria-hidden="true" />
      <div className="hero-probe" aria-hidden="true" />
      <footer className="dock" data-at={at}>
        {/* the cube opens its chat when clicked; this is the same for the keyboard (and screen readers) */}
        {ready && (
          <Link to={panel === 'chat' ? '/' : '/chat'} className="cube-chat-link" data-at={at}>
            {panel === 'chat' ? 'Close the chat' : 'Chat with Qb'}
          </Link>
        )}
        {/* the name lives on the cube; keep it for screen readers and search */}
        {!project && (
          <h1 className="sr-only">
            {SITE.name}, {SITE.title}
          </h1>
        )}
        <div className="dock-name" ref={nameBox}>
          <AnimatePresence initial={false}>
            {ready && named && (upright || home) && (
              <motion.div
                key="name"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.8, ease: EASE_OUT, delay: 0.2 } }}
                exit={{ opacity: 0, transition: { duration: 0.25 } }}
              >
                {project ? (
                  <div className="name">
                    <h1 className="name-title">
                      <Roll text={named.title} />
                    </h1>
                    <p className="name-kind">
                      <Roll text={named.kind} delay={0.06} />
                    </p>
                  </div>
                ) : (
                  <a href={`/work/${named.slug}`} className="name" aria-label={`Open ${named.title}: ${named.summary}`} onClick={open}>
                    {upright ? (
                      // (one line, rolling as one)
                      <Roll text={named.slug} className="name-line">
                        <span className="name-title">{named.title}</span>
                        <span className="name-kind">{named.kind}</span>
                      </Roll>
                    ) : (
                      <>
                        <span className="name-title">
                          <Roll text={named.title} />
                        </span>
                        <span className="name-kind">
                          <Roll text={named.kind} delay={0.06} />
                        </span>
                      </>
                    )}
                  </a>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <nav className="dock-icons" aria-label="Menu" ref={iconsBox}>
          <div className="dock-side dock-side--left">
            <AnimatePresence mode="popLayout" initial={false} custom={upright ? at : null}>
              {!ready ? null : project ? (
                <motion.div key="project" className="icons" {...row(false)}>
                  <Link to="/" className="icon-btn" aria-label="Back to the projects" data-tip="Close">
                    <IconClose />
                  </Link>
                </motion.div>
              ) : (
                <motion.div key="home" className="icons" {...row(true)}>
                  {/* while About, Contact or the chat is open, a way back to the work slides in */}
                  <AnimatePresence initial={false}>
                    {panel && (
                      <motion.span
                        key="close"
                        className="icons-slide"
                        initial={{ opacity: 0, width: 0 }}
                        animate={{ opacity: 1, width: 44, transition: { duration: 0.5, ease: EASE_OUT } }}
                        exit={{ opacity: 0, width: 0, transition: { duration: 0.3, ease: EASE_IN } }}
                      >
                        <Link to="/" className="icon-btn" aria-label="Back to the work" data-tip="Close">
                          <IconClose />
                        </Link>
                      </motion.span>
                    )}
                  </AnimatePresence>
                  <Link
                    to={panel === 'about' ? '/' : '/about'}
                    className="icon-btn"
                    data-active={panel === 'about' || undefined}
                    aria-current={panel === 'about' ? 'page' : undefined}
                    aria-label="About"
                    data-tip="About"
                  >
                    <IconUser />
                  </Link>
                  <Link
                    to={panel === 'contact' ? '/' : '/contact'}
                    className="icon-btn"
                    data-active={panel === 'contact' || undefined}
                    aria-current={panel === 'contact' ? 'page' : undefined}
                    aria-label="Contact"
                    data-tip="Contact"
                  >
                    <IconChat />
                  </Link>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          {/* (the cube comes down here on a project's page: the icons make room for it) */}
          <span className="dock-slot" aria-hidden="true" />
          <div className="dock-side dock-side--right">
            <AnimatePresence mode="popLayout" initial={false} custom={upright ? at : null}>
              {!ready ? null : project ? (
                <motion.div key={`p-${project.slug}`} className="icons" {...row(false)}>
                  {project.links.live && (
                    <a className="icon-btn" href={project.links.live} target="_blank" rel="noreferrer" aria-label={`Visit ${project.title}`} data-tip="Visit">
                      <IconWindow />
                    </a>
                  )}
                  {project.links.repo && (
                    <a
                      className="icon-btn"
                      href={project.links.repo}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`${project.title} source code`}
                      data-tip="Code"
                    >
                      <IconGitHub />
                    </a>
                  )}
                </motion.div>
              ) : (
                <motion.div key="social" className="icons" {...row(true)}>
                  {SITE.socials.map((s) => {
                    const Icon = SOCIAL_ICONS[s.icon]
                    return (
                      <a
                        key={s.label}
                        className="icon-btn"
                        href={s.href}
                        target={s.icon === 'mail' ? undefined : '_blank'}
                        rel="noreferrer"
                        aria-label={s.label}
                        data-tip={s.label}
                      >
                        <Icon />
                      </a>
                    )
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </nav>

        <div className="dock-end">
          <AnimatePresence initial={false}>
            {ready && next && upright && (
              <motion.div
                key="next"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1, transition: { duration: 0.8, ease: EASE_OUT, delay: 0.5 } }}
                exit={{ opacity: 0, transition: { duration: 0.25 } }}
              >
                <Link
                  to={`/work/${next.slug}`}
                  className="name name--end"
                  aria-label={`Next project: ${next.title}`}
                  onClick={openNextOne}
                  onPointerEnter={warmNext}
                  onFocus={warmNext}
                >
                  <span className="name-title">
                    <Roll text={next.title} />
                  </span>
                  <span className="name-kind">Next project</span>
                </Link>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </footer>
    </>
  )
}

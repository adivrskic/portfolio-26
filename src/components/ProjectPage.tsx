import { useEffect, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { motion, useIsPresent, type Variants } from 'motion/react'
import { Link, useNavigate } from 'react-router'
import { pictureFor } from '../data/pictures'
import type { Media, Project } from '../data/types'
import { canFly, openProject } from '../state/open'
import { useUI } from '../state/store'
import { SiteScroll } from './SiteScroll'
import { useUpright } from './useUpright'
import './project.css'

const EASE_OUT = [0.16, 1, 0.3, 1] as const

const rise: Variants = {
  hidden: { opacity: 0, y: 44 },
  show: (i: number = 0) => ({ opacity: 1, y: 0, transition: { duration: 1, ease: EASE_OUT, delay: Math.min(i, 3) * 0.07 } }),
}

const inView = { initial: 'hidden', whileInView: 'show', viewport: { once: true, margin: '0px 0px -6% 0px' } } as const

/**
 * A project: its picture, whole and sharp, across the top of the page (the pixels of the home page resolve
 * into it, see Morph), then what it is, how it was built and what it looks like, and the next project, as
 * pixels again. The page scrolls on its own, above the dock.
 */
export function ProjectPage({ project, next }: { project: Project; next: Project }) {
  const navigate = useNavigate()
  const upright = useUpright()
  // come by a picture's flight, the page comes in under it as it lands
  const [flown] = useState(() => useUI.getState().morph?.slug === project.slug)

  // Esc closes it
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) navigate('/')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [navigate])

  // the link that was followed has gone with the old page: the keyboard and screen readers carry on from this
  // one (and the keys scroll it)
  const ref = useRef<HTMLElement>(null)
  useEffect(() => ref.current?.focus({ preventScroll: true }), [])

  const [first, ...rest] = project.sections
  const facts: [string, string][] = [
    ['Year', project.year],
    ['Built with', project.stack.join(', ')],
  ]
  return (
    <motion.article
      ref={ref}
      className="detail"
      aria-label={project.title}
      tabIndex={-1}
      data-scroll-own
      // (the picture is drawn by the scene until it lands; everything else fades)
      exit={{ opacity: 0, transition: { duration: 0.32, ease: [0.4, 0, 0.2, 1] } }}
    >
      <Hero project={project} flown={flown} />
      <motion.div
        className="detail-body"
        initial={{ opacity: 0, y: 26 }}
        animate={{ opacity: 1, y: 0, transition: { duration: 1.1, ease: EASE_OUT, delay: flown ? 0.95 : 0.25 } }}
      >
        <header className="lead">
          {/* (on a wide screen its name is in the dock) */}
          {!upright && (
            <div className="lead-name">
              <h1 className="name-title">{project.title}</h1>
              <p className="name-kind">{project.kind}</p>
            </div>
          )}
          <p className="lead-summary">{project.summary}</p>
          <div className="lead-side">
            <dl className="facts">
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd>{v}</dd>
                </div>
              ))}
            </dl>
            {(project.links.live || project.links.repo) && (
              <p className="lead-links">
                {project.links.live && (
                  <a href={project.links.live} target="_blank" rel="noreferrer">
                    Visit {project.title}
                  </a>
                )}
                {project.links.repo && (
                  <a href={project.links.repo} target="_blank" rel="noreferrer">
                    Read the code
                  </a>
                )}
              </p>
            )}
          </div>
        </header>

        {first && <Part section={first} />}

        {project.scroll && (
          <motion.figure className="shot shot--wide" variants={rise} {...inView}>
            <SiteScroll scroll={project.scroll} />
            <figcaption className="caption">{project.title}, from top to bottom</figcaption>
          </motion.figure>
        )}

        {rest.map((s) => (
          <Part key={s.label} section={s} />
        ))}

        <div className="shots">
          {project.media.map((m, i) => (
            <Shot key={m.src} media={m} index={i} wide={i === 0 && project.media.length % 2 === 1} />
          ))}
        </div>

        <NextProject project={next} />
      </motion.div>
    </motion.article>
  )
}

/** where a picture is cropped from, as the field has it (see PixelField) */
export const heart = (p: Project['picture']) => (p.focus === undefined ? undefined : { objectPosition: `${p.focus * 100}% 50%` })

/** the picture. While the scene is drawing it (on its way here from the field, or back there) this one is
 *  out of sight, holding its place */
function Hero({ project, flown }: { project: Project; flown: boolean }) {
  const flying = useUI((s) => s.morph?.slug === project.slug)
  const present = useIsPresent()
  // gone back to pixels: it stays out of sight for the rest of the page's exit
  const left = useRef(false)
  if (!present && flying) left.current = true
  const p = project.picture
  return (
    <motion.div
      className="hero"
      data-hero={project.slug}
      style={flying || left.current ? { visibility: 'hidden' } : undefined}
      initial={flown ? false : { opacity: 0, scale: 0.985 }}
      animate={{ opacity: 1, scale: 1, transition: { duration: 1.1, ease: EASE_OUT } }}
    >
      <img
        src={pictureFor(project)}
        width={p.w}
        height={p.h}
        alt={p.alt}
        fetchPriority="high"
        decoding="async"
        draggable={false}
        style={heart(p)}
      />
    </motion.div>
  )
}

/** a part of the case study: what it covers on the left, the text on the right */
function Part({ section: s }: { section: Project['sections'][number] }) {
  return (
    <motion.section className="part" variants={rise} {...inView}>
      <h2 className="part-label">{s.label}</h2>
      <p className="part-body">{s.body}</p>
    </motion.section>
  )
}

/** a picture in its frame, its caption under it */
function Shot({ media: m, index, wide }: { media: Media; index: number; wide: boolean }) {
  const ratio = m.w && m.h ? m.w / m.h : 16 / 10
  return (
    <motion.figure className={wide ? 'shot shot--wide' : 'shot'} variants={rise} custom={index % 2} {...inView}>
      <div className={`frame frame--${m.device}`} style={{ '--ratio': ratio } as CSSProperties}>
        <img className="frame-blur" src={m.blur} alt="" aria-hidden="true" loading="lazy" />
        <div className="frame-frost" />
        <div className="frame-shot">
          <img
            src={m.src}
            alt={m.alt}
            width={m.w}
            height={m.h}
            loading="lazy"
            decoding="async"
            style={m.focus ? { objectPosition: m.focus } : undefined}
          />
        </div>
      </div>
      <figcaption className="caption">{m.alt}</figcaption>
    </motion.figure>
  )
}

/**
 * The next project, as pixels: clicked, they resolve into its picture on their way to the top of its page
 * (see Morph).
 */
function NextProject({ project }: { project: Project }) {
  const navigate = useNavigate()
  const box = useRef<HTMLDivElement>(null)
  // the pixels in flight stand in for these, which stay hidden while this page fades
  const flying = useUI((s) => !!s.morph?.from && s.morph.dir === 'open' && s.morph.slug === project.slug)
  const open = (e: MouseEvent<HTMLAnchorElement>) => {
    // (a new tab, or a window: the link as it is)
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !canFly()) return
    const r = box.current?.getBoundingClientRect()
    if (!r) return
    e.preventDefault()
    const at = e.detail === 0 ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : { x: e.clientX, y: e.clientY }
    openProject(navigate, project.slug, at, { x: r.left, y: r.top, w: r.width, h: r.height })
  }
  return (
    <motion.div className="next" variants={rise} {...inView}>
      <Link to={`/work/${project.slug}`} className="next-link" aria-label={`Next project: ${project.title}`} onClick={open}>
        <div ref={box} className="next-pixels" style={flying ? { visibility: 'hidden' } : undefined}>
          <img src={project.picture.pixels} alt="" loading="lazy" draggable={false} style={heart(project.picture)} />
        </div>
        <span className="next-name">
          <span className="name-title">{project.title}</span>
          <span className="name-kind">Next project</span>
        </span>
      </Link>
    </motion.div>
  )
}

import { useEffect, useRef, useState, type ComponentType } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Link, useLocation, useMatch, useNavigate } from 'react-router'
import { PROJECTS, projectIndex } from './data/projects'
import { SITE } from './data/site'
import { markLayoutDirty, useUI, type Panel } from './state/store'
import { Dock } from './components/Dock'
import { FirstPixels } from './components/FirstPixels'
import { Gallery } from './components/Gallery'
import { Loader } from './components/Loader'
import { InfoSection } from './components/InfoSection'
import { Morph } from './components/Morph'
import { ProjectPage } from './components/ProjectPage'
import { reportLoad } from './state/loading'
import './styles/layout.css'

/** the 3D scene, asked for as the page starts: it is most of the page's weight, and the home page shows its
 *  pixels without it (see FirstPixels) */
const sceneComing = import('./scene/Scene')
sceneComing.catch(() => {})

function SceneSlot() {
  const [Scene, setScene] = useState<ComponentType | null>(null)
  useEffect(() => {
    let on = true
    sceneComing.then(
      (m) => on && setScene(() => m.default),
      () => {
        // (it couldn't load: the page goes on without the cube, as it does without WebGL)
        if (!on) return
        document.documentElement.setAttribute('data-no-webgl', '')
        reportLoad('scene', 1)
      },
    )
    return () => {
      on = false
    }
  }, [])
  return Scene ? <Scene /> : null
}

const PANEL_TITLES = { about: 'About', contact: 'Contact', chat: 'Chat' } as const

export default function App() {
  const workMatch = useMatch('/work/:slug')
  const aboutMatch = useMatch('/about')
  const contactMatch = useMatch('/contact')
  const chatMatch = useMatch('/chat')
  const { pathname } = useLocation()
  // a path the site doesn't have is not found (rather than quietly showing the gallery)
  const known = pathname === '/' || !!(workMatch || aboutMatch || contactMatch || chatMatch)
  const slug = workMatch?.params.slug
  const index = slug ? projectIndex(slug) : -1
  const project = index >= 0 ? PROJECTS[index] : null
  const next = project ? PROJECTS[(index + 1) % PROJECTS.length] : null
  const panel: Panel = aboutMatch ? 'about' : contactMatch ? 'contact' : chatMatch ? 'chat' : null
  const missing = !!slug && !project ? true : !known
  const view = project || missing ? 'project' : 'home'
  const ready = useUI((s) => s.ready)
  const navigate = useNavigate()

  // from one panel to another the first goes before the second comes; otherwise the two pass (a project's
  // picture is already on its way while the page it leaves fades)
  const lastPanel = useRef<Panel>(null)
  const between = !!panel && !!lastPanel.current && panel !== lastPanel.current
  useEffect(() => {
    lastPanel.current = panel
  }, [panel])

  useEffect(() => {
    useUI.getState().setRoute(view, panel)
    markLayoutDirty(120)
  }, [view, panel])

  useEffect(() => {
    if (index < 0) return
    const ui = useUI.getState()
    ui.setActive(index)
    // no gallery on project pages, so the cube spins its slice on request
    ui.requestTwist()
  }, [index])

  // a click on the cube opens its chat (and closes it again, like the menu's About and Contact)
  useEffect(
    () =>
      useUI.subscribe((s, prev) => {
        if (s.chatAsk !== prev.chatAsk) navigate(s.panel === 'chat' ? '/' : '/chat')
      }),
    [navigate],
  )

  // each page's title, read out when it changes (the first is read with the page)
  const [heard, setHeard] = useState('')
  const firstTitle = useRef(true)
  useEffect(() => {
    document.title = project
      ? `${project.title} — ${SITE.name}`
      : missing
        ? `Not found — ${SITE.name}`
        : panel
          ? `${PANEL_TITLES[panel]} — ${SITE.name}`
          : `${SITE.name} — ${SITE.role}`
    if (firstTitle.current) firstTitle.current = false
    else setHeard(document.title)
  }, [project, panel, missing])

  return (
    <>
      <a className="skip" href="#content">
        Skip to content
      </a>
      <FirstPixels home={view === 'home' && !panel} />
      <SceneSlot />
      <main id="content" className="main" tabIndex={-1}>
        {/* content waits for the intro: the cube fades in on its own, then this comes in round it */}
        <AnimatePresence mode={between ? 'wait' : 'sync'}>
          {!ready ? null : project && next ? (
            <ProjectPage key={project.slug} project={project} next={next} />
          ) : missing ? (
            <NotFound key="missing" />
          ) : panel ? (
            <InfoSection key={`info-${panel}`} kind={panel} />
          ) : (
            <Gallery key="home" />
          )}
        </AnimatePresence>
      </main>
      <Dock project={project} missing={missing} />
      <Morph project={project} panel={panel} />
      <p className="sr-only" aria-live="polite">
        {heard}
      </p>
      <Loader />
    </>
  )
}

function NotFound() {
  return (
    <motion.div className="missing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <h2 className="missing-title">There is no page at this address.</h2>
      <Link to="/" className="btn btn--dark">
        <span className="btn-label">See the work</span>
      </Link>
    </motion.div>
  )
}

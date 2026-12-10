import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import type { Plugin } from 'vite'
import { TITLES } from '../src/data/pages'
import { PROJECTS } from '../src/data/projects'
import { SITE } from '../src/data/site'
import type { Project } from '../src/data/types'
import { STRIP_PRELOAD } from './boot'

/** where the site lives: Netlify sets URL for its builds (canonical links and sharing images use it) */
const SITE_URL = (process.env.URL || 'https://www.adivrskic.dev').replace(/\/+$/, '')

type Page = {
  path: string
  /** what a link to it says */
  name: string
  title: string
  description: string
  image: string
  imageAlt: string
  /** false: kept out of search results and the sitemap */
  index?: boolean
  project?: Project
}

/** text without its ink marks (see Rich), and safe in HTML */
const plain = (s: string) => s.replace(/\*\*/g, '')
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** the most a search result shows of a description */
const SHOWN = 155
/** a project's description: its summary, what it is, and as much of its stack as fits */
function describe(p: Project) {
  for (let n = 4; n > 0; n--) {
    const text = `${p.summary} ${p.kind}, ${p.year}, built with ${p.stack.slice(0, n).join(', ')}.`
    if (text.length <= SHOWN) return text
  }
  return `${p.summary} ${p.kind}, ${p.year}.`
}
const firstSentence = (text: string) => plain(text).match(/^.*?[.!?](?=\s|$)/)?.[0] ?? plain(text)

/** every page the site has, with what a search result or a shared link shows for it */
function pages(): Page[] {
  const card = { image: '/og/home.jpg', imageAlt: `${SITE.name}: a 3D cube that spells the name, in a cloud of pixels` }
  return [
    { path: '/', name: SITE.name, title: TITLES.home, description: SITE.description, ...card },
    { path: '/about', name: 'About', title: TITLES.about, description: firstSentence(SITE.about.paragraphs[0]), ...card },
    {
      path: '/contact',
      name: 'Contact',
      title: TITLES.contact,
      description: `Have a project in mind, or just want to say hi? Send ${SITE.name} a note and he'll get back to you.`,
      ...card,
    },
    {
      path: '/chat',
      name: 'Chat',
      title: TITLES.chat,
      description: `Ask Qb, ${SITE.name}'s personal assistant, about his work, his projects or how this site was built.`,
      ...card,
      index: false,
    },
    ...PROJECTS.map((p) => ({
      path: `/work/${p.slug}`,
      name: p.title,
      title: TITLES.project(p),
      description: describe(p),
      image: `/og/${p.slug}.jpg`,
      imageAlt: `${p.title}: ${p.summary}`,
      project: p,
    })),
  ]
}

const notFound: Page = {
  path: '/404',
  name: 'Not found',
  title: TITLES.missing,
  description: 'That page drifted off the grid.',
  image: '/og/home.jpg',
  imageAlt: SITE.name,
  index: false,
}

/** a page's head: title, description, canonical link, Open Graph and Twitter cards, and what it is about */
function headFor(p: Page) {
  const url = `${SITE_URL}${p.path === '/' ? '/' : p.path}`
  const person = `${SITE_URL}/#person`
  const graph: object[] = [
    {
      '@type': 'Person',
      '@id': person,
      name: SITE.name,
      url: `${SITE_URL}/`,
      jobTitle: SITE.title,
      description: SITE.description,
      sameAs: SITE.socials.filter((s) => s.icon !== 'mail').map((s) => s.href),
      knowsAbout: SITE.about.toolkit.flatMap((g) => g.items),
    },
    { '@type': 'WebSite', '@id': `${SITE_URL}/#website`, url: `${SITE_URL}/`, name: SITE.name, publisher: { '@id': person } },
  ]
  if (p.project)
    graph.push({
      '@type': 'CreativeWork',
      '@id': `${url}#work`,
      url,
      name: p.project.title,
      genre: p.project.kind,
      description: p.project.summary,
      image: `${SITE_URL}${p.image}`,
      dateCreated: p.project.year,
      keywords: p.project.stack.join(', '),
      creator: { '@id': person },
    })
  if (p.path === '/about') graph.push({ '@type': 'ProfilePage', '@id': `${url}#page`, url, name: p.title, mainEntity: { '@id': person } })
  return [
    `<title>${esc(p.title)}</title>`,
    `<meta name="description" content="${esc(p.description)}" />`,
    p.index === false ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="${p.project ? 'article' : 'website'}" />`,
    `<meta property="og:site_name" content="${esc(SITE.name)}" />`,
    '<meta property="og:locale" content="en_US" />',
    `<meta property="og:title" content="${esc(p.title)}" />`,
    `<meta property="og:description" content="${esc(p.description)}" />`,
    // (the not-found page has no address of its own)
    ...(p === notFound ? [] : [`<meta property="og:url" content="${url}" />`]),
    `<meta property="og:image" content="${SITE_URL}${p.image}" />`,
    '<meta property="og:image:width" content="1200" />',
    '<meta property="og:image:height" content="630" />',
    `<meta property="og:image:alt" content="${esc(p.imageAlt)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:image:alt" content="${esc(p.imageAlt)}" />`,
    `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`,
  ].join('\n    ')
}

/**
 * A page's own words and links, in the page as it is served: for search engines that read it before running its
 * code (or without), and for screen readers while it loads. It is visually hidden, and the page takes it out once
 * its own content is in (see App), so it never shows and is never read twice.
 */
function bodyFor(p: Page, all: Page[]) {
  const link = (q: Page) => `<a href="${q.path}">${esc(q.name)}</a>`
  const list = (items: string[]) => `<ul>${items.map((item) => `<li>${item}</li>`).join('')}</ul>`
  const works = all.filter((q) => q.project)
  const projects = `<nav aria-label="Projects">${list(works.map((q) => `${link(q)}: ${esc(`${q.project!.kind}, ${q.project!.year}. ${q.project!.summary}`)}`))}</nav>`
  const site = `<nav aria-label="Site">${list(all.filter((q) => !q.project && q.index !== false).map(link))}</nav>`
  const socials = SITE.socials.filter((s) => s.icon !== 'mail').map((s) => `<a href="${esc(s.href)}">${esc(s.label)}</a>`)
  let own = ''
  if (p.project) {
    const w = p.project
    const next = works[(works.indexOf(p) + 1) % works.length]
    const links = [
      w.links.live ? `<a href="${esc(w.links.live)}">Visit ${esc(w.title)}</a>` : '',
      w.links.repo ? `<a href="${esc(w.links.repo)}">${esc(w.title)} source code</a>` : '',
    ].filter(Boolean)
    own = [
      `<h1>${esc(w.title)}</h1>`,
      `<p>${esc(`${w.kind}, ${w.year}. ${w.summary}`)}</p>`,
      ...w.sections.map((s) => `<h2>${esc(s.label)}</h2><p>${esc(s.body)}</p>`),
      `<p>Built with ${esc(w.stack.join(', '))}.</p>`,
      links.length ? list(links) : '',
      `<p>Next project: ${link(next)}</p>`,
      projects,
    ].join('')
  } else if (p.path === '/about') {
    const a = SITE.about
    own = [
      `<h1>About ${esc(SITE.name)}</h1>`,
      ...[a.lead, ...a.paragraphs].map((t) => `<p>${esc(plain(t))}</p>`),
      '<h2>Toolkit</h2>',
      list(a.toolkit.map((g) => esc(`${g.label}: ${g.items.join(', ')}`))),
      `<p>Studied: ${esc(plain(a.education))}</p>`,
      `<p>${esc(plain(a.based))}</p>`,
    ].join('')
  } else if (p.path === '/contact') {
    own = [`<h1>Contact ${esc(SITE.name)}</h1>`, `<p>${esc(plain(SITE.contact.lead))}</p>`, list(socials), `<p>${esc(plain(SITE.about.based))}</p>`].join('')
  } else if (p === notFound) {
    own = '<h1>There is no page at this address.</h1><p><a href="/">See the work</a></p>'
  } else if (p.path === '/') {
    own = [`<h1>${esc(SITE.name)}</h1>`, `<p>${esc(SITE.description)}</p>`, '<h2>Selected projects</h2>', projects].join('')
  } else {
    own = `<h1>${esc(p.title)}</h1><p>${esc(p.description)}</p>`
  }
  return `<div id="prerender" class="sr-only">${own}${site}</div>`
}

const META = /<!-- meta -->[\s\S]*?<!-- \/meta -->/

/** without JavaScript (some crawlers): who this is, and a link to every page */
function noscript() {
  const links = pages()
    .filter((p) => p.index !== false)
    .map((p) => `<a href="${p.path}">${esc(p.name)}</a>`)
    .join(', ')
  return `<noscript><p>${esc(SITE.name)}: ${esc(SITE.description)} This site needs JavaScript for its 3D scene; its pages: ${links}.</p></noscript>`
}

/** the head (the home page's) and the no-JavaScript text, in dev and in the build */
export function seoHead(): Plugin {
  return {
    name: 'site-seo-head',
    transformIndexHtml: (html) =>
      html.replace(META, `<!-- meta -->\n    ${headFor(pages()[0])}\n    <!-- /meta -->`).replace('<!-- noscript -->', noscript()),
  }
}

/**
 * The build's own files for search engines and link previews: a page per route (the app with that page's head and
 * words, so a shared link or a crawler gets the right title, card and content before any JavaScript runs) and
 * Netlify's _redirects that serves each clean URL from its page, a 404 page for anything else, sitemap.xml and
 * robots.txt, and a sharing card per project from its picture. (The pages sit in /_pages rather than in a folder
 * per route, so no folder named like a route can make Netlify add a trailing slash.)
 */
export function seoFiles(): Plugin {
  let dist = resolve('dist')
  return {
    name: 'site-seo-files',
    apply: 'build',
    configResolved(resolved) {
      dist = resolve(resolved.root, resolved.build.outDir)
    },
    async closeBundle() {
      const template = await readFile(join(dist, 'index.html'), 'utf8')
      const all = pages()
      const write = async (file: string, text: string | Buffer) => {
        await mkdir(dirname(file), { recursive: true })
        await writeFile(file, text)
      }
      const render = (p: Page) => {
        const html = template
          .replace(META, `<!-- meta -->\n    ${headFor(p)}\n    <!-- /meta -->`)
          .replace('<div id="root"></div>', `<div id="root"></div>\n    ${bodyFor(p, all)}`)
        return p.path === '/' ? html : html.replace(STRIP_PRELOAD, '')
      }
      const file = (p: Page) => (p.path === '/' ? '/index.html' : `/_pages${p.path}.html`)
      for (const p of all) await write(join(dist, file(p)), render(p))
      await write(join(dist, '404.html'), render(notFound))
      // (the functions answer /api/* before any of these, and the site's own files are served as they are)
      const rules = all.filter((p) => p.path !== '/').map((p) => `${p.path}  ${file(p)}  200`)
      await write(join(dist, '_redirects'), [...rules, '/*  /404.html  404', ''].join('\n'))

      // (no dates: every build would date every page anew, and search engines stop trusting dates that do that)
      const urls = all.filter((p) => p.index !== false).map((p) => `  <url><loc>${SITE_URL}${p.path === '/' ? '/' : p.path}</loc></url>`)
      await write(
        join(dist, 'sitemap.xml'),
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
      )
      await write(join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE_URL}/sitemap.xml\n`)

      // a 1200×630 card per project from its picture (sharp is only needed here, at build time), cut as the
      // page cuts it: its top kept, and across, the part its focus gives
      const { default: sharp } = await import('sharp')
      await mkdir(join(dist, 'og'), { recursive: true })
      for (const p of PROJECTS) {
        if (!p.picture.src) continue
        const picture = join(dist, p.picture.src)
        const { width = 1200, height = 630 } = await sharp(picture).metadata()
        const w = Math.min(width, Math.round((height * 1200) / 630))
        const h = Math.min(height, Math.round((w * 630) / 1200))
        await sharp(picture)
          .extract({ left: Math.round((width - w) * (p.picture.focus ?? 0.5)), top: 0, width: w, height: h })
          .resize(1200, 630)
          .jpeg({ quality: 82, mozjpeg: true })
          .toFile(join(dist, 'og', `${p.slug}.jpg`))
      }
    },
  }
}

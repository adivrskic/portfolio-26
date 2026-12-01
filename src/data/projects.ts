import media from './media.generated.json'
import type { Media, Picture, Project } from './types'

type GeneratedFrame = Media & { w: number; h: number }
const generated = media as Record<
  string,
  { accent: string; picture: Picture; frames: GeneratedFrame[]; scroll?: { src: string; w: number; h: number; blur?: string } }
>

type Content = Omit<Project, 'accent' | 'picture' | 'media' | 'scroll'> & { accent?: string }

/** joins written content with the processed images (see scripts/process-images.mjs) */
function project(c: Content): Project {
  const g = generated[c.slug]
  return {
    ...c,
    accent: c.accent ?? g?.accent ?? '#ff4d23',
    picture: g?.picture ?? { src: '', small: '', pixels: '', w: 16, h: 10, alt: c.title },
    media: (g?.frames ?? []).map(({ src, blur, alt, device, focus, w, h, tone }) => ({ src, blur, alt, device, focus, w, h, tone })),
    scroll: g?.scroll,
  }
}

export const PROJECTS: Project[] = [
  project({
    slug: 'plumeform',
    accent: '#1fbf8f',
    title: 'Plumeform',
    kind: 'Survey platform',
    year: '2026',
    summary: 'Research-grade surveys: a visual builder, themeable renderer and response-quality analytics in one app.',
    stack: ['Next.js 16', 'React 19', 'Tailwind 4', 'Supabase', 'Stripe', 'Resend', 'Anthropic API', 'Vitest', 'Playwright'],
    links: { live: 'https://plumeform.com' },
    sections: [
      {
        label: 'Overview',
        body: 'Plumeform is a survey platform built for research-grade data. One Next.js app holds the visual builder, a themeable public renderer, a results dashboard with response-quality analysis, and the marketing site.',
      },
      {
        label: 'Architecture',
        body: 'Every survey is a single versioned JSON document. Published versions are immutable and each response records the version it answered. Anonymous respondents reach Postgres only through SECURITY DEFINER functions, while row-level security denies everything else.',
      },
      {
        label: 'Scope',
        body: 'Classic and conversational renderers, 20 question types, logic, quotas, A/B arms, attention checks and panel-ID dedupe. Exports to CSV, XLSX, codebook and R, imports Qualtrics .qsf, drafts surveys with AI, and exposes webhooks and a public Results API.',
      },
      {
        label: 'Research pack',
        body: 'The Pro tier adds tooling for panel studies on Prolific, CloudResearch Connect and MTurk — informed consent, debriefs and participant-ID handling built into the flow.',
      },
    ],
  }),
  project({
    slug: 'lantern',
    accent: '#ff8a3c',
    title: 'Lantern',
    kind: 'AI detection',
    year: '2026',
    summary: 'A browser extension that shows how likely the posts, images and videos you come across are to be AI-generated, right beside them.',
    stack: ['WXT', 'React 19', 'Next.js 16', 'Cloudflare Workers', 'Hono', 'FastAPI', 'PyTorch', 'Supabase', 'Stripe', 'Fly.io'],
    links: { live: 'https://lantern-ai.app' },
    sections: [
      {
        label: 'Overview',
        body: 'Lantern adds a small score beside the text, images and videos you see online: how likely each is to be AI-generated, how confident it is, and what moved the score. One codebase builds the extension for five browsers, and the same scores reach a web dashboard and a drop-in widget for other sites. A score is an estimate and not proof, so “not enough evidence” is a valid answer.',
      },
      {
        label: 'How a check works',
        body: 'The extension fingerprints what is on the page and answers from its own cache first. The rest goes in small batches through a Cloudflare Worker, which checks the sign-in and the plan and serves public results from the edge, to a FastAPI service that runs the detectors. Checks that were cached, failed or too short to judge are never billed.',
      },
      {
        label: 'Detection',
        body: 'Text runs on an open-weights classifier on Lantern’s own server. It was chosen by testing candidates on human writing from before AI was common and on writing from current models, and its scores are calibrated on both. Images, and stills from videos, go to a detection API.',
      },
      {
        label: 'Privacy',
        body: 'It installs with almost no permissions and checks a page only when asked, unless automatic scanning is turned on. Mail, messages, banking and sign-in pages are never scanned automatically, and the servers keep results rather than the text or images themselves.',
      },
    ],
  }),
  project({
    slug: 'nautilus',
    accent: '#3d7bff',
    title: 'Nautilus',
    kind: 'Inventory platform',
    year: '2026',
    summary: 'Warehouse inventory SaaS: a web dashboard, an Expo app for the floor, and an AI-assisted marketing site.',
    stack: ['Next.js 15', 'TypeScript', 'Supabase', 'React Three Fiber', 'Stripe', 'Expo 54', 'GSAP', 'Claude API'],
    links: { live: 'https://nautilusinventory.com', repo: 'https://github.com/adivrskic/ims-app' },
    sections: [
      {
        label: 'Overview',
        body: 'Nautilus is a warehouse-inventory product built as three apps: a Next.js dashboard, an Expo mobile app for the warehouse floor, and a marketing site with an AI sales assistant.',
      },
      {
        label: 'Dashboard',
        body: 'Reorder purchase orders are drafted from 60-day scan velocity — reorder point and EOQ, with a line of reasoning per item. A 2D facility builder pairs with a 3D viewer, Zebra labels print over WebUSB, and Slack, Shopify, HMAC webhooks, TOTP MFA and a kiosk mode round it out. 293 Vitest tests.',
      },
      {
        label: 'Mobile',
        body: 'Barcode scan-and-register, pick and receive runs, returns and a floor-plan map — with an offline queue that resolves conflicts, role permissions and biometric login.',
      },
      {
        label: 'Marketing site',
        body: 'The Nautilus Helper streams Claude responses through a tool loop for lead capture, email drafts and call booking, with prompt caching and four layers of rate limiting, next to an ROI calculator and industry pages.',
      },
    ],
  }),
  project({
    slug: 'nautilus-home',
    accent: '#c98a5e',
    title: 'Nautilus Home',
    kind: 'Private home AI',
    year: '2026',
    summary: 'A private AI for the whole home, with a hub that does the thinking, a panel in every room, and nothing it hears leaving the house.',
    stack: ['React 19', 'Vite', 'Capacitor 8', 'Three.js', 'Next.js', 'Python', 'Whisper', 'Kokoro', 'Blender'],
    links: { live: 'https://nautilus-home.netlify.app' },
    sections: [
      {
        label: 'Overview',
        body: 'Nautilus Home is meant to run a whole house from a hub inside it: lights, shades, climate, cameras, music and the family’s day, by voice or by touch, with your voice, your video and your routines staying in the house. It grew out of the Home Dashboard and is in development. The app and its speech run today against a stand-in hub, and the hardware is still being chosen.',
      },
      {
        label: 'The app',
        body: 'One React app draws the wall panel and the phone, in Capacitor shells for Android and iPhone. A panel runs around the clock with nobody watching it, so timers are cleaned up, caches are bounded, errors heal themselves and a dropped network never signs anyone out. Rooms opens on a 3D model of the home, and anything risky asks first.',
      },
      {
        label: 'Voice',
        body: 'Speech stays on the machine. Silero finds where someone is talking, Whisper writes it down and Kokoro speaks the reply, and the wake word is spotted on the tablet itself.',
      },
      {
        label: 'The film',
        body: 'The site walks you through the house. Its scroll-driven film is 1,580 frames path-traced in Blender, fetched and decoded in a worker just ahead of the camera, with the hardware rendered as a layer of its own so it takes on the finish of whichever theme is showing.',
      },
    ],
  }),
  project({
    slug: 'nimbus',
    accent: '#ff5a36',
    title: 'Nimbus',
    kind: 'AI website generator',
    year: '2025',
    summary: 'Describe a site in plain English, watch it stream into a live preview, refine it, export it.',
    stack: ['React 19', 'Vite 7', 'SCSS', 'Framer Motion', 'React Three Fiber', 'Supabase', 'Claude API', 'Stripe'],
    links: { live: 'https://nimbuswebsites.com', repo: 'https://github.com/adivrskic/nimbus' },
    sections: [
      {
        label: 'Overview',
        body: 'Nimbus turns a plain-English description into a website. HTML streams into a sandboxed live preview, design controls refine it, and the result exports as a real project.',
      },
      {
        label: 'How it works',
        body: 'A single Supabase Edge Function talks to Claude; the browser does the parsing and patching. Edits travel as a custom six-operation PATCH protocol, so changes land incrementally instead of regenerating the page.',
      },
      {
        label: 'Scope',
        body: '60+ design controls, multi-page generation across five templates, and export to plain HTML, Vite + React, Next.js or Astro. Saved projects keep a version history; Google and GitHub sign-in, Stripe token purchases.',
      },
    ],
  }),
  project({
    slug: 'ljiljan',
    accent: '#f2b631',
    title: 'Ljiljan',
    kind: 'Language learning',
    year: '2026',
    summary: 'Bosnian for heritage speakers — web, mobile and an AI tutor on one shared curriculum.',
    stack: ['Next.js 16', 'React 19', 'Tailwind 4', 'Expo 57', 'Supabase', 'Anthropic', 'Azure Speech', 'Stripe'],
    links: { live: 'https://ljiljan.netlify.app' },
    sections: [
      {
        label: 'Overview',
        body: 'Ljiljan teaches Bosnian to diaspora and heritage speakers. A monorepo holds the Next.js web app, a landing site, an Expo app, and a shared package for curriculum, spaced repetition and progress.',
      },
      {
        label: 'Curriculum',
        body: '20 units, 116 lessons and 26 grammar topics with exams — plus SM-2 spaced repetition, branching dialogue scenes, timed duels and illustrated stories. Every listening exercise has an option that works without audio.',
      },
      {
        label: 'Tutor',
        body: 'Ajla is a Claude-powered tutor with server-side usage limits; Azure Speech supplies the Bosnian voices. Progress is local-first and merges across web and phone.',
      },
    ],
  }),
  project({
    slug: 'xsbl',
    accent: '#7b61ff',
    title: 'XSBL',
    kind: 'Accessibility SaaS',
    year: '2026',
    summary: 'WCAG 2.2 scanning that explains every issue — and opens the pull request that fixes it.',
    stack: ['React 19', 'Vite 7', 'Next.js 15', 'Supabase', 'axe-core', 'GitHub API'],
    links: { live: 'https://xsbl.io', repo: 'https://github.com/adivrskic/xsbl' },
    sections: [
      {
        label: 'Overview',
        body: 'XSBL scans rendered pages with axe-core, explains each issue with an AI-suggested fix, and can open a GitHub pull request with the change. A GitHub Action re-scans after every deploy.',
      },
      {
        label: 'Monitoring',
        body: 'Scheduled scans, score trends, Slack and email alerts, PDF and VPAT reports, and a built-in accessibility simulator.',
      },
      {
        label: 'For teams',
        body: 'A browser extension, client dashboards, an audit log and compliance-evidence export — plus free contrast, alt-text and heading checkers.',
      },
    ],
  }),
  project({
    slug: 'dashboard',
    accent: '#d97e58',
    title: 'Home Dashboard',
    kind: 'Wall tablet app',
    year: '2026',
    summary: 'A tablet on the wall for the whole house: time, weather, calendar, smart home and music, a swipe apart.',
    stack: ['React 18', 'Vite 5', 'Capacitor', 'PWA', 'Home Assistant', 'OpenWeatherMap', 'Google Maps', 'Spotify API'],
    links: {},
    sections: [
      {
        label: 'Overview',
        body: 'A smart home dashboard for a wall-mounted Android tablet, installable as a PWA or packaged as a native app with Capacitor. Each screen is a swipe away: a clock over a photo slideshow with the day’s next events, the weather, the calendar, Home Assistant, a traffic and rain-radar map, and Spotify.',
      },
      {
        label: 'Screens',
        body: 'Weather brings government alerts and a 12-hour rain graph, falling back to the classic API when a key isn’t enrolled. Google and Outlook calendars sit beside local events and to-do and shopping lists with voice dictation; Home Assistant lights, thermostats and locks update live over its WebSocket API.',
      },
      {
        label: 'Always on',
        body: 'Built to live on a wall: the theme follows the real sunrise and sunset, a drifting screensaver prevents burn-in, kitchen timers ring over every screen, guests scan a QR code for the Wi-Fi, and a crash watchdog reloads with backoff instead of leaving a white screen.',
      },
    ],
  }),
  project({
    slug: 'earnings',
    accent: '#0c4bba',
    title: 'Earnings Tracker',
    kind: 'Chrome extension',
    year: '2026',
    summary: 'What you’ve earned on Prolific today, this week and all time — approved and pending — right inside Prolific.',
    stack: ['Manifest V3', 'JavaScript', 'Service worker', 'chrome.storage', 'Frankfurter API', 'node:test'],
    links: { live: 'https://chromewebstore.google.com/detail/earnings-tracker-for-prol/hialabmkpbjngojonnafjmfgkpplfkbp' },
    sections: [
      {
        label: 'Overview',
        body: 'Earnings Tracker for Prolific adds up what you’ve made today, this week, month, year and all time, split into approved and pending. It lives in Prolific’s own pages and look: totals and a goal ring in the header, your history with each researcher on the Studies page, and a full earnings panel one click away.',
      },
      {
        label: 'Privacy',
        body: 'It never calls Prolific’s API or touches the sign-in. A main-world script only watches the responses Prolific’s own app receives, everything stays in the browser, and a test checks that the script never makes a request.',
      },
      {
        label: 'At scale',
        body: 'Records are stored by month and a service worker keeps a small digest of totals, so a Prolific page costs the same with 100 submissions as with 20,000. Yearly reports convert each month at its average exchange rate and download for Excel through a dependency-free .xlsx writer.',
      },
    ],
  }),
  project({
    slug: 'keyfall',
    accent: '#64d2ff',
    title: 'Keyfall',
    kind: 'Piano practice',
    year: '2026',
    summary: 'YouTube links and recordings become falling notes on an 88-key keyboard, played from an iPad.',
    stack: ['React 19', 'Vite', 'TypeScript', 'Node', 'Python', 'ONNX Runtime', 'TensorFlow.js', 'OpenSheetMusicDisplay'],
    links: {},
    sections: [
      {
        label: 'Overview',
        body: 'Keyfall turns YouTube links, recordings or MIDI files into notes falling onto an 88-key keyboard. It runs on a computer and is played from an iPad over local Wi-Fi.',
      },
      {
        label: 'Transcription',
        body: 'Two engines: a GPU piano model on ONNX Runtime that captures pedal and velocity, and Spotify’s Basic Pitch running in the browser for any instrument.',
      },
      {
        label: 'Practice',
        body: '10–150% speed without pitch change, A–B loops, hand split and wait mode. Scoring from on-screen keys, a MIDI keyboard or the iPad microphone, and sheet music with fingering and chords, exportable as MusicXML or MIDI.',
      },
    ],
  }),
  project({
    slug: 'halo',
    accent: '#ffb52e',
    title: 'Halo',
    kind: 'WebGL experiment',
    year: '2025',
    summary: 'Neon 3D type orbiting a sculpted bust — tunable live and shareable by URL.',
    stack: ['React 19', 'React Three Fiber', 'drei', 'Postprocessing', 'Leva'],
    links: { live: 'https://halo-effect.netlify.app', repo: 'https://github.com/adivrskic/halo' },
    sections: [
      {
        label: 'Overview',
        body: 'Halo is a small WebGL piece: neon 3D text orbits a sculpted bust, lifted by bloom post-processing.',
      },
      {
        label: 'Controls',
        body: 'Live controls for text, font, colour, orbit, letter size and glow — and every configuration can be shared as a URL.',
      },
    ],
  }),
  project({
    slug: 'afs',
    accent: '#d12e57',
    title: 'American Flooring',
    kind: 'Client website',
    year: '2025',
    summary: 'A CMS-driven website for a commercial flooring contractor.',
    stack: ['Next.js 15', 'Sanity', 'SCSS', 'pdf-lib'],
    links: {
      live: 'https://americanflooringservices.com',
      repo: 'https://github.com/adivrskic/american-flooring-services',
    },
    sections: [
      {
        label: 'Overview',
        body: 'A website for a commercial flooring contractor, with every page built from content blocks managed in an embedded Sanity studio.',
      },
      {
        label: 'Features',
        body: 'An interactive US state map, CMS-driven page blocks, and a subcontractor application that generates a PDF with pdf-lib and emails it to the team.',
      },
    ],
  }),
  project({
    slug: 'pinnacle',
    accent: '#1a2555',
    title: 'Pinnacle Accounting',
    kind: 'Client website',
    year: '2026',
    summary: 'A website for a tax and accounting firm, built around booking a consultation.',
    stack: ['React 19', 'Vite 7', 'React Router 7', 'Sass', 'Netlify Forms'],
    links: { live: 'https://pinnacleacctga.com' },
    sections: [
      {
        label: 'Overview',
        body: 'A website for Pinnacle Tax & Accounting: bookkeeping, tax, business advisory, insurance audit support and payroll. Deep navy and a classic serif give it the calm, trustworthy feel the work calls for.',
      },
      {
        label: 'Features',
        body: 'Every service leads to a consultation request. The form takes the service of interest and supporting documents, through Netlify Forms with a honeypot against spam, and an About page adds the team and client testimonials.',
      },
    ],
  }),
]

export const projectIndex = (slug: string) => PROJECTS.findIndex((p) => p.slug === slug)

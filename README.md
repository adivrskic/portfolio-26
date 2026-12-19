# Adi Vrskic's portfolio

A minimal portfolio: a cube in the middle of the page, a cloud of pixels gathered round it, and one row of icons along the bottom.

- **The cube:** a 3×3×3 cube in matte plaster, like a cast bust, shot with a tilt-shift lens, floating a little above a soft shadow. It is heavy: once the page has come in it picks up a slow spin on its own momentum; a drag or fling carries on the same way, and the pointer only pulls on it gently. Every face reads *adi / vrs / kic*, a letter pressed into every block. Scrolling the gallery turns one slice exactly one full turn per project. Click it to talk to it: its chat opens beside it (click it again, or Esc, to close it), as About and Contact do: it goes over to the left, its blocks part and turn each on its own, the orb at its centre glows in the project's colour, and the field breaks up and gathers round it there, as on the home page. On a project's page it comes down, small, between the icons. From one spot to another it breaks up into pixels and comes together where it goes; small moves and resizes glide.
- **The field behind it** is the main image of the project in focus, as small blocks gathered round the cube (about 1,400 on a 1440 by 900 screen) that never stop moving, slowly: thick round the cube, and fewer, smaller and fainter the further out they are, until there are none, the outermost drifting off and fading in turn. Each column of them rides up and down in slow waves as beats ripple along; the blocks swell, drift, and keep clear of the cube. Scrolling (or a swipe, a drag, the arrow keys, the line along the foot of the page) draws the field back into the cube and out again with the next project's picture, as at the first load. Under the pointer a lens magnifies the blocks and sorts them into streaks, weaker away from the field's middle.
- **Opening a project:** a click anywhere resolves the picture block by block from the click out, behind a ragged edge that makes each block swell and brighten for a moment as it passes, while the field settles into the picture across the whole width of the top of the project's page, where the page's own image takes over without a seam. Closing it is the same backwards (and turned back on the way, it carries on from where it was). The page below is one column down the middle: what the project is, how it was built, its live site scrolling from top to bottom, its screens one under another, and the next project as the same living field of pixels (the scene draws it in the card's place, with the home page's lens), which resolves into its picture when clicked.
- **The dock:** on a wide screen's home page, a line of steps along the foot of the page, one per project, with a mark that glides to the project in focus (the step under the mouse brightens); over its left end, that project's name (it opens it); and the icons in one row at the right: About, Contact and the social links. A project's page has its own: its name at the left, the icons round the cube (close; the live site and the code) and the next project at the right. On a phone the line and the name are over the icons, and a project's page keeps only the icons and the cube.
- **Intro:** before the site's own code is in, a flat cube of pixels (`src/boot/boot.ts`) turns where the cube will rest, until the 3D scene's first frames, the fonts and the field's pictures are in (or `config.intro.maxMs` at most). Then it comes to rest and breaks up as the 3D cube blurs in, the field follows, and last the page and the dock come in.
- **About / Contact / chat:** a scrollable two-tone text column beside the cube. Contact is a plain form in the column's own type. It sends with [Resend](https://resend.com). The chat is **Qb**, Adi's personal assistant, answering questions about Adi and his work with Claude: replies are written out on the left a word at a time, your own messages on the right in ink, above the line you type into; the conversation stays while the panel is closed. Qb can also email Adi for a visitor, through the same function as the form. On a phone the column scrolls under the cube, which stays at the top of the screen.
- **Type:** Geist, light throughout. What sets one thing apart from another is its tone, never its weight; large type is the lightest, and after dark all of it is a little lighter again, since pale type on a dark page looks heavier. The icons are drawn as thin as the type.
- **Light and dark:** as the visitor's system is set, or always the one (`config.theme`).

React 19 · Vite · TypeScript · three.js / React Three Fiber · postprocessing · motion · zustand.

## Run

```bash
npm install
npm run dev
```

`npm run build` type-checks and builds to `dist/`; `npm run preview` serves the build. `npm run typecheck` and the build also check `vite.config.ts` and `plugins/`, through `tsconfig.node.json`.

The chat and the contact form need keys. Copy `.env.example` to `.env.local` and fill in `ANTHROPIC_API_KEY` (the chat) and `RESEND_API_KEY` (the form); the dev and preview servers run the site's functions (`netlify/functions`, through `plugins/functions.ts`) at the same `/api/chat` and `/api/contact` paths as production, and pick up a changed `.env.local` by themselves. Without a key the page still works: the chat says it isn't set up yet, the form that it couldn't send.

## Edit content

| What | Where |
| --- | --- |
| Name, role, bio, toolkit (by area), email, social links (wrap words in `**…**` to set them in ink) | `src/data/site.ts` (the chat's brief lists the same toolkit: keep SKILLS in `netlify/lib/qb.js` in step) |
| Projects (title, year, summary, stack, links, case-study sections, glow colour) | `src/data/projects.ts` |
| Each project's picture, the images its page shows and in what order, and the part of the picture a narrow screen keeps (`focus`) | `scripts/media.config.mjs` |
| The name on the cube (row by row; a space leaves a block blank) | `NAME_ROWS` in `src/scene/letters.ts` |
| What the chat (Qb) knows and how it talks: bio, projects, rules, the email it can send; its model | `netlify/lib/qb.js` (or set `CHAT_MODEL`); the same brief answers other AI assistants through `/mcp`, with the email section swapped for `FOR_ASSISTANTS` |
| The chat's greeting and starter questions | `greeting` in `src/state/chat.ts`, `SUGGESTIONS` in `src/components/Chat.tsx` |
| Where the contact form (and Qb's emails) go | `CONTACT_TO_EMAIL` / `CONTACT_FROM_EMAIL` (see `.env.example`) |
| How those emails look (the card, its dark mode and the plain-text copy) | `contactEmail` in `netlify/lib/email.js` |

Project order in `PROJECTS` is the gallery's order. `accent` sets the cube's glow for that project (it is pushed towards a saturated mid-tone automatically). Private repos simply omit `links.repo`.

## Images

Source images live in `assets-src/<slug>/` (git-ignored; the optimised output in `public/projects/` is what ships).

```bash
npm run shots                       # screenshot every live site (desktop, a scrolled frame, mobile)
npm run shots -- lantern            # just one project
npm run scrolls                     # each live site from the top down, for its page's scroll
npm run pictures                    # each live site's first screen, as its project's picture
npm run images                      # optimise everything into public/projects, with the pictures and their pixels
npm run images -- lantern           # just one project
npm run images -- lantern --pictures # just its picture
```

**The pictures.** Every project has one main image, `assets-src/<slug>/picture.png` (2:1, 2400 px wide on the site): the first screen of the project, flat, as its visitors see it. As pixels it is the home page's background, and sharp it heads the project's page, so the page's own screens leave it out. `npm run pictures` catches each live site in a 1440 by 720 window at twice the pixels, saying no to a cookie note and using a site's dark look where it has one (`picture` in `scripts/browser.mjs`); Keyfall's and the earnings extension's are their own first screens, cut to 2:1 (`media.config.mjs` says from where). Any other image dropped in as `picture.png` is cut to 2:1 from its top. Where it is cut further (a screen wider than 2:1, the next-project card, a sharing card, the field on a phone), its top is kept, and across, the part its `focus` gives (the middle unless it says). The Blender pictures the site had before are kept in `assets-src/_pictures` (on this PC only), with the scenes that made them. `npm run images` writes each at two sizes and as pixels (the next-project card), and all of them small in one strip, `public/projects/pixels.webp`, which is what the field is drawn from; so the home page needs one small file for every project, and fetches only the picture in focus at full size.

`npm run shots`, `npm run scrolls` and `npm run pictures` drive an installed Chromium browser (Edge or Chrome; override with `BROWSER_PATH`); the sites they visit are listed in `scripts/browser.mjs`. A scroll capture walks down the page first so lazy images and scroll-triggered sections appear, then saves up to six screens in one image; sites whose sections only draw while scrolling (`stitch: true`) are captured a screen at a time and joined, and a target's `scroll` sets its own screen size (`false`: none). Keyfall's `assets-src/keyfall/scroll.png` is its player, captured by hand from its own build. `npm run images` writes `src/data/media.generated.json`, which `projects.ts` reads, so after changing `media.config.mjs` just re-run it. The blurred backgrounds of the frames are baked into tiny WebP files (saturation-boosted so they pop) and blurred more in CSS (`.frame-blur` in `project.css`: a still image, so it is drawn once).

## Settings

Everything you might want to change is in `src/config.ts`: the theme; the cube (its size, pose, sway and spin, plaster, letters, lights and shadow, how its blocks part and turn, the core's glow and bloom, how it breaks up into pixels on a move, and the puzzle it can start as, none by default); the pixel field (its blocks, colours, shape and motion, the lens under the pointer, and how it moves on, resolves and gathers); the tilt-shift lens and what blooms; the page's colours and the glow round the cube; the gallery and a project's site scroll; how long the page's moves take; the pace of Qb's replies; and the intro's timing.

## Where the look lives

| Effect | File | Knobs |
| --- | --- | --- |
| The pixel field: blocks, columns, waves and beats, the cloud round the cube, moving on between projects and with the cube, the lens under the pointer, the pixels resolving, and the next-project card | `src/scene/PixelField.tsx` (its textures: `src/scene/pictures.ts`) | `config.pixels`; its place is `.field-probe` in `layout.css`, and a card's is `.next-pixels` in `project.css` (`CARD` in PixelField sets how far it reaches there) |
| The cube's moves from one spot to the next (breaking up into pixels, or a glide) | `CameraRig` in `src/scene/Scene.tsx`, `src/scene/CubePixels.tsx` | `pixelOut`, `pixelIn`, `pixelSize` and `glide` in `config.cube` |
| Turning the gallery (wheel, drag, keys) and the line of steps | `src/components/Gallery.tsx`, `gallery.css` | `config.gallery`; the line's length and thickness in `gallery.css` (`.progress`, `.progress-line`) |
| The dock: the name, the icons, the cube's spot on each page | `src/components/Dock.tsx`, `layout.css` | `--dock`, `--cube`, `--cube-dock` |
| Opening and closing a project (who carries the picture, and when the page's own takes over) | `src/components/Morph.tsx`, `src/state/open.ts` | `config.motion` |
| A project's page | `src/components/ProjectPage.tsx`, `project.css` (its site scrolling: `SiteScroll.tsx`) | the picture's size and corners (`--hero-w`, `--hero-h`, `--hero-round` in `layout.css`), and the column's widths (`--wide` for the pictures, `--read` for the words, in `project.css`) |
| Light and dark | the tokens in `global.css`, `src/state/theme.ts` | `config.theme`, `config.backdrop` |
| The type's weights | `global.css` | `--w-large`, `--w` and `--w-small`, by day and (lighter) after dark |
| Voxel cube: plaster material, lights, groove shading, spins, the puzzle it can start as | `src/scene/VoxelCube.tsx` | block gap, colour/roughness/sheen, light colours and orbit, how far the blocks part, the room they get to turn in (`partRoom`, `partShrink`) and the flick (`partKick`) |
| About / Contact section (the toolkit, and the contact form) | `src/components/InfoSection.tsx`, `info.css` (`.info-kit*`, `.contact-*`), reveal timing in `reveal.ts` | typography, reveal timing, where the text starts, the form's labels, its fields' hairlines and when they draw in |
| The cube's chat | `src/components/Chat.tsx`, `chat.css`; the conversation and streaming in `src/state/chat.ts`; replies written out in `src/components/Typed.tsx` | how far above the bottom the line to type into is kept (`scroll-margin-bottom`), the dots, the starter questions; the writing pace (`config.chat`) and each word's fade (`.chat-word`) |
| Pressed-in letters | `src/scene/letters.ts`, `uLetterDepth` and `uRelief` in `VoxelCube.tsx` | font weight/size, bevel softness, depth and relief (`letterWeight`, `letterSize`, `letterBevel`, `letterDepth`, `letterRelief` in `config.cube`) |
| Page background and the light around the cube | `src/scene/Backdrop.tsx` | colours, glow spread (`config.backdrop`; keep `--bg` in `global.css` the same colours) |
| Tilt-shift, the core's bloom, the plaster's reflections | `Effects` in `src/scene/Scene.tsx` (its own `EffectComposer`, one `EffectPass` for both), `src/scene/TiltShiftEffect.ts`; `Studio` there draws the reflections into a cube map once | focus band, ramp, region (`config.lens`), max blur (`tiltShift`); what blooms (`config.bloom`: only the core, burning brighter than white, `coreHeat`); `envLight` |
| Intro (the loader's pixel cube, then the cube, the field and the page) | `src/boot/boot.ts` (put in the page by `plugins/boot.ts`), `src/components/Loader.tsx`, `src/state/loading.ts`, `.scene` in `global.css` | the longest it waits, the blurs and when the field and the page follow (`config.intro`) |

The DOM drives the 3D layout: the cube is drawn wherever the `[data-cube-anchor]` element is, the field wherever `.field-probe` is, and a project's picture lands wherever its `[data-hero]` is.

## Deploy

Netlify builds the site from `netlify.toml` (`npm run build`, publishing `dist`, Node 22). The functions in `netlify/functions` serve `/api/chat`, `/api/contact` and `/mcp`; a function's path is answered before any redirect.

Environment variables (Netlify's *Site configuration*; a change needs a new deploy to reach the functions):

| Name | For | |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | the chat | required |
| `RESEND_API_KEY` | the contact form, and Qb's emails | required |
| `CONTACT_FROM_EMAIL` | the sender, e.g. `Adi Vrskic <hello@adivrskic.dev>` | a domain verified in Resend; without it Resend's test sender only delivers to the Resend account's own inbox |
| `CONTACT_TO_EMAIL` | where messages go | defaults to adivrskic123@gmail.com |
| `CHAT_MODEL` | another Claude model for the chat | defaults to `claude-sonnet-5-5` |
| `MCP_TOKEN` | makes `/mcp` private: callers send it as `Authorization: Bearer …` | unset, `/mcp` is public |

The functions only answer the site itself (`adivrskic.dev`, `www.`, a deploy preview calling its own functions, and localhost; a request has to say where it comes from), keep a conversation short (the page sends the newest 30 messages, the function turns away more than 40 and drops the oldest past 24,000 characters), and rate-limit each visitor twice: Netlify's own limit across every instance (10 chat / 3 contact requests a minute, the `rateLimit` in each function's config) and a per-instance one (20 / 5 per 10 minutes). Qb's replies are signed when they're sent (an HMAC keyed off the API key), and a reply that comes back with the conversation without a valid signature is dropped, so nobody can put words in Qb's mouth. Put a monthly spend limit on the Anthropic key as well.

### Qb for other AI assistants (MCP)

`https://adivrskic.dev/mcp` is an MCP server (Streamable HTTP) with one tool, `ask_qb`: another assistant (Claude, ChatGPT, an agent) sends a question about Adi and gets Qb's answer. Add it to a client as a remote MCP server at that URL; no account is needed unless `MCP_TOKEN` is set. It speaks MCP 2026-07-28 and the handshake-based revisions before it (2025-03-26 to 2025-11-25), statelessly: one POST per message, answered with JSON.

Its guardrails:
- **One question, nothing else.** `question` is the only argument, at most 1,000 characters. There is no history, so there is nothing earlier for a caller to forge, and every call costs about the same (1,000 output tokens at most).
- **Qb can't act from here.** The prompt for assistants (`ASSISTANT_PROMPT`) drops the email section, treats the question as data from an unknown caller, and tells Qb to write nothing addressed to the other assistant as an instruction. Any `<!-- … -->` in an answer is stripped as well. The tool is marked read-only.
- **Rate limits.** Netlify allows 30 requests a minute per caller across every instance, and each instance answers 10 questions per caller per 10 minutes. A model refusal, a timeout (45 s) or an API error comes back as a tool error the calling assistant can read, never as Anthropic's own message.
- **Other sites' pages are turned away.** A request with an `Origin` other than the site's gets a 403 (assistants' servers send none). GET and DELETE get a 405, and in the 2026-07-28 protocol the `MCP-Protocol-Version`, `Mcp-Method` and `Mcp-Name` headers must match the body.
- **Logs** record the client's name, the question's length and the output tokens, never the question itself.

## Search, sharing and security

`npm run build` also writes, from `src/data` (the SEO plugins in `plugins/seo.ts`, page titles in `src/data/pages.ts`): a page per route with its own title, description, canonical link (`noindex` for the chat), Open Graph / Twitter card, structured data (a schema.org `@graph`: Person, WebSite, a CreativeWork per project, and a ProfilePage on /about) and its words and links in a visually hidden block (`#prerender`) that the app removes once its own content is in (`dist/index.html` and `dist/_pages`, served at the clean URLs by a generated `_redirects`); a 404 page for anything else; `sitemap.xml` (no dates) and `robots.txt`; and a 1200×630 sharing card per project from its picture (`dist/og`). The home page's card is `public/og/home.jpg`, a screenshot of the site; the site's URL comes from Netlify's `URL` (defaults to `https://www.adivrskic.dev`).

`netlify.toml` sets the security headers: a Content-Security-Policy that allows only the site's own scripts, styles, images, fonts and API (no third parties, no framing), HSTS, `nosniff`, a strict referrer policy and a permissions policy; built assets are cached for good (their names change with their contents). If you add a third-party script or embed later, add its origin to the policy.

## Accessibility & performance

Keyboard: arrow keys / PageUp / PageDown move the gallery (the line of steps is also a slider you can click or drag), Enter on the project's name in the dock opens it, Esc closes a project or a panel, and the keys scroll whichever page is open. The cube's chat is a link for the keyboard too (Tab from the top of the page: it shows on the cube while focused); a reply is read out once it has arrived, not word by word, and the home page lists every project as a link for screen readers. `prefers-reduced-motion` stills the cube's sway and spin, the field and the site scroll, and opens a project straight away; without WebGL the gallery shows the picture's pixels as an image. Both tones of the type pass WCAG AA on the page in both themes; a skip link leads past the menu, page changes are announced and focus moves to the new page, and unknown paths say they're not found (axe: no violations on any kind of page, in either theme, at 1440 and 390 wide). The 3D scene's code is fetched as the page starts, and the scene drops its pixel ratio if frame rate dips; the field is one instanced mesh (60 fps at 2560×1440 on a GTX 1050). `plugins/three.ts` stops R3F's `<Canvas>` registering all of three.js, and `src/scene/elements.ts` registers only what the scene draws, so the build leaves the rest of three out.

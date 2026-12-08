# Adi Vrskic — portfolio

A minimal portfolio: a cube in the middle of the page, a cloud of pixels gathered round it, and one row of icons along the bottom.

- **The cube:** a 3×3×3 cube in matte plaster, like a cast bust, shot with a tilt-shift lens, floating a little above a soft shadow. It is heavy: once the page has come in it picks up a slow spin on its own momentum; a drag or fling carries on the same way, and the pointer only pulls on it gently. Every face reads *adi / vrs / kic*, a letter pressed into every block. Scrolling the gallery turns one slice exactly one full turn per project. Click it to talk to it: its chat opens beside it (click it again, or Esc, to close it), as About and Contact do: it moves over to the left, its blocks part and turn each on its own, the orb at its centre glows in the project's colour, and the field draws in round it (in the chat, its blocks come and go round the cube as particles: both ways at rest, streaming in while Qb thinks and out as it answers). On a project's page it comes down, small, between the icons. Every move it makes speeds up and slows down evenly, and on the way it goes back into the page, turning once round, and comes forward again where it lands.
- **The field behind it** is the main image of the project in focus, as small blocks gathered round the cube (about 1,400 on a 1440 by 900 screen) that never stop moving, slowly: thick round the cube, and fewer, smaller and fainter the further out they are, until there are none. Each column of them rides up and down in slow waves as beats ripple along; the blocks swell, drift, and keep clear of the cube. Scrolling (or a swipe, a drag, the arrow keys, the line at the right of the dock) rolls the columns, out of step, on to the next project's picture. Round the pointer the blocks settle into place, meet, and resolve into the picture itself.
- **Opening a project:** a click anywhere resolves all of them, in a circle from the click: each block goes to 2×2, 4×4, 8×8 and so on until the picture is whole, while the field settles into the picture across the whole width of the top of the project's page, where the page's own image takes over without a seam. Closing it is the same backwards (and turned back on the way, it carries on from where it was). The page below is one column down the middle: what the project is, how it was built, its live site scrolling from top to bottom, its screens one under another, and the next project as the same living field of pixels (the scene draws it in the card's place, with the sharp round under the pointer), which resolves into its picture when clicked.
- **The dock:** the project's name at the left (it opens it), the icons in the middle (About, Contact and the social links; on a project's page: close, the cube, the live site, the code), and at the right a hairline with a mark that glides along it to the project in focus (on a project's page, the next one). On a phone the name and the line are over the icons.
- **Intro:** nothing but the cube: it fades in where it rests, once the page has what its first screen shows (the 3D scene, the fonts, and every project's picture as the field has them, in one file); a beat later the field grows out from behind it and the dock comes in.
- **About / Contact / chat:** a scrollable two-tone text column beside the cube. Contact is a plain form in the column's own type. It sends with [Resend](https://resend.com). The chat is **Qb**, Adi's personal assistant, answering questions about Adi and his work with Claude: replies are written out on the left a word at a time, your own messages on the right in ink, above the line you type into; the conversation stays while the panel is closed. Qb can also email Adi for a visitor, through the same function as the form. On a phone the column scrolls under the cube, which stays at the top of the screen.
- **Type:** Geist, light throughout. What sets one thing apart from another is its tone, never its weight; large type is the lightest, and after dark all of it is a little lighter again, since pale type on a dark page looks heavier. The icons are drawn as thin as the type.
- **Light and dark:** as the visitor's system is set, or always the one (`config.theme`).

React 19 · Vite · TypeScript · three.js / React Three Fiber · postprocessing · motion · zustand.

## Run

```bash
npm install
npm run dev
```

`npm run build` type-checks and builds to `dist/`; `npm run preview` serves the build.

The chat and the contact form need keys. Copy `.env.example` to `.env.local` and fill in `ANTHROPIC_API_KEY` (the chat) and `RESEND_API_KEY` (the form); the dev and preview servers run the site's functions (`netlify/functions`) at the same `/api/chat` and `/api/contact` paths as production, and pick up a changed `.env.local` by themselves. Without a key the page still works: the chat says it isn't set up yet, the form that it couldn't send.

## Edit content

| What | Where |
| --- | --- |
| Name, role, bio, toolkit (by area), email, social links (wrap words in `**…**` to set them in ink) | `src/data/site.ts` (the chat's brief lists the same toolkit: keep SKILLS in `netlify/functions/chat.js` in step) |
| Projects (title, year, summary, stack, links, case-study sections, glow colour) | `src/data/projects.ts` |
| Each project's picture, the images its page shows and in what order, and the part of the picture a narrow screen keeps (`focus`) | `scripts/media.config.mjs` |
| The name on the cube (row by row; a space leaves a block blank) | `NAME_ROWS` in `src/scene/letters.ts` |
| What the chat (Qb) knows and how it talks: bio, projects, rules, the email it can send; its model | `PERSONAL_CONTEXT` and `MODEL` in `netlify/functions/chat.js` (or set `CHAT_MODEL`) |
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

**The pictures.** Every project has one main image, `assets-src/<slug>/picture.png` (2:1, 2400 px wide on the site): the first screen of the project, flat, as its visitors see it. As pixels it is the home page's background, and sharp it heads the project's page, so the page's own screens leave it out. `npm run pictures` catches each live site in a 1440 by 720 window at twice the pixels, saying no to a cookie note and using a site's dark look where it has one (`picture` in `scripts/browser.mjs`); Keyfall's, the dashboard's and the earnings extension's are their own first screens, cut to 2:1 (`media.config.mjs` says from where). Any other image dropped in as `picture.png` is cut to 2:1 from its top. Where it is cut further (a screen wider than 2:1, the next-project card, a sharing card, the field on a phone), its top is kept, and across, the part its `focus` gives (the middle unless it says). The Blender pictures the site had before are kept in `assets-src/_pictures` (on this PC only), with the scenes that made them. `npm run images` writes each at two sizes and as pixels (the next-project card), and all of them small in one strip, `public/projects/pixels.webp`, which is what the field is drawn from; so the home page needs one small file for every project, and fetches only the picture in focus at full size.

`npm run shots`, `npm run scrolls` and `npm run pictures` drive an installed Chromium browser (Edge or Chrome; override with `BROWSER_PATH`); the sites they visit are listed in `scripts/browser.mjs`. A scroll capture walks down the page first so lazy images and scroll-triggered sections appear, then saves up to six screens in one image; sites whose sections only draw while scrolling (`stitch: true`) are captured a screen at a time and joined, and a target's `scroll` sets its own screen size (`false`: none). Keyfall's `assets-src/keyfall/scroll.png` is its player, captured by hand from its own build. `npm run images` writes `src/data/media.generated.json`, which `projects.ts` reads, so after changing `media.config.mjs` just re-run it. The blurred backgrounds of the frames are baked into tiny WebP files (saturation-boosted so they pop) and blurred more in CSS (`.frame-blur` in `project.css`: a still image, so it is drawn once).

## Settings

Everything you might want to change is in `src/config.ts`: the theme; the cube (size, pose, sway, block gap and rounding, colour, roughness, sheen and reflections, the letters' depth, weight, size and bevel, the lights and their colours, its spin (and how fast the blocks turn while it is parted, the room they turn in and the flick a reply gives them), the core's glow, haze and bloom while it is open, its moves from one spot to the next (how long they take, how far back into the page they go and how many turns they give it), hover and scroll motion, the floor under it, and the puzzle it can start as (none by default)); the pixel field (the blocks' size, gap, corners, light, saturation and contrast, and how bright white is as a block; how tall its columns stand and how their ends shrink away; the room it keeps round the cube; how far it reaches round the cube on the home page, and where it starts to thin out and fade; its tempo, ride, drift, breathing, waves and beats; the lens under the pointer; how the columns roll on to the next picture; the edge the pixels resolve across as a project opens; and the chat's particles: how fast they come and go at rest, while Qb thinks and as it answers, and how far they travel); the tilt-shift lens (its band, ramp and how far round the cube it reaches) and what blooms; the page's colours and the glow round the cube; the gallery's spring, the wheel's and a drag's step, and the pace of a project's site scroll; how long the page's moves take (a project opening and closing, the next one, the field growing in, the column's blocks rising in); the pace of Qb's replies; and the intro's timing.

## Where the look lives

| Effect | File | Knobs |
| --- | --- | --- |
| The pixel field: blocks, columns, waves and beats, the cloud it gathers into round the cube, the roll between projects, the lens under the pointer, the pixels resolving, the chat's particles, and the next-project card at the foot of a project's page | `src/scene/PixelField.tsx` (its textures: `src/scene/pictures.ts`) | `config.pixels`; its place is `.field-probe` in `layout.css`, and a card's is `.next-pixels` in `project.css` (`CARD` in PixelField sets how its columns stand) |
| The cube's moves from one spot to the next | `CameraRig` in `src/scene/Scene.tsx` | `config.cube.travel`, `travelDepth` and `travelSpin` |
| Turning the gallery (wheel, drag, keys) and the line in the dock | `src/components/Gallery.tsx`, `gallery.css` | `config.gallery`; the line's length and thickness in `gallery.css` (`.progress`, `--hair`) |
| The dock: the name, the icons, the cube's spot on each page | `src/components/Dock.tsx`, `layout.css` | `--dock`, `--cube`, `--cube-dock` |
| Opening and closing a project (who carries the picture, and when the page's own takes over) | `src/components/Morph.tsx`, `src/state/open.ts` | `config.motion` |
| A project's page | `src/components/ProjectPage.tsx`, `project.css` (its site scrolling: `SiteScroll.tsx`) | the picture's size and corners (`--hero-w`, `--hero-h`, `--hero-round` in `layout.css`), and the column's widths (`--wide` for the pictures, `--read` for the words, in `project.css`) |
| Light and dark | the tokens in `global.css`, `src/state/theme.ts` | `config.theme`, `config.backdrop` |
| The type's weights | `global.css` | `--w-large`, `--w` and `--w-small`, by day and (lighter) after dark |
| Voxel cube: plaster material, lights, groove shading, spins, the puzzle it can start as (the knobs are in `src/config.ts`) | `src/scene/VoxelCube.tsx` | block gap, colour/roughness/sheen, light colours and orbit, how far the blocks part, the room they get to turn in (`partRoom`, `partShrink`) and the flick (`partKick`) |
| About / Contact section (the toolkit, and the contact form) | `src/components/InfoSection.tsx`, `info.css` (`.info-kit*`, `.contact-*`), reveal timing in `reveal.ts` | typography, reveal timing, where the text starts, the form's labels, its fields' hairlines and when they draw in |
| The cube's chat | `src/components/Chat.tsx`, `chat.css`; the conversation and streaming in `src/state/chat.ts`; replies written out in `src/components/Typed.tsx` | how far above the bottom the line to type into is kept (`scroll-margin-bottom`), the dots, the starter questions; the writing pace (`config.chat`) and each word's fade (`.chat-word`) |
| Pressed-in letters | `src/scene/letters.ts` + `uLetterDepth` / `uLetterTint` in `VoxelCube.tsx` | font weight/size, bevel softness, depth (`letterWeight`, `letterSize`, `letterBevel`, `letterDepth` in `config.cube`), tint |
| Page background + light around the cube | `src/scene/Backdrop.tsx` | colours, glow spread (`config.backdrop`; keep `--bg` in `global.css` the same colours) |
| Tilt-shift, the core's bloom | `src/scene/Scene.tsx` (`Effects`), `src/scene/TiltShiftEffect.ts` | focus band, ramp, region (`config.lens`), max blur (`tiltShift`); what blooms (`config.bloom`: only the core, burning brighter than white, `coreHeat`) |
| Intro (the cube fades in where it rests → the page comes in round it) | `src/components/Loader.tsx`, `src/state/loading.ts`, the canvas's fade in `global.css` (`.scene`) | what it waits for, how long the cube has to fade in before the page follows and the longest it waits (`config.intro`) |

The DOM drives the 3D layout: the cube is drawn wherever the `[data-cube-anchor]` element is, the field wherever `.field-probe` is, and a project's picture lands wherever its `[data-hero]` is.

## Deploy

Netlify builds the site from `netlify.toml` (`npm run build`, publishing `dist`, Node 22). The two functions in `netlify/functions` serve `/api/chat` and `/api/contact`; a function's path is answered before any redirect.

Environment variables (*Site configuration → Environment variables*; a change needs a new deploy to reach the functions):

| Name | For | |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | the chat | required |
| `RESEND_API_KEY` | the contact form, and Qb's emails | required |
| `CONTACT_FROM_EMAIL` | the sender, e.g. `Adi Vrskic <hello@adivrskic.dev>` | a domain verified in Resend; without it Resend's test sender only delivers to the Resend account's own inbox |
| `CONTACT_TO_EMAIL` | where messages go | defaults to adivrskic123@gmail.com |
| `CHAT_MODEL` | another Claude model for the chat | defaults to `claude-sonnet-5-5` |

The functions only answer the site itself (`adivrskic.dev`, `www.`, a deploy preview calling its own functions, and localhost; a request has to say where it comes from), cap a conversation at 40 messages / 24,000 characters (the oldest drop off), and rate-limit each visitor twice: Netlify's own limit across every instance (10 chat / 3 contact requests a minute, the `rateLimit` in each function's config) and a per-instance one (20 / 5 per 10 minutes). Qb's replies are signed when they're sent (an HMAC keyed off the API key), and a reply that comes back with the conversation without a valid signature is dropped, so nobody can put words in Qb's mouth. Put a monthly spend limit on the Anthropic key as well.

`vercel.json` still routes the app on Vercel, but the chat, the form, the headers and the page-per-route files are Netlify's.

## Search, sharing and security

`npm run build` also writes (the seo plugins in `vite.config.ts`, from `src/data`): a page per route with its own title, description, canonical link, Open Graph / Twitter card and structured data (`dist/_pages`, served at the clean URLs by a generated `_redirects`), a 404 page for anything else, `sitemap.xml` and `robots.txt`, and a 1200×630 sharing card per project from its picture (`dist/og`). The home page's card is `public/og/home.jpg`, a screenshot of the site; the site's URL comes from Netlify's `URL` (defaults to `https://www.adivrskic.dev`).

`netlify.toml` sets the security headers: a Content-Security-Policy that allows only the site's own scripts, styles, images, fonts and API (no third parties, no framing), HSTS, `nosniff`, a strict referrer policy and a permissions policy; built assets are cached for good (their names change with their contents). If you add a third-party script or embed later, add its origin to the policy.

## Accessibility & performance

Keyboard: arrow keys / PageUp / PageDown move the gallery (the line in the dock is also a slider you can click or drag), Enter on the project's name in the dock opens it, Esc closes a project or a panel, and the keys scroll whichever page is open. The cube's chat is a link for the keyboard too (Tab from the top of the page: it shows on the cube while focused); a reply is read out once it has arrived, not word by word. `prefers-reduced-motion` stills the cube's sway, the field and the site scroll, and opens a project straight away; without WebGL the gallery shows the picture's pixels as an image. Both tones of the type pass WCAG AA on the page in both themes; a skip link leads past the menu, page changes are announced and focus moves to the new page, and unknown paths say they're not found (axe: no violations on any kind of page, in either theme, at 1440 and 390 wide). The 3D scene is lazy-loaded after first paint and drops its pixel ratio if frame rate dips; the field is one instanced mesh (60 fps at 2560×1440 on a GTX 1050).

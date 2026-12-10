// Captures each live site's first screen as its project's picture: as a visitor sees it in a 1440 by 720 window
// (2:1, about the shape of the picture across the top of its page), at twice the pixels, into
// assets-src/<slug>/picture.png. Then `npm run images -- --pictures` makes the site's sizes of it.
// Usage: npm run pictures            (every live site)
//        npm run pictures -- lantern (just one)
// It opens each page and waits. Where a site asks about cookies it says no, and a site with a dark look is caught
// in it (see `picture` in browser.mjs). Uses an installed Chromium-based browser; override with BROWSER_PATH.
import { mkdir } from 'node:fs/promises'
import { openBrowser, TARGETS, wait } from './browser.mjs'

const only = process.argv.slice(2)
const { browser, close } = await openBrowser({ port: Number(process.env.PICTURES_PORT || 9334), profile: '.pictures-profile', gpu: true })

/** clicks the button with these words (or this label), whatever their case */
const press = (page, words) =>
  page.evaluate((w) => {
    const said = (e) => (e.innerText || e.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim().toLowerCase()
    const button = [...document.querySelectorAll('button, [role=button]')].find((e) => said(e) === w.toLowerCase())
    button?.click()
    return Boolean(button)
  }, words)

/** whether the headline ends on these words now */
const reads = (page, end) => page.evaluate((e) => (document.querySelector('h1')?.innerText ?? '').replace(/\s+/g, ' ').trim().endsWith(e), end)

/** waits for a headline that turns through words to rest on these, and stay a moment (its letters settle) */
async function settle(page, end) {
  for (let i = 0; i < 60; i++) {
    if (await reads(page, end)) {
      await wait(700)
      if (await reads(page, end)) return
    }
    await wait(200)
  }
  throw new Error(`its headline never rested on "${end}"`)
}

for (const t of TARGETS) {
  if (only.length && !only.includes(t.slug)) continue
  const look = t.picture ?? {}
  const page = await browser.newPage()
  try {
    await page.setViewport({ width: 1440, height: 720, deviceScaleFactor: 2 })
    await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: look.dark ? 'dark' : 'light' }])
    await page.goto(t.url, { waitUntil: 'networkidle2', timeout: 60000 })
    await wait(look.wait ?? 6000) // its intro
    for (const words of [look.decline, look.press].filter(Boolean)) {
      if (!(await press(page, words))) throw new Error(`no "${words}" button`)
      await wait(1500)
    }
    await mkdir(`assets-src/${t.slug}`, { recursive: true })
    const path = `assets-src/${t.slug}/picture.png`
    // (a headline that turns through words: caught again if it moved on while the screen was being taken)
    for (let tries = 0; ; tries++) {
      if (look.headline) await settle(page, look.headline)
      await page.screenshot({ path })
      if (!look.headline || (await reads(page, look.headline))) break
      if (tries === 4) throw new Error('its headline kept moving')
    }
    console.log('ok  ', t.slug)
  } catch (e) {
    console.log('fail', t.slug, e.message)
    process.exitCode = 1
  } finally {
    await page.close()
  }
}

await close()

// Turns assets-src/<slug>/* into optimised frames in public/projects/<slug>/ and writes
// src/data/media.generated.json (sizes, baked blur backdrops, accent colours), and the projects' pictures:
// each at two sizes and as pixels, and all of them in one strip for the pixel field
// (src/data/pixels.generated.json).
// Usage: npm run images                       everything
//        npm run images -- lantern keyfall    only these projects (the rest of the JSON stays as it is)
//        npm run images -- --pictures         only the pictures
import sharp from 'sharp'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import config from './media.config.mjs'

const OUT = 'public/projects'
const MEDIA = 'src/data/media.generated.json'
/** the field's own copy of a picture: enough for its blocks, and for a first look at it */
const THUMB = { w: 256, h: 128 }
/** a picture as pixels, as the next-project card shows it (as big as the field's blocks: PixelField's MOSAIC) */
const PIXELS = { w: 48, h: 24 }

const args = process.argv.slice(2)
const only = args.filter((a) => !a.startsWith('--'))
const picturesOnly = args.includes('--pictures')

function pipeline(src, crop) {
  const img = sharp(src, { limitInputPixels: false })
  return crop ? img.extract(crop) : img
}

/** most prominent saturated hue, weighted towards vivid pixels */
async function accentOf(src, crop) {
  const { data } = await pipeline(src, crop)
    .resize(72, 72, { fit: 'cover' })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  const bins = Array.from({ length: 36 }, () => ({ w: 0, r: 0, g: 0, b: 0 }))
  for (let i = 0; i < data.length; i += 3) {
    const r = data[i] / 255
    const g = data[i + 1] / 255
    const b = data[i + 2] / 255
    const max = Math.max(r, g, b)
    const min = Math.min(r, g, b)
    const s = max === 0 ? 0 : (max - min) / max
    if (s < 0.28 || max < 0.22) continue
    let h
    if (max === r) h = ((g - b) / (max - min)) % 6
    else if (max === g) h = (b - r) / (max - min) + 2
    else h = (r - g) / (max - min) + 4
    h = (h * 60 + 360) % 360
    const w = s * s * max
    const bin = bins[Math.floor(h / 10) % 36]
    bin.w += w
    bin.r += r * w
    bin.g += g * w
    bin.b += b * w
  }
  let best = -1
  let bestW = 0
  for (let i = 0; i < 36; i++) {
    const w = bins[(i + 35) % 36].w * 0.5 + bins[i].w + bins[(i + 1) % 36].w * 0.5
    if (w > bestW) {
      bestW = w
      best = i
    }
  }
  if (best < 0 || bestW < 4) return null
  const bin = bins[best]
  const hex = [bin.r, bin.g, bin.b].map((v) => Math.round((v / bin.w) * 255).toString(16).padStart(2, '0')).join('')
  return `#${hex}`
}

/** a project page's frames, and the capture its site scrolls through */
async function frames(slug, cfg) {
  const list = []
  for (const f of cfg.frames) {
    const src = `assets-src/${slug}/${f.src}`
    const name = f.name ?? f.src.replace(/\.(png|webp|jpe?g)$/i, '')
    const maxW = f.device === 'mobile' ? 760 : 1680
    const info = await pipeline(src, f.crop)
      .resize({ width: maxW, withoutEnlargement: true })
      .webp({ quality: 82, effort: 5 })
      .toFile(`${OUT}/${slug}/${name}.webp`)
    // baked heavy blur, pushed to vivid colour so it pops behind the glass: tiny file, no runtime filter cost
    const blurred = await pipeline(src, f.crop)
      .resize({ width: 200 })
      .blur(5.6)
      .modulate({ saturation: 2, brightness: 1.08 })
      .linear(1.1, -6)
      .png()
      .toBuffer({ resolveWithObject: true })
    await sharp(blurred.data).webp({ quality: 70 }).toFile(`${OUT}/${slug}/${name}-blur.webp`)
    // how light the lower band of it is (a label there would want dark text on a light one)
    const { width: bw, height: bh } = blurred.info
    const visible = Math.min(1, 0.83 / (bw / bh))
    // (stats() always reads its input, so the crop has to be materialised first)
    const crop = await sharp(blurred.data)
      .extract({
        left: Math.round(bw * (0.5 - visible / 2)),
        top: Math.round(bh * 0.72),
        width: Math.max(1, Math.round(bw * visible)),
        height: Math.max(1, Math.round(bh * 0.18)),
      })
      .png()
      .toBuffer()
    const band = await sharp(crop).stats()
    const [r, g, b] = band.channels.map((c) => c.mean / 255)
    const tone = 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.58 ? 'light' : 'dark'
    list.push({
      src: `/projects/${slug}/${name}.webp`,
      blur: `/projects/${slug}/${name}-blur.webp`,
      w: info.width,
      h: info.height,
      device: f.device,
      alt: f.alt,
      tone,
      ...(f.focus ? { focus: f.focus } : {}),
    })
  }
  const first = cfg.frames[0]
  const accent = cfg.accent ?? (await accentOf(`assets-src/${slug}/${first.src}`, first.crop)) ?? '#ff4d23'
  const out = { accent, frames: list }
  // a full-length capture of the live site (npm run scrolls), panned through on the project's page
  const scrollSrc = `assets-src/${slug}/scroll.png`
  if (existsSync(scrollSrc)) {
    const s = await sharp(scrollSrc, { limitInputPixels: false })
      .resize({ width: 1280, withoutEnlargement: true })
      .webp({ quality: 72, effort: 5 })
      .toFile(`${OUT}/${slug}/scroll.webp`)
    // the thin frame round the site: the top of it (its first screen), blurred, so the frame carries on the
    // site's own colours
    const { width: sw, height: sh } = await sharp(scrollSrc, { limitInputPixels: false }).metadata()
    await sharp(scrollSrc, { limitInputPixels: false })
      .extract({ left: 0, top: 0, width: sw, height: Math.min(sh, Math.round(sw / 1.6)) })
      .resize({ width: 200 })
      .blur(5.6)
      .modulate({ saturation: 1.3 })
      .webp({ quality: 70 })
      .toFile(`${OUT}/${slug}/scroll-blur.webp`)
    out.scroll = { src: `/projects/${slug}/scroll.webp`, w: s.width, h: s.height, blur: `/projects/${slug}/scroll-blur.webp` }
  }
  return out
}

/** the project's picture: large, small, and as pixels. It is 2:1 (one of another shape is cut to it, keeping its
 *  top: a site's first screen keeps its menu and headline) */
async function picture(slug, cfg) {
  const file = `assets-src/${slug}/picture.png`
  const { width, height } = await sharp(file).metadata()
  const h = Math.min(height, Math.round(width / 2))
  const w = Math.min(width, h * 2)
  const src = await sharp(file).extract({ left: Math.round((width - w) / 2), top: 0, width: w, height: h }).png().toBuffer()
  // (a flat screen shows what a lossy encoding does to text and soft gradients sooner than a photograph does)
  const big = await sharp(src).resize({ width: 2400, withoutEnlargement: true }).webp({ quality: 88, effort: 6, smartSubsample: true }).toFile(`${OUT}/${slug}/picture.webp`)
  await sharp(src).resize({ width: 1200 }).webp({ quality: 80, effort: 6, smartSubsample: true }).toFile(`${OUT}/${slug}/picture-1200.webp`)
  await sharp(src).resize(PIXELS.w, PIXELS.h, { fit: 'cover' }).modulate({ saturation: 1.12 }).webp({ lossless: true }).toFile(`${OUT}/${slug}/picture-pixels.webp`)
  return {
    src: `/projects/${slug}/picture.webp`,
    small: `/projects/${slug}/picture-1200.webp`,
    pixels: `/projects/${slug}/picture-pixels.webp`,
    w: big.width,
    h: big.height,
    alt: cfg.picture,
    ...(cfg.focus !== undefined ? { focus: cfg.focus } : {}),
  }
}

const before = existsSync(MEDIA) ? JSON.parse(await readFile(MEDIA, 'utf8')) : {}
const result = {}
for (const [slug, cfg] of Object.entries(config)) {
  await mkdir(`${OUT}/${slug}`, { recursive: true })
  const chosen = !only.length || only.includes(slug)
  const was = before[slug]
  const media = chosen && !(picturesOnly && was) ? await frames(slug, cfg) : { accent: was.accent, frames: was.frames, ...(was.scroll ? { scroll: was.scroll } : {}) }
  const pic = chosen && existsSync(`assets-src/${slug}/picture.png`) ? await picture(slug, cfg) : was?.picture
  if (!pic) throw new Error(`${slug} has no picture (assets-src/${slug}/picture.png)`)
  result[slug] = { accent: media.accent, picture: pic, frames: media.frames, ...(media.scroll ? { scroll: media.scroll } : {}) }
  if (chosen) console.log(`${slug.padEnd(14)} ${media.frames.length} frames  accent ${media.accent}${media.scroll ? '  + scroll' : ''}`)
}
await writeFile(MEDIA, JSON.stringify(result, null, 2) + '\n')

// every picture, small, one under the other: what the pixel field is drawn from
const slugs = Object.keys(result)
const tiles = await Promise.all(
  slugs.map(async (slug, i) => ({
    input: await sharp(`public${result[slug].picture.src}`).resize(THUMB.w, THUMB.h, { fit: 'cover', kernel: 'lanczos3' }).png().toBuffer(),
    left: 0,
    top: i * THUMB.h,
  })),
)
await sharp({ create: { width: THUMB.w, height: THUMB.h * slugs.length, channels: 3, background: '#000' } })
  .composite(tiles)
  .webp({ quality: 86, effort: 6, smartSubsample: true })
  .toFile(`${OUT}/pixels.webp`)
await writeFile('src/data/pixels.generated.json', JSON.stringify({ src: '/projects/pixels.webp', ...THUMB, slugs }, null, 2) + '\n')
console.log(`wrote ${MEDIA} and the pixel field's strip (${slugs.length} pictures)`)

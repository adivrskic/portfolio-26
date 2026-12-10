import sprite from './pixels.generated.json'

/**
 * Every project's picture, small, in one strip (one under another, in `slugs`' order: see `npm run images`), as
 * pixels. Fetched and decoded once, as soon as the page starts (the home page asks for the file before any script
 * runs: see preloadStrip in plugins/boot.ts): the pixel field is drawn from it (see smallPictures in the scene).
 */
export type Strip = { data: Uint8ClampedArray; w: number; h: number; slugs: string[] }

let coming: Promise<Strip> | null = null
let there: Strip | null = null

export function loadStrip() {
  coming ??= (async () => {
    const img = new Image()
    img.decoding = 'async'
    img.src = sprite.src
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = sprite.w
    canvas.height = sprite.h * sprite.slugs.length
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(img, 0, 0)
    there = { data: ctx.getImageData(0, 0, canvas.width, canvas.height).data, w: sprite.w, h: sprite.h, slugs: sprite.slugs }
    return there
  })()
  return coming
}

/** the strip, if it is in already */
export const stripNow = () => there

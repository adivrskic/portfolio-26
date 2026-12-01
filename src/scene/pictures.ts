import * as THREE from 'three'
import { pictureFor } from '../data/pictures'
import sprite from '../data/pixels.generated.json'
import { PROJECTS } from '../data/projects'
import type { Project } from '../data/types'

/**
 * The projects' pictures as textures. Every one is there from the start, small (one strip of them all, a layer
 * each: enough for the pixel field, and for a first look at any of them), and the one in focus is fetched at
 * full size a moment later, for the pixels to resolve into.
 */

/** the small ones' size */
export const THUMB = { w: sprite.w, h: sprite.h }

let small: Promise<THREE.DataArrayTexture> | null = null

/** every picture, small: a layer per project, in the projects' order */
export function smallPictures() {
  small ??= (async () => {
    const img = new Image()
    img.decoding = 'async'
    img.src = sprite.src
    await img.decode()
    const { w, h } = THUMB
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h * sprite.slugs.length
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!
    ctx.drawImage(img, 0, 0)
    const strip = ctx.getImageData(0, 0, canvas.width, canvas.height).data
    const data = new Uint8Array(w * h * 4 * PROJECTS.length)
    PROJECTS.forEach((p, i) => {
      const at = sprite.slugs.indexOf(p.slug)
      if (at >= 0) data.set(strip.subarray(at * w * h * 4, (at + 1) * w * h * 4), i * w * h * 4)
    })
    const tex = new THREE.DataArrayTexture(data, w, h, PROJECTS.length)
    tex.format = THREE.RGBAFormat
    tex.type = THREE.UnsignedByteType
    tex.colorSpace = THREE.SRGBColorSpace
    tex.minFilter = THREE.LinearMipmapLinearFilter
    tex.magFilter = THREE.LinearFilter
    tex.generateMipmaps = true
    tex.needsUpdate = true
    return tex
  })()
  return small
}

const KEEP = 3
const full = new Map<string, THREE.Texture>()
const coming = new Set<string>()

/**
 * A project's picture at full size, if it is in yet; asking for it fetches it (a few are kept: the ones asked
 * for last). Decoded off the page's thread and handed to the graphics card straight away, so using it first
 * never holds a frame up.
 */
export function fullPicture(p: Project, gl?: THREE.WebGLRenderer): THREE.Texture | null {
  const src = pictureFor(p)
  const there = full.get(src)
  if (there) {
    // (the one asked for last is the one kept longest)
    full.delete(src)
    full.set(src, there)
    return there
  }
  if (!src || coming.has(src)) return null
  coming.add(src)
  void (async () => {
    try {
      const blob = await (await fetch(src)).blob()
      const bitmap = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
      const tex = new THREE.Texture(bitmap)
      tex.flipY = false
      tex.colorSpace = THREE.SRGBColorSpace
      tex.minFilter = THREE.LinearMipmapLinearFilter
      tex.magFilter = THREE.LinearFilter
      tex.generateMipmaps = true
      tex.needsUpdate = true
      gl?.initTexture(tex)
      full.set(src, tex)
      for (const [key, old] of full) {
        if (full.size <= KEEP) break
        full.delete(key)
        ;(old.image as ImageBitmap | undefined)?.close?.()
        old.dispose()
      }
    } catch {
      // (it stays as it is, small; the page's own picture still loads)
    } finally {
      coming.delete(src)
    }
  })()
  return null
}

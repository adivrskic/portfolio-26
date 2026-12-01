import { create } from 'zustand'

/**
 * The tweak panel's hold on the page (local development only, see src/tweaks). It changes the settings in
 * src/config.ts in place, and bumps `version` so the parts that read them while rendering (rather than every
 * frame) render again. `preview` holds the cube open, to see that without opening a page; `replay` scrambles
 * the cube's puzzle again. In a build nothing ever changes these.
 */
type Tweaks = {
  version: number
  preview: { open: boolean }
  replay: number
}

export const useTweaks = create<Tweaks>(() => ({ version: 0, preview: { open: false }, replay: 0 }))

/** re-render when a setting changes (for what is read while rendering) */
export const useTweakVersion = () => useTweaks((s) => s.version)

export function bumpTweaks() {
  useTweaks.setState((s) => ({ version: s.version + 1 }))
}

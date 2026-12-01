import { config } from '../config'

/**
 * Light or dark: the system's own setting, unless config.theme pins one (the tweak panel can try each). The
 * stylesheets' colours follow `color-scheme` (see global.css), and the scene asks here, every frame.
 */
const system = window.matchMedia('(prefers-color-scheme: dark)')

export const isDark = () => (config.theme.mode === 'auto' ? system.matches : config.theme.mode === 'dark')

/** puts a pinned theme on the page (and lets go of it) */
export function applyTheme() {
  const root = document.documentElement
  if (config.theme.mode === 'auto') root.removeAttribute('data-theme')
  else root.setAttribute('data-theme', config.theme.mode)
}

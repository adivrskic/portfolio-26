import { createRoot } from 'react-dom/client'
import { applySaved } from './engine'
import { TweakPanel } from './TweakPanel'
import './tweaks.css'

/**
 * Local development only (see main.tsx): puts back the settings changed last time, before the app first
 * renders, and mounts the tweak panel in a root of its own, outside the app's.
 */
export function boot() {
  applySaved()
  const host = document.createElement('div')
  host.id = 'tweaks'
  document.body.appendChild(host)
  // the page listens on the window (the gallery's wheel and arrow keys, Esc closing a panel, the cube
  // following the pointer): what happens in the panel stays in it. (A pointer let go over it still reaches
  // the window, so a drag of the cube that ends over the panel ends.)
  for (const type of ['keydown', 'keyup', 'wheel', 'pointerdown', 'pointermove', 'touchstart', 'touchmove'] as const) {
    host.addEventListener(type, (e) => e.stopPropagation(), { passive: true })
  }
  createRoot(host).render(<TweakPanel />)
}

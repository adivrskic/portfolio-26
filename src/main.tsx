import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/geist'
import '@fontsource-variable/geist-mono'
import './styles/global.css'
import App from './App'
import { applyTheme } from './state/theme'

// the app puts each page where it belongs itself (a project page starts at its top; the rest don't
// scroll), so the browser's own restoring on back/forward would only fight it
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'

const start = () => {
  applyTheme()
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </StrictMode>,
  )
}

// in local development, the tweak panel (src/tweaks), with the settings changed last time put back before the
// app renders; a build leaves it out
if (import.meta.env.DEV) {
  import('./tweaks/boot')
    .then((tweaks) => tweaks.boot())
    .catch((e) => console.error('[tweaks]', e))
    .finally(start)
} else start()

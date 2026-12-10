import { StrictMode } from 'react'
import { domAnimation, LazyMotion } from 'motion/react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import '@fontsource-variable/geist'
import './styles/global.css'
import App from './App'
import { applyTheme } from './state/theme'

// the app puts each page where it belongs itself (a project page starts at its top; the rest don't
// scroll), so the browser's own restoring on back/forward would only fight it
if ('scrollRestoration' in history) history.scrollRestoration = 'manual'

applyTheme()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      {/* the animation features the site uses, and no more (no layout animation or dragging): with strict, a
          full motion element anywhere would stop with an error rather than quietly bring the rest back */}
      <LazyMotion features={domAnimation} strict>
        <App />
      </LazyMotion>
    </BrowserRouter>
  </StrictMode>,
)

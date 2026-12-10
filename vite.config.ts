import { realpathSync } from 'node:fs'
import { defineConfig, searchForWorkspaceRoot } from 'vite'
import react from '@vitejs/plugin-react'
import { bootScript, preloadScene, preloadStrip } from './plugins/boot'
import { functions } from './plugins/functions'
import { seoFiles, seoHead } from './plugins/seo'
import { threeElements } from './plugins/three'

const root = process.cwd()

export default defineConfig({
  plugins: [react(), threeElements(), functions(), bootScript(), preloadStrip(), preloadScene(), seoHead(), seoFiles()],
  server: {
    port: 5173,
    host: true,
    // the project can live behind a virtualised/symlinked path (e.g. Windows app data);
    // allow both spellings so assets referenced from CSS (fonts) are served in dev
    fs: { allow: [searchForWorkspaceRoot(root), realpathSync(root), realpathSync.native(root)] },
  },
  build: {
    target: 'es2022',
    // (three, the largest chunk, is about 550 KB before compression: a warning means something big came in)
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        // by package: React on its own (with the helpers every chunk shares), so the page runs without waiting for
        // the 3D libraries, which it fetches alongside; the 3D libraries' own helpers go with the scene
        manualChunks(id) {
          const pkg = packageOf(id)
          if (/commonjsHelpers|vite\/preload-helper/.test(id) || ['react', 'react-dom', 'scheduler', 'zustand', 'use-sync-external-store'].includes(pkg)) return 'react'
          if (pkg === 'three') return 'three'
          if (pkg.startsWith('@react-three/') || pkg === 'postprocessing') return 'r3f'
        },
      },
    },
  },
})

/** the package a module is from ('' for the site's own), whichever way its path's slashes lean */
function packageOf(id: string) {
  const path = id.split(String.fromCharCode(92)).join('/')
  const at = path.lastIndexOf('/node_modules/')
  if (at < 0) return ''
  const [scope, name] = path.slice(at + '/node_modules/'.length).split('/')
  return scope.startsWith('@') ? `${scope}/${name}` : scope
}

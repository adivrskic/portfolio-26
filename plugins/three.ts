import { readFile } from 'node:fs/promises'
import type { Plugin } from 'vite'

/** R3F's <Canvas>, in the form both the build and dev's pre-bundling read */
const CANVAS = /[\\/]@react-three[\\/]fiber[\\/]dist[\\/]react-three-fiber\.esm\.js$/
/** the line in it that registers every class of three.js as an element */
const WHOLE_THREE = 'React.useMemo(() => extend(THREE), []);'

function withoutWholeThree(code: string) {
  if (!code.includes(WHOLE_THREE)) throw new Error(`@react-three/fiber's Canvas no longer has "${WHOLE_THREE}": see plugins/three.ts`)
  return code.replace(WHOLE_THREE, '')
}

/**
 * R3F's <Canvas> registers all of three.js as elements, which keeps every class of it in the build, though the scene
 * draws with a few (about 50 KB of compressed code it never runs). This takes that one line out of R3F, in the build
 * and in dev alike (dev serves R3F pre-bundled, so the bundling gets the same change), and the scene registers the
 * elements it draws itself, in src/scene/elements.ts. If R3F's code changes, it stops with an error rather than
 * quietly keeping all of three.
 */
export function threeElements(): Plugin {
  return {
    name: 'site-three-elements',
    config: () => ({
      optimizeDeps: {
        esbuildOptions: {
          plugins: [
            {
              name: 'site-three-elements',
              setup(build) {
                build.onLoad({ filter: CANVAS }, async ({ path }) => ({ contents: withoutWholeThree(await readFile(path, 'utf8')), loader: 'js' }))
              },
            },
          ],
        },
      },
    }),
    transform: (code, id) => (CANVAS.test(id) ? withoutWholeThree(code) : undefined),
  }
}

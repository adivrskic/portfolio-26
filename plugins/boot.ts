import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { transformWithEsbuild, type Plugin, type Rollup } from 'vite'
import { config } from '../src/config'
import sprite from '../src/data/pixels.generated.json'

/**
 * The loader's pixel cube (src/boot/boot.ts) and the canvas it draws on. The script is small and stands alone, asked
 * for ahead of the site's own code and run as soon as the page has been read, so the cube is there long before the
 * page's code is (that waits for React, and the scene for the 3D libraries). In the build it is one minified file
 * named by its contents (the site's policy allows only scripts from files); in dev, Vite serves it as it is. The
 * cube's numbers come from config, on the canvas.
 */
export function bootScript(): Plugin {
  let dev = true
  let root = process.cwd()
  let src = '/src/boot/boot.ts'
  const c = config.cube
  // (as the cube first appears: its tilt with the sway it starts with, see VoxelCube; its side, 2 of its units,
  // against SILHOUETTE there)
  const numbers = JSON.stringify({
    yaw: c.yaw,
    pitch: +(c.pitch + Math.sin(1.2) * 0.05 * c.sway).toFixed(4),
    side: +((2 * c.size) / 3.25).toFixed(4),
    gap: config.pixels.gap,
    round: config.pixels.rounding,
  })
  return {
    name: 'site-boot',
    configResolved(resolved) {
      dev = resolved.command === 'serve'
      root = resolved.root
    },
    async buildStart() {
      if (dev) return
      const code = await readFile(join(root, 'src/boot/boot.ts'), 'utf8')
      const { code: js } = await transformWithEsbuild(code, 'boot.ts', { loader: 'ts', format: 'iife', minify: true, target: 'es2020' })
      const fileName = `assets/boot-${createHash('sha256').update(js).digest('hex').slice(0, 8)}.js`
      this.emitFile({ type: 'asset', fileName, source: js })
      src = `/${fileName}`
    },
    transformIndexHtml: {
      order: 'post',
      handler: (html) =>
        html
          // (before the site's own script, so it runs first)
          .replace('<script type="module"', `<script ${dev ? 'type="module"' : 'defer'} src="${src}"></script>\n    <script type="module"`)
          .replace('<body>', `<body>\n    <canvas class="boot" aria-hidden="true" data-cube='${numbers}'></canvas>`),
    },
  }
}

/** the projects' pictures in one small strip, asked for as the home page starts, before any script runs (but
 *  after the page's own code): the pixel field is drawn from it. Only the home page asks for it like this (see
 *  seoFiles): elsewhere it would hold up the page's own picture */
export const STRIP_PRELOAD = `<link rel="preload" as="image" href="${sprite.src}" fetchpriority="high" />`
export function preloadStrip(): Plugin {
  return {
    name: 'site-preload-strip',
    transformIndexHtml: { order: 'post', handler: (html) => html.replace('</head>', `  ${STRIP_PRELOAD}\n  </head>`) },
  }
}

/**
 * The 3D scene's code (its own chunk and the libraries it imports) asked for as the page is read, alongside the
 * page's own code, rather than once that has run and asks for it itself: every page waits for the scene before it
 * shows anything but the loader (see Loader), so its code is the longest wait there is. At low priority, so that on
 * a slow connection it doesn't hold up the stylesheet, and with it the loader's first paint: on a throttled phone the
 * page comes in about a second sooner at either priority, and the loader paints sooner at low.
 */
export function preloadScene(): Plugin {
  return {
    name: 'site-preload-scene',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, { bundle }) {
        const scene = Object.values(bundle ?? {}).find(
          (c): c is Rollup.OutputChunk => c.type === 'chunk' && c.isDynamicEntry && /[\\/]src[\\/]scene[\\/]Scene\.tsx$/.test(c.facadeModuleId ?? ''),
        )
        if (!scene) throw new Error('site-preload-scene: the build has no chunk for src/scene/Scene.tsx')
        const links = [...scene.imports, scene.fileName]
          .filter((file) => !html.includes(`/${file}"`))
          .map((file) => `<link rel="modulepreload" fetchpriority="low" crossorigin href="/${file}">`)
        return html.replace('</head>', `  ${links.join('\n    ')}\n  </head>`)
      },
    },
  }
}

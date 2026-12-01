import type { CSSProperties } from 'react'
import { config } from '../config'
import type { Project } from '../data/types'
import { useTweakVersion } from '../state/tweaks'

/** how long one pass down a site and back up takes, by how many screens the capture holds */
const cycleFor = (w: number, h: number) =>
  Math.max(0.5, config.gallery.scrollBase + (h / (w * 0.625)) * config.gallery.scrollPerScreen)

/**
 * A project's live site, scrolling: a full-length capture of it, panned down and back up like a screen
 * recording, set in a little from the edges of its frame, on its own colours blurred.
 */
export function SiteScroll({ scroll: { src, w, h, blur } }: { scroll: NonNullable<Project['scroll']> }) {
  // (its pace is a setting: a tweak renders it again)
  useTweakVersion()
  return (
    <div className="site">
      <img className="site-blur" src={blur} alt="" aria-hidden="true" loading="lazy" decoding="async" draggable={false} />
      <div className="site-screen">
        <img
          className="site-scroll"
          src={src}
          alt=""
          width={w}
          height={h}
          loading="lazy"
          decoding="async"
          draggable={false}
          style={{ '--k': h / w, animationDuration: `${cycleFor(w, h)}s` } as CSSProperties}
        />
      </div>
    </div>
  )
}

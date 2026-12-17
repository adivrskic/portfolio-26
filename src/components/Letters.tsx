import { Fragment, useEffect, useLayoutEffect, useReducer, useRef, type ReactNode } from 'react'
import { config } from '../config'
import { LINK } from './Rich'

/** the pixel sizes a letter resolves through, coarsest first (chat.css's chat-px steps through them) */
const BLOCKS = [7, 5, 3] as const

/**
 * The pixelating filters the chat's letters resolve through (once in the page, while the chat is open). Each
 * one averages the letter over a grid of square cells (a blur, then one sample from the middle of each cell,
 * spread back over the cell), so it reads as a coarse mosaic of the glyph rather than noise.
 */
export function PixelFilters() {
  return (
    <svg className="chat-defs" width="0" height="0" aria-hidden="true" focusable="false">
      <defs>
        {BLOCKS.map((b) => {
          const r = (b - 1) / 2
          return (
            <filter key={b} id={`qb-px-${b}`} x="-50%" y="-30%" width="200%" height="160%" colorInterpolationFilters="sRGB">
              <feGaussianBlur in="SourceGraphic" stdDeviation={b / 3} result="soft" />
              {/* (the blur thins a stroke out: bring it back up so the cells read) */}
              <feComponentTransfer in="soft" result="dense">
                <feFuncA type="linear" slope="1.8" />
              </feComponentTransfer>
              <feFlood x={r} y={r} width="1" height="1" floodColor="#000" result="dot" />
              <feComposite in="dot" in2="dot" x="0" y="0" width={b} height={b} result="cell" />
              <feTile in="cell" result="grid" />
              <feComposite in="dense" in2="grid" operator="in" result="samples" />
              <feMorphology in="samples" operator="dilate" radius={r} />
            </filter>
          )
        })}
      </defs>
    </svg>
  )
}

type Mark = {
  /** animation-delay of the letter itself (it shows, crisp, as the pixels resolve) */
  on: string
  /** animation-delay of its pixel ghost */
  px: string
  /** when the ghost is done, on performance.now()'s clock */
  end: number
}

/**
 * Text that writes itself out a letter at a time, each letter resolving out of coarse pixels into the type.
 *
 * Nothing in it ever moves: every letter is laid out, in place and invisible, before its turn comes (whole
 * words at a time, so a line never re-wraps), and it is shown with opacity alone. The pixels are a ghost
 * drawn over the letter's spot (an SVG filter needs a box of its own to keep its grid on the letter), which
 * gives way to the real letter, set in the line with its kerning, when it has resolved.
 *
 * `at(i)` is when the letter at `i` (its place in `text`) arrives, on performance.now()'s clock, or
 * undefined for one that shows from the start. **Marked** words read in ink when `marks` is set, and
 * addresses are links (as in Rich); `ink` sets all of it in ink.
 */
export function Letters({
  text,
  at,
  marks = false,
  ink = false,
}: {
  text: string
  at: (i: number) => number | undefined
  marks?: boolean
  ink?: boolean
}) {
  // each letter's timing, fixed the first time it is drawn (so drawing it again never restarts it)
  const timing = useRef(new Map<number, Mark | null>())
  const layer = useRef<HTMLSpanElement>(null)
  const [, redraw] = useReducer((n: number) => n + 1, 0)
  const now = performance.now()
  const pixelMs = config.chat.pixelMs

  const mark = (i: number) => {
    let m = timing.current.get(i)
    if (m === undefined) {
      const t = at(i)
      const px = t === undefined ? 0 : Math.round(t - now)
      // (the letter comes on a moment before its ghost goes, so there is never a frame with neither)
      m = t === undefined ? null : { px: `${px}ms`, on: `${px + Math.round(pixelMs * 0.95)}ms`, end: t + pixelMs }
      timing.current.set(i, m)
    }
    return m
  }

  const ghosts: ReactNode[] = []
  let lastEnd = 0
  const body: ReactNode[] = []
  const parts = marks ? text.split('**') : [text]
  let base = 0
  parts.forEach((part, p) => {
    const inked = ink || p % 2 === 1
    // the letters of part[from, to): runs of plain text (spaces, and letters shown from the start) as text,
    // each letter on its way in a span of its own (keyed by its place in the text)
    const letters = (from: number, to: number, linked: boolean) => {
      const out: ReactNode[] = []
      let plain = ''
      for (let k = from; k < to; k++) {
        const ch = part[k]
        const i = base + k
        const m = /\s/.test(ch) ? null : mark(i)
        if (!m) {
          plain += ch
          continue
        }
        if (plain) out.push(plain)
        plain = ''
        out.push(
          <span key={i} className="chat-ch" data-l={i} style={{ animationDelay: m.on }}>
            {ch}
          </span>,
        )
        if (m.end > now) {
          lastEnd = Math.max(lastEnd, m.end)
          ghosts.push(
            <span
              key={i}
              className={inked || linked ? 'chat-ghost chat-ghost--ink' : 'chat-ghost'}
              data-g={i}
              style={{ animationDelay: m.px }}
            >
              {ch}
            </span>,
          )
        }
      }
      if (plain) out.push(plain)
      return out
    }

    const nodes: ReactNode[] = []
    let last = 0
    for (const link of part.matchAll(LINK)) {
      const start = link.index ?? 0
      const end = start + link[0].length
      nodes.push(...letters(last, start, false))
      const url = !!link[1]
      nodes.push(
        <a
          key={base + start}
          href={url ? link[0] : `mailto:${link[0]}`}
          target={url ? '_blank' : undefined}
          rel="noreferrer"
        >
          {letters(start, end, true)}
        </a>,
      )
      last = end
    }
    nodes.push(...letters(last, part.length, false))
    body.push(marks && p % 2 === 1 ? <em key={base}>{nodes}</em> : <Fragment key={base}>{nodes}</Fragment>)
    base += part.length + 2
  })

  // put each new ghost over its letter (before the frame is drawn, and before either shows)
  useLayoutEffect(() => {
    const host = layer.current
    const fresh = host?.querySelectorAll<HTMLElement>('.chat-ghost:not([data-placed])')
    if (!host || !fresh?.length) return
    const root = host.parentElement
    const o = host.getBoundingClientRect()
    fresh.forEach((g) => {
      const letter = root?.querySelector<HTMLElement>(`[data-l="${g.dataset.g}"]`)
      if (!letter) return
      const r = letter.getBoundingClientRect()
      g.style.left = `${r.left - o.left}px`
      g.style.top = `${r.top - o.top}px`
      // a line exactly the letter's own height sets the glyph on the same baseline
      g.style.lineHeight = `${r.height}px`
      g.dataset.placed = ''
    })
  })

  // and clear the ghosts away once the last of them has resolved
  useEffect(() => {
    if (!lastEnd) return
    const t = setTimeout(redraw, lastEnd - performance.now() + 40)
    return () => clearTimeout(t)
  })

  return (
    <>
      {body}
      <span ref={layer} className="chat-ghosts" aria-hidden="true">
        {ghosts}
      </span>
    </>
  )
}

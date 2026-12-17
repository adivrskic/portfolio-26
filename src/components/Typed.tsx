import { useEffect, useRef, useState } from 'react'
import { config } from '../config'
import { reducedMotion } from '../state/reducedMotion'
import { Letters } from './Letters'

/** how many letters may wait before the pace picks up (a long reply that has run far ahead of it), and the
 *  quickest it then goes, ms a letter */
const AHEAD = 260
const FASTEST_MS = 5

/** where the next whole word ends after `at` (null if it isn't whole yet: more of it is on its way) */
function nextWord(text: string, at: number, done: boolean) {
  let i = at
  while (i < text.length && /\s/.test(text[i])) i++
  while (i < text.length && !/\s/.test(text[i])) i++
  if (i === at) return null
  return i < text.length || done ? i : null
}

/** `at`, moved back to the start of the word it falls in (a word is only ever laid out whole) */
function wordStart(text: string, at: number) {
  let i = Math.min(at, text.length)
  if (i >= text.length) return i
  while (i > 0 && !/\s/.test(text[i - 1]) && !/\s/.test(text[i])) i--
  return i
}

/**
 * Qb's reply, written out a letter at a time at an even pace (it streams in faster than that, and in uneven
 * bursts), each letter resolving out of pixels (see Letters). A word joins the line whole, as its first letter
 * comes due, so the line never re-wraps and nothing already there moves.
 *
 * `from` is how much shows at once (a reply already under way when the chat opened); `done` once the whole
 * reply is in; `notBefore` holds the first letter back until then (performance.now()'s clock: the question
 * it answers is still being written).
 */
export function Typed({
  text,
  done,
  from = 0,
  notBefore = 0,
  onWritten,
}: {
  text: string
  done: boolean
  from?: number
  notBefore?: number
  /** all of it is in, and written out */
  onWritten?: () => void
}) {
  const still = reducedMotion()
  const [count, setCount] = useState(() => (still ? text.length : wordStart(text, from)))
  // when each letter comes (by its place in the text)
  const times = useRef(new Map<number, number>())
  const latest = useRef({ text, done })
  latest.current = { text, done }
  // how far it is laid out, when the next letter is due, and whether it is waiting on the stream for more
  const cursor = useRef<{ count: number; next: number; waiting: boolean } | null>(null)
  cursor.current ??= { count, next: Math.max(performance.now(), notBefore), waiting: true }
  const [finished, setFinished] = useState(false)

  useEffect(() => {
    if (still) return
    const { letterMs, sentenceMs } = config.chat
    let raf = 0
    const tick = (now: number) => {
      const { text: t, done: whole } = latest.current
      const c = cursor.current!
      let end = c.count
      // lay out the next word as its first letter comes due (just before, so it is in by the frame it shows;
      // several, if frames come slowly: the pace keeps to the clock, not to the frames)
      while (c.next <= now + 8) {
        const e = nextWord(t, end, whole)
        if (e === null) {
          c.waiting = true
          break
        }
        const behind = t.length - e
        const ms = behind > AHEAD ? Math.max(FASTEST_MS, (letterMs * AHEAD) / behind) : letterMs
        // (if it was waiting on the stream, it starts now rather than catching up in a burst)
        let next = c.waiting ? Math.max(c.next, now) : c.next
        c.waiting = false
        for (let i = end; i < e; i++) {
          // (a ** mark is never drawn, and takes no time)
          if (t[i] === '*' && (t[i + 1] === '*' || t[i - 1] === '*')) continue
          times.current.set(i, next)
          next += ms
        }
        // a breath where a sentence ends
        if (/[.!?…]["'”’)\]*]*$/.test(t.slice(Math.max(0, e - 6), e))) next += sentenceMs
        c.next = next
        end = e
      }
      if (end !== c.count) {
        c.count = end
        setCount(end)
      }
      // (written out, and nothing more coming: stop)
      if (whole && c.count >= t.length && now >= c.next) {
        setFinished(true)
        return
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [still])

  const written = still ? done : finished
  const told = useRef(false)
  const tell = useRef(onWritten)
  tell.current = onWritten
  useEffect(() => {
    if (!written || told.current) return
    told.current = true
    tell.current?.()
  }, [written])

  return <Letters text={still ? text : text.slice(0, count)} marks at={(i) => times.current.get(i)} />
}

/**
 * The visitor's question, written out the same way and quicker (all of it is here at once), its first
 * letter at `from` (performance.now()'s clock).
 */
export function Spelled({ text, from }: { text: string; from: number }) {
  const still = reducedMotion()
  return <Letters text={text} ink at={(i) => (still ? undefined : from + i * config.chat.askLetterMs)} />
}

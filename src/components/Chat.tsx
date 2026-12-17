import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import * as motion from 'motion/react-m'
import { config } from '../config'
import { useChat, type ChatMessage } from '../state/chat'
import { reducedMotion } from '../state/reducedMotion'
import { IconArrowRight } from './Icons'
import { PixelFilters } from './Letters'
import { Rich } from './Rich'
import { Spelled, Typed } from './Typed'
import { block } from './reveal'
import './chat.css'

const SUGGESTIONS = ['What does Adi do?', 'How was this site built?', 'Is he available for work?']

/** glides a scrolling box to `to` (stopped by the reader's own wheel or touch); returns a stop */
function glide(box: HTMLElement, to: number, ms: number) {
  const from = box.scrollTop
  const by = to - from
  let raf = 0
  const stop = () => {
    cancelAnimationFrame(raf)
    box.removeEventListener('wheel', stop)
    box.removeEventListener('touchstart', stop)
  }
  if (Math.abs(by) < 1 || ms <= 0) {
    box.scrollTop = to
    return stop
  }
  const t0 = performance.now()
  const step = (now: number) => {
    const p = Math.min(1, (now - t0) / ms)
    box.scrollTop = from + by * (1 - (1 - p) ** 4)
    if (p < 1) raf = requestAnimationFrame(step)
    else stop()
  }
  box.addEventListener('wheel', stop, { passive: true })
  box.addEventListener('touchstart', stop, { passive: true })
  raf = requestAnimationFrame(step)
  return stop
}

/**
 * The cube's chat, in the About column's type: Qb's words on the left in grey with its key words in ink,
 * the visitor's on the right in ink, and the line to type into right after the last of them. The
 * conversation itself lives in state/chat (it outlasts the panel).
 *
 * Text never moves once it shows. Each question and its answer are a turn: sending a question glides it up
 * to the top of the column once, and the last turn holds the rest of the screen below it, so the answer is
 * written into space already there (and the line to type into waits at the foot of it) rather than pushing
 * anything along as it grows.
 */
export function Chat() {
  const messages = useChat((s) => s.messages)
  const reply = useChat((s) => s.reply)
  const draft = useChat((s) => s.draft)
  const setDraft = useChat((s) => s.setDraft)
  const send = useChat((s) => s.send)
  // Qb is answering while a reply streams in, and until the last of it has been written out (messages
  // before writtenTo are shown in full)
  const [writtenTo, setWrittenTo] = useState(messages.length)
  const writing = messages.length > writtenTo && messages[messages.length - 1]?.role === 'assistant'
  const busy = reply !== null || writing
  const fresh = !messages.some((m) => m.role === 'user')
  const log = useRef<HTMLDivElement>(null)
  const input = useRef<HTMLInputElement>(null)
  // messages already here rise in with the panel; ones that arrive while it is open are written out (the
  // visitor's quickly, Qb's at a reading pace). A reply already under way when the panel opens shows what
  // has arrived of it at once
  const [opened] = useState(messages.length)
  const [underWay] = useState(() => reply?.length ?? 0)
  // when each new question starts to be written (after its glide up), performance.now()'s clock; and the
  // dots' delays, fixed once (so drawing them again never restarts them)
  const askedAt = useRef(new Map<number, number>())
  const dotsDelay = useRef(new Map<number, string>())

  /** the last turn, at the top of the column, if it is a question's */
  const pinLast = (ms: number) => {
    const box = log.current
    const turn = box?.lastElementChild as HTMLElement | null
    const scroller = box?.closest<HTMLElement>('[data-scroll-own]')
    if (!box || !scroller || !turn?.classList.contains('chat-turn--asked')) return
    const pin = parseFloat(getComputedStyle(box).getPropertyValue('--chat-pin')) || 0
    // (where the log starts is where the column's text starts: the turn goes there, or `pin` below it.
    // Measured against the log, so the column rising in doesn't throw it off)
    const by = turn.getBoundingClientRect().top - box.getBoundingClientRect().top - pin
    const to = Math.max(0, Math.min(scroller.scrollHeight - scroller.clientHeight, by))
    stopGlide.current?.()
    stopGlide.current = glide(scroller, to, ms)
  }
  const stopGlide = useRef<(() => void) | null>(null)
  useEffect(() => () => stopGlide.current?.(), [])

  // opening onto a conversation: its last question at the top, as it was left
  useLayoutEffect(() => {
    pinLast(0)
  }, [])

  // a question sent: up to the top it goes, once
  const lastAsked = messages[messages.length - 1]?.role === 'user' ? messages.length - 1 : -1
  useLayoutEffect(() => {
    if (lastAsked >= opened) pinLast(reducedMotion() ? 0 : config.chat.glideMs)
  }, [lastAsked])

  // ready to type once the column has risen in (not on touch screens, where a keyboard would cover it)
  useEffect(() => {
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return
    const t = setTimeout(() => input.current?.focus({ preventScroll: true }), 650)
    return () => clearTimeout(t)
  }, [])

  // the latest finished reply, for screen readers (the visible one is written out letter by letter)
  const last = messages[messages.length - 1]
  const announce = !busy && last?.role === 'assistant' && messages.length > opened ? last.text.replace(/\*\*/g, '') : ''

  // the reply on its way comes last: dots until its first words, then the words written out as they arrive.
  // It keeps its place (and key) when it lands, so it carries on where it was
  const all: ChatMessage[] = reply === null ? messages : [...messages, { role: 'assistant', text: reply }]
  const turns: number[][] = []
  all.forEach((m, i) => {
    if (m.role === 'user' || !turns.length) turns.push([])
    turns[turns.length - 1].push(i)
  })

  const now = performance.now()
  const { askLetterMs, pixelMs, glideMs } = config.chat
  /** when the question at `q` (one sent while the panel is open) starts to be written, and is written by */
  const asked = (q: number) => {
    let at = askedAt.current.get(q)
    if (at === undefined) {
      at = now + (reducedMotion() ? 0 : glideMs)
      askedAt.current.set(q, at)
    }
    return { at, done: reducedMotion() ? at : at + all[q].text.length * askLetterMs + pixelMs * 0.6 }
  }

  return (
    <>
      <h2 className="sr-only">Chat with Qb, Adi's personal assistant</h2>
      <PixelFilters />
      <motion.div
        ref={log}
        className="chat-log"
        aria-label="Conversation"
        variants={block}
        custom={0}
        style={{ '--px-ms': `${pixelMs}ms` } as CSSProperties}
      >
        {turns.map((turn) => {
          const q = all[turn[0]].role === 'user' && turn[0] >= opened ? turn[0] : -1
          const question = q >= 0 ? asked(q) : null
          return (
            <div key={turn[0]} className={all[turn[0]].role === 'user' ? 'chat-turn chat-turn--asked' : 'chat-turn'}>
              {turn.map((i) => {
                const m = all[i]
                const pending = i >= messages.length
                const arrived = i >= opened
                if (pending && !m.text) {
                  // (they show once the question has been written)
                  let delay = dotsDelay.current.get(i)
                  if (delay === undefined) {
                    delay = `${Math.max(0, Math.round((question?.done ?? now) - now))}ms`
                    dotsDelay.current.set(i, delay)
                  }
                  return (
                    <p key={i} className="chat-dots" style={{ animationDelay: delay }} aria-hidden="true">
                      <i />
                      <i />
                      <i />
                    </p>
                  )
                }
                return (
                  <p key={i} className={`info-text chat-msg chat-msg--${m.role}`} aria-hidden={pending || undefined}>
                    {m.role === 'user' ? (
                      question && i === q ? (
                        <Spelled text={m.text} from={question.at} />
                      ) : (
                        m.text
                      )
                    ) : arrived ? (
                      <Typed
                        text={m.text}
                        done={!pending}
                        from={i === opened ? underWay : 0}
                        notBefore={question?.done ?? 0}
                        onWritten={() => setWrittenTo((w) => Math.max(w, i + 1))}
                      />
                    ) : (
                      <Rich text={m.text} />
                    )}
                  </p>
                )
              })}
            </div>
          )
        })}
      </motion.div>
      <p className="sr-only" aria-live="polite">
        {busy ? 'Qb is answering…' : announce}
      </p>

      <motion.form
        className="chat-form"
        variants={block}
        custom={1}
        onSubmit={(e) => {
          e.preventDefault()
          if (!busy) send(draft)
        }}
      >
        <input
          ref={input}
          className="chat-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={busy ? 'Qb is answering…' : fresh ? 'Ask me anything' : 'Ask something else'}
          aria-label="Ask Qb about Adi's work"
          autoComplete="off"
          enterKeyHint="send"
          maxLength={1000}
        />
        <button type="submit" className="icon-btn chat-send" disabled={busy || !draft.trim()} aria-label="Send">
          <IconArrowRight />
        </button>
      </motion.form>

      {fresh && (
        <motion.div className="chat-suggest" variants={block} custom={2}>
          {SUGGESTIONS.map((q) => (
            <button key={q} type="button" className="chat-chip" disabled={busy} onClick={() => send(q)}>
              {q}
            </button>
          ))}
        </motion.div>
      )}
    </>
  )
}

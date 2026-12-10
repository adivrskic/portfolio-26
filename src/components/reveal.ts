import type { Variants } from 'motion/react'
import { config } from '../config'

/** the site's two curves: out (a quick start and a long settle), for what arrives, and in, for what leaves */
export const EASE_OUT = [0.16, 1, 0.3, 1] as const
export const EASE_IN = [0.7, 0, 0.84, 0] as const

/** when the column's block `i` starts to rise, s */
export const riseAt = (i: number) => 0.26 + i * config.motion.revealStagger

/**
 * The right-hand column's blocks (About, Contact, the chat): each rises in on a stagger as the field draws in
 * round the cube (config.motion.reveal, revealStagger), and falls away before it returns. `custom` is the
 * block's place in the stagger.
 */
export const block: Variants = {
  hidden: { opacity: 0, y: 30, filter: 'blur(6px)' },
  show: (i: number) => ({
    opacity: 1,
    y: 0,
    filter: 'blur(0px)',
    transition: { duration: config.motion.reveal, ease: EASE_OUT, delay: riseAt(i) },
  }),
  exit: (i: number) => ({
    opacity: 0,
    y: -16,
    filter: 'blur(4px)',
    transition: { duration: 0.32, ease: EASE_IN, delay: i * 0.025 },
  }),
}

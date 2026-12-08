import type { ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'

const EASE_OUT = [0.16, 1, 0.3, 1] as const
const EASE_IN = [0.7, 0, 0.84, 0] as const
/** how long the old line takes to go, s */
const OUT = 0.3

/**
 * A line of text that rolls up through a mask whenever it changes (`text`; what it shows can be `children`). The
 * new line waits well below the mask and only rises once the old one has gone, so the two never show at once.
 */
export function Roll({ text, delay = 0, className, children }: { text: string; delay?: number; className?: string; children?: ReactNode }) {
  return (
    <span className={className ? `roll ${className}` : 'roll'}>
      <AnimatePresence mode="popLayout" initial>
        <motion.span
          key={text}
          className="roll-line"
          initial={{ y: '135%' }}
          animate={{ y: '0%', transition: { duration: 0.8, ease: EASE_OUT, delay: OUT + delay } }}
          exit={{ y: '-110%', transition: { duration: OUT, ease: EASE_IN, delay: delay * 0.5 } }}
        >
          {children ?? text}
        </motion.span>
      </AnimatePresence>
    </span>
  )
}

/** whether the visitor's system asks for less motion (read where it matters, so a change of setting is seen there) */
export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

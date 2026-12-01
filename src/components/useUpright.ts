import { useEffect, useState } from 'react'

const UPRIGHT = '(min-width: 860px)'

/** a wide screen (a phone's layout is different in places) */
export function useUpright() {
  const [upright, setUpright] = useState(() => window.matchMedia(UPRIGHT).matches)
  useEffect(() => {
    const mq = window.matchMedia(UPRIGHT)
    const on = () => setUpright(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return upright
}

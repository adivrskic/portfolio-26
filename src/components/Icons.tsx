import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement>

/** line icons, as thin as the type */
const base = {
  width: 16,
  height: 16,
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.1,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
}

export const IconUser = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="8" cy="5.5" r="2.75" />
    <path d="M2.75 13.75c.9-2.35 2.95-3.75 5.25-3.75s4.35 1.4 5.25 3.75" />
  </svg>
)

export const IconChat = (p: P) => (
  <svg {...base} {...p}>
    <path d="M8 2.25a5.75 5.75 0 0 0-5.02 8.56l-.73 2.94 2.94-.73A5.75 5.75 0 1 0 8 2.25Z" />
    <path d="M5.6 8h.01M8 8h.01M10.4 8h.01" strokeWidth={1.4} />
  </svg>
)

export const IconInfo = (p: P) => (
  <svg {...base} {...p}>
    <circle cx="8" cy="8" r="5.75" />
    <path d="M8 7.25v3.5M8 5.25h.01" />
  </svg>
)

export const IconImage = (p: P) => (
  <svg {...base} {...p}>
    <rect x="2.25" y="3" width="11.5" height="10" rx="2" />
    <path d="m2.5 11.25 3.5-3.5 3.25 3.25M8.25 10l1.75-1.75 3.5 3.5" />
    <circle cx="10.25" cy="6.1" r="1" />
  </svg>
)

export const IconArrowUpRight = (p: P) => (
  <svg {...base} {...p}>
    <path d="M5 11 11 5M6 5h5v5" />
  </svg>
)

export const IconArrowLeft = (p: P) => (
  <svg {...base} {...p}>
    <path d="M13 8H3M7 4 3 8l4 4" />
  </svg>
)

export const IconArrowRight = (p: P) => (
  <svg {...base} {...p}>
    <path d="M3 8h10M9 4l4 4-4 4" />
  </svg>
)

export const IconCollapse = (p: P) => (
  <svg {...base} {...p}>
    <path d="M2.5 6.5h4v-4M13.5 9.5h-4v4M6.5 6.5 2 2M9.5 9.5 14 14" />
  </svg>
)

export const IconClose = (p: P) => (
  <svg {...base} {...p}>
    <path d="m4 4 8 8M12 4l-8 8" />
  </svg>
)

/** a page in a browser: the live site */
export const IconWindow = (p: P) => (
  <svg {...base} {...p}>
    <rect x="2.25" y="3" width="11.5" height="10" rx="2" />
    <path d="M2.5 6.25h11M4.75 4.65h.01M6.5 4.65h.01" />
  </svg>
)

export const IconCopy = (p: P) => (
  <svg {...base} {...p}>
    <rect x="5.25" y="5.25" width="8" height="8" rx="2" />
    <path d="M10.75 3.25a1.5 1.5 0 0 0-1.5-.75h-5a1.75 1.75 0 0 0-1.75 1.75v5a1.5 1.5 0 0 0 .75 1.5" />
  </svg>
)

export const IconCheck = (p: P) => (
  <svg {...base} {...p}>
    <path d="m3.5 8.5 3 3 6-7" />
  </svg>
)

export const IconMail = (p: P) => (
  <svg {...base} {...p}>
    <rect x="2" y="3.5" width="12" height="9" rx="2" />
    <path d="m2.75 4.75 5.25 4 5.25-4" />
  </svg>
)

export const IconGitHub = (p: P) => (
  <svg {...base} {...p}>
    <path d="M10.25 14.25v-2.4c0-.72-.2-1.24-.58-1.6 2.1-.24 3.83-1.05 3.83-3.95 0-.87-.3-1.6-.82-2.2.13-.62.1-1.4-.18-2.1-.78 0-1.6.38-2.3.87a8.1 8.1 0 0 0-4.4 0C5.1 2.38 4.28 2 3.5 2c-.28.7-.31 1.48-.18 2.1-.52.6-.82 1.33-.82 2.2 0 2.9 1.73 3.71 3.83 3.95-.38.36-.58.88-.58 1.6v2.4" />
    <path d="M5.75 12.6c-1.55.5-2.35-.3-2.85-1.15-.25-.42-.6-.68-1.05-.72" />
  </svg>
)

export const IconLinkedIn = (p: P) => (
  <svg {...base} {...p}>
    <path d="M3.5 6.5v6.75M7 13.25V6.5M7 9.6c0-1.85 1.2-3.1 2.85-3.1S12.5 7.65 12.5 9.5v3.75" />
    <path d="M3.5 3.35h.01" strokeWidth={1.6} />
  </svg>
)

export const IconX = (p: P) => (
  <svg {...base} fill="currentColor" stroke="none" {...p}>
    <path d="M11.9 2h2.1L9.4 7.25 14.8 14h-4.2L7.3 9.8 3.5 14H1.4l4.9-5.6L1.2 2h4.3l3 3.9L11.9 2Zm-.74 10.8h1.16L4.9 3.14H3.66l7.5 9.66Z" />
  </svg>
)

export const IconArrowUp = (p: P) => (
  <svg {...base} {...p}>
    <path d="M8 13V3M4 7l4-4 4 4" />
  </svg>
)

export const IconArrowDown = (p: P) => (
  <svg {...base} {...p}>
    <path d="M8 3v10M4 9l4 4 4-4" />
  </svg>
)

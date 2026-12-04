export type Media = {
  /** sharp image shown inset on the frame */
  src: string
  alt: string
  /** desktop screenshots sit in a wide inset, mobile ones in a phone-shaped inset, art fills the frame */
  device: 'desktop' | 'mobile' | 'art'
  /** pre-blurred backdrop for this frame (defaults to the project's blur) */
  blur?: string
  /** object-position for the inset image */
  focus?: string
  /** intrinsic size of src, used to size the inset without layout shift */
  w?: number
  h?: number
  /** whether the blurred backdrop is light or dark where a label sits (measured at build time) */
  tone?: Tone
}

export type Tone = 'light' | 'dark'

/** a project's main image, 2:1 (its first screen): as pixels it is the home page's background, and sharp it heads
 *  its page */
export type Picture = {
  src: string
  /** 1200px wide, for small screens */
  small: string
  /** 48 by 24, to be shown pixelated */
  pixels: string
  w: number
  h: number
  alt: string
  /** how far across it its heart is (0 to 1, the middle unless it says): what a narrow screen shows of it */
  focus?: number
}

export type Section = { label: string; body: string }

export type Project = {
  slug: string
  title: string
  /** short category line shown under the title, e.g. "Warehouse platform" */
  kind: string
  year: string
  /** one-line description for the page and meta tags */
  summary: string
  stack: string[]
  links: { live?: string; repo?: string }
  /** glow colour for the cube when this project is in focus */
  accent: string
  picture: Picture
  media: Media[]
  /** a full-length capture of the live site (from the top down), panned through on its page, and its top
   *  blurred (the frame round it) */
  scroll?: { src: string; w: number; h: number; blur?: string }
  /** the written case study */
  sections: Section[]
}

export type Social = { label: string; href: string; handle: string; icon: 'github' | 'linkedin' | 'x' | 'mail' }

import { SITE } from './site'
import type { Project } from './types'

const role = SITE.title.toLowerCase()

/** each page's title, the same in its tab, in search results and on a shared link (see plugins/seo.ts) */
export const TITLES = {
  home: `${SITE.name}, ${role} and AI engineer`,
  about: `About ${SITE.name}, ${role}`,
  contact: `Contact ${SITE.name}, ${role}`,
  chat: `Chat with Qb, ${SITE.name}’s assistant`,
  missing: `Page not found: ${SITE.name}`,
  project: (p: Pick<Project, 'title' | 'kind'>) => `${p.title}: ${p.kind} by ${SITE.name}`,
}

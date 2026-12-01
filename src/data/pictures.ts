import type { Project } from './types'

/** the file of a project's picture this screen wants: the field and the project's page ask for the same one, so
 *  it is there already when the one hands over to the other */
export const pictureFor = (p: Project) =>
  window.innerWidth * Math.min(window.devicePixelRatio || 1, 2) > 1300 ? p.picture.src : p.picture.small

import { config } from '../config'
import { applyTheme, isDark } from '../state/theme'

/**
 * Every setting the tweak panel shows, tab by tab and group by group. A control is a setting in
 * src/config.ts ('cube.size', checked against it), or a CSS custom property ('--card-round') that a
 * stylesheet falls back from (`base` is that fallback, `auto` says so when the CSS works the value out
 * itself). Ranges are only where the sliders stop: a value can be typed past them.
 */
type Config = typeof config
export type ConfigKey = { [S in keyof Config]: `${S & string}.${keyof Config[S] & string}` }[keyof Config]
export type CssKey = `--${string}`
export type Value = number | string | boolean

type Common = {
  label: string
  note?: string
  /** read once, as the page loads: applies on reload */
  reload?: boolean
  /** what else the value sets (the page's colour behind the canvas, say); `isBase` once it is back to
   *  what config.ts has */
  effect?: (value: Value, isBase: boolean) => void
}
export type Range = Common & { kind: 'range'; key: ConfigKey; min: number; max: number; step: number; unit?: string }
export type CssRange = Common & {
  kind: 'range'
  key: CssKey
  min: number
  max: number
  step: number
  unit?: string
  base: number
  auto?: string
}
export type Control =
  | Range
  | CssRange
  | (Common & { kind: 'color'; key: ConfigKey })
  | (Common & { kind: 'toggle'; key: ConfigKey })
  | (Common & { kind: 'select'; key: ConfigKey; options: readonly (string | number)[] })

/** what a group's buttons do: hold the cube open; flick its blocks (or turn a slice); scramble its puzzle
 *  again; reload the page */
export type Action = 'open' | 'flick' | 'replay' | 'reload'
export type Group = { title: string; note?: string; actions?: Action[]; controls: Control[] }
export type Tab = { id: string; title: string; groups: Group[] }

export const isCss = (c: Control): c is CssRange => c.key.startsWith('--')

type More = { note?: string; unit?: string; reload?: boolean; effect?: Common['effect'] }
const num = (key: ConfigKey, label: string, min: number, max: number, step: number, more: More = {}): Control => ({
  kind: 'range',
  key,
  label,
  min,
  max,
  step,
  ...more,
})
const css = (
  key: CssKey,
  label: string,
  [min, max, step]: [number, number, number],
  base: number,
  unit: string,
  more: { note?: string; auto?: string } = {},
): Control => ({ kind: 'range', key, label, min, max, step, base, unit, ...more })
const color = (key: ConfigKey, label: string, more: Omit<More, 'unit'> = {}): Control => ({ kind: 'color', key, label, ...more })
const toggle = (key: ConfigKey, label: string, note?: string): Control => ({ kind: 'toggle', key, label, note })
const select = (key: ConfigKey, label: string, options: readonly (string | number)[], note?: string): Control => ({
  kind: 'select',
  key,
  label,
  options,
  note,
})

const PI = 3.1416

/** the page's own colour, under the canvas and in its fades, goes with the scene's (in the theme it is for) */
const pageColor = (v: Value, isBase: boolean, dark: boolean) => {
  if (isDark() !== dark) return
  if (isBase) document.documentElement.style.removeProperty('--bg')
  else document.documentElement.style.setProperty('--bg', String(v))
}

export const TABS: Tab[] = [
  {
    id: 'cube',
    title: 'Cube',
    groups: [
      {
        title: 'Pose',
        controls: [
          num('cube.size', 'Size', 0.4, 1.6, 0.01, { note: 'relative to its spot in the layout' }),
          num('cube.yaw', 'Turn', -PI, PI, 0.01, { unit: 'rad', note: 'the resting turn: which faces show' }),
          num('cube.pitch', 'Tilt', -1.57, 1.57, 0.01, { unit: 'rad' }),
          num('cube.sway', 'Sway', 0, 6, 0.05, { note: 'slow idle drift round the resting pose' }),
          num('cube.lean', 'Lean', 0, 2, 0.01, { note: 'towards the pointer (it is heavy: a little goes a long way)' }),
        ],
      },
      {
        title: 'Blocks',
        controls: [
          num('cube.gap', 'Gap', 0, 0.25, 0.001, { note: 'the groove between blocks, a share of a block' }),
          num('cube.rounding', 'Rounding', 0, 0.5, 0.005),
          num('cube.groove', 'Joint shade', 0, 1, 0.01, { note: 'how dark the joints between blocks are' }),
          color('cube.color', 'Plaster'),
          num('cube.roughness', 'Roughness', 0, 1, 0.01),
          num('cube.sheen', 'Sheen', 0, 1, 0.01, { note: 'velvety highlight at grazing angles' }),
          num('cube.sheenRoughness', 'Sheen softness', 0, 1, 0.01),
          num('cube.specular', 'Specular', 0, 1, 0.01),
          num('cube.envLight', 'Reflections', 0, 3, 0.01, { note: 'the studio round it' }),
        ],
      },
      {
        title: 'Letters',
        controls: [
          num('cube.letterDepth', 'Depth', 0, 8, 0.05, { note: 'how deep they are pressed in' }),
          num('cube.letterRelief', 'Relief', 0, 2, 0.01, { note: 'how strongly their walls catch the light' }),
          num('cube.letterWeight', 'Weight', 100, 900, 50),
          num('cube.letterSize', 'Size', 0.3, 1, 0.01, { note: 'a share of a block' }),
          num('cube.letterBevel', 'Bevel', 0, 12, 1, { unit: 'px', note: 'how soft their walls are' }),
        ],
      },
      {
        title: 'Light',
        controls: [
          num('cube.keyLight', 'Key', 0, 4, 0.01, { note: 'warm, from the upper left' }),
          color('cube.keyColor', 'Key colour'),
          num('cube.fillLight', 'Fill', 0, 3, 0.01),
          color('cube.fillSky', 'Fill from above'),
          color('cube.fillGround', 'Fill from below'),
          num('cube.tintLight', 'Tint lights', 0, 6, 0.05, { note: "two lights in the project's colours, orbiting it" }),
          num('cube.tintOrbit', 'Tint orbit', 0, 2, 0.01, { unit: 'rad/s' }),
        ],
      },
      {
        title: 'Spin & hover',
        controls: [
          num('cube.spin', 'Spin', 0, 1.5, 0.01, { unit: 'rad/s', note: 'the slow spin it picks up once the page is in' }),
          num('cube.momentum', 'Momentum', 0.1, 20, 0.1, { unit: 's', note: 'how long it takes to settle after a fling' }),
          toggle('cube.scrollSpin', 'Slice turn per project', 'scrolling the gallery turns one slice a full turn'),
          num('cube.hoverPop', 'Hover pop', 0, 1, 0.01, { note: 'how far a hovered block and its neighbours lift out' }),
        ],
      },
      {
        title: 'Parted',
        note: 'About, Contact and the chat part the blocks',
        actions: ['open', 'flick'],
        controls: [
          num('cube.open', 'Part', 0, 1.5, 0.01, { note: 'how far the blocks part' }),
          num('cube.partSpin', 'Block spin', 0, 4, 0.05, { unit: 'rad/s', note: 'each block turning on its own' }),
          num('cube.partRoom', 'Room', 1, 2.2, 0.01, { note: 'how far apart they sit, so turned blocks never touch' }),
          num('cube.partShrink', 'Shrink', 0, 0.6, 0.01),
          num('cube.partKick', 'Flick', 0, 20, 0.5, { unit: 'rad/s', note: 'a reply starting (or a click) flicks them round' }),
        ],
      },
      {
        title: 'Core',
        note: 'the orb at its centre, glowing while it is open',
        actions: ['open'],
        controls: [
          num('cube.coreGlow', 'Glow', 0, 6, 0.05),
          num('cube.coreHeat', 'Heat', 1, 10, 0.1, { note: 'how much brighter than white it burns: what blooms' }),
          num('cube.coreLight', 'Inner light', 0, 10, 0.1, { note: "on the blocks' inner faces" }),
          num('cube.hazeSize', 'Haze size', 0, 5, 0.05),
          num('cube.hazeOpacity', 'Haze', 0, 1, 0.01),
        ],
      },
      {
        title: 'Shadow & floor',
        controls: [
          num('cube.shadow', 'Shadow', 0, 1, 0.01, { note: 'how dark it is (0: none)' }),
          color('cube.shadowColor', 'Shadow colour'),
          num('cube.shadowSoftness', 'Softness', 0, 25, 0.5),
          select('cube.shadowMap', 'Detail', [64, 128, 256, 512, 1024], 'a smaller map blurs wider and softer'),
          num('cube.shadowDrop', 'Floor drop', 0, 6, 0.05, { note: "how far below the cube the floor is (cube sizes)" }),
          num('cube.floorTilt', 'Floor tilt', -1, 1, 0.01, { unit: 'rad', note: 'more, and it is seen more from above' }),
          num('cube.shadowAngle', 'Light angle', -PI, PI, 0.01, { unit: 'rad', note: 'where its light comes from, round the cube' }),
          num('cube.shadowSlant', 'Light slant', 0, 2, 0.01, { note: '0: straight down; more, a longer shadow' }),
          num('cube.floorGlow', 'Floor glow', 0, 3, 0.05, { note: 'the open core lighting the floor' }),
          num('cube.floorGlowSize', 'Floor glow size', 0, 8, 0.1),
        ],
      },
      {
        title: 'Puzzle',
        note: 'scrambled, it turns back to solved a quarter turn at a time',
        actions: ['replay'],
        controls: [
          num('cube.scramble', 'Scramble', 0, 40, 1, { note: 'quarter turns from solved (0: it appears solved)' }),
          num('cube.moveSeconds', 'Turn', 0.05, 2, 0.01, { unit: 's' }),
          num('cube.movePause', 'Pause', 0, 1, 0.01, { unit: 's' }),
        ],
      },
    ],
  },
  {
    id: 'lens',
    title: 'Lens',
    groups: [
      {
        title: 'Tilt-shift',
        note: 'a sharp band through the cube, blurring above and below it',
        controls: [
          num('cube.tiltShift', 'Blur', 0, 80, 1, { unit: 'px', note: 'its strongest' }),
          num('lens.band', 'Sharp band', 0, 1, 0.01, { note: "a share of the cube's size" }),
          num('lens.ramp', 'Ramp', 0.05, 3, 0.01, { note: 'how far it takes to reach full blur' }),
          num('lens.reach', 'Reach', 0, 3, 0.01, { note: "how far round the cube's middle (its sizes)" }),
          num('lens.edge', 'Edge softness', 0.01, 3, 0.01),
        ],
      },
      {
        title: 'Bloom',
        note: 'only the open core burns brighter than white, so only it blooms',
        actions: ['open'],
        controls: [
          num('cube.coreBloom', 'Strength', 0, 5, 0.05),
          num('cube.coreBloomRadius', 'Spread', 0, 1, 0.01),
          num('bloom.threshold', 'Threshold', 0, 3, 0.01, { note: 'what is brighter than this blooms (white is 1)' }),
          num('bloom.smoothing', 'Knee', 0, 1, 0.01),
        ],
      },
      {
        title: 'Backdrop',
        controls: [
          {
            kind: 'select',
            key: 'theme.mode',
            label: 'Theme',
            options: ['auto', 'light', 'dark'],
            note: "auto: the visitor's system decides",
            effect: () => applyTheme(),
          },
          color('backdrop.color', 'Page', {
            note: 'behind everything, by day (the page colour follows)',
            effect: (v, isBase) => pageColor(v, isBase, false),
          }),
          color('backdrop.dark', 'Page, after dark', { effect: (v, isBase) => pageColor(v, isBase, true) }),
          num('backdrop.glowSize', 'Glow spread', 0, 4, 0.01, { note: "the light round the cube, times its size" }),
          num('backdrop.glow', 'Glow', 0, 0.5, 0.005),
        ],
      },
    ],
  },
  {
    id: 'pixels',
    title: 'Pixels',
    groups: [
      {
        title: 'Blocks',
        controls: [
          num('pixels.size', 'Size', 4, 60, 1, { unit: 'px' }),
          num('pixels.phoneSize', 'Size, phone', 4, 40, 1, { unit: 'px' }),
          num('pixels.gap', 'Gap', 0, 0.8, 0.01, { note: 'a share of a block' }),
          num('pixels.rounding', 'Rounding', 0, 1, 0.01),
          num('pixels.light', 'Light', 0, 0.6, 0.01, { note: 'along their upper edge' }),
          num('pixels.saturation', 'Saturation', 0, 2.5, 0.01),
          num('pixels.contrast', 'Contrast', 0.4, 2, 0.01),
          num('pixels.whites', 'Whites', 0.2, 1, 0.01, { note: 'how bright white is as a block, by day' }),
          num('pixels.whitesDark', 'Whites, after dark', 0.2, 1, 0.01),
        ],
      },
      {
        title: 'Shape',
        controls: [
          select('pixels.show', 'Show', ['home', 'always'], 'always: drawn in round the cube on About, Contact and the chat'),
          num('pixels.reach', 'Reach', 0, 1.4, 0.01, { note: 'how tall the columns stand (1: the whole field)' }),
          num('pixels.taper', 'Taper', -0.5, 1, 0.01, { note: 'how much shorter the ones at the sides are' }),
          num('pixels.ends', 'Ends', 1, 40, 0.5, { note: 'over how many blocks they shrink away' }),
          num('pixels.endSize', 'End size', 0, 1, 0.01),
          num('pixels.ragged', 'Ragged ends', 0, 1, 0.01),
        ],
      },
      {
        title: 'Round the cube',
        controls: [
          num('pixels.clear', 'Room', 0, 2, 0.01, { note: "where the blocks start (the cube's sizes)" }),
          num('pixels.clearSoft', 'Softness', 0.01, 2, 0.01),
          num('pixels.clearSize', 'Size at the cube', 0, 1, 0.01),
        ],
      },
      {
        title: 'Motion',
        controls: [
          num('pixels.speed', 'Tempo', 0, 3, 0.01),
          num('pixels.sway', 'Ride', 0, 8, 0.05, { note: 'how far the columns ride up and down, in blocks' }),
          num('pixels.drift', 'Drift', 0, 3, 0.01, { note: 'and the blocks from side to side' }),
          num('pixels.breathe', 'Breathe', 0, 1, 0.01, { note: 'how much they swell and shrink' }),
          num('pixels.waves', 'Waves', 0, 3, 0.01, { note: 'the columns swelling and ebbing' }),
          num('pixels.beats', 'Beats', 0, 10, 0.1, { note: 'how often one ripples through' }),
          num('pixels.beatStrength', 'Beat strength', 0, 4, 0.05),
          num('pixels.attack', 'Attack', 1, 60, 0.5),
          num('pixels.release', 'Release', 0.5, 60, 0.1),
        ],
      },
      {
        title: 'Under the pointer',
        controls: [
          num('pixels.lens', 'Lens', 0, 500, 1, { unit: 'px', note: 'how far round it the picture shows' }),
          num('pixels.lensSoft', 'Softness', 0.02, 0.98, 0.01),
          num('pixels.push', 'Push', 0, 80, 0.5, { unit: 'px', note: 'the blocks round it, out of the way' }),
        ],
      },
      {
        title: 'Scrolling',
        controls: [
          num('pixels.stagger', 'Stagger', 0, 0.92, 0.01, { note: 'how far out of step the columns roll' }),
          num('pixels.chance', 'Chance', 0, 1, 0.01, { note: 'by chance, rather than from the middle out' }),
          num('pixels.rollGap', 'Gap', 0, 60, 1, { note: 'empty rows between two pictures' }),
        ],
      },
      {
        title: 'Opening',
        controls: [num('pixels.openSoft', 'Edge', 0.05, 0.9, 0.01, { note: 'how wide the edge is that they resolve across' })],
      },
    ],
  },
  {
    id: 'gallery',
    title: 'Gallery',
    groups: [
      {
        title: 'Spring',
        note: 'heavy: soft, a little under-damped, with mass',
        controls: [
          num('gallery.stiffness', 'Stiffness', 5, 200, 1),
          num('gallery.damping', 'Damping', 1, 60, 0.5),
          num('gallery.mass', 'Mass', 0.2, 5, 0.05),
          num('gallery.wheel', 'Wheel step', 4, 120, 1, { unit: 'px', note: 'how far a wheel pushes for one project' }),
          num('gallery.drag', 'Drag step', 0.1, 1.5, 0.01, { note: "a share of the window's height" }),
        ],
      },
      {
        title: "A project's page",
        controls: [
          num('gallery.scrollBase', 'Site scroll', 0.5, 30, 0.5, { unit: 's', note: 'a pass down the site and back up' }),
          num('gallery.scrollPerScreen', 'Per screen', 0, 10, 0.1, { unit: 's', note: 'more for every screen of the capture' }),
          css('--hero-round', 'Picture corners', [0, 80, 1], 20, 'px', { auto: '20px (16px on a phone)' }),
        ],
      },
    ],
  },
  {
    id: 'motion',
    title: 'Motion',
    groups: [
      {
        title: 'Pages',
        controls: [
          num('motion.open', 'Open', 0.2, 4, 0.05, { unit: 's', note: 'the pixels resolving into the picture' }),
          num('motion.close', 'Close', 0.2, 4, 0.05, { unit: 's' }),
          num('motion.next', 'Next project', 0.2, 4, 0.05, { unit: 's' }),
          num('motion.rise', 'Field grows in', 0.2, 5, 0.05, { unit: 's' }),
        ],
      },
      {
        title: 'About, Contact, chat',
        controls: [
          num('motion.reveal', 'Reveal', 0.1, 3, 0.05, { unit: 's', note: 'each block rising in' }),
          num('motion.revealStagger', 'Stagger', 0, 0.3, 0.005, { unit: 's' }),
          num('chat.wordMs', 'Reply, per word', 0, 300, 1, { unit: 'ms', note: "Qb's replies written out" }),
          num('chat.sentenceMs', 'After a sentence', 0, 1000, 10, { unit: 'ms' }),
        ],
      },
      {
        title: 'Intro',
        note: 'read once, as the page loads',
        actions: ['reload'],
        controls: [
          num('intro.cubeMs', 'Cube alone', 0, 5000, 50, { unit: 'ms', reload: true, note: 'before the page comes in round it' }),
          num('intro.maxMs', 'Longest wait', 500, 15000, 100, { unit: 'ms', reload: true }),
        ],
      },
    ],
  },
]

export const CONTROLS: Control[] = TABS.flatMap((t) => t.groups.flatMap((g) => g.controls))

/**
 * Settings for the cube, the lens, the pixel field, the gallery and the page's motion. In local development
 * the tweak panel (src/tweaks, press ` or its button) changes them live and copies what changed as JSON.
 */
export const config = {
  /** light or dark: as the visitor's system is set ('auto'), or always the one */
  theme: {
    mode: 'auto' as 'auto' | 'light' | 'dark',
  },

  cube: {
    // ---- size and pose
    /** size relative to its spot in the layout */
    size: 0.97,
    /** resting turn and tilt (radians): which faces show */
    yaw: -0.61,
    pitch: 0.86,
    /** slow idle drift around the resting pose (0 = still) */
    sway: 2.25,
    /** how much it leans towards the pointer (it is heavy: a little goes a long way) */
    lean: 0.3,

    // ---- blocks
    /** the groove between blocks, as a share of a block */
    gap: 0.015,
    /** corner rounding, as a share of a block */
    rounding: 0.1,
    color: '#f7f4ef',
    roughness: 1,
    /** velvety highlight at grazing angles, and how soft it is */
    sheen: 0,
    sheenRoughness: 0.8,
    /** how much the surface reflects: the highlights, and the studio around it */
    specular: 0.35,
    envLight: 0.55,
    /** how deep the letters are pressed in, and how strongly their walls catch the light */
    letterDepth: 2,
    letterRelief: 0.5,
    /** the letters themselves: weight, size (a share of a block) and how soft their walls are (px of blur
     *  on a 256px block) */
    letterWeight: 900,
    letterSize: 0.74,
    letterBevel: 3,
    /** how dark the joints between blocks are */
    groove: 0.1,

    // ---- light
    /** a warm key from the upper left, and a soft fill from the sky and the ground */
    keyLight: 0.15,
    keyColor: '#fff6ec',
    fillLight: 0.45,
    fillSky: '#ffffff',
    fillGround: '#cdc6bb',
    /** the two lights in the project's colours that orbit the cube, and their speed */
    tintLight: 0,
    tintOrbit: 0.1,
    /** while the cube is open, its centre glows in the project's colour this much (0 = not at all) */
    coreGlow: 1.85,
    /** and blooms: how much brighter than white the glowing sphere burns (only what is brighter than white
     *  blooms, so nothing else on the page does), how strongly it blooms, and how far the bloom spreads */
    coreHeat: 3,
    coreBloom: 1.5,
    coreBloomRadius: 0.84,
    /** the light at the centre (on the blocks' inner faces), and the haze round the orb: how wide (in the
     *  cube's units) and how strong */
    coreLight: 2.2,
    hazeSize: 1.9,
    hazeOpacity: 0.5,

    // ---- spin: once the page has come in round it, it keeps turning
    /** the slow spin it picks up */
    spin: 0.1,
    /** how long its momentum takes to settle (after the landing, or a fling), seconds */
    momentum: 6.3,
    /** while it is parted (About, Contact, the chat) the cube stops and each block turns on its own
     *  instead, this fast (radians a second) */
    partSpin: 0.5,
    /** turned, a block is wider: parted they sit at least this far apart (a share of their spacing) and
     *  this much smaller, so they never touch; and a reply starting (or a click) flicks each round this
     *  hard (radians a second) */
    partRoom: 1.3,
    partShrink: 0.12,
    partKick: 5,

    // ---- motion
    /** how far a hovered block (and its neighbours) lifts out */
    hoverPop: 0.31,
    /** turn one slice a full turn per project scrolled in the gallery */
    scrollSpin: true,
    /** how far the blocks part while About, Contact or the chat is open */
    open: 0.29,
    /** strongest blur of the tilt-shift lens, px */
    tiltShift: 26,

    // ---- the floor under the cube, and the shadow on it (from a light of its own)
    /** how dark the shadow is (0 = none), and its colour */
    shadow: 0.25,
    shadowColor: '#2a241e',
    /** how soft its edge is, and the detail it is drawn at (a smaller map blurs wider and softer) */
    shadowSoftness: 5,
    shadowMap: 256,
    /** how far below the cube the floor is, as a share of the cube's size */
    shadowDrop: 3,
    /** the floor's tilt on top of the cube's resting pitch (radians): more, and it is seen more from above */
    floorTilt: -0.1,
    /** where the shadow's light comes from: its direction around the cube (radians), and how slanted it is
     *  (0 = straight down, under the cube; more, a longer shadow falling further away) */
    shadowAngle: -3.14,
    shadowSlant: 0,
    /** while the cube is open, its glowing centre lights the floor under it in the project's colour, in a
     *  pool this wide (in the cube's units) */
    floorGlow: 0.8,
    floorGlowSize: 3.2,

    // ---- the puzzle
    /** quarter turns it starts away from solved, to turn back once it has appeared (0: it appears solved;
     *  changed in the tweak panel, it scrambles and solves again) */
    scramble: 0,
    /** seconds per turn, and the pause between turns */
    moveSeconds: 0.26,
    movePause: 0.06,
  },

  /**
   * The field behind the cube: the picture of the project in focus, as small blocks that keep moving (see
   * PixelField). Its columns stand like an equalizer's, their ends jumping and falling back; they ride up and
   * down in waves; scrolling rolls them on to the next picture; and under the pointer the blocks resolve into
   * the picture itself, which is what a click does to all of them.
   */
  pixels: {
    /** where it shows: with the gallery only, or behind the cube on About, Contact and the chat as well (drawn
     *  in to a small round of blocks) */
    show: 'always' as 'home' | 'always',

    // ---- the blocks
    /** how big one is, px, on a wide screen and on a phone */
    size: 13,
    phoneSize: 10,
    /** the gap round it (a share of its size), and its corners (a share of half its size) */
    gap: 0.08,
    rounding: 0.28,
    /** how much its upper edge catches the light */
    light: 0.1,
    /** the picture's colours as blocks: their saturation and contrast */
    saturation: 1.12,
    contrast: 1.04,
    /** how bright white is as a block, by day (so a white part of the picture shows on the page) and after
     *  dark (so it doesn't glare) */
    whites: 0.7,
    whitesDark: 0.82,

    // ---- the field's shape
    /** how tall the columns stand on average (1: the whole height of the field) */
    reach: 0.8,
    /** how much shorter the columns at the sides are */
    taper: 0.12,
    /** their ends: over how many blocks they shrink, how small they get, and how ragged they are */
    ends: 9,
    endSize: 0.18,
    ragged: 0.75,
    /** the room kept round the cube: where the blocks start (times its size), how softly, and how small they
     *  are right at it */
    clear: 0.4,
    clearSoft: 0.5,
    clearSize: 0.12,

    // ---- motion
    /** overall tempo */
    speed: 0.5,
    /** how much the columns swell and ebb in slow waves, how often a beat ripples through them and how hard,
     *  and how fast they jump up and fall back */
    waves: 0.5,
    beats: 1.2,
    beatStrength: 0.55,
    attack: 14,
    release: 5,
    /** how far the columns ride up and down, and the blocks from side to side (in blocks), and how much they
     *  swell and shrink as a wave passes */
    sway: 1.1,
    drift: 0.22,
    breathe: 0.28,

    // ---- under the pointer
    /** how far round it the blocks resolve into the picture, px, how softly (a share of that), and how far
     *  the blocks round that are pushed aside, px */
    lens: 130,
    lensSoft: 0.85,
    push: 16,

    // ---- scrolling on to the next picture
    /** how far out of step the columns roll (0: as one), how much of that is chance rather than from the
     *  middle out, and the empty rows between one picture and the next */
    stagger: 0.55,
    chance: 0.45,
    rollGap: 7,

    // ---- opening a project
    /** how wide the edge is that the pixels resolve across (a share of the way it has to go) */
    openSoft: 0.5,
  },

  /** the tilt-shift lens over the cube (its strongest blur is config.cube.tiltShift) */
  lens: {
    /** the sharp band through the cube, and how far above and below it the blur takes to reach full
     *  strength (shares of the cube's size) */
    band: 0.1,
    ramp: 0.8,
    /** how far round the cube's middle the lens reaches, and how soft its edge is (times the cube's size) */
    reach: 0.4,
    edge: 0.3,
  },

  /** what blooms: only what is brighter than this (white is 1), with this soft a knee. How strongly and how
   *  far is config.cube.coreBloom / coreBloomRadius */
  bloom: {
    threshold: 1.05,
    smoothing: 0.3,
  },

  /** the page behind everything, by day and after dark (drawn in WebGL; keep --bg in global.css and the
   *  theme-color in index.html the same), and the soft light round the cube in the project's colour: how far it
   *  spreads (times the cube's size) and how strong it is */
  backdrop: {
    color: '#f3f3f1',
    dark: '#101011',
    glowSize: 1.05,
    glow: 0.07,
  },

  /** scrolling through the projects */
  gallery: {
    // ---- the heavy spring it turns on (soft, a little under-damped, with mass)
    stiffness: 48,
    damping: 14.5,
    mass: 1.6,
    /** how far a wheel or trackpad has to push for one project, px, and a drag (a share of the window's height) */
    wheel: 24,
    drag: 0.42,
    /** the site scrolling on a project's page: seconds for a pass down and back up, plus this much for every
     *  screen its capture holds */
    scrollBase: 5,
    scrollPerScreen: 2.2,
  },

  /** how long the page's moves take, seconds */
  motion: {
    /** the field resolving into a project's picture, the picture going back to pixels, and a next project's
     *  pixels resolving into its picture */
    open: 1.35,
    close: 1.1,
    next: 1.25,
    /** the field growing in at first */
    rise: 1.6,
    /** About, Contact and the chat: each block rising in, and the stagger between them */
    reveal: 0.9,
    revealStagger: 0.07,
  },

  /** Qb's replies, written out a word at a time: ms a word, and the breath after a sentence */
  chat: {
    wordMs: 72,
    sentenceMs: 140,
  },

  /** the intro (on reload): how long the cube fades in on its own before the page follows, and the longest
   *  the page waits for the rest, ms */
  intro: {
    cubeMs: 1000,
    maxMs: 5000,
  },
}

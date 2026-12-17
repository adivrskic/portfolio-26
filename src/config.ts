/** Settings for the cube, the lens, the pixel field, the gallery and the page's motion. */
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
    letterRelief: 0.65,
    /** the letters themselves: weight, size (a share of a block) and how soft their walls are (px of blur
     *  on a 256px block) */
    letterWeight: 340,
    letterSize: 0.74,
    letterBevel: 2,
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
    /** from one spot to another (from the middle of the page to a panel's side, or down into a project's dock) it
     *  doesn't travel: it breaks up into pixels where it is, and comes together from them where it goes. How long
     *  each takes, seconds, and the largest its pixels get, px (never more than a seventh of the cube; on a phone,
     *  as the field's are there). A small move (the page settling, or the window changing size) is a glide of this
     *  long instead, seconds */
    pixelOut: 0.6,
    pixelIn: 0.7,
    pixelSize: 16,
    glide: 0.72,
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

    // ---- the puzzle
    /** quarter turns it starts away from solved, to turn back once it has appeared (0: it appears solved) */
    scramble: 0,
    /** seconds per turn, and the pause between turns */
    moveSeconds: 0.26,
    movePause: 0.06,
  },

  /**
   * The field behind the cube: the picture of the project in focus, as small blocks that keep moving (see
   * PixelField). They gather round the cube, thinning out further away, where they come loose as particles, and
   * ride up and down in waves. Moving on to another project, they draw back into the cube and come out of it again
   * with that project's picture. Under the pointer the columns sort their blocks by brightness and run together
   * into streaks under a lens that bulges them, and a click resolves all of them into the picture itself. On a
   * next-project card it is the same field in small, gathered round the card's middle.
   */
  pixels: {
    /** where it shows: with the gallery only, or behind the cube on About, Contact and the chat as well (gathered
     *  round it beside the text) */
    show: 'always' as 'home' | 'always',

    // ---- the blocks
    /** how big one is, px, on a wide screen and on a phone (16: a grid of about 4,500 on a 1440 by 900 screen,
     *  about 1,400 of them showing round the cube) */
    size: 16,
    phoneSize: 11,
    /** the gap round it (a share of its size), and its corners (a share of half its size) */
    gap: 0.16,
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
    /** how tall the columns stand on average, where the field doesn't gather (1: the whole height of the field; as
     *  it gathers, its edge is the round it gathers into instead: spread). As a project opens, they all stand tall */
    reach: 0.72,
    /** how much shorter the columns at the sides are */
    taper: 0.12,
    /** their ends: over how many blocks they shrink, how small they get, and how ragged they are */
    ends: 9,
    endSize: 0.18,
    ragged: 0.22,
    /** the room kept round the cube: where the blocks start (times its size), how softly, and how small they
     *  are right at it */
    clear: 0.4,
    clearSoft: 0.5,
    clearSize: 0.12,
    /** on the home page the field gathers round the cube, thinning out the further it is from it: how far it
     *  reaches from the cube's middle (times the cube's size, and never much past the field's edges), how
     *  much further across than up and down on a wide screen (1: as far), and from where (a share of the way
     *  out) its blocks start to grow fewer, smaller and fainter */
    spread: 2.1,
    spreadWide: 2,
    thinFrom: 0.4,
    /** how small the blocks are at the edge (a share of their size), and how soon they fade (1: evenly all the
     *  way out; more: sooner) */
    thinSize: 0.45,
    thinFade: 1.4,
    /** and towards the edge they come loose as particles: each in turn drifts out from the cube, shrinking and
     *  fading as it goes until it is gone, then fades in again where it was. How much (0: not at all), how long
     *  one lives on average, s, how far it drifts once all of them are loose, in blocks, and where in the
     *  thinning they start to come loose and where all of them are (0: where it starts, 1: the edge) */
    shed: 1,
    shedLife: 4.5,
    shedTravel: 4,
    shedFrom: 0.1,
    shedAll: 0.6,
    /** on About, Contact and the chat it gathers the same way round the cube beside the text: as far as this round
     *  it (times the cube's size, and no further across than a quarter of the page); and on a phone, where the
     *  text is under the cube, this far up and down and this many times as far across */
    panelSpread: 1.45,
    panelPhone: 1.05,
    panelPhoneWide: 1.6,

    // ---- motion
    /** overall tempo */
    speed: 0.24,
    /** how much the columns swell and ebb in slow waves, how often a beat ripples through them and how hard,
     *  and how fast they jump up and fall back */
    waves: 0.3,
    beats: 0.4,
    beatStrength: 0.26,
    attack: 3.5,
    release: 1.6,
    /** how far the columns ride up and down, and the blocks from side to side (in blocks), and how much they
     *  swell and shrink as a wave passes */
    sway: 0.6,
    drift: 0.08,
    breathe: 0.12,

    // ---- under the pointer
    /** a lens round it that bulges what it holds: how far it reaches, px, how strongly it magnifies right under it
     *  (0: not at all), and how much of the thinning it fills in there (1: all of it) */
    lens: 210,
    magnify: 0.7,
    lensFill: 0.8,
    /** and round it the columns sort their blocks by brightness, the brightest at the top, and run together into
     *  streaks, as in pixel sorting: how many columns either side of it, and how many blocks up and down in its own
     *  column (fewer further out) */
    sortColumns: 7,
    sortRows: 13,
    /** all of it is strongest round the middle of the field and lessens further out: at the field's edge it is this
     *  strong (a share of its strength in the middle, with fewer blocks sorted) and this big (a share of `lens`) */
    lensEdge: 0.25,
    lensEdgeSize: 0.6,

    // ---- moving on to another project
    /** the field draws back into the cube, blurring, over this long, s, and comes out of it with the next
     *  project's picture the way it first came in (see config.intro) */
    switchOut: 0.32,

    // ---- opening a project
    /** how wide the edge is that the pixels resolve across (a share of the way it has to go) */
    openSoft: 0.32,
    /** how far each block may be ahead of that edge or behind it (a share of its width), so the picture comes in
     *  block by block rather than as a smooth ring; and as the edge passes a block, how much it swells (a share of
     *  its size), catches the light (a share of the way to white, as the eye sees it) and is pushed out from the
     *  click (in blocks) */
    openRagged: 0.7,
    openSwell: 0.2,
    openGlint: 0.15,
    openRipple: 0.6,

    // ---- moving on
    /** from the home page to a panel and back (or wherever else the cube goes) the field doesn't follow the cube:
     *  it breaks up where it is, the outermost blocks first, each drifting out as it fades, and once the cube is
     *  there it gathers again round it, the middle first. How long each takes, seconds, and how far the blocks
     *  drift, in blocks */
    leave: 0.6,
    gather: 0.9,
    leaveDrift: 3,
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
    // ---- the heavy spring it turns on (soft, a little under-damped, with mass: about 1.1 s a step)
    stiffness: 34,
    damping: 13.3,
    mass: 1.8,
    /** how far a wheel or trackpad has to push for one project, px, and a drag (a share of the window's height) */
    wheel: 24,
    drag: 0.42,
    /** the space between two projects' steps on the line along the foot of the home page, px */
    stepGap: 4,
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

  /** Qb's replies, written out a letter at a time, each resolving out of pixels: ms a letter, the breath after
   *  a sentence, the visitor's own question (quicker: all of it is there at once), and how long a letter takes
   *  to resolve. Sending a question glides it up to the top of the column first, over this long (ms) */
  chat: {
    letterMs: 17,
    sentenceMs: 170,
    askLetterMs: 9,
    pixelMs: 420,
    glideMs: 620,
  },

  /** the intro (on reload): the loader's pixel cube turns until the first screen is in (or the longest the page
   *  waits, ms), and comes to rest. Then the cube blurs in where it was, from this blurred (px) over this long (ms);
   *  the pixel field follows after this long (ms), blurring in from this blur (px) over this long (ms), as it does
   *  again with each project the gallery moves on to; and the page after this much longer (ms) */
  intro: {
    maxMs: 6000,
    cubeBlur: 22,
    cubeBlurMs: 1100,
    fieldAfter: 420,
    fieldBlur: 9,
    fieldBlurMs: 1300,
    pageAfter: 520,
  },
}

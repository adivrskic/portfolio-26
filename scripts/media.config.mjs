// Which images (assets-src/<slug>/) become frames on each project page, in order, and what the project's
// picture shows (`picture`, its alt text). The picture is assets-src/<slug>/picture.png, 2:1: the first screen of
// the project, which `npm run pictures` catches from a live site. As pixels it is the home page's background, and
// sharp it heads the project's page (so its page's frames leave that screen out).
// `focus` is how far across it its heart is (0 to 1, 0.5 unless it says): what a phone's narrow screen shows of it.
// `crop` is { left, top, width, height } in px.
export default {
  plumeform: {
    picture: 'Plumeform’s home page: “Build a survey worth answering.” on dark green fluted glass, above a short survey',
    frames: [
      { src: 'gallery-2-modes.png', device: 'desktop', alt: 'Plumeform: one question at a time or all at once' },
      { src: '01-survey-builder.png', device: 'desktop', alt: 'The survey builder' },
      { src: '02-response-dashboard.png', device: 'desktop', alt: 'Response dashboard' },
      { src: 'live-mobile.png', device: 'mobile', alt: 'Plumeform on a phone' },
      { src: 'gallery-3-research.png', device: 'desktop', alt: 'Research-grade data quality features' },
      { src: '07-story-editor.png', device: 'desktop', alt: 'Story editor' },
      { src: 'gallery-4-results.png', device: 'desktop', alt: 'Live results' },
    ],
  },
  // its own pictures for the stores and LinkedIn (the dashboard's demo data), and the live site
  lantern: {
    picture: 'Lantern’s home page: “Authenticity for an AI-powered internet.” in front of an orange glow',
    frames: [
      { src: 'extension.png', device: 'desktop', alt: 'A score beside each post, and the card that explains it' },
      { src: 'dashboard-dark.png', device: 'desktop', alt: 'The dashboard' },
      { src: 'popup.png', device: 'desktop', alt: 'The whole page at a glance, from the toolbar' },
      { src: 'live-mobile.png', device: 'mobile', alt: 'Lantern on a phone' },
      { src: 'images.png', device: 'desktop', alt: 'A likelihood for images too, with what stood out' },
      { src: 'private.png', device: 'desktop', alt: 'Private pages are left alone' },
    ],
  },
  nautilus: {
    picture: 'The Nautilus home page: “The complete solution for warehouse intelligence” over a dark warehouse aisle',
    focus: 0,
    frames: [
      { src: 'live-desktop-3.png', device: 'desktop', alt: 'Scan once, done' },
      { src: 'live-desktop-4.png', device: 'desktop', alt: 'Your floor, modeled' },
      { src: 'live-mobile.png', device: 'mobile', alt: 'Nautilus on a phone' },
      { src: 'live-desktop-5.png', device: 'desktop', alt: 'Ask in plain English' },
      { src: 'og.png', device: 'desktop', alt: 'Nautilus Inventory' },
    ],
  },
  // the film's own frames and the panel's own screens (from the site's repository)
  'nautilus-home': {
    picture: 'The Nautilus site: “A private AI that runs your whole home”, above a landscape of grey facets',
    focus: 0,
    frames: [
      { src: 'film-room.png', device: 'desktop', alt: 'The great room from the site’s film, rendered in Blender' },
      { src: 'panel-rooms.png', device: 'desktop', alt: 'Rooms: every light is a column to drag' },
      { src: 'panel-climate.png', device: 'desktop', alt: 'Climate, room by room' },
      { src: 'phone-home.png', device: 'mobile', alt: 'The same home on a phone' },
      { src: 'panel-music.png', device: 'desktop', alt: 'Music, through the speakers' },
      { src: 'panel-privacy.png', device: 'desktop', alt: 'Everything that leaves the house, listed' },
      { src: 'film-point.png', device: 'desktop', alt: 'A Point, the voice tile, on the kitchen island' },
    ],
  },
  nimbus: {
    picture: 'Nimbus’s home page: a box to describe the site you want, over a wave of dots',
    frames: [
      { src: 'nimbus3.webp', device: 'desktop', alt: 'A generated site in the live preview' },
      { src: 'nimbus2.webp', device: 'desktop', alt: 'The customise panel' },
      { src: 'live-mobile.png', device: 'mobile', alt: 'Nimbus on a phone' },
      { src: 'live-desktop-2.png', device: 'desktop', alt: 'How Nimbus works' },
    ],
  },
  ljiljan: {
    picture: 'Ljiljan’s first screen: “Za koga učiš?” (who are you learning for?), and the reasons to choose from',
    frames: [
      { src: 'og.png', device: 'desktop', alt: 'Ljiljan: learn the language your family speaks' },
      { src: 'live-mobile.png', device: 'mobile', alt: 'Ljiljan on a phone' },
      { src: 'mark.png', device: 'art', alt: 'The Ljiljan lily mark' },
    ],
  },
  xsbl: {
    picture: 'XSBL’s home page: “No Bull. Make it xsbl.”, and a box for the address of a site to scan',
    frames: [
      { src: 'xsbl2.webp', device: 'desktop', alt: 'From scan to pull request', focus: 'left top' },
      { src: 'xsbl3.webp', device: 'desktop', alt: 'The XSBL dashboard' },
      { src: 'live-mobile.png', device: 'mobile', alt: 'XSBL on a phone' },
      { src: 'live-desktop-2.png', device: 'desktop', alt: 'Overlays do not work' },
    ],
  },
  // the app itself, run locally from its own build (a song from its library), at an iPad's landscape size; its
  // picture is its first screen (app-library.png), cut to 2:1 from the top
  keyfall: {
    picture: 'Keyfall’s first screen: “Play any song.” and a box for a YouTube link',
    frames: [
      { src: 'app-player.png', device: 'desktop', alt: 'Notes falling onto the 88 keys: the left hand in blue, the right in orange' },
      { src: 'app-sheet.png', device: 'desktop', alt: 'Sheet music above the keys, with chords and fingering' },
      { src: 'app-settings.png', device: 'desktop', alt: 'Practice settings: speed, loops and each hand' },
    ],
  },
  halo: {
    picture: 'Halo’s home page: a golden bust with a ring of neon light round its head, on black',
    frames: [
      { src: 'halo3.webp', device: 'desktop', alt: 'Halo with its live controls' },
      { src: 'live-mobile.png', device: 'mobile', alt: 'Halo on a phone' },
    ],
  },
  afs: {
    picture: 'The American Flooring Services home page, over a lobby with wood-clad columns',
    focus: 0,
    frames: [
      { src: 'afs-3.png', device: 'desktop', alt: 'Interactive map of states served' },
      { src: 'afs-4.png', device: 'mobile', alt: 'The state map on a phone' },
      { src: 'afs-1.png', device: 'desktop', alt: 'Brand partners and company figures' },
      { src: 'live-desktop-2.png', device: 'desktop', alt: 'The American Flooring advantage' },
    ],
  },
  // run locally with demo data (a fixed 9:41 AM, a seeded calendar and weather): a 1280x800 tablet at 2x; its
  // picture is its clock (time.png), cut to 2:1 round the middle
  dashboard: {
    picture: 'The dashboard’s clock, 9:41 on Thursday, with the day’s events over a photo of the Swiss Alps',
    focus: 0,
    frames: [
      { src: 'weather.png', device: 'desktop', alt: 'Weather, with the next 12 hours of rain' },
      { src: 'calendar.png', device: 'desktop', alt: 'The calendar beside the to-do and shopping lists' },
      { src: 'time-dark.png', device: 'desktop', alt: 'After sunset the theme turns dark on its own' },
      { src: 'calendar-dark.png', device: 'desktop', alt: 'The calendar at night' },
    ],
  },
  // the Chrome Web Store screenshots (from the extension's store/ folder); its picture is the first of them
  // (screenshot-1-panel.png), cut to 2:1 from the top
  earnings: {
    picture: 'Earnings Tracker for Prolific: “Your earnings, right on Prolific”, above its panel',
    focus: 0.1,
    frames: [
      { src: 'screenshot-2-studies.png', device: 'desktop', alt: 'Your history with each researcher, on the Studies page' },
      { src: 'screenshot-3-popup.png', device: 'desktop', alt: 'Approved and pending from the toolbar, on any tab' },
      { src: 'screenshot-4-insights.png', device: 'desktop', alt: 'A calendar of the year, and the hours you earn most' },
      { src: 'screenshot-5-reports.png', device: 'desktop', alt: 'Yearly reports for Excel, CSV or PDF' },
    ],
  },
  pinnacle: {
    picture: 'Pinnacle’s home page: “Building Financial Clarity for Your Future” on navy',
    frames: [
      { src: 'live-desktop-2.png', device: 'desktop', alt: 'Each service leads to a consultation' },
      { src: 'live-mobile.png', device: 'mobile', alt: 'Pinnacle on a phone' },
      { src: 'live-desktop-5.png', device: 'desktop', alt: 'The closing call to action' },
      { src: 'live-desktop-contact.png', device: 'desktop', alt: 'The consultation request form' },
    ],
  },
}

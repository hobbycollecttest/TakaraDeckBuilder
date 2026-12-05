// Shared by the three design options. Real games, real links, real card pictures.
const CR = (id) => `https://cookierunbraverse.com/data/en_storage/${id}.webp`
window.GAMES = [
  { k: 'hb', name: 'HORO-BEAT', logo: '/logos/horobeat.svg', inv: true, c: '#d23a2e', c2: '#d9b25f', deep: '#3a0e0b', n: '195 cards',
    cards: ['hb01-031-dr', 'hb01-033-sec', 'hb01-002-dr', 'hb01-014-dr', 'hb01-030-dr'].map((x) => `/cards/horobeat/en/${x}.webp`),
    play: '/play', build: '/horobeat', learn: '/how-to-play', line: 'A supernatural battle game by Takara Tomy. Fight across five lines with your Horobeat.' },
  { k: 'hq', name: 'Haikyu!! VOBACA!! BREAK', logo: '/logos/haikyu.svg', inv: true, c: '#f07800', c2: '#ffffff', deep: '#1c1206', n: '707 cards',
    cards: ['hv-p01-017-secret', 'hv-p01-001-secret', 'hv-p01-005-secret', 'hv-p01-020-secret', 'hv-p01-004-ultimate'].map((x) => `/cards/haikyu/en/${x}.webp`),
    play: '/haikyu/play', build: '/haikyu', learn: '/haikyu/rules', line: 'Volleyball as a card game. Serve, receive, set and attack to take the set.' },
  { k: 'cr', name: 'CookieRun: Braverse', logo: '/logos/cookierun.webp', inv: false, c: '#8a2be2', c2: '#fcd946', deep: '#26004d', n: '2,287 cards',
    cards: ['CQo4UaGjVxvPh9wuJFjicw', 'P4p94quT_vgDozYLtL3WhQ', 'mL8M1J_t1h1AdgzdO-rVKg', 'Sr8X9G4YAkN1KWdLmND7oA', 'akTYuuoo7bTVL9Ehc3LFdg'].map(CR),
    play: null, build: '/cookierun', learn: null, line: 'Cookies battle with HP cards and FLIP effects. The deck builder is open, and the simulator is being built.' },
]
window.NEWS = [
  ['Dec 5', 'CookieRun: Braverse joins with a deck builder for all 2,287 cards.'],
  ['Dec 5', 'The site can now be read in nine more languages.'],
  ['Dec 3', 'Deck win rates from real matches, and a This week page.'],
  ['Dec 3', 'Haikyu!! online play: find a match, clocks, emotes and replays.'],
]

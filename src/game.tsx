import type { ReactNode } from 'react'

// What every game's cards share. Each game adds its own fields on top.
export type Card = { id: string; no: string; name: string; jp: string; set: string; rarity: string; type: string; artist: string; v?: number }
export type View = 'en' | 'jp'
export type Deck = Record<string, number>
export type Entry = { card: Card; n: number }

export type Filter = {
  key: string
  title: string
  kind: 'chips' | 'checks' | 'nums' | 'select'
  options: string[]
  label?: (option: string) => string
  cols?: number // buttons per row for 'nums'
  values: (c: Card) => string[] // a card passes when one of its values is picked
}

export type Game = {
  key: string
  title: string // short name in the header
  fullName: string
  path: string
  links: { label: string; href: string }[]
  cards: Card[]
  deckSize: number
  maxCopies: number
  copyKey: (c: Card) => string
  typeLimits: Record<string, number> // most cards of a type allowed in one deck
  outside?: string[] // card types kept beside the deck (an Extra Deck): they do not count toward the deck size
  oneLanguage?: boolean // cards come in one language, so there is no card language switch
  noSim?: boolean // no simulator yet: nothing to show for win rates
  deckRule?: (entries: Entry[]) => string | null // a deck rule beyond size, copies and type limits (Marvel Hero Rush: at most 2 colors)
  deckPic?: (c: Card) => string // where the deck picture gets a card's picture, when it differs from img
  rulesLine: string
  types: string[]
  filters: Filter[]
  sorts: { key: string; label: string; cmp: (a: Card, b: Card) => number }[]
  deckSort: (a: Card, b: Card) => number
  tags: string[] // colors or schools: shown as dots and used to filter public decks
  tagHex: Record<string, string>
  tagsOf: (c: Card) => string[]
  tagMin: number // cards of a tag a deck needs before the tag is shown on it
  pip: (c: Card) => { text: string; color: string; ink?: string }
  curve: { title: string; labels: string[]; bucket: (c: Card) => number | null }
  extraStats: (entries: Entry[]) => [string, number | string][]
  search: (c: Card) => string
  img: (c: Card, view: View, large?: boolean) => string
  facts: (c: Card) => [string, string | number | null][]
  body: (c: Card) => ReactNode
  footer: string
  /** Automatic deck builder: fills a deck from a few picks, and suggests cards with a reason. Loaded only when used. */
  auto?: () => Promise<{ fill: (deck: Deck, publicDecks: Deck[]) => { deck: Deck; added: Deck; notes: string[] }; suggest: (deck: Deck, publicDecks: Deck[]) => { id: string; why: string; syn: string[] }[] }>
}

export const store = {
  get<T>(key: string, fallback: T): T {
    try {
      const v = localStorage.getItem(key)
      return v ? (JSON.parse(v) as T) : fallback
    } catch {
      return fallback
    }
  },
  set(key: string, value: unknown) {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* private mode: the deck still works for this visit */
    }
  },
}

export const GAMES = [
  { key: 'cookierun', title: 'CookieRun: Braverse', path: '/cookierun', logo: '/logos/cookierun.webp' },
  { key: 'horobeat', title: 'HORO-BEAT', path: '/horobeat', logo: '/logos/horobeat.svg' },
  { key: 'haikyu', title: 'Haikyu!! VOBACA!! BREAK', path: '/haikyu', logo: '/logos/haikyu.svg' },
  { key: 'marvel', title: 'Marvel Hero Rush', path: '/marvel', logo: '/logos/marvel.webp' },
]

/** The bar at the top of every page: the site name, then one tab per game. */
export function GamesBar({ current }: { current: string }) {
  return (
    <nav className="games" aria-label="Choose a game">
      <a className="home" href="/" data-noi18n>TCGsimu</a>
      {GAMES.map((g) => (
        <a key={g.key} href={g.path} className={g.key === current ? 'on' : ''} aria-current={g.key === current ? 'page' : undefined}>
          <img src={g.logo} alt={g.title} />
        </a>
      ))}
    </nav>
  )
}

/** The menu under the header. The deck builder shows it as buttons for its own sections; other pages link to them. */
export const MENUS: Record<string, { label: string; href: string }[]> = {
  horobeat: [
    { label: 'Deck builder', href: '/horobeat' }, { label: 'Public decks', href: '/horobeat?show=decks' }, { label: 'Matchups', href: '/horobeat?show=matchups' },
    { label: 'Play', href: '/play' }, { label: 'Learn to play', href: '/how-to-play' }, { label: 'Story', href: '/horobeat/story' }, { label: 'Leaderboard', href: '/horobeat/leaderboard' }, { label: 'Rules', href: '/rules' },
  ],
  cookierun: [
    { label: 'Deck builder', href: '/cookierun' }, { label: 'Public decks', href: '/cookierun?show=decks' }, { label: 'Matchups', href: '/cookierun?show=matchups' }, { label: 'Play', href: '/cookierun/play' },
    { label: 'Learn to play', href: '/cookierun/learn-to-play' }, { label: 'Leaderboard', href: '/cookierun/leaderboard' }, { label: 'Rules', href: '/cookierun/rules' },
  ],
  haikyu: [
    { label: 'Deck builder', href: '/haikyu' }, { label: 'Public decks', href: '/haikyu?show=decks' }, { label: 'Matchups', href: '/haikyu?show=matchups' },
    { label: 'Play', href: '/haikyu/play' }, { label: 'Learn to play', href: '/haikyu/learn-to-play' }, { label: 'Leaderboard', href: '/haikyu/leaderboard' }, { label: 'Rules', href: '/haikyu/rules' },
  ],
  marvel: [
    { label: 'Deck builder', href: '/marvel' }, { label: 'Public decks', href: '/marvel?show=decks' }, { label: 'Matchups', href: '/marvel?show=matchups' }, { label: 'Play', href: '/marvel/play' },
    { label: 'Learn to play', href: '/marvel/learn-to-play' }, { label: 'Leaderboard', href: '/marvel/leaderboard' }, { label: 'Rules', href: '/marvel/rules' },
  ],
}
export function SiteMenu({ game, current }: { game: string; current: string }) {
  return (
    <nav className="tabs" aria-label="Sections">
      {(MENUS[game] || []).map((m) => <a key={m.href} href={m.href} className={m.href === current ? 'on' : ''} aria-current={m.href === current ? 'page' : undefined}>{m.label}</a>)}
    </nav>
  )
}

import type { ReactNode } from 'react'
import raw from '../marvel.json'
import type { Card, Entry, Game } from '../game'

type MH = Card & { alt: number; color: string; lv: number; r: number; power: number; trait: string; text: string; pic: string }
const CARDS = raw as MH[]
const h = (c: Card) => c as MH
const COLORS = ['Red', 'Yellow', 'Green', 'Blue', 'Orange', 'Purple']
const HEX: Record<string, string> = { Red: '#d8262d', Yellow: '#f0b400', Green: '#2c9a52', Blue: '#1f6fd6', Orange: '#f07a1a', Purple: '#7d3cc8' }
const RARITIES = ['C', 'R', 'SR', 'UR', 'HR', 'MR', 'MR-C', 'MR-RP', 'GR', 'R-F', 'SEC', 'SEC-C', 'SEC-RP', 'ER', 'TR', 'PR']
const LEVELS = ['1', '2', '3', '4', '5', '6']
// Sets in release order: boosters, then starter decks, then promos and event packs.
const SET_RANK: Record<string, number> = { BP: 0, SP: 1, LP: 2, SD: 3, TB: 4, EB: 5, PB: 6 }
const setRank = (c: Card) => {
  const m = /^([A-Z]+)(\d*)/.exec(c.no) || ['', 'Z', '0']
  return (SET_RANK[m[1]] ?? 9) * 1000 + Number(m[2] || 0)
}
const firstOf = new Map<string, Card>()
for (const c of CARDS) if (!firstOf.has(c.set)) firstOf.set(c.set, c)
const SETS = [...firstOf.keys()].sort((a, b) => setRank(firstOf.get(a)!) - setRank(firstOf.get(b)!) || a.localeCompare(b))
const byNo = (a: Card, b: Card) => setRank(a) - setRank(b) || a.no.localeCompare(b.no) || h(a).alt - h(b).alt
const byName = (a: Card, b: Card) => a.name.localeCompare(b.name)
const TRAITS = [...new Set(CARDS.flatMap((c) => c.trait.split('/')).filter(Boolean))].sort()
export const PIC_HOST = 'https://fgwemz4ljwcf6j6h.public.blob.vercel-storage.com/images/'

// Effect words in capitals (TRIG, AUTO, ACTI, COUNTER, UNIQUE, BLOCK...) are shown bold like on the card.
function rich(text: string): ReactNode[] {
  return text.split(/(COUNTER·ACTI|TRIG|AUTO|ACTI|【[^】]+】)/).map((part, i) =>
    /^(COUNTER·ACTI|TRIG|AUTO|ACTI)$/.test(part) ? <b key={i} className="mh-kind">{part}</b> : /^【.+】$/.test(part) ? <b key={i}>{part}</b> : part,
  )
}

/** At most 2 colors in a deck. */
function colorRule(entries: Entry[]): string | null {
  const colors = [...new Set(entries.map((e) => h(e.card).color))]
  return colors.length > 2 ? `A deck can use at most 2 colors (this one has ${colors.length}: ${colors.join(', ')})` : null
}

const game: Game = {
  key: 'marvel',
  title: 'Marvel Hero Rush',
  fullName: 'MARVEL HERO RUSH',
  path: '/marvel',
  links: [{ label: 'Play', href: '/marvel/play' }, { label: 'Learn to play', href: '/marvel/learn-to-play' }, { label: 'Leaderboard', href: '/marvel/leaderboard' }, { label: 'Rules', href: '/marvel/rules' }],
  cards: CARDS,
  deckSize: 50,
  maxCopies: 3,
  // Up to 3 cards with the same name.
  copyKey: (c) => c.name,
  typeLimits: {},
  oneLanguage: true,
  noSim: true,
  deckRule: colorRule,
  rulesLine: 'A deck is exactly 50 characters in at most 2 colors, with up to 3 cards of the same name. The 9 Rush Point cards sit beside it as the Rush Deck.',
  types: ['Character'],
  filters: [
    { key: 'color', title: 'Color', kind: 'chips', options: COLORS, values: (c) => [h(c).color] },
    { key: 'lv', title: 'Level', kind: 'nums', cols: 6, options: LEVELS, values: (c) => [String(h(c).lv)] },
    { key: 'r', title: 'Range (R)', kind: 'nums', cols: 6, options: ['0', '1', '2', '3', '4', '5'], values: (c) => [String(h(c).r)] },
    { key: 'kw', title: 'Ability', kind: 'checks', options: ['COUNTER', 'UNIQUE', 'BLOCK', 'No effect'], values: (c) => {
      const t = h(c).text
      return [...['COUNTER', 'UNIQUE', 'BLOCK'].filter((k) => new RegExp(`(^|【|\\n)${k}(\\(|（|】| |$)`).test(t)), ...(t ? [] : ['No effect'])]
    } },
    { key: 'trait', title: 'Feature', kind: 'select', options: TRAITS, values: (c) => h(c).trait.split('/') },
    { key: 'rarity', title: 'Rarity', kind: 'nums', cols: 4, options: RARITIES, values: (c) => [c.rarity] },
    { key: 'set', title: 'Set', kind: 'select', options: SETS, values: (c) => [c.set] },
  ],
  sorts: [
    { key: 'number', label: 'Card number', cmp: byNo },
    { key: 'name', label: 'Name', cmp: (a, b) => byName(a, b) || byNo(a, b) },
    { key: 'lv', label: 'Level', cmp: (a, b) => h(a).lv - h(b).lv || byNo(a, b) },
    { key: 'power', label: 'Power', cmp: (a, b) => h(b).power - h(a).power || byNo(a, b) },
  ],
  deckSort: (a, b) => h(a).lv - h(b).lv || COLORS.indexOf(h(a).color) - COLORS.indexOf(h(b).color) || byName(a, b) || byNo(a, b),
  tags: COLORS,
  tagHex: HEX,
  tagsOf: (c) => [h(c).color],
  tagMin: 4,
  pip: (c) => ({ text: String(h(c).lv), color: HEX[h(c).color] || '#888', ink: h(c).color === 'Yellow' ? '#111' : undefined }),
  curve: { title: 'Levels', labels: LEVELS, bucket: (c) => h(c).lv - 1 },
  extraStats: (entries) => {
    const count = (f: (c: MH) => boolean) => entries.reduce((a, e) => a + (f(h(e.card)) ? e.n : 0), 0)
    return [['Free to call (Lv1 to 3)', count((c) => c.lv <= 3)], ['COUNTER cards', count((c) => /(^|\n|】)COUNTER(\(|（|】)/.test(c.text))]]
  },
  search: (c) => `${c.name} ${c.no} ${h(c).text} ${h(c).color} ${h(c).trait}`,
  img: (c) => `${PIC_HOST}${h(c).pic}.webp`,
  deckPic: (c) => `/api/pic?g=marvel&id=${h(c).pic}`,
  facts: (c0) => {
    const c = h(c0)
    return [['Color', c.color], ['Level', c.lv], ['Range (R)', c.r], ['Power', c.power], ['Features', c.trait.replace(/\//g, ', ')], ['Set', c.set], ['Number', `${c.no} ${c.rarity}`]]
  },
  body: (c0) => <>{h(c0).text.split('\n').filter(Boolean).map((line, i) => <p key={i} className="text">{rich(line)}</p>)}</>,
  footer: 'MARVEL HERO RUSH card images and text © MARVEL. Card pictures from the official card list.',
}
export default game

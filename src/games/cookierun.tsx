import type { ReactNode } from 'react'
import raw from '../cookierun.json'
import type { Card, Game } from '../game'

type CR = Card & { alt: number; color: string; lv: number | null; hp: number | null; text: string; pic: string }
const CARDS = raw as CR[]
const h = (c: Card) => c as CR
const TYPES = ['Cookie', 'FLIP', 'Item', 'Trap', 'Stage', 'Extra']
const COLORS = ['Red', 'Yellow', 'Green', 'Blue', 'Purple', 'Black', 'Pure']
const HEX: Record<string, string> = { Red: '#e23a2e', Yellow: '#e8a800', Green: '#2e9e4b', Blue: '#1c7fe6', Purple: '#8a3fd1', Black: '#33313a', Pure: '#ffffff' }
const RARITIES = ['C', 'U', 'R', 'SR', 'SSR', 'UR', 'SUR', 'SEC', 'EXR', 'GXR', 'P']
const LEVELS = ['1', '2', '3']
// Level 5 exists (Dark Enchantress Cookie), level 4 does not.
const LEVEL_FILTER = ['1', '2', '3', '5']
// Sets in release order: boosters, then starter decks, then promos.
const setRank = (c: Card) => {
  const m = /^([A-Z]+)(\d*)/.exec(c.no) || ['', 'Z', '0']
  return ({ BS: 0, ST: 1 }[m[1]] ?? 2) * 1000 + Number(m[2] || 0)
}
const firstOf = new Map<string, Card>()
for (const c of CARDS) if (!c.alt && c.set !== 'Promo Card' && !firstOf.has(c.set)) firstOf.set(c.set, c)
const SETS = [...new Set(CARDS.map((c) => c.set))].sort((a, b) => (firstOf.get(a) ? setRank(firstOf.get(a)!) : 9e6) - (firstOf.get(b) ? setRank(firstOf.get(b)!) : 9e6) || a.localeCompare(b))
const num = (c: Card) => c.no.replace(/\d+/g, (d) => d.padStart(4, '0'))
const byNo = (a: Card, b: Card) => setRank(a) - setRank(b) || num(a).localeCompare(num(b)) || h(a).alt - h(b).alt
const byName = (a: Card, b: Card) => a.name.localeCompare(b.name)
const level = (c: Card) => (h(c).lv == null ? null : Math.min(h(c).lv!, 3))
const typeRank = (c: Card) => TYPES.indexOf(c.type)

// Costs are written [R], [Y]... in card text; they are shown as colored dots like on the card.
const ENERGY: Record<string, string> = { R: 'Red', Y: 'Yellow', G: 'Green', B: 'Blue', P: 'Purple', K: 'Black', N: 'Any' }
function rich(text: string): ReactNode[] {
  return text.split(/(\[[RYGBPKN]\])/).map((part, i) => {
    const k = /^\[([RYGBPKN])\]$/.exec(part)?.[1]
    return k ? <i key={i} className="energy" style={{ background: HEX[ENERGY[k]] || '#b9b2a6' }} title={`${ENERGY[k]} energy`} aria-label={`${ENERGY[k]} energy`} /> : part
  })
}

const game: Game = {
  key: 'cookierun',
  title: 'CookieRun: Braverse',
  fullName: 'CookieRun: Braverse',
  path: '/cookierun',
  links: [{ label: 'Play', href: '/cookierun/play' }, { label: 'Learn to play', href: '/cookierun/learn-to-play' }, { label: 'Rules', href: '/cookierun/rules' }, { label: 'Comprehensive rules', href: '/cookierun/comprehensive-rules' }, { label: 'FAQ', href: '/cookierun/faq' }],
  cards: CARDS,
  deckSize: 60,
  maxCopies: 4,
  // The rule counts copies by card number, so every printing of a number shares one limit.
  copyKey: (c) => c.no,
  typeLimits: { FLIP: 16, Extra: 6 },
  outside: ['Extra'],
  oneLanguage: true,
  noSim: true,
  rulesLine: 'A deck is exactly 60 cards, with up to 4 copies of the same card number and at most 16 FLIP cards. An Extra Deck of up to 6 Extra cards sits beside it.',
  types: TYPES,
  filters: [
    { key: 'color', title: 'Color', kind: 'chips', options: COLORS, values: (c) => [h(c).color] },
    { key: 'type', title: 'Type', kind: 'checks', options: TYPES, values: (c) => [c.type] },
    { key: 'lv', title: 'Level', kind: 'nums', cols: 4, options: LEVEL_FILTER, values: (c) => (h(c).lv == null ? [] : [String(h(c).lv)]) },
    { key: 'hp', title: 'HP', kind: 'nums', cols: 6, options: ['1', '2', '3', '4', '5', '6'], values: (c) => (h(c).hp == null ? [] : [String(h(c).hp)]) },
    { key: 'rarity', title: 'Rarity', kind: 'nums', cols: 4, options: RARITIES, values: (c) => [c.rarity] },
    { key: 'set', title: 'Set', kind: 'select', options: SETS, values: (c) => [c.set] },
  ],
  sorts: [
    { key: 'number', label: 'Card number', cmp: byNo },
    { key: 'name', label: 'Name', cmp: (a, b) => byName(a, b) || byNo(a, b) },
    { key: 'lv', label: 'Level', cmp: (a, b) => (h(a).lv ?? 99) - (h(b).lv ?? 99) || byNo(a, b) },
    { key: 'hp', label: 'HP', cmp: (a, b) => (h(b).hp ?? -1) - (h(a).hp ?? -1) || byNo(a, b) },
  ],
  deckSort: (a, b) => typeRank(a) - typeRank(b) || (h(a).lv ?? 99) - (h(b).lv ?? 99) || byName(a, b) || byNo(a, b),
  tags: COLORS,
  tagHex: HEX,
  tagsOf: (c) => [h(c).color],
  tagMin: 4,
  pip: (c) => ({ text: h(c).lv != null ? String(h(c).lv) : c.type[0], color: HEX[h(c).color] || '#888', ink: h(c).color === 'Pure' || h(c).color === 'Yellow' ? '#111' : undefined }),
  curve: { title: 'Cookie levels', labels: LEVELS, bucket: (c) => (c.type === 'Extra' || level(c) == null ? null : level(c)! - 1) },
  extraStats: (entries) => {
    const count = (t: string) => entries.reduce((a, e) => a + (e.card.type === t ? e.n : 0), 0)
    return [['FLIP cards', `${count('FLIP')}/16`], ['Extra Deck', `${count('Extra')}/6`]]
  },
  search: (c) => `${c.name} ${c.no} ${h(c).text} ${c.type} ${h(c).color}`,
  // Official card pictures, served by Devsisters.
  img: (c) => `https://cookierunbraverse.com/data/en_storage/${h(c).pic}.webp`,
  deckPic: (c) => `/api/pic?id=${h(c).pic}`,
  facts: (c0) => {
    const c = h(c0)
    return [['Type', c.type], ['Color', c.color], ['Level', c.lv], ['HP', c.hp], ['Set', c.set], ['Number', `${c.no} ${c.rarity}`]]
  },
  body: (c0) => <>{h(c0).text.split('\n').filter(Boolean).map((line, i) => <p key={i} className="text">{rich(line)}</p>)}</>,
  footer: 'Card images and text © Devsisters Corp. CookieRun: Braverse is a trademark of Devsisters Corp.',
  auto: () => import('./cr-autofill'),
}
export default game

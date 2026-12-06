// Practice decks for the CookieRun simulator: one per color, built only from cards the simulator can read.
import { DEFS, isCookie, playable, rules, type Def } from './engine.js'
import starters from './starters.json' with { type: 'json' }

export type DeckList = { name: string; color: string; ids: string[] }
const COLORS = ['Red', 'Yellow', 'Green', 'Blue', 'Purple']

/** A steady 60: mostly Cookies across the three levels, a few Items, Traps and one kind of Stage, at most 16 FLIP cards. */
function build(color: string): string[] {
  const seen = new Set<string>()
  const pool: Def[] = []
  for (const d of DEFS.values()) {
    if (d.color !== color || !playable(d.id) || seen.has(d.no) || d.set === 'Promo Card' || rules(d.id).special) continue
    seen.add(d.no)
    pool.push(d)
  }
  pool.sort((a, b) => a.no.localeCompare(b.no, undefined, { numeric: true }))
  const ids: string[] = []
  let flips = 0
  const take = (list: Def[], kinds: number, copies: number) => {
    for (const d of list.slice(0, kinds)) for (let i = 0; i < copies && ids.length < 60; i++) {
      if (d.type === 'FLIP') { if (flips >= 16) break; flips++ }
      ids.push(d.id)
    }
  }
  const lv = (n: number) => pool.filter((d) => d.type === 'Cookie' && d.lv === n)
  take(pool.filter((d) => d.type === 'FLIP'), 4, 4)
  take(lv(1), 4, 4)
  take(lv(2), 3, 4)
  take(lv(3), 2, 4)
  take(pool.filter((d) => d.type === 'Item'), 2, 2)
  take(pool.filter((d) => d.type === 'Trap'), 2, 3)
  take(pool.filter((d) => d.type === 'Stage'), 1, 2)
  // Top up with more Cookies if the color was short of something.
  for (const d of pool.filter((x) => x.type === 'Cookie')) for (let i = ids.filter((x) => x === d.id).length; i < 4 && ids.length < 60; i++) ids.push(d.id)
  return ids
}
export const PRACTICE: DeckList[] = COLORS.map((color) => ({ name: `${color} practice deck`, color, ids: build(color) }))

/** Checks a saved deck for the simulator and splits off its Extra Deck. */
export function expandDeck(deck: Record<string, number>): { ids: string[]; extra: string[]; error: string; missing: string[] } {
  const ids: string[] = []
  const extra: string[] = []
  const missing: string[] = []
  for (const [id, n] of Object.entries(deck)) {
    const d = DEFS.get(id)
    if (!d) return { ids: [], extra: [], error: 'This deck has a card the simulator does not know.', missing }
    if (!playable(id)) missing.push(d.name)
    for (let i = 0; i < n; i++) (d.type === 'Extra' ? extra : ids).push(id)
  }
  if (ids.length !== 60) return { ids, extra, error: `A deck needs exactly 60 cards (this one has ${ids.length}).`, missing }
  if (extra.length > 6) return { ids, extra, error: 'An Extra Deck holds at most 6 cards.', missing }
  if (!ids.some((id) => isCookie(DEFS.get(id)!) && !rules(id).special)) return { ids, extra, error: 'A deck needs at least one Cookie without Special Play.', missing }
  if (missing.length) return { ids, extra, error: `Not in the simulator yet: ${[...new Set(missing)].slice(0, 6).join(', ')}${new Set(missing).size > 6 ? ' and more' : ''}.`, missing }
  return { ids, extra, error: '', missing }
}

/** The official starter decks, ST1 to ST11, by card number and count (lists as shown on CookieRift, 2026-12-06). */
export type Starter = { key: string; name: string; ids: string[]; extra: string[]; error: string }
export const STARTERS: Starter[] = Object.entries(starters as Record<string, { name: string; cards: Record<string, number> }>).map(([key, st]) => {
  const byNo = new Map<string, string>()
  for (const d of DEFS.values()) if (!byNo.has(d.no)) byNo.set(d.no, d.id)
  const deck: Record<string, number> = {}
  let lost = ''
  for (const [no, n] of Object.entries(st.cards)) { const id = byNo.get(no); if (id) deck[id] = n; else lost = no }
  const { ids, extra, error } = expandDeck(deck)
  return { key, name: `${st.name} (${key})`, ids, extra, error: lost ? `Card ${lost} is missing.` : error }
})

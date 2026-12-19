// Practice decks for the MARVEL HERO RUSH simulator: one per color, built from the cards of that color whose text
// the simulator carries out in full first. These are practice decks, not the official starter deck lists.
import { DEFS, playable, type Def } from './engine.js'

export type DeckList = { key: string; name: string; color: string; ids: string[] }
const THEMES: [string, string][] = [['Red', 'Reality'], ['Yellow', 'Mind'], ['Blue', 'Space'], ['Green', 'Time'], ['Orange', 'Orange'], ['Purple', 'Purple']]
/** How many of each Lv a steady 50 holds: mostly free Lv1 to 3, a few big Lv4 to 6 to call by retreating. */
const CURVE: Record<number, number> = { 1: 9, 2: 10, 3: 13, 4: 7, 5: 5, 6: 6 }

function build(color: string): string[] {
  const seen = new Set<string>()
  const pool: Def[] = []
  for (const d of DEFS.values()) {
    if (d.color !== color || seen.has(d.no)) continue
    seen.add(d.no)
    pool.push(d)
  }
  // Fully understood cards first, then the stronger ones for their Lv.
  const rank = (d: Def) => (playable(d.id) ? 100000 : 0) + d.power + d.r * 300
  pool.sort((a, b) => rank(b) - rank(a) || a.no.localeCompare(b.no, undefined, { numeric: true }))
  const ids: string[] = []
  const names = new Map<string, number>()
  const add = (d: Def) => {
    const n = names.get(d.name) ?? 0
    if (n >= 3 || ids.length >= 50) return false
    names.set(d.name, n + 1)
    ids.push(d.id)
    return true
  }
  for (const [lv, want] of Object.entries(CURVE)) {
    let got = 0
    for (const d of pool.filter((x) => x.lv === Number(lv))) for (let i = 0; i < 3 && got < want; i++) if (add(d)) got++
  }
  // Top up from the rest of the color if a Lv was short.
  for (const d of pool) while (ids.length < 50 && add(d)) { /* keep adding */ }
  return ids
}
export const PRACTICE: DeckList[] = THEMES.map(([color, theme]) => ({ key: color.toLowerCase(), name: theme === color ? `${color} practice deck` : `${color} practice deck (${theme})`, color, ids: build(color) }))

/** Checks a saved deck for the simulator. Cards with effects the simulator does not carry out yet are allowed and listed in `manual`. */
export function expandDeck(deck: Record<string, number>): { ids: string[]; error: string; manual: string[] } {
  const ids: string[] = []
  const manual: string[] = []
  const names = new Map<string, number>()
  const colors = new Set<string>()
  for (const [id, n] of Object.entries(deck)) {
    const d = DEFS.get(id)
    if (!d) return { ids: [], error: 'This deck has a card the simulator does not know.', manual }
    if (!playable(id)) manual.push(d.name)
    colors.add(d.color)
    names.set(d.name, (names.get(d.name) ?? 0) + n)
    for (let i = 0; i < n; i++) ids.push(id)
  }
  if (ids.length !== 50) return { ids, error: `A deck needs exactly 50 characters (this one has ${ids.length}).`, manual }
  if (colors.size > 2) return { ids, error: 'A deck uses at most 2 colors.', manual }
  const many = [...names].find(([, n]) => n > 3)
  if (many) return { ids, error: `At most 3 cards with the same name (${many[0]}).`, manual }
  return { ids, error: '', manual: [...new Set(manual)] }
}

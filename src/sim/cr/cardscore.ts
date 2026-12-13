// Card scores for the CookieRun bot and the deck builder (Jeff, 2026-12-13: "score all the cards relative to its use, level, card type,
// this way it can help us build decks, find synergies and play better"). Built by tools/cookierun/card-scores.ts, which explains the scoring.
// The score is 0 to 100 against cards of the same type and level (a LV.1 Cookie against LV.1 Cookies, a Trap against Traps).
import scores from './card-scores.json' with { type: 'json' }

export type CardScore = {
  /** 0 to 100: 60% what the card's text does for its type and level, 40% how much players run it, nudged by how it did in judged games. */
  s: number
  /** Power alone (what the text does), 0 to 100 inside its type and level. */
  p: number
  /** What the card is for: Attacker, Removal, Draw, Heal, Trap defense, Ramp, Protect (tuck), Disrupt ... */
  r: string[]
  /** What it works with: its tag ([Arena] ...), Break-area engine or fill, Tuck, Bottom reveal, Sacrifice, Afterlife, Support-area loop ... */
  y: string[]
  /** Partner cards by name: the cards it names, the best cards of a tag it asks for, and cards that feed its engine. */
  w: string[]
}
const S = scores as Record<string, CardScore>
const NONE: CardScore = { s: 50, p: 50, r: [], y: [], w: [] }

/** The score entry of a card, by its number and name (every printing of a card shares one entry). */
export const scoreOf = (d: { no: string; name: string }): CardScore => S[`${d.no}|${d.name}`] ?? NONE
/** The card's score, 0 to 100 (50 when the card is unknown). */
export const cardScore = (d: { no: string; name: string }) => scoreOf(d).s
/** Does card b feed card a's engine, or does a name b? */
export const partners = (a: { no: string; name: string }, b: { no: string; name: string }) => scoreOf(a).w.includes(b.name) || scoreOf(b).w.includes(a.name)

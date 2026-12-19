// A short name for a deck's exact card list, used to keep win/loss records per deck.
// The same cards always give the same key, in any order. Change one card and it is a new key,
// so a deck's numbers start fresh when it is edited. Used by both the website and the server.

/** Two 32-bit FNV-1a hashes side by side: 16 hex characters. */
function hash(text: string) {
  let a = 0x811c9dc5
  let b = 0x01000193 ^ 0x5bd1e995
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i)
    a = Math.imul(a ^ c, 0x01000193) >>> 0
    b = Math.imul(b ^ c, 0x5bd1e995) >>> 0
    b = (b ^ (b >>> 13)) >>> 0
  }
  return a.toString(16).padStart(8, '0') + b.toString(16).padStart(8, '0')
}

/** The key for a deck given as a list of card ids, one entry per copy. */
export function deckKey(ids: string[]) {
  return hash([...ids].sort().join(','))
}

/** The key for a deck given as card id to number of copies. */
export function deckKeyOf(cards: Record<string, number>) {
  const ids: string[] = []
  for (const [id, n] of Object.entries(cards)) for (let i = 0; i < n; i++) ids.push(id)
  return deckKey(ids)
}

/** Fewer games than this and a win rate says more about luck than the deck. */
export const MIN_GAMES = 20

export type DeckStats = {
  g: number; w: number
  first: { g: number; w: number }; second: { g: number; w: number }
  vs: Record<string, { g: number; w: number }>
  online: number
}
/** Every archetype pairing: `tag` against `opp`, games and wins for `tag`. Each game shows up once from each side. */
export type MatchupStats = {
  pairs: { tag: string; opp: string; g: number; w: number }[]
  total: number
}

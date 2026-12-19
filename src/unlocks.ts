// Alternate art unlocks (Jeff 2026-12-19). Alternate art printings are locked until a player unlocks them with
// Art Tickets, one pile per game: every 3 wins in that game against the Expert computer or in a random online match earn
// 1 ticket, and 1 ticket
// unlocks one alternate art for good (every copy, in every deck). Used by the pages and by the server.
// Which printings are alternate art comes from src/alt-art.json (made by scripts/build_alt_art.py).
import ALT from './alt-art.json' with { type: 'json' }

export const ALT_ART = ALT as Record<string, Record<string, string>>
export const WINS_PER_TICKET = 3
export const TICKET = 'Art Ticket'

/** Unlocked cards as "game:id", or 'all' for the site owner. */
export type Owned = Set<string> | 'all'
export type Unlocks = { wins: number; tickets: number; cards: string[]; all?: boolean }

export const isAlt = (game: string, id: string) => Boolean(ALT_ART[game]?.[id])
export const baseOf = (game: string, id: string) => ALT_ART[game]?.[id] ?? id
export const unlockKey = (game: string, id: string) => `${game}:${id}`
export const isLocked = (game: string, id: string, owned: Owned) => isAlt(game, id) && owned !== 'all' && !owned.has(unlockKey(game, id))
export const ownedOf = (u: Unlocks | null): Owned => (u?.all ? 'all' : new Set(u?.cards ?? []))

/** The deck with every locked alternate art swapped for its normal art. `changed` counts the cards swapped. */
export function downgrade(game: string, deck: Record<string, number>, owned: Owned) {
  let changed = 0
  const out: Record<string, number> = {}
  for (const [id, n] of Object.entries(deck)) {
    const to = isLocked(game, id, owned) ? baseOf(game, id) : id
    if (to !== id) changed += n
    out[to] = (out[to] || 0) + n
  }
  return { deck: changed ? out : deck, changed }
}

/** The same for a deck sent as a list of card ids, or as CookieRun's { ids, extra }. Anything else is left alone. */
export function downgradeList<T>(game: string, value: T, owned: Owned): T {
  const fix = (v: unknown) => (Array.isArray(v) ? v.map((id) => (typeof id === 'string' && isLocked(game, id, owned) ? baseOf(game, id) : id)) : v)
  if (Array.isArray(value)) return fix(value) as T
  if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>
    return { ...o, ids: fix(o.ids), extra: fix(o.extra) } as T
  }
  return value
}

// The deck builder keeps the player's unlocks on the device, so the play pages can show the right art without asking
// the server again. Online matches never trust this copy: the server checks the account itself.
const LOCAL = 'td.unlocks.'
export function rememberOwned(game: string, u: Unlocks | null) {
  try {
    if (u) localStorage.setItem(LOCAL + game, JSON.stringify({ cards: u.cards, all: !!u.all }))
    else localStorage.removeItem(LOCAL + game)
  } catch { /* private mode */ }
}
export function localOwned(game: string): Owned {
  try {
    const v = JSON.parse(localStorage.getItem(LOCAL + game) || 'null') as { cards?: string[]; all?: boolean } | null
    return v?.all ? 'all' : new Set(Array.isArray(v?.cards) ? v.cards : [])
  } catch {
    return new Set()
  }
}

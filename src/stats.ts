// Deck stats from real games: online matches and matches against the Expert computer.
import { MIN_GAMES, type DeckStats, type MatchupStats } from './deckKey'
import { authHeaders } from './auth'

export { deckKey, deckKeyOf, MIN_GAMES, type DeckStats, type MatchupStats } from './deckKey'

/** All-time numbers for these decks, by key. Decks with no games are left out. */
export async function deckStats(game: string, keys: string[]): Promise<Record<string, DeckStats>> {
  const out: Record<string, DeckStats> = {}
  const list = [...new Set(keys)]
  for (let i = 0; i < list.length; i += 150) {
    const res = await fetch(`/api/stats?game=${game}&keys=${list.slice(i, i + 150).join(',')}`)
    if (!res.ok) throw new Error('Stats could not be loaded.')
    Object.assign(out, ((await res.json()) as { stats: Record<string, DeckStats> }).stats)
  }
  return out
}

export async function matchupStats(game: string): Promise<MatchupStats> {
  const res = await fetch(`/api/stats?game=${game}&matchups=1`)
  if (!res.ok) throw new Error('Matchups could not be loaded. Please try again.')
  return (await res.json()) as MatchupStats
}

/** Sends a finished match against the Expert computer. The server plays it back before counting it. */
export function reportExpert(game: string, setup: { seed: number; decks: [string[], string[]]; manualPay?: [boolean, boolean]; rps?: boolean; extras?: [string[], string[]] }, answers: number[]) {
  // Signed in, the win also counts toward Art Tickets (src/unlocks.ts).
  void authHeaders().catch(() => ({})).then((auth) => fetch('/api/stats', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...auth },
    body: JSON.stringify({ game, level: 'expert', setup: { seed: setup.seed, decks: setup.decks, manualPay: setup.manualPay, rps: setup.rps, extras: setup.extras }, answers }),
    keepalive: true,
  })).catch(() => { /* stats are a bonus; a failed report changes nothing for the player */ })
}

/** "58%" once a deck has enough games, otherwise null. */
export const winRate = (s: { g: number; w: number } | undefined, min = MIN_GAMES) => (s && s.g >= min ? `${Math.round((s.w / s.g) * 100)}%` : null)

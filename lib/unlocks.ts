// Art Tickets and unlocked alternate art, one row per signed-in player (Jeff 2026-12-19). See src/unlocks.ts.
// Tickets are not stored: they are wins / 3 minus tickets already spent, so a win and a spend can never race.
import { isAdmin, sql, withTable } from './server.js'
import { WINS_PER_TICKET, isAlt, unlockKey, type Owned, type Unlocks } from '../src/unlocks.js'

let made = false
async function withUnlocks<T>(run: () => Promise<T>): Promise<T> {
  if (!made) {
    await withTable(() => sql!`CREATE TABLE IF NOT EXISTS takaradecks_unlocks (user_id text PRIMARY KEY, wins integer NOT NULL DEFAULT 0, spent integer NOT NULL DEFAULT 0, cards text[] NOT NULL DEFAULT '{}', updated_at timestamptz NOT NULL DEFAULT now())`)
    made = true
  }
  return run()
}

export async function unlocksOf(user: { id: string } | null): Promise<Unlocks> {
  if (!user) return { wins: 0, tickets: 0, cards: [] }
  const rows = await withUnlocks(() => sql!`SELECT wins, spent, cards FROM takaradecks_unlocks WHERE user_id = ${user.id}`)
  const r = rows[0] as { wins: number; spent: number; cards: string[] } | undefined
  const wins = r?.wins ?? 0
  return { wins, tickets: Math.max(0, Math.floor(wins / WINS_PER_TICKET) - (r?.spent ?? 0)), cards: r?.cards ?? [], ...(isAdmin(user) ? { all: true } : {}) }
}

/** What a player may use: the site owner has everything, a player without an account has nothing. */
export async function ownedBy(user: { id: string } | null): Promise<Owned> {
  if (!user) return new Set()
  if (isAdmin(user)) return 'all'
  return new Set((await unlocksOf(user)).cards)
}

/** One more win for this player. Never throws: a problem here must not break a match or a stats report. */
export async function addWin(userId: string | null | undefined) {
  if (!userId) return
  try {
    await withUnlocks(() => sql!`INSERT INTO takaradecks_unlocks (user_id, wins) VALUES (${userId}, 1)
      ON CONFLICT (user_id) DO UPDATE SET wins = takaradecks_unlocks.wins + 1, updated_at = now()`)
  } catch (err) {
    console.error('could not count a win', err instanceof Error ? err.message : err)
  }
}

/** Spends one ticket on one alternate art. Returns the player's new state, or an error to show them. */
export async function unlock(user: { id: string }, game: string, id: string): Promise<Unlocks | { error: string }> {
  if (!isAlt(game, id)) return { error: 'That card has no alternate art to unlock.' }
  const key = unlockKey(game, id)
  const rows = await withUnlocks(() => sql!`UPDATE takaradecks_unlocks SET spent = spent + 1, cards = array_append(cards, ${key}), updated_at = now()
    WHERE user_id = ${user.id} AND floor(wins / ${WINS_PER_TICKET}::int) - spent >= 1 AND NOT (${key} = ANY(cards)) RETURNING user_id`)
  const now = await unlocksOf(user)
  if (!rows.length && !now.cards.includes(key)) return { error: `You need an Art Ticket first. Win ${WINS_PER_TICKET} games against the Expert computer or online to earn one.` }
  return now
}

// Art Tickets and unlocked alternate art, one row per signed-in player per game (Jeff 2026-12-19: each game has its own tickets).
// See src/unlocks.ts. Tickets are not stored: they are wins / 3 minus tickets already spent, so a win and a spend can never race.
import { isAdmin, sql, withTable } from './server.js'
import { WINS_PER_TICKET, isAlt, unlockKey, type Owned, type Unlocks } from '../src/unlocks.js'

let made = false
async function withUnlocks<T>(run: () => Promise<T>): Promise<T> {
  if (!made) {
    await withTable(() => sql!`CREATE TABLE IF NOT EXISTS takaradecks_unlocks (user_id text NOT NULL, game text NOT NULL, wins integer NOT NULL DEFAULT 0, spent integer NOT NULL DEFAULT 0,
      cards text[] NOT NULL DEFAULT '{}', updated_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (user_id, game))`)
    made = true
  }
  return run()
}

/** One game's tickets and unlocks. Cards are "game:id". */
export async function unlocksOf(user: { id: string } | null, game: string): Promise<Unlocks> {
  if (!user) return { wins: 0, tickets: 0, cards: [] }
  const rows = await withUnlocks(() => sql!`SELECT wins, spent, cards FROM takaradecks_unlocks WHERE user_id = ${user.id} AND game = ${game}`)
  const r = rows[0] as { wins: number; spent: number; cards: string[] } | undefined
  const wins = r?.wins ?? 0
  return { wins, tickets: Math.max(0, Math.floor(wins / WINS_PER_TICKET) - (r?.spent ?? 0)), cards: (r?.cards ?? []).map((id) => unlockKey(game, id)), ...(isAdmin(user) ? { all: true } : {}) }
}

/** What a player may use in a game: the site owner has everything, a player without an account has nothing. */
export async function ownedBy(user: { id: string } | null, game: string): Promise<Owned> {
  if (!user) return new Set()
  if (isAdmin(user)) return 'all'
  return new Set((await unlocksOf(user, game)).cards)
}

/** One more win for this player in this game. Never throws: a problem here must not break a match or a stats report. */
export async function addWin(userId: string | null | undefined, game: string) {
  if (!userId) return
  try {
    await withUnlocks(() => sql!`INSERT INTO takaradecks_unlocks (user_id, game, wins) VALUES (${userId}, ${game}, 1)
      ON CONFLICT (user_id, game) DO UPDATE SET wins = takaradecks_unlocks.wins + 1, updated_at = now()`)
  } catch (err) {
    console.error('could not count a win', err instanceof Error ? err.message : err)
  }
}

/** Spends one of this game's tickets on one alternate art. Returns the player's new state, or an error to show them. */
export async function unlock(user: { id: string }, game: string, id: string): Promise<Unlocks | { error: string }> {
  if (!isAlt(game, id)) return { error: 'That card has no alternate art to unlock.' }
  const rows = await withUnlocks(() => sql!`UPDATE takaradecks_unlocks SET spent = spent + 1, cards = array_append(cards, ${id}), updated_at = now()
    WHERE user_id = ${user.id} AND game = ${game} AND floor(wins / ${WINS_PER_TICKET}::int) - spent >= 1 AND NOT (${id} = ANY(cards)) RETURNING user_id`)
  const now = await unlocksOf(user, game)
  if (!rows.length && !now.cards.includes(unlockKey(game, id))) return { error: `You need an Art Ticket for this game first. Win ${WINS_PER_TICKET} games against the Expert computer or online to earn one.` }
  return now
}

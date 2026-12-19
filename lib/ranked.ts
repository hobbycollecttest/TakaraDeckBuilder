// Ranked matches (Jeff 2026-12-19). Every signed-in player has one rating per game per season, starting at 1000
// (Egg Bronze). After a ranked match both ratings move by the Elo formula: beating an equal player gains about 16,
// beating a stronger one more, losing to a weaker one costs more. The first 10 games of a season move twice as fast.
// A season starts when that game gets a new main booster: the site owner presses "Start a new season" and types the
// booster's name. Seasons are named after their booster (Jeff 2026-12-19), so the first one is named here.
/** Each game's main booster when ranked play opened: the name of its first season. */
export const FIRST_SEASON: Record<string, string> = {
  cookierun: 'Legend of the Spirit Weapons',
  haikyu: 'Talent and Sense',
  horobeat: 'Expansion Pack Vol. 1 Horobeat',
  marvel: 'The Avengers',
}
import { sql } from './server.js'

export const START = 1000
const K = 32
/** Games in a season that move the rating twice as fast, so new players find their level quickly. */
const PLACEMENT = 10
/** The same two accounts only change each other's ratings this many times a day. */
const PAIR_DAILY = 3

async function setup() {
  await sql!`CREATE TABLE IF NOT EXISTS takaradecks_seasons (game text NOT NULL, season integer NOT NULL, started_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (game, season))`
  await sql!`ALTER TABLE takaradecks_seasons ADD COLUMN IF NOT EXISTS name text`
  await sql!`
    CREATE TABLE IF NOT EXISTS takaradecks_ratings (
      user_id text NOT NULL, game text NOT NULL, season integer NOT NULL,
      rating integer NOT NULL DEFAULT 1000, peak integer NOT NULL DEFAULT 1000,
      games integer NOT NULL DEFAULT 0, wins integer NOT NULL DEFAULT 0, losses integer NOT NULL DEFAULT 0,
      updated_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY (user_id, game, season)
    )`
  await sql!`CREATE INDEX IF NOT EXISTS takaradecks_ratings_board ON takaradecks_ratings (game, season, rating DESC)`
  // One row per rated match, to stop two friends farming points off each other.
  await sql!`CREATE TABLE IF NOT EXISTS takaradecks_rated (code text PRIMARY KEY, game text NOT NULL, pair text NOT NULL, counted boolean NOT NULL, created_at timestamptz NOT NULL DEFAULT now())`
  await sql!`CREATE INDEX IF NOT EXISTS takaradecks_rated_pair ON takaradecks_rated (pair, created_at DESC)`
}
let ready: Promise<void> | null = null
export async function withRanked<T>(run: () => Promise<T>): Promise<T> {
  ready ??= setup().catch((e) => { ready = null; throw e })
  await ready
  return run()
}

/** The season a game is in now. Season 1 runs until the first new season is started. */
export async function seasonOf(game: string): Promise<number> {
  return (await seasonsOf(game)).slice(-1)[0].season
}
/** Every season of a game so far, oldest first, each with its booster's name. */
export async function seasonsOf(game: string): Promise<{ season: number; name: string }[]> {
  const rows = await withRanked(() => sql!`SELECT season, name FROM takaradecks_seasons WHERE game = ${game} ORDER BY season`)
  const out = [{ season: 1, name: FIRST_SEASON[game] || 'Season 1' }]
  for (const r of rows) if (r.season > 1) out.push({ season: Number(r.season), name: (r.name as string) || `Season ${r.season}` })
  return out
}
export type Rating = { rating: number; peak: number; games: number; wins: number; losses: number; season: number }
export async function ratingOf(userId: string, game: string, season?: number): Promise<Rating> {
  const s = season ?? (await seasonOf(game))
  const rows = await withRanked(() => sql!`SELECT rating, peak, games, wins, losses FROM takaradecks_ratings WHERE user_id = ${userId} AND game = ${game} AND season = ${s}`)
  const r = rows[0]
  return r ? { rating: r.rating, peak: r.peak, games: r.games, wins: r.wins, losses: r.losses, season: s } : { rating: START, peak: START, games: 0, wins: 0, losses: 0, season: s }
}

/** How much a rating moves: K times (result minus the expected result). */
export function eloChange(mine: number, theirs: number, won: boolean, games: number) {
  const expected = 1 / (1 + 10 ** ((theirs - mine) / 400))
  const k = games < PLACEMENT ? K * 2 : K
  return Math.round(k * ((won ? 1 : 0) - expected))
}

export type RankedResult = { before: [number, number]; after: [number, number]; counted: boolean }
/**
 * Applies a finished ranked match to both players' ratings, once. `winner` is the side that won.
 * Returns what changed, or null when the match was already counted (another request got there first).
 */
export async function rateMatch(m: { code: string; game: string; users: [string, string]; winner: 0 | 1 }): Promise<RankedResult | null> {
  return withRanked(async () => {
    const season = await seasonOf(m.game)
    const pair = [...m.users].sort().join(':')
    const today = await sql!`SELECT count(*)::int AS n FROM takaradecks_rated WHERE pair = ${pair} AND counted AND created_at > now() - interval '1 day'`
    const counted = (today[0]?.n ?? 0) < PAIR_DAILY && m.users[0] !== m.users[1]
    const claimed = await sql!`INSERT INTO takaradecks_rated (code, game, pair, counted) VALUES (${m.code}, ${m.game}, ${pair}, ${counted}) ON CONFLICT (code) DO NOTHING RETURNING code`
    if (!claimed.length) return null
    const [a, b] = await Promise.all(m.users.map((u) => ratingOf(u, m.game, season)))
    const before: [number, number] = [a.rating, b.rating]
    if (!counted) return { before, after: before, counted }
    const d0 = eloChange(a.rating, b.rating, m.winner === 0, a.games)
    const d1 = eloChange(b.rating, a.rating, m.winner === 1, b.games)
    const after: [number, number] = [a.rating + d0, b.rating + d1]
    for (const [i, u] of m.users.entries()) {
      const won = m.winner === i
      await sql!`
        INSERT INTO takaradecks_ratings (user_id, game, season, rating, peak, games, wins, losses)
        VALUES (${u}, ${m.game}, ${season}, ${after[i]}, ${Math.max(START, after[i])}, 1, ${won ? 1 : 0}, ${won ? 0 : 1})
        ON CONFLICT (user_id, game, season) DO UPDATE SET rating = takaradecks_ratings.rating + ${i === 0 ? d0 : d1},
          peak = greatest(takaradecks_ratings.peak, takaradecks_ratings.rating + ${i === 0 ? d0 : d1}),
          games = takaradecks_ratings.games + 1, wins = takaradecks_ratings.wins + ${won ? 1 : 0}, losses = takaradecks_ratings.losses + ${won ? 0 : 1}, updated_at = now()`
    }
    return { before, after, counted }
  })
}

/** The top of a game's ladder this season, with usernames. */
export async function leaderboard(game: string, season: number, limit = 100) {
  const rows = await withRanked(() => sql!`
    SELECT r.rating, r.games, r.wins, r.losses, coalesce(u.username, 'Player') AS name
    FROM takaradecks_ratings r LEFT JOIN takaradecks_users u ON u.user_id = r.user_id
    WHERE r.game = ${game} AND r.season = ${season} AND r.games > 0
    ORDER BY r.rating DESC, r.games DESC LIMIT ${limit}`)
  return rows.map((r) => ({ name: r.name as string, rating: r.rating as number, games: r.games as number, wins: r.wins as number, losses: r.losses as number }))
}
/** A player's final rating in each earlier season of a game, for their badges. */
export async function pastSeasons(userId: string, game: string, current: number) {
  const rows = await withRanked(() => sql!`SELECT season, rating, peak FROM takaradecks_ratings WHERE user_id = ${userId} AND game = ${game} AND season < ${current} AND games > 0 ORDER BY season DESC LIMIT 12`)
  return rows.map((r) => ({ season: r.season as number, rating: r.rating as number, peak: r.peak as number }))
}
export async function startSeason(game: string, name: string) {
  const next = (await seasonOf(game)) + 1
  await withRanked(() => sql!`INSERT INTO takaradecks_seasons (game, season, name) VALUES (${game}, ${next}, ${name}) ON CONFLICT DO NOTHING`)
  return next
}

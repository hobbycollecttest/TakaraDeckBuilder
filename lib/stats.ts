// Win/loss records for deck stats. Each finished online match adds a row for each player,
// and each finished match against the Expert computer adds a row for the player.
import { sql } from './server.js'
import { deckKey } from '../src/deckKey.js'
import { archetypeOf } from './archetype.js'
import { PRACTICE, STARTERS } from '../src/sim/decks.js'
import { HQ_PRACTICE, HQ_STARTERS } from '../src/sim/hq/decks.js'
import { DEFS, Match } from '../src/sim/engine.js'
import { DEFS as HQ_DEFS, HQ } from '../src/sim/hq/engine.js'

type Side = 0 | 1
export type Setup = { seed: number; decks: [string[], string[]]; names: [string, string]; manualPay?: [boolean, boolean]; rps?: boolean }

async function setup() {
  await sql!`
    CREATE TABLE IF NOT EXISTS takaradecks_results (
      id bigserial PRIMARY KEY,
      key text UNIQUE NOT NULL,
      game text NOT NULL,
      mode text NOT NULL,
      deck text NOT NULL,
      tag text NOT NULL DEFAULT '',
      opp_deck text NOT NULL,
      opp_tag text NOT NULL DEFAULT '',
      won boolean NOT NULL,
      went_first boolean NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )`
  await sql!`CREATE INDEX IF NOT EXISTS takaradecks_results_deck ON takaradecks_results (game, deck)`
  await sql!`CREATE INDEX IF NOT EXISTS takaradecks_results_week ON takaradecks_results (game, created_at DESC)`
  // Archetypes (lib/archetype.ts) for the Matchups table. NULL: not worked out yet (rows from before 2026-12-19).
  await sql!`ALTER TABLE takaradecks_results ADD COLUMN IF NOT EXISTS arch text`
  await sql!`ALTER TABLE takaradecks_results ADD COLUMN IF NOT EXISTS opp_arch text`
}
let ready: Promise<void> | null = null
export async function withResults<T>(run: () => Promise<T>): Promise<T> {
  ready ??= setup().catch((e) => { ready = null; throw e })
  await ready
  return run()
}

/** A deck's main color (HORO-BEAT) or school (Haikyu): the one most of its cards belong to. */
export function mainTag(game: string, ids: string[]) {
  const n = new Map<string, number>()
  for (const id of ids) {
    const tags = game === 'haikyu' ? HQ_DEFS.get(id)?.schools ?? [] : [DEFS.get(id)?.color ?? '']
    for (const t of tags) if (t) n.set(t, (n.get(t) || 0) + 1)
  }
  return [...n.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
}

type Played = { winner: Side | null; first: Side | null; over: boolean }
/** Plays a match back from its choices: who went first, who won, and whether it finished. Throws on a broken record. */
export function playBack(game: string, s: Setup, answers: number[]): Played {
  const m = (game === 'haikyu' ? new HQ(s as never) : new Match(s as never)) as unknown as {
    answer(i: number): void; s: { phase: string; winner: Side | null; round?: number; first?: Side; setNo?: number; serveRight?: Side }; req: unknown
  }
  let first: Side | null = null
  const look = () => {
    if (first != null) return
    if (game === 'haikyu' ? (m.s.setNo ?? 0) >= 1 : (m.s.round ?? 0) >= 1) first = (game === 'haikyu' ? m.s.serveRight : m.s.first) ?? null
  }
  for (const a of answers) {
    look()
    // Negative answers are setting changes (paying Ena by hand), which can come at any time.
    if (!m.req && a >= 0) break
    m.answer(a)
  }
  look()
  return { winner: m.s.winner, first, over: m.s.phase === 'over' }
}

/** Adds one player's result. The key keeps the same match from being counted twice. */
/** `named` gives the main colors and archetypes when the caller worked them out (CookieRun and Marvel, lib/archetype-shadow.ts). */
export async function addResult(r: { key: string; game: string; mode: 'online' | 'expert'; mine: string[]; theirs: string[]; won: boolean; first: boolean; named?: { tag: string; opp: string; arch: string; oppArch: string } }) {
  const n = r.named ?? { tag: mainTag(r.game, r.mine), opp: mainTag(r.game, r.theirs), arch: archetypeOf(r.game, r.mine), oppArch: archetypeOf(r.game, r.theirs) }
  const rows = await withResults(() => sql!`
    INSERT INTO takaradecks_results (key, game, mode, deck, tag, opp_deck, opp_tag, won, went_first, arch, opp_arch)
    VALUES (${r.key}, ${r.game}, ${r.mode}, ${deckKey(r.mine)}, ${n.tag}, ${deckKey(r.theirs)}, ${n.opp}, ${r.won}, ${r.first}, ${n.arch}, ${n.oppArch})
    ON CONFLICT (key) DO NOTHING RETURNING key`)
  // True the first time this match is counted, so a match sent twice earns one win, not two.
  return rows.length > 0
}

/**
 * Records a finished online match for both players. `quit` is the player who left or ran out of time.
 * Matches that ended within the first few choices say nothing about the decks and are skipped.
 */
export async function addOnline(row: { code: string; game: string; seed: number; deck0: string[]; deck1: string[] | null; names: [string, string]; answers: number[]; manual: [boolean, boolean]; quit: number | null }) {
  if (!row.deck1 || row.answers.length < 12) return
  try {
    const s: Setup = { seed: row.seed, decks: [row.deck0, row.deck1], names: row.names, manualPay: row.manual }
    const played = playBack(row.game, s, row.answers)
    const winner: Side | null = row.quit != null ? ((1 - row.quit) as Side) : played.winner
    if (winner == null || played.first == null) return
    for (const side of [0, 1] as Side[]) {
      await addResult({
        key: `o:${row.code}:${side}`, game: row.game, mode: 'online',
        mine: side ? row.deck1 : row.deck0, theirs: side ? row.deck0 : row.deck1,
        won: winner === side, first: played.first === side,
      })
    }
  } catch (err) {
    // Stats must never break a match.
    console.error('could not record match result', err instanceof Error ? err.message : err)
  }
}

/**
 * Older rows only kept a key for each deck, not its cards. Their archetype is found from any card list we still have with
 * the same key: saved decks, the practice and Start decks, and online matches from the last two days. A deck we can't find
 * gets '' (left out of the table) so it is not looked up again. Runs once per game until no row is left to do.
 */
const filled = new Set<string>()
export async function fillArchetypes(game: string) {
  if (filled.has(game) || (game !== 'horobeat' && game !== 'haikyu')) return
  await withResults(async () => {
    const todo = await sql!`SELECT count(*)::int AS n FROM takaradecks_results WHERE game = ${game} AND (arch IS NULL OR opp_arch IS NULL)`
    if (todo[0].n) {
      const lists = new Map<string, string[]>()
      const add = (ids: unknown) => { if (Array.isArray(ids) && ids.length) lists.set(deckKey(ids as string[]), ids as string[]) }
      for (const d of game === 'haikyu' ? [...HQ_PRACTICE, ...HQ_STARTERS] : [...PRACTICE, ...STARTERS]) add(d.ids)
      for (const d of await sql!`SELECT cards FROM takaradecks_decks WHERE game = ${game}`) {
        const ids: string[] = []
        for (const [id, n] of Object.entries((d.cards || {}) as Record<string, number>)) for (let i = 0; i < n; i++) ids.push(id)
        add(ids)
      }
      try {
        for (const m of await sql!`SELECT deck0, deck1 FROM takaradecks_matches WHERE game = ${game}`) { add(m.deck0); add(m.deck1) }
      } catch { /* no matches table yet */ }
      const keys = await sql!`
        SELECT DISTINCT k FROM (SELECT deck AS k FROM takaradecks_results WHERE game = ${game} AND arch IS NULL
        UNION SELECT opp_deck FROM takaradecks_results WHERE game = ${game} AND opp_arch IS NULL) x`
      const ks: string[] = [], as: string[] = []
      for (const { k } of keys) { ks.push(k); const ids = lists.get(k); as.push(ids ? archetypeOf(game, ids) : '') }
      await sql!`
        UPDATE takaradecks_results r SET arch = m.a FROM unnest(${ks}::text[], ${as}::text[]) AS m(k, a)
        WHERE r.game = ${game} AND r.arch IS NULL AND r.deck = m.k`
      await sql!`
        UPDATE takaradecks_results r SET opp_arch = m.a FROM unnest(${ks}::text[], ${as}::text[]) AS m(k, a)
        WHERE r.game = ${game} AND r.opp_arch IS NULL AND r.opp_deck = m.k`
    }
  })
  filled.add(game)
}

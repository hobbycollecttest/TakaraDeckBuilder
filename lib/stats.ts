// Win/loss records for deck stats. Each finished online match adds a row for each player,
// and each finished match against the Expert computer adds a row for the player.
import { sql } from './server.js'
import { deckKey } from '../src/deckKey.js'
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
export async function addResult(r: { key: string; game: string; mode: 'online' | 'expert'; mine: string[]; theirs: string[]; won: boolean; first: boolean }) {
  await withResults(() => sql!`
    INSERT INTO takaradecks_results (key, game, mode, deck, tag, opp_deck, opp_tag, won, went_first)
    VALUES (${r.key}, ${r.game}, ${r.mode}, ${deckKey(r.mine)}, ${mainTag(r.game, r.mine)}, ${deckKey(r.theirs)}, ${mainTag(r.game, r.theirs)}, ${r.won}, ${r.first})
    ON CONFLICT (key) DO NOTHING`)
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

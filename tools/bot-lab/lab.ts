// Shared pieces for the bot lab: the games it knows, the standing test decks, and playing one match
// between two computer players. To add a game, add it to GAMES (see README.md, "Adding a game").
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Match } from '../../src/sim/engine'
import { cpuChoice as horobeatChoice, MISTAKES as horobeatMistakes, WEIGHTS as horobeatWeights, seatWeights as horobeatSeats, setCardScores } from '../../src/sim/ai'
import { HQ } from '../../src/sim/hq/engine'
import { cpuChoice as haikyuChoice, MISTAKES as haikyuMistakes, WEIGHTS as haikyuWeights, seatWeights as haikyuSeats } from '../../src/sim/hq/ai'
// Each game has its own thinking engine and its own sample-game budgets (Jeff, 2026-12-13: "each game requires its own brain").
import { EFFORT as horobeatEffort, planStats as horobeatPlans, type Effort } from '../../src/sim/search'
import { EFFORT as haikyuEffort, planStats as haikyuPlans } from '../../src/sim/hq/search'
import { MHR } from '../../src/sim/mhr/engine'
import { cpuChoice as marvelChoice, MISTAKES as marvelMistakes, WEIGHTS as marvelWeights, seatWeights as marvelSeats, EFFORT as marvelEffort, planStats as marvelPlans } from '../../src/sim/mhr/ai'
import { rng, type Level } from '../../src/sim/shared'

export { rng }
export const HERE = path.dirname(fileURLToPath(import.meta.url))
export type Setup = { seed: number; decks: [string[], string[]]; names: [string, string] }
/** Anything with the engine's shape: a question waiting (`req`), `answer()`, and a state with a winner. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyMatch = any
export type GameDef = {
  label: string
  create: (setup: Setup) => AnyMatch
  choose: (m: AnyMatch, level: Level, rnd: () => number, effort?: Effort) => number
  /** Rebuild a match from its starting point and the answers given so far. */
  replay: (setup: Setup, answers: number[]) => AnyMatch
  /** What this game's computer player has been taught not to do. */
  mistakes: Mistake[]
  /** Which seat has the first turn (or first serve), read once the match has started. */
  first: (m: AnyMatch) => 0 | 1 | null
  /** The numbers behind the Normal habits, and a way to give each seat its own set for a test. */
  weights: Record<string, number>
  seatWeights: [Record<string, number> | null, Record<string, number> | null]
  /** The game's own Hard and Expert budgets (its search.ts), and its own planning counts. */
  effort: Partial<Record<Level, Effort>>
  planStats: Record<string, number>
}
export type Mistake = { id: string; taught: string; what: string; forbid?: boolean; is: (m: AnyMatch, opt: AnyMatch) => boolean }
export const GAMES: Record<string, GameDef> = {
  horobeat: { label: 'HORO-BEAT', create: (s) => new Match(s as never), choose: (m, l, r, e) => horobeatChoice(m, l, r, e), replay: (s, a) => Match.replay(s as never, a), mistakes: horobeatMistakes, first: (m) => m.s.first ?? null, weights: horobeatWeights, seatWeights: horobeatSeats as never, effort: horobeatEffort, planStats: horobeatPlans },
  haikyu: { label: 'Haikyu!! VOBACA!! BREAK', create: (s) => new HQ(s as never), choose: (m, l, r, e) => haikyuChoice(m, l, r, e), replay: (s, a) => HQ.replay(s as never, a), mistakes: haikyuMistakes, first: (m) => m.s.serveRight ?? null, weights: haikyuWeights, seatWeights: haikyuSeats as never, effort: haikyuEffort, planStats: haikyuPlans },
  marvel: { label: 'MARVEL HERO RUSH', create: (s) => new MHR(s as never), choose: (m, l, r, e) => marvelChoice(m, l, r, e), replay: (s, a) => MHR.replay(s as never, a), mistakes: marvelMistakes, first: (m) => m.s.first ?? null, weights: marvelWeights, seatWeights: marvelSeats as never, effort: marvelEffort, planStats: marvelPlans },
}
export function game(name: string): GameDef {
  const g = GAMES[name] || GAMES[{ hb: 'horobeat', hq: 'haikyu', mhr: 'marvel' }[name] || '']
  if (!g) throw new Error(`Unknown game "${name}". Known: ${Object.keys(GAMES).join(', ')}`)
  return g
}
export const gameKey = (name: string) => ({ hb: 'horobeat', hq: 'haikyu', mhr: 'marvel' }[name] || name)

export type Deck = { name: string; file: string; ids: string[] }
export function loadDeck(file: string): Deck {
  const d = JSON.parse(fs.readFileSync(file, 'utf8'))
  const ids = Object.entries(d.deck as Record<string, number>).flatMap(([id, n]) => Array(n).fill(id) as string[])
  return { name: d.name || path.basename(file, '.json'), file, ids }
}
/** The standing test decks for a game, or the files given. */
export function decksFor(gameName: string, files: string[] = []): Deck[] {
  if (files.length) return files.map(loadDeck)
  const dir = path.join(HERE, 'decks', gameKey(gameName))
  return fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => loadDeck(path.join(dir, f)))
}

/** A computer player of a game: "hard", "expert:sims=600", "hard:plain", "normal", starting from that game's own budgets. Thinking is never cut off by the clock here, so runs repeat exactly. */
export type Seat = { level: Level; effort?: Effort; label: string }
export function seat(spec: string, gameName: string): Seat {
  const [level, ...mods] = spec.split(':') as [Level, ...string[]]
  const base = game(gameName).effort[level]
  if (!base) return { level, label: spec }
  const effort: Effort = { ...base, ms: 1e9 }
  for (const m of mods) {
    if (m === 'plain') effort.plain = true
    else if (m === 'lean') effort.lean = true
    else if (m === 'plan') effort.plan = true
    else if (m.startsWith('sims=')) effort.sims = +m.slice(5)
    else if (m.startsWith('sharp=')) effort.sharp = +m.slice(6)
    else if (m.startsWith('depth=')) effort.sharpDepth = +m.slice(6)
    else if (m.startsWith('judge=')) effort.judge = +m.slice(6)
    // turn=N: whole-turn planning with N sample games for one turn's plans (2026-12-11); trust: a plan other than the rules' turn must be clearly ahead.
    else if (m.startsWith('turn=')) { effort.turnSims = +m.slice(5); effort.turnMs = 1e9 }
    else if (m === 'trust') effort.planTrust = true
    // climb=N: plan search (Haikyu, 2026-12-14): every choice of the rules' turn made differently, the best kept and changed again, N rounds; keep=K best kept, pcap=N most turns a round.
    else if (m.startsWith('climb=')) effort.planClimb = +m.slice(6)
    else if (m.startsWith('keep=')) effort.planKeep = +m.slice(5)
    else if (m.startsWith('pcap=')) effort.planCap = +m.slice(5)
    else if (m.startsWith('pmax=')) effort.planMax = +m.slice(5)
    else if (m.startsWith('palt=')) effort.planAlt = +m.slice(5)
    else if (m.startsWith('pdev=')) effort.planDev = +m.slice(5)
    else if (m.startsWith('think=')) effort.planThink = +m.slice(6)
    // style=N: HORO-BEAT Expert chooses a game style for each phase with N sample games (2026-12-13); strust: a style other than the usual must be clearly ahead.
    else if (m.startsWith('style=')) effort.styleSims = +m.slice(6)
    else if (m === 'strust') effort.styleTrust = true
    else if (m === 'sonly') effort.stylePhase = 'summon'
    else if (m === 'bonly') effort.stylePhase = 'battle'
    // gs=N: HORO-BEAT Expert picks a playstyle for each round from both decks and the board with N sample games (2026-12-15); gstrust: the usual
    // style is kept unless another is clearly ahead; gset=NAME: which list of styles (see GAME_STYLES in src/sim/ai.ts).
    else if (m.startsWith('gs=')) { effort.gameStyleSims = +m.slice(3); effort.gameStyleMs = 1e9 }
    else if (m === 'gstrust') effort.gameStyleTrust = true
    else if (m.startsWith('gset=')) effort.gameStyleSet = m.slice(5)
    else if (m === 'gmatch') effort.gameStyleMatch = true
    // sk=K: keep value from the private card scores (K x score / 100) while this Expert thinks; sc=N: only the N lowest-scored cards are weighed as Ena.
    // The scores are read from the file in HB_CARD_SCORES (a csv with Card and Total score columns), never from the repository (2026-12-15).
    else if (m.startsWith('sk=')) { effort.scoreKeep = +m.slice(3); loadScores() }
    else if (m.startsWith('sc=')) { effort.scoreCharge = +m.slice(3); loadScores() }
    // ctrust: on charges the habit's card is favoured (not read); cdirect: the habit's card is charged without sample games (2026-12-13).
    else if (m === 'ctrust') effort.chargeHabit = 1
    else if (m === 'cdirect') effort.chargeHabit = 2
    else if (m === 'every') effort.planEvery = true
    // ts=N: turn search, every different way to play the Summon Phase weighed whole with N sample games (2026-12-13); tstrust: the rules' own turn
    // is kept unless another is clearly ahead; tscap=N: the most turns weighed.
    else if (m.startsWith('ts=')) { effort.turnSearch = +m.slice(3); effort.turnSearchMs = 1e9 }
    else if (m === 'tstrust') effort.turnSearchTrust = true
    else if (m.startsWith('tscap=')) effort.turnSearchCap = +m.slice(6)
    // bs=N: battle search, which lines to fight for and which to give up, weighed with N sample games (2026-12-13); bstrust: fighting everywhere unless clearly behind.
    else if (m.startsWith('bs=')) { effort.battleSearch = +m.slice(3); effort.turnSearchMs = 1e9 }
    else if (m === 'bstrust') effort.battleSearchTrust = true
    // tsj=N: how far the turn search's sample games go (0.5: the start of the next round); peek: sample-game battles played to the end of the exchange (2026-12-13).
    else if (m.startsWith('tsj=')) effort.turnSearchJudge = +m.slice(4)
    else if (m === 'peek') effort.peek = true
    else if (m.startsWith('net=')) effort.judgeNet = JSON.parse(fs.readFileSync(m.slice(4), 'utf8'))
    else throw new Error(`Unknown setting "${m}" in "${spec}"`)
  }
  return { level, effort, label: spec }
}

function loadScores() {
  const f = process.env.HB_CARD_SCORES
  if (!f) throw new Error('sk= and sc= need HB_CARD_SCORES, the private card score csv')
  const rows = parseCsv(fs.readFileSync(f, 'utf8'))
  const head = rows[0]
  const ci = head.indexOf('Card'), ti = head.indexOf('Total score')
  setCardScores(Object.fromEntries(rows.slice(1).filter((r) => r[ci]).map((r) => [r[ci], +r[ti] || 0])))
}
function parseCsv(t: string): string[][] {
  const rows: string[][] = []
  let row: string[] = [], cur = '', q = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (q) { if (c === '"') { if (t[i + 1] === '"') { cur += '"'; i++ } else q = false } else cur += c }
    else if (c === '"') q = true
    else if (c === ',') { row.push(cur); cur = '' }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = '' }
    else if (c !== '\r') cur += c
  }
  if (cur || row.length) { row.push(cur); rows.push(row) }
  return rows
}
export type Watch = (m: AnyMatch, choice: number, who: 0 | 1) => void
/** Plays one match. Returns the winning seat, or null if it did not finish. */
export function playMatch(g: GameDef, setup: Setup, seats: [Seat, Seat], watch?: Watch): { winner: 0 | 1 | null; first: 0 | 1 | null; m: AnyMatch } {
  const m = g.create(setup)
  let first: 0 | 1 | null = null
  const r = rng(setup.seed)
  let steps = 0
  try {
    while (m.req && steps++ < 5000) {
      const who = m.req.p as 0 | 1
      if (first == null && steps > 4) first = g.first(m)
      const c = g.choose(m, seats[who].level, r, seats[who].effort)
      if (watch) watch(m, c, who)
      m.answer(c)
    }
  } catch (e) {
    console.error('match stopped:', e instanceof Error ? e.message : e)
    return { winner: null, first, m }
  }
  return { winner: m.s.winner ?? null, first, m }
}
export const pct = (w: number, n: number) => (n ? `${((100 * w) / n).toFixed(1)}%` : 'n/a')
/** The margin of error (one standard error) on a win rate over n games, in points. */
export const margin = (n: number) => (n ? (50 / Math.sqrt(n)).toFixed(1) : '?')

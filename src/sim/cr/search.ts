// CookieRun's own thinking ahead, for its Hard and Expert computer players.
// Each game has its own copy of this engine and its own EFFORT (Jeff, 2026-12-13: "each game requires its own brain"), so a change here
// changes only CookieRun. HORO-BEAT: src/sim/search.ts. Haikyu: src/sim/hq/search.ts.
import { LEVELS, rng, type Level } from '../shared.js'
export { LEVELS, rng, type Level }
//
// The computer does not get to see hidden cards. Instead it imagines them: it takes
// every card it cannot see (the other player's hand, both decks, face-down cards),
// shuffles them into a guess, and plays the rest of the match out quickly from there
// with the Normal player's habits on both sides. It does this many times for each
// choice it could make, with a different guess each time, and picks the choice that
// wins most often.
export type SearchGame<M> = {
  /** A fresh copy of the match at the point where the choice has to be made. */
  copy: () => M
  /** Reshuffle everything the deciding player cannot see, and the copy's future luck. */
  hide: (m: M, rnd: () => number) => void
  open: (m: M) => boolean
  options: (m: M) => number
  answer: (m: M, i: number) => void
  /** The quick habit used to play out the rest of the match. */
  habit: (m: M, rnd: () => number) => number
  /** Where a sample game stops early to be judged (the position judge). */
  stop?: (m: M) => boolean
  /** How the finished (or cut off) match went for the deciding player, from 0 to 1. */
  result: (m: M) => number
  /** Is it the deciding player's turn to answer in this copy? Needed for `sharp`. */
  mine?: (m: M) => boolean
  /** Choices that are known mistakes and not worth thinking about. Never all of them. */
  skip?: (choice: number) => boolean
  /**
   * Choices that are usually wrong but not always. They are thought about like any other, and chosen
   * only when the sample games show them clearly ahead of the best ordinary choice. A near tie goes
   * to the ordinary choice.
   */
  doubt?: (choice: number) => boolean
  /** Points added to every sample game of a choice (Jeff, 2026-12-18: the skills Expert weighs for each whole-turn plan), in the same units as `result`. */
  prior?: (choice: number) => number
}
/** `sims` is how many sample games one choice may use in all, `ms` the longest it may take. `plain` keeps the first, simpler way of sharing them out (for comparisons). `lean` and `plan` switch on two experiments that have not yet beaten the standard player in testing: leaning the guess about the other player's hand, and weighing whole turns instead of one choice at a time. */
export type Effort = {
  sims: number; ms: number; maxSteps: number; plain?: boolean; lean?: boolean; plan?: boolean
  /** The position judge (HORO-BEAT): a sample game is played only this many rounds past the choice, then the board is read by the judge. 0: to the end. */
  judge?: number
  /** Another set of judge weights (the bot lab compares two). */
  judgeNet?: unknown
  /** The position judge (CookieRun): a sample game is played this many turns past the choice, then the board is read. 0: to the end. */
  turns?: number
  /**
   * An experiment: assume a sharp opponent. In each sample game the other player's next `sharpDepth`
   * decisions (default 1) are not left to habit: every reply is tried in `sharp` sample games of its own,
   * and the one that is worst for the deciding player is taken.
   */
  sharp?: number; sharpDepth?: number
  /** For the review page: filled with each choice's total result and number of sample games once thinking ends. */
  stats?: { total: number[]; runs: number[] }
  /**
   * Whole-turn planning (Jeff, 2026-12-11: "decide the whole turn/combo, not one move at a time"; Expert may take up to 5 seconds a turn for it).
   * `turnSims`: sample games for weighing the plans of one turn (0: off). `turnMs`: the most time all the planning of one turn may take.
   */
  turnSims?: number; turnMs?: number
  /** How many plans at most, how many alternatives at each choice, and how many choices may differ from the rules in one plan. */
  planMax?: number; planAlt?: number; planDev?: number
  /** A plan other than the rules' own turn is chosen only when clearly ahead of it (like trustRules for one choice). */
  planTrust?: boolean
  /** Plan the rest of the turn again at every choice (take only the first step of the best plan), instead of following one plan. */
  planEvery?: boolean
  /** The plan guides one-choice-at-a-time thinking instead of replacing it (turnGuide): the sample games play the rest of the turn by the plan. */
  planGuide?: boolean
  /** Expert writes its own plans (Jeff, 2026-12-13: "the expert should come up with its own turn plans", not the Normal habits): each step of a plan is the
   *  move that wins most in this many sample games (over the rules' `planWide` best moves, default 4), and the other plans branch on its second and third best. 0: the rules' order. */
  planThink?: number; planWide?: number
  /** Game styles (HORO-BEAT Expert, 2026-12-13): sample games for choosing how to play one phase (0 or left out: off). `styleTrust`: a style other than the usual one must be clearly ahead. */
  styleSims?: number; styleTrust?: boolean; stylePhase?: 'summon' | 'battle'; chargeHabit?: number
  /**
   * Turn search (HORO-BEAT Expert, Jeff 2026-12-13: "whole turn planning for the best available play"): at the start of its Summon Phase the
   * player lists every different way to play the turn (which card to charge as Ena or none, which Horobeats to play where, or keep Ena for the
   * Ena Draw), plays each out in `turnSearch` sample games in all, and follows the best. `turnSearchMs`: the longest it may take.
   * `turnSearchTrust`: a turn other than the rules' own must be clearly ahead. `turnSearchCap`: the most turns weighed.
   */
  turnSearch?: number; turnSearchMs?: number; turnSearchTrust?: boolean; turnSearchCap?: number
  /** Battle search (HORO-BEAT Expert, 2026-12-13): which of its lines to fight for and which to give up, weighed with `battleSearch` sample games at its first battle choice of a round. */
  battleSearch?: number; battleSearchTrust?: boolean
  /** Turn search: how far its sample games go before the judge reads the board (rounds past this one; 0.5: the start of the next round). */
  turnSearchJudge?: number
  /** Expert's sample games play each line's battle to the end of the exchange (HORO-BEAT, 2026-12-13). */
  peek?: boolean
}

/** How long Hard and Expert may think about one choice. */
export const EFFORT: Partial<Record<Level, Effort>> = {
  // judge 1 (2026-12-11): the sample games stop one round after the choice and the position judge reads the board (see judge() in ai.ts).
  // turns 2 (CookieRun, 2026-12-11): the sample games stop two turns after the choice and the CookieRun position judge reads the board (judge() in cr/ai.ts).
  hard: { sims: 300, ms: 400, maxSteps: 600, judge: 1, turns: 2 },
  expert: { sims: 600, ms: 900, maxSteps: 600, judge: 1, turns: 2 },
}

/** Whole-turn planning on the site (2026-12-12, Jeff: Expert may take up to 5 seconds a turn to plan it), for the games that switch it on (`turnPlan` in their ai.ts).
 * The lab passes its own effort, and plans only when that effort asks for it (turnSims). */
export const TURN_PLAN = { turnSims: 4000, turnMs: 5000 }
export function planEffort(e: Effort, given: boolean, on: boolean, site: Partial<Effort> = {}): Effort | null {
  if (given) return e.turnSims ? e : null
  return on ? { ...e, ...TURN_PLAN, ...site } : null
}
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())

/** The most Expert may think in one turn, all its thinking counted (Jeff, 2026-12-30: "all expert bots can think longer maximum is 10 seconds", every game).
 * The site keeps a little below it, so the sample game being played when time runs out still ends in time. The lab passes its own effort and has no clock. */
export const TURN_MAX = 10000
const SPARE = 250
const clocks = new Map<string, { spent: number; at: number; sig: string }>()
let turnEnd = Infinity
/** Think about one choice within what is left of this player's time for the turn. `id` names the match, the turn and the player. `hold`: time kept back for a later step (ms). */
export function onClock<T>(id: string, history: number[], think: () => T, hold = 0): T {
  let c = clocks.get(id)
  // Another match, or this one taken back (Undo): a new clock.
  if (c && (history.length < c.at || history.slice(0, c.at).join(',') !== c.sig)) c = undefined
  const t0 = now(), spent = c?.spent ?? 0
  turnEnd = t0 + Math.max(0, TURN_MAX - SPARE - hold - spent)
  try { return think() } finally {
    turnEnd = Infinity
    clocks.delete(id)
    clocks.set(id, { spent: spent + now() - t0, at: history.length, sig: history.join(',') })
    if (clocks.size > 64) clocks.delete(clocks.keys().next().value as string)
  }
}
/** Start every clock again, so a test can ask about the same position many times (tools/cookierun/bot-test.ts). */
export const forgetClocks = () => clocks.clear()
/** What is left of the turn's time now (ms); Infinity with no clock. */
export const clockLeft = () => Math.max(0, turnEnd - now())

/** Shuffle the cards in the given places among themselves. Each place is a getter and setter for one card. */
export function shuffleSlots(slots: { get: () => number; set: (u: number) => void }[], rnd: () => number) {
  const cards = slots.map((s) => s.get())
  for (let i = cards.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[cards[i], cards[j]] = [cards[j], cards[i]]
  }
  slots.forEach((s, i) => s.set(cards[i]))
}

type Slot = { get: () => number; set: (u: number) => void }
/**
 * Deal the hidden cards of the other player with a lean: cards that players in this spot tend to be
 * holding are more likely to land in the hand. `lean` is 1 for no opinion, above 1 for likelier in hand.
 * The rest are shuffled evenly into the other hidden places.
 */
export function dealLeaning(hand: Slot[], rest: Slot[], lean: (uid: number) => number, rnd: () => number) {
  const cards = [...hand, ...rest].map((s) => s.get())
  // Each card draws a ticket; a bigger lean makes a high ticket likelier. The highest tickets are the hand.
  const ticket = cards.map((u) => ({ u, t: Math.pow(rnd(), 1 / Math.max(0.05, lean(u))) })).sort((a, b) => b.t - a.t)
  hand.forEach((s, i) => s.set(ticket[i].u))
  const others = ticket.slice(hand.length).map((x) => x.u)
  for (let i = others.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[others[i], others[j]] = [others[j], others[i]]
  }
  rest.forEach((s, i) => s.set(others[i]))
}

export function searchChoice<M>(game: SearchGame<M>, count: number, favourite: number, effort: Effort, rnd: () => number): number {
  if (count <= 1) return 0
  const deadline = Math.min(now() + effort.ms, turnEnd)
  const base = Math.floor(rnd() * 2 ** 31)
  const total = new Array<number>(count).fill(0)
  const runs = new Array<number>(count).fill(0)
  if (effort.stats) { effort.stats.total = total; effort.stats.runs = runs }
  const playOut = (choice: number, k: number) => {
    try {
      const m = game.copy()
      // The same guess number gives every choice the same imagined cards, so they are compared fairly.
      game.hide(m, rng(base + k * 7919))
      const luck = rng(base + k * 104729 + 1)
      game.answer(m, choice)
      if (!effort.sharp || !game.mine) {
        for (let steps = 0; game.open(m) && steps < effort.maxSteps && !game.stop?.(m); steps++) game.answer(m, game.habit(m, luck))
      } else {
        const path = [choice]
        let left = effort.sharpDepth ?? 1
        for (let steps = 0; game.open(m) && steps < effort.maxSteps; steps++) {
          let a = game.habit(m, luck)
          const n = game.options(m)
          if (left > 0 && n > 1 && !game.mine(m)) {
            left--
            // The other player looks ahead too: try each reply in the same imagined game.
            let worst = Infinity
            for (let j = 0; j < n; j++) {
              let sum = 0
              let got = 0
              for (let t = 0; t < effort.sharp; t++) {
                try {
                  const w = game.copy()
                  game.hide(w, rng(base + k * 7919))
                  for (const x of path) game.answer(w, x)
                  game.answer(w, j)
                  const l2 = rng(base + k * 31337 + steps * 613 + t * 977 + 5)
                  for (let s2 = 0; game.open(w) && s2 < effort.maxSteps; s2++) game.answer(w, game.habit(w, l2))
                  sum += game.result(w)
                  got++
                } catch { /* skip */ }
              }
              if (!got) continue
              const v = sum / got - (j === a ? 0.02 : 0)
              if (v < worst) { worst = v; a = j }
            }
          }
          path.push(a)
          game.answer(m, a)
        }
      }
      total[choice] += game.result(m) + (game.prior ? game.prior(choice) : 0)
      runs[choice]++
    } catch {
      // A guess that could not be played out (a card the engine expected elsewhere) is skipped.
    }
  }
  let alive = Array.from({ length: count }, (_, i) => i)
  if (game.skip) {
    const kept = alive.filter((c) => !game.skip!(c))
    if (kept.length === 1) return kept[0]
    if (kept.length) alive = kept
  }
  let spent = 0
  let k = 0
  if (effort.plain) {
    // Keep halving the field and spending more on the choices that look best.
    let per = Math.max(2, Math.floor(effort.sims / (count * 3)))
    while (alive.length > 1 && spent < effort.sims && now() < deadline) {
      for (let r = 0; r < per && now() < deadline; r++, k++) for (const c of alive) { playOut(c, k); spent++ }
      const score = (c: number) => (runs[c] ? total[c] / runs[c] : 0) + (c === favourite ? 0.02 : 0)
      alive = [...alive].sort((a, b) => score(b) - score(a)).slice(0, Math.max(1, Math.ceil(alive.length / 2)))
      per *= 2
    }
  } else {
    // Every round, each choice still in the running plays the same imagined game. A choice is dropped
    // as soon as it is clearly behind the leader on the games they both played; if nothing is clearly
    // behind, the weakest are dropped at set points so the samples go to the close calls. Thinking
    // stops early once one choice is clearly ahead of all the others.
    const seen: number[][] = Array.from({ length: count }, () => [])
    const mean = (c: number) => (runs[c] ? total[c] / runs[c] : 0) + (c === favourite ? 0.02 : 0)
    const behind = (lead: number, c: number, strict = false) => {
      const n = Math.min(seen[lead].length, seen[c].length)
      if (n < (strict ? 12 : 6)) return false
      let sum = 0
      let sq = 0
      for (let t = 0; t < n; t++) { const d = seen[lead][t] - seen[c][t]; sum += d; sq += d * d }
      const avg = sum / n
      const se = Math.sqrt(Math.max(1e-9, sq / n - avg * avg) / n)
      return avg - (strict ? 2.6 : 2.2) * se > 0
    }
    const doubted = (c: number) => !!game.doubt && game.doubt(c)
    const cuts = [0.3, 0.55, 0.75]
    let cut = 0
    while (alive.length > 1 && spent < effort.sims && now() < deadline) {
      for (const c of alive) {
        const before = total[c]
        const ran = runs[c]
        playOut(c, k)
        seen[c].push(runs[c] > ran ? total[c] - before : 0.5)
        spent++
      }
      k++
      const lead = alive.reduce((a, b) => (mean(b) > mean(a) ? b : a))
      alive = alive.filter((c) => c === lead || !behind(lead, c))
      if (cut < cuts.length && spent >= effort.sims * cuts[cut]) {
        cut++
        const ranked = [...alive].sort((a, b) => mean(b) - mean(a))
        const keep = ranked.slice(0, Math.max(2, Math.ceil(alive.length / 2)))
        // While a doubtful choice is in the running, the best ordinary choice stays to be compared with it.
        const ordinary = ranked.find((c) => !doubted(c))
        if (ordinary != null && !keep.includes(ordinary) && keep.some(doubted)) keep.push(ordinary)
        alive = keep
      }
    }
    if (runs.some((n) => n > 0) && game.doubt) {
      const tried = Array.from({ length: count }, (_, c) => c).filter((c) => runs[c] > 0)
      const top = (alive.length ? alive : tried).reduce((a, b) => (mean(b) > mean(a) ? b : a))
      const ordinary = tried.filter((c) => !doubted(c)).sort((a, b) => mean(b) - mean(a))[0]
      if (doubted(top) && ordinary != null) {
        // An unusual choice on top deserves a closer look before it is trusted or thrown out: play the
        // two off against each other for a while longer. It has to win by a wide, well-sampled margin,
        // because being on top is partly luck; anything less goes to the ordinary choice.
        const one = (c: number) => { const before = total[c]; const ran = runs[c]; playOut(c, k); seen[c].push(runs[c] > ran ? total[c] - before : 0.5) }
        // Only games both have played can be compared, so line the two records up first.
        const shared = Math.min(seen[top].length, seen[ordinary].length)
        seen[top].length = shared
        seen[ordinary].length = shared
        for (let extra = 0; extra < effort.sims && now() < deadline && !behind(top, ordinary, true) && !behind(ordinary, top); extra += 2, k++) { one(top); one(ordinary) }
        return behind(top, ordinary, true) ? top : ordinary
      }
    }
  }
  if (!runs.some((n) => n > 0)) return alive.includes(favourite) ? favourite : alive[0]
  const score = (c: number) => (runs[c] ? total[c] / runs[c] : -1) + (c === favourite ? 0.02 : 0)
  return alive.reduce((a, b) => (score(b) > score(a) ? b : a))
}

// ---------------------------------------------------------------------------------------------------------------------
// Whole-turn planning (Jeff, 2026-12-11: "I want it to decide the whole turn/combo, not one move at a time, for all games").
//
// At its first choice of a turn, the player writes down whole turns as plans: what the rules would do, then the same turn with one
// choice done differently, then two. The plans are written in an imagined deal (the hidden cards reshuffled), so they never use what
// the player cannot see. Each plan is then played out in many sample games (each with its own imagined deal, the same deals for every
// plan) to the judge's horizon, and the plan that wins most is kept. The player follows it choice by choice; when the game goes
// somewhere the plan did not expect (a card drawn, an opponent's Trap), it plans again with the time left, or thinks one choice at a time.
// A plan is a list of choices described by what they do (`key`), not by their place in the list of options, so it can be followed in
// any deal.

/** What a game must add to its SearchGame for whole-turn planning. `me` is the planning player. */
export type TurnGame<M> = SearchGame<M> & {
  /** The turn the planning player is taking now (a label), or null when it is not that player's turn. */
  turn: (m: M) => string | null
  /** The options of the question waiting, best first by the rules (the first is what the habits would do). Options that must never be chosen are left out. */
  rank: (m: M, rnd: () => number, style?: string) => number[]
  /** Kinds of whole turn worth writing a plan for each turn, besides the rules' own (Jeff, 2026-12-16: his list of options the player weighs every turn). `rank` with one of these puts the steps of that kind of turn first. */
  styles?: string[]
  /** Option i ends the turn while one of my Cookies could still knock out one of theirs (Jeff, 2026-12-16, replay DPNUmdiZV turn 4). Such a plan, or such a step
   * while plans are written, is weighed like any other but has to come out clearly ahead of the best plan that takes the knockout. */
  passes?: (m: M, i: number, open: boolean) => boolean
  /** One of my Cookies can knock out one of theirs right now. */
  killOpen?: (m: M) => boolean
  /** Leave such plans out whenever a plan that takes the knockout was written. */
  passDrop?: boolean
  /** Option i knocks out (or only hits) a smaller Cookie of theirs while another attack could knock out a bigger one (game 1043, Jeff's "kill Fire Spirit first").
   * Such a plan is weighed like any other but has to come out clearly ahead of the best plan without it. */
  weaker?: (m: M, i: number) => boolean
  /** The turn ends giving something away for free (Jeff, 2026-12-18: a 1 HP Cake Hound left out next to another Cookie). Such a plan is weighed like any other
   * but has to come out clearly ahead of the best plan that does not. */
  leaves?: (m: M) => boolean
  /** Jeff's skills (2026-12-18: "each skill gets considered while choosing what to do"): what a whole turn, played from the real position by these answers,
   * is worth on top of the sample games (focus, spread, Traps kept, their counter attack, my next turn, the gameplans, habits, tuck-aware targets, draining). */
  skills?: (real: M, path: number[]) => number
  /** Count an end of turn with nothing else left to do as a pass too. */
  passForced?: boolean
  /** Plans of this style are weighed even when they end the turn with a knockout still open (`passDrop` leaves the others out). */
  keepStyle?: string[]
  /** Small corrections to a step of a plan being written (a free skill first, damage aimed at somebody): each gives one more plan to weigh, at most `mendMax`. */
  mend?: (game: M, choice: number, ranked: number[]) => number[]
  mendMax?: number
  /** Plans of these styles are not doubted for a knockout still open at the end (a Trap in the other player's hand stops it in any order). */
  fairStyles?: string[]
  /** A plan of a `quiet` style is kept only when its kind of turn was really there (`used`): otherwise it is one more turn by habit that thins out the sample games of the others. */
  quiet?: { styles: string[]; used: (m: M) => boolean }
  /** A plan of one of these styles that was not picked is played off against the plan that was: `games` more pairs of sample games, both to the end of the match, and it is taken only when
   * it comes out clearly ahead (`share`: the part of the turn's time kept for this). `only`: such a plan is weighed by the play-off alone, so the others are chosen as if it were not there. `deal` shuffles the decks of each pair, so one draw does not decide it. The few sample games each plan gets when all are weighed can miss a turn that is much better (Jeff, 2026-12-31, replay aQkPeAYWD turn 5). */
  duel?: { styles: string[]; games: number; share: number; only?: boolean; deal?: (m: M, rnd: () => number) => void }
  /** Shuffles the decks of a sample game played to the end of the match (as in `duel`). */
  deal?: (m: M, rnd: () => number) => void
  /** The last comparing (finals): the best `keep` turns, whoever wrote them, for `share` of the turn's time. */
  finals?: { /** Go on until the time for the first plan is up, not only for their own share. */ fill?: boolean; keep: number; games: number; share: number }
  /** Expert finds its own turns (Jeff, 2026-12-31: "try many different whole turns, then compare the best few over more practice games"). See findTurns. */
  find?: { /** Times new turns are tried, each after a look at the best so far (3). */ rounds?: number; share: number; lines: number; keep: number; fork: (m: M) => () => M; board: (m: M) => string }
  /** Jeff, 2027-01-01 (use the hidden cards): the board my turn leaves (`m`, the other player to move) is a sure win for them next turn, whatever I answer (solve.ts).
   * Such a turn is left out whenever another turn is there that is not; `ms` is the most one board may take, `share` the part of the turn's time for all of them. */
  /** In a practice game played to the end of the match, at the start of a turn: the result for the planning player when the player to move has a sure win, or null (Jeff, 2027-01-01: the habits that play these games never found the
   * winning turn in 51 of 139 lost games). */
  sharp?: (m: M) => number | null
  keepMarks?: (m: M) => void
  lost?: { at: (m: M, ms: number) => boolean; ms: number; share: number; /** A longer look at the best few before they are compared for the last time. */ deep: number; deepShare: number; /** The part of the turn's time for writing plans, smaller than without these checks: the last comparing needs its practice games. */ write: number }
  /** A description of option i that stays the same in any deal (what is played where, not its index or the card's slot number). */
  key: (m: M, i: number) => string
  /** The other player's Cookies out now, so a plan is made again when a new one comes in (undefined: not looked at). */
  foes?: (m: M) => number[] | undefined
  /** The plan's next answer i passes a knockout that is open at this very question (the turn went another way than planned): plan the rest again. */
  stale?: (m: M, i: number) => boolean
  /** The player planning. */
  me: number
  /** Which match this is (the plan is remembered between choices). */
  id: string
  /** The answers given so far in the real match: a plan is followed only in the match it was made in, from the position it was made at. */
  history: number[]
}
/** Counts for the lab: turns planned, plans written, steps followed, plans made again after a surprise, choices left to one-at-a-time thinking, plans chosen that are not the rules' own turn. */
export const planStats = { thought: 0, turns: 0, written: 0, followed: 0, replans: 0, fallback: 0, changed: 0, checked: 0, deep: 0, dodged: 0, doomed: 0, picked: {} as Record<string, number> }
/** The kind of turn each written plan came from (its style, or 'rules'), by plan. */
const planFrom = new WeakMap<string[], string>()
/** Plans that end the turn with a knockout still open. */
const planPass = new WeakSet<string[]>()
/** Plans that take a smaller knockout while a bigger one was open. */
const planWeak = new WeakSet<string[]>()
/** Plans that end the turn giving something away for free. */
const planLeave = new WeakSet<string[]>()
/** The answers that play each written plan from the position it was written at. */
const planPath = new WeakMap<string[], number[]>()
type Plan = { keys: string[]; ptr: number; spent: number; sims: number; replans: number; at: number; sig: string; foes?: Set<number> }
const sigOf = (h: number[], n: number) => h.slice(0, n).join(',')
const plans = new Map<string, Plan>()
/** Forget every stored turn plan, so a test can try the same position again as a fresh match (tools/cookierun/bot-test.ts). */
export function forgetPlans(): void { plans.clear(); forgetClocks() }
/** Remember a few turns only. */
function remember(k: string, p: Plan) { plans.set(k, p); if (plans.size > 64) plans.delete(plans.keys().next().value as string) }

/** Write the whole-turn plans for the turn being played in `game`, best known first (the first is the rules' own turn). */
function writePlans<M>(game: TurnGame<M>, e: Effort, rnd: () => number, writeMs = (e.turnMs ?? 5000) * 0.45): string[][] {
  const T = game.turn(game.copy())
  const seed = Math.floor(rnd() * 2 ** 31)
  const apart = (style?: string) => !!style && !!game.duel?.only && game.duel.styles.includes(style)
  const max = (e.planMax ?? 16) + ((game.styles ?? []).some(apart) ? 1 : 0), alt = e.planAlt ?? 3, dev = e.planDev ?? 2
  const out: string[][] = []
  const seen = new Set<string>()
  type Cand = { path: number[]; keys: string[]; devs: number; style?: string; pass?: boolean; open?: boolean; weak?: boolean }
  const queue: Cand[] = [{ path: [], keys: [], devs: 0 }, ...(game.styles ?? []).map((style) => ({ path: [], keys: [], devs: 0, style }))]
  const mends: Cand[] = [], fixed = new Set<string[]>()
  const dice = rng(seed + 1)
  const thought = new Map<string, number[]>()
  // Writing the plans may use at most half of the turn's time; after that the rules' order fills in.
  const writeBy = Math.min(now() + writeMs, turnEnd)
  let tries = 0
  const paths = new Map<string[], number[]>()
  const write = (c: Cand) => {
    let m: M
    const quiet = !!c.style && !!game.quiet?.styles.includes(c.style), luck = quiet || apart(c.style) ? rng(seed + 2) : dice
    try {
      m = game.copy()
      game.hide(m, rng(seed))
      for (const a of c.path) game.answer(m, a)
    } catch { return }
    const path = [...c.path], keys = [...c.keys]
    let passed = !!c.pass, open = !!c.open, weak = !!c.weak
    try {
      for (let st = 0; game.open(m) && game.turn(m) === T && st < 200; st++) {
        const n = game.options(m)
        if (!game.mine!(m) || n <= 1) {
          const a = n <= 1 ? 0 : game.habit(m, luck)
          // Ending the turn because nothing else is left (energy spent on a chip) still passes a knockout that was open (replay of game 1060 turn 7).
          if (n === 1 && game.passForced && game.mine!(m) && game.passes?.(m, 0, open)) passed = true
          game.answer(m, a); path.push(a); continue
        }
        let ranked = game.rank(m, luck, c.style)
        if (!ranked.length) break
        if (game.killOpen?.(m)) open = true
        if (e.planThink && !c.style && ranked.length > 1 && (thought.has(path.join(',')) || now() < writeBy)) {
          const pk = path.join(',')
          let r = thought.get(pk)
          if (!r) { const mm = m, op = open; r = thinkRank(game, seed, path, ranked.slice(0, e.planWide ?? 4), e, luck, game.passes ? (i) => game.passes!(mm, i, op) : undefined, game.weaker ? (i) => game.weaker!(mm, i) : undefined); thought.set(pk, r) }
          ranked = r
        }
        if (c.devs < dev && !c.style) for (const b of ranked.slice(1, alt)) queue.push({ path: [...path, b], keys: [...keys, game.key(m, b)], devs: c.devs + 1, style: c.style, pass: passed || !!game.passes?.(m, b, open), open, weak: weak || !!game.weaker?.(m, b) })
        if (game.mend && mends.length < 24 && !apart(c.style)) for (const b of game.mend(m, ranked[0], ranked)) mends.push({ path: [...path, b], keys: [...keys, game.key(m, b)], devs: dev, style: c.style, pass: passed || !!game.passes?.(m, b, open), open, weak: weak || !!game.weaker?.(m, b) })
        if (game.passes?.(m, ranked[0], open)) passed = true
        if (game.weaker?.(m, ranked[0])) weak = true
        keys.push(game.key(m, ranked[0]))
        game.answer(m, ranked[0])
        path.push(ranked[0])
      }
    } catch { return }
    if (quiet && !game.quiet!.used(m)) return
    const sig = keys.join('>')
    if (seen.has(sig)) return
    seen.add(sig)
    planFrom.set(keys, c.style ?? (c.devs ? 'variation' : 'rules'))
    if (passed) planPass.add(keys)
    if (weak) planWeak.add(keys)
    try { if (game.leaves?.(m)) planLeave.add(keys) } catch { /* the position could not be read: nothing given away */ }
    paths.set(keys, path)
    planPath.set(keys, path)
    out.push(keys)
  }
  while (queue.length && out.length < max && tries++ < max * 4) write(queue.shift()!)
  // The double check (Jeff, 2026-12-30, replay xsYwSGyjx turn 3): the corrected versions of the plans written, the best known plans' first.
  // A correction of a corrected plan comes right after it (Xitang Cookie's skill first, and then not at nobody). With the list full, each takes the place of the variation written
  // last: more plans to weigh would leave fewer sample games for each.
  for (let k = game.mendMax ?? 4; mends.length && k > 0;) {
    const c = mends.shift()!, rest = mends.splice(0), n0 = out.length
    write(c); mends.push(...rest)
    if (out.length === n0) continue
    k--
    if (n0 >= max) for (let i = n0 - 1; i > 0; i--) if (planFrom.get(out[i]) === 'variation' && !fixed.has(out[i])) { out.splice(i, 1); break }
    fixed.add(out[out.length - 1])
  }
  // Every plan gives something away (Jeff, 2026-12-18: a 1 HP Cake Hound left out, replay eHN8JdUvB turn 13): try each other choice at each step of
  // the best plan, so there is a plan that does not for the leaving ones to beat (a self-hit that makes the Hound faint on our own turn, or stopping sooner).
  if (game.leaves && out.length && out.every((k) => planLeave.has(k))) {
    const base = paths.get(out[0])!, n0 = out.length
    const alts: Cand[] = []
    try {
      const m = game.copy()
      game.hide(m, rng(seed))
      const keys: string[] = []
      let passed = false, open = false, weak = false
      for (let i = 0; i < base.length; i++) {
        const a = base[i]
        if (!(game.open(m) && game.turn(m) === T)) break
        const n = game.options(m)
        if (game.mine!(m) && n > 1) {
          if (game.killOpen?.(m)) open = true
          for (let b = 0; b < n; b++) if (b !== a) alts.push({ path: [...base.slice(0, i), b], keys: [...keys, game.key(m, b)], devs: dev, pass: passed || !!game.passes?.(m, b, open), open, weak: weak || !!game.weaker?.(m, b) })
          if (game.passes?.(m, a, open)) passed = true
          if (game.weaker?.(m, a)) weak = true
          keys.push(game.key(m, a))
        }
        game.answer(m, a)
      }
    } catch { /* keep what was found */ }
    for (const c of alts.slice(0, 40)) {
      if (out.length - n0 >= 3 || out.filter((k) => !planLeave.has(k)).length >= 2) break
      write(c)
    }
  }
  return out
}

/**
 * Whole turns nobody wrote down (Jeff, 2026-12-31). First many turns are played with loose picks: mostly the rules' order, often another move, or a turn that did well with
 * another ending. Turns that leave the same board count once. Each is judged by practice games that start from the board it leaves, so the turn itself is not played again;
 * the weak ones drop out round by round and the practice games go to the rest. Returns the best few; they still have to win against the other plans in new practice games.
 * `taken`: the plans already written, by their answers, so the same turn is not returned twice.
 */
export function findTurns<M>(game: TurnGame<M>, taken: number[][], e: Effort, ms: number, rnd: () => number, lost?: (path: number[]) => boolean): string[][] {
  // The lab thinks with few sample games: fewer turns are tried there too.
  const f = game.find!, few = Math.min(1, (e.turnSims ?? 4000) / 1000), T = game.turn(game.copy()), until = Math.min(now() + ms, turnEnd)
  type Line = { path: number[]; at: number[]; fork: () => M; n: number; sum: number; known: boolean }
  const all = new Map<string, Line>()
  const pickOne = (list: number[]) => { let k = 0; while (k < list.length - 1 && rnd() < 0.5) k++; return list[k] }
  /** Play the turn: these answers first, then loosely (`eps`: how often not the rules' first choice; 0 follows the answers given to the end). */
  const play = (path: number[], eps: number, known = false): Line | null => {
    try {
      const m = game.copy(), p = [...path], at: number[] = []
      let i = 0
      for (let st = 0; game.open(m) && game.turn(m) === T && st < 200; st++) {
        const n = game.options(m), mine = game.mine!(m) && n > 1
        let a: number
        if (i < path.length) a = path[i]
        else if (n <= 1) a = 0
        else if (!mine) a = game.habit(m, rnd)
        else {
          const ranked = game.rank(m, rnd)
          if (!ranked.length) return null
          a = ranked.length > 1 && rnd() < eps ? pickOne(ranked.slice(1)) : ranked[0]
        }
        if (mine) at.push(i)
        if (i >= path.length) p.push(a)
        game.answer(m, a); i++
      }
      if (game.turn(m) === T && game.open(m)) return null
      const id = f.board(m), old = all.get(id)
      if (old) { old.known ||= known; return null }
      const line: Line = { path: p, at, fork: f.fork(m), n: 0, sum: 0, known }
      all.set(id, line)
      return line
    } catch { return null }
  }
  const base = Math.floor(rnd() * 2 ** 31)
  const sample = (l: Line) => {
    const k = l.n, luck = rng(base + k * 104729 + 1)
    try {
      const m = l.fork()
      for (let st = 0; game.open(m) && st < e.maxSteps && !game.stop?.(m); st++) game.answer(m, game.habit(m, luck))
      l.sum += game.result(m)
    } catch { l.sum += 0.5 }
    l.n++
  }
  const mean = (l: Line) => l.sum / Math.max(1, l.n), best = (n: number) => [...all.values()].sort((a, b) => mean(b) - mean(a)).slice(0, n)
  for (const p of taken) play(p, 0, true)
  const size = Math.max(20, f.lines * few)
  for (let round = 0; round < (f.rounds ?? 3) && now() < until; round++) {
    // New turns: loose ones first, then the best so far with another ending.
    const from = round ? best(6) : []
    const stopAt = now() + (until - now()) * 0.3
    for (let k = 0, made = 0; k < size * 3 && made < size / Math.min(3, round + 1) && now() < stopAt; k++) {
      const l = from.length ? from[k % from.length] : null
      const cut = l && l.at.length ? l.at[Math.floor(rnd() * l.at.length)] : 0
      if (play(l ? l.path.slice(0, cut) : [], l ? 0.5 : 0.15 + 0.35 * rnd())) made++
    }
    let set = [...all.values()]
    for (const [upTo, keep] of [[2, 0.4], [6, 0.4], [16, 0.5]] as const) {
      for (const l of set) while (l.n < upTo && now() < until) sample(l)
      set = set.sort((a, b) => mean(b) - mean(a)).slice(0, Math.max(6, Math.ceil(set.length * keep)))
    }
  }
  // A closer look at the last few, on practice games they all share.
  const last = best(100).filter((l) => l.n >= 6).slice(0, 10)
  for (const l of last) while (l.n < 40 && now() < until) sample(l)
  const out: string[][] = []
  const order = last.sort((a, b) => mean(b) - mean(a))
  // Turns that lose for sure next turn are passed over. When every turn so far does, the others that were tried are looked through for one that does not.
  const dead = new Set<Line>()
  if (lost) {
    for (const l of order) if (lost(l.path)) dead.add(l)
    if (order.every((l) => dead.has(l)) && taken.every((p) => lost(p))) for (const l of best(all.size)) {
      if (order.includes(l)) continue
      if (order.length - dead.size >= f.keep) break
      if (!lost(l.path)) order.push(l)
    }
  }
  for (const l of order) {
    if (l.known || dead.has(l)) continue
    if (out.length >= f.keep) break
    // Written down like any other plan, with what is doubtful about it.
    try {
      const m = game.copy(), keys: string[] = []
      let passed = false, open = false, weak = false
      for (const a of l.path) {
        if (game.mine!(m) && game.options(m) > 1) {
          if (game.killOpen?.(m)) open = true
          if (game.passes?.(m, a, open)) passed = true
          if (game.weaker?.(m, a)) weak = true
          keys.push(game.key(m, a))
        } else if (game.passForced && game.mine!(m) && game.passes?.(m, 0, open)) passed = true
        game.answer(m, a)
      }
      if (!keys.length) continue
      planFrom.set(keys, 'found'); planPath.set(keys, l.path)
      if (passed) planPass.add(keys)
      if (weak) planWeak.add(keys)
      try { if (game.leaves?.(m)) planLeave.add(keys) } catch { /* nothing given away */ }
      out.push(keys)
    } catch { /* left out */ }
  }
  findStats.turns++; findStats.lines += all.size; findStats.found += out.length
  return out
}
/** The answers that play a written plan (for the study tools). */
export const pathOf = (keys: string[]) => planPath.get(keys) ?? []
export const findStats = { turns: 0, lines: 0, found: 0, turned: 0 }

/** The plans Expert would weigh at this position, with the answers that play each (for the skill study, tools/cookierun/skill-data.ts). */
export function planList<M>(game: TurnGame<M>, e: Effort, rnd: () => number): { keys: string[]; path: number[]; pass: boolean; weak: boolean; leave: boolean }[] {
  return writePlans(game, e, rnd).map((k) => ({ keys: k, path: planPath.get(k) ?? [], pass: planPass.has(k), weak: planWeak.has(k), leave: planLeave.has(k) }))
}

/** Expert's own order of the candidate moves at one step of a plan being written: each is played out in sample games from that step of the imagined deal. */
function thinkRank<M>(game: TurnGame<M>, seed: number, path: number[], cand: number[], e: Effort, rnd: () => number, pass?: (i: number) => boolean, weak?: (i: number) => boolean): number[] {
  const sg: SearchGame<M> = {
    ...game,
    copy: () => { const m = game.copy(); game.hide(m, rng(seed)); for (const a of path) game.answer(m, a); return m },
    skip: (c) => !cand.includes(c),
    doubt: pass && cand.some((c) => !pass(c)) ? pass : undefined,
  }
  if (sg.doubt && game.passDrop) { const keep = cand.filter((c) => !pass!(c)); if (keep.length === 1) return [...keep, ...cand.filter((c) => pass!(c))]; sg.skip = (c) => !keep.includes(c); sg.doubt = undefined; cand = [...keep, ...cand.filter((c) => pass!(c))] }
  // A smaller knockout while a bigger one is there is doubted: it has to win clearly.
  if (!sg.doubt && weak) { const live = cand.filter((c) => !(game.passDrop && pass?.(c))); if (live.some((c) => weak(c)) && live.some((c) => !weak(c))) sg.doubt = weak }
  let n = 0
  try { const m = sg.copy(); n = game.options(m) } catch { return cand }
  const stats = { total: [] as number[], runs: [] as number[] }
  const best = searchChoice(sg, n, cand[0], { ...e, sims: e.planThink!, ms: Math.max(30, (e.turnMs ?? 5000) * 0.05), stats }, rnd)
  planStats.thought++
  const mean = (c: number) => (stats.runs[c] ? stats.total[c] / stats.runs[c] : -1)
  const order = [...cand].sort((a, b) => mean(b) - mean(a))
  // A pass that did not come out clearly ahead goes behind the choice the search kept.
  return sg.doubt && cand.includes(best) ? [best, ...order.filter((c) => c !== best)] : order
}

/** Which written plans must win clearly: those that pass a knockout or take a smaller one, when some plan does neither. When every plan passes
 * (a Trap in the imagined deal stopped the knockout in each), the smaller-knockout ones are still doubted among them. */
function doubtOf(list: string[][], fair?: string[]): ((i: number) => boolean) | undefined {
  const bad = (k: string[]) => (planPass.has(k) && !fair?.includes(planFrom.get(k) ?? '')) || planWeak.has(k) || planLeave.has(k)
  if (list.some(bad) && list.some((k) => !bad(k))) return (i) => bad(list[i])
  if (list.some((k) => planWeak.has(k)) && list.some((k) => !planWeak.has(k))) return (i) => planWeak.has(list[i])
  return undefined
}
/** Follow a plan in a sample game until the turn ends: the planning player's choices by the plan, everything else (and anything the plan did not foresee) by habit. */
function followPlan<M>(game: TurnGame<M>, m: M, T: string | null, keys: string[], rnd: () => number) {
  let j = 0, off = false
  for (let st = 0; game.open(m) && game.turn(m) === T && st < 200; st++) {
    const n = game.options(m)
    if (n <= 1) { game.answer(m, 0); continue }
    if (!game.mine!(m) || off || j >= keys.length) { game.answer(m, game.habit(m, rnd)); continue }
    let i = -1
    for (let k = 0; k < n && i < 0; k++) if (game.key(m, k) === keys[j]) i = k
    if (i < 0) { off = true; game.answer(m, game.habit(m, rnd)); continue }
    j++
    game.answer(m, i)
  }
}

/**
 * The last comparing (Jeff, 2026-12-31: "compare the best few over more practice games"). The short practice games stop after two turns and are read by the judge; here the best few turns
 * are also played to the end of the match, with the decks shuffled, and the two scores count the same. Checked against stronger players finishing the match from 306 boards: both scores
 * together agree with who wins more often than either alone (0.41 against 0.34 and 0.35).
 * `own`: each turn's average so far with its skill points, `prior`: the skill points in it.
 */
function finals<M>(game: TurnGame<M>, T: string | null, cand: { keys: string[]; own: number; runs: number; prior: number; doubt: boolean }[], by: number, games: number, e: Effort, rnd: () => number): number {
  const base = Math.floor(rnd() * 2 ** 31), deal = game.duel?.deal ?? game.deal
  const c = cand.map((x) => ({ ...x, sum: (x.own - x.prior) * x.runs, n: x.runs, fin: [] as number[] }))
  const own = (x: typeof c[0]) => (x.n ? x.sum / x.n : 0.5), end = (x: typeof c[0]) => (x.fin.length ? x.fin.reduce((a, b) => a + b, 0) / x.fin.length : 0.5)
  const score = (x: typeof c[0]) => (own(x) + end(x)) / 2 + x.prior
  const play = (keys: string[], k: number, toEnd: boolean) => {
    const m = game.copy()
    game.hide(m, rng(base + k * 7919))
    if (toEnd) game.keepMarks?.(m)
    if (toEnd) deal?.(m, rng(base + k * 31337 + 7))
    const luck = rng(base + k * 104729 + 1)
    followPlan(game, m, T, keys, luck)
    for (let st = 0; game.open(m) && st < e.maxSteps && (toEnd || !game.stop?.(m)); st++) {
      const v = toEnd ? game.sharp?.(m) : null
      if (v != null) return v
      game.answer(m, game.habit(m, luck))
    }
    return game.result(m)
  }
  /** How far `a` is ahead of `b`, in standard errors. */
  const ahead = (a: typeof c[0], b: typeof c[0]) => {
    const n = Math.min(a.fin.length, b.fin.length)
    let s = 0, q = 0
    for (let i = 0; i < n; i++) { const d = a.fin[i] - b.fin[i]; s += d; q += d * d }
    const se = Math.sqrt((q / n - (s / n) ** 2 + 0.02) / n + 0.08 / Math.max(1, a.n) + 0.08 / Math.max(1, b.n)) / 2
    return (score(a) - score(b)) / se
  }
  let alive = c.map((_, i) => i)
  for (let k = 0; k < games && alive.length > 1 && now() < by; k++) {
    for (const i of alive) {
      try { c[i].fin.push(play(c[i].keys, k, true)) } catch { c[i].fin.push(0.5) }
      if (c[i].n < 60) try { c[i].sum += play(c[i].keys, k + 50000, false); c[i].n++ } catch { /* skipped */ }
    }
    if (k >= 19 && k % 10 === 9) { const top = alive.reduce((a, b) => (score(c[b]) > score(c[a]) ? b : a)); alive = alive.filter((i) => i === top || ahead(c[top], c[i]) < 2) }
  }
  if (c.some((x) => x.fin.length < 10)) return -1
  let top = alive.reduce((a, b) => (score(c[b]) > score(c[a]) ? b : a))
  // A turn that passes a knockout or gives something away has to come out clearly ahead of the best that does not.
  if (c[top].doubt) {
    const rest = c.map((_, i) => i).filter((i) => !c[i].doubt)
    if (rest.length) { const o = rest.reduce((a, b) => (score(c[b]) > score(c[a]) ? b : a)); if (ahead(c[top], c[o]) < 2) top = o }
  }
  return top
}

/** Plan `a` against plan `b` in the same sample games, each to the end of the match: true when `a` is clearly ahead. */
function playOff<M>(game: TurnGame<M>, T: string | null, a: string[], b: string[], games: number, by: number, maxSteps: number, rnd: () => number): boolean {
  const base = Math.floor(rnd() * 2 ** 31)
  let n = 0, sum = 0, sq = 0
  for (let k = 0; k < games && now() < by; k++) {
    try {
      const [x, y] = [a, b].map((keys) => {
        const m = game.copy()
        game.hide(m, rng(base + k * 7919))
        const deal = game.duel?.deal ?? game.deal
        deal?.(m, rng(base + k * 31337 + 7))
        const luck = rng(base + k * 104729 + 1)
        followPlan(game, m, T, keys, luck)
        for (let st = 0; game.open(m) && st < maxSteps; st++) game.answer(m, game.habit(m, luck))
        return game.result(m)
      })
      n++; sum += x - y; sq += (x - y) ** 2
    } catch { /* a game that could not be played out is skipped */ }
  }
  if (n < 30) return false
  const avg = sum / n, se = Math.sqrt(Math.max(1e-9, sq / n - avg * avg) / n)
  return avg > 1.65 * se
}

/**
 * The planning player's choice now, by whole-turn planning, or null to think one choice at a time instead
 * (not this player's turn, planning off, or the time for this turn used up).
 */
export function turnChoice<M>(real: M, game: TurnGame<M>, e: Effort, rnd: () => number): number | null {
  if (!e.turnSims || !game.mine!(real)) return null
  const T = game.turn(real)
  if (T == null) return null
  const id = `${game.id}|${game.me}|${T}`
  const n = game.options(real)
  let p = plans.get(id)
  // A plan made in another match (the lab plays the same deal twice, seats swapped) or another line of this one is forgotten.
  if (p && (game.history.length < p.at || sigOf(game.history, p.at) !== p.sig)) { plans.delete(id); p = undefined }
  // The next step of the plan, if the game is where the plan expected.
  // Jeff's yes, 2026-12-30 (replay M2iAC7Sdp turn 6): not when the other player put a new Cookie out since the plan was made. "End turn" still matched, so the
  // plan was followed to its end past a knockout on that new Cookie. The rest of the turn is planned again, while there is planning time left.
  const foes = game.foes?.(real)
  const newFoe = !!p && !!foes && !!p.foes && p.replans < 3 && (e.turnMs ?? 5000) - p.spent >= 250 && p.sims >= 8 && foes.some((u) => !p!.foes!.has(u))
  if (p && !newFoe && p.ptr < p.keys.length && !e.planEvery) {
    for (let i = 0; i < n; i++) if (game.key(real, i) === p.keys[p.ptr] && !game.stale?.(real, i)) { p.ptr++; planStats.followed++; return i }
  }
  // Plan (again) with what is left of this turn's time: the first plan may use the whole budget, a new one after a surprise what remains.
  const budget = e.turnMs ?? 5000
  const spent = p?.spent ?? 0
  if (p && !e.planEvery && (p.replans >= 3 || budget - spent < 250 || p.sims < 8)) { planStats.fallback++; return null }
  if (p) planStats.replans++; else planStats.turns++
  const t0 = now()
  const sims = p && !e.planEvery ? Math.max(8, Math.floor(p.sims / 2)) : e.turnSims
  // The whole turn, writing the plans, weighing them and any thinking after, keeps within the turn's time: writing may take up to 45% of what is left, weighing up to 85% in all.
  const left = p ? budget - spent : budget
  // A turn that may end in a play-off (`duel`) keeps time for it: the other steps get less. Without this the play-off could be left with none (replay aQkPeAYWD turn 5).
  const due = !!game.duel && !!game.finals && !!game.styles?.some((x) => game.duel!.styles.includes(x))
  let list = writePlans(game, e, rnd, left * (due ? 0.3 : game.lost?.write ?? 0.45))
  // Boards already worked out, by what they look like: several turns leave the same one. A turn with a play-off has little time to spare for it (replay aQkPeAYWD turn 9).
  const sure = new Map<string, { v: boolean; ms: number }>()
  let sureMs = game.lost ? left * (due ? 0.03 : game.lost.share) : 0, each = game.lost?.ms ?? 0
  const lost = game.lost && game.find ? (path: number[]): boolean => {
    const t1 = now()
    try {
      const m = game.copy()
      for (const a of path) game.answer(m, a)
      if (!game.open(m) || game.turn(m) === T) return false
      const id = game.find!.board(m)
      const old = sure.get(id)
      if (old && (old.v || old.ms >= each)) return old.v
      if (sureMs <= 0) return false
      const v = game.lost!.at(m, Math.min(each, sureMs, clockLeft()))
      sure.set(id, { v, ms: each }); planStats.checked++
      return v
    } catch { return false } finally { sureMs -= now() - t1 }
  } : undefined
  if (game.find && list.length) list = [...list, ...findTurns(game, list.map((k) => planPath.get(k)).filter((x): x is number[] => !!x), e, left * (due ? 0.1 : game.find.share), rnd, lost)]
  if (lost) {
    const safe = list.filter((k) => { const q = planPath.get(k); return !q || !lost(q) })
    if (safe.length < list.length) { if (safe.length) { list = safe; planStats.dodged++ } else planStats.doomed++ }
  }
  const planned = list
  if (game.passDrop && list.some((k) => !planPass.has(k))) {
    const keep = list.filter((k) => !planPass.has(k))
    // When every plan that takes the knockout leaves a 1 HP Cake Hound out (Jeff, 2026-12-18, his change 1: replay eHN8JdUvB turn 13), the plans that
    // let the knockout go without leaving one stay in, and the two are weighed against each other.
    const clean = list.filter((k) => planPass.has(k) && !planLeave.has(k))
    list = keep.every((k) => planLeave.has(k)) && clean.length ? [...keep, ...clean.slice(0, 3)] : keep
    // A plan written on purpose from one kind of turn stays in even when a Trap stopped its knockout: it has to come out clearly ahead, like any plan that passes.
    if (game.keepStyle) for (const k of planned) if (!list.includes(k) && game.keepStyle.includes(planFrom.get(k) ?? '')) list.push(k)
  }
  const rivals = game.duel ? list.filter((k) => game.duel!.styles.includes(planFrom.get(k) ?? '')) : []
  if (game.duel?.only && list.length > rivals.length) list = list.filter((k) => !rivals.includes(k))
  if (!list.length) return null
  planStats.written += list.length
  let pick = 0
  const fin = game.finals && list.length > 1 ? game.finals : null
  const finShare = fin ? (due ? 0.15 : fin.share) : 0, share = finShare + (rivals.length ? game.duel!.share : 0)
  const stats = { total: [] as number[], runs: [] as number[] }
  let prior: (i: number) => number = () => 0, doubted: ((i: number) => boolean) | undefined
  if (list.length > 1) {
    const fresh = new WeakSet<object>()
    const sg: SearchGame<M> = {
      ...game,
      copy: () => { const m = game.copy(); fresh.add(m as object); return m },
      // The first answer on a copy is "play this whole turn"; after that the sample game goes on by habit.
      answer: (m, i) => { if (fresh.has(m as object)) { fresh.delete(m as object); followPlan(game, m, T, list[i], rng(i * 7 + 3)) } else game.answer(m, i) },
      options: (m) => (fresh.has(m as object) ? list.length : game.options(m)),
      skip: undefined,
      doubt: e.planTrust ? (i) => i !== 0 : doubtOf(list, game.fairStyles),
    }
    if (game.skills) {
      const bonus = list.map((k) => { const pp = planPath.get(k); if (!pp) return 0; try { return game.skills!(real, pp) } catch { return 0 } })
      if (bonus.some((b) => b !== 0)) sg.prior = (i) => (i < bonus.length ? bonus[i] : 0)
    }
    prior = sg.prior ?? prior; doubted = sg.doubt
    pick = searchChoice(sg, list.length, 0, { ...e, stats, sims, ms: Math.max(lost && !due ? left * 0.07 : 50, left * ((p ? 0.8 : due ? 0.9 : 0.85) - share - (lost && !due ? 0.17 : 0)) - (now() - t0)) }, rnd)
  }
  if (fin) {
    const mean = (i: number) => (stats.runs[i] ? stats.total[i] / stats.runs[i] : -1)
    // The best by the short games, the one they picked.
    let order = list.map((_, i) => i).filter((i) => i === pick || stats.runs[i] > 0).sort((a, b) => Number(b === pick) - Number(a === pick) || mean(b) - mean(a))
    if (lost && !due) {
      sureMs = left * game.lost!.deepShare; each = game.lost!.deep
      const safe: number[] = []
      let out = 0
      for (const i of order) { if (safe.length >= fin.keep) break; const q = planPath.get(list[i]); if (q && lost(q)) out++; else safe.push(i) }
      if (out && safe.length) { order = safe; pick = safe[0]; planStats.deep++ }
    }
    order = order.slice(0, fin.keep)
    const cand = order.map((i) => ({ keys: list[i], own: stats.runs[i] ? mean(i) : 0.5, runs: stats.runs[i] ?? 0, prior: prior(i), doubt: !!doubted?.(i) }))
    // The first plan of a turn leaves some time to plan again after a surprise: a turn played to its end without it used the support kept for a Trap (replay aQkPeAYWD turn 9).
    const w = cand.length > 1 ? finals(game, T, cand, Math.min(fin.fill && !due ? Infinity : now() + left * finShare, turnEnd, t0 + left * (p || !lost ? 1 : 0.94)), Math.max(20, Math.round(fin.games * Math.min(1, (e.turnSims ?? 4000) / 1000))), e, rnd) : -1
    if (w >= 0) { if (!list.includes(cand[w].keys)) list = [...list, cand[w].keys]; if (list[pick] !== cand[w].keys) findStats.turned++; pick = list.indexOf(cand[w].keys) }
  }
  if (rivals.length && list[pick] !== rivals[0] && playOff(game, T, rivals[0], list[pick], game.duel!.games, Math.min(now() + left * game.duel!.share, turnEnd), e.maxSteps, rnd)) {
    if (!list.includes(rivals[0])) list = [...list, rivals[0]]
    pick = list.indexOf(rivals[0])
  }
  const keys = list[pick]
  if (pick) planStats.changed++
  const from = planFrom.get(keys) ?? 'rules'
  planStats.picked[from] = (planStats.picked[from] ?? 0) + 1
  const np: Plan = { keys, ptr: 0, spent: spent + (now() - t0), sims, replans: (p?.replans ?? -1) + 1, at: game.history.length, sig: sigOf(game.history, game.history.length), foes: foes && new Set(foes) }
  remember(id, np)
  for (let i = 0; i < n; i++) if (game.key(real, i) === keys[0]) { np.ptr = 1; return i }
  return null
}
/**
 * The whole-turn plan as a guide (2026-12-13, CookieRun first): the player still thinks one choice at a time, but in its sample games the rest
 * of its own turn follows this plan instead of the habits, so each move is judged by the turn it leads into (a set-up move is worth its payoff).
 * Returns the plan's steps not yet taken, planning the turn at its first choice (and again when the game leaves the plan, at most twice).
 */
export function turnGuide<M>(real: M, game: TurnGame<M>, e: Effort, rnd: () => number): string[] | null {
  if (!e.turnSims || !game.mine!(real)) return null
  const T = game.turn(real)
  if (T == null) return null
  const id = `${game.id}|${game.me}|${T}`
  let p = plans.get(id)
  if (p && (game.history.length < p.at || sigOf(game.history, p.at) !== p.sig)) { plans.delete(id); p = undefined }
  const n = game.options(real)
  const left = (q: Plan) => q.keys.slice(q.ptr)
  const onPlan = (q: Plan) => { const rest = new Set(left(q)); if (!rest.size) return true; for (let i = 0; i < n; i++) if (rest.has(game.key(real, i))) return true; return false }
  if (p && (onPlan(p) || p.replans >= 2)) return left(p)
  if (p) planStats.replans++; else planStats.turns++
  const t0 = now()
  const sims = p ? Math.max(8, Math.floor(p.sims / 2)) : e.turnSims
  const list = writePlans(game, e, rnd)
  if (!list.length) return null
  planStats.written += list.length
  let pick = 0
  if (list.length > 1) {
    const fresh = new WeakSet<object>()
    const sg: SearchGame<M> = {
      ...game,
      copy: () => { const m = game.copy(); fresh.add(m as object); return m },
      answer: (m, i) => { if (fresh.has(m as object)) { fresh.delete(m as object); followPlan(game, m, T, list[i], rng(i * 7 + 3)) } else game.answer(m, i) },
      options: (m) => (fresh.has(m as object) ? list.length : game.options(m)),
      skip: undefined,
      doubt: e.planTrust ? (i) => i !== 0 : undefined,
    }
    pick = searchChoice(sg, list.length, 0, { ...e, sims, ms: Math.max(50, (e.turnMs ?? 5000) * (p ? 0.15 : 0.4)) }, rnd)
  }
  if (pick) planStats.changed++
  const np: Plan = { keys: list[pick], ptr: 0, spent: (p?.spent ?? 0) + (now() - t0), sims, replans: (p?.replans ?? -1) + 1, at: game.history.length, sig: sigOf(game.history, game.history.length) }
  remember(id, np)
  return left(np)
}
/** Tell the guide which step was taken for real (by its description), so the plan's later steps are what is left. */
export function guideTook(id: string, key: string) {
  for (const [k, p] of plans) if (k.startsWith(id + '|')) { const j = p.keys.indexOf(key, p.ptr); if (j >= 0) { p.ptr = j + 1; planStats.followed++ } }
}
/** Planning time left in the player's turn (ms), or null when no plan was made this turn: thinking one choice at a time after the plan keeps within it. */
export function turnLeft<M>(real: M, game: TurnGame<M>, e: Effort): number | null {
  const T = game.turn(real)
  const p = T == null ? undefined : plans.get(`${game.id}|${game.me}|${T}`)
  return p ? (e.turnMs ?? 5000) - p.spent : null
}
/** Count thinking done outside the plan (one choice at a time) against the turn's time. */
export function turnSpend<M>(real: M, game: TurnGame<M>, ms: number) {
  const T = game.turn(real)
  const p = T == null ? undefined : plans.get(`${game.id}|${game.me}|${T}`)
  if (p) p.spent += ms
}
/** The plan the player is following this turn, for the review page and tests. */
export function currentPlan(id: string): string[] | undefined { for (const [k, p] of plans) if (k.startsWith(id + '|')) return p.keys; return undefined }

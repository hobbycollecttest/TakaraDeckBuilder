// The computer player for Haikyu. It plays by the same rules as a person and only uses
// what a person in its seat could see: its own hand and the cards that are face up.
import { HQ, type Opt, type Side } from './engine.js'
import { EFFORT, LEVELS, onClock, clockLeft, dealLeaning, searchChoice, shuffleSlots, planEffort, turnChoice, turnLeft, type Effort, type Level, type SearchGame, type TurnGame } from './search.js'

export { LEVELS, type Level }

const best = (opts: Opt[], score: (o: Opt) => number) => {
  let at = 0
  let top = -Infinity
  opts.forEach((o, i) => { const v = score(o); if (v > top) { top = v; at = i } })
  return at
}

/** The total Block Point the computer could put up from its hand. */
function blockPlan(g: HQ, p: Side, need: number) {
  const pool = g.P(p).hand.filter((u) => g.canEnter(p, u, 'center')).sort((a, b) => (g.def(b).bl ?? 0) - (g.def(a).bl ?? 0))
  const names = new Set<string>()
  const picks: number[] = []
  let sum = 0
  for (const u of pool) {
    if (picks.length >= 3 || names.has(g.def(u).name)) continue
    picks.push(u)
    names.add(g.def(u).name)
    sum += g.def(u).bl ?? 0
    if (sum >= need) break
  }
  return { sum, picks }
}

/** A receiver that meets the attack, a setter and an attacker, all different characters. */
function fullRally(g: HQ, chars: number[], off: number) {
  for (const r of chars) {
    if ((g.def(r).rc ?? -1) < off) continue
    for (const st of chars) {
      if (st === r || g.def(st).st == null || g.def(st).name === g.def(r).name) continue
      for (const a of chars) {
        if (a === r || a === st || g.def(a).at == null) continue
        if (g.def(a).name === g.def(r).name || g.def(a).name === g.def(st).name) continue
        return true
      }
    }
  }
  return false
}

/** The block is certain and the hand could not finish a rally anyway: receiving would throw the point away. */
function mustBlock(g: HQ) {
  const req = g.req!
  if (req.kind !== 'start' || !req.opts.some((x) => x.t === 'block')) return false
  const off = g.s.off[(1 - req.p) as Side] ?? 0
  const chars = g.P(req.p).hand.filter((u) => g.isChar(u))
  return blockPlan(g, req.p, off).sum >= off && !fullRally(g, chars, off)
}

/** A single blocker is enough to stop the ball, and the bot receives anyway. Not always wrong, so it is only a habit, never forbidden. */
function oneBlockerEnough(g: HQ) {
  const req = g.req!
  if (req.kind !== 'start' || !req.opts.some((x) => x.t === 'block')) return false
  const off = g.s.off[(1 - req.p) as Side] ?? 0
  const plan = blockPlan(g, req.p, off)
  return plan.sum >= off && plan.picks.length <= 1
}

/**
 * What the computer has been taught about. `forbid` marks a choice Hard and Expert never consider;
 * the others are habits the lab keeps count of. The bot lab (tools/bot-lab) measures how often each
 * happens and keeps saved positions to check against.
 */
export const MISTAKES: { id: string; taught: string; what: string; forbid: boolean; is: (g: HQ, x: Opt) => boolean }[] = [
  // 2026-12-07: narrowed to a block one blocker makes. In his recorded wins Jeff receives 16 of 20 times when the certain block needs two or three blockers, so that is not a move that is never right.
  { id: 'receive-when-must-block', taught: '2026-11-22', what: 'Receives when one blocker made the block certain and the hand could not finish a rally', forbid: true, is: (g, x) => x.t === 'receive' && mustBlock(g) && oneBlockerEnough(g) },
  { id: 'receive-when-one-blocker-enough', taught: '2026-11-22', what: 'Receives when a single blocker would have stopped the ball', forbid: false, is: (g, x) => x.t === 'receive' && oneBlockerEnough(g) },
]

/** One of the computer's own choices in a planned turn: receive or block, then who goes into which area. */
type Step = { kind: 'start' | 'enter'; t: Opt['t']; area?: Opt['area']; uid?: number }
const MAX_PLANS = 6
const MAX_NODES = 40
const WIDTH = 2

/**
 * Whole turns to weigh against each other: receive or block, and for each area the habit's own pick
 * plus the next strongest cards for that job. The first plan is what the Normal habits would do.
 * Only cards in hand right now are planned with; a card drawn mid-turn is weighed when it arrives.
 */
function turnPlans(real: HQ, rnd: () => number): Step[][] {
  const me = real.req!.p
  const turn = real.s.turnNo
  const inHand = new Set(real.P(me).hand)
  const at = (path: number[]) => HQ.replay(real.setup, [...real.answers, ...path])
  const mine = (g: HQ) => !!g.req && g.req.p === me && g.s.turnNo === turn && g.s.winner == null
  const planned = (g: HQ) => mine(g) && (g.req!.kind === 'start' || g.req!.kind === 'enter')
  const settle = (g: HQ, path: number[]) => {
    for (let n = 0; n < 16 && mine(g) && !planned(g); n++) {
      const c = g.req!.opts.length <= 1 ? 0 : habit(g, 'normal', rnd)
      path.push(c)
      g.answer(c)
    }
    return planned(g)
  }
  const stat = (g: HQ, o: Opt) => {
    const d = g.def(o.uid!)
    return o.area === 'receive' ? d.rc ?? 0 : o.area === 'set' ? d.st ?? 0 : o.area === 'attack' ? d.at ?? 0 : o.area === 'serve' ? d.sv ?? 0 : d.bl ?? 0
  }
  const plans: Step[][] = []
  let nodes = 0
  const walk = (path: number[], steps: Step[]) => {
    if (plans.length >= MAX_PLANS || nodes++ > MAX_NODES) return
    const g = at(path)
    if (!planned(g)) { if (steps.length) plans.push(steps); return }
    const req = g.req!
    const fav = habit(g, 'normal', rnd)
    // The habit's pick first, so the first finished plan is the habits' whole turn.
    const order = [fav]
    if (req.kind === 'start') req.opts.forEach((o, i) => { if (i !== fav && !MISTAKES.some((k) => k.forbid && k.is(g, o))) order.push(i) })
    else {
      const names = new Set<string>([req.opts[fav].uid != null ? g.def(req.opts[fav].uid!).name : ''])
      const others = req.opts.map((o, i) => ({ o, i })).filter((e) => e.i !== fav && e.o.t === 'enter' && e.o.uid != null && inHand.has(e.o.uid)).sort((x, y) => stat(g, y.o) - stat(g, x.o))
      for (const e of others) {
        if (order.length >= WIDTH) break
        const name = g.def(e.o.uid!).name
        if (names.has(name)) continue
        names.add(name)
        order.push(e.i)
      }
    }
    for (const i of order) {
      const o = req.opts[i]
      const next = [...path, i]
      const child = at(next)
      const more = settle(child, next)
      const step: Step = { kind: req.kind as 'start' | 'enter', t: o.t, area: o.area, uid: o.uid }
      if (!more) { if (plans.length < MAX_PLANS) plans.push([...steps, step]) } else walk(next, [...steps, step])
    }
  }
  walk([], [])
  return plans
}

/** Carry a plan out on a copy of the match (whose hidden cards may have been reshuffled). Anything unplanned is left to the habits. */
function followPlan(g: HQ, me: Side, turn: number, steps: Step[], rnd: () => number) {
  const mine = () => !!g.req && g.req.p === me && g.s.turnNo === turn && g.s.winner == null
  const planned = () => mine() && (g.req!.kind === 'start' || g.req!.kind === 'enter')
  for (const st of steps) {
    for (let n = 0; n < 16 && mine() && !planned(); n++) g.answer(g.req!.opts.length <= 1 ? 0 : habit(g, 'normal', rnd))
    if (!planned() || g.req!.kind !== st.kind) return
    const i = g.req!.opts.findIndex((o) => o.t === st.t && o.uid === st.uid && o.area === st.area)
    if (i < 0) return
    g.answer(i)
  }
}

/** Hard and Expert at the start of a turn and when filling an area: weigh whole turns, then make the first move of the best one. */
function planTurn(real: HQ, e: Effort, rnd: () => number): number | null {
  const me = real.req!.p
  const turn = real.s.turnNo
  const plans = turnPlans(real, rnd)
  if (plans.length < 2) return null
  const base = searchGame(real, !e.lean)
  const first = (i: number) => real.req!.opts.findIndex((o) => o.t === plans[i][0].t && o.uid === plans[i][0].uid && o.area === plans[i][0].area)
  const fresh = new WeakSet<HQ>()
  const game: SearchGame<HQ> = {
    ...base,
    copy: () => { const g = base.copy(); fresh.add(g); return g },
    answer: (g, i) => { if (fresh.has(g)) { fresh.delete(g); followPlan(g, me, turn, plans[i], rnd) } else g.answer(i) },
    skip: undefined,
    doubt: (i) => { const o = real.req!.opts[first(i)]; return !!o && MISTAKES.some((k) => !k.forbid && k.is(real, o)) },
  }
  const choice = first(searchChoice(game, plans.length, 0, e, rnd))
  return choice >= 0 ? choice : null
}

/** Haikyu for whole-turn planning: a player's turn is one turn of the rally. Plans branch on every option the rules allow (the habits' own choice first);
 * block or receive stays with the rules (ruleStart), and moves the bot was taught are never right are left out. */
export function turnGame(real: HQ, flat: boolean, lost = false): TurnGame<HQ> {
  const me = real.req!.p
  return {
    ...searchGame(real, flat),
    me,
    history: real.answers,
    id: `hq|${real.setup.seed}`,
    turn: (g) => (g.req && g.s.turn === me && g.s.phase !== 'setup' ? `${g.s.setNo}.${g.s.turnNo}` : null),
    mine: (g) => !!g.req && g.req.p === me,
    rank: (g, rnd) => {
      const fav = habit(g, 'normal', rnd)
      if (g.req!.kind === 'mulligan' || (g.req!.kind === 'start' && WEIGHTS.ruleStart > 0 && WEIGHTS.xRead < 1)) return [fav]
      const ok = g.req!.opts.map((_, j) => j).filter((j) => j !== fav && (lost || g.req!.opts[j].t !== 'lost') && !MISTAKES.some((k) => k.forbid && k.is(g, g.req!.opts[j])))
      return [fav, ...ok]
    },
    key: (g, i) => { const o = g.req!.opts[i]; return `${g.req!.kind}|${o.t}|${o.label}|${o.uid != null ? g.s.cards[o.uid] : ''}|${o.area ?? ''}|${o.side ?? ''}|${o.param ?? ''}|${o.n ?? ''}` },
    // Plan search branches on block or receive, who goes into which area, the Events of the free steps and an effect's yes or no and its choice; cards to put back stay with the rules.
    branch: (g) => ['start', 'enter', 'free', 'confirm', 'choose'].includes(g.req!.kind),
    // The planner's own hand, by card, so a card drawn after the plan was made sends it back to planning (planFresh in search.ts).
    seen: (g) => g.s.ps[me].hand.map((u) => g.s.cards[u]),
  }
}
/** After the turn is planned, one choice may use at most this share of what is left of the turn's time, so the later choices still get some. */
const LEFT_SHARE = 0.35
export function cpuChoice(g: HQ, level: Level, rnd: () => number = Math.random, effort?: Effort): number {
  // Expert on the site: everything it thinks in one turn is on one clock of 10 seconds (search.ts).
  if (level !== 'expert' || effort || g.req!.opts.length <= 1) return thinkChoice(g, level, rnd, effort)
  return onClock(`hq|${g.setup.seed}|${g.s.setNo}.${g.s.turnNo}|${g.req!.p}`, g.answers, () => thinkChoice(g, level, rnd))
}
function thinkChoice(g: HQ, level: Level, rnd: () => number, effort?: Effort): number {
  const count = g.req!.opts.length
  if (count <= 1) return 0
  // Rock paper scissors (Jeff, 2026-12-15): a fair random throw, never a search.
  if (g.req!.kind === 'rps') return Math.floor(Math.random() * count) % count
  // Beginner plays like Easy, but about a third of the time it just does something legal (never giving the set away).
  if (level === 'beginner') {
    const legal = g.req!.opts.map((x, i) => (x.t === 'lost' ? -1 : i)).filter((i) => i >= 0)
    return rnd() < 0.35 && legal.length ? legal[Math.floor(rnd() * legal.length)] : habit(g, 'easy', rnd)
  }
  if (level === 'easy' || level === 'normal') return habit(g, level, rnd)
  const e = effort ?? EFFORT[level]!
  // Whole-turn planning (Expert, Jeff 2026-12-11): its whole turn is weighed as one plan (search.ts turnChoice).
  const pe = level === 'expert' ? planEffort(e, !!effort, WEIGHTS.turnPlan > 0) : null
  if (pe) {
    const tg = turnGame(g, !e.lean, !!pe.planLost), mine = turnLeft(g, tg, pe)
    // The plan may use what the clock has left, on top of what it has used itself.
    const lim = clockLeft() + (mine == null ? 0 : (pe.turnMs ?? 5000) - mine)
    const t = turnChoice(g, tg, { ...pe, turnMs: Math.min(pe.turnMs ?? 5000, lim) }, rnd)
    if (t != null) return t
  }
  if ((g.req!.kind === 'start' || g.req!.kind === 'enter') && e.plan) {
    const planned = planTurn(g, e, rnd)
    if (planned != null) return planned
  }
  const fav = habit(g, 'normal', rnd)
  // Block or receive is settled by the rules for Hard and Expert too: even when only a clearly better choice was allowed, their sample games had Hard blocking 47 times where Jeff receives.
  // (A choice the bot was taught is never right stays barred: then the thinking decides among the others.)
  // Expert reads the board (xRead, Jeff 2026-12-08: "always read the cards and situation"): its sample games decide and the rules' move is not favoured.
  // xRead 1: only block or receive, where that found more winning plays in the 91 scored games (278 to 294 of 317; win chance given away 3.5 to 1.3 a position).
  // On every choice (xRead 2) it found fewer (3,571 to 3,460 of 4,346): the other Haikyu rules are already strong. Hard keeps "thinks plus the rules".
  // Moves the bot was taught are never right stay barred for both.
  const reads = level === 'expert' && WEIGHTS.xRead > 0 && (WEIGHTS.xRead >= 2 || g.req!.kind === 'start')
  if (!reads && g.req!.kind === 'start' && WEIGHTS.ruleStart > 0 && !MISTAKES.some((k) => k.forbid && k.is(g, g.req!.opts[fav]))) return fav
  const sg = searchGame(g, !e.lean)
  // Jeff (2026-12-07): "Hard thinks plus the rules." The rules' own choice stands unless the sample games show another one clearly ahead of it.
  if (WEIGHTS.trustRules && !reads) { const was = sg.doubt; sg.doubt = (c) => c !== fav || !!was?.(c) }
  return searchChoice(sg, count, fav, { ...e, ms: Math.min(e.ms, clockLeft() * LEFT_SHARE) }, rnd)
}

/** Everything the player to move cannot see is reshuffled: the other hand, both decks and the Score cards. */
/** How a card is sorted when guessing what the other player holds. */
export function handClass(g: HQ, uid: number) {
  if (!g.isChar(uid)) return 'event'
  const d = g.def(uid)
  const top = Math.max(d.rc ?? 0, d.at ?? 0, d.bl ?? 0, d.st ?? 0)
  return top === (d.bl ?? 0) && top > 0 ? 'blocker' : top === (d.at ?? 0) && top > 0 ? 'attacker' : top === (d.rc ?? 0) && top > 0 ? 'receiver' : 'setter'
}
/**
 * How much likelier than chance each kind of card is to be in a player's hand.
 * Measured from the lab's own games (tools/bot-lab/read-stats.ts), not guessed. 1 means no lean.
 */
export const HAND_LEAN: Record<string, number> = { event: 1.19, attacker: 1, receiver: 1, blocker: 0.91, setter: 0.64 }

export function searchGame(real: HQ, flat = true): SearchGame<HQ> {
  const me = real.req!.p
  const shown = new Set<number>([...(real.req!.show ?? []), ...real.req!.opts.map((x) => x.uid).filter((u): u is number => u != null)])
  return {
    copy: () => HQ.replay(real.setup, real.answers),
    hide: (m, rnd) => {
      m.rand = rnd
      for (const side of [0, 1] as Side[]) {
        const P = m.P(side)
        const slots: { get: () => number; set: (u: number) => void }[] = []
        const list = (arr: number[]) => arr.forEach((u, i) => { if (!shown.has(u)) slots.push({ get: () => arr[i], set: (v) => { arr[i] = v } }) })
        list(P.deck)
        list(P.score)
        if (side === me) { shuffleSlots(slots, rnd); continue }
        const rest = slots.splice(0)
        list(P.hand)
        if (flat) { shuffleSlots([...slots, ...rest], rnd); continue }
        dealLeaning(slots, rest, (u) => HAND_LEAN[handClass(m, u)] ?? 1, rnd)
      }
    },
    mine: (x) => !!x.req && x.req.p === me,
    open: (m) => !!m.req,
    options: (m) => m.req!.opts.length,
    answer: (m, i) => m.answer(i),
    habit: (m, rnd) => habit(m, 'normal', rnd),
    skip: (i) => MISTAKES.some((k) => k.forbid && k.is(real, real.req!.opts[i])),
    doubt: (i) => MISTAKES.some((k) => !k.forbid && k.is(real, real.req!.opts[i])),
    result: (m) => {
      if (m.s.winner != null) return m.s.winner === me ? 1 : 0
      const diff = m.P(me).score.length - m.P((1 - me) as Side).score.length
      return 0.5 + Math.max(-0.4, Math.min(0.4, diff * 0.2))
    },
  }
}

/**
 * The numbers behind the Normal player's rules of thumb. They were first set by feel and are now tuned
 * by self-play in the bot lab (tools/bot-lab/tune.ts). Whole numbers are counts; the rest are weights.
 */
export const WEIGHTS = {
  mullChars: 3, blockCards: 1,
  blW: 2, blWorth: 0.3,
  svW: 2, svKeep: 0.6,
  rcKeeps: 2, rcOver: 0, rcAt: 0.3,
  stW: 4, stHasAtk: 3, stNoAtk: 10, stAt: 0.5,
  atW: 3, atEnter: 0,
  // Jeff keeps no cards back in a free step: he plays them (17 of 25 times in the Attack Phase with 2 cards or fewer). Tuned value was 2.
  freeKeep: 0,
  // Learned from Jeff's recorded wins (2026-12-07, tools/bot-lab/shadow.ts). 0 switches a habit off.
  // manyRecv and shortRecv are off since 2026-12-08: both copied Jeff (receive instead of a block that needs two or more blockers, or when no single blocker stops the ball),
  // and by the win chance of every play in 91 recorded games they cost the most of any habit (block or receive: 262 of 317 winning plays with them, 278 without; 54 of 100 games new against old).
  manyRecv: 0, dearUse: 1, recvEvent: 1,
  // 2026-12-07, daily study: see the two habits in `habit`; `ruleStart`: block or receive is settled by the rules for Hard and Expert too.
  shortRecv: 0, handAtk: 1, ruleStart: 1,
  // Hard and Expert keep the habits' choice unless their sample games show another clearly ahead.
  trustRules: 1,
  // xRead: Expert reads the board in sample games instead of favouring the rules' move (see cpuChoice). 1: block or receive only; 2: every choice.
  xRead: 1,
  // evLater: an Event also allowed in a later phase of this turn waits for it (see the free step in `habit`).
  evLater: 1,
  // turnPlan: Expert plans whole turns on the site (search.ts turnChoice). Expert with it against Expert without, 500 sample games a turn: 53.0% and 55.5% of 200 games each (2026-12-12).
  // Plan search (2026-12-14, TURN_PLAN.planClimb in hq/search.ts): every option at every choice of the turn, the best turns changed again. Against the plans above
  // (2 other options a choice): 139 of 260 games (53.5%); against Expert thinking one choice at a time: 112 of 220 (50.9%).
  turnPlan: 1,
}
export type Weights = typeof WEIGHTS
/** The first values, kept for the tutorials' suggested moves so the lessons never change. */
const CLASSIC: Weights = { mullChars: 3, blockCards: 1, blW: 3, blWorth: 0.3, svW: 2, svKeep: 0.6, rcKeeps: 2, rcOver: 1, rcAt: 0.3, stW: 4, stHasAtk: 3, stNoAtk: 10, stAt: 0.5, atW: 3, atEnter: 1, freeKeep: 3, manyRecv: 0, dearUse: 0, recvEvent: 0, trustRules: 0, shortRecv: 0, handAtk: 0, ruleStart: 0, xRead: 0, evLater: 0, turnPlan: 0 }
/** Lets the bot lab give each seat its own numbers when it tests one set against another. */
export const seatWeights: [Weights | null, Weights | null] = [null, null]

/** The Normal player as it was when the tutorials were written. The tutorials' suggested moves stay on it so they never change. */
export const tutorChoice = (g: HQ) => (g.req!.opts.length <= 1 ? 0 : habit(g, 'normal', Math.random, true))

/** Which rule decided the habit's last choice (for the review page: "why this move"). The text is the rule's own comment in this file. */
let whyNow = ''
const say = (v: number, why: string) => { whyNow = why; return v }
/** The Normal habit's choice and the rule that decided it. */
export function explainHabit(g: HQ): { pick: number; why: string } {
  whyNow = ''
  const pick = g.req!.opts.length <= 1 ? 0 : habit(g, 'normal', () => 0.5)
  return { pick, why: whyNow }
}
function habit(g: HQ, level: 'easy' | 'normal', rnd: () => number, classic = false): number {
  const req = g.req!
  const p = req.p
  const o = (1 - p) as Side
  const P = g.P(p)
  const opts = req.opts
  const find = (t: string) => opts.findIndex((x) => x.t === t)
  const off = g.s.off[o] ?? 0
  const sloppy = level === 'easy' ? () => rnd() * 2 : () => 0
  // Easy (and Beginner, which plays like Easy) keeps the first numbers: it is meant to be beatable, and the tutorials' opponent must never change.
  const W = classic || level === 'easy' ? CLASSIC : seatWeights[p] ?? WEIGHTS

  if (req.kind === 'mulligan') {
    const chars = P.hand.filter((u) => g.isChar(u)).length
    return say(find(chars >= W.mullChars || level === 'easy' ? 'keep' : 'pick'), 'Keep a hand with enough characters; otherwise put some back.')
  }

  if (req.kind === 'start') {
    const chars = P.hand.filter((u) => g.isChar(u))
    const bestRc = Math.max(-1, ...chars.map((u) => g.def(u).rc ?? -1))
    const plan = blockPlan(g, p, off)
    const canBlock = find('block') >= 0 && plan.sum >= off
    if (level === 'easy' || classic) {
      const setters = chars.filter((u) => (g.def(u).st ?? -1) >= 0).length
      const attackers = chars.filter((u) => g.def(u).at != null).length
      const canReceive = bestRc + 1 >= off && chars.length >= 3 && setters >= 1 && attackers >= 2
      if (canReceive && (off > 0 || !canBlock || level === 'easy')) return say(find('receive'), 'Easy receives when the hand can make a whole rally.')
      if (canBlock) return say(find('block'), 'Easy blocks when the block is certain.')
      if (find('block') >= 0 && plan.sum > bestRc) return say(find('block'), 'Easy blocks when blocking reaches further than receiving.')
      return say(find('receive'), 'Easy receives otherwise.')
    }
    // Can the hand as it stands make a whole receive, set and attack out of three different characters?
    const rally = fullRally(g, chars, off)
    // Block when the hand cannot carry a rally, and whenever one blocker is enough: it costs one card
    // where a receive, set and attack cost three.
    // Shadowing Jeff: a block that needs two or three blockers is not worth those cards; he receives instead (21 of 26 times, even with the receive short).
    if (W.manyRecv && canBlock && plan.picks.length > W.blockCards) return say(find('receive'), 'Block when the hand cannot carry a rally, and whenever one blocker is enough: it costs one card where a receive, set and attack cost three. Shadowing Jeff: a block that needs two or three blockers is not worth those cards; he receives instead (21 of 26 times, even with the receive short).')
    if (canBlock && (!rally || plan.picks.length <= W.blockCards)) return say(find('block'), 'Block when one blocker is enough, or when the hand cannot carry a rally: it costs one card where a receive, set and attack cost three.')
    if (rally || bestRc >= off) return say(find('receive'), 'Receive: the hand can make the receive, set and attack.')
    // Shadowing Jeff: with no single blocker that stops the ball he receives even when the receive is short (170 of 184 times); a block that cannot hold only spends the blockers.
    if (W.shortRecv) return say(find('receive'), 'Shadowing Jeff: with no single blocker that stops the ball he receives even when the receive is short (170 of 184 times); a block that cannot hold only spends the blockers.')
    if (find('block') >= 0 && plan.sum > bestRc) return say(find('block'), 'No rally: block, since the blockers reach further than the best receiver.')
    return say(find('receive'), 'Nothing better: receive.')
  }

  if (req.kind === 'enter') {
    const lost = find('lost')
    const done = find('done')
    const cand = opts.filter((x) => x.t === 'enter')
    if (!cand.length) return say(done >= 0 ? done : lost, 'No character can enter: finish, or declare the set lost.')
    const area = cand[0].area!
    const value = (u: number) => g.worth(u)
    if (area === 'center' || area === 'sides') {
      const blocked = g.blockers(p).reduce((a, x) => a + (g.param(x.uid, 'bl') ?? 0), 0)
      if (area === 'sides' && blocked >= off && done >= 0) return say(done, 'The block is already enough: no more side blockers.')
      return say(best(opts, (x) => (x.t === 'enter' ? (g.def(x.uid!).bl ?? 0) * W.blW - value(x.uid!) * W.blWorth + sloppy() : -99)), 'The blocker with the highest Block, keeping the more valuable cards.')
    }
    if (area === 'serve') return say(best(opts, (x) => (x.t === 'enter' ? (g.def(x.uid!).sv ?? 0) * W.svW - Math.max(g.def(x.uid!).rc ?? 0, g.def(x.uid!).at ?? 0) * W.svKeep + sloppy() : -99)), 'The best server, keeping the best receivers and attackers in hand.')
    if (area === 'receive') {
      // The cheapest card that still makes the receive, keeping a setter and an attacker in hand.
      whyNow = 'The cheapest card that still makes the receive, keeping a setter and an attacker in hand.'
      return best(opts, (x) => {
        if (x.t !== 'enter') return -99
        const d = g.def(x.uid!)
        const rest = P.hand.filter((u) => u !== x.uid && g.isChar(u))
        const keeps = rest.some((u) => g.def(u).st != null) && rest.some((u) => g.def(u).at != null) ? W.rcKeeps : 0
        const rc = d.rc ?? 0
        const makes = rc >= off ? 20 - (rc - off) * W.rcOver : rc - off
        return makes + keeps - (d.at ?? 0) * W.rcAt + sloppy()
      })
    }
    whyNow = 'The best setter that still leaves an attacker in hand.'
    if (area === 'set') return best(opts, (x) => {
      if (x.t !== 'enter') return -99
      const rest = P.hand.filter((u) => u !== x.uid && g.isChar(u) && g.def(u).at != null && g.def(u).name !== g.def(x.uid!).name)
      return (g.def(x.uid!).st ?? 0) * W.stW + (rest.length ? W.stHasAtk : -W.stNoAtk) - (g.def(x.uid!).at ?? 0) * W.stAt + sloppy()
    })
    return say(best(opts, (x) => (x.t === 'enter' ? (g.def(x.uid!).at ?? 0) * W.atW + (g.sc(x.uid!).enter ? W.atEnter : 0) + sloppy() : -99)), 'The attacker with the highest Attack.')
  }

  if (req.kind === 'free') {
    const phase = g.s.phase
    let short = 0
    if (phase === 'receive') { const r = g.top(p, 'receive'); short = off - (r != null ? g.param(r, 'rc') ?? 0 : 0) }
    if (phase === 'block') short = off - g.blockers(p).reduce((a, x) => a + (g.param(x.uid, 'bl') ?? 0), 0)
    const plays = opts.filter((x) => x.t === 'event' || x.t === 'hand')
    if (!plays.length) return say(find('done'), 'Nothing to play.')
    // Shadowing Jeff: Events are also played in the Receive Phase with the receive already made (49 of 113 times), for the card they draw and what they set up.
    const want = short > 0 || phase === 'attack' || phase === 'draw' || phase === 'serve' || phase === 'set' || (W.recvEvent > 0 && phase === 'receive' && plays.some((x) => x.t === 'event'))
    if (!want) return say(find('done'), 'Shadowing Jeff: Events are also played in the Receive Phase with the receive already made (49 of 113 times), for the card they draw and what they set up.')
    if (level === 'easy' && rnd() < 0.4) return say(find('done'), 'Easy sometimes holds its cards.')
    // Keep a card or two for the next turn unless the point is at stake right now.
    if (short <= 0 && P.hand.length <= W.freeKeep && phase !== 'draw') return say(find('done'), 'Keep a card or two for the next turn unless the point is at stake right now.')
    // An Event that the card also allows in a later phase of this same turn waits for that phase, unless the point is short right now: by then more is
    // known (the receive is made, more cards are in the Drop Area) and it is still in hand if needed. Read from the card's own timings.
    // (2026-12-10: "—WE ARE THE BLOOD" [Draw][Receive] played in the Draw Phase lost up to 26 points against waiting; in the Receive Phase playing it was best.)
    const order: string[] = ['draw', 'receive', 'set', 'attack']
    const later = (x: (typeof opts)[number]) => W.evLater > 0 && short <= 0 && x.t === 'event' && order.indexOf(phase) >= 0 && g.timings(x.uid!).some((ph) => order.indexOf(ph) > order.indexOf(phase))
    if (W.evLater > 0 && short <= 0) {
      if (plays.every(later)) return say(find('done'), 'An Event that can also be played later this turn waits for that phase: by then more is known (the receive made, more cards in the Drop Area), and it is still in hand if needed.')
    }
    // Shadowing Jeff: a skill used from the hand in the Attack Phase is used (23 of 27 times: it finds or draws a card); in the other phases only when the point is short.
    return say(best(opts, (x) => (x.t === 'event' ? (later(x) ? -1 : 3) : x.t === 'hand' ? (short > 0 ? 2 : W.handAtk && phase === 'attack' ? 1 : -1) : x.t === 'done' ? 0 : -9)), 'Play an Event first; a skill from the hand in the Attack Phase (Jeff, 23 of 27), in other phases only when the point is short.')
  }

  // Shadowing Jeff: a skill whose cost is a card from hand (discard, or send one to the Drop Area) is used even with a small hand (39 of 46 times with 1 to 3 cards).
  // The card hint asks for 4 cards in hand; the tutorials keep that hint.
  if (req.kind === 'confirm' && W.dearUse && /^Use the skill of /.test(req.text) && opts[0]?.t === 'yes' && opts[0].w === -1) return say(0, 'Shadowing Jeff: a skill whose cost is a card from hand (discard, or send one to the Drop Area) is used even with a small hand (39 of 46 times with 1 to 3 cards). The card hint asks for 4 cards in hand; the tutorials keep that hint.')
  if (req.kind === 'name') return say(0, 'Naming: the first name.')
  return say(best(opts, (x) => (x.w ?? 0) + sloppy() * 0.2), 'The card\'s own hint for this choice.')
}

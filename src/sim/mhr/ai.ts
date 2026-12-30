// The MARVEL HERO RUSH computer players, MARVEL HERO RUSH's own brain (Jeff, 2026-12-13: "dont forget to give it its own brain").
// Beginner, Easy and Normal play by habits (rules of thumb, below). Hard and Expert think ahead: they imagine the cards they
// cannot see, play sample games with the Normal habits for each choice, and pick the choice that wins most (src/sim/mhr/search.ts).
// Nothing here is shared with another game's bot.
import { MHR, SLOTS, type Opt, type Side, type Slot } from './engine'
import { EFFORT, LEVELS, onClock, clockLeft, rng, searchChoice, shuffleSlots, planStats, type Effort, type Level, type SearchGame } from './search'
export { EFFORT, LEVELS, planStats, rng, type Level }

const other = (p: Side) => (1 - p) as Side
/** The numbers behind the Normal habits. A first set, picked by hand and checked in sample matches (2026-12-13). */
export const WEIGHTS: Record<string, number> = {
  point: 12, onslaught: 6, kill: 6, killLv: 0.8, trade: 0.6, lose: -6,
  fill: 5, callPow: 1, bigCall: 4, setPay: 0.8, enterFx: 1.5, base: 0.5,
  deploy: 7, costSet: 3, costBattle: 2, acti: 2, moveIn: 4, moveOut: -2,
  block: 4, blockSave: 6, ccall: 3, cacti: 1.5, pass: 0.5,
  emptyRisk: 2, weakSpot: 0.7, ruleTop: 6, trustRules: 1, raceSafe: 2, deployBehind: -1,
  jPoint: 0.07, jBody: 0.03, jPower: 0.008, jHand: 0.01, jDeck: 0.02,
}
/** A different set of habits for one seat, for testing a change against the old ones in the bot lab. */
export const seatWeights: [Record<string, number> | null, Record<string, number> | null] = [null, null]
let W = WEIGHTS
function weightsFor(p: Side) { return seatWeights[p] ? { ...WEIGHTS, ...seatWeights[p]! } : WEIGHTS }

/** What this bot has been taught not to do. `forbid: false`: weighed, and taken only when the sample games show it clearly ahead. */
export const MISTAKES: { id: string; taught: string; what: string; forbid: boolean; is: (m: MHR, o: Opt) => boolean }[] = [
  {
    id: 'skip-weakness', taught: '2026-12-13', forbid: false,
    what: 'Not attacking an empty Battle Zone it can reach. An empty zone is a Rush Point.',
    is: (m, o) => m.req!.kind === 'attack' && o.t === 'skip' && m.req!.opts.some((x) => x.t === 'weak' || x.t === 'air'),
  },
  {
    id: 'attack-stronger', taught: '2026-12-13', forbid: false,
    what: 'Attacking a character with more Power. The attacker loses the fight and retreats.',
    is: (m, o) => m.req!.kind === 'attack' && o.t === 'atk' && m.req!.show?.[0] != null && m.power(m.req!.show[0]) < m.power(o.uid!),
  },
  {
    id: 'empty-front', taught: '2026-12-13', forbid: false,
    what: 'Ending the Action Phase with the Front empty while a free character (Lv1 to 3) could still be called there.',
    is: (m, o) => m.req!.kind === 'main' && o.t === 'end' && m.P(m.req!.p).zone.front == null && m.req!.opts.some((x) => x.t === 'call' && m.lv(x.uid!) <= 3),
  },
]

// ---------- the habits ----------
const sumPow = (m: MHR, p: Side) => m.battle(p).reduce((n, c) => n + m.power(c.uid), 0)
/** How many of the other side's characters reach this zone, and how many of them would win a fight there. */
function threat(m: MHR, p: Side, slot: Slot, who: number | null) {
  let reach = 0, beat = 0
  for (const c of m.battle(other(p))) {
    if (!m.reaches(c.uid, slot)) continue
    reach++
    if (who != null && m.power(c.uid) > m.power(who)) beat++
  }
  return { reach, beat }
}
/** How safe a line-up of Battle Zones is from the other side's next attacks: empty zones in reach are Rush Points for them. */
function lineup(m: MHR, p: Side, zone: Record<Slot, number | null>) {
  let v = 0
  for (const z of SLOTS) {
    const t = threat(m, p, z, zone[z])
    v -= zone[z] == null ? t.reach * W.emptyRisk : t.beat * W.weakSpot
  }
  return v
}
/** Has an effect that happens when it is called. */
const entersWell = (m: MHR, uid: number) => m.fx(uid).effs.some((e) => e.ok && e.kind === 'TRIG' && /^When this card enters the field/.test(e.text))
const emptyZones = (m: MHR, p: Side) => SLOTS.filter((z) => m.P(p).zone[z] == null)

/** How good an answer looks to the habits. Higher is better. */
export function score(m: MHR, o: Opt): number {
  const q = m.req!
  const p = q.p
  const P = m.P(p)
  switch (q.kind) {
    case 'mulligan': {
      if (o.t === 'done') return 1
      const cheap = P.hand.filter((u) => m.lv(u) <= 3).length
      return m.def(o.uid!).lv >= 5 && cheap < 3 ? 2 : -1
    }
    case 'main': {
      if (o.t === 'end') return 0
      if (o.t === 'deploy') {
        // A player whose Deck runs out loses (rule 103.1.b), and most matches end that way. Base Deployment draws a card,
        // so it is worth it only while this player's Deck stays clearly longer than the other side's.
        const lead = P.deck.length - 1 - m.P(other(p)).deck.length
        if (lead < W.raceSafe) return W.deployBehind
        return P.hand.length >= 2 ? W.deploy : 1
      }
      if (o.t === 'acti') return W.acti
      if (o.t === 'move') {
        if (!m.inBattle(o.uid!)) return emptyZones(m, p).length ? W.moveIn + m.power(o.uid!) / 1000 : -1
        return W.moveOut
      }
      if (o.t === 'call') {
        const u = o.uid!
        const lv = m.lv(u)
        const fx = entersWell(m, u) ? W.enterFx : 0
        if (lv <= 3) return (emptyZones(m, p).length ? W.fill : W.base) + (m.power(u) / 1000) * W.callPow + fx
        // A big character costs field cards. Face-down set cards are the cheapest way to pay (Lv1 each).
        const short = Math.max(0, lv - m.setCards(p).length)
        return W.bigCall + (m.power(u) / 1000) * W.callPow + fx - short * W.setPay
      }
      return 0
    }
    case 'place': {
      if (o.slot === 'base') return W.base
      const pos = o.slot === 'front' ? 3 : o.slot === 'back' ? 1 : 2
      return pos
    }
    case 'cost': {
      // The call was already chosen: the habits pay for it (the cheapest cards first) and never cancel halfway.
      if (o.t === 'no') return -100
      const u = o.uid!
      if (m.s.cs[u].down) return W.costSet
      if (m.inBattle(u)) return 1 - m.power(u) / 1000 - W.costBattle
      return 2 - m.power(u) / 2000
    }
    case 'counter': {
      if (o.t === 'pass') return W.pass
      if (o.t === 'acti') return W.cacti
      const f = m.s.fight
      if (o.t === 'block') {
        if (!f) return 0
        const a = m.power(f.att), b = m.power(o.uid!)
        if (f.target == null || f.air) return W.blockSave + (b >= a ? 2 : 0)
        const lost = m.power(f.target) < a
        return lost && b >= a ? W.block : lost ? 0.2 : -1
      }
      if (o.t === 'ccall') return emptyZones(m, p).length ? W.ccall + m.power(o.uid!) / 1000 : 0.3
      return 0
    }
    case 'order': return m.power(o.t === 'w1' ? P.zone.wing1! : P.zone.wing2!) / 1000
    case 'attack': {
      const att = q.show?.[0]
      if (o.t === 'skip' || att == null) return 0
      if (o.t === 'weak' || o.t === 'air') return W.point + (m.kws(att).includes('ONSLAUGHT') ? W.onslaught : 0)
      const a = m.power(att), d = m.power(o.uid!)
      if (a > d) return W.kill + m.lv(o.uid!) * W.killLv
      if (a === d) return W.trade * (m.lv(o.uid!) - m.lv(att))
      return W.lose
    }
    case 'arrange': {
      if (o.t === 'done') return lineup(m, p, P.zone)
      const a = SLOTS[Math.floor(o.n! / 4)], b = SLOTS[o.n! % 4]
      const z = { ...P.zone, [a]: P.zone[b], [b]: P.zone[a] }
      // A swap has to be clearly better than the line-up as it stands, or the habits would swap back and forth.
      return lineup(m, p, z) - 0.5
    }
    default:
      // Picks and yes-or-no questions: the engine's own weights already say which way helps the chooser.
      return o.w ?? 1
  }
}

function weighted(opts: Opt[], rnd: () => number) {
  const ws = opts.map((o) => Math.max(0.01, o.w ?? 1))
  let r = rnd() * ws.reduce((a, b) => a + b, 0)
  for (let i = 0; i < ws.length; i++) if ((r -= ws[i]) <= 0) return i
  return ws.length - 1
}
/** The habits alone: Beginner mostly guesses, Easy follows the habits about two times in three, Normal always. */
export function habit(m: MHR, level: Level, rnd: () => number): number {
  const q = m.req!
  if (q.opts.length <= 1) return 0
  W = weightsFor(q.p)
  if (level === 'beginner' && rnd() < 0.7) return weighted(q.opts, rnd)
  if (level === 'easy' && rnd() < 0.35) return weighted(q.opts, rnd)
  let best = 0, top = -Infinity
  q.opts.forEach((o, i) => {
    const v = score(m, o) + rnd() * 0.3
    if (v > top) { top = v; best = i }
  })
  return best
}

// ---------- thinking ahead (Hard and Expert) ----------
/** The position judge: how a cut-off sample game stands for player p, from 0 to 1. Rush Points matter most. */
export function judge(m: MHR, p: Side): number {
  const o = other(p)
  const v = 0.5
    + (m.P(p).points - m.P(o).points) * W.jPoint
    + (m.battle(p).length - m.battle(o).length) * W.jBody
    + ((sumPow(m, p) - sumPow(m, o)) / 1000) * W.jPower
    + (m.P(p).hand.length - m.P(o).hand.length) * W.jHand
    + (m.P(p).deck.length - m.P(o).deck.length) * W.jDeck
  return Math.max(0.02, Math.min(0.98, v))
}

export function searchGame(real: MHR, turns = 0): SearchGame<MHR> {
  const me = real.req!.p
  const until = real.s.turnNo + turns
  const shown = new Set<number>(real.req!.show ?? [])
  let far: boolean[] | undefined
  return {
    copy: () => MHR.replay(real.setup, real.answers),
    hide: (m, rnd) => {
      m.rand = rnd
      for (const side of [0, 1] as Side[]) {
        const P = m.P(side)
        const slots: { get: () => number; set: (u: number) => void }[] = []
        const list = (arr: number[]) => arr.forEach((u, i) => { if (!shown.has(u)) slots.push({ get: () => arr[i], set: (v) => { arr[i] = v } }) })
        list(P.deck)
        if (side !== me) {
          list(P.hand)
          // The other side's face-down set cards could be anything from their hand or deck.
          P.base.forEach((u, i) => { if (m.s.cs[u].down && !shown.has(u)) slots.push({ get: () => P.base[i], set: (v) => { P.base[i] = v } }) })
        }
        // A card that lands in a face-down set card's place takes that set card's state; every other hidden card is a plain card.
        const sets = P.base.flatMap((u, i) => (m.s.cs[u].down && !shown.has(u) && side !== me ? [[i, { ...m.s.cs[u] }] as const] : []))
        const before = slots.map((s) => s.get())
        shuffleSlots(slots, rnd)
        for (const u of before) m.s.cs[u] = { ...m.s.cs[u], down: false }
        for (const [i, st] of sets) m.s.cs[P.base[i]] = { ...st }
      }
      // The engine keeps a table of where each card is: rebuild it after moving the hidden cards around.
      m.relocate()
    },
    open: (m) => !!m.req,
    options: (m) => m.req!.opts.length,
    answer: (m, i) => m.answer(i),
    habit: (m, rnd) => habit(m, 'normal', rnd),
    stop: turns > 0 ? (m) => m.s.turnNo > until && m.s.winner == null : undefined,
    result: (m) => (m.s.winner != null ? (m.s.winner === me ? 1 : 0) : judge(m, me)),
    mine: (m) => !!m.req && m.req.p === me,
    skip: (c) => {
      const q = real.req!
      if (MISTAKES.some((k) => k.forbid && k.is(real, q.opts[c]))) return true
      // Only the habits' best few choices are thought about.
      if (!far) { const v = q.opts.map((o) => score(real, o)); const cut = [...v].sort((x, y) => y - x)[Math.min(v.length, W.ruleTop) - 1]; far = v.map((x) => x < cut) }
      return far[c]
    },
    doubt: (c) => MISTAKES.some((k) => !k.forbid && k.is(real, real.req!.opts[c])),
  }
}

/** Choices the habits settle alone: sample games add nothing worth the time there. */
const BY_HABIT = new Set(['mulligan', 'order', 'cost', 'arrange', 'torder', 'look'])

/** The longest one choice may take: a fifth of what is left of the turn's time but at least 0.9 s, as before 2026-12-30, so the choices late in a turn are
 * not starved (a plain fifth lost to the old Expert, 31 of 80 games). Never more than half of what is left. */
const choiceMs = (ms: number) => { const left = clockLeft(); return Math.min(ms, Math.max(Math.min(ms, 900), left * 0.2), left * 0.5) }
/** The computer player's answer to the question waiting in the match. */
export function cpuChoice(m: MHR, level: Level, rnd: () => number = Math.random, effort?: Effort): number {
  // Expert on the site: everything it thinks in one turn is on one clock of 10 seconds (search.ts).
  if (level !== 'expert' || effort || m.req!.opts.length <= 1) return thinkChoice(m, level, rnd, effort)
  return onClock(`mhr|${m.setup.seed}|${m.s.turnNo}|${m.req!.p}`, m.answers, () => thinkChoice(m, level, rnd))
}
function thinkChoice(m: MHR, level: Level, rnd: () => number, effort?: Effort): number {
  const q = m.req!
  if (q.opts.length <= 1) return 0
  // Rock paper scissors (Jeff, 2026-12-15): a fair random throw, never a search.
  if (q.kind === 'rps') return Math.floor(Math.random() * q.opts.length) % q.opts.length
  // Won rock paper scissors: the computer goes first.
  if (q.kind === 'first') return Math.max(0, q.opts.findIndex((o) => o.t === 'first'))
  const fav = habit(m, level === 'hard' || level === 'expert' ? 'normal' : level, rnd)
  const e = effort ?? EFFORT[level]
  if (!e || BY_HABIT.has(q.kind)) return fav
  W = weightsFor(q.p)
  const g = searchGame(m, e.turns ?? 0)
  // Hard: the habits' own choice stands unless the sample games show another one clearly ahead. Expert weighs every choice freely.
  if (level !== 'expert' && W.trustRules) { const was = g.doubt; g.doubt = (c) => c !== fav || !!was?.(c) }
  return searchChoice(g, q.opts.length, fav, { ...e, ms: choiceMs(e.ms) }, rnd)
}

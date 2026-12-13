// FROZEN copy of src/sim/cr/ai.ts as it was on 2026-12-06, before the bot was trained on Jeff's eight decks. Only used as the opponent to measure against.
// The CookieRun computer players. Built like the HORO-BEAT ones:
// Beginner, Easy and Normal play by habits (rules of thumb, below). Hard and Expert think ahead:
// they imagine the cards they cannot see, play sample games with the Normal habits for each choice,
// and pick the choice that wins most (src/sim/search.ts, shared by all games).
import { Match, isCookie, type Opt, type Side } from '../../src/sim/cr/engine.js'
import type { Cost, Step } from '../../src/sim/cr/text.js'
import { EFFORT, LEVELS, searchChoice, shuffleSlots, type Effort, type Level, type SearchGame } from '../../src/sim/cr/search.js'
export { EFFORT, LEVELS, type Level }

const other = (p: Side) => (1 - p) as Side
const costOf = (m: Match, uid: number, a: number) => m.rl(uid).attacks[a].costs.reduce((n, c) => n + (c.k === 'energy' ? c.c.length : 1), 0)

/** How much a card in hand is worth keeping (higher: keep). Used to pick what to discard or put in the support area. */
function keep(m: Match, p: Side, uid: number): number {
  const d = m.def(uid)
  const P = m.P(p)
  const cookies = P.hand.filter((u) => isCookie(m.def(u))).length
  const copies = P.hand.filter((u) => m.def(u).name === d.name).length
  let v = 0
  if (isCookie(d)) v = cookies <= 2 ? 9 : 5 - d.lv * 0.5 + (d.type === 'FLIP' ? -1 : 0)
  else if (d.type === 'Trap') v = 4
  else if (d.type === 'Item') v = 3.5
  else v = P.stage ? 1 : 3
  // Cards of a color the support area cannot pay for yet are the first to become support themselves.
  const mine = P.support.filter((s) => m.def(s.uid).color === d.color).length
  if (!isCookie(d) && mine === 0) v -= 1
  return v - (copies - 1) * 0.6
}

/** A rough worth of what an effect does, in the same units as an attack (one damage is about 8). */
function worth(m: Match, p: Side, steps: Step[], spend: number, self = -1): number {
  const o = other(p)
  let v = 0
  // A boost to attack damage only matters if a Cookie can still attack with it after this is paid for.
  const left = m.active(p).length - spend
  const canStillAttack = m.s.turn > 1 && m.cookies(p).some((c) => !c.rested && m.rl(c.uid).attacks.some((at) => at.costs.reduce((n, c2) => n + (c2.k === 'energy' ? c2.c.length : 0), 0) <= left))
  // "That Cookie" is worth nothing when there was nobody to select.
  let none = false
  for (const st of steps) {
    if (st.k === 'select') { none = !m.targets(st.sel, { p, self, sel: [] }).length; continue }
    if (none && 't' in st && st.t === 'that') continue
    switch (st.k) {
      case 'dmg': v += m.cookies(o).length ? st.n * 9 : 0; break
      case 'heal': v += st.n * 5; break
      case 'atk': v += st.n > 0 ? (canStillAttack ? st.n * 7 : -3) : -st.n * 5; break
      case 'def': v += st.n * 4; break
      case 'draw': v += st.n * 4; break
      case 'hpTrash': v += st.n * 8; break
      case 'trashStage': v += m.P(o).stage ? 6 : -3; break
      case 'bounce': case 'faint': case 'trash': v += st.t === 'this' ? -12 : 10; break
      case 'oppDiscard': v += st.n * 4; break
      case 'oppRestSupport': v += st.n * 3; break
      case 'activeSupport': v += st.n * 3; break
      case 'deckToSupport': case 'handToSupport': v += st.n * 5; break
      case 'recover': v += st.n * 5; break
      case 'revive': v += 8; break
      case 'freeze': v += 6; break
      case 'scry': v += 1; break
      case 'hpArrange': v += 0.5; break
      case 'supportKeep': v += 0; break
      case 'supportToHp': v += 3; break
      case 'restSupport': v += 0; break
      case 'oppTrashToBreak': v += 6; break
      case 'ward': v += 4; break
      case 'handToHp': v += 2; break
      case 'hpToDeck': v += st.n * 6; break
      case 'oppSupportFreeze': v += 3; break
      case 'splitDmg': v += (st.a + st.b) * 6; break
      case 'noFlip': v += 1; break
      case 'eitherMill': v += 1; break
      case 'oppBrkToTrash': v -= 4; break
      case 'defFx': v += 2; break
      case 'capAtk': v += 3; break
      case 'noHeal': v += 2; break
      case 'atTurnEnd': v += worth(m, p, st.steps, spend, self) * 0.8; break
      case 'oppHandToBottom': v += st.n * 4; break
      case 'oppSupportSelfTrash': v += st.n * 7; break
      case 'handToDeckAll': v -= 6; break
      case 'peekHand': v += 0.5; break
      case 'recycleBoth': v += 1; break
      case 'hpSteal': v += st.n * 9; break
      case 'handSteal': v += st.n * 6; break
      case 'shownToBreak': v -= 6; break
      case 'shownFlip': v += 3; break
      case 'hpMove': v += 1; break
      case 'handToBreak': v -= 8; break
      case 'ownTrashToBreak': v -= 3; break
      case 'oppDraw': v -= st.n * 4; break
      case 'selectEach': break
      case 'peekHp': v += 0.3; break
      case 'noAttack': v += 6; break
      case 'cookieOrStage': v += 10; break
      case 'hpToSupport': v += 2; break
      case 'noOnPlay': v += 1; break
      case 'stageToBottom': v -= 3; break
      case 'massMove': v += 4; break
      case 'afterBattle': v += worth(m, p, st.steps, spend, self) * 0.5; break
      case 'atkUntilMyNext': v += st.n * 3; break
      case 'attackPrice': v += 5; break
      case 'costAnyTurn': v += 1; break
      case 'deckSplit': v += st.n * 4; break
      case 'playShown': v += 6; break
      case 'branch': v += Math.max(worth(m, p, st.a, spend, self), worth(m, p, st.b, spend, self)) * 0.7; break
      case 'revealBranch': v += 3; break
      case 'discardAny': break
      case 'brkPick': v += 5; break
      case 'bottomSort': v += 2; break
      case 'stageToTrash': v -= 4; break
      case 'selfTrashToBreak': v -= 3; break
      case 'payEither': v -= 5; break
      case 'sumPick': v += 3; break
      case 'onPlaySwap': v += 1; break
      case 'unequip': v += 5; break
      case 'selectLvAbove': break
      case 'win': v += 1000; break
      case 'noop': break
      case 'setLv': v += 0.5; break
      case 'skillPrice': v += 3; break
      case 'extraAtkFx': v += 5; break
      case 'extraUse': v += 4; break
      case 'extraPlay': v += 30; break
      case 'revealBottom': v += 3 + worth(m, p, st.steps, spend, self) * 0.4; break
      case 'oppSupport': v += st.n * (st.act === 'trash' ? 7 : 3); break
      case 'recycle': v += 2; break
      case 'cost': v += st.n < 0 ? 4 : 4; break
      case 'redirect': v += 6; break
      case 'topOrBottom': v -= 8; break
      case 'toBreak': v += st.t === 'that' ? 14 : -20; break
      case 'toDeckTop': v -= 10; break
      case 'supportOut': v -= st.to === 'hand' ? 4 : 9; break
      case 'oppRandomDiscard': case 'oppMill': v += st.n * 3; break
      case 'equip': v += 10; break
      case 'ban': v += 3; break
      case 'reveal': v += worth(m, p, st.steps, spend, self) * 0.3; break
      case 'dig': v += st.take * 4; break
      case 'reorderTop': v += 1; break
      case 'choose': v += Math.max(...st.options.map((o) => worth(m, p, o, spend, self))); break
      case 'drawTo': v += Math.max(0, st.n - m.P(p).hand.length) * 4; break
      case 'brkToTrash': v += 12; break
      case 'hpToHand': v += 2; break
      case 'toDeckBottom': case 'toSupport': v += st.t === 'this' ? -10 : 8; break
      case 'selfToSupport': v += 5; break
      case 'if': if (m.holds(st.c, { p, self: -1, sel: [] })) { if (st.steps[0]?.k === 'select') none = !m.targets(st.steps[0].sel, { p, self, sel: [] }).length; else v += worth(m, p, st.steps, spend, self) } else if (st.steps[0]?.k === 'select') none = true; break
      case 'opt': v += Math.max(0, worth(m, p, st.steps, spend, self) - price(st.costs)); break
      default: break
    }
  }
  return v
}
/** What paying a cost gives up. Energy is cheap (it comes back next turn); cards and HP are not. */
function price(costs: Cost[]): number {
  let v = 0
  for (const c of costs) {
    switch (c.k) {
      case 'energy': v += c.c.length * 1.5; break
      case 'either': v += 3; break
      case 'discard': v += c.n * 4; break
      case 'trashSupport': v += c.n * 12; break
      case 'bounceSupport': v += c.n * 9; break
      case 'hpTop': case 'hpTopAny': v += c.n * 7; break
      case 'brkThisToTrash': v -= 6; break
      case 'recycle': v += 2; break
      case 'hpTopToHand': v += 1; break
      case 'restSupport': break
      case 'restThis': v += 6; break
      case 'handToBreak': v += 14; break
      case 'mill': v += c.n * 2; break
      case 'discardAll': v += 14; break
      case 'ownCookie': v += c.to === 'hand' ? 8 : c.to === 'trash' ? 12 : 20; break
      case 'faintThis': case 'thisToBreak': v += 22; break
      default: v += 14
    }
  }
  return v
}
const energy = (costs: Cost[]) => costs.reduce((n, c) => n + (c.k === 'energy' ? c.c.length : 0), 0)

/** The Normal player's score for one option. The highest score is played. */
function score(m: Match, x: Opt, i: number): number {
  const r = m.req!
  const p = r.p
  const P = m.P(p)
  const o = other(p)
  switch (r.kind) {
    case 'mulligan': return x.t === 'keep' ? 1 : P.hand.filter((u) => isCookie(m.def(u))).length <= 1 ? 2 : 0
    case 'start': { const d = m.def(x.uid!); return d.hp * 2 - d.lv * 3 }
    case 'support': {
      if (x.t === 'none') return P.support.length >= 8 ? 6 : 0
      // The first color placed should be the color the Cookies in hand attack with.
      const d = m.def(x.uid!)
      const wanted = P.hand.filter((u) => isCookie(m.def(u)) && m.def(u).color === d.color).length
      return 10 - keep(m, p, x.uid!) + (P.support.length < 3 ? wanted * 0.5 : 0)
    }
    case 'main': {
      if (x.t === 'end') return 0
      if (x.t === 'play') { const d = m.def(x.uid!); return 60 + d.hp * 2 - d.lv }
      if (x.t === 'extra') return 70
      if (x.t === 'awaken') return 75
      if (x.t === 'brkPlay') return 65
      if (x.t === 'brkSwap') return 4
      if (x.t === 'stage') return P.stage ? -5 : 40
      if (x.t === 'item' || x.t === 'skill') {
        const ab = x.t === 'item' ? m.rl(x.uid!).play! : m.rl(x.uid!).skills[x.a!]
        const v = worth(m, p, ab.steps, energy(ab.costs), x.uid!) - price(ab.costs)
        if (v <= 0) return -5
        // Boosts go before the attack they help; everything else waits until the attacks are done, so it never takes their energy.
        return ab.steps.some((st) => st.k === 'atk' && st.n > 0) ? 45 + v : 3 + Math.min(v, 6)
      }
      if (x.t === 'attack') {
        const t = m.find(x.target!)!
        const dmg = m.damage(x.uid!, x.a!, x.target!)
        if (dmg <= 0) return -10
        const lv = m.def(x.target!).lv
        const kills = dmg >= t.c.hp.length
        // A faint is worth its level; a faint that ends the game is worth everything.
        if (kills) return (m.breakLv(o) + lv >= 10 ? 1000 : 100) + lv * 20 - costOf(m, x.uid!, x.a!)
        return 10 + dmg * 8 - t.c.hp.length - costOf(m, x.uid!, x.a!) * 0.5
      }
      return 1
    }
    case 'trap': {
      const f = m.fight!
      const t = m.find(f.target)
      if (!t) return x.t === 'none' ? 1 : 0
      const att = m.find(f.att)!
      const dmg = Math.max(...m.rl(f.att).attacks.map((_, a) => (att ? m.damage(f.att, a, f.target) : 0)))
      const dies = dmg >= t.c.hp.length
      if (x.t === 'none') return 10
      if (x.t === 'react') { const ab = m.rl(x.uid!).onAttacked[x.a!]; const v = worth(m, p, ab.steps, energy(ab.costs), x.uid!) - price(ab.costs); return dies ? 22 + v : v > 3 ? 11 : 0 }
      if (x.t === 'block') { const b = m.find(x.uid!)!; return dies && b.c.hp.length > dmg ? 30 + m.def(f.target).lv * 5 : 0 }
      return dies ? 25 + m.def(f.target).lv * 5 : 4
    }
    case 'flip': return x.t === 'yes' ? (P.hand.length <= 1 && m.rl(x.uid!).flip!.costs.some((c) => c.k === 'discard') ? -1 : 5) : 0
    case 'optional': { const of = m.offer; return x.t === 'yes' ? (of ? worth(m, p, of.steps, energy(of.costs), x.uid ?? -1) - price(of.costs) : 5) : 0 }
    case 'mode': return m.modes?.[i] ? worth(m, p, m.modes[i], 0) : -i
    case 'draw': return -i
    case 'replace': return x.t === 'none' ? 0 : 40 + m.def(x.uid!).hp * 2 - m.def(x.uid!).lv
    case 'discard': return x.uid == null ? 0 : 10 - keep(m, p, x.uid)
    case 'target': {
      if (x.t === 'none') return 0.5
      const f = m.find(x.uid!)
      if (!f) return 0
      const lv = m.def(x.uid!).lv
      // Harm goes to the Cookie closest to fainting, help to the one most worth saving.
      return f.p === p ? 5 + lv * 2 - f.c.hp.length : 5 + lv * 2 - f.c.hp.length * 1.5
    }
  }
  return 0
}

export function habit(m: Match, level: Level, rnd: () => number): number {
  const opts = m.req!.opts
  if (opts.length <= 1) return 0
  // Which support cards to rest: the first way is the one the game would pick itself.
  if (m.req!.kind === 'pay') return 0
  // Beginner plays at random half the time; Easy misjudges a little.
  if (level === 'beginner' && rnd() < 0.5) return Math.floor(rnd() * opts.length)
  const noise = level === 'beginner' ? 30 : level === 'easy' ? 12 : 0.01
  let best = 0
  let top = -Infinity
  opts.forEach((x, i) => {
    const v = score(m, x, i) + rnd() * noise
    if (v > top) { top = v; best = i }
  })
  return best
}

export function searchGame(real: Match): SearchGame<Match> {
  const me = real.req!.p
  const shown = new Set<number>(real.req!.show ?? [])
  return {
    copy: () => Match.replay(real.setup, real.answers),
    hide: (m, rnd) => {
      m.rand = rnd
      for (const side of [0, 1] as Side[]) {
        const P = m.P(side)
        const slots: { get: () => number; set: (u: number) => void }[] = []
        const list = (arr: number[]) => arr.forEach((u, i) => { if (!shown.has(u)) slots.push({ get: () => arr[i], set: (v) => { arr[i] = v } }) })
        list(P.deck)
        // HP cards are face down for both players.
        for (const c of P.battle) if (c) c.hp.forEach((h) => { if (!h.up) slots.push({ get: () => h.uid, set: (v) => { h.uid = v } }) })
        if (side !== me) list(P.hand)
        shuffleSlots(slots, rnd)
      }
    },
    mine: (x) => !!x.req && x.req.p === me,
    open: (m) => !!m.req,
    options: (m) => m.req!.opts.length,
    answer: (m, i) => m.answer(i),
    habit: (m, rnd) => habit(m, 'normal', rnd),
    result: (m) => {
      if (m.s.winner != null) return m.s.winner === me ? 1 : 0
      const diff = m.breakLv(other(me)) - m.breakLv(me)
      return 0.5 + Math.max(-0.4, Math.min(0.4, diff * 0.05))
    },
  }
}

export function cpuChoice(m: Match, level: Level, rnd: () => number = Math.random, effort?: Effort): number {
  const n = m.req!.opts.length
  if (n <= 1) return 0
  const fav = habit(m, level === 'hard' || level === 'expert' ? 'normal' : level, rnd)
  const e = effort ?? EFFORT[level]
  if (!e) return fav
  // The hidden opening choices are not worth sample games.
  if (m.req!.kind === 'mulligan' || m.req!.kind === 'start') return fav
  return searchChoice(searchGame(m), n, fav, e, rnd)
}

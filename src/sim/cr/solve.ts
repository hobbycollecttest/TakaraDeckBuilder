// The winning-turn solver (Jeff, 2027-01-01: "it already has an advantage of seeing hidden cards"). Expert sees every card, so whether a turn wins can be worked out instead of sampled:
// the player whose turn it is may pick any step, the other player may give any answer (Trap, FLIP, Blocker, a Cookie from hand), and the turn is a sure win only
// when every answer loses. Used twice: for my own turn, and for the other player's next turn from the board my turn leaves.
import { isCookie, type Match, type Opt, type Side } from './engine.js'

export const solveStats = { calls: 0, won: 0, out: 0, nodes: 0, ms: 0, dodged: 0 }
/** Choices that hardly ever decide a win: the first way is taken. */
const PLAIN = new Set(['toss', 'rps', 'payway', 'order'])
/** The solver takes the first way for this kind of choice. */
export const solvedFirst = (kind: string) => kind === 'pay' || PLAIN.has(kind)
const other = (p: Side): Side => (p === 0 ? 1 : 0)
export const optId = (m: Match, i: number) => { const o = m.req!.opts[i], onBoard = o.uid != null && !!m.find(o.uid); return `${o.t}|${o.uid != null ? (onBoard ? o.uid : m.s.cards[o.uid]) : o.label}|${o.a ?? ''}|${o.target ?? ''}|${o.uids?.length ?? ''}` }
const stateKey = (m: Match) => {
  const s = m.s
  return JSON.stringify([s.ps.map((P) => [P.deck.length, P.deck[P.deck.length - 1], [...P.hand].sort(num), P.extra, P.extraPlayed, [...P.trash].sort(num), P.brk.length, P.support, P.stage, P.battle, P.owed]), s.mods, s.later.length, s.usedOnce, s.seen, s.turn, s.phase])
}
const num = (a: number, b: number) => a - b
const dmgText = new Map<string, number>()
/** How much printed damage an ability of this card names, for the order the steps are tried in. */
const hits = (m: Match, uid: number) => { const id = m.s.cards[uid]; let v = dmgText.get(id); if (v == null) { v = (JSON.stringify([m.rl(uid).play, m.rl(uid).skills]).match(/"k":"(dmg|stand|untap|faint|trash)/g) ?? []).length; dmgText.set(id, v) } return v }
/** Order for the attacking player: what may end the game first. */
function worth(m: Match, me: Side, o: Opt): number {
  const foe = other(me)
  const deadly = (u?: number) => u != null && !!m.find(u) && m.own(u) === foe && m.breakLv(foe) + (m.def(u).lv ?? 1) >= 10
  const falls = (u: number, d: number) => (m.find(u)?.c.hp.length ?? 99) <= d
  if (o.t === 'attack') {
    const d = m.damage(o.uid!, o.a!, o.target!), k = falls(o.target!, d)
    return k ? (deadly(o.target) ? 200 : 70 + (m.def(o.target!).lv ?? 1) * 5) : (deadly(o.target) ? 45 : 25) + d * 4
  }
  if (o.t === 'skill' || o.t === 'item' || o.t === 'extra' || o.t === 'awaken' || o.t === 'stage') return 50 + (o.uid != null ? Math.min(3, hits(m, o.uid)) * 8 : 0)
  if (o.t === 'play') return 40 + (o.uid != null && isCookie(m.def(o.uid)) ? Math.min(3, hits(m, o.uid)) * 8 : 0)
  if (o.t === 'end') return -100
  if (o.t === 'none' || o.t === 'no') return 5
  if (o.uid != null && m.find(o.uid)) return m.own(o.uid) === foe ? (deadly(o.uid) ? 90 : 50) + 10 / (1 + m.find(o.uid)!.c.hp.length) : 20
  return 30
}
/** The defender's answers, the ones that stop most first. */
const guard = (o: Opt) => (o.t === 'trap' ? 5 : o.t === 'yes' ? 4 : o.t === 'none' || o.t === 'no' ? 0 : 3)

/**
 * Can the player whose turn it is win before the turn ends, whatever the other player answers? `make` gives a fresh copy of the match.
 * 1: yes (with the first steps in `line`), 0: no such turn within `depth`, -1: the time ran out first.
 */
export function solveWin(make: () => Match, ms: number, depth = 5): { v: 1 | 0 | -1; line: string[]; nodes: number; ms: number } {
  const t0 = performance.now(), until = t0 + ms
  const first = make()
  solveStats.calls++
  if (!first.req) return { v: first.s.winner === first.s.active ? 1 : 0, line: [], nodes: 0, ms: 0 }
  const me = first.s.active as Side, T = first.s.turn, base = first.answers.length
  const failed = new Map<string, number>()
  let nodes = 0, cut = false
  /** Steps that won, and answers that held, in another branch: tried first here. */
  const good = new Set<string>(), held = new Set<string>()
  /** A way back to a position: copies from the last point that could be kept, then the answers since. */
  type Back = { make: () => Match; n: number }
  const at = (b: Back, path: number[]) => { const m = b.make(); for (let i = b.n; i < path.length; i++) m.answer(path[i]); nodes++; return m }
  const go = (m: Match, left: number, line: string[], back: Back): boolean => {
    for (;;) {
      if (!m.req) return m.s.winner === me
      if (m.s.turn !== T) return false
      const q = m.req
      if (q.opts.length <= 1 || PLAIN.has(q.kind)) { if (q.kind === 'main') return false; m.answer(0); continue }
      if (q.kind === 'pay') { m.answer(0); continue }
      break
    }
    if (performance.now() > until) { cut = true; return false }
    const q = m.req!, mine = q.p === me
    const seen = new Set<string>(), list: number[] = []
    q.opts.forEach((_, i) => { const k = optId(m, i); if (!seen.has(k)) { seen.add(k); list.push(i) } })
    const path = m.answers.slice()
    if (!mine) {
      const g = new Map(list.map((i) => [i, guard(q.opts[i]) + (held.has(optId(m, i)) ? 10 : 0)]))
      list.sort((a, b) => g.get(b)! - g.get(a)!)
      for (let j = 0; j < list.length; j++) {
        const c = j === list.length - 1 ? m : at(back, path), l: string[] = [], k = optId(c, list[j])
        c.answer(list[j])
        if (!go(c, left, l, back)) { if (!cut) held.add(k); return false }
      }
      return true
    }
    let memo = ''
    if (q.kind === 'main') { memo = stateKey(m); if ((failed.get(memo) ?? -1) >= left) return false }
    if (q.kind === 'main' && list.length > 2) { const mk = m.snap(); if (mk) back = { make: mk, n: path.length } }
    const w = new Map(list.map((i) => [i, worth(m, me, q.opts[i]) + (good.has(`${q.kind}|${optId(m, i)}`) ? 60 : 0)]))
    const order = list.filter((i) => q.opts[i].t !== 'end').sort((a, b) => w.get(b)! - w.get(a)!)
    for (let j = 0; j < order.length; j++) {
      const price = j === 0 ? 0 : j < 3 ? 1 : j < 7 ? 2 : 3
      if (price > left) break
      const c = j === order.length - 1 ? m : at(back, path), l: string[] = [], k = `${q.kind}|${optId(c, order[j])}`
      c.answer(order[j])
      if (go(c, left - price, l, back)) { good.add(k); line.push(k, ...l); return true }
      if (cut) return false
    }
    if (memo) failed.set(memo, left)
    return false
  }
  let v: 1 | 0 | -1 = 0, line: string[] = []
  for (let d = 0; d <= depth; d++) {
    line = []
    try { if (go(at({ make, n: base }, first.answers.slice()), d, line, { make, n: base })) { v = 1; break } } catch { v = -1; break }
    if (cut) { v = -1; break }
  }
  solveStats.nodes += nodes; solveStats.ms += performance.now() - t0
  if (v === 1) solveStats.won++; else if (v < 0) solveStats.out++
  return { v, line, nodes, ms: performance.now() - t0 }
}

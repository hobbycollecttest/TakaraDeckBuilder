// Learned corrections to the rules' scores for the quick players inside Expert's practice games (habitRaw in ai.ts). Each option of a choice gets a few yes/no facts; each fact has one learned
// weight (habit-weights.ts, written by tools/cookierun/habit-learn.ts from the choices of the smart practice player). Cheap: a handful of table lookups per option.
import { type Match, type Opt, type Side, isCookie } from './engine.js'

export const SIZE = 1 << 14
const ids = new Map<string, number>()
const num = (s: string) => { let v = ids.get(s); if (v == null) { v = 7; for (let i = 0; i < s.length; i++) v = (Math.imul(v, 31) + s.charCodeAt(i)) | 0; ids.set(s, v) } return v }
const mix = (a: number, b: number, c = 0, d = 0) => {
  let h = Math.imul(a, 0x9e3779b1) ^ Math.imul(b + 0x7f4a7c15, 0x85ebca6b) ^ Math.imul(c + 0x165667b1, 0xc2b2ae35) ^ Math.imul(d + 0x27d4eb2f, 0x1b873593)
  h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12
  return (h >>> 0) & (SIZE - 1)
}
const cap = (v: number, n: number) => (v > n ? n : v < 0 ? 0 : v)
/** What does not change between the options of one choice. */
export type Look = { p: Side; main: boolean; kind: number; mine: number; theirs: number; brkMe: number; brkFoe: number; en: number; hand: number; bodies: number; ready: number; top: number }
export function look(m: Match, scores: number[]): Look {
  const r = m.req!, p = r.p, o = (1 - p) as Side, P = m.P(p)
  const mine = m.cookies(p)
  return { p, main: r.kind === 'main', kind: num(r.kind), mine: mine.length, theirs: m.cookies(o).length, brkMe: cap(m.breakLv(p), 10), brkFoe: cap(m.breakLv(o), 10), en: cap(m.active(p).length, 8),
    hand: cap(P.hand.length, 8), bodies: cap(P.hand.reduce((n, u) => n + (isCookie(m.def(u)) ? 1 : 0), 0), 4), ready: mine.reduce((n, c) => n + (c.rested ? 0 : 1), 0), top: Math.max(...scores) }
}
/** The facts of option `i`, as places in the weight table. */
export function facts(m: Match, L: Look, x: Opt, s: number, out: number[]): number[] {
  out.length = 0
  const t = num(x.t) ^ L.kind, gap = L.top - s
  const g = gap <= 0.02 ? 0 : gap < 0.5 ? 1 : gap < 1 ? 2 : gap < 2 ? 3 : gap < 4 ? 4 : gap < 7 ? 5 : gap < 12 ? 6 : gap < 20 ? 7 : gap < 40 ? 8 : 9
  out.push(mix(1, L.kind, g), mix(2, t, g), mix(3, t, s < 0 ? 1 : 0, L.top < 0 ? 1 : 0), mix(4, t, L.mine, L.theirs), mix(5, t, L.brkMe, L.brkFoe), mix(6, t, L.en, L.ready), mix(7, t, L.hand, L.bodies))
  if (x.uid == null) return out
  const d = m.def(x.uid), id = num(d.id), a = x.a ?? 0
  out.push(mix(8, t, id, a), mix(9, t, id, L.mine * 4 + a), mix(10, t, num(d.type), d.lv), mix(11, t, d.lv * 11 + L.brkMe, L.mine), mix(12, t, id, cap(L.en, 6)))
  if (L.main && x.t === 'attack' && x.target != null) {
    const at = m.rl(x.uid).attacks[a], foe = m.cookies((1 - L.p) as Side).find((c) => c.uid === x.target)
    if (at && foe) {
      const hp = foe.hp.length, td = m.def(x.target), left = cap(hp - at.dmg + 3, 9)
      out.push(mix(13, left, td.lv, L.brkFoe), mix(14, left, L.theirs, L.ready), mix(15, num(td.id), left), mix(16, id, num(td.id)))
    }
  } else if (x.target != null || L.kind === num('target')) {
    const u = x.target ?? x.uid, side = m.own(u) === L.p ? 1 : 0, c = m.cookies((side ? L.p : 1 - L.p) as Side).find((y) => y.uid === u)
    out.push(mix(17, t, side * 20 + (c ? cap(c.hp.length, 9) : 10), m.def(u).lv))
  }
  return out
}

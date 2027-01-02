// How the super bot thinks. It sees every card, so the game is a tree: my choices, then the other player's strongest answers, then mine again. It walks down that tree thousands of times,
// always along the choices that look best so far for whoever decides there, and reads the board at the end of each walk (net.ts). A choice is good only if it is still good
// after the best answer. Wins and losses that are certain are remembered as certain.
import type { Match, Side } from '../engine.js'
import type { Net } from './net.js'

export type Knobs = {
  /** How much to trust the fast player's first idea against trying something else. */ wide: number
  /** How much worse than its parent an untried choice is taken to be. */ fresh: number
  /** Flattens (above 1) the fast player's first idea. */ flat: number
  /** Positions are kept for faster walking once this many walks went through. */ keep: number
  /** How much of a reading comes from the board after the fast player has finished the turn (0: read at once). */ roll: number
}
export const KNOBS: Knobs = { wide: 1.4, fresh: 0.06, flat: 1.25, keep: 3, roll: 0 }

type Node = {
  /** Who decides, and how many answers the match had. */ p: Side; len: number
  P: Float32Array; N: Int32Array; W: Float32Array
  kids: (Node | undefined)[]
  n: number
  /** The chance player 0 wins, as first read. */ v0: number
  make: (() => Match) | null
  main: boolean
  /** 1: player 0 wins for certain, 0: player 1 does. */ sure: number
  /** How often each skill was used so far this turn, and the choices that are closed because of it: a free skill could go round for ever. */ turn: number; uses: Map<string, number> | null; shut: number[] | null
}
const ROUNDS = 5
const end = (v: number): Node => ({ p: 0, len: -1, P: new Float32Array(0), N: new Int32Array(0), W: new Float32Array(0), kids: [], n: 0, v0: v, make: null, main: false, sure: v, turn: -1, uses: null, shut: null })

export class Thinker {
  root: Node | null = null
  private setup: unknown = null
  private hist: number[] = []
  walks = 0
  constructor(public net: Net, public k: Knobs = KNOBS) {}

  /** Goes on to the next real question, past questions with one answer. */
  private settle(m: Match) { let g = 0; while (m.req && m.req.opts.length < 2 && g++ < 400) m.answer(0) }
  private open(m: Match, from?: Node, by = ''): Node {
    this.settle(m)
    if (!m.req) return end(m.s.winner === 0 ? 1 : m.s.winner === 1 ? 0 : 0.5)
    const n = m.req.opts.length, p = m.req.p, L = this.net.marks(m), v = this.net.chance(), P = new Float32Array(n)
    let top = -1e9, sum = 0
    for (let i = 0; i < n; i++) if (L[i] > top) top = L[i]
    for (let i = 0; i < n; i++) sum += P[i] = Math.exp((L[i] - top) / this.k.flat)
    for (let i = 0; i < n; i++) P[i] /= sum
    let uses = from && from.turn === m.s.turn ? from.uses : null, shut: number[] | null = null
    if (by && from && from.turn === m.s.turn) { uses = new Map(uses ?? []); uses.set(by, (uses.get(by) ?? 0) + 1) }
    if (uses && m.req.kind === 'main') m.req.opts.forEach((o, i) => { if (o.t === 'skill' && (uses!.get(`${o.uid}|${o.a}`) ?? 0) >= ROUNDS) { (shut ||= []).push(i); P[i] = 0 } })
    return { turn: m.s.turn, uses, shut, p, len: m.answers.length, P, N: new Int32Array(n), W: new Float32Array(n), kids: new Array(n), n: 0, v0: p === 0 ? v : 1 - v, make: null, main: m.req.kind === 'main', sure: -1 }
  }
  private choose(x: Node): number {
    const c = this.k.wide * Math.sqrt(x.n + 1)
    let sum = 0
    for (let i = 0; i < x.N.length; i++) sum += x.W[i]
    const mine = x.n ? (x.p === 0 ? sum / x.n : 1 - sum / x.n) : x.p === 0 ? x.v0 : 1 - x.v0
    let best = 0, score = -1e9
    for (let i = 0; i < x.P.length; i++) {
      if (x.shut && x.shut.includes(i)) continue
      const kid = x.kids[i]
      let q: number
      if (kid && kid.sure >= 0) { if ((kid.sure === 1) === (x.p === 0)) return i; q = -2 } else q = x.N[i] ? (x.p === 0 ? x.W[i] / x.N[i] : 1 - x.W[i] / x.N[i]) : mine - this.k.fresh
      const s = q + (c * x.P[i]) / (1 + x.N[i])
      if (s > score) { score = s; best = i }
    }
    return best
  }
  /** A node is certain when its player has a certain win, or nothing but certain losses. */
  private prove(x: Node) {
    const win = x.p === 0 ? 1 : 0
    let all = true
    for (const k of x.kids) { if (!k || k.sure < 0) { all = false; continue } if (k.sure === win) { x.sure = win; return } }
    if (x.shut) return
    if (all) x.sure = 1 - win
  }
  walk() {
    const path: Node[] = [], took: number[] = []
    let x = this.root!, base = x, from = 0
    for (;;) {
      if (x.make) { base = x; from = path.length }
      const i = this.choose(x)
      path.push(x); took.push(i)
      const kid = x.kids[i]
      if (!kid) break
      if (kid.sure >= 0) { this.back(path, took, kid.sure); return }
      x = kid
    }
    // To the deepest position that was kept, then the steps since.
    const m = base.make!()
    let by = ''
    for (let d = from; d < path.length; d++) {
      const y = path[d]
      if (d > from) { this.settle(m); if (!y.make && y.main && y.n >= this.k.keep) y.make = m.snap() }
      const o = m.req!.opts[took[d]]
      by = y.main && o.t === 'skill' ? `${o.uid}|${o.a}` : ''
      m.answer(took[d])
    }
    const last = path[path.length - 1], kid = this.open(m, last, by)
    last.kids[took[took.length - 1]] = kid
    this.back(path, took, this.k.roll && kid.sure < 0 ? kid.v0 * (1 - this.k.roll) + this.ahead(m) * this.k.roll : kid.v0)
  }
  /** The chance player 0 wins once the turn being played has been finished by the fast player. */
  private ahead(m: Match): number {
    const T = m.s.turn
    for (let g = 0; m.req && m.s.turn === T && g < 60; g++) {
      if (m.req.opts.length < 2) { m.answer(0); continue }
      const L = this.net.marks(m)
      let top = 0
      for (let i = 1; i < L.length; i++) if (L[i] > L[top]) top = i
      m.answer(top)
    }
    this.settle(m)
    if (!m.req) return m.s.winner === 0 ? 1 : 0
    return this.net.value(m, 0)
  }
  private back(path: Node[], took: number[], v: number) {
    for (let d = path.length - 1; d >= 0; d--) {
      const x = path[d], i = took[d]
      x.n++; x.N[i]++; x.W[i] += v
      const k = x.kids[i]
      if (k && k.sure >= 0 && x.sure < 0) this.prove(x)
    }
    this.walks++
  }
  /** Makes this match's question the top of the tree, keeping what was thought before about the turn so far. */
  seat(m: Match) {
    const H = m.answers
    let x = this.root
    if (x && (this.setup !== m.setup || H.length < x.len || this.hist.some((a, i) => H[i] !== a))) x = null
    while (x && x.len < H.length) { if (x.len < 0) { x = null; break } x = x.kids[H[x.len]] ?? null }
    if (x && (x.len !== H.length || x.P.length !== m.req!.opts.length)) x = null
    this.setup = m.setup; this.hist = H.slice()
    const make = m.fork()
    if (!x) { x = this.open(make()) }
    x.make = (x.main ? make().snap() : null) ?? make
    this.root = x
  }
  /** Thinks about the match's question for so long (or so many walks), and answers it. */
  think(m: Match, ms: number, most = Infinity): number {
    const n = m.req!.opts.length
    if (n < 2) return 0
    const t0 = performance.now()
    this.seat(m)
    const r = this.root!
    for (let w = 0; w < most; w++) {
      if (r.sure >= 0) break
      if ((w & 15) === 0) {
        const left = ms - (performance.now() - t0)
        if (left <= 0) break
        // Nothing left can catch up with the leader in the time that remains.
        if (w > 200) { const rate = w / (ms - left); let a = 0, b = 0; for (const k of r.N) if (k > a) { b = a; a = k } else if (k > b) b = k; if (a - b > rate * left) break }
      }
      this.walk()
    }
    return this.best()
  }
  best(): number {
    const r = this.root!, win = r.p === 0 ? 1 : 0
    let b = -1, s = -1e9
    for (let i = 0; i < r.P.length; i++) {
      if (r.shut?.includes(i)) continue
      const k = r.kids[i]
      if (k && k.sure === win) return i
      const v = (k && k.sure === 1 - win ? -1e6 : 0) + r.N[i] + r.P[i] * 0.5
      if (v > s) { s = v; b = i }
    }
    return b
  }
  /** What it expects for the player who decides now, 0 to 1. */
  hope(): number { const r = this.root!; if (r.sure >= 0) return (r.sure === 1) === (r.p === 0) ? 1 : 0; if (!r.n) return r.p === 0 ? r.v0 : 1 - r.v0; let w = 0; for (const x of r.W) w += x; return r.p === 0 ? w / r.n : 1 - w / r.n }
}

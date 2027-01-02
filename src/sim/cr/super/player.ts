// The super bot at the table: shares out the 10 seconds of a turn (Jeff, 2026-12-30: 10 seconds maximum) over the turn's questions.
import type { Match, Side } from '../engine.js'
import { optId, solveWin, solvedFirst } from '../solve.js'
import { KNOBS, Thinker, type Knobs } from './think.js'
import type { Net } from './net.js'

export class Player {
  private t: Thinker
  private loops = { key: '', n: new Map<string, number>() }
  private clock = { key: '', spent: 0, at: 0 }
  constructor(net: Net, public ms = 9700, k: Knobs = KNOBS) { this.t = new Thinker(net, k) }
  get thinker() { return this.t }
  choose(m: Match): number {
    const r = m.req!
    if (r.opts.length < 2) return 0
    const key = `${m.setup.seed}|${m.s.turn}|${r.p}`
    // A new turn, or one that was taken back (Undo): a new clock.
    if (this.clock.key !== key || m.answers.length < this.clock.at) this.clock = { key, spent: 0, at: 0 }
    this.clock.at = m.answers.length
    const left = this.ms - this.clock.spent, mine = m.s.active === r.p
    // The first questions of a turn decide its plan: most of the time goes there, and what was thought is kept for the rest of the turn.
    const share = !mine ? 0.45 : r.kind === 'main' ? 0.4 : r.kind === 'support' ? 0.45 : 0.25
    const t0 = performance.now()
    // The same skill again and again in one turn: after eight times it ends (a free skill can otherwise go round for ever).
    if (r.kind === 'main' && mine) {
      if (this.loops.key !== key) this.loops = { key, n: new Map() }
    }
    const sure = this.win(m, mine ? Math.min(500, left * 0.1) : 0)
    const i = sure ?? this.t.think(m, Math.max(30, left * share))
    this.clock.spent += performance.now() - t0
    const x = r.opts[i]
    if (r.kind === 'main' && x.t === 'skill') {
      const k = `${x.uid}|${x.a}`, n = (this.loops.n.get(k) || 0) + 1
      this.loops.n.set(k, n)
      if (n > 8) { const N = this.t.root?.N; let b = r.opts.findIndex((o) => o.t === 'end'); if (N && N.length === r.opts.length) r.opts.forEach((o, j) => { if (o.t !== 'skill' && N[j] > (b < 0 ? -1 : N[b])) b = j }); if (b >= 0) return b }
    }
    return i
  }
  /** The sure-win solver (solve.ts) first: a turn that wins whatever the other player answers is simply played. */
  private win(m: Match, ms: number): number | null {
    const r = m.req!, o = (1 - r.p) as Side
    if (ms < 20 || m.s.turn < 3) return null
    if (m.breakLv(o) + m.cookies(o).reduce((n, c) => n + m.def(c.uid).lv, 0) + 3 < 10) return null
    const w = solveWin(m.fork(), ms, 9)
    if (w.v !== 1) return null
    if (solvedFirst(r.kind)) return 0
    const i = r.opts.findIndex((_, j) => `${r.kind}|${optId(m, j)}` === w.line[0])
    return i < 0 ? null : i
  }
}

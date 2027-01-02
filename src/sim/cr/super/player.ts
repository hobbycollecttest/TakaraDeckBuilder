// The super bot at the table: shares out the 10 seconds of a turn (Jeff, 2026-12-30: 10 seconds maximum) over the turn's questions.
import type { Match } from '../engine.js'
import { KNOBS, Thinker, type Knobs } from './think.js'
import type { Net } from './net.js'

export class Player {
  private t: Thinker
  private clock = { key: '', spent: 0 }
  constructor(net: Net, public ms = 9700, k: Knobs = KNOBS) { this.t = new Thinker(net, k) }
  get thinker() { return this.t }
  choose(m: Match): number {
    const r = m.req!
    if (r.opts.length < 2) return 0
    const key = `${m.setup.seed}|${m.s.turn}|${r.p}`
    if (this.clock.key !== key) this.clock = { key, spent: 0 }
    const left = this.ms - this.clock.spent, mine = m.s.active === r.p
    // The first questions of a turn decide its plan: most of the time goes there, and what was thought is kept for the rest of the turn.
    const share = !mine ? 0.35 : r.kind === 'main' ? 0.3 : r.kind === 'support' ? 0.35 : 0.2
    const t0 = performance.now(), i = this.t.think(m, Math.max(30, left * share))
    this.clock.spent += performance.now() - t0
    return i
  }
}

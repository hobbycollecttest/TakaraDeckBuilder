// CookieRun: does player A beat player B? Run: npx tsx tools/cookierun/ladder.ts hard normal 40
import { Match } from '../../src/sim/cr/engine.js'
import { cpuChoice, type Level } from '../../src/sim/cr/ai.js'
import { PRACTICE } from '../../src/sim/cr/decks.js'
import { rng } from '../../src/sim/cr/search.js'
const [A, B, N] = [process.argv[2] as Level, process.argv[3] as Level, Number(process.argv[4] || 40)]
let wins = 0, done = 0, turns = 0
const t0 = Date.now()
for (let g = 0; g < N; g++) {
  const d1 = PRACTICE[g % 5], d2 = PRACTICE[(g * 2 + 1) % 5]
  // Each pairing is played from both seats so decks and going first cancel out.
  for (const swap of [0, 1]) {
    const m = new Match({ seed: 1000 + g, decks: swap ? [d2.ids, d1.ids] : [d1.ids, d2.ids], names: ['0', '1'] })
    const rnd = rng(g * 17 + swap)
    const lab = { sims: A === 'expert' || B === 'expert' ? 160 : 80, ms: 1e9, maxSteps: 400 }
    let steps = 0
    while (m.req && steps++ < 3000) {
      const seatA = (m.req.p === 0) !== !!swap
      const lv = seatA ? A : B
      m.answer(cpuChoice(m, lv, rnd, lv === 'hard' || lv === 'expert' ? { ...lab, sims: lv === 'expert' ? 160 : 80 } : undefined))
    }
    if (m.s.winner != null) { done++; turns += m.s.turn; if ((m.s.winner === 0) !== !!swap) wins++ }
  }
}
const pct = (wins / done) * 100
console.log(`${A} beat ${B} in ${wins} of ${done} games (${pct.toFixed(1)}%, margin about ${(196 * Math.sqrt(0.25 / done)).toFixed(0)} points), ${(turns / done).toFixed(1)} turns a game, ${((Date.now() - t0) / 1000).toFixed(0)}s`)

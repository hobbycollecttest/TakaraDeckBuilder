// Counts how often a thinking bot (Hard, 24 sample games) ends its own early turns (up to turn 8) with two Cookies, in Arena Green mirrors against the Normal bot.
// Run: npx tsx tools/cookierun/two-count.ts [games] [--w=k:v,...]
import { Match } from '../../src/sim/cr/engine.js'
import { cpuChoice, W } from '../../src/sim/cr/ai.js'
import { DECKS } from './lab.js'
import { rng } from '../../src/sim/cr/search.js'
for (const kv of process.argv.find((a) => a.startsWith('--w='))?.slice(4).split(',') ?? []) { const [k, v] = kv.split(':'); W[k] = Number(v) }
const d = DECKS.find((x) => x.name === 'Arena Green')!
let two = 0, turns = 0
for (let g = 0; g < Number(process.argv[2] || 6); g++) {
  const m = new Match({ seed: 900 + g, decks: [d.ids, d.ids], extras: [d.extra, d.extra], names: ['A', 'B'], manualPay: [true, true] })
  const rnd = rng(g + 1)
  let turn = m.s.turn, act = m.s.active
  while (m.req && m.s.turn <= 8) {
    m.answer(m.req.p === 0 ? cpuChoice(m, 'hard', rnd, { sims: 24, ms: 1e9, maxSteps: 400 }) : cpuChoice(m, 'normal', rnd))
    if (m.s.turn !== turn) { if (act === 0 && turn >= 1) { turns++; if (m.cookies(0).length >= 2) two++ } turn = m.s.turn; act = m.s.active }
  }
}
console.log(`two Cookies at the end of its own turn: ${two} of ${turns} early turns`)

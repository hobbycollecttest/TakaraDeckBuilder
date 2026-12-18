// Matchup lines (Jeff, 2026-12-18: game plans "for each opponent deck"). One line against one kind of opponent deck (oppKinds in src/sim/cr/ai.ts):
// player A plays with the line whenever its opponent's deck is of that kind, player B is the bot as it is. Only deck pairs where A's opponent is of
// that kind are played, every pairing, both seats. At most 100 games a test (Jeff, 2026-12-08: "100 should be our max").
// Run: npx tsx tools/cookierun/matchup.ts <kind> <weight:value[,weight:value]> [games=100] [seed=1] [level=normal]
//   kinds: wipe, rush, wall, slow
import { Match } from '../../src/sim/cr/engine.js'
import { cpuChoice, W, OPP_LINES, oppKinds, type OppKind } from '../../src/sim/cr/ai.js'
import { DECKS } from './lab.js'
import { rng, type Level } from '../../src/sim/cr/search.js'

const kind = process.argv[2] as OppKind
const line = Object.fromEntries(process.argv[3].split(',').map((kv) => { const [k, v] = kv.split(':'); if (!(k in W)) throw new Error(`no weight ${k}`); return [k, Number(v)] }))
const games = Math.min(100, Number(process.argv[4] || 100))
const seed0 = Number(process.argv[5] || 1)
const level = (process.argv[6] || 'normal') as Level
const kept = { ...OPP_LINES[kind] }
// Deck pairs (A's deck, its opponent's deck) where the opponent is of this kind.
const pairs: [number, number][] = []
for (let i = 0; i < DECKS.length; i++) for (let j = 0; j < DECKS.length; j++) {
  const m = new Match({ seed: 1, decks: [DECKS[i].ids, DECKS[j].ids], extras: [DECKS[i].extra, DECKS[j].extra], names: ['0', '1'] })
  if (oppKinds(m, 0).includes(kind)) pairs.push([i, j])
}
let wins = 0, done = 0
for (let g = 0; done < games && g < games * 3; g++) {
  const [d1, d2] = pairs[(g * 7 + seed0 * 13) % pairs.length]
  const swap = g % 2 === 1
  const a = DECKS[d1], b = DECKS[d2]
  const seatA = swap ? 1 : 0
  const m = new Match({ seed: seed0 * 100000 + g, decks: swap ? [b.ids, a.ids] : [a.ids, b.ids], extras: swap ? [b.extra, a.extra] : [a.extra, b.extra], names: ['0', '1'], manualPay: [true, true] })
  const rnd = rng(seed0 * 31 + g * 7)
  for (let steps = 0; m.req && steps < 4000; steps++) {
    const isA = m.req.p === seatA
    OPP_LINES[kind] = isA ? { ...kept, ...line } : { ...kept }
    m.answer(cpuChoice(m, level, rnd, level === 'hard' || level === 'expert' ? { sims: 24, ms: 1e9, maxSteps: 400, turns: 2 } : undefined))
  }
  OPP_LINES[kind] = kept
  if (m.s.winner == null) continue
  done++
  if (m.s.winner === seatA) wins++
}
console.log(`${kind} ${process.argv[3]}: ${wins} of ${done} (${((wins / done) * 100).toFixed(0)}%), ${pairs.length} deck pairs, seed ${seed0}`)

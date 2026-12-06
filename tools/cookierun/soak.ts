// Plays many CookieRun matches with random choices to shake out crashes and rule breaks.
// Run: npx tsx tools/cookierun/soak.ts [games]
import { Match, type Side } from '../../src/sim/cr/engine.js'
import { PRACTICE } from '../../src/sim/cr/decks.js'
const games = Number(process.argv[2] || 200)
let seed = 12345
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
const stats = { done: 0, stuck: 0, turns: 0, steps: 0, wins: [0, 0], reasons: new Map<string, number>(), kinds: new Map<string, number>() }
for (const d of PRACTICE) console.log(d.name, d.ids.length)
for (let g = 0; g < games; g++) {
  const a = PRACTICE[g % 5], b = PRACTICE[(g * 3 + 1) % 5]
  const m = new Match({ seed: g + 1, decks: [a.ids, b.ids], names: ['A', 'B'] })
  let steps = 0
  while (m.req && steps < 5000) {
    const kind = m.req.kind
    stats.kinds.set(kind, (stats.kinds.get(kind) || 0) + 1)
    // Random, but not ending the turn at once every time.
    let i = Math.floor(rnd() * m.req.opts.length)
    if (kind === 'main' && m.req.opts[i].t === 'end' && m.req.opts.length > 1 && rnd() < 0.7) i = Math.floor(rnd() * (m.req.opts.length - 1))
    m.answer(i)
    steps++
    // Card count must never change: 60 each.
    for (const p of [0, 1] as Side[]) {
      const P = m.P(p)
      const n = P.deck.length + P.hand.length + P.trash.length + P.brk.length + P.support.length + (P.stage ? 1 : 0) + P.battle.reduce((s, c) => s + (c ? 1 + c.hp.length : 0), 0)
      if (n !== 60 && m.req?.kind === 'main') throw new Error(`game ${g}: player ${p} has ${n} cards after "${m.log[m.log.length - 1]?.text}"`)
    }
  }
  stats.steps += steps
  stats.turns += m.s.turn
  if (m.s.winner == null) stats.stuck++
  else { stats.done++; stats.wins[m.s.winner === m.s.first ? 0 : 1]++; const r = m.s.reason.replace(/^\w+('s)? /, '').replace(/\d+/g, 'N'); stats.reasons.set(r, (stats.reasons.get(r) || 0) + 1) }
  // A replay from the answers must end the same way.
  const r = Match.replay(m.setup, m.answers)
  if (r.s.winner !== m.s.winner || r.log.length !== m.log.length) throw new Error(`game ${g}: replay differs`)
}
console.log(`${stats.done} finished, ${stats.stuck} cut off, ${(stats.turns / games).toFixed(1)} turns and ${(stats.steps / games).toFixed(0)} choices a game`)
console.log('first player wins', stats.wins[0], 'second', stats.wins[1])
console.log([...stats.reasons], [...stats.kinds])

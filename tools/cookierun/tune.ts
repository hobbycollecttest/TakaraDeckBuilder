// Tunes the habit weights (W in src/sim/cr/ai.ts) one at a time by playing games against a fixed opponent.
// Run: npx tsx tools/cookierun/tune.ts <opponent, e.g. normal@old> <games per try> <rounds> <out.json> [--only=a,b]
import { writeFileSync } from 'node:fs'
import { W } from '../../src/sim/cr/ai.js'
import { DECKS, play } from './lab.js'
const [OPP, N, ROUNDS, OUT] = [process.argv[2] || 'normal@old', Number(process.argv[3] || 3000), Number(process.argv[4] || 2), process.argv[5] || 'tuned.json']
const only = process.argv.find((a) => a.startsWith('--only='))?.slice(7).split(',')
const [lv, old] = OPP.split('@')
const A = { level: 'normal' as const, old: false, sims: 0 }, B = { level: lv as 'normal', old: old === 'old', sims: 0 }
const rate = (seed: number) => { let w = 0, n = 0; for (let g = 0; n < N; g++) for (const swap of [false, true]) { const r = play(A, B, g % DECKS.length, (Math.floor(g / DECKS.length) + g * 3 + 1) % DECKS.length, seed * 100000 + g, swap); if (r.win != null) { n++; if (r.win) w++ } } return (w / n) * 100 }
const INT = new Set(['supMax'])
let best = rate(1)
console.log(`start ${best.toFixed(1)}%  ${JSON.stringify(W)}`)
for (let round = 0; round < ROUNDS; round++) {
  for (const k of Object.keys(W)) {
    if (only && !only.includes(k)) continue
    const v0 = W[k]
    const tries = INT.has(k) ? [v0 - 1, v0 + 1] : v0 === 0 ? [0.5, 2] : [v0 * (round ? 0.75 : 0.5), v0 * (round ? 1.35 : 1.8)]
    let top = v0, topRate = best
    for (const v of tries) { W[k] = v; const r = rate(1); if (r > topRate + 0.6) { topRate = r; top = v } }
    // A second set of games must agree before a change is kept.
    if (top !== v0) { W[k] = v0; const before = rate(2 + round); W[k] = top; const after = rate(2 + round); if (after > before + 0.3) { best = topRate; console.log(`round ${round + 1}: ${k} ${v0} -> ${+top.toFixed(3)}  (${topRate.toFixed(1)}%, second set ${before.toFixed(1)} -> ${after.toFixed(1)})`) } else { top = v0 } }
    W[k] = top
    writeFileSync(OUT, JSON.stringify(W))
  }
}
console.log(`end ${best.toFixed(1)}%  ${JSON.stringify(W)}`)

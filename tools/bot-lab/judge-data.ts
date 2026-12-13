// Self-play data for the HORO-BEAT position judge (see judge() in src/sim/ai.ts): at the start of every round, the board read from each
// player's side (judgeFeatures) and whether that player went on to win. Run: npx tsx tools/bot-lab/judge-data.ts <games> [deck files...] > data.csv
// --level=expert:sims=60 plays the games at that level instead of Normal (2026-12-11: the judge retrained on Expert's own games); --seed=N another batch.
// then: python3 tools/bot-lab/judge-fit.py data.csv
import { Match } from '../../src/sim/engine.js'
import { cpuChoice, judgeFeatures } from '../../src/sim/ai.js'
import { rng } from '../../src/sim/shared.js'
import { decksFor, seat } from './lab.js'
const N = Number(process.argv[2] || 1000)
const flag = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3)
const who = seat(flag('level') ?? 'normal', 'horobeat')
const seed0 = Number(flag('seed') ?? 0) * 1000003
const decks = decksFor('horobeat', process.argv.slice(3).filter((a) => !a.startsWith('--')))
for (let g = 0; g < N; g++) {
  const d1 = decks[g % decks.length], d2 = decks[(g * 7 + 3) % decks.length]
  const m = new Match({ seed: 900000 + seed0 + g, decks: [d1.ids, d2.ids], names: ['A', 'B'] } as never)
  const r = rng(77 + seed0 + g)
  const rows: number[][][] = [[], []]
  let round = -1, steps = 0
  while (m.req && steps++ < 5000) {
    if (m.s.round !== round && m.s.round >= 1) { round = m.s.round; for (const p of [0, 1] as const) rows[p].push(judgeFeatures(m, p)) }
    m.answer(cpuChoice(m, who.level, r, who.effort))
  }
  if (m.s.winner == null) continue
  for (const p of [0, 1] as const) for (const f of rows[p]) console.log([...f, m.s.winner === p ? 1 : 0].join(','))
  if (process.env.PROGRESS && g % 50 === 0) console.error(g)
}

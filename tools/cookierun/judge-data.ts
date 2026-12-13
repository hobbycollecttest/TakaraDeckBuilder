// Self-play data for the CookieRun position judge (judge() in src/sim/cr/ai.ts): at the start of every turn, the board read from each player's side
// (judgeFeatures) and whether that player went on to win. The eight test decks and the official starter decks, every pairing.
// Run: npx tsx tools/cookierun/judge-data.ts <games> [--level=expert --sims=40 --seed=N] > data.csv
// then: python3 tools/bot-lab/judge-fit.py data.csv 32 --out=src/sim/cr/judge-net.ts
import { Match } from '../../src/sim/cr/engine.js'
import { cpuChoice, judgeFeatures } from '../../src/sim/cr/ai.js'
import { rng, EFFORT, type Level } from '../../src/sim/cr/search.js'
import { DECKS as TEST } from './lab.js'
import { STARTERS } from '../../src/sim/cr/decks.js'
const DECKS = [...TEST, ...STARTERS.filter((s) => !s.error).map((s) => ({ name: s.name, ids: s.ids, extra: s.extra }))]
const flag = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3)
const N = Number(process.argv[2] || 1000)
const level = (flag('level') ?? 'normal') as Level
const effort = level === 'normal' ? undefined : { ...EFFORT[level]!, ms: 1e9, sims: Number(flag('sims') ?? 40), turns: Number(flag('judge') ?? 0) }
const seed0 = Number(flag('seed') ?? 0) * 1000003
for (let g = 0; g < N; g++) {
  const d1 = DECKS[g % DECKS.length], d2 = DECKS[(g * 7 + 3) % DECKS.length]
  const m = new Match({ seed: 700000 + seed0 + g, decks: [d1.ids, d2.ids], extras: [d1.extra, d2.extra], names: ['0', '1'], manualPay: [true, true] })
  const r = rng(91 + seed0 + g)
  const rows: number[][][] = [[], []]
  let turn = -1, steps = 0
  try {
    while (m.req && steps++ < 4000) {
      if (m.s.turn !== turn && m.s.turn >= 1) { turn = m.s.turn; for (const p of [0, 1] as const) rows[p].push(judgeFeatures(m, p)) }
      m.answer(cpuChoice(m, level, r, effort))
    }
  } catch { continue }
  if (m.s.winner == null) continue
  for (const p of [0, 1] as const) for (const f of rows[p]) console.log([...f, m.s.winner === p ? 1 : 0].join(','))
  if (process.env.PROGRESS && g % 50 === 0) console.error(g)
}

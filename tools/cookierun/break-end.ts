// Where the losing side's break area ends (Jeff, 2026-12-15: "reaching exactly 10 with the Cookies on board is just bad, the best way to play
// CookieRun is to reach break 11 or 12": LV.1 Cookies faint first, so the last faint goes past 10). Counts the loser's final break area level.
// Run: npx tsx tools/cookierun/break-end.ts records <records.json...>    (Jeff's recorded games: his own losses and the bot's)
//      npx tsx tools/cookierun/break-end.ts <games> <normal|hard|expert> [--sims=N] [--seed=N]
import { readFileSync } from 'node:fs'
import { Match, type Setup } from '../../src/sim/cr/engine.js'
import { cpuChoice, W } from '../../src/sim/cr/ai.js'
import { rng, type Level } from '../../src/sim/cr/search.js'
import { DECKS } from './lab.js'
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3)
for (const kv of (arg('w') ?? '').split(',').filter(Boolean)) { const [k, v] = kv.split(':'); if (!(k in W)) throw new Error(`no weight ${k}`); W[k] = Number(v) }
const tally = new Map<string, number>()
const add = (k: string) => tally.set(k, (tally.get(k) ?? 0) + 1)
const lv = (m: Match) => {
  if (m.s.winner != null && process.argv.includes('--why')) {
    const q = (1 - m.s.winner) as 0 | 1, B = m.P(q).brk, last = B[B.length - 1]
    const l = m.breakLv(q), ll = last != null ? (m.def(last).lv ?? 1) : 0
    if (l >= 10) return `${l - ll}+LV.${ll}`
  } const l = m.s.winner == null ? -1 : m.breakLv((1 - m.s.winner) as 0 | 1); return l >= 12 ? '12+' : l >= 10 ? String(l) : 'other end' }
if (process.argv[2] === 'records') {
  for (const f of process.argv.slice(3).filter((a) => !a.startsWith('--'))) {
    const rows = JSON.parse(readFileSync(f, 'utf8')) as { match: { setup: Setup; answers: number[]; me?: number; winner?: number } }[]
    for (const r of rows) {
      try {
        const m = Match.replay(r.match.setup, r.match.answers)
        if (m.s.winner == null) continue
        if (r.match.winner != null && r.match.winner !== m.s.winner) { add('replay ends differently'); continue }
        add(`${m.s.winner === r.match.me ? 'bot lost' : 'Jeff lost'} at ${lv(m)}`)
      } catch { add('replay failed') }
    }
  }
} else {
  const games = Number(process.argv[2] || 100), level = (process.argv[3] || 'normal') as Level, sims = Number(arg('sims') ?? 24), seed0 = Number(arg('seed') ?? 1)
  for (let g = 0; g < games; g++) {
    const d1 = g % DECKS.length, d2 = (Math.floor(g / DECKS.length) + g * 3 + 1) % DECKS.length
    const m = new Match({ seed: seed0 * 100000 + g, decks: [DECKS[d1].ids, DECKS[d2].ids], extras: [DECKS[d1].extra, DECKS[d2].extra], names: ['0', '1'], manualPay: [true, true] })
    const rnd = rng(seed0 * 31 + g * 7)
    let steps = 0
    while (m.req && steps++ < 4000) m.answer(cpuChoice(m, level, rnd, level === 'normal' ? undefined : { sims, ms: 1e9, maxSteps: 400, turns: 2 }))
    if (m.s.winner != null) add(`lost at ${lv(m)}`)
  }
}
console.log([...tally].sort().map(([k, n]) => `${k}: ${n}`).join('\n'))

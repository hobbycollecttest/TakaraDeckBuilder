// Where does the Normal habit lose the most? In Normal against Normal games on the test decks, some decisions are stopped
// and every option is played out many times. The option that looks best on one half of the sample games is then measured
// on the other half against what the habit chose ("regret", in win chance; fair on average because of the split).
// Run: npx tsx tools/cookierun/regret.ts <games> <seed> <out.json> [chance of stopping at a decision, default 0.12] [sample games per option, default 40]
import { writeFileSync } from 'node:fs'
import { Match } from '../../src/sim/cr/engine.js'
import { habit, searchGame } from '../../src/sim/cr/ai.js'
import { rng } from '../../src/sim/cr/search.js'
import { DECKS } from './lab.js'
const [N, SEED, OUT] = [Number(process.argv[2] || 20), Number(process.argv[3] || 1), process.argv[4] || 'regret.json']
const P = Number(process.argv[5] || 0.12), K = Number(process.argv[6] || 40)
type Row = { kind: string; did: string; best: string; regret: number; deck: string; turn: number; text: string; opts: string[]; vals: number[] }
const rows: Row[] = []
const label = (m: Match, i: number) => { const o = m.req!.opts[i]; return o.t + (o.t === 'attack' || o.t === 'play' || o.t === 'item' || o.t === 'skill' || o.t === 'trap' ? '' : '') }
const t0 = Date.now()
for (let g = 0; g < N; g++) {
  const d1 = g % DECKS.length, d2 = (g * 3 + 1 + Math.floor(g / DECKS.length)) % DECKS.length
  const m = new Match({ seed: SEED * 100000 + g, decks: [DECKS[d1].ids, DECKS[d2].ids], extras: [DECKS[d1].extra, DECKS[d2].extra], names: ['0', '1'], manualPay: [true, true] })
  const rnd = rng(SEED * 977 + g)
  let steps = 0
  while (m.req && steps++ < 4000) {
    const n = m.req.opts.length
    const mine = habit(m, 'normal', rnd)
    if (n > 1 && n <= 12 && m.req.kind !== 'mulligan' && rnd() < P) {
      const game = searchGame(m)
      const sum = [0, 1].map(() => new Array<number>(n).fill(0))
      for (let k = 0; k < K; k++) for (let c = 0; c < n; c++) {
        try {
          const w = game.copy(); game.hide(w, rng(SEED * 7919 + g * 31 + steps * 613 + k * 104729)); const luck = rng(k * 31337 + steps)
          game.answer(w, c)
          for (let s = 0; game.open(w) && s < 500; s++) game.answer(w, game.habit(w, luck))
          sum[k % 2][c] += game.result(w)
        } catch { sum[k % 2][c] += 0.5 }
      }
      const half = K / 2
      let best = 0
      for (let c = 1; c < n; c++) if (sum[0][c] > sum[0][best]) best = c
      const regret = (sum[1][best] - sum[1][mine]) / half
      const o = m.req.opts
      rows.push({ kind: m.req.kind, did: label(m, mine), best: label(m, best), regret, deck: DECKS[m.req.p ? d2 : d1].name, turn: m.s.turn, text: m.req.text.slice(0, 90), opts: o.map((x) => `${x.t}:${x.label}`.slice(0, 70)), vals: sum[0].map((v, c) => Math.round(((v + sum[1][c]) / K) * 100)) })
    }
    m.answer(mine)
  }
  if (g % 5 === 4) writeFileSync(OUT, JSON.stringify(rows))
}
writeFileSync(OUT, JSON.stringify(rows))
console.log(`${rows.length} decisions from ${N} games in ${((Date.now() - t0) / 1000).toFixed(0)}s`)

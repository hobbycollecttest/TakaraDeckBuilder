// Winning plays and losing plays for HORO-BEAT and Haikyu, the same as tools/cookierun/swing.ts (Jeff, 2026-12-08: "study the winners, study why the
// losers lose; score each card and then score each play; don't compare with more than 100 games").
// Every choice of BOTH players in a recorded game: each option is played out in sample games (hidden cards re-dealt, both sides on the Normal habits,
// the same re-deal for every option). K sample games per option (default 30); a choice where the move made or the Normal move is 12 points or more
// below the best is measured again with 100. 100 is the most ever used for one comparison.
// Run: npx tsx tools/bot-lab/swing.ts <horobeat|haikyu> <records.json> <ids,comma|all> [K] > out.jsonl     then: python3 tools/cookierun/swing-sum.py out.jsonl
import { readFileSync } from 'node:fs'
import { Match } from '../../src/sim/engine.js'
import { HQ } from '../../src/sim/hq/engine.js'
import { cpuChoice as hbChoice, searchGame as hbGame } from '../../src/sim/ai.js'
import { cpuChoice as hqChoice, searchGame as hqGame } from '../../src/sim/hq/ai.js'
import { rng } from '../../src/sim/search.js'

const game = process.argv[2]
const rows = JSON.parse(readFileSync(process.argv[3], 'utf8'))
const pick = process.argv[4] && process.argv[4] !== 'all' ? process.argv[4].split(',').map(Number) : null
const K = Math.min(100, Number(process.argv[5] || 30))
const CONFIRM = 100, GAP = 0.12
const HQG = game === 'haikyu'

function values(m: any, k: number, seed: number): number[] {
  const n = m.req.opts.length
  const sg: any = HQG ? hqGame(m) : hbGame(m)
  const sum = new Array<number>(n).fill(0)
  for (let j = 0; j < k; j++) for (let c = 0; c < n; c++) {
    try {
      const x = sg.copy(); sg.hide(x, rng(seed + j * 7919)); const luck = rng(seed + j * 104729 + 7)
      sg.answer(x, c)
      for (let s = 0; sg.open(x) && s < 3000; s++) sg.answer(x, sg.habit(x, luck))
      sum[c] += sg.result(x)
    } catch { sum[c] += 0.5 }
  }
  return sum.map((v) => v / k)
}

for (const r of rows) {
  if (pick && !pick.includes(r.id)) continue
  if (/online/.test(r.note ?? '')) continue
  const me = r.match.me ?? 0
  const m: any = HQG ? new HQ(r.match.setup) : new Match(r.match.setup)
  for (const a of r.match.answers as number[]) {
    const q = m.req
    if (!q) break
    const n = q.opts.length
    if (n > 1 && n <= 14 && q.kind !== 'pay' && q.kind !== 'mulligan' && a >= 0 && a < n) {
      const name = (u: number) => (HQG ? m.name(u) : m.def(u).name)
      const label = (o: any) => `${o.t} ${o.uid != null ? name(o.uid) : o.label ?? ''}${o.line != null ? ` @${o.line}` : ''}${o.area ? ` @${o.area}` : ''}`.trim()
      let bot = -1
      try { bot = (HQG ? hqChoice : hbChoice)(m, 'normal', rng(7)) } catch { bot = -1 }
      const seed = r.id * 1000003 + m.answers.length * 131
      let vals = values(m, K, seed), k = K
      const b = vals.indexOf(Math.max(...vals))
      if (vals[b] - vals[a] >= GAP || (bot >= 0 && vals[b] - vals[bot] >= GAP)) { vals = values(m, CONFIRM, seed + 77); k = CONFIRM }
      console.log(JSON.stringify({
        g: r.id, seat: q.p, who: q.p === me ? 'jeff' : 'cpu', level: r.match.level, won: r.match.winner == null ? null : q.p === r.match.winner,
        plan: game, turn: m.s.round ?? m.s.turn, own: true, kind: q.kind, text: (q.text || '').slice(0, 90), k,
        opts: q.opts.map(label), cards: q.opts.map((o: any) => (o.uid != null ? name(o.uid) : null)),
        vals: vals.map((v) => Math.round(v * 1000) / 1000), did: a, bot,
      }))
    }
    m.answer(a)
  }
}

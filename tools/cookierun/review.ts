// Reviews one recorded game: at every choice a player really made, each option is played out many times (hidden cards re-dealt, the bot's habits
// playing the rest) and the choice is compared with the best-looking one. Shows the choices that cost the most win chance, for the loser and the winner.
// Run: npx tsx tools/cookierun/review.ts <records.json> <game id> [sample games per option, default 60]
import { readFileSync } from 'node:fs'
import { Match, type Setup, type Side } from '../../src/sim/cr/engine.js'
import { searchGame } from '../../src/sim/cr/ai.js'
import { rng } from '../../src/sim/cr/search.js'
const rows = JSON.parse(readFileSync(process.argv[2], 'utf8')) as { id: number; match: { setup: Setup; answers: number[] } }[]
const r = rows.find((x) => x.id === Number(process.argv[3]))!
const K = Number(process.argv[4] || 60)
const full = Match.replay(r.match.setup, r.match.answers)
const w = full.s.winner as Side
const m = new Match(r.match.setup)
const out: { who: string; turn: number; kind: string; did: string; best: string; loss: number; vals: string }[] = []
for (const a of r.match.answers) {
  const q = m.req
  if (!q) break
  const n = q.opts.length
  if (n > 1 && n <= 14 && q.kind !== 'mulligan' && q.kind !== 'pay') {
    const game = searchGame(m)
    const sum = new Array<number>(n).fill(0)
    for (let k = 0; k < K; k++) for (let c = 0; c < n; c++) {
      try { const x = game.copy(); game.hide(x, rng(k * 7919 + m.answers.length * 31)); const luck = rng(k * 104729 + 7); game.answer(x, c); for (let s = 0; game.open(x) && s < 500; s++) game.answer(x, game.habit(x, luck)); sum[c] += game.result(x) } catch { sum[c] += 0.5 }
    }
    let best = 0
    for (let c = 1; c < n; c++) if (sum[c] > sum[best]) best = c
    out.push({ who: q.p === w ? 'WINNER' : 'loser', turn: m.s.turn, kind: q.kind, did: q.opts[a].label, best: q.opts[best].label, loss: (sum[best] - sum[a]) / K, vals: q.opts.map((o, c) => `${Math.round((sum[c] / K) * 100)} ${o.label}`).join(' | ') })
  }
  m.answer(a)
}
for (const who of ['loser', 'WINNER']) {
  const mine = out.filter((o) => o.who === who)
  console.log(`\n${who}: ${mine.length} choices looked at, ${mine.filter((o) => o.loss > 0.12).length} look like they cost more than 12 points of win chance`)
  for (const o of mine.filter((x) => x.loss > 0.12).sort((x, y) => y.loss - x.loss).slice(0, 12)) console.log(`  turn ${o.turn} [${o.kind}] did "${o.did}", best looked "${o.best}" (-${Math.round(o.loss * 100)})\n      ${o.vals.slice(0, 420)}`)
}

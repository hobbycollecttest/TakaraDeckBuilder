// Jeff's choices of one kind in recorded HORO-BEAT games, one line per choice: the features of every option and which one he took (2026-12-13).
// Run: npx tsx tools/bot-lab/learn/choice-data.ts <charge|main|battle> <records.json> [--all-games] > out.jsonl   then python3 tools/bot-lab/learn/fit.py out.jsonl
import { readFileSync } from 'node:fs'
import { Match } from '../../../src/sim/engine.js'
import { battleFeatures, chargeFeatures, mainFeatures } from '../../../src/sim/ai.js'
const kind = process.argv[2]
const feat = kind === 'main' ? mainFeatures : kind === 'battle' ? battleFeatures : chargeFeatures
const rows = JSON.parse(readFileSync(process.argv[3], 'utf8'))
const allGames = process.argv.includes('--all-games')
for (const r of rows) {
  const me = r.match.me ?? 0
  const won = r.match.winner === me
  if (!allGames && !won) continue
  const m = new Match(r.match.setup)
  for (const a of r.match.answers) {
    const q = m.req
    if (!q) break
    if (q.p === me && q.kind === kind && q.opts.length > 1 && a >= 0 && a < q.opts.length) {
      console.log(JSON.stringify({ g: r.id, won, level: r.match.level, pick: a, x: q.opts.map((_, i) => feat(m, i)) }))
    }
    try { m.answer(a) } catch { break }
  }
}

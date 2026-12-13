// Shadow test for HORO-BEAT and Haikyu, the same idea as tools/cookierun/shadow.ts: at every choice the player really made in a recorded game
// they won, ask the Normal bot what it would do in that exact position and count how often it does the same. Jeff's baseline (2026-12-06): the player, not another bot.
// Run: npx tsx tools/bot-lab/shadow.ts <horobeat|haikyu> <records.json> [ids,comma|all] [--all-games] [--w=k:v,...] [--level=hard|expert]   then: python3 tools/cookierun/shadow-sum.py <output>
// --all-games also counts the player's choices in games they lost. A record replays only on the engine it was played on: run from a checkout of that commit if it stops early (see `ok` below).
import { readFileSync } from 'node:fs'
import { Match } from '../../src/sim/engine.js'
import { HQ } from '../../src/sim/hq/engine.js'
import { cpuChoice as hbChoice, WEIGHTS as HBW } from '../../src/sim/ai.js'
import { cpuChoice as hqChoice, WEIGHTS as HQW } from '../../src/sim/hq/ai.js'
import { EFFORT as HBE } from '../../src/sim/search.js'
import { EFFORT as HQE } from '../../src/sim/hq/search.js'
import { rng, type Level } from '../../src/sim/shared.js'
// --level=hard or --level=expert asks that level (with its live thinking time) instead of the Normal habits.
// --noclock gives it its full number of sample games with no time limit: the run then repeats and does not depend on how busy the machine is.
const level = (process.argv.find((a) => a.startsWith('--level='))?.slice(8) ?? 'normal') as Level
const game = process.argv[2]
// Each game's own budgets (its own search.ts).
const EFFORT = game === 'haikyu' ? HQE : HBE
const effort = EFFORT[level] && process.argv.includes('--noclock') ? { ...EFFORT[level]!, ms: 1e9 } : EFFORT[level]
const W: Record<string, number> = game === 'haikyu' ? HQW : HBW
for (const kv of process.argv.find((a) => a.startsWith('--w='))?.slice(4).split(',') ?? []) { const [k, v] = kv.split(':'); W[k] = Number(v) }
const rows = JSON.parse(readFileSync(process.argv[3], 'utf8'))
const pick = process.argv[4] && !process.argv[4].startsWith('--') && process.argv[4] !== 'all' ? process.argv[4].split(',').map(Number) : null
const allGames = process.argv.includes('--all-games')
for (const r of rows) {
  if (pick && !pick.includes(r.id)) continue
  const me = r.match.me ?? 0
  if (!allGames && r.match.winner !== me) continue
  const m: any = game === 'haikyu' ? new HQ(r.match.setup) : new Match(r.match.setup)
  const choose = game === 'haikyu' ? hqChoice : hbChoice
  let n = 0, ok = true
  for (const a of r.match.answers) {
    const q = m.req
    if (!q) { ok = false; break }
    if (a < 0 || a >= q.opts.length) { m.answer(a); n++; continue }
    if (q.p === me && q.opts.length > 1 && q.kind !== 'mulligan' && q.kind !== 'pay') {
      let b = -1
      try { b = choose(m, level, rng(7), level === 'normal' ? undefined : effort) } catch { b = -1 }
      const label = (i: number) => (i < 0 ? 'error' : `${q.opts[i].t} ${q.opts[i].uid != null ? m.def(q.opts[i].uid).name : q.opts[i].label}${q.opts[i].line != null ? ` @${q.opts[i].line}` : ''}${q.opts[i].area ? ` @${q.opts[i].area}` : ''}`)
      const same = b === a || (b >= 0 && label(b) === label(a))
      console.log(JSON.stringify({ g: r.id, turn: m.s.round ?? m.s.turn, kind: q.kind, jeff: label(a), bot: label(b), same, won: r.match.winner === me, src: (q.text || '').slice(0, 60) }))
    }
    try { m.answer(a) } catch (e) { ok = false; break }
    n++
  }
  const winner = m.s.winner ?? m.s.over?.winner
  if (!ok || n !== r.match.answers.length) console.error(`game ${r.id}: replay stopped at answer ${n} of ${r.match.answers.length} (needs the engine it was played on)`)
  else if (winner != null && winner !== r.match.winner) console.error(`game ${r.id}: replays to a different winner (needs the engine it was played on)`)
}

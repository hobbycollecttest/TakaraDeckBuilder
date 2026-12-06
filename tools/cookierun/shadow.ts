// Shadow test: at every choice Jeff (the winner) really made in a recorded game, ask the bot what it would do in that exact position, with the same cards.
// The share of choices where the bot does the same is the score. This is the baseline Jeff asked for on 2026-12-06: the player, not another bot.
// A record only replays on the engine it was played on, so run it from a checkout of that commit with the current ai.ts and search.ts copied in:
//   npx tsx tools/cookierun/shadow.ts <records.json> <ids,comma> [--w=k:v,...] [--level=hard|expert[:sample games]]  > shadow_<commit>.jsonl      then: python3 tools/cookierun/shadow-sum.py shadow_*.jsonl
import { readFileSync } from 'node:fs'
import { Match } from '../../src/sim/cr/engine.js'
import { habit, cpuChoice, W } from '../../src/sim/cr/ai.js'
import { rng } from '../../src/sim/search.js'
for (const kv of process.argv.find((a) => a.startsWith('--w='))?.slice(4).split(',') ?? []) { const [k, v] = kv.split(':'); W[k] = Number(v) }
// --level=hard or expert: the level thinks (sample games on top of the habits), with a fixed number of sample games (300 for Hard, 600 for Expert, as on the site) and no clock, so a run repeats. Default: the Normal habits.
const [lvl, sims] = (process.argv.find((a) => a.startsWith('--level='))?.slice(8) ?? 'normal').split(':')
const think = lvl === 'hard' || lvl === 'expert' ? { sims: Number(sims || (lvl === 'expert' ? 600 : 300)), ms: 1e9, maxSteps: 400 } : null
const rows = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const ids = process.argv[3].split(',').map(Number)
for (const r of rows) {
  if (!ids.includes(r.id)) continue
  const me = r.match.winner ?? 0
  const m = new Match(r.match.setup)
  for (const a of r.match.answers) {
    const q = m.req
    if (!q) break
    if (q.p === me && q.opts.length > 1 && q.kind !== 'pay' && q.kind !== 'mulligan') {
      const nm = (o: any) => (o.t === 'attack' ? `attack with ${m.def(o.uid).name}` : o.uid != null ? `${o.t} ${m.def(o.uid).name}` : `${o.t} ${o.label}`)
      let b = 0
      try { b = think ? cpuChoice(m, lvl as any, rng(7), think) : habit(m, 'normal', rng(7)) } catch { b = -1 }
      const same = b >= 0 && (b === a || (nm(q.opts[b]) === nm(q.opts[a]) && q.opts[b].t !== 'attack') || (q.opts[b].t === 'attack' && q.opts[a].t === 'attack' && q.opts[b].uid === q.opts[a].uid))
      console.log(JSON.stringify({ g: r.id, turn: m.s.turn, own: m.s.active === me, kind: q.kind, jeff: nm(q.opts[a]), bot: b < 0 ? 'error' : nm(q.opts[b]), same, src: (q.text || '').split(':')[0].slice(0, 40) }))
    }
    m.answer(a)
  }
}

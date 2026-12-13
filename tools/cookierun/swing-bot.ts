// Re-asks the CURRENT Normal rules at every position scored by swing.ts (CookieRun) or tools/bot-lab/swing.ts (horobeat, haikyu), and rewrites the
// "bot" field, so a rule change is judged in seconds against the win chances already measured (no new sample games).
// Run: npx tsx tools/cookierun/swing-bot.ts <cookierun|horobeat|haikyu> <out dir> <swing jsonl files...> [--w=k:v,...] [--level=hard|expert --sims=N]
// With --level the level is asked (with N sample games a move, no clock) only where the choice matters (best and worst option 12 points or more apart); elsewhere "bot" is left out (-1).
//      then: python3 tools/cookierun/swing-sum.py <out dir>/*.jsonl
// The records are found in tools/cookierun/records and tools/bot-lab/records by id.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename } from 'node:path'
import { Match as CR } from '../../src/sim/cr/engine.js'
import { Match as HB } from '../../src/sim/engine.js'
import { HQ } from '../../src/sim/hq/engine.js'
import { habit as crHabit, W as CRW } from '../../src/sim/cr/ai.js'
import { cpuChoice as hbChoice, WEIGHTS as HBW } from '../../src/sim/ai.js'
import { cpuChoice as hqChoice, WEIGHTS as HQW } from '../../src/sim/hq/ai.js'
import { EFFORT as CRE } from '../../src/sim/cr/search.js'
import { EFFORT as HBE } from '../../src/sim/search.js'
import { EFFORT as HQE } from '../../src/sim/hq/search.js'
import { rng, type Level } from '../../src/sim/shared.js'
import { cpuChoice as crChoice } from '../../src/sim/cr/ai.js'
const level = (process.argv.find((a) => a.startsWith('--level='))?.slice(8) ?? 'normal') as Level
const sims = Number(process.argv.find((a) => a.startsWith('--sims='))?.slice(7) ?? 0)
const turns = Number(process.argv.find((a) => a.startsWith('--turns='))?.slice(8) ?? -1)
// Each game's own budgets (its own search.ts).
const EFFORT = { cookierun: CRE, haikyu: HQE }[process.argv[2]] ?? HBE
const effort = level === 'normal' ? undefined : { ...EFFORT[level]!, ms: 1e9, ...(sims ? { sims } : {}), ...(turns >= 0 ? { turns } : {}) }

const [game, out, ...rest] = process.argv.slice(2)
const files = rest.filter((a) => !a.startsWith('--'))
const W: Record<string, number> = game === 'cookierun' ? CRW : game === 'haikyu' ? HQW : HBW
for (const kv of process.argv.find((a) => a.startsWith('--w='))?.slice(4).split(',') ?? []) { const [k, v] = kv.split(':'); if (!(k in W)) throw new Error(`no weight ${k}`); W[k] = Number(v) }
const recs = new Map<number, any>()
for (const d of ['../cookierun/records/', '../bot-lab/records/'].map((p) => new URL(p, import.meta.url)))
  for (const f of readdirSync(d)) if (f.endsWith('.json') && !f.startsWith('reviews') && (game === 'cookierun' ? d.pathname.includes('cookierun') : f.startsWith(game))) for (const r of JSON.parse(readFileSync(new URL(f, d), 'utf8'))) recs.set(r.id, r)
const ask = (m: any) => level === 'normal'
  ? (game === 'cookierun' ? crHabit(m, 'normal', rng(7)) : game === 'haikyu' ? hqChoice(m, 'normal', rng(7)) : hbChoice(m, 'normal', rng(7)))
  : (game === 'cookierun' ? crChoice : game === 'haikyu' ? hqChoice : hbChoice)(m, level, rng(7), effort)
for (const f of files) {
  const ev = readFileSync(f, 'utf8').split('\n').filter((l) => l.startsWith('{')).map((l) => JSON.parse(l))
  const byGame = new Map<number, any[]>()
  for (const e of ev) { if (!byGame.has(e.g)) byGame.set(e.g, []); byGame.get(e.g)!.push(e) }
  for (const [g, es] of byGame) {
    const r = recs.get(g)
    const m: any = game === 'cookierun' ? new CR(r.match.setup) : game === 'haikyu' ? new HQ(r.match.setup) : new HB(r.match.setup)
    let i = 0
    for (const a of r.match.answers) {
      const q = m.req
      if (!q || i >= es.length) break
      const n = q.opts.length
      if (n > 1 && n <= 14 && q.kind !== 'pay' && (game === 'cookierun' || q.kind !== 'mulligan') && a >= 0 && a < n) {
        const matters = Math.max(...es[i].vals) - Math.min(...es[i].vals) >= 0.12
        try { es[i].bot = level === 'normal' || matters ? ask(m) : -1 } catch (err) { es[i].bot = -1; if (process.env.SWING_DEBUG) console.error(g, i, String((err as Error)?.stack ?? err).slice(0, 400)) }
        // CookieRun attacks are named with their target, so two attacks of the same Cookie are told apart.
        if (game === 'cookierun') es[i].opts = q.opts.map((o: any) => (o.t === 'attack' ? `attack with ${m.def(o.uid).name}${o.target != null ? ` on ${m.def(o.target).name}` : ''}` : o.uid != null ? `${o.t} ${m.def(o.uid).name}` : `${o.t} ${o.label ?? ''}`.trim()))
        i++
      }
      m.answer(a)
    }
  }
  writeFileSync(`${out}/${basename(f)}`, ev.map((e) => JSON.stringify(e)).join('\n') + '\n')
}

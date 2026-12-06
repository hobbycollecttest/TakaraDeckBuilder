// Groups the untaught cards by the sentence that is not understood, so one new rule can teach many cards.
// Run: npx tsx tools/cookierun/why.ts [start] [how many]
import raw from '../../src/cookierun.json' with { type: 'json' }
import usage from './usage.json' with { type: 'json' }
import { rules } from '../../src/sim/cr/engine.js'
const U = usage as Record<string, number>
const done = new Set<string>()
const seen = new Map<string, { n: number; ids: string[] }>()
for (const c of raw as any[]) {
  if (done.has(c.no)) continue; done.add(c.no)
  const r = rules(c.id)
  if (r.ok) continue
  for (const w of r.why) { const k = w.replace(/\d+/g, '#').slice(0, 200); const e = seen.get(k) || { n: 0, ids: [] }; e.n += 1 + (U[c.no] || 0) / 200; e.ids.push(c.no); seen.set(k, e) }
}
const a = [...seen.entries()].sort((x, y) => y[1].n - x[1].n)
const from = Number(process.argv[2] || 0)
for (const [k, e] of a.slice(from, from + Number(process.argv[3] || 60))) console.log(Math.round(e.n), e.ids.length, e.ids.slice(0, 2).join(','), '|', k)
console.log(a.length, 'different sentences')

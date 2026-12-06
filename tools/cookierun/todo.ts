// Which untaught cards matter most: ranked by how much players use them on the official site.
// Run: npx tsx tools/cookierun/todo.ts [how many]
import raw from '../../src/cookierun.json' with { type: 'json' }
import usage from './usage.json' with { type: 'json' }
import { rules } from '../../src/sim/cr/engine.js'
const U = usage as Record<string, number>
const seen = new Set<string>(); let all = 0, got = 0
const rows: [number, string][] = []
for (const c of raw as any[]) { if (seen.has(c.no)) continue; seen.add(c.no); const n = U[c.no] || 0; all += n; const r = rules(c.id); if (r.ok) got += n; else if (n) rows.push([n, `${c.no} ${c.name}: ${r.why.join(' | ').slice(0, 150)}`]) }
console.log(`Weighted by use, ${(got / all * 100).toFixed(1)}% of the cards players actually use are taught.`)
for (const [n, t] of rows.sort((a, b) => b[0] - a[0]).slice(0, Number(process.argv[2] || 40))) console.log(n, t)

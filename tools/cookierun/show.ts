// Prints the full text of cards and why they are not taught. Run: npx tsx tools/cookierun/show.ts BS6-034 BS8-074
import raw from '../../src/cookierun.json' with { type: 'json' }
import { rules } from '../../src/sim/cr/engine.js'
const done = new Set<string>()
for (const c of raw as any[]) {
  if (!process.argv.includes(c.no) || done.has(c.no)) continue; done.add(c.no)
  const r = rules(c.id)
  console.log(`## ${c.no} ${c.name} | ${c.type} ${c.color || ''} LV.${c.level ?? ''} HP ${c.hp ?? ''}\n${c.text}\n=> ${r.ok ? 'taught' : r.why.join(' | ')}\n`)
}

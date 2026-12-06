// Lists the card numbers the simulator can play. Run: npx tsx tools/cookierun/taught.ts > list.txt
import raw from '../../src/cookierun.json' with { type: 'json' }
import { rules } from '../../src/sim/cr/engine.js'
const done = new Set<string>()
for (const c of raw as any[]) { if (done.has(c.no)) continue; done.add(c.no); if (rules(c.id).ok) console.log(c.no) }

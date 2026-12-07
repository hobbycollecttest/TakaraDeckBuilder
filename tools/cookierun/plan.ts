// The game plan the bot reads from each test deck's cards (src/sim/cr/plan.ts).
// Run: npx tsx tools/cookierun/plan.ts [deck name part]
import { readDeck } from '../../src/sim/cr/plan.js'
import { DECKS } from './lab.js'
const want = process.argv[2]?.toLowerCase()
for (const d of DECKS) {
  if (want && !d.name.toLowerCase().includes(want)) continue
  const p = readDeck([...d.ids, ...d.extra])
  console.log(`${d.name}: ${p.name}`)
  for (const l of p.lines) console.log(`  - ${l}`)
  console.log()
}

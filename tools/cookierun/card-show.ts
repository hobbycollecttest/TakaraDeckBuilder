// Prints each card's text next to what the game compiled from it, for reading cards against their effects. Run: npx tsx tools/cookierun/card-show.ts BS12-042 P-121 ...  (ALL=1 also shows cards with only an attack)
import { readFileSync } from 'node:fs'
import { compile } from '../../src/sim/cr/text.js'
const cs = JSON.parse(readFileSync('src/cookierun.json', 'utf8'))
const strip = (o: any) => JSON.stringify(o, (k, v) => (k === 'text' || k === 'ok' || k === 'why' || (Array.isArray(v) && v.length === 0) || v === null || v === false && k !== 'rested' ? undefined : v))
for (const no of process.argv.slice(2)) { const c = cs.find((x: any) => x.no === no && !x.alt); const r = compile(c.type, c.text)
  const lines = c.text.split('\n').filter((l: string) => !/^<(\[[A-Z]\])+>[^<>]*\d+\s*$/.test(l))
  if (lines.length <= 1 && !r.flip && !r.blocker && !process.env.ALL) continue
  console.log(`\n### ${c.no} ${c.name} (${c.type} ${c.color} LV${c.lv} HP${c.hp})\n${c.text}\n-> ${strip(r)}`) }

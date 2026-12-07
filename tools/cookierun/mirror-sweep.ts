// For each deck, every candidate line against the bot's default line, in mirror matches (mirror.ts). Prints one JSON line per test.
// Run: npx tsx tools/cookierun/mirror-sweep.ts <games> <deck index,...> <line;line;...>    a line is k:v,k:v
import { mirror } from './mirror.js'
import { DECKS } from './lab.js'
const N = Number(process.argv[2]), decks = process.argv[3].split(',').map(Number), lines = process.argv[4].split(';')
for (const d of decks) for (const l of lines) {
  const a = Object.fromEntries(l.split(',').map((kv) => { const [k, v] = kv.split(':'); return [k, Number(v)] }))
  const r = mirror(d, N, a, {})
  console.log(JSON.stringify({ deck: DECKS[d].name, line: l, pct: Math.round(r.pct * 10) / 10, margin: Math.round(r.margin * 10) / 10 }))
}

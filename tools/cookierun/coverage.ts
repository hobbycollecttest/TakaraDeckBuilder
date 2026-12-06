// How many CookieRun cards the simulator can read. Run: npx tsx tools/cookierun/coverage.ts [n]
import raw from '../../src/cookierun.json' with { type: 'json' }
import { compile } from '../../src/sim/cr/text.js'
type C = { id: string; no: string; name: string; type: string; set: string; text: string }
const seen = new Map<string, C>()
for (const c of raw as C[]) if (!seen.has(c.no + c.name)) seen.set(c.no + c.name, c)
const cards = [...seen.values()]
const bySet = new Map<string, [number, number]>()
const why = new Map<string, number>()
let ok = 0
for (const c of cards) {
  const r = compile(c.type, c.text)
  const k = /^Starter|Flames|Tree of|Guardian|Seas of|Glorious|Timeline/.test(c.set) ? 'Starter decks' : c.set
  const s = bySet.get(k) || [0, 0]
  s[1]++
  if (r.ok) { ok++; s[0]++ }
  bySet.set(k, s)
  for (const w of r.why) { const t = w.replace(/\d+/g, 'N').replace(/\[[RYGBPKN]\]/g, 'E'); why.set(t, (why.get(t) || 0) + 1) }
}
console.log(`${ok} of ${cards.length} cards (${Math.round((ok / cards.length) * 100)}%)`)
for (const [k, [a, b]] of bySet) console.log(`  ${k}: ${a}/${b}`)
const top = Number(process.argv[2] || 40)
for (const [w, n] of [...why].sort((a, b) => b[1] - a[1]).slice(0, top)) console.log(n, w.slice(0, 200))

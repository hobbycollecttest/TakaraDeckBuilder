// Writes the facts of every card (src/sim/cr/super/traits.ts) for learn.py: node facts.mjs <folder>
import { writeFileSync } from 'node:fs'
import { CARDS, facts, vocabulary } from '../../../src/sim/cr/super/traits.js'
import { REAL, grow, KEPT } from './decks.js'
const dir = process.argv[2], V = vocabulary(3), at = new Map(V.map((k, i) => [k, i])), out = new Float32Array(CARDS.length * V.length)
CARDS.forEach((c, i) => { for (const [k, v] of facts(c.id)) { const j = at.get(k); if (j != null) out[i * V.length + j] = v } })
writeFileSync(`${dir}/vocab.json`, JSON.stringify(V))
writeFileSync(`${dir}/facts.bin`, Buffer.from(out.buffer))
const seen = new Set<string>()
for (let i = 0; i < 3000; i++) { const d = grow(i); if (d.ids.length !== 60) console.log('short', i, d.ids.length); for (const x of [...d.ids, ...d.extra]) seen.add(x) }
console.log('cards', CARDS.length, 'facts', V.length, 'real decks', REAL.length, 'cards in own decks', seen.size, 'kept out', KEPT.size)
const d = grow(5), n = new Map<string, number>(); for (const x of d.ids) n.set(x, (n.get(x) || 0) + 1)
console.log([...n].map(([x, k]) => `${k} ${CARDS.find((c) => c.id === x)!.name} ${CARDS.find((c) => c.id === x)!.type}${CARDS.find((c) => c.id === x)!.lv}`).join(', '), d.extra.length)

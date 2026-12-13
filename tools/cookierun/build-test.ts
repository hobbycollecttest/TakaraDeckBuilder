// Do the card scores build better decks? The site's deck builder (src/games/cr-autofill.ts) fills a deck from one picked card, with the
// card scores and without them (AUTO.scores 0, the builder as it was). Each built deck then plays the 8 test decks
// (tools/bot-lab/decks/cookierun), both seats, Normal against Normal, the same seeds for both builders.
// Run: npx tsx tools/cookierun/build-test.ts [games per pairing and seat] [seed] [--show] [--part=k/n]
import { Match } from '../../src/sim/cr/engine.js'
import { cpuChoice } from '../../src/sim/cr/ai.js'
import { expandDeck } from '../../src/sim/cr/decks.js'
import { DEFS } from '../../src/sim/cr/engine.js'
import { DECKS } from './lab.js'
import { rng } from '../../src/sim/search.js'
import { fill, AUTO } from '../../src/games/cr-autofill.js'
import usage from './usage.json' with { type: 'json' }

const K = Number(process.argv[2] || 4), seed0 = Number(process.argv[3] || 1)
const MODES = (process.argv.find((a) => a.startsWith('--modes='))?.slice(8) || '0,1').split(',').map(Number)
const part = process.argv.find((a) => a.startsWith('--part='))?.slice(7).split('/').map(Number)
// The seeds: for each color, the 3 Cookies players run most (one card picked, 4 copies), the way a player starts a deck.
const first = new Map<string, string>()
for (const d of DEFS.values()) if (!first.has(d.no)) first.set(d.no, d.id)
const U = usage as Record<string, number>
const seeds: string[] = []
for (const color of ['Red', 'Yellow', 'Green', 'Blue', 'Purple']) {
  const list = [...first.values()].map((id) => DEFS.get(id)!).filter((d) => d.color === color && d.type === 'Cookie').sort((a, b) => (U[b.no] || 0) - (U[a.no] || 0))
  seeds.push(...list.slice(0, 3).map((d) => d.id))
}
const build = (seed: string, scores: number) => { AUTO.scores = scores; const r = fill({ [seed]: 4 }); return expandDeck(r.deck) }
function play(a: { ids: string[]; extra: string[] }, b: { ids: string[]; extra: string[] }, seed: number, swap: boolean) {
  const seatA = swap ? 1 : 0
  const m = new Match({ seed, decks: swap ? [b.ids, a.ids] : [a.ids, b.ids], extras: swap ? [b.extra, a.extra] : [a.extra, b.extra], names: ['0', '1'], manualPay: [true, true] })
  const rnd = rng(seed * 31 + (swap ? 7 : 0))
  let steps = 0
  while (m.req && steps++ < 4000) m.answer(cpuChoice(m, 'normal', rnd))
  return m.s.winner == null ? null : m.s.winner === seatA
}
const tot = MODES.map(() => [0, 0])
seeds.forEach((seed, si) => {
  if (part && si % part[1] !== part[0]) return
  const name = DEFS.get(seed)!.name
  const res: string[] = []
  MODES.forEach((sc, mi) => {
    const deck = build(seed, sc)
    if (deck.error) { res.push(`mode ${sc}: ${deck.error}`); return }
    if (process.argv.includes('--show')) {
      const c = new Map<string, number>(); for (const id of [...deck.ids, ...deck.extra]) { const d = DEFS.get(id)!; const k = `${d.no} ${d.name}`; c.set(k, (c.get(k) || 0) + 1) }
      console.log(`${name}, mode ${sc}: ` + [...c].map(([k, n]) => `${n} ${k}`).join(', '))
    }
    let w = 0, n = 0
    for (let o = 0; o < DECKS.length; o++) for (let g = 0; g < K; g++) for (const swap of [false, true]) {
      const r = play(deck, DECKS[o], seed0 * 100000 + si * 1000 + o * 50 + g, swap)
      if (r == null) continue
      n++; if (r) w++
    }
    tot[mi][0] += w; tot[mi][1] += n
    res.push(`mode ${sc} ${w}/${n} (${Math.round((100 * w) / n)}%)`)
  })
  console.log(`${DEFS.get(seed)!.no} ${name}: ${res.join(' | ')}`)
})
MODES.forEach((sc, mi) => console.log(`Mode ${sc}: ${tot[mi][0]} of ${tot[mi][1]} (${((100 * tot[mi][0]) / tot[mi][1]).toFixed(1)}%)`))

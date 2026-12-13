// How the bot plays one deck: which optional costs it pays, how its break area fills, how its games end.
// Run: npx tsx tools/cookierun/deck-probe.ts <deck name part> [games] [--w=k:v,...]   (the deck against all 8 test decks, both seats, Normal against the published Normal)
import { Match } from '../../src/sim/cr/engine.js'
import { cpuChoice, W } from '../../src/sim/cr/ai.js'
import { cpuChoice as pubChoice } from './ai-2026-12-06c.js'
import { DECKS } from './lab.js'
import { rng } from '../../src/sim/cr/search.js'
for (const kv of process.argv.find((a) => a.startsWith('--w='))?.slice(4).split(',') ?? []) { const [k, v] = kv.split(':'); W[k] = Number(v) }
const want = process.argv[2].toLowerCase(), N = Number(process.argv[3] || 64)
const me = DECKS.findIndex((d) => d.name.toLowerCase().includes(want))
const paid: Record<string, [number, number]> = {}
let wins = 0, games = 0, turns = 0, arenaAt6 = 0, at6 = 0, lvAt6 = 0
const ends: Record<string, number> = {}
for (let g = 0; games < N; g++) {
  const opp = g % DECKS.length
  for (const swap of [false, true]) {
    const seat = swap ? 1 : 0
    const a = DECKS[me], b = DECKS[opp]
    const m = new Match({ seed: 9000 + g, decks: swap ? [b.ids, a.ids] : [a.ids, b.ids], extras: swap ? [b.extra, a.extra] : [a.extra, b.extra], names: ['0', '1'], manualPay: [true, true] })
    const rnd = rng(g * 31 + seat)
    let steps = 0, seen6 = false
    while (m.req && steps++ < 4000) {
      if (!seen6 && m.s.turn >= 6) { seen6 = true; at6++; arenaAt6 += m.P(seat).brk.filter((u: number) => m.fits(u, { tag: "Arena", type: "Cookie" } as any)).length; lvAt6 += m.breakLv(seat) }
      const q = m.req
      const pick = (q.p === seat ? cpuChoice : pubChoice)(m, 'normal', rnd)
      if (q.p === seat && q.kind === 'optional' && m.offer?.costs.some((c: any) => c.k === 'handToBreak' || (c.k === 'either') || (c.k === 'ownCookie' && c.to === 'brk'))) {
        const k = m.def(q.opts[0].uid!).name; paid[k] ||= [0, 0]; paid[k][1]++; if (q.opts[pick].t === 'yes') paid[k][0]++
      }
      m.answer(pick)
    }
    if (m.s.winner == null) continue
    games++; turns += m.s.turn; if (m.s.winner === seat) wins++
    const why = `${m.s.winner === seat ? 'won' : 'lost'}: ${m.s.reason ?? '?'}`; ends[why] = (ends[why] || 0) + 1
  }
}
console.log(`${DECKS[me].name}: won ${wins} of ${games} (${Math.round(wins / games * 100)}%), ${(turns / games).toFixed(1)} turns a game`)
console.log(`At turn 6: ${(lvAt6 / at6).toFixed(1)} break level, ${(arenaAt6 / at6).toFixed(1)} Arena Cookies in the break area`)
console.log('Optional costs that put a Cookie in the break area, paid / offered: ' + Object.entries(paid).map(([k, [y, n]]) => `${k} ${y}/${n}`).join(', '))
console.log('Endings: ' + Object.entries(ends).map(([k, n]) => `${k} ${n}`).join(', '))

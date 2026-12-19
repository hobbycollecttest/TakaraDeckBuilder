// Broken Signpost check (Jeff, 2026-12-19): the decks with Broken Signpost against the EcoEco decks, signpost on (A) vs off; logs each use.
// Run: npx tsx tools/cookierun/signpost-check.ts <games> <signpost value> [sims]
import { Match } from '../../src/sim/cr/engine.js'
import { cpuChoice, W } from '../../src/sim/cr/ai.js'
import { DECKS } from './lab.js'
import { rng } from '../../src/sim/cr/search.js'
const games = Number(process.argv[2] || 10), sp = Number(process.argv[3] ?? 15), sims = Number(process.argv[4] ?? 24), lvl = (process.argv[5] ?? 'expert') as any
W.signpost = sp
const SP = (ids: string[]) => ids.some((x) => /^bs1-050/.test(x))
const mine = DECKS.filter((d) => SP(d.ids))
let wins = 0, done = 0, uses = 0, onBigger = 0, onLower = 0, wasted = 0, wouldFaint = 0
for (let g = 0; g < games; g++) {
  const a = mine[g % mine.length], b = DECKS[(g * 7 + 3) % DECKS.length]
  const swap = g % 2 === 1, seatA = swap ? 1 : 0
  const m = new Match({ seed: 4242 + g, decks: swap ? [b.ids, a.ids] : [a.ids, b.ids], extras: swap ? [b.extra, a.extra] : [a.extra, b.extra], names: ['0', '1'], manualPay: [true, true] })
  const rnd = rng(99 + g)
  let steps = 0
  let watch: { from: number; lf: number; hp: number; hps: Map<number, number> } | null = null
  while (m.req && steps++ < 4000) {
    const r = m.req
    const i = cpuChoice(m, lvl, rnd, { sims, ms: 1e9, maxSteps: 400, turns: 2, turnSims: 0, turnMs: 1e9 })
    if (r.p === seatA && r.kind === 'trap' && r.opts[i].t === 'trap' && m.s.cards[r.opts[i].uid!]?.startsWith('bs1-050')) {
      uses++; const f = m.fight!; watch = { from: f.target, lf: m.def(f.target).lv ?? 1, hp: m.find(f.target)!.c.hp.length, hps: new Map(m.cookies(seatA as any).map((c: any) => [c.uid, c.hp.length])) }; const t = m.find(f.target)!; if (m.damage(f.att, f.a ?? 0, f.target) >= t.c.hp.length) wouldFaint++
    }
    if (r.p === seatA && r.kind === 'target' && /takes the attack instead/.test(r.text) && r.opts[i].uid != null) {
      const f = m.fight!, from = f.target, to = r.opts[i].uid!
      const lf = m.def(from).lv ?? 1, lt = m.def(to).lv ?? 1
      if (lt > lf) onBigger++; else if (lt < lf) onLower++
      if (m.damage(f.att, f.a ?? 0, to) > m.find(to)!.c.hp.length) wasted++
      console.log(`g${g} t${m.s.turn} ${a.name}: ${m.name(from)} LV.${lf} HP${m.find(from)!.c.hp.length} -> ${m.name(to)} LV.${lt} HP${m.find(to)!.c.hp.length}, dmg ${m.damage(f.att, f.a ?? 0, to)}`)
    }
    m.answer(i)
    if (watch && m.fight && m.fight.target !== watch.from) {
      const fT = m.fight.target
      const f = m.fight, to = f.target, lt = m.def(to).lv ?? 1, d = m.find(f.att) ? m.damage(f.att, f.a ?? 0, to) : -1, hp = watch.hps.get(to) ?? -1
      if (lt > watch.lf) onBigger++; else if (lt < watch.lf) onLower++
      if (d > hp) wasted++
      console.log(`g${g} t${m.s.turn} ${a.name}: ${m.name(watch.from)} LV.${watch.lf} HP${watch.hp} -> ${m.name(to)} LV.${lt} HP${hp}, dmg ${d}`)
      watch = null
    } else if (watch && !m.fight) watch = null
  }
  if (m.s.winner == null) continue
  done++; if (m.s.winner === seatA) wins++
}
console.log(`signpost=${sp}: Signpost decks won ${wins}/${done}; used ${uses} (attacked Cookie would faint ${wouldFaint}); hit moved to lower LV ${onLower}, higher LV ${onBigger}, with damage wasted ${wasted}`)

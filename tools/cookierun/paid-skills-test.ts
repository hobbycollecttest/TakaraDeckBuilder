// Skills whose whole effect sits behind a cost in their text (Sikhye Cookie and 13 more): offered only when they can work, paid with no Pay or Skip question, and never used over and over (Jeff 2026-12-20).
// Run: npx tsx tools/cookierun/paid-skills-test.ts
import { DEFS, Match, tagOf } from '../../src/sim/cr/engine.js'
import { cpuChoice } from '../../src/sim/cr/ai.js'
import { rng } from '../../src/sim/cr/search.js'
const nos = ['BS12-008','BS12-055','BS12-110','BS13-009','BS13-025','BS7-037','BS7-076','BS8-052','BS8-078','BS9-063','BS9-080','BS9-098','P-115','P-121']
const byNo = (no: string) => [...DEFS.values()].find((d) => d.no === no)! as any
const c = (i: string, f?: any) => ({ id: i, ...(f ? { f } : {}) })
const G = byNo('ST1-011').id
let bad = 0
for (const no of nos) {
  const d = byNo(no)
  const col = ([...DEFS.values()].find((e: any) => e.color === d.color && e.type === 'Cookie' && e.lv === 1 && e.no !== no && tagOf(e) === 'Arena') ?? [...DEFS.values()].find((e: any) => e.color === d.color && e.type === 'Cookie' && e.lv === 1 && e.no !== no))!.id
  const big = [...DEFS.values()].find((e: any) => e.color === d.color && e.type === 'Cookie' && e.lv === 2)!.id
  const fix: Record<string, (S: any, me: boolean) => void> = {
    'BS8-052': (S, me) => { if (me) S.support = [c(col)]; else S.support = Array(5).fill(0).map(() => c(col)); if (me) S.hand.push(c(col)) },
    'BS8-078': (S, me) => { if (me) S.hand = [c(big), c(col)] },
    'BS13-009': (S, me) => { if (me) S.hp0 = [c(col)] },
    'P-121': (S, me) => { if (me) S.trash = Array(7).fill(0).map(() => c(col)) },
  }
  const side = (me: boolean) => { const S: any = ({
    deck: Array(30).fill(0).map(() => c(col)), hand: [c(col), c(col), c(col), c(G)], extra: [], trash: [c(col), c(col)], brk: [c(col)],
    support: [c(col), c(col), c(col), c(col)], stage: d.type === 'Stage' && me ? [c(d.id)] : [],
    battle: me ? (d.type === 'Stage' ? [c(col), c(col)] : [c(d.id), c(col)]) : [c(G), c(col)], hp0: [c(col), c(col)], hp1: [c(col), c(col)],
  }); fix[no]?.(S, me); return S }
  const mk = () => new Match({ seed: 3, decks: [[], []], names: ['A', 'B'], fixed: 0, board: { v: 1, sides: [side(true), side(false)] as any, at: { turn: 3, start: 'main' } } as any })
  const m = mk()
  const k = m.req!.opts.findIndex((o) => o.t === 'skill' && m.def(o.uid!).no === no)
  let line = `${no} ${d.name} (${d.type}): offered=${k >= 0}`
  if (k >= 0) {
    const uid = m.req!.opts[k].uid!
    m.answer(k)
    const asked = m.req?.kind === 'optional' && /extra cost/.test(m.req.text)
    let s = 0
    while (m.req && m.req.kind !== 'main' && s++ < 10) m.answer(cpuChoice(m, 'normal', rng(s)))
    const still = m.cookies(0).some((x) => x.uid === uid) || m.P(0).stage?.uid === uid
    const again = !!m.req?.opts.some((o) => o.t === 'skill' && o.uid === uid)
    line += ` askedPay=${asked} stillOnTable=${still} offeredAgain=${again}`
    if (asked) bad++
  }
  // whole turns: count uses by each bot level
  for (const lv of ['normal', 'hard', 'expert'] as any[]) {
    const n = mk(); let uses = 0, st = 0
    while (n.req && n.s.turn === 3 && st++ < 80) { const r = n.req; const i = cpuChoice(n, lv, rng(st), { sims: 30, ms: 1e9, maxSteps: 300 }); if (r.kind === 'main' && r.opts[i].t === 'skill' && n.def(r.opts[i].uid!).no === no) uses++; n.answer(i) }
    line += ` ${lv}:${uses}${st >= 80 ? '(STUCK)' : ''}`
    if (st >= 80 || uses > 2) bad++
  }
  console.log(line)
}
console.log(bad ? `PROBLEMS: ${bad}` : 'All paid-skill tests passed.'); if (bad) process.exit(1)

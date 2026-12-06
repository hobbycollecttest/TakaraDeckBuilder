// Writes every choice of recorded games as one JSON line each, for counting (green-stats.py). A record only replays on the engine it was played on:
// run this from a checkout of that commit:  npx tsx events.ts <records.json> <ids,comma> <path of the checkout>  > ev_<commit>.jsonl
import { readFileSync } from 'node:fs'
const { Match } = await import(process.argv[4] + '/src/sim/cr/engine.ts')
const rows = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const ids = process.argv[3].split(',').map(Number)
for (const r of rows) {
  if (!ids.includes(r.id)) continue
  const m = new Match(r.match.setup)
  const nm = (u: number) => m.def(u).name
  let turn = -1
  const snap = () => ([0, 1] as const).map((q) => ({ battle: m.cookies(q).map((c: any) => ({ n: nm(c.uid), lv: m.def(c.uid).lv, hp: c.hp.length, max: m.def(c.uid).hp, rested: c.rested })), sup: m.P(q).support.map((v: any) => ({ n: nm(v.uid), type: m.def(v.uid).type, rested: v.rested })), stage: !!m.P(q).stage, hand: m.P(q).hand.map(nm), brk: m.breakLv(q) }))
  for (const a of r.match.answers) {
    const q = m.req
    if (!q) break
    if (m.s.turn !== turn) { turn = m.s.turn; console.log(JSON.stringify({ g: r.id, ev: 'turn', turn, active: m.s.active, s: snap() })) }
    const o = q.opts[a]
    console.log(JSON.stringify({ g: r.id, ev: 'ch', turn, active: m.s.active, p: q.p, kind: q.kind, t: o.t, label: o.label, name: o.uid != null ? nm(o.uid) : null, type: o.uid != null ? m.def(o.uid).type : null, lv: o.uid != null ? m.def(o.uid).lv : null, n: q.opts.length, opts: q.opts.length <= 14 ? q.opts.map((y: any) => y.t + ':' + (y.uid != null ? nm(y.uid) : y.label)) : null, text: q.text }))
    m.answer(a)
  }
  console.log(JSON.stringify({ g: r.id, ev: 'end', winner: m.s.winner, s: snap() }))
}

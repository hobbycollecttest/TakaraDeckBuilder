import { readFileSync } from 'node:fs'
import { Match } from '../../src/sim/cr/engine.js'
const r = JSON.parse(readFileSync(process.argv[2], 'utf8'))[0].match
const m = new Match({ ...r.setup })
const nm = (u: number) => m.def(u).name.replace(' Cookie', '')
let k = 0, turn = -1
const who = (p: number) => (p === 0 ? 'HUM' : 'CPU')
while (m.req && k < r.answers.length) {
  if (m.s.turn !== turn) { turn = m.s.turn; console.log(`\n===== t${turn} active ${who(m.s.active)}`); for (const q of [0, 1] as const) { const P = m.P(q); console.log(`  ${who(q)} brk${m.breakLv(q)} deck${P.deck.length} hand[${P.hand.map(nm).join(', ')}] sup[${P.support.map((v: any) => nm(v.uid) + (v.rested ? '*' : '')).join(', ')}] stage ${P.stage ? nm(P.stage.uid ?? P.stage) : '-'} | battle ${m.cookies(q).map((c: any) => `${nm(c.uid)}${c.rested ? '(R)' : ''} hp${c.hp.length}`).join(', ')}`) } }
  const q = m.req, a = r.answers[k++]
  if (q.opts.length > 1) console.log(`   ${who(q.p)} [${q.kind}] ${q.text ?? ''} -> ${q.opts[a]?.label}   {${q.opts.map((o: any) => o.label).join(' / ')}}`)
  m.answer(a)
}
console.log('winner', m.s.winner)

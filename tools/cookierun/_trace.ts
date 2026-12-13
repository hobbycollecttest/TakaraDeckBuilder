import { Match } from '../../src/sim/cr/engine.js'
import { cpuChoice, W } from '../../src/sim/cr/ai.js'
import { DECKS } from './lab.js'
import { rng } from '../../src/sim/cr/search.js'
for (const kv of process.argv.find((a) => a.startsWith('--w='))?.slice(4).split(',') ?? []) { const [k, v] = kv.split(':'); W[k] = Number(v) }
const d = DECKS.find((x) => x.name === 'Arena Green')!
const seed = Number(process.argv[2] || 1)
const m = new Match({ seed, decks: [d.ids, d.ids], extras: [d.extra, d.extra], names: ['A', 'B'], manualPay: [true, true] })
const rnd = rng(seed)
let n = 0, turn = -1
while (m.req && n++ < 3000) {
  if (m.s.turn !== turn) { turn = m.s.turn; for (const q of [0, 1] as const) { const P = m.P(q); console.log(`-- t${turn} ${'AB'[q]}${m.s.active === q ? '*' : ' '} brk ${m.breakLv(q)} hand ${P.hand.length} sup ${P.support.map((v) => m.def(v.uid).name.split(' ').map((w) => w[0]).join('') + (v.rested ? '*' : '')).join(' ')} stage ${P.stage ? 'Y' : '-'} battle ${m.cookies(q).map((c) => m.def(c.uid).name + ' ' + c.hp.length).join(', ')}`) } }
  const q = m.req, a = cpuChoice(m, 'normal', rnd)
  if (q.opts.length > 1 && q.kind !== 'pay') console.log(`   ${'AB'[q.p]} [${q.kind}] ${q.opts[a].label}`)
  m.answer(a)
}
console.log(m.s.winner, m.s.reason)

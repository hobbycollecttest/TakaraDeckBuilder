// Prints one Arena Green mirror game, choice by choice: A is the current bot (with --w= weights), B the bot published 2026-12-06 19:34.
// Run: npx tsx tools/cookierun/trace.ts [seed] [--w=k:v,...] [--deck=name]
import { Match } from '../../src/sim/cr/engine.js'
import { cpuChoice, W } from '../../src/sim/cr/ai.js'
import { cpuChoice as pubChoice } from './ai-2026-12-06c.js'
import { DECKS } from './lab.js'
import { rng } from '../../src/sim/cr/search.js'
for (const kv of process.argv.find((a) => a.startsWith('--w='))?.slice(4).split(',') ?? []) { const [k, v] = kv.split(':'); W[k] = Number(v) }
const d = DECKS.find((x) => x.name === (process.argv.find((a) => a.startsWith('--deck='))?.slice(7) ?? 'Arena Green'))!
const seed = Number(process.argv[2] || 1)
const m = new Match({ seed, decks: [d.ids, d.ids], extras: [d.extra, d.extra], names: ['A', 'B'], manualPay: [true, true] })
const rnd = rng(seed)
const short = (u: number) => m.def(u).name.split(' ').map((w) => w[0]).join('')
let n = 0, turn = -1
while (m.req && n++ < 3000) {
  if (m.s.turn !== turn) { turn = m.s.turn; for (const q of [0, 1] as const) { const P = m.P(q); console.log(`-- t${turn} ${'AB'[q]}${m.s.active === q ? '*' : ' '} brk ${m.breakLv(q)} hand ${P.hand.map(short).join(' ')} | sup ${P.support.map((v) => short(v.uid) + (v.rested ? '*' : '')).join(' ')} | stage ${P.stage ? 'Y' : '-'} | battle ${m.cookies(q).map((c) => m.def(c.uid).name + ' ' + c.hp.length).join(', ')}`) } }
  const q = m.req, a = (q.p === 0 ? cpuChoice : pubChoice)(m, 'normal', rnd)
  if (q.opts.length > 1 && q.kind !== 'pay') console.log(`   ${'AB'[q.p]} [${q.kind}] ${q.opts[a].label}`)
  m.answer(a)
}
console.log('winner', 'AB'[m.s.winner!], m.s.reason)

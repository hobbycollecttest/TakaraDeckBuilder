// Replays a problem report. Usage: npx tsx tools/cookierun/report.ts report.json [--full]
// The file is the `match` column of takaradecks_reports: { setup, answers, ... }. Prints the log and where the match stands.
import { readFileSync } from 'node:fs'
import { Match, DEFS } from '../../src/sim/cr/engine.js'

const file = process.argv[2]
if (!file) { console.error('Give the report file.'); process.exit(1) }
const r = JSON.parse(readFileSync(file, 'utf8')) as { setup: ConstructorParameters<typeof Match>[0]; answers: number[] }
const m = new Match(r.setup)
let stopped = ''
for (const [i, a] of r.answers.entries()) {
  try { m.answer(a) } catch (e) { stopped = `Stopped at choice ${i + 1} of ${r.answers.length}: ${(e as Error).message}`; break }
}
const full = process.argv.includes('--full')
for (const l of full ? m.log : m.log.slice(-40)) console.log(`T${l.turn}  ${l.text}`)
if (stopped) console.log('\n' + stopped)
console.log(`\nTurn ${m.s.turn}, phase ${m.s.phase}.`)
if (m.req) { console.log(`Waiting for player ${m.req.p}: [${m.req.kind}] ${m.req.text}`); m.req.opts.forEach((o, i) => console.log(`  ${i}. ${o.label}${o.uid != null ? ` (${DEFS.get(m.s.cards[o.uid])?.name})` : ''}`)) }
for (const p of [0, 1] as const) {
  const P = m.P(p)
  const nm = (u: number) => DEFS.get(m.s.cards[u])?.name
  console.log(`\nPlayer ${p}: hand ${P.hand.length}, deck ${P.deck.length}, trash ${P.trash.length}, break LV.${m.breakLv(p)}`)
  console.log('  battle:', P.battle.map((c) => (c ? `${nm(c.uid)} ${c.hp.length}HP${c.rested ? ' rested' : ''}` : 'empty')).join(' | '))
  console.log('  support:', P.support.map((s) => `${nm(s.uid)}${s.rested ? '*' : ''}`).join(', '))
}

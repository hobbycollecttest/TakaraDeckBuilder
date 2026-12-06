// Positions from recorded games where the bot once chose badly. Each must now be answered the right way.
// Run: npx tsx tools/cookierun/bot-test.ts
import { readFileSync } from 'node:fs'
import { Match, type Setup } from '../../src/sim/cr/engine.js'
import { cpuChoice, habit } from '../../src/sim/cr/ai.js'
import { rng } from '../../src/sim/search.js'
import { W } from '../../src/sim/cr/ai.js'
for (const kv of process.argv.find((a) => a.startsWith('--w='))?.slice(4).split(',') ?? []) { const [k, v] = kv.split(':'); W[k] = Number(v) }
const rows = JSON.parse(readFileSync(new URL('./records/2026-12-06.json', import.meta.url), 'utf8')) as { id: number; match: { setup: Setup; answers: number[] } }[]
let failed = 0
const check = (ok: boolean, what: string) => { console.log(ok ? 'ok  ' : 'FAIL', what); if (!ok) failed++ }
/** The match of a record, replayed up to the first choice that fits. */
const at = (id: number, when: (m: Match) => boolean) => { const r = rows.find((x) => x.id === id)!; const m = new Match(r.match.setup); for (const a of r.match.answers) { if (when(m)) return m; m.answer(a) } throw new Error('position not found') }
{
  // Game 3, turn 6: 3 energy, Raspberry Mousse Cookie can hit for 3. The bot passed to keep energy for a Trap that could not save it.
  const m = at(3, (x) => x.s.turn === 6 && x.req!.p === 1 && x.req!.kind === 'main')
  const pick = (i: number) => m.req!.opts[i].t
  check(pick(habit(m, 'normal', rng(1))) === 'attack', 'game 3, turn 6: Normal attacks instead of passing')
  let attacks = 0
  for (let s = 0; s < 20; s++) if (pick(cpuChoice(m, 'hard', rng(10 + s), { sims: 120, ms: 1e9, maxSteps: 500 })) !== 'end') attacks++
  check(attacks >= 15, `game 3, turn 6: Hard does not pass with an attack available (${attacks} of 20 tries)`)
}
console.log(failed ? `${failed} FAILED` : 'All bot positions passed.')
process.exit(failed ? 1 : 0)

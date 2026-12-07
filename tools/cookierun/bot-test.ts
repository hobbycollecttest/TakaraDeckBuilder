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
{
  // Game 44, turn 16 (Jeff, 2026-12-06 23:30): the bot was at LV.8 with 12 cards in its deck, Choco Drizzle Cookie out, and used the Stadium to bring Plantain Cookie (LV.1, 1 HP)
  // out of the support area for 1 damage. Jeff fainted it, the Refresh came, and that was LV.10. It must count its own position first.
  const r = (JSON.parse(readFileSync(new URL('./records/2026-12-07.json', import.meta.url), 'utf8')) as typeof rows).find((x) => x.id === 44)!
  const upTo = (n: number) => { const m = new Match(r.match.setup); for (const a of r.match.answers.slice(0, n)) m.answer(a); return m }
  const m1 = upTo(166)
  const o1 = m1.req!.opts[habit(m1, 'normal', rng(1))]
  check(m1.req!.kind === 'main' && !(o1.t === 'skill' && m1.def(o1.uid!).type === 'Stage'), `game 44, turn 16: Normal does not use the Stage to bring out a Cookie that hands over the game (it chose: ${o1.label})`)
  const m2 = upTo(167)
  const o2 = m2.req!.opts[habit(m2, 'normal', rng(1))]
  check(m2.req!.kind === 'take' && o2.uid == null, `game 44, turn 16: asked which Cookie to bring out, Normal takes none (it chose: ${o2.label})`)
}
{
  // Game 171 (2026-12-07, Jeff beat Expert 12 to 9): Expert put down Cookies with nothing to do. Turn 7: Sting Durian Cookie (2 HP) next to Green Tea Mousse Cookie, no attack; it fainted for LV.2.
  // Turns 8, 14 and 16: a fainted Cookie replaced at once with another still out (the rulebook says wait); on turn 18 both LV.3 Cookies fainted to Mystic Flour Cookie's skill, LV.6 to LV.12.
  // Hard and Expert must follow the rules here.
  const r = (JSON.parse(readFileSync(new URL('./records/2026-12-07b.json', import.meta.url), 'utf8')) as typeof rows).find((x) => x.id === 171)!
  const cpu = 1
  const spots: { m: Match; turn: number; kind: string }[] = []
  const m = new Match(r.match.setup)
  for (const a of r.match.answers) {
    const q = m.req!
    if (q.p === cpu && ((q.kind === 'replace' && q.opts.some((o) => o.t === 'none') && q.opts[a].t === 'pick' && [8, 14, 16].includes(m.s.turn)) || (q.kind === 'main' && m.s.turn === 7 && q.opts[a].t === 'play'))) spots.push({ m: Match.replay(r.match.setup, m.answers), turn: m.s.turn, kind: q.kind })
    m.answer(a)
  }
  check(spots.length === 4, `game 171: the four positions were found (${spots.length})`)
  for (const sp of spots) {
    let good = 0
    for (let s = 0; s < 10; s++) { const o = sp.m.req!.opts[cpuChoice(sp.m, 'expert', rng(30 + s), { sims: 200, ms: 1e9, maxSteps: 500 })]; if (sp.kind === 'replace' ? o.t === 'none' : o.t !== 'play') good++ }
    check(good >= 9, sp.kind === 'replace' ? `game 171, turn ${sp.turn}: Expert does not replace a fainted Cookie at once with another still out (${good} of 10 tries)` : `game 171, turn ${sp.turn}: Expert does not play a second Cookie with nothing to do (${good} of 10 tries)`)
  }
}
console.log(failed ? `${failed} FAILED` : 'All bot positions passed.')
process.exit(failed ? 1 : 0)

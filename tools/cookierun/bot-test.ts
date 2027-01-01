// Positions from recorded games where the bot once chose badly. Each must now be answered the right way.
// Run: npx tsx tools/cookierun/bot-test.ts
import { readFileSync } from 'node:fs'
import { Match, OLD, isCookie, type Setup } from '../../src/sim/cr/engine.js'
// The records here were played before 2026-12-20, when paid skills (Sikhye Cookie) still asked Pay or Skip: replay them the old way.
OLD.askPaid = true
import { cpuChoice as thinkSite, habit, vetoed } from '../../src/sim/cr/ai.js'
import { rng, forgetPlans, forgetClocks } from '../../src/sim/cr/search.js'
import { W } from '../../src/sim/cr/ai.js'
// These positions check the rules and vetoes Jeff gave for a player who cannot see the other side's hidden cards. Since 2026-12-18 Expert sees every card
// (seeAll), and in some of them it rightly plays otherwise (game 1012 turn 7: all three of Fire Spirit Cookie's face-down HP cards are heal FLIPs, so the
// knockout cannot work). So they run with seeAll off; the check at the end runs with it on.
W.seeAll = 0
// The same position is asked many times here: each try gets the turn's full 10 seconds, not what the tries before it left.
const cpuChoice: typeof thinkSite = (...a) => { forgetClocks(); return thinkSite(...a) }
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
  // Since Jeff's Arena Blue lines (2026-12-07) the hurt Raspberry Mousse Cookie (1 HP) is tucked by a fresh Earl Grey Cookie that attacks instead: still not a pass.
  const k = habit(m, 'normal', rng(1))
  check(pick(k) === 'attack' || (pick(k) === 'play' && m.def(m.req!.opts[k].uid!).name === 'Earl Grey Cookie'), 'game 3, turn 6: Normal attacks (or tucks its 1-HP Cookie with a Cookie that attacks) instead of passing')
  let attacks = 0
  for (let s = 0; s < 20; s++) if (pick(cpuChoice(m, 'hard', rng(10 + s), { sims: 120, ms: 1e9, maxSteps: 500 })) !== 'end') attacks++
  check(attacks >= 15, `game 3, turn 6: Hard does not pass with an attack available (${attacks} of 20 tries)`)
}
{
  // Game 44, turn 16 (Jeff, 2026-12-06 23:30): the bot was at LV.8 with 12 cards in its deck, Choco Drizzle Cookie out, and used the Stadium to bring Plantain Cookie (LV.1, 1 HP)
  // out of the support area for 1 damage. Jeff fainted it, the Refresh came, and that was LV.10. It must count its own position first.
  const r = (JSON.parse(readFileSync(new URL('./records/2026-12-07.json', import.meta.url), 'utf8')) as typeof rows).find((x) => x.id === 44)!
  // Answer 114 was "None" as the third option. Since P-104 Green Tea Mousse Cookie plays by its own text (2026-12-07) it cannot choose itself, so "None" is the second option.
  const answers = r.match.answers.map((a, i) => (i === 114 ? 1 : a))
  const upTo = (n: number) => { const m = new Match(r.match.setup); for (const a of answers.slice(0, n)) m.answer(a); return m }
  const m1 = upTo(166)
  const o1 = m1.req!.opts[habit(m1, 'normal', rng(1))]
  check(m1.req!.kind === 'main' && !(o1.t === 'skill' && m1.def(o1.uid!).type === 'Stage'), `game 44, turn 16: Normal does not use the Stage to bring out a Cookie that hands over the game (it chose: ${o1.label})`)
  const m2 = upTo(167)
  const o2 = m2.req!.opts[habit(m2, 'normal', rng(1))]
  check(m2.req!.kind === 'take' && o2.uid == null, `game 44, turn 16: asked which Cookie to bring out, Normal takes none (it chose: ${o2.label})`)
}
{
  // Jeff (2026-12-07): "you still place replacement Cookies almost 100% of the time where I won't; your replacement Cookie does not even do anything."
  // Game 3 (Arena Blue), turns 9 and 11: a Cookie fainted with another still out, and the old bot put a new one down. Normal, Hard and Expert must leave the place empty.
  const r = rows.find((x) => x.id === 3)!
  for (const n of [81, 102]) {
    const m = new Match(r.match.setup)
    for (const a of r.match.answers.slice(0, n)) m.answer(a)
    const held = (i: number) => m.req!.opts[i].t === 'none'
    check(m.req!.kind === 'replace' && held(habit(m, 'normal', rng(1))), `game 3, answer ${n}: Normal does not put a replacement Cookie down`)
    let h = 0
    for (let s = 0; s < 6; s++) if (held(cpuChoice(m, s % 2 ? 'expert' : 'hard', rng(40 + s), { sims: 120, ms: 1e9, maxSteps: 500 }))) h++
    check(h === 6, `game 3, answer ${n}: Hard and Expert do not put one down either (${h} of 6 tries)`)
  }
}
{
  // Game 171 (2026-12-07, Jeff beat Expert 12 to 9): Expert put down Cookies with nothing to do. Turn 7: Sting Durian Cookie (2 HP) next to Green Tea Mousse Cookie, no attack; it fainted for LV.2.
  // Turns 8, 14 and 16: a fainted Cookie replaced at once with another still out (the rulebook says wait); on turn 18 both LV.3 Cookies fainted to Mystic Flour Cookie's skill, LV.6 to LV.12.
  // (The game was played before P-104 was fixed and replays on today's engine up to answer 172; the four positions come before that.)
  const r = (JSON.parse(readFileSync(new URL('./records/2026-12-07b.json', import.meta.url), 'utf8')) as typeof rows).find((x) => x.id === 171)!
  const cpu = 1
  const spots: { m: Match; turn: number; kind: string }[] = []
  const m = new Match(r.match.setup)
  for (const a of r.match.answers) {
    const q = m.req
    if (!q || a >= q.opts.length) break
    if (q.p === cpu && ((q.kind === 'replace' && q.opts.some((o) => o.t === 'none') && q.opts[a].t === 'pick' && [8, 14, 16].includes(m.s.turn)) || (q.kind === 'main' && m.s.turn === 7 && q.opts[a].t === 'play'))) spots.push({ m: Match.replay(r.match.setup, m.answers), turn: m.s.turn, kind: q.kind })
    try { m.answer(a) } catch { break }
  }
  check(spots.length === 4, `game 171: the four positions were found (${spots.length})`)
  for (const sp of spots) {
    let good = 0
    for (let s = 0; s < 10; s++) { const o = sp.m.req!.opts[cpuChoice(sp.m, s % 2 ? 'expert' : 'hard', rng(30 + s), { sims: 200, ms: 1e9, maxSteps: 500 })]; if (sp.kind === 'replace' ? o.t === 'none' : o.t !== 'play') good++ }
    check(good === 10, sp.kind === 'replace' ? `game 171, turn ${sp.turn}: Hard and Expert do not replace a fainted Cookie at once with another still out (${good} of 10 tries)` : `game 171, turn ${sp.turn}: Hard and Expert do not play a second Cookie with nothing to do (${good} of 10 tries)`)
  }
}
{
  // Game 178, Jeff's own answers on the review page (2026-12-07), in his words in RULEBOOK.md. Each position must now be answered his way by the rules.
  const r = (JSON.parse(readFileSync(new URL('./records/2026-12-07b.json', import.meta.url), 'utf8')) as typeof rows).find((x) => x.id === 178)!
  const want: [number, string, string][] = [
    [0, 'Redraw', 'redraws a hand with three FLIP cards'], [4, 'Beautiful Harmony (Green)', 'places the Trap that needs 7 support cards'],
    [13, 'Play Strawberry Crepe Cookie', 'plays Strawberry Crepe Cookie for its draw'], [14, 'Strawberry Crepe Cookie: skill', 'draws with the skill before attacking'],
    [20, 'Skip', 'does not discard for a heal on Truffle Cookie'], [23, 'Truffle Cookie: skill', 'takes Truffle Cookie at 1 HP off the table first'],
    [53, 'Do nothing', 'does not spend a Trap that takes off 2 on a 1 damage hit'], [90, 'Strawberry Crepe Cookie (Green)', 'puts the card it holds two of in the support area'],
    [122, 'Apple Faerie Cookie', 'aims the Trap at the Cookie that attacks'], [203, 'Truffle Cookie: skill', 'does not pay 2 energy for 1 damage'], [216, 'End turn', 'does not play an Extra Deck Cookie that cannot pay for its attack'],
  ]
  for (const [n, label, what] of want) {
    const m = new Match(r.match.setup)
    for (const a of r.match.answers.slice(0, n)) m.answer(a)
    const o = m.req!.opts[habit(m, 'normal', rng(1))]
    check(o.label === label, `game 178, choice ${n}: Normal ${what} (it chose: ${o.label})`)
  }
}
{
  // 2026-12-08: Jeff's review answers on game 226 (the CPU's Arena Yellow hand) and his own Red Arena and Arena Yellow wins (games 229, 231, 232).
  const all = JSON.parse(readFileSync(new URL('./records/2026-12-08.json', import.meta.url), 'utf8')) as typeof rows
  const want: [number, number, string, string][] = [
    [226, 1, 'Redraw', 'redraws an Arena Yellow hand with fewer than three LV.1 Cookies (review 227)'],
    [226, 3, 'Clotted Cream Cookie', 'starts Arena Yellow with a LV.1 (review 228)'],
    [231, 3, 'Rye Cookie', 'starts Red Arena with a LV.1'],
    [231, 34, 'Do not play a Cookie', 'leaves the place empty in the opponent\'s turn in Red Arena'],
    [231, 37, 'Play Parfait Cookie', 'plays a second Cookie before Rye Cookie attacks, so its attack deals 1 more'],
    [229, 29, 'Do not play a Cookie', 'leaves the place empty in the opponent\'s turn in Arena Yellow'],
  ]
  for (const [g, n, label, what] of want) {
    const r = all.find((x) => x.id === g)!
    const m = new Match(r.match.setup)
    for (const a of r.match.answers.slice(0, n)) m.answer(a)
    const o = m.req!.opts[habit(m, 'normal', rng(1))]
    check((o.label ?? '').startsWith(label), `game ${g}, choice ${n}: Normal ${what} (it chose: ${o.label})`)
  }
}
{
  // 2026-12-09 (exSwap): game 316, turn 14. Black Lemonade Cookie from the Extra Deck would trash the healthy Werewolf Cookie (5 HP) and could not attack this turn:
  // a swap that does nothing now. Ending the turn: 96 and 97 of 100 sample games; the swap: 11 and 0.
  const all = JSON.parse(readFileSync(new URL('./records/2026-12-09.json', import.meta.url), 'utf8')) as typeof rows
  for (const n of [138, 162]) {
    const r = all.find((x) => x.id === 316)!
    const m = new Match(r.match.setup)
    for (const a of r.match.answers.slice(0, n)) m.answer(a)
    const o = m.req!.opts[habit(m, 'normal', rng(1))]
    check(!(o.t === 'extra' && m.def(o.uid!).name === 'Black Lemonade Cookie'), `game 316, choice ${n}: Normal does not swap a healthy Cookie for an Extra Deck Cookie that cannot attack (it chose: ${o.label})`)
  }
}
{
  // 2026-12-10 daily study (games 390 to 427), one position for each lesson:
  // saveSelf: game 391, turn 13. Leek Cookie with 1 HP left may return to hand after attacking: yes 65 against no 34 (5 times, -46 each).
  // ifSel: game 391, turn 14. Stormbringer Cookie's On Play (if their break area is LV.5 or lower, their LV.2 or lower Cookie goes there): yes 62 against 29.
  // ifSel: game 399, turn 21. Stormbringer Cookie's extra cost (1 energy) for 2 damage inside an If that holds: yes 100 against 67.
  // trapIdle: game 402, turn 8. Winding Key Shield (needs my break area at LV.5; it is LV.4) would take nothing off: doing nothing 75 against 68.
  const all = JSON.parse(readFileSync(new URL('./records/2026-12-10.json', import.meta.url), 'utf8')) as typeof rows
  const find = (id: number, turn: number, txt: RegExp) => { const r = all.find((x) => x.id === id)!; const m = new Match(r.match.setup); for (const a of r.match.answers) { if (m.s.turn === turn && txt.test(m.req!.text) && m.req!.opts.length > 1) return m; m.answer(a) } throw new Error('position not found') }
  let m = find(391, 13, /^Leek Cookie: use/)
  check(m.req!.opts[habit(m, 'normal', rng(1))].t === 'yes', 'game 391, turn 13: Normal returns Leek Cookie (1 HP left, it would faint) to hand')
  m = find(391, 14, /^Stormbringer Cookie: use its On Play/)
  check(m.req!.opts[habit(m, 'normal', rng(1))].t === 'yes', 'game 391, turn 14: Normal uses Stormbringer Cookie\'s On Play (the If holds; what follows the select counts)')
  m = find(399, 21, /^Stormbringer Cookie: pay/)
  check(m.req!.opts[habit(m, 'normal', rng(1))].t === 'yes', 'game 399, turn 21: Normal pays 1 energy for the 2 damage inside the If that holds')
  m = find(402, 8, /Use a Trap/)
  check(m.req!.opts[habit(m, 'normal', rng(1))].t === 'none', 'game 402, turn 8: Normal does not play Winding Key Shield when its condition is not met (it takes nothing off)')
}
{
  // 2026-12-11 daily study (games 443 and 461). bigBack: a LV.3 whose On Play takes one of my Cookies back out of my break area is not held back as a replacement.
  // Game 461, turn 14: Millennial Tree Cookie (BS4-038, On Play: play a [Y] LV.2 or lower Cookie from my break area) 96 against Elder Faerie Cookie 71.
  // Game 443, turn 6: Millennial Tree Cookie 82 against Eternal Sugar Cookie 69 (the LV.2 the rule chose before).
  const all = JSON.parse(readFileSync(new URL('./records/2026-12-11.json', import.meta.url), 'utf8')) as typeof rows
  const find = (id: number, turn: number) => { const r = all.find((x) => x.id === id)!; const m = new Match(r.match.setup); for (const a of r.match.answers) { if (m.s.turn === turn && m.req!.kind === 'replace' && m.req!.p === 0 && m.req!.opts.length > 1) return m; m.answer(a) } throw new Error('position not found') }
  for (const [id, turn] of [[461, 14], [443, 6]]) {
    const m = find(id, turn), o = m.req!.opts[habit(m, 'normal', rng(1))]
    check(o.uid != null && m.def(o.uid).name === 'Millennial Tree Cookie', `game ${id}, turn ${turn}: Normal replaces with Millennial Tree Cookie (its On Play brings a Cookie back from my break area), not a LV.2 held in its place`)
  }
}
{
  // Jeff (2026-12-16), game 1174, Red against Red: start with Fire Spirit Cookie; on turn 9 use Agar Agar Cookie's heal FLIP against Fire Spirit Cookie so it must spend more to
  // finish the Cookie; on turn 15 use the Trap when the hit would end the game, since the last HP card may be a heal FLIP.
  const recs = JSON.parse(readFileSync(new URL('./records/2026-12-16.json', import.meta.url), 'utf8')) as typeof rows
  const r = recs.find((x) => x.id === 1174)!
  const spot = (kind: string, turn?: number) => { const m = new Match(r.match.setup); for (const a of r.match.answers) { if (m.req!.p === 1 && m.req!.kind === kind && (turn == null || m.s.turn === turn)) return m; m.answer(a) } throw new Error(kind) }
  const s = spot('start'); const so = s.req!.opts[habit(s, 'normal', rng(1))]
  check(s.def(so.uid!).name === 'Fire Spirit Cookie', `game 1174: Normal starts with Fire Spirit Cookie (it chose: ${so.label})`)
  const f = spot('flip', 9); const fo = f.req!.opts[habit(f, 'normal', rng(1))]
  check(fo.t === 'yes', `game 1174, turn 9: Normal uses the heal FLIP against Fire Spirit Cookie (it chose: ${fo.label})`)
  const t = spot('trap', 15); const to = t.req!.opts[habit(t, 'normal', rng(1))]
  check(to.t === 'trap', `game 1174, turn 15: Normal uses the Trap when the hit would end the game (it chose: ${to.label})`)
}
{
  // Jeff (2026-12-15: "A lower sized cookie is okay as long as it can tuck immediately"), game 1096, turn 17: at break LV.8 with Dark Choco Cookie (LV.3) alone, the bot
  // played Stardust Cookie (LV.2) and Jeff fainted it for exactly LV.10. Once Dark Choco Cookie has attacked, Normal keeps the LV.2 Cookies in hand.
  const recs = JSON.parse(readFileSync(new URL('./records/2026-12-16.json', import.meta.url), 'utf8')) as typeof rows
  const r = recs.find((x) => x.id === 1096)!
  const m = new Match(r.match.setup); let k = 0
  while (!(m.s.turn === 17 && m.req!.kind === 'main')) m.answer(r.match.answers[k++])
  const rnd = rng(1); let played = ''
  for (let n = 0; m.req && m.s.turn === 17 && n < 60; n++) { const q = m.req; const i = q.p === 1 ? habit(m, 'normal', rnd) : 0; const o = q.opts[i]; if (q.p === 1 && o.t === 'play' && m.def(o.uid!).lv === 2) played = o.label; m.answer(i) }
  check(!played, `game 1096, turn 17: Normal does not put a LV.2 Cookie next to Dark Choco Cookie at break LV.8 (it chose: ${played || 'none'})`)
}
{
  // Game 1189, turn 11 (Jeff beat Expert when it ran out of Cookies at break LV.8): with two FLIP bodies and a Trap in hand, Expert put a body in the support area.
  // It keeps both bodies now: the Trap goes there.
  const recs = JSON.parse(readFileSync(new URL('./records/2026-12-16.json', import.meta.url), 'utf8')) as typeof rows
  const r = recs.find((x) => x.id === 1189)!
  const m = new Match(r.match.setup); let k = 0
  while (!(m.s.turn === 11 && m.req!.kind === 'support')) m.answer(r.match.answers[k++])
  const picks = [1, 2, 3].map((s) => m.req!.opts[cpuChoice(m, 'expert', rng(s), { sims: 120, ms: 1e9, maxSteps: 500 })])
  const bad = picks.find((o) => o.uid != null && isCookie(m.def(o.uid)))
  check(!bad, `game 1189, turn 11: Expert keeps its last two Cookies in hand (it chose: ${picks.map((o) => o.label).join(', ')})`)
}
{
  // Replay DPNUmdiZV (Jeff, 2026-12-16: "There are so many misplays here"). Expert played its Red Cake Hound deck and lost at break LV.11.
  const recs = JSON.parse(readFileSync(new URL('./records/2026-12-16.json', import.meta.url), 'utf8')) as { id: number | string; match: { setup: Setup; answers: number[] } }[]
  const r = recs.find((x) => x.id === 'DPNUmdiZV')!
  // The CPU's own recorded choice at turn T whose label matches `took`, with the game at that point.
  const at = (turn: number, kind: string, took: RegExp) => { const m = new Match(r.match.setup); for (const a of r.match.answers) { const q = m.req!; if (q.p === 1 && q.kind === kind && m.s.turn === turn && took.test(q.opts[a].label)) return m; m.answer(a) } throw new Error(`${turn} ${kind}`) }
  // Turn 14: Burning Spice Cookie's skill makes one of my Cookies faint. Choco Cake Hound leaves the break area for the trash; Burning Spice Cookie (LV.2) took it from 6 to 8.
  const d = at(14, 'discard', /Burning Spice/)
  const dp = [1, 2].map((s) => d.req!.opts[cpuChoice(d, 'expert', rng(s), { sims: 120, ms: 1e9, maxSteps: 500 })].label)
  check(dp.every((l) => /Cake Hound/.test(l)), `DPNUmdiZV, turn 14: Expert pays Burning Spice Cookie's skill with a Cake Hound, not with itself (it chose: ${dp.join(', ')})`)
  // Turn 10: after Gnaw 1 on the 2 HP Cake Hound, Red Velvet Cookie's 3 goes on the 2 HP Pomegranate Cookie, not on the Cake Hound already on 1 HP.
  const t = at(10, 'main', /Red Velvet Cookie attacks/)
  const to = t.req!.opts[habit(t, 'normal', rng(1))]
  check(/Pomegranate Cookie/.test(to.label), `DPNUmdiZV, turn 10: Normal knocks out the Cookie it has not hit yet (it chose: ${to.label})`)
  // Turn 4: Cherry Cola Cookie can knock out Jeff's 2 HP Cake Hound, and he has no energy. Expert (as on the site, with its whole-turn plan) does not end the turn instead.
  const e = at(4, 'main', /End turn/)
  const eo = e.req!.opts[cpuChoice(e, 'expert', rng(1))]
  check(eo.t !== 'end', `DPNUmdiZV, turn 4: Expert takes the knockout rather than ending its turn (it chose: ${eo.label})`)
}
{
  // Jeff (2026-12-16: "Now a smaller Cookie waits unless it can tuck the same turn or is the winning play"). Two self-play turns where the smaller Cookie wins
  // the game that turn: Pomegranate Cookie's own attack finishes Yoga Cookie, and Skelecake Bomber brings back Mold Dough Cookie, which finishes Chocolate Bonbon.
  const recs = JSON.parse(readFileSync(new URL('./records/lowwin.json', import.meta.url), 'utf8')) as { id: string; turn: number; p: 0 | 1; match: { setup: ConstructorParameters<typeof Match>[0]; answers: number[] } }[]
  for (const r of recs) {
    const m = new Match(r.match.setup); for (const a of r.match.answers) m.answer(a)
    const rnd = rng(1)
    for (let n = 0; m.req && m.s.turn === r.turn && m.s.winner == null && n < 300; n++) m.answer(habit(m, 'normal', rnd))
    check(m.s.winner === r.p, `${r.id}, turn ${r.turn}: Normal plays the smaller Cookie when it is the winning play (${m.s.winner === r.p ? 'won' : 'did not win'})`)
  }
}
{
  // Misplay review, batch 1 (Jeff, 2026-12-16: review the recorded games). Expert plays these turns itself, with the site's own time per choice, from the recorded start of the turn.
  const recs = JSON.parse(readFileSync(new URL('./records/review-b1.json', import.meta.url), 'utf8')) as { id: number; match: { setup: Setup; answers: number[] } }[]
  // Jeff's side answers nothing during the CPU's turn (no Trap), as in the recorded turns.
  const pass = (m: Match) => Math.max(0, m.req!.opts.findIndex((o) => /Do nothing|Skip|None|Place nothing/.test(o.label)))
  // Plays the CPU's whole turn with Expert from answer index `from`; returns how many of Jeff's Cookies fainted that turn.
  const kills = (id: number, from: number, seed: number) => {
    const r = recs.find((x) => x.id === id)!
    const m = Match.replay(r.match.setup, r.match.answers.slice(0, from)), T = m.s.turn
    for (let n = 0; m.req && m.s.turn === T && m.s.winner == null && n < 80; n++) m.answer(m.req.p === 1 ? cpuChoice(m, 'expert', rng(seed * 31 + n)) : pass(m))
    return m.s.faintLog.filter((f) => f.p === 0 && f.turn === T).length
  }
  // Game 1060, turn 7: Fire Spirit Cookie and Snapdragon Cookie are in reach. Game 1184, turn 5: Timekeeper Cookie chipped Fire Spirit Cookie (5 HP) and the turn
  // ended with no knockout, while it could knock out Snapdragon Cookie (2 HP). Sample games still favour the chip now and then, so 2 of 3 tries must knock out
  // (live, game 1184 knocked out 5 of 6 tries with the fix and 1 of 6 without).
  for (const [id, from, t] of [[1060, 56, 7], [1184, 30, 5]]) {
    const k = [1, 2, 3].map((s) => kills(id, from, s)).filter((x) => x > 0).length
    check(k >= 2, `game ${id}, turn ${t}: Expert takes a knockout rather than only chipping (${k} of 3 tries)`)
  }
  // Game 1060, turn 15: Mint Wafer Cookie's 1 damage goes where it helps, not on Xitang Cookie, which Madeleine Cookie knocks out alone.
  const r = recs.find((x) => x.id === 1060)!
  const m = Match.replay(r.match.setup, r.match.answers.slice(0, 164))
  const mp = [1, 2].map((s) => m.req!.opts[cpuChoice(m, 'expert', rng(s), { sims: 120, ms: 1e9, maxSteps: 500 })].label)
  check(mp.every((l) => !/Mint Wafer Cookie attacks Xitang/.test(l)), `game 1060, turn 15: Mint Wafer Cookie does not waste its hit on the Cookie Madeleine knocks out alone (it chose: ${mp.join(', ')})`)
}
{
  // Misplay review, batch 2 (older records) and Jeff's replays FcihEK7zE and eHN8JdUvB (2026-12-17: "watch both games and tell me the misplays", then fix them with batch 2).
  const recs = JSON.parse(readFileSync(new URL('./records/review-b2.json', import.meta.url), 'utf8')) as { id: number | string; match: { setup: Setup; answers: number[] } }[]
  const pass = (m: Match) => Math.max(0, m.req!.opts.findIndex((o) => /Do nothing|Skip|None|Place nothing/.test(o.label)))
  const at = (id: number | string, i: number) => { const r = recs.find((x) => x.id === id)!; return Match.replay(r.match.setup, r.match.answers.slice(0, i)) }
  // Plays the CPU's whole turn with Expert (site time) from index `from`; Jeff's side answers nothing.
  const turn = (id: number | string, from: number, seed: number) => {
    const m = at(id, from), T = m.s.turn, picks: string[] = []
    for (let n = 0; m.req && m.s.turn === T && m.s.winner == null && n < 80; n++) { const q = m.req; const a = q.p === 1 ? cpuChoice(m, 'expert', rng(seed * 31 + n)) : pass(m); if (q.p === 1) picks.push(q.opts[a].label); m.answer(a) }
    return { m, T, picks }
  }
  // Game 330, turn 16: two Cookies together knock out a Cookie neither knocks out alone.
  const k = [1, 2, 3].filter((s) => { const { m, T } = turn(330, 191, s); return m.s.faintLog.some((f) => f.p === 0 && f.turn === T) }).length
  check(k >= 2, `game 330, turn 16: Expert knocks out with two attacks together (${k} of 3 tries)`)
  const lab = { sims: 120, ms: 1e9, maxSteps: 500 }
  for (const [id, i, want, what] of [
    ['FcihEK7zE', 31, /^Skip$/, 'turn 5: no break for 1 damage that knocks out nothing'],
    ['eHN8JdUvB', 20, /^End turn$/, "turn 1: no Cake Hound's Crown with nothing in the trash"],
    ['eHN8JdUvB', 54, /Nutmeg Tiger/, "turn 7: Cake Monster Army's damage goes on Nutmeg Tiger Cookie"],
    ['eHN8JdUvB', 65, /Do not play/, 'turn 7: the empty place stays empty (hold rule)'],
    ['eHN8JdUvB', 106, /Do not play/, 'turn 9: no 1 HP Cake Wolf put out to be knocked out'],
    ['eHN8JdUvB', 134, /Cake Hound/, 'turn 11: the damage makes its own Cake Hound faint on its turn'],
  ] as const) {
    // Turn 7's damage is a close call: 34 of 40 tries on the version live on 2026-12-31, 35 of 40 on the one after it. So it is asked 10 times.
    const tries = i === 54 ? 10 : 2
    const m = at(id, i), got = Array.from({ length: tries }, (_, s) => m.req!.opts[cpuChoice(m, 'expert', rng(s + 1), lab)].label)
    check(got.filter((l) => want.test(l)).length >= (tries === 2 ? 2 : 7), `replay ${id}, ${what} (it chose: ${got.join(', ')})`)
  }
  // Replay eHN8JdUvB, turn 13 (break 7): no Avatar of Ruin Cookie that takes the break to 10 when knocked out.
  const av = [1, 2].map((s) => turn('eHN8JdUvB', 154, s).picks.some((l) => /Avatar of Ruin/.test(l)))
  check(av.every((x) => !x), `replay eHN8JdUvB, turn 13: no Avatar of Ruin Cookie at break 7 (${av.filter(Boolean).length} of 2 played it)`)
}
{
  // Misplay review, batch 3 (Jeff, 2026-12-17: yes to knocking out Fire Spirit Cookie over Snapdragon Cookie in game 1012 and Timekeeper Cookie over Cilantro
  // Cobra Swordsman in game 310). Expert plays the CPU's turn itself with the site's time; Jeff's side answers nothing.
  const recs = JSON.parse(readFileSync(new URL('./records/review-b3.json', import.meta.url), 'utf8')) as { id: number; match: { setup: Setup; answers: number[] } }[]
  const pass = (m: Match) => Math.max(0, m.req!.opts.findIndex((o) => /Do nothing|Skip|None|Place nothing/.test(o.label)))
  const turn = (id: number, from: number, seed: number) => {
    const r = recs.find((x) => x.id === id)!
    const m = Match.replay(r.match.setup, r.match.answers.slice(0, from)), T = m.s.turn
    for (let n = 0; m.req && m.s.turn === T && m.s.winner == null && n < 80; n++) m.answer(m.req.p === 1 ? cpuChoice(m, 'expert', rng(seed * 31 + n)) : pass(m))
    return m.s.faintLog.filter((f) => f.p === 0 && f.turn === T).map((f) => m.def(f.uid).name)
  }
  for (const [id, from, t, big] of [[1012, 41, 7, 'Fire Spirit Cookie'], [310, 96, 12, 'Timekeeper Cookie'], [1180, 33, 5, 'Fire Spirit Cookie']] as const) {
    // Game 1180 since lastBody is off: right 26 of 30 tries with the hidden cards not seen (30 of 30 before), so it is asked 10 times. Seeing them, as on the site, both versions play the same.
    const [tries, want] = id === 1180 ? [10, 7] : [2, 2]
    const k = Array.from({ length: tries }, (_, i) => turn(id, from, i + 1)).filter((x) => x.includes(big)).length
    check(k >= want, `game ${id}, turn ${t}: Expert knocks out ${big}, the bigger Cookie (${k} of ${tries} tries)`)
  }
  // Game 390, turn 10: Madeleine Cookie on 1 HP after Muscle Cookie's hit; Red Panna Cotta Cookie finishes it instead of ending the turn.
  const k = [1, 2, 3].map((s) => turn(390, 67, s)).filter((x) => x.length > 0).length
  check(k === 3, `game 390, turn 10: Expert does not end its turn with a knockout open (${k} of 3 tries)`)
}
{
  // Jeff's replay c3cpijfkF (2026-12-17; he picked all 3 fixes, the first in his words: "Crown and similar costs: never faint a healthy LV.2 or LV.3 to pay. Use a 1 HP Hound, or a faint that wins.")
  const r = JSON.parse(readFileSync(new URL('./records/replay-c3cpijfkF.json', import.meta.url), 'utf8'))[0] as { match: { setup: Setup; answers: number[] } }
  const pass = (m: Match) => Math.max(0, m.req!.opts.findIndex((o) => /Do nothing|Skip|None|Place nothing/.test(o.label)))
  const play = (from: number, seed: number) => {
    const m = Match.replay(r.match.setup, r.match.answers.slice(0, from)), T = m.s.turn, picks: string[] = []
    for (let n = 0; m.req && m.s.turn === T && m.s.winner == null && n < 80; n++) { const q = m.req; const a = q.p === 1 ? cpuChoice(m, 'expert', rng(seed * 31 + n)) : pass(m); if (q.p === 1 && q.kind === 'main') picks.push(q.opts[a].label); m.answer(a) }
    return { m, picks }
  }
  const crown = [1, 2].filter((s) => { const { m } = play(165, s); return m.cookies(1).some((c) => m.def(c.uid).name === 'Cake Monster Army' && c.hp.length >= 2) }).length
  check(crown === 2, `replay c3cpijfkF, turn 13: Cake Monster Army (LV.2, 5 HP) is not made to faint to pay for Cake Hound's Crown (${crown} of 2 kept it)`)
  const at = Match.replay(r.match.setup, r.match.answers.slice(0, 177))
  const cam = at.req!.opts.findIndex((o) => o.label === 'Play Cake Monster Army')
  check(cam >= 0 && vetoed(at, cam), 'replay c3cpijfkF, turn 13: no Cake Monster Army (LV.2) next to Cake Wolf (LV.1) at break 7, which makes exactly 10')
  // Turn 11, changed 2026-12-31 (Jeff's yes, "do all"): it asked for the skill and a Pomegranate Cake Hound draw (137 of 400 finishes). Better: the skill brings back Raspberry Mousse Cookie and does
  // 1 to Red Velvet Cookie (3 HP), and Raspberry Mousse Cookie attacks for the last 2 (218 of 400). With every card seen, as on the site.
  const wasSee = W.seeAll
  const ko = [1, 2, 3, 4, 5, 6].filter((s) => {
    forgetPlans()
    const m = Match.replay(r.match.setup, r.match.answers.slice(0, 131)), was = m.breakLv(0), T = m.s.turn
    OLD.askPaid = false; W.seeAll = 1
    try { for (let n = 0; m.req && m.s.turn === T && m.s.winner == null && n < 80; n++) m.answer(m.req.p === 1 ? cpuChoice(m, 'expert', rng(s * 31 + n)) : pass(m)) } finally { OLD.askPaid = true; W.seeAll = wasSee }
    return m.breakLv(0) > was
  }).length
  check(ko >= 3, `replay c3cpijfkF, turn 11: Cake Monster Army's skill and the Cookie it brings back knock out Red Velvet Cookie together (${ko} of 6 tries)`)
  // Jeff's changes 1 and 3 for the 1 HP Cake Hound (2026-12-18, he picked 1, 3 and 4): a Hound on its last HP next to another Cookie is made to faint on my own turn when I can,
  // and a turn that leaves one out has to come out clearly ahead. Jeff's own turns 10 and 12 of this replay: he used Cake Hound's Crown on the Hound instead of ending.
  for (const n of [118, 150]) {
    const m = Match.replay(r.match.setup, r.match.answers.slice(0, n))
    const end = m.req!.opts.findIndex((o) => o.t === 'end')
    check(end >= 0 && vetoed(m, end), `replay c3cpijfkF, answer ${n}: ending the turn with a 1 HP Cake Hound out while Cake Hound's Crown can make it faint is out`)
  }
  const left = (m: Match) => m.cookies(1).length >= 2 && m.cookies(1).some((c) => c.hp.length === 1 && m.rl(c.uid).onFaint.some((q) => q.yourTurn))
  // This turn is played on today's rules (paid skills: Agar Agar Cookie and Cherry Cola Cookie are in this deck); the answers up to 159 fit both.
  OLD.askPaid = false
  const kept = [1, 3, 4].filter((s) => !left(play(159, s).m)).length
  OLD.askPaid = true
  check(kept >= 2, `replay c3cpijfkF, turn 13: Expert does not end its turn with a 1 HP Cake Hound out next to Cake Monster Army (${kept} of 3 tries)`)
}
{
  // Jeff, 2026-12-21 (replay JWBCZtNoc, Millennial Tree mirror, played on today's rules): "Bot still misses the Eternal Sugar Cookie effect." Turns 4 and 8 ended with
  // Eternal Sugar Cookie's free skill (BS11-036, the opponent's attack cost +1) unused while their Cookie was still out. Ending the turn there is out (taxEnd), and so is
  // aiming the skill at nobody.
  OLD.askPaid = false
  const r = JSON.parse(readFileSync(new URL('./records/replay-JWBCZtNoc.json', import.meta.url), 'utf8'))[0] as { match: { setup: Setup; answers: number[] } }
  for (const n of [30, 61]) {
    const m = Match.replay(r.match.setup, r.match.answers.slice(0, n))
    const end = m.req!.opts.findIndex((o) => o.t === 'end')
    check(end >= 0 && vetoed(m, end), `replay JWBCZtNoc, answer ${n}: ending the turn with Eternal Sugar Cookie's skill unused is out`)
  }
  const used = [1, 2, 3, 4].filter((seed) => {
    const m = Match.replay(r.match.setup, r.match.answers.slice(0, 24)), T = m.s.turn
    let hit = false
    for (let n = 0; m.req && m.s.turn === T && m.s.winner == null && n < 60; n++) {
      const k = m.req.p === 1 ? cpuChoice(m, 'expert', rng(seed * 31 + n)) : habit(m, 'normal', rng(1))
      const o = m.req.opts[k]
      if (m.req.kind === 'target' && /^Eternal Sugar Cookie/.test(m.req.text) && o.uid != null) hit = true
      m.answer(k)
    }
    return hit
  }).length
  OLD.askPaid = true
  check(used === 4, `replay JWBCZtNoc, turn 4: Expert uses Eternal Sugar Cookie's skill on one of their Cookies (${used} of 4 tries)`)
}
{
  // Jeff, 2026-12-21 (replay r2ucqWhWJ, Bamboo mirror): "Scallion Kimchi would have been a better starter over Gim", "there are times you missed played the stage
  // effect" (turn 11: Mystical Bamboo Forest paid for, nothing placed; turn 19: Bamboo Blade Cookie attacked with no card placed first, so its +1 to every Cookie
  // never came), "there are times you did not attack but you could have and still have enough support for protection" (turn 17: Leek Cookie, 7 support, 1-cost Traps).
  // The deck skills steer Expert only while it sees every card, as on the site.
  const wasSee = W.seeAll
  W.seeAll = 1
  OLD.askPaid = false
  const r = JSON.parse(readFileSync(new URL('./records/replay-r2ucqWhWJ.json', import.meta.url), 'utf8'))[0] as { match: { setup: Setup; answers: number[] } }
  const pass = (m: Match) => Math.max(0, m.req!.opts.findIndex((o) => /Do nothing|Skip|None|Place nothing|Do not play/.test(o.label)))
  const s0 = Match.replay(r.match.setup, r.match.answers.slice(0, 5))
  check(s0.req!.opts[cpuChoice(s0, 'expert', rng(1))].label === 'Scallion Kimchi Cookie', 'replay r2ucqWhWJ: BS13 Bamboo starts Scallion Kimchi Cookie over Gim Cookie')
  const turn = (n: number, seed: number) => {
    const m = Match.replay(r.match.setup, r.match.answers.slice(0, n)), T = m.s.turn, seen: string[] = []
    for (let k = 0; m.req && m.s.turn === T && m.s.winner == null && k < 80; k++) {
      const q = m.req, a = q.p === 1 ? cpuChoice(m, 'expert', rng(seed * 31 + k)) : pass(m)
      if (q.p === 1) seen.push(`${q.kind}:${q.opts[a].label}`)
      m.answer(a)
    }
    return seen
  }
  const idle = [1, 2].filter((sd) => /main:Mystical Bamboo Forest: use>pay:[^>]*>take:None/.test(turn(71, sd).join('>'))).length
  check(idle === 0, `replay r2ucqWhWJ, turn 11: Mystical Bamboo Forest is not paid for to place nothing (${idle} of 2 tries did)`)
  // Right 9 of 12 tries, the version before 7 of 12 (2027-01-01), so it is asked 8 times and wants 4.
  const first = [1, 2, 3, 4, 5, 6, 7, 8].filter((sd) => { forgetPlans(); const t = turn(177, sd), at = t.findIndex((x) => x.startsWith('main:Bamboo Blade Cookie attacks')); const ok = at >= 0 && t.slice(0, at).some((x) => /^take:/.test(x) && !/^take:(None|Done)$/.test(x)) && t.slice(0, at).some((x) => /^main:(Mystical Bamboo Forest: use|Leek Cookie: skill)$/.test(x)); if (!ok) console.log('   turn 19 was:', t.join(' > ').slice(0, 400)); return ok }).length
  check(first >= 4, `replay r2ucqWhWJ, turn 19: a FLIP swap goes before Bamboo Blade Cookie attacks (${first} of 8 tries)`)
  const hit = [1, 2].filter((sd) => turn(148, sd).some((x) => x.startsWith('main:Leek Cookie attacks'))).length
  OLD.askPaid = true
  W.seeAll = wasSee
  check(hit === 2, `replay r2ucqWhWJ, turn 17: Leek Cookie attacks with support to spare for the Traps (${hit} of 2 tries)`)
}
{
  // Expert sees every card (Jeff, 2026-12-18). Game 1012, turn 7: Fire Spirit Cookie's three face-down HP cards are Carrot, Raspberry Mousse and Agar Agar
  // Cookie, all FLIP cards, so hitting it does not knock it out; Snapdragon Cookie (2 HP, two plain Cookies as HP) does fall. Seeing that, Expert takes the sure knockout.
  const was = W.seeAll
  W.seeAll = 1
  const recs = JSON.parse(readFileSync(new URL('./records/review-b3.json', import.meta.url), 'utf8')) as { id: number; match: { setup: Setup; answers: number[] } }[]
  const pass = (m: Match) => Math.max(0, m.req!.opts.findIndex((o) => /Do nothing|Skip|None|Place nothing/.test(o.label)))
  const r = recs.find((x) => x.id === 1012)!
  const k = [1, 2].filter((seed) => {
    const m = Match.replay(r.match.setup, r.match.answers.slice(0, 41)), T = m.s.turn
    for (let n = 0; m.req && m.s.turn === T && m.s.winner == null && n < 80; n++) m.answer(m.req.p === 1 ? cpuChoice(m, 'expert', rng(seed * 31 + n)) : pass(m))
    return m.s.faintLog.some((f) => f.p === 0 && f.turn === T)
  }).length
  check(k === 2, `game 1012, turn 7, seeing every card: Expert knocks out a Cookie (${k} of 2 tries)`)
  W.seeAll = was
}
{
  // Jeff, 2026-12-21 (replay ZBkTqjgCr, Standard Red mirror): turn 3 a heal FLIP was paid with the only Trap 1 support could pay for; turn 6 Fire Spirit Cookie's
  // skill was paid for and aimed at nobody; turn 8 the knockout that could not fail (Xitang's free skill, Blooming Dancheong Jewel, Xitang's attack) was missed.
  const wasSee = W.seeAll
  W.seeAll = 1
  OLD.askPaid = false
  const r = JSON.parse(readFileSync(new URL('./records/replay-ZBkTqjgCr.json', import.meta.url), 'utf8'))[0] as { match: { setup: Setup; answers: number[] } }
  const to = (T: number, kind: string) => { const m = new Match({ ...r.match.setup }); let k = 0; while (m.req && !(m.s.turn === T && m.req.p === 1 && m.req.kind === kind)) m.answer(r.match.answers[k++]); return m }
  // Jeff's side answers with a Trap whenever he can pay for one, the strongest answer against a sure knockout.
  const play = (T: number, seed: number) => {
    const m = to(T, 'main'), seen: string[] = []
    for (let k = 0; m.req && m.s.turn === T && m.s.winner == null && k < 80; k++) { const q = m.req, a = q.p === 1 ? cpuChoice(m, 'expert', rng(seed * 31 + k)) : 0; if (q.p === 1) seen.push(`${q.kind}:${q.opts[a].label}`); m.answer(a) }
    return { m, seen }
  }
  const paid = [1, 2, 3].filter((sd) => { const m = to(3, 'discard'); return m.req!.opts[cpuChoice(m, 'expert', rng(sd))].label !== 'Overhydrated Dough Swamp' }).length
  const nobody = [1, 2].filter((sd) => play(6, sd).seen.includes('target:None')).length
  const early = [1, 2].filter((sd) => play(2, sd).seen.includes('main:Fire Spirit Cookie: skill')).length
  const sure = [1, 2].filter((sd) => play(8, sd).m.s.faintLog.some((f) => f.p === 0 && f.turn === 8)).length
  OLD.askPaid = true
  W.seeAll = wasSee
  check(paid === 3, `replay ZBkTqjgCr, turn 3: the only Trap my support can pay for is not discarded for a heal FLIP (${paid} of 3 tries)`)
  check(early === 2, `replay ZBkTqjgCr, turn 2: Fire Spirit Cookie's skill is used when no attack worth a Trap can come next turn (${early} of 2 tries)`)
  check(nobody === 0, `replay ZBkTqjgCr, turn 6: Fire Spirit Cookie's skill is never aimed at nobody (${nobody} of 2 tries did)`)
  check(sure === 2, `replay ZBkTqjgCr, turn 8: the knockout that cannot fail is taken (${sure} of 2 tries)`)
}
{
  // Jeff, 2026-12-22 (study of all 182 replays): the empty spot stays empty on the other player's turn (6dErmBRqo turn 7: Smoked Cheese Cookie filled it), no
  // attack on a Cookie a ready Forbidden Grimoire would trash (aCZDKCaux turn 10: Rockstar Cookie into Yogurt Cream Cookie), and Purple starts Salt Cellar Cookie
  // (sXCyyAccg: Stardust Cookie). Expert sees every card, as on the site.
  const wasSee = W.seeAll
  W.seeAll = 1
  OLD.askPaid = false
  const recs = JSON.parse(readFileSync(new URL('./records/replays-2026-12-22.json', import.meta.url), 'utf8')) as { id: string; match: { setup: Setup; answers: number[] } }[]
  const pick = (id: string, n: number, seed: number) => { const r = recs.find((x) => x.id === id)!, m = Match.replay(r.match.setup, r.match.answers.slice(0, n)); return m.req!.opts[cpuChoice(m, 'expert', rng(seed))].label }
  const none = [1, 2, 3].map((sd) => pick('6dErmBRqo', 57, sd)), grim = [1, 2, 3].map((sd) => pick('aCZDKCaux', 100, sd)), start = pick('sXCyyAccg', 5, 1)
  OLD.askPaid = true
  W.seeAll = wasSee
  check(none.every((x) => x === 'Do not play a Cookie'), `replay 6dErmBRqo, turn 7: the empty spot stays empty on the other player's turn (${none.join(', ')})`)
  check(grim.every((x) => !/attacks Yogurt Cream Cookie/.test(x)), `replay aCZDKCaux, turn 10: no attack into a ready Forbidden Grimoire (${grim.join(', ')})`)
  check(start === 'Salt Cellar Cookie', `replay sXCyyAccg: Purple starts Salt Cellar Cookie (${start})`)
}
{
  // Jeff, 2026-12-22 (deck by deck study, the other decks): Black Arena attacks with Licorice Cookie before Skelecake Bomber (eMbm4MbMr turn 12), and Arena Green
  // answers with Cookie Windmill, not Piercing Arrow of Purity, when it holds both (53XiBLVH2 turn 14). Skills lean Expert, so one miss in four tries is fine.
  const wasSee = W.seeAll
  W.seeAll = 1
  const recs = JSON.parse(readFileSync(new URL('./records/replays-2026-12-22.json', import.meta.url), 'utf8')) as { id: string; match: { setup: Setup; answers: number[] } }[]
  const pick = (id: string, n: number, seed: number) => { const r = recs.find((x) => x.id === id)!, m = Match.replay(r.match.setup, r.match.answers.slice(0, n)); return m.req!.opts[cpuChoice(m, 'expert', rng(seed))].label }
  const arrow = [1, 2, 3, 4].map((sd) => pick('53XiBLVH2', 152, sd))
  OLD.askPaid = false
  const bomber = [1, 2, 3, 4].map((sd) => pick('eMbm4MbMr', 136, sd))
  OLD.askPaid = true
  W.seeAll = wasSee
  check(arrow.filter((x) => /Piercing Arrow/.test(x)).length <= 1, `replay 53XiBLVH2, turn 14: Cookie Windmill goes before Piercing Arrow of Purity (${arrow.join(', ')})`)
  check(bomber.filter((x) => /^Skelecake Bomber attacks/.test(x)).length <= 1, `replay eMbm4MbMr, turn 12: Licorice Cookie attacks before Skelecake Bomber (${bomber.join(', ')})`)
}
{
  // Jeff, 2026-12-22 (his red games bqcmXXVCA and goM8eAKB2): Shining Glitter Cookie comes out going second, no draw when the next Refresh loses the game, a paid
  // Trap goes on the attacker, nothing is discarded for more damage on a Cookie already gone, and Red Timekeeper Cookie waits for a deck that moves its Cookies.
  const wasSee = W.seeAll
  W.seeAll = 1
  const recs = JSON.parse(readFileSync(new URL('./records/replays-red-2026-12-22.json', import.meta.url), 'utf8')) as { id: string; match: { setup: Setup; answers: number[] } }[]
  const pick = (id: string, n: number, seed: number) => { forgetPlans(); const r = recs.find((x) => x.id === id)!, m = Match.replay(r.match.setup, r.match.answers.slice(0, n)); return m.req!.opts[cpuChoice(m, 'expert', rng(seed))].label }
  const three = (id: string, n: number) => [1, 2, 3].map((sd) => pick(id, n, sd))
  const glitter = three('bqcmXXVCA', 59), draw = three('bqcmXXVCA', 176), trap = three('bqcmXXVCA', 122), gone = three('goM8eAKB2', 148), refill = three('goM8eAKB2', 121), first = three('goM8eAKB2', 105)
  W.seeAll = wasSee
  check(glitter.filter((x) => /Shining Glitter/.test(x)).length >= 2, `replay bqcmXXVCA, turn 8: Shining Glitter Cookie comes out of the Extra Deck going second (${glitter.join(', ')})`)
  check(draw.every((x) => x === 'Draw 0'), `replay bqcmXXVCA, turn 16: no draw when the next Refresh loses the game (${draw.join(', ')})`)
  check(trap.every((x) => x === 'Bacon Roll Cookie'), `replay bqcmXXVCA, turn 14: the paid Trap goes on the attacker (${trap.join(', ')})`)
  check(gone.every((x) => x === 'Skip'), `replay goM8eAKB2, turn 12: no discard for damage on a Cookie already gone (${gone.join(', ')})`)
  check(refill.every((x) => !/Timekeeper/.test(x)), `replay goM8eAKB2, turn 11: Red Timekeeper Cookie is not the refill against a deck that moves no Cookies (${refill.join(', ')})`)
  check(first.filter((x) => /^Play Xitang/.test(x)).length >= 2, `replay goM8eAKB2, turn 10: Xitang Cookie and its free hit come first (${first.join(', ')})`)
}
{
  // Jeff, 2026-12-26: a win by leaving the other player no Cookie in the battle area and none in hand is found (HtddEP4w3 turn 14, ZaAEEuRqe turn 8), and Red Arena
  // puts a second Arena Cookie out early instead of passing with one (fTctohtVs turns 3 and 7).
  const wasSee = W.seeAll
  W.seeAll = 1
  const recs = JSON.parse(readFileSync(new URL('./records/replays-2026-12-26.json', import.meta.url), 'utf8')) as { id: string; match: { setup: Setup; answers: number[] } }[]
  OLD.askPaid = false
  const at = (id: string, n: number) => { const r = recs.find((x) => x.id === id)!; forgetPlans(); return Match.replay({ ...r.match.setup }, r.match.answers.slice(0, n)) } // each try starts fresh: the win finder remembers a turn by its setup, the planner by its seed
  const wins = (id: string, n: number, seed: number) => {
    const m = at(id, n), me = m.req!.p, turn = m.s.turn, rnd = rng(seed)
    while (m.req && m.s.turn === turn) m.answer(m.req.p === me ? cpuChoice(m, 'expert', rnd) : cpuChoice(m, 'normal', rnd))
    return m.s.winner === me
  }
  const holly = [1, 2, 3].map((sd) => wins('HtddEP4w3', 169, sd)), hound = [1, 2, 3].map((sd) => wins('ZaAEEuRqe', 73, sd))
  const pick = (n: number, seed: number) => { const m = at('fTctohtVs', n); return m.req!.opts[cpuChoice(m, 'expert', rng(seed))].label }
  const t3 = [1, 2, 3].map((sd) => pick(20, sd)), t7 = [1, 2, 3].map((sd) => pick(45, sd))
  OLD.askPaid = true
  W.seeAll = wasSee
  check(holly.every(Boolean), `replay HtddEP4w3, turn 14: both Hollyberry Cookies faint and the game is won (${holly.join(', ')})`)
  check(hound.filter(Boolean).length >= 2, `replay ZaAEEuRqe, turn 8: the last Cookie faints and the game is won (${hound.join(', ')})`)
  check(t3.filter((x) => /^Play /.test(x)).length >= 2, `replay fTctohtVs, turn 3: Red Arena puts a second Cookie out (${t3.join(', ')})`)
  check(t7.filter((x) => /^Play /.test(x)).length >= 2, `replay fTctohtVs, turn 7: Red Arena puts a second Cookie out (${t7.join(', ')})`)
}
{
  // Jeff, 2026-12-30: Starfruit Cookie trashes a Cookie with high HP, not nobody (WYRmm4diX turn 4); no 1 HP Cookie next to the main one late (turn 10); General Jujube Cookie
  // discards the Trap, not one of the last two Cookies (q3yR3o6aP turn 11); Eternal Sugar Cookie LV.2 before Mozzarella Cookie (hZF4kACZt turn 9); LV.2 Mystic Flour Cookie's
  // skill is not paid when no Cookie of theirs has 5 HP (CcmhEEoAk turns 7 and 9).
  const wasSee = W.seeAll
  W.seeAll = 1
  const recs = JSON.parse(readFileSync(new URL('./records/replays-2026-12-29.json', import.meta.url), 'utf8')) as { id: string; match: { setup: Setup; answers: number[] } }[]
  OLD.askPaid = false
  const pick = (id: string, n: number, seed: number) => { const r = recs.find((x) => x.id === id)!; forgetPlans(); const m = Match.replay({ ...r.match.setup }, r.match.answers.slice(0, n)); return m.req!.opts[cpuChoice(m, 'expert', rng(seed))].label }
  const three = (id: string, n: number) => [1, 2, 3].map((sd) => pick(id, n, sd))
  const tuck = three('WYRmm4diX', 35), small = three('WYRmm4diX', 109), jujube = three('q3yR3o6aP', 110), sugar = three('hZF4kACZt', 56), flour = [...three('CcmhEEoAk', 53), ...three('CcmhEEoAk', 75)], fresh = three('2MBXqDT7Y', 97), hurt = three('2MBXqDT7Y', 93), high = three('rhL7ar9eY', 65)
  OLD.askPaid = true
  W.seeAll = wasSee
  check(tuck.every((x) => /Xitang/.test(x)), `replay WYRmm4diX, turn 4: Starfruit Cookie trashes the 4 HP Xitang Cookie (${tuck.join(', ')})`)
  check(high.every((x) => /Xiaolongbao/.test(x)), `replay rhL7ar9eY, turn 8: Little Star trashes the 4 HP Xiaolongbao Cookie, not the 2 HP Snapdragon Cookie (${high.join(', ')})`)
  check(fresh.every((x) => x === 'Skip') && hurt.every((x) => x === 'Use'), `replay 2MBXqDT7Y, turn 10: with nobody to trash, Starfruit Cookie tucks its own hurt Stardust Cookie, not a fresh Starfruit Cookie (${hurt.join(', ')} / ${fresh.join(', ')})`)
  check(small.every((x) => !/^Play Skater/.test(x)), `replay WYRmm4diX, turn 10: no 1 HP Skater Cookie next to Dark Cacao Cookie (${small.join(', ')})`)
  check(jujube.every((x) => /Dough Swamp/.test(x)), `replay q3yR3o6aP, turn 11: the Trap is discarded, not one of the last two Cookies (${jujube.join(', ')})`)
  check(sugar.every((x) => /Eternal Sugar/.test(x)), `replay hZF4kACZt, turn 9: Eternal Sugar Cookie fills the empty battle area (${sugar.join(', ')})`)
  check(flour.every((x) => !/skill/i.test(x)), `replay CcmhEEoAk, turns 7 and 9: Mystic Flour Cookie's skill is not paid for nothing (${flour.join(', ')})`)
}
{
  // Jeff's yes, 2026-12-30 (his Red Shadow Milk mirror M2iAC7Sdp). Turn 6: once his new Affogato Cookie is out, the turn is planned again and Blooming Dancheong Jewel is used on it, not
  // the old plan's "End turn". Turn 11: the Cookie Parfait Cookie brings in faints too, so Shadow Milk Cookie comes out next turn; not with one already out (Jeff's side, turn 12).
  const wasSee = W.seeAll
  W.seeAll = 1
  const r = (JSON.parse(readFileSync(new URL('./records/replays-2026-12-30.json', import.meta.url), 'utf8')) as { id: string; match: { setup: Setup; answers: number[] } }[])[0]
  OLD.askPaid = false
  const upTo = (n: number) => { forgetPlans(); return Match.replay({ ...r.match.setup }, r.match.answers.slice(0, n)) }
  const pick = (n: number, seed: number) => { const m = upTo(n); return m.req!.opts[cpuChoice(m, 'expert', rng(seed))].label }
  const three = (n: number) => [1, 2, 3].map((sd) => pick(n, sd))
  // The turn from the Cookie it plays on, with the plan kept as in a match. Jeff's side answers as he did: no Trap, Basil Pesto Cookie comes in, its On Play, then Affogato Cookie.
  const jewel = [1, 2, 3].map((sd) => {
    const m = upTo(38), rnd = rng(sd * 991), said: string[] = []
    while (m.req && m.s.turn === 6) {
      const q = m.req, at = (t: string) => Math.max(0, q.opts.findIndex((o) => o.label.startsWith(t)))
      const a = q.p === 1 ? cpuChoice(m, 'expert', rnd) : q.kind === 'trap' ? at('Do nothing') : q.kind === 'take' ? at('Basil') : q.kind === 'replace' ? at(m.cookies(0).length ? 'Do not' : 'Play Affogato') : q.kind === 'draw' ? at('Draw 1') : 0
      if (q.p === 1 && q.kind === 'main') said.push(q.opts[a].label)
      m.answer(a)
    }
    return said.some((x) => /Dancheong Jewel/.test(x))
  })
  // Turn 8 (Jeff, 2026-12-30: "usually jewel is better before attacking anyway, case to case basis still"): the Jewel goes before Basil Pesto Cookie's attack.
  const first = [1, 2, 3].map((sd) => {
    const m = upTo(61), rnd = rng(sd * 991)
    while (m.req && m.s.turn === 8) {
      const q = m.req, a = q.p === 1 ? cpuChoice(m, 'expert', rnd) : habit(m, 'normal', rnd), o = q.opts[a]
      if (q.p === 1 && q.kind === 'main' && (o.t === 'attack' || /Dancheong Jewel/.test(o.label))) return o.t
      m.answer(a)
    }
    return 'none'
  })
  const combo = three(105), pesto = three(44), out = three(122)
  OLD.askPaid = true
  W.seeAll = wasSee
  check(jewel.filter(Boolean).length >= 2, `replay M2iAC7Sdp, turn 6: the turn is planned again when a new Cookie of theirs comes in, and the Jewel is used (${jewel.join(', ')})`)
  check(first.filter((x) => x === 'item').length >= 2, `replay M2iAC7Sdp, turn 8: Blooming Dancheong Jewel goes before the attack (${first.join(', ')})`)
  check(combo.filter((x) => /Agar/.test(x)).length >= 2, `replay M2iAC7Sdp, turn 11: Parfait Cookie brings in Agar Agar Cookie, which faints too (${combo.join(', ')})`)
  check(pesto.every((x) => x === 'Use'), `replay M2iAC7Sdp, turn 6, Jeff's side: Basil Pesto Cookie pays its On Play so it faints too (${pesto.join(', ')})`)
  check(out.filter((x) => x === 'None').length >= 2, `replay M2iAC7Sdp, turn 12, Jeff's side: nothing is brought in with Shadow Milk Cookie already out (${out.join(', ')})`)
}
{
  // Jeff's yes, 2026-12-30 (his Red Shadow Milk mirror roYSJ8745, turn 6): Shadow Milk Cookie hits his Shadow Milk Cookie and takes 1 HP, not a 1 HP LV.1 with the support that needs.
  // And his own find: Blooming Dancheong Jewel does not go on Knight Cookie, which faints by itself at the end of the turn next to a second Cookie.
  const wasSee = W.seeAll
  W.seeAll = 1
  OLD.askPaid = false
  const r = (JSON.parse(readFileSync(new URL('./records/replays-2026-12-30.json', import.meta.url), 'utf8')) as { id: string; match: { setup: Setup; answers: number[] } }[]).find((x) => x.id === 'roYSJ8745')!
  const three = (n: number) => [1, 2, 3].map((sd) => { forgetPlans(); const m = Match.replay({ ...r.match.setup }, r.match.answers.slice(0, n)); return m.req!.opts[cpuChoice(m, 'expert', rng(sd))].label })
  const trade = three(41), jewelOn = three(47)
  // The whole turn from its support question: Blooming Dancheong Jewel first (switch jewelFirst) would take the support Shadow Milk Cookie needs for that attack.
  const whole = [1, 2, 3].map((sd) => {
    forgetPlans()
    const m = Match.replay({ ...r.match.setup }, r.match.answers.slice(0, 38)), me = m.req!.p, t = m.s.turn, rnd = rng(sd * 991)
    while (m.req && m.s.turn === t) {
      const q = m.req, x = q.opts[cpuChoice(m, 'expert', rnd)]
      if (q.p === me && q.kind === 'main' && (x.t === 'attack' || /Jewel/.test(x.label))) return x.label
      m.answer(q.opts.indexOf(x))
    }
    return 'neither'
  })
  OLD.askPaid = true
  W.seeAll = wasSee
  check(trade.filter((x) => /^Shadow Milk Cookie attacks Shadow Milk/.test(x)).length >= 2, `replay roYSJ8745, turn 6: Shadow Milk Cookie attacks his Shadow Milk Cookie (${trade.join(', ')})`)
  check(whole.filter((x) => /^Shadow Milk Cookie attacks Shadow Milk/.test(x)).length >= 2, `replay roYSJ8745, turn 6 from its start: that attack comes before the Jewel (${whole.join(', ')})`)
  check(jewelOn.filter((x) => /Shadow Milk/.test(x)).length >= 2, `replay roYSJ8745, turn 6: the Jewel does not go on Knight Cookie, which faints by itself (${jewelOn.join(', ')})`)
}
{
  // Jeff's yes, 2026-12-30 (his Hound Deck mirror jfAjWch7Q): the practice player never makes Red Velvet Cookie itself faint; his turn 6 (a Cake Hound comes down, Red Velvet Cookie attacks,
  // the Cake Hound faints, its skill for 1 more); no lone Red Velvet Cookie to support on turn 7; Desert Oasis is not left for after the attack on turn 9.
  const wasSee = W.seeAll
  W.seeAll = 1
  OLD.askPaid = false
  const r = (JSON.parse(readFileSync(new URL('./records/replays-2026-12-30.json', import.meta.url), 'utf8')) as { id: string; match: { setup: Setup; answers: number[] } }[]).find((x) => x.id === 'jfAjWch7Q')!
  const upTo = (n: number) => { forgetPlans(); return Match.replay({ ...r.match.setup }, r.match.answers.slice(0, n)) }
  const who = [56, 81, 121, 151, 195].map((n) => { const m = upTo(n); return m.req!.opts[habit(m, 'normal', rng(3))].label })
  const turn = (n: number) => [1, 2, 3].map((sd) => {
    const m = upTo(n), me = m.req!.p, t = m.s.turn, rnd = rng(sd * 991), said: string[] = []
    while (m.req && m.s.turn === t) {
      const q = m.req, a = q.p === me ? cpuChoice(m, 'expert', rnd) : habit(m, 'normal', rnd)
      if (q.p === me && ['main', 'support'].includes(q.kind)) said.push(q.opts[a].label)
      m.answer(a)
    }
    return said
  })
  const six = turn(52), seven = turn(64), nine = turn(90)
  OLD.askPaid = true
  W.seeAll = wasSee
  const at = (l: string[], re: RegExp) => l.findIndex((x) => re.test(x))
  const last = (l: string[], re: RegExp) => l.reduce((b, x, i) => (re.test(x) ? i : b), -1)
  check(who.every((x) => /Cake Hound/.test(x)), `replay jfAjWch7Q: Red Velvet Cookie's attack makes the Cake Hound faint in the practice games (${who.join(', ')})`)
  check(six.filter((l) => at(l, /^Play Pomegranate Cake|^Play Choco Cake/) >= 0 && at(l, /^Play/) < at(l, /^Red Velvet Cookie attacks/) && at(l, /^Red Velvet Cookie attacks/) < at(l, /^Red Velvet Cookie: skill/)).length >= 2, `replay jfAjWch7Q, turn 6, Jeff's side: Cake Hound, Red Velvet Cookie's attack, then its skill (${six.map((l) => l.join(' > ')).join(' | ')})`)
  check(seven.filter((l) => !/^Red Velvet/.test(l[0])).length >= 2, `replay jfAjWch7Q, turn 7: the only Red Velvet Cookie does not go to support (${seven.map((l) => l[0]).join(', ')})`)
  check(nine.filter((l) => at(l, /attacks/) >= 0 && last(l, /^Desert Oasis: use/) < last(l, /attacks/)).length >= 2, `replay jfAjWch7Q, turn 9: it attacks, and Desert Oasis is not used after the last attack (${nine.map((l) => l.join(' > ')).join(' | ')})`)
}
{
  // Jeff, 2026-12-30 (his Eternal Sugar mirror XfKChiRso, turn 15; "yes i would"): Shadow Milk Cookie throws Pistachio Cookie away and its damage finishes Cream Ferret Cookie on 1 HP, not Wedding Cake Cookie on 6.
  const wasSee = W.seeAll
  W.seeAll = 1
  OLD.askPaid = false
  const r = (JSON.parse(readFileSync(new URL('./records/replays-2026-12-30.json', import.meta.url), 'utf8')) as { id: string; match: { setup: Setup; answers: number[] } }[]).find((x) => x.id === 'XfKChiRso')!
  const finish = [1, 2, 3].map((sd) => {
    forgetPlans()
    const m = Match.replay({ ...r.match.setup }, r.match.answers.slice(0, 160)), me = m.req!.p, rnd = rng(sd * 991)
    while (m.req && m.req.p === me && m.req.kind !== 'main') {
      const q = m.req, x = q.opts[cpuChoice(m, 'expert', rnd)]
      if (x.t === 'no' || q.kind === 'target') return x.label
      m.answer(q.opts.indexOf(x))
    }
    return 'nothing'
  })
  OLD.askPaid = true
  W.seeAll = wasSee
  check(finish.every((x) => /Cream Ferret/.test(x)), `replay XfKChiRso, turn 15: Shadow Milk Cookie throws Pistachio Cookie away to finish Cream Ferret Cookie (${finish.join(', ')})`)
}
{
  // Jeff's answers, 2026-12-30 (his Standard Red mirror qg7iUQg3Y; "case to case but its a good play", and yes to Mala Longxia Cookie's return): Fire Spirit Cookie is knocked out, Mala Longxia Cookie
  // goes back to hand and Blooming Dancheong Cookie comes out of the Extra Deck, on turn 6 and on turn 8.
  const wasSee = W.seeAll
  W.seeAll = 1
  OLD.askPaid = false
  const r = (JSON.parse(readFileSync(new URL('./records/replays-2026-12-30.json', import.meta.url), 'utf8')) as { id: string; match: { setup: Setup; answers: number[] } }[]).find((x) => x.id === 'qg7iUQg3Y')!
  const turn = (n: number) => [1, 2, 3].map((sd) => {
    forgetPlans()
    const m = Match.replay({ ...r.match.setup }, r.match.answers.slice(0, n)), me = m.req!.p, t = m.s.turn, rnd = rng(sd * 991), said: string[] = []
    while (m.req && m.s.turn === t) {
      const q = m.req, a = q.p === me ? cpuChoice(m, 'expert', rnd) : habit(m, 'normal', rnd)
      if (q.p === me && ['main', 'optional'].includes(q.kind)) said.push(q.opts[a].label)
      m.answer(a)
    }
    return said.join(' > ')
  })
  const six = turn(46), eight = turn(68)
  OLD.askPaid = true
  W.seeAll = wasSee
  const good = (l: string) => /attacks Fire Spirit Cookie.*> Use > Play Blooming Dancheong Cookie from the Extra Deck/.test(l)
  check(six.filter(good).length >= 2, `replay qg7iUQg3Y, turn 6: Fire Spirit Cookie knocked out, Mala Longxia Cookie back to hand, Blooming Dancheong Cookie out (${six.join(' | ')})`)
  check(eight.filter(good).length >= 2, `replay qg7iUQg3Y, turn 8: the same (${eight.join(' | ')})`)
}
{
  // Jeff's yes, 2026-12-30 (his Hollyberry mirror NfvBkoR55): two copies of one Cookie are told apart in a plan, and a Cookie that lived through the attack is knocked out by the skill after it.
  const wasSee = W.seeAll
  W.seeAll = 1
  OLD.askPaid = false
  const r = (JSON.parse(readFileSync(new URL('./records/replays-2026-12-30.json', import.meta.url), 'utf8')) as { id: string; match: { setup: Setup; answers: number[] } }[]).find((x) => x.id === 'NfvBkoR55')!
  const upTo = (n: number) => { forgetPlans(); return Match.replay({ ...r.match.setup }, r.match.answers.slice(0, n)) }
  // Turn 9 from its first attack, with Jeff's own answers (Frozen Flame on the attacked Cookie, Agar Agar Cookie's FLIP).
  const nine = [1, 2, 3].map((sd) => {
    const m = upTo(52), rnd = rng(sd * 991), ko = () => !m.cookies(0).some((c) => c.uid === 47)
    while (m.req && m.s.turn === 9 && !ko()) {
      const q = m.req, find = (re: RegExp) => q.opts.findIndex((o) => re.test(o.label))
      const his = q.p === 1 ? -1 : q.kind === 'trap' ? find(/Frozen Flame/) : q.kind === 'flip' ? find(/Use FLIP/) : q.kind === 'discard' ? find(/Oath/) : q.kind === 'target' ? q.opts.findIndex((o) => o.uid === m.fight?.target) : -1
      m.answer(q.p === 1 ? cpuChoice(m, 'expert', rnd) : his >= 0 ? his : habit(m, 'normal', rnd))
    }
    return ko() ? 'knocked out' : 'missed'
  })
  const pay = [1, 2, 3].map((sd) => { const m = upTo(141); return m.req!.opts[cpuChoice(m, 'expert', rng(sd * 991))].label })
  OLD.askPaid = true
  W.seeAll = wasSee
  check(nine.filter((x) => x === 'knocked out').length >= 2, `replay NfvBkoR55, turn 9: the hurt Hollyberry Cookie is knocked out, not the other copy hit (${nine.join(', ')})`)
  check(pay.filter((x) => x === 'Skip').length >= 2, `replay NfvBkoR55, turn 15: at break LV.8 Fire Spirit Cookie does not pay HP for damage that knocks nothing out (${pay.join(', ')})`)
}
{
  // Jeff's yes, 2026-12-30 (his Hound Deck mirror JGhdjdrJo): no support paid for Cake Monster Army Cookie's skill with nothing to bring back (turn 5) or no free place (turn 13), and with
  // Red Velvet Cookie still out the empty place stays empty on his turn, late in the game too (turns 12 and 14).
  const wasSee = W.seeAll
  W.seeAll = 1
  OLD.askPaid = false
  const r = (JSON.parse(readFileSync(new URL('./records/replays-2026-12-30.json', import.meta.url), 'utf8')) as { id: string; match: { setup: Setup; answers: number[] } }[]).find((x) => x.id === 'JGhdjdrJo')!
  const at = (n: number) => [1, 2, 3].map((sd) => { forgetPlans(); const m = Match.replay({ ...r.match.setup }, r.match.answers.slice(0, n)); return m.req!.opts[cpuChoice(m, 'expert', rng(sd * 991))].label })
  const skill = [23, 166].map((n) => at(n)), spot = [149, 184].map((n) => at(n))
  OLD.askPaid = true
  W.seeAll = wasSee
  check(skill.flat().every((x) => !/Army Cookie: skill/.test(x)), `replay JGhdjdrJo, turns 5 and 13: Cake Monster Army Cookie's skill is not used when it can bring nothing back (${skill.map((x) => x.join(', ')).join(' | ')})`)
  check(spot.flat().every((x) => /Do not play/.test(x)), `replay JGhdjdrJo, turns 12 and 14: with Red Velvet Cookie still out the place stays empty (${spot.map((x) => x.join(', ')).join(' | ')})`)
}
{
  // Jeff's yes, 2026-12-30 (three Standard Red mirrors): Agar Agar Cookie does not come down next to another Cookie to finish Fire Spirit Cookie (QPknagXp8 and etgbtsvrn, turn 9), Blooming Dancheong Jewel
  // is not thrown into the support area late in the game (Lnpf9hZCu, turn 13), and Yeot Cookie stands in front of Timekeeper Cookie at break LV.8 (QPknagXp8, turn 10).
  const wasSee = W.seeAll
  W.seeAll = 1
  OLD.askPaid = false
  const all = JSON.parse(readFileSync(new URL('./records/replays-2026-12-30.json', import.meta.url), 'utf8')) as { id: string; match: { setup: Setup; answers: number[] } }[]
  const upTo = (id: string, n: number) => { const r = all.find((x) => x.id === id)!; forgetPlans(); return Match.replay({ ...r.match.setup }, r.match.answers.slice(0, n)) }
  const picks = (id: string, n: number) => [1, 2, 3].map((sd) => { const m = upTo(id, n); return m.req!.opts[cpuChoice(m, 'expert', rng(sd * 991))].label })
  const turn = (id: string, n: number) => [1, 2, 3].map((sd) => {
    const m = upTo(id, n), rnd = rng(sd * 991), t = m.s.turn, me = m.req!.p, said: string[] = []
    while (m.req && m.s.turn === t) {
      const q = m.req, a = q.p === me ? cpuChoice(m, 'expert', rnd) : habit(m, 'normal', rnd)
      if (q.p === me && q.kind === 'main') said.push(q.opts[a].label)
      m.answer(a)
    }
    return said.join(' > ')
  })
  const nine = [turn('QPknagXp8', 88), turn('etgbtsvrn', 61)], jewel = picks('Lnpf9hZCu', 149), front = picks('QPknagXp8', 119)
  OLD.askPaid = true
  W.seeAll = wasSee
  check(nine.every((x) => x.filter((l) => !/Play Agar Agar/.test(l)).length >= 2), `replays QPknagXp8 and etgbtsvrn, turn 9: Agar Agar Cookie stays in hand (${nine.map((x) => x.join(' | ')).join(' || ')})`)
  check(jewel.filter((x) => !/Jewel/.test(x)).length >= 2, `replay Lnpf9hZCu, turn 13: Blooming Dancheong Jewel is kept, not put in the support area (${jewel.join(', ')})`)
  check(front.filter((x) => /Yeot/.test(x)).length >= 2, `replay QPknagXp8, turn 10: at break LV.8 Yeot Cookie comes down before Timekeeper Cookie (${front.join(', ')})`)
}
{
  // Jeff's yes, 2026-12-30 (replay fpetcMoQ6, turn 6): Spoiler Raid's free -1 already stops Fire Spirit Cookie's attack of 1, so its extra is not paid, at any level.
  const wasSee = W.seeAll
  W.seeAll = 1
  OLD.askPaid = false
  const r = (JSON.parse(readFileSync(new URL('./records/replays-2026-12-30.json', import.meta.url), 'utf8')) as { id: string; match: { setup: Setup; answers: number[] } }[]).find((x) => x.id === 'fpetcMoQ6')!
  const said = (['beginner', 'easy', 'normal', 'hard', 'expert'] as const).map((lv) => [1, 2, 3, 4, 5].map((sd) => { forgetPlans(); const m = Match.replay({ ...r.match.setup }, r.match.answers.slice(0, 56)); return m.req!.opts[cpuChoice(m, lv, rng(sd * 991))].label }))
  OLD.askPaid = true
  W.seeAll = wasSee
  check(said.flat().every((x) => x === 'Skip'), `replay fpetcMoQ6, turn 6: Spoiler Raid's extra is not paid against an attack already at 0 (${said.map((x) => x.join(', ')).join(' | ')})`)
}
{
  // Jeff's yes, 2026-12-30 (his Standard Red mirror xsYwSGyjx): Xitang Cookie's free skill is used before Fire Spirit Cookie's takes away its target (turn 3), the attack into Overhydrated Dough
  // Swamp is weighed against the skills and support kept for a Trap (turn 5), and General Jujube Cookie's double attack is among the turns weighed (turn 9).
  const wasSee = W.seeAll
  W.seeAll = 1
  OLD.askPaid = false
  const r = (JSON.parse(readFileSync(new URL('./records/replays-2026-12-30.json', import.meta.url), 'utf8')) as { id: string; match: { setup: Setup; answers: number[] } }[]).find((x) => x.id === 'xsYwSGyjx')!
  const turn = (n: number) => [1, 2, 3].map((sd) => {
    forgetPlans()
    const m = Match.replay({ ...r.match.setup }, r.match.answers.slice(0, n)), rnd = rng(sd * 991), t = m.s.turn, me = m.req!.p, said: string[] = []
    while (m.req && m.s.turn === t) {
      const q = m.req, a = q.p === me ? cpuChoice(m, 'expert', rnd) : habit(m, 'normal', rnd)
      if (q.p === me && (q.kind === 'main' || q.kind === 'target')) said.push(q.opts[a].label)
      m.answer(a)
    }
    return said.join(' > ')
  })
  const three = turn(20), five = turn(32), nine = turn(70)
  OLD.askPaid = true
  W.seeAll = wasSee
  check(three.filter((x) => !/Play Xitang/.test(x) || /Xitang Cookie: skill > Xiaolongbao/.test(x)).length >= 2, `replay xsYwSGyjx, turn 3: Xitang Cookie does not come down for nothing (${three.join(' | ')})`)
  check(five.filter((x) => !/Xitang Cookie attacks/.test(x)).length >= 2, `replay xsYwSGyjx, turn 5: no attack into Overhydrated Dough Swamp with all the support (${five.join(' | ')})`)
  check(nine.filter((x) => /General Jujube Cookie attacks/.test(x) && /Xitang Cookie attacks/.test(x)).length >= 2, `replay xsYwSGyjx, turn 9: General Jujube Cookie and Xitang Cookie both attack (${nine.join(' | ')})`)
}
{
  // Jeff's yes, 2026-12-31 (his Standard Red mirror xBXmRJRwN): General Jujube Cookie's skill is not used after Spoiler Raid stopped its knockout (turn 6), and his 1 HP Snapdragon Cookie
  // is not left alone for Fire Spirit Cookie (turn 8). He answers as he did in the game.
  const wasSee = W.seeAll
  W.seeAll = 1
  OLD.askPaid = false
  const r = (JSON.parse(readFileSync(new URL('./records/replays-2026-12-31.json', import.meta.url), 'utf8')) as { id: string; match: { setup: Setup; answers: number[] } }[]).find((x) => x.id === 'xBXmRJRwN')!
  const his = /^(Use (Spoiler Raid|Overhydrated Dough Swamp|FLIP)|Pay|General Jujube Cookie|Timekeeper Cookie|Fire Spirit Cookie|Draw 1|Do not play a Cookie)$/
  const turn = (n: number) => [1, 2, 3, 4].map((sd) => {
    forgetPlans()
    const m = Match.replay({ ...r.match.setup }, r.match.answers.slice(0, n)), rnd = rng(sd * 991), t = m.s.turn, me = m.req!.p, said: string[] = []
    let idle = false
    while (m.req && m.s.turn === t) {
      const q = m.req, h = q.opts.findIndex((o) => his.test(o.label)), a = q.p === me ? cpuChoice(m, 'expert', rnd) : h >= 0 ? h : habit(m, 'normal', rnd)
      if (q.p === me && q.kind === 'main') { said.push(q.opts[a].label); if (/General Jujube Cookie: skill/.test(q.opts[a].label) && m.cookies(1 - me as 0 | 1).length === 2) idle = true }
      m.answer(a)
    }
    return { said: said.join(' > '), idle }
  })
  const six = turn(39), eight = turn(62)
  OLD.askPaid = true
  W.seeAll = wasSee
  check(six.every((x) => !x.idle), `replay xBXmRJRwN, turn 6: General Jujube Cookie's skill is not used when nothing fainted (${six.map((x) => x.said).join(' | ')})`)
  check(eight.filter((x) => /attacks Snapdragon/.test(x.said)).length >= 3, `replay xBXmRJRwN, turn 8: the 1 HP Snapdragon Cookie is knocked out (${eight.map((x) => x.said).join(' | ')})`)
}
{
  // Jeff's yes, 2026-12-31 (his Standard Red mirror aQkPeAYWD): a FLIP card goes to support and Overhydrated Dough Swamp stays in hand (turns 3, 5, 7 and 9), no discard for a heal on a Cookie
  // that faints in the same hit (turns 6 and 10), the effect damage of an attack counts when a Trap is weighed (turn 12), and turn 9 leaves support for a Trap.
  const wasSee = W.seeAll
  W.seeAll = 1
  OLD.askPaid = false
  const r = (JSON.parse(readFileSync(new URL('./records/replays-2026-12-31.json', import.meta.url), 'utf8')) as { id: string; match: { setup: Setup; answers: number[] } }[]).find((x) => x.id === 'aQkPeAYWD')!
  const to = (n: number) => Match.replay({ ...r.match.setup }, r.match.answers.slice(0, n))
  const asks = (n: number, tries: number) => Array.from({ length: tries }, (_, z) => { forgetPlans(); const m = to(n); return m.req!.opts[cpuChoice(m, 'expert', rng(50 + z * 991))].label })
  const flip = /^(Peppercorn|Agar Agar|Candy Apple|Yeot) Cookie/
  for (const [n, want, what] of [[27, /^(?!Overhydrated)/, 'turn 3: Overhydrated Dough Swamp stays in hand'], [43, flip, 'turn 5: a FLIP card goes to support'], [66, flip, 'turn 7: a FLIP card goes to support'],
    [61, /^Skip$/, 'turn 6: no discard for a heal that does not save Xitang Cookie'], [121, /^Skip$/, 'turn 10: no discard for a heal that does not save Timekeeper Cookie'],
    [152, /^Use (Overhydrated Dough Swamp|Spoiler Raid)$/, "turn 12: a Trap that saves Blooming Dancheong Cookie from the attack and its effect damage"]] as const) {
    const got = asks(n, 3)
    check(got.every((l) => want.test(l)), `replay aQkPeAYWD, ${what} (${got.join(', ')})`)
  }
  // Jeff's turn 5: General Jujube Cookie knocks out Xitang Cookie and its skill readies 2 support for a Trap, instead of a second Xitang Cookie. "Always a case to case basis": the play-off picks it most tries, not every try.
  const second = [1, 2, 3, 4, 5, 6].map((sd) => { forgetPlans(); const m = to(43), rnd = rng(sd * 991), t = m.s.turn, me = m.req!.p; while (m.req && m.s.turn === t) { const q = m.req, i = q.p === me ? cpuChoice(m, 'expert', rnd) : habit(m, 'normal', rnd); if (q.p === me && q.opts[i].t === 'play') return q.opts[i].label; m.answer(i) } return '' })
  check(second.filter((l) => /General Jujube/.test(l)).length >= 2, `replay aQkPeAYWD, turn 5: General Jujube Cookie comes in for the knockout (${second.filter((l) => /General Jujube/.test(l)).length} of 6 tries)`)
  const left = [1, 2, 3].map((sd) => { forgetPlans(); const m = to(95), rnd = rng(sd * 991), t = m.s.turn, me = m.req!.p; let up = 0; while (m.req && m.s.turn === t) { const q = m.req; m.answer(q.p === me ? cpuChoice(m, 'expert', rnd) : habit(m, 'normal', rnd)); if (m.s.turn === t) up = m.active(me).length } return up })
  check(left.filter((n) => n >= 1).length >= 2, `replay aQkPeAYWD, turn 9: support is left for a Trap (${left.join(', ')} left)`)
  OLD.askPaid = true
  W.seeAll = wasSee
}
{
  // Jeff's yes, 2026-12-31 (scan of all saved games): the support card is weighed with the whole turn when Expert is low on Cookies (lastBody off). The Trap stays in hand and a
  // Cookie goes to support: Peppercorn Cookie, a FLIP card, most tries.
  const wasSee = W.seeAll
  W.seeAll = 1
  const rows31 = JSON.parse(readFileSync(new URL('./records/replays-2026-12-31.json', import.meta.url), 'utf8')) as { id: string; match: { setup: Setup; answers: number[] } }[]
  for (const [id, n, trap, what] of [['LYPNCWWwq', 52, 'Overhydrated Dough Swamp', 'turn 7'], ['m7r4AmGQj', 63, 'Spoiler Raid', 'turn 8']] as const) {
    const r = rows31.find((x) => x.id === id)!
    const got = Array.from({ length: 5 }, (_, z) => { forgetPlans(); const m = Match.replay({ ...r.match.setup }, r.match.answers.slice(0, n)); return m.req!.opts[cpuChoice(m, 'expert', rng(50 + z * 991))].label })
    check(got.every((l) => !l.startsWith(trap)) && got.filter((l) => l.startsWith('Peppercorn')).length >= 2, `replay ${id}, ${what}: ${trap} stays in hand, a FLIP card goes to support most tries (${got.join(', ')})`)
  }
  W.seeAll = wasSee
}
console.log(failed ? `${failed} FAILED` : 'All bot positions passed.')
process.exit(failed ? 1 : 0)

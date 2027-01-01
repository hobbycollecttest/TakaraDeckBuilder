// Card tests for the CookieRun engine: one real card at a time on an arranged board, played through the real game flow.
// Run: npx tsx tools/cookierun/cards-test.ts   (add -v to list every check; each check names the card it is about)
import { T, check, done } from './card-board.js'
import { readFileSync } from 'node:fs'
import { compile } from '../../src/sim/cr/text.js'
import { Match, type Req } from '../../src/sim/cr/engine.js'
const ALL_CARDS = JSON.parse(readFileSync(new URL('../../src/cookierun.json', import.meta.url), 'utf8')) as { no: string; alt: number; type: string; text: string }[]
const PEP = 'ST1-014' // Peperoncino Cookie: LV.3, 6 HP, no effect
const R1 = 'BS1-007', Y1 = 'BS1-032', B1 = 'BS2-032' // plain LV.1 Cookies (4 HP, 4 HP, ? HP)
const yes = (r: { opts: { t: string }[] }) => { const i = r.opts.findIndex((o) => o.t === 'yes'); return i < 0 ? undefined : i }

// ---- "that Cookie" when nothing was selected: the attacked Cookie ----
{
  const t = new T({ a: ['BS5-008'], b: [PEP], supA: 'RRR' })
  t.attack('BS5-008', PEP).till()
  check(t.hp(PEP) === 4, 'BS5-008 Chestnut Cookie: 1 damage, then 1 more because the attacked Cookie still has 3 HP or more')
  const u = new T({ a: ['BS5-008'], b: [{ no: PEP, hp: 3 }], supA: 'RRR' })
  u.attack('BS5-008', PEP).till()
  check(u.hp(PEP) === 2, 'BS5-008 Chestnut Cookie: no extra damage when the attacked Cookie is left with 2 HP')
}
{
  const t = new T({ a: ['BS5-024'], b: [{ no: PEP, hp: 3 }], supA: 'YYY' })
  t.attack('BS5-024', PEP).till()
  check(t.hp(PEP) === 1, 'BS5-024 Dr. Wasabi Cookie: 1 damage, then 1 more because the attacked Cookie has 2 HP or less')
  const u = new T({ a: ['BS5-024'], b: [PEP], supA: 'YYY' })
  u.attack('BS5-024', PEP).till()
  check(u.hp(PEP) === 5, 'BS5-024 Dr. Wasabi Cookie: no extra damage on a Cookie left with 5 HP')
}
{
  const t = new T({ a: ['BS4-009'], b: [R1, PEP], supA: 'RRR' })
  t.attack('BS4-009', R1).till()
  check(t.hp(R1) === 0 || t.hp(R1) === -1, 'BS4-009 Espresso Cookie: 3 damage and 1 more on a LV.2 or lower Cookie (a 4 HP LV.1 faints)')
  const u = new T({ a: ['BS4-009'], b: [PEP], supA: 'RRR' })
  u.attack('BS4-009', PEP).till()
  check(u.hp(PEP) === 3, 'BS4-009 Espresso Cookie: only 3 damage on a LV.3 Cookie')
}
{
  const t = new T({ a: ['BS5-012'], b: [PEP], supA: 'RRR' })
  t.attack('BS5-012', PEP).till()
  check(t.hp(PEP) === 4, 'BS5-012 Eggnog Cookie: 1 damage and 1 more on a LV.3 Cookie')
}
{
  const t = new T({ a: [{ no: 'BS5-098', hp: 3 }], b: [R1, PEP], supA: 'PPP' })
  t.attack('BS5-098', R1).till('main', yes)
  check(t.uid(R1, 1) < 0 && t.m.P(1).trash.some((u) => t.m.def(u).no === R1) && t.m.breakLv(1) === 0 && t.hp('BS5-098') === 2, 'BS5-098 Centipede Cookie: pays 1 HP and the attacked LV.1 Cookie goes to the trash, not the break area')
}
// ---- "that Cookie" after playing a Cookie ----
{
  const t = new T({ a: [PEP], b: [PEP], supA: 'PPP', handA: ['BS7-105'], trashA: ['BS7-104'] })
  t.pick((o) => o.t === 'item').till()
  check(t.hp('BS7-104') === 5, 'BS7-105 Golem Core: the [Arena] Cookie played from the trash gains +1 HP (4 becomes 5)')
}
{
  const t = new T({ a: [{ no: 'BS11-024', hp: 1 }], b: [PEP], supB: 'RRR', handA: [PEP, R1], turn: 1 })
  t.attack(PEP, 'BS11-024').till('main', (r) => (r.kind === 'take' || r.kind === 'replace' ? r.opts.findIndex((o) => o.label.includes('Peperoncino')) : undefined))
  check(t.hp(PEP, 0) === 7, 'BS11-024 Smoked Cheese Cookie: when it faints, the LV.3 Cookie played from hand gains +1 HP (6 becomes 7)')
}
// ---- "that Cookie" is the one that paid the cost ----
{
  const t = new T({ a: [Y1], b: [PEP], supA: 'YYY', stageA: 'BS10-040' })
  const before = t.hp(Y1)
  t.pick((o) => o.t === 'skill').till()
  check(t.hp(Y1) === before && t.m.P(0).trash.length === 1, 'BS10-040 Sugar Paradise: the Cookie that paid 1 HP gains +1 HP back (a new top HP card)')
}
{
  const t = new T({ a: ['BS7-012'], b: [PEP], supA: 'RRR' })
  t.pick((o) => o.t === 'skill').till()
  check(t.has((o) => o.t === 'attack' && / for 3$/.test(o.label)) && t.hp('BS7-012') === 4, 'BS7-012 Sachertorte Cookie: the Cookie that paid 1 HP gains +1 attack damage this turn')
}
{
  const t = new T({ a: [PEP], b: [PEP], supA: 'RRRR', stageA: 'BS5-022' })
  t.pick((o) => o.t === 'skill').till()
  check(t.has((o) => o.t === 'attack' && / for 4$/.test(o.label)) && t.hp(PEP, 0) === 5, "BS5-022 Pitaya Dragon Cookie's Nest: the LV.2 or higher Cookie that paid 1 HP gains +1 attack damage")
}
{
  const t = new T({ a: ['BS8-043', { no: PEP, hp: 2 }], b: [PEP], supA: 'YYY' })
  const c = t.ck(PEP, 0)!
  c.from = 'brk'; c.at = t.m.s.turn
  ;(t.m.s.seen.n[0] as Record<string, number>)['from:brk'] = 1; (t.m.s.seen.n[0] as Record<string, number>)['from:brk:3'] = 1
  t.req.opts.splice(0, t.req.opts.length, ...t.m.mainOpts(0))
  t.pick((o) => o.t === 'skill').till()
  check(t.hp(PEP, 0) === 3, 'BS8-043 Fettuccine Cookie: the LV.3 Cookie played from the break area this turn gains +1 HP')
}
// ---- "this Cookie" on an Item or Stage is the selected Cookie ----
{
  const t = new T({ a: [R1], b: [PEP], supA: 'RRR', handA: ['BS4-019'] })
  const before = t.hp(R1)
  t.pick((o) => o.t === 'item').till()
  check(t.hp(R1) === before - 1 && t.hp(PEP) === 5, 'BS4-019 Ring of Eternal Flame: the selected [R] Cookie loses 1 HP card, then an opposing Cookie takes 1 damage')
}
{
  const t = new T({ a: [R1], b: [PEP], supA: 'RRR', stageA: 'BS3-023' })
  const before = t.hp(R1), hand = t.m.P(0).hand.length
  t.pick((o) => o.t === 'skill').till('main', (r) => (r.kind === 'mode' ? 1 : undefined))
  check(t.hp(R1) === before - 1 && t.m.P(0).hand.length === hand + 1, 'BS3-023 Passionate Hollyberry Kingdom, second choice: the top HP card of the selected Cookie returns to hand')
}
// ---- Net Cookie played as a replacement in the opponent's turn ----
{
  const t = new T({ a: [{ no: R1, hp: 1 }], b: [PEP], supB: 'RRRR', handA: ['BS11-054'], handB: [R1, R1, R1], turn: 1 })
  t.attack(PEP, R1).till('main', (r) => (r.kind === 'replace' ? 0 : undefined))
  check(t.uid('BS11-054', 0) >= 0 && t.m.s.mods.some((m) => m.k === 'noAttack' && m.n === 2), 'BS11-054 Net Cookie: its On Play works when it is played as a replacement')
  t.pick((o) => o.t === 'end').till().pick((o) => o.t === 'end').till()
  check(t.req.p === 1 && t.m.s.turn === 6 && t.m.attackTax(1, t.uid(PEP, 1)) === 2, "BS11-054 Net Cookie: played in the opponent's turn, it still holds through the opponent's next turn")
  t.pick((o) => o.t === 'end').till()
  check(!t.m.s.mods.some((m) => m.k === 'noAttack'), "BS11-054 Net Cookie: it ends with that turn")
}
// ---- Extra Deck Cookies that mass play never reached ----
{
  const brk4 = ['BS7-026', 'BS7-034', 'BS7-031', 'BS7-037'] // four [Y] [Arena] LV.1 Cookies
  const t = new T({ a: [PEP], b: ['BS7-027'], brkB: brk4, extraB: ['BS12-036'], supB: 'YYYY', turn: 1 })
  check(t.has((o) => o.t === 'extra'), 'BS12-036 Clotted Cream Cookie: can be played with 4 [Y] [Arena] Cookies in the break area')
  t.pick((o) => o.t === 'extra').till()
  check(t.hp('BS12-036', 1) === 6, 'BS12-036 Clotted Cream Cookie: the player who went second gets +2 HP on play (4 becomes 6)')
  t.attack('BS12-036', PEP).till('take', yes)
  check(t.hp(PEP, 0) === 3 && t.req.kind === 'take' && t.req.p === 1 && !t.req.opts.some((o) => o.label.includes('Lemon')) && t.req.opts.filter((o) => o.t !== 'none').length === 4, 'BS12-036 Clotted Cream Cookie: after the attack, Lemon Cookie goes to the break area and any LV.1 [Arena] Cookie there except another Lemon Cookie can be played')
  t.pick((o) => o.label.includes('Twisted')).till()
  check(t.uid('BS7-026', 1) >= 0 && t.uid('BS7-027', 1) < 0 && t.m.breakLv(1) === 4, 'BS12-036 Clotted Cream Cookie: the chosen Cookie comes back from the break area')
  const u = new T({ a: [PEP], b: ['BS7-027'], brkB: brk4.slice(0, 3), extraB: ['BS12-036'], supB: 'YYYY', turn: 1 })
  check(!u.has((o) => o.t === 'extra'), 'BS12-036 Clotted Cream Cookie: cannot be played with only 3')
  const w = new T({ a: ['BS7-027'], b: [PEP], brkA: brk4, extraA: ['BS12-036'], supA: 'YYYY' })
  w.pick((o) => o.t === 'extra').till()
  check(w.hp('BS12-036', 0) === 4, 'BS12-036 Clotted Cream Cookie: no bonus HP for the player who went first')
}
{
  const t = new T({ a: ['BS11-115'], b: [PEP], brkA: [PEP, PEP, R1], stageA: 'BS11-108', extraA: ['BS11-116'], supA: 'KKKK' })
  check(t.has((o) => o.t === 'awaken'), "BS11-116 Dark Enchantress Cookie: Awaken is offered at break area LV.7 with Dark Enchantress's Castle in the stage area")
  t.pick((o) => o.t === 'awaken').till()
  const u = t.uid('BS11-116', 0)
  check(u >= 0 && t.uid('BS11-115', 0) < 0 && t.hp('BS11-116') === 8, 'BS11-116 Dark Enchantress Cookie: it takes the place of the LV.3 Dark Enchantress Cookie, keeps its HP cards and adds its HP+2 (2-4-2-2)')
  check(!t.m.canMove(u, 1) && t.m.canMove(u, 0), "BS11-116 Dark Enchantress Cookie: the opponent's effects cannot move it, its owner's can")
  check(t.has((o) => o.t === 'attack' && / for 7$/.test(o.label)), 'BS11-116 Dark Enchantress Cookie: attacks for 7')
  const n = new T({ a: ['BS11-115'], b: [PEP], brkA: [PEP, PEP, R1], extraA: ['BS11-116'], supA: 'KKKK' })
  check(!n.has((o) => o.t === 'awaken'), 'BS11-116 Dark Enchantress Cookie: not offered without the Castle')
  const l = new T({ a: ['BS11-115'], b: [PEP], brkA: [PEP, PEP], stageA: 'BS11-108', extraA: ['BS11-116'], supA: 'KKKK' })
  check(!l.has((o) => o.t === 'awaken'), 'BS11-116 Dark Enchantress Cookie: not offered at break area LV.6')
}
// ---- one-of-a-kind effects ----
{
  const t = new T({ a: ['BS5-059'], b: ['BS12-089', R1], supA: 'GGGG' })
  t.attack('BS5-059', 'BS12-089').till('main', (r) => { if (r.kind === 'optional') throw new Error('asked'); return undefined })
  check(t.hp('BS12-089') === 2, "BS12-089 Werewolf Cookie: a LV.3 Cookie's attack effect is not offered in a battle against it")
  const u = new T({ a: ['BS5-059'], b: ['BS12-089', R1], supA: 'GGGG' })
  let asked = false
  u.attack('BS5-059', R1).till('main', (r) => { if (r.kind === 'optional') asked = true; return undefined })
  check(asked, 'BS12-089 Werewolf Cookie: the attack effect is offered when another Cookie is attacked')
}
{
  const t = new T({ a: [{ no: R1, hp: 2 }], b: [PEP], handA: ['ST3-020'], supA: 'GG', supB: 'RRR', turn: 1 })
  t.attack(PEP, R1).till('main', (r) => (r.kind === 'trap' ? r.opts.findIndex((o) => o.t === 'trap') : undefined))
  check(t.hp(R1, 0) === 1 && t.m.breakLv(0) === 0, 'ST3-020 Divine Light Crystal: 3 damage on a 2 HP Cookie stops at 1 HP')
}
{
  const t = new T({ a: [PEP], b: [PEP, R1], handA: ['ST6-016', Y1], supA: 'RRR' })
  t.pick((o) => o.t === 'item').till('main', (r) => (r.kind === 'order' ? r.opts.findIndex((o) => o.label.includes('Peperoncino')) : undefined))
  check(t.hp(PEP, 1) === 4 && t.hp(R1, 1) === 3 && t.m.P(0).hand.length === 0, "ST6-016 Dragon's Breath: discard 1, then 2 damage to one chosen Cookie and 1 to the other")
}
{
  const t = new T({ a: ['BS9-036'], b: [PEP] })
  t.pick((o) => o.t === 'end').till()
  check(t.hp('BS9-036') === 2, 'BS9-036 Bookseller: with no FLIP Cookie in hand it loses 1 HP card when its turn ends')
  const u = new T({ a: ['BS9-036'], b: [PEP], handA: ['ST1-004'] })
  u.pick((o) => o.t === 'end').till('main', (r) => (r.kind === 'mode' ? 0 : undefined))
  check(u.hp('BS9-036') === 3 && u.m.P(0).trash.some((c) => u.m.def(c).no === 'ST1-004'), 'BS9-036 Bookseller: a FLIP Cookie can be discarded instead')
}
{
  const t = new T({ a: [PEP], b: ['BS12-082'], handA: ['ST2-018'], supA: 'YY' })
  check(!t.has((o) => o.t === 'item'), 'BS12-082 DJ Cookie: an Item cannot be used with no other card to discard')
  const u = new T({ a: [PEP], b: ['BS12-082'], handA: ['ST2-018', R1], supA: 'YY' })
  u.pick((o) => o.t === 'item').till()
  check(u.m.P(0).hand.length === 1 && u.m.P(0).trash.some((c) => u.m.def(c).no === R1), 'BS12-082 DJ Cookie: the opponent discards 1 card to use an Item')
}
{
  const t = new T({ a: [{ no: 'BS10-021', hp: 3 }], b: [PEP], supA: 'RRR' })
  check(!t.has((o) => o.t === 'attack'), 'BS10-021 Hollyberry Cookie: cannot attack at 3 HP or less')
  const u = new T({ a: [{ no: 'BS10-021', hp: 4 }], b: [PEP], supA: 'RRR' })
  check(u.has((o) => o.t === 'attack'), 'BS10-021 Hollyberry Cookie: can attack at 4 HP')
}
{
  const t = new T({ a: [PEP], b: ['BS9-082', 'BS9-079'], supA: 'RRR' })
  check(t.opts((o) => o.t === 'attack').length === 1 && t.has((o) => o.t === 'attack' && o.target === t.uid('BS9-082')), 'BS9-082 Animatronic of Deceit: with Shadow Milk Cookie beside it, it is the only Cookie that can be attacked')
  const u = new T({ a: [PEP], b: ['BS9-082', R1], supA: 'RRR' })
  check(u.opts((o) => o.t === 'attack').length === 2, 'BS9-082 Animatronic of Deceit: without Shadow Milk Cookie either Cookie can be attacked')
}
{
  const t = new T({ a: [PEP], b: ['BS12-063', 'P-069'], supA: 'RRR' })
  t.attack(PEP, 'BS12-063').till()
  check(t.hp('BS12-063') === 1, 'BS12-063 CAKE POPs: 3 damage becomes 1 while Popping Candy Cookie is in the battle area')
  const u = new T({ a: [PEP], b: ['BS12-063', R1], supA: 'RRR' })
  u.attack(PEP, 'BS12-063').till()
  check(u.uid('BS12-063') < 0, 'BS12-063 CAKE POPs: full damage without Popping Candy Cookie')
}
{
  const t = new T({ a: ['BS11-016', R1], b: [PEP, Y1] })
  t.pick((o) => o.t === 'skill').till()
  check(t.hp('BS11-016') + t.hp(R1, 0) === 4 + 4 - 2 && t.hp(PEP, 1) === 5 && t.hp(Y1, 1) === 3, "BS11-016 Fire Spirit Cookie: 2 HP cards in total from [R] Cookies, then 1 damage to every opposing Cookie")
}
{
  const t = new T({ a: [{ no: 'BS12-014', rested: true }], b: [PEP] })
  t.pick((o) => o.t === 'end').till().pick((o) => o.t === 'end').till()
  check(t.m.s.turn === 5 && t.ck('BS12-014')!.rested, 'BS12-014 Strawberry Crepe Cookie: alone, it is not set as active in the Active Phase')
  const u = new T({ a: [{ no: 'BS12-014', rested: true }, 'BS12-015'], b: [PEP] })
  u.pick((o) => o.t === 'end').till().pick((o) => o.t === 'end').till()
  check(u.m.s.turn === 5 && !u.ck('BS12-014')!.rested, 'BS12-014 Strawberry Crepe Cookie: with another [Arena] Cookie it is set as active')
}
{
  const mk = (a: string[], b: string[]) => { const t = new T({ a, b, handA: ['ST2-018'], supA: 'YY', trashA: [R1, R1, R1] }); const P = t.m.P(0); P.trash.push(...P.deck.splice(0)); return t }
  const plain = mk([PEP], [PEP]); plain.pick((o) => o.t === 'item').till()
  check(plain.m.breakLv(0) === 1, 'refresh: normally 1 Cookie goes from the trash to the break area')
  const pie = mk([PEP], ['BS9-111']); pie.pick((o) => o.t === 'item').till()
  check(pie.m.breakLv(0) === 2, 'BS9-111 Everything Pie Cookie: the opponent places 2 Cookies in the break area when refreshing')
  const nosy = mk(['BS9-096'], [PEP]); nosy.pick((o) => o.t === 'item').till()
  check(nosy.m.breakLv(0) === 0 && nosy.m.P(0).refreshed, 'BS9-096 Nosy Wizard: its owner refreshes without placing a Cookie in the break area')
  const both = mk(['BS9-096'], ['BS9-111']); both.pick((o) => o.t === 'item').till()
  check(both.m.breakLv(0) === 0 && both.m.P(0).refreshed, "BS9-096 Nosy Wizard against BS9-111 Everything Pie Cookie: Nosy Wizard wins, no Cookie is placed (Jeff's ruling)")
}
{
  const t = new T({ a: ['BS12-071', R1], b: [PEP], deckA: ['BS7-070'] })
  const P = t.m.P(0); P.deck.unshift(P.deck.pop()!)
  t.pick((o) => o.t === 'skill').till('main', yes)
  check(t.uid('BS7-070', 0) >= 0 && t.uid('BS12-071', 0) < 0 && P.trash.some((c) => t.m.def(c).no === 'BS12-071'), 'BS12-071 Ice Pop Cookie: a LV.2 [Arena] Cookie on the bottom of the deck is played and Ice Pop Cookie goes to the trash')
  const u = new T({ a: ['BS12-071', R1], b: [PEP] })
  u.pick((o) => o.t === 'skill').till('main', yes)
  check(u.uid('BS12-071', 0) >= 0, 'BS12-071 Ice Pop Cookie: any other card on the bottom and nothing happens')
}
{
  // 2026-12-09: "place the remaining cards at the bottom of your deck in any order" lets the player choose the order (it used to put them under the deck unasked).
  const t = new T({ a: [PEP], b: [PEP], supA: 'BBB', handA: ['ST4-013'], deckA: [R1, Y1, B1, R1, Y1, B1, R1, Y1, B1] })
  let asked = 0, chosen = -1
  t.pick((o) => o.t === 'play' && t.m.def(o.uid!).no === 'ST4-013').till('main', (r) => {
    if (r.kind === 'order' && /very bottom/.test(r.text)) { asked++; if (chosen < 0) { const i = r.opts.length - 1; chosen = r.opts[i].uid!; return i } }
    return r.kind === 'optional' || r.kind === 'draw' ? r.opts.findIndex((o) => ['no', 'none', 'skip', 'pass'].includes(o.t)) : undefined
  })
  check(asked > 0 && t.m.P(0).deck[0] === chosen, 'ST4-013 Captain Caviar Cookie: the player chooses the order of the cards placed at the bottom of the deck, and the one chosen first is at the very bottom')
}
{
  const t = new T({ a: ['ST8-005'], b: [PEP, R1], supA: 'GGGGG' })
  t.attack('ST8-005', PEP).till('main', yes)
  check(t.hp(PEP, 1) === 6 - 3 - 2 || (t.hp(PEP, 1) === 3 && t.hp(R1, 1) === 2), 'ST8-005 Wind Archer Cookie: resting 2 more support cards deals 2 damage to a chosen Cookie')
}
{
  const t = new T({ a: ['BS12-006', { no: 'BS12-016', rested: true }], b: [PEP], supA: 'RRRRR' })
  t.pick((o) => o.t === 'skill' && o.uid === t.uid('BS12-006')).till()
  check(!t.ck('BS12-016')!.rested && t.hp(PEP, 1) === 5, 'BS12-006 Pastel Meringue Cookie: pays by setting a rested [Arena] Cookie as active, then 1 damage')
  t.attack('BS12-016', PEP).till('main', (r) => (r.kind === 'replace' ? r.opts.findIndex((o) => o.t === 'none') : undefined))
  check(t.uid(PEP, 1) < 0, "BS12-016 Strawberry Mochi Cookie: 3 damage and 2 more after Pastel Meringue's cost set it as active (Jeff's ruling)")
  const u = new T({ a: ['BS12-006', 'BS12-016'], b: [PEP], supA: 'RRRRR' })
  check(!u.has((o) => o.t === 'skill' && o.uid === u.uid('BS12-006')), 'BS12-006 Pastel Meringue Cookie: cannot pay with a Cookie that is already active')
  u.attack('BS12-016', PEP).till()
  check(u.hp(PEP, 1) === 3, 'BS12-016 Strawberry Mochi Cookie: only 3 damage when no effect set it as active')
  const w = new T({ a: [{ no: 'BS12-017', rested: false }, { no: 'BS12-016', rested: true }], b: [PEP], handA: [R1], supA: 'RRRRR' })
  w.pick((o) => o.t === 'skill' && o.uid === w.uid('BS12-017')).till()
  w.attack('BS12-016', PEP).till()
  check(w.hp(PEP, 1) === 1, "BS12-016 Strawberry Mochi Cookie: 3 damage and 2 more after Candy Apple Cookie's effect set it as active")
}
{
  const t = new T({ a: [PEP], b: ['BS11-102'], handB: ['BS11-112'], stageA: 'ST5-022', supB: 'KKK', turn: 1 })
  const hand = t.m.P(0).hand.length
  let asked = false
  t.pick((o) => o.label.includes('Pom-pom')).till('main', (r) => { if (r.kind === 'optional' && r.p === 0) { asked = true; return r.opts.findIndex((o) => o.t === 'yes') } return undefined })
  check(asked && t.m.P(0).hand.length === hand + 1 && t.m.P(0).stage!.rested, "ST5-022 Windswept Valley: when the opponent trashes their own Cookie for a Special Play, its owner may rest it to draw 1")
}
{
  // Jeff's ruling 2026-12-09: Windswept Valley also triggers when its owner's effect places the opponent's Cookie in the trash (Starfruit Cookie BS2-062),
  // and not for its owner's own Cookie trashed to pay for it.
  const t = new T({ a: [{ no: 'BS12-081' }], b: [R1, PEP], handA: ['BS2-062'], stageA: 'ST5-022', supA: 'PPP' })
  const hand = t.m.P(0).hand.length
  let asked = 0
  t.pick((o) => o.t === 'play' && t.m.def(o.uid!).no === 'BS2-062').till('main', (r) => {
    if (r.p !== 0) return undefined
    if (r.kind === 'optional') { if (/draw/i.test(r.text) || /Windswept/i.test(r.text)) asked++; return r.opts.findIndex((o) => o.t === 'yes') }
    if (r.kind === 'target') { const i = r.opts.findIndex((o) => o.uid != null && (t.m.def(o.uid).no === 'BS12-081' || t.m.def(o.uid).no === R1)); return i }
    if (r.kind === 'replace') return r.opts.findIndex((o) => o.t === 'none')
    return undefined
  })
  check(asked === 1 && t.uid(R1, 1) < 0 && t.m.P(0).stage!.rested && t.m.P(0).hand.length === hand - 1 + 1, 'ST5-022 Windswept Valley: my Starfruit Cookie trashes their LV.1 Cookie and I may rest Windswept Valley to draw 1 (once, not for my own Cookie I trashed to pay)')
}
// ---- effects that need one particular kind of card on the table ----
{
  const t = new T({ a: [PEP], b: [PEP], handA: ['BS8-047', 'BS1-045'], brkA: ['BS1-037'], supA: 'YY' })
  t.pick((o) => o.t === 'item').till()
  check(t.uid('BS1-037', 0) >= 0 && t.m.P(0).brk.some((u) => t.m.def(u).no === 'BS1-045') && t.m.breakLv(0) === 3, 'BS8-047 Puny Strength: a [Y] LV.3 Cookie is played from the break area and the revealed LV.3 Cookie takes its place there')
}
{
  const t = new T({ a: ['BS8-043', { no: 'BS1-045', hp: 1 }], b: [PEP], stageA: 'BS8-050' })
  const c = t.ck('BS1-045', 0)!
  c.from = 'brk'; c.at = t.m.s.turn
  t.req.opts.splice(0, t.req.opts.length, ...t.m.mainOpts(0))
  t.pick((o) => o.t === 'skill' && o.uid === t.m.P(0).stage!.uid).till()
  check(t.hp('BS1-045', 0) === 3, 'BS8-050 City of Eternal Gold: +1 HP to a LV.3 Cookie played from the break area this turn, and 1 more because that leaves it at 2 HP')
}
{
  const t = new T({ a: ['BS12-089'], b: [PEP], handA: ['BS12-086'], supA: 'PPPP', supB: 'RRR', turn: 1 })
  t.attack(PEP, 'BS12-089').till('main', (r) => (r.kind === 'trap' ? r.opts.findIndex((o) => o.t === 'trap') : undefined))
  t.pick((o) => o.t === 'end').till()
  check(t.req.p === 0 && t.has((o) => o.t === 'attack' && / for 4$/.test(o.label)), 'BS12-086 True Rock Spirit: the [Blocker] Cookie has +2 attack damage in its owner\'s next turn')
  t.pick((o) => o.t === 'end').till()
  check(!t.m.s.mods.some((m) => m.k === 'atk'), 'BS12-086 True Rock Spirit: it ends with that turn')
}
{
  const t = new T({ a: ['BS11-112'], b: [PEP], handA: ['BS12-104'], supA: 'KKKK' })
  t.pick((o) => o.t === 'item').till()
  check(t.has((o) => o.t === 'attack' && / for 4$/.test(o.label)) && t.m.P(0).hand.length === 1, 'BS12-104 Recipe For Acting Success: draw 1, and a Cookie that has Special Play gains +1 attack damage')
}
{
  const t = new T({ a: ['BS12-109'], b: [PEP], handA: ['BS11-112'], supA: 'KK', supB: 'RRR' })
  const before = t.hp('BS12-109')
  t.attack('BS12-109', PEP).till()
  const top = t.ck('BS12-109')!.hp.at(-1)!
  check(t.hp('BS12-109') === before + 1 && t.m.def(top.uid).no === 'BS11-112' && top.up, 'BS12-109 Licorice Cookie: a Special Play Cookie from hand becomes its top HP card, face up')
}
{
  const t = new T({ a: ['P-178', 'BS7-070'], b: [PEP], handA: [R1], supA: 'BBB' })
  t.attack('P-178', PEP).till('main', yes)
  check(t.uid('BS7-070', 0) < 0 && t.m.def(t.m.P(0).deck[0]).no === 'BS7-070', 'P-178 Mozzarella Cookie: discard 1 and another [B] [Arena] Cookie goes to the bottom of the deck')
}
{
  const t = new T({ a: [{ no: PEP, hp: 1 }], b: ['BS1-045', Y1], handA: ['BS4-021'], supA: 'RR', supB: 'YYY', turn: 1 })
  t.attack('BS1-045', PEP).till('main', (r) => (r.kind === 'trap' ? r.opts.findIndex((o) => o.t === 'trap') : r.kind === 'target' ? r.opts.findIndex((o) => o.label.includes('Firecracker')) : r.kind === 'replace' ? r.opts.findIndex((o) => o.t === 'none') : undefined))
  check(t.hp('BS1-045', 1) === 2, 'BS4-021 Battle on the Edge: when the [R] LV.3 Cookie faints in this battle, an opposing Cookie takes 2 damage')
}
{
  const t = new T({ a: [R1, PEP], b: [PEP], stageA: 'BS3-024', supA: 'RRRRR' })
  t.pick((o) => o.t === 'skill').till('main', (r) => (r.text.includes('faint') || r.kind === 'discard' ? r.opts.findIndex((o) => o.label.includes('Melon')) : undefined))
  check(t.uid(R1, 0) < 0 && t.m.breakLv(0) === 1 && t.has((o) => o.t === 'attack' && / for 5$/.test(o.label)), "BS3-024 Dragon's Valley: one [R] Cookie faints and another gains +2 attack damage")
}
{
  const t = new T({ a: ['BS5-014'], b: ['BS3-010', PEP] })
  t.pick((o) => o.t === 'skill').till()
  check(t.hp('BS3-010') === 3 && t.hp(PEP, 1) === 6, 'BS5-014 Knight Cookie: 2 damage to a Pitaya Dragon Cookie only')
  const u = new T({ a: ['BS5-014'], b: [PEP] })
  u.pick((o) => o.t === 'skill').till()
  check(u.hp(PEP, 1) === 6, 'BS5-014 Knight Cookie: nothing to select without a Pitaya Dragon Cookie')
}
{
  const t = new T({ a: [PEP, R1], b: [PEP, Y1], stageA: 'BS4-111', supA: 'RRRRR' })
  t.pick((o) => o.t === 'skill').till()
  check(t.uid(R1, 0) < 0 && t.uid(Y1, 1) < 0 && t.hp(PEP, 0) === 7 && t.hp(PEP, 1) === 6 && t.m.def(t.m.P(1).deck[0]).no === Y1, 'BS4-111 Cookies of Legend: every LV.2 or lower Cookie goes to the bottom of its deck, then one of your LV.3 Cookies gains +1 HP')
}
{
  const t = new T({ a: ['BS7-001', PEP], b: [PEP], supA: 'RRR' })
  t.pick((o) => o.t === 'skill').till()
  check(t.hp('BS7-001') === 1 && t.has((o) => o.t === 'attack' && / for 4$/.test(o.label)), 'BS7-001 Nutmeg Tiger Cookie: pays 1 HP and a LV.3 Cookie gains +1 attack damage')
}
{
  const arena4 = ['BS7-026', 'BS7-034', 'BS7-031', 'BS7-037']
  const t = new T({ a: ['BS12-037'], b: [PEP], brkA: arena4, supA: 'YYY' })
  t.pick((o) => o.t === 'skill').till()
  check(t.hp(PEP, 1) === 5, 'BS12-037 Financier Cookie: 1 damage for 4 [Arena] Cookies in the break area')
  const u = new T({ a: ['BS12-037'], b: [PEP], brkA: arena4.slice(0, 3), supA: 'YYY' })
  u.pick((o) => o.t === 'skill').till()
  check(u.hp(PEP, 1) === 6, 'BS12-037 Financier Cookie: no damage with only 3')
}
{
  const t = new T({ a: [{ no: PEP, hp: 2 }], b: [PEP], handA: ['BS4-041'], brkA: ['BS1-045', 'BS1-037'], supA: 'YY' })
  t.pick((o) => o.t === 'item').till()
  check(t.hp(PEP, 0) === 4, 'BS4-041 Millennial Twig: +1 HP for each [Y] LV.3 Cookie in the break area (2 of them)')
}
{
  const t = new T({ a: ['BS1-045'], b: [PEP], handA: ['P-043'] })
  t.pick((o) => o.t === 'play').till()
  check(t.hp('BS1-045', 0) === 5, 'P-043 Cotton Cookie: on play, a [Y] LV.3 Cookie gains +1 HP')
}
// ---- more one-of-a-kind effects ----
{
  const t = new T({ a: ['BS3-016'], b: [{ no: R1, hp: 1 }, PEP], supA: 'RR' })
  t.pick((o) => o.t === 'skill').till()
  t.attack('BS3-016', R1).till('main', (r) => (r.kind === 'replace' ? r.opts.findIndex((o) => o.t === 'none') : undefined))
  check(t.uid(R1, 1) < 0 && !t.ck('BS3-016')!.rested && t.req.p === 0, 'BS3-016 Tarte Tatin Cookie: skill first, then its attack makes a Cookie faint, and it is set as active again')
  const u = new T({ a: ['BS3-016'], b: [{ no: R1, hp: 1 }, PEP], supA: 'RR' })
  u.attack('BS3-016', R1).till('main', (r) => (r.kind === 'replace' ? r.opts.findIndex((o) => o.t === 'none') : undefined))
  check(u.ck('BS3-016')!.rested, 'BS3-016 Tarte Tatin Cookie: rested after the attack while the skill has not been used')
  u.pick((o) => o.t === 'skill').till()
  check(!u.ck('BS3-016')!.rested, 'BS3-016 Tarte Tatin Cookie: the skill used after such an attack sets it as active')
  const w = new T({ a: ['BS3-016'], b: [PEP], supA: 'RR' })
  w.pick((o) => o.t === 'skill').till(); w.attack('BS3-016', PEP).till()
  check(w.ck('BS3-016')!.rested, 'BS3-016 Tarte Tatin Cookie: stays rested when nothing fainted')
}
{
  const t = new T({ a: ['BS11-092'], b: [PEP] })
  t.pick((o) => o.t === 'skill').till()
  check(t.m.lvOf(t.uid('BS11-092')) === 1, 'BS11-092 Licorice Cookie: its LV. becomes 1 for the turn')
  t.pick((o) => o.t === 'end').till()
  check(t.m.lvOf(t.uid('BS11-092')) === 2, 'BS11-092 Licorice Cookie: back to LV.2 after the turn')
}
{
  const t = new T({ a: [PEP], b: [PEP], handA: ['BS1-075'], supA: 'GG' })
  t.pick((o) => o.t === 'item').till()
  const sup = t.m.P(0).support
  check(sup.length === 3 && t.m.def(sup[2].uid).no === 'BS1-075' && sup[2].rested && !t.m.P(0).trash.length, "BS1-075 Wanderer's Apple Pie: the Item itself becomes a rested support card")
  const u = new T({ a: [PEP], b: [PEP], handA: ['P-012'], supA: 'GGG' })
  u.pick((o) => o.t === 'item').till()
  check(u.hp(PEP, 1) === 5 && u.m.P(0).support.length === 4 && u.m.P(0).support[3].rested, 'P-012 Mischievous Ladybug: 1 damage, then the Item becomes a rested support card')
}
{
  const t = new T({ a: ['P-132', R1], b: [PEP], supA: 'GGG' })
  t.pick((o) => o.t === 'skill').till('main', (r) => (r.kind === 'replace' ? r.opts.findIndex((o) => o.t === 'none') : undefined))
  const sup = t.m.P(0).support
  check(t.uid('P-132', 0) < 0 && sup.length === 4 && t.m.def(sup[3].uid).no === 'P-132' && sup[3].rested && t.m.P(0).trash.length === 3 && t.m.breakLv(0) === 0, 'P-132 Matcha Cookie: it leaves the battle area to become a rested support card, and its HP cards go to the trash')
  const u = new T({ a: ['BS7-057', R1], b: [PEP], supA: 'GGG', supCardsA: ['BS7-070'] })
  u.pick((o) => o.t === 'skill').till()
  check(u.uid('BS7-057', 0) < 0 && u.uid('BS7-070', 0) >= 0 && u.m.P(0).support.some((v) => u.m.def(v.uid).no === 'BS7-057' && v.rested), 'BS7-057 Pudding à la Mode Cookie: it becomes a rested support card and the chosen LV.2 [Arena] Cookie is played from the support area')
}
{
  for (const st of ['BS11-062', 'BS2-081', 'BS8-100', 'BS11-083']) {
    const t = new T({ a: [PEP], b: [PEP], stageA: st, supA: 'PPBB', handB: [R1, Y1], handA: [B1, B1] })
    const name = t.m.def(t.m.P(0).stage!.uid).name
    check(t.has((o) => o.t === 'skill'), `${st} ${name}: its skill (paid by placing the Stage in the trash) is offered`)
    if (t.has((o) => o.t === 'skill')) { t.pick((o) => o.t === 'skill').till(); check(!t.m.P(0).stage && t.m.P(0).trash.some((u) => t.m.def(u).no === st), `${st} ${name}: the Stage goes to the trash`) }
  }
  const e = new T({ a: [PEP], b: [PEP], stageA: 'ST8-020', supA: 'GGG' })
  for (const v of e.m.P(0).support) v.rested = true
  e.pick((o) => o.t === 'end').till('main', yes)
  check(!e.m.P(0).stage && e.m.P(0).support.filter((v) => !v.rested).length >= 2, 'ST8-020 Dark Enchantress Laboratory: at the end of the turn it can go to the trash to set 2 support cards as active')
}
{
  const t = new T({ a: [{ no: 'BS5-026', hp: 1 }], b: [PEP], handA: [Y1, PEP], supB: 'RRR', turn: 1 })
  t.attack(PEP, 'BS5-026').till('main', (r) => (r.kind === 'optional' && r.p === 0 ? r.opts.findIndex((o) => o.t === 'yes') : undefined))
  check(t.m.P(0).hand.some((u) => t.m.def(u).no === 'BS5-026') || t.uid('BS5-026', 0) >= 0, 'BS5-026 DJ Cookie: when it faints, a [Y] Cookie from hand goes to the break area and DJ Cookie returns to hand (or is played again as the replacement)')
  check(t.m.P(0).brk.length === 1 && t.m.def(t.m.P(0).brk[0]).no === Y1, 'BS5-026 DJ Cookie: only the Cookie that paid is left in the break area')
}
{
  const t = new T({ a: ['BS11-053'], b: [PEP, R1], supA: 'G' })
  t.pick((o) => o.t === 'skill').till()
  check(t.hp(PEP, 1) === 5 && t.hp(R1, 1) === 4 && t.m.P(1).trash.length === 1, 'BS11-053 Mystic Flour Cookie: only Cookies with 5 HP or more lose their top HP card')
}
{
  const t = new T({ a: [{ no: 'BS12-023', hp: 0 }], b: [PEP], handA: ['BS12-023'], brkA: ['BS7-026', 'BS7-034', 'BS7-031'] })
  t.m.P(0).battle = [null, null]; t.m.P(0).battle[0] = { uid: t.m.P(0).deck.pop()!, rested: false, hp: [{ uid: t.m.P(0).deck.pop()!, up: false }], once: [] }
  t.req.opts.splice(0, t.req.opts.length, ...t.m.mainOpts(0))
  t.pick((o) => o.t === 'play').till()
  check(t.hp('BS12-023', 0) === 5, 'BS12-023 Chocolate Bonbon Cookie: +1 HP on play for 3 [Arena] Cookies in the break area (4 becomes 5)')
}
{
  const t = new T({ a: ['BS2-002'.replace('BS2-002', PEP)], b: [PEP], handA: ['BS2-002'], supA: 'R', stageB: 'BS11-062' })
  t.pick((o) => o.t === 'play').till('main', yes)
  check(!t.m.P(1).stage && t.m.P(1).trash.some((u) => t.m.def(u).no === 'BS11-062'), "BS2-002 Macaron Cookie: on play, the opponent's Stage goes to the trash")
}
{
  const t = new T({ a: [{ no: 'BS2-033', rested: true }], b: [PEP], handA: [R1] })
  t.pick((o) => o.t === 'skill').till()
  check(!t.ck('BS2-033')!.rested && !t.m.P(0).hand.length, 'BS2-033 Sorbet Shark Cookie: discard 1 to set it as active')
}
{
  // BS11-077 Dark Spirit Helmet (checked against the printed card 2026-12-13): "If there are 15 cards or more in your trash, your [Dark Choco Cookie] gains +1 attack damage."
  const t = new T({ a: ['BS8-007', 'BS11-077'], b: [PEP], trashA: Array(15).fill(PEP), supA: 'RRRRR' })
  check(t.has((o) => o.t === 'attack' && / for 5$/.test(o.label)), 'BS11-077 Dark Spirit Helmet: Dark Choco Cookie gains +1 attack damage with 15 cards in the trash')
  const u = new T({ a: ['BS8-007', 'BS11-077'], b: [PEP], trashA: Array(14).fill(PEP), supA: 'RRRRR' })
  check(u.has((o) => o.t === 'attack' && / for 4$/.test(o.label)) && !u.has((o) => o.t === 'attack' && / for 5$/.test(o.label)), 'BS11-077 Dark Spirit Helmet: no extra damage with 14 cards in the trash')
}
{
  const t = new T({ a: [PEP], b: [PEP], handA: ['BS4-020'], brkA: [PEP, PEP], supA: 'RRRRR' })
  t.pick((o) => o.t === 'item').till()
  check(t.has((o) => o.t === 'attack' && / for 6$/.test(o.label)), 'BS4-020 Essence of Conflagration: +3 attack damage for a [R] LV.3 Cookie at break area LV.6')
  const u = new T({ a: [PEP], b: [PEP], handA: ['BS4-020'], brkA: [PEP], supA: 'RRRRR' })
  u.pick((o) => o.t === 'item').till()
  check(u.has((o) => o.t === 'attack' && / for 3$/.test(o.label)), 'BS4-020 Essence of Conflagration: nothing at break area LV.3')
}
{
  const t = new T({ a: [{ no: 'BS6-008', hp: 4 }], b: [PEP], handB: ['ST3-020'], supA: 'RRR', supB: 'GG' })
  let trap = false
  t.attack('BS6-008', PEP).till('main', (r) => { if (r.kind === 'trap' && r.opts.some((o) => o.t === 'trap')) trap = true; return undefined })
  check(!trap, 'BS6-008 Sugar Swan Cookie: at 4 HP or less, the opponent is not offered Traps against its attack')
  const u = new T({ a: [{ no: 'BS6-008', hp: 5 }], b: [PEP], handB: ['ST3-020'], supA: 'RRR', supB: 'GG' })
  u.attack('BS6-008', PEP).till('main', (r) => { if (r.kind === 'trap' && r.opts.some((o) => o.t === 'trap')) trap = true; return undefined })
  check(trap, 'BS6-008 Sugar Swan Cookie: at 5 HP the opponent can use a Trap')
}
{
  const t = new T({ a: [R1, Y1], b: [PEP], handA: ['BS1-050'], supA: 'Y', supB: 'RRR', turn: 1 })
  t.attack(PEP, R1).till('main', (r) => (r.kind === 'trap' ? r.opts.findIndex((o) => o.t === 'trap') : undefined))
  check(t.hp(R1, 0) === 4 && t.hp(Y1, 0) === 1, 'BS1-050 Broken Signpost: the attack is redirected to the other Cookie')
}
{
  const t = new T({ a: [PEP], b: [PEP], handA: ['BS8-083'], supA: 'BBBB' })
  t.pick((o) => o.t === 'play').till('main', yes)
  check(t.ck(PEP, 1)!.frozen === true, 'BS8-083 Frost Queen Cookie: on play, the chosen Cookie is marked to stay rested in the next Active Phase')
  t.attack('BS8-083', PEP).till('main', yes)
  check(t.m.P(0).hand.length === 3, 'BS8-083 Frost Queen Cookie: after its attack, its owner may draw up to 3 cards in hand')
}
{
  const t = new T({ a: [{ no: 'BS8-088', rested: true }], b: [PEP], supA: 'B' })
  t.pick((o) => o.t === 'skill').till()
  check(!t.ck('BS8-088')!.rested, 'BS8-088 Milk Cookie: with 5 cards or less in hand, pays [B] to be set as active')
}
{
  const t = new T({ a: [{ no: 'BS1-057', hp: 1 }], b: [PEP], handA: ['ST3-021', R1], supA: 'G', supB: 'RRR', turn: 1 })
  t.attack(PEP, 'BS1-057').till('main', (r) => (r.kind === 'trap' ? r.opts.findIndex((o) => o.t === 'trap') : undefined))
  check(t.m.P(0).support.length === 2 && t.m.P(0).support[1].rested, 'ST3-021 Breath of the Flute: when the [G] Cookie faints in this battle, the top card of the deck becomes a rested support card')
}
{
  const t = new T({ a: ['BS10-021'], b: [PEP], handA: ['BS3-019'], handB: ['BS9-043'], brkB: [PEP, R1], supA: 'RRR', supB: 'Y' })
  t.pick((o) => o.t === 'item').till('main', yes)
  const holly = t.ck('BS10-021')!
  check(!!holly.equip && t.hp(PEP, 1) === 4, 'BS3-019 Soul Jam: Light of Passion: 2 damage, then it is equipped to Hollyberry Cookie')
  t.pick((o) => o.t === 'end').till()
  const before = holly.hp.length
  t.pick((o) => o.t === 'item').till()
  check(!holly.equip && holly.hp.length === before + 1 && t.m.def(holly.hp.at(-1)!.uid).no === 'BS3-019', "BS9-043 Heart Stained With Lies: the opponent's equipped Soul Jam becomes the top HP card of its Cookie")
}
{
  const t = new T({ a: [B1, PEP], b: [PEP], handA: [R1], stageA: 'BS4-088', supA: 'B' })
  const full = t.hp(B1, 0)
  t.pick((o) => o.t === 'skill').till('main', (r) => (r.kind === 'replace' ? r.opts.findIndex((o) => o.t === 'none') : undefined))
  check(full >= 4 ? t.uid(B1, 0) < 0 && t.m.P(0).hand.some((u) => t.m.def(u).no === B1) : t.uid(B1, 0) >= 0, 'BS4-088 Tower of Frozen Waves: a [B] LV.2 or lower Cookie with 4 HP or more returns to hand')
}
{
  const t = new T({ a: [PEP], b: [PEP], stageA: 'BS3-048', brkA: ['BS1-045', 'BS1-037'], supA: 'YYRRR' })
  t.pick((o) => o.t === 'skill').till()
  check(t.has((o) => o.t === 'attack' && / for 5$/.test(o.label)), "BS3-048 Golden City's Control Chamber: +1 attack damage for each [Y] LV.3 Cookie in the break area (2 of them)")
}
{
  const t = new T({ a: [PEP], b: [PEP], handA: [R1, 'BS7-023', Y1], brkA: ['BS11-034'], supA: 'YYYY' })
  check(t.has((o) => o.t === 'brkPlay'), 'BS11-034 Golden Cheese Cookie: can be played from the break area by revealing Cookies with a LV. sum of 3')
  t.pick((o) => o.t === 'brkPlay').till()
  check(t.uid('BS11-034', 0) >= 0 && t.m.breakLv(0) === 3 && !t.m.P(0).brk.some((u) => t.m.def(u).no === 'BS11-034'), 'BS11-034 Golden Cheese Cookie: it is played and the revealed Cookies (LV. sum 3) take its place in the break area')
}
// ---- Jeff's rulings 2026-12-06 16:43 ----
{
  const t = new T({ a: [PEP], b: [PEP], handA: ['BS10-107'], handB: [R1, Y1] })
  t.pick((o) => o.t === 'play').till()
  check(t.m.P(1).hand.length === 2 && t.m.P(0).hand.length === 0, 'BS10-107 White Ghost Cookie: without a refresh there is no draw and the opponent does not discard either ("Then" depends on the "If")')
  const u = new T({ a: [PEP], b: [PEP], handA: ['BS10-107'], handB: [R1, Y1] })
  u.m.P(0).refreshed = true
  u.pick((o) => o.t === 'play').till()
  check(u.m.P(1).hand.length === 1 && u.m.P(0).hand.length === 2, 'BS10-107 White Ghost Cookie: after a refresh, draw up to 2 and the opponent discards 1')
}
{
  const t = new T({ a: [{ no: 'BS8-114', hp: 0 }], b: [PEP], handA: ['BS8-114'] })
  t.m.P(0).battle[0] = { uid: t.m.P(0).deck.pop()!, rested: false, hp: [{ uid: t.m.P(0).deck.pop()!, up: false }], once: [] }
  t.req.opts.splice(0, t.req.opts.length, ...t.m.mainOpts(0))
  t.pick((o) => o.t === 'play').till()
  const c = t.ck('BS8-114', 0)!
  check(c.hp.length === t.m.def(c.uid).hp, 'BS8-114 Old Milk Villager Cookie: no +1 HP with fewer than 30 cards in the trash')
}
{
  const t = new T({ a: ['BS12-071'], b: [PEP], deckA: ['BS7-070'] })
  const P = t.m.P(0); P.deck.unshift(P.deck.pop()!)
  t.pick((o) => o.t === 'skill').till('main', yes)
  check(t.m.s.winner == null && t.uid('BS7-070', 0) >= 0 && t.m.cookies(0).length === 1, 'BS12-071 Ice Pop Cookie alone in the battle area: the revealed Cookie simply comes into play')
}
// ---- 7-1-3-2: faint effects are carried out before the End Battle Step ----
{
  const t = new T({ a: [PEP], b: [{ no: 'BS1-058', hp: 1 }, { no: R1, hp: 1 }], handB: ['ST3-020'], supA: 'RRR', supB: 'GGG' })
  t.attack(PEP, 'BS1-058').till('main', (r) => (r.kind === 'trap' ? r.opts.findIndex((o) => o.t === 'trap') : r.kind === 'target' && r.p === 1 ? r.opts.findIndex((o) => o.label.includes('Melon')) : r.kind === 'replace' ? r.opts.findIndex((o) => o.t === 'none') : yes(r)))
  check(t.uid('BS1-058', 1) < 0 && t.hp(R1, 1) === 1 && t.hp(PEP, 0) === 5, 'ST3-020 Divine Light Crystal: "during this battle" still protects when a faint effect from the same battle deals damage')
}
// ---- 2-8-1-1: a FLIP card that is already face up as HP can still be activated ----
{
  const t = new T({ a: ['BS12-109', 'BS12-097'], b: [PEP], handA: ['BS12-095', R1], supA: 'KK', supB: 'RRR' })
  t.attack('BS12-109', PEP).till()
  t.pick((o) => o.t === 'end').till()
  t.attack(PEP, 'BS12-109').till('main', yes)
  check(t.hp('BS12-109') === 1, 'BS12-109 Licorice Cookie with BS12-095 Blueberry Cake Hound face up on its HP: the FLIP is offered when damage takes that card (3 damage on 3 HP, +1 HP, 1 left)')
}
// ---- Jeff's rulings 2026-12-06 17:16 ----
{
  const t = new T({ a: ['BS6-010'], b: ['BS7-076', 'BS7-070'], turn: 1 })
  if (t.has((o) => o.t === 'skill')) t.pick((o) => o.t === 'skill').till('main', yes)
  check(t.uid('BS7-076', 1) >= 0, "BS6-010 Timekeeper Cookie: the opponent cannot pay a cost that moves their own Cookie (Cherry Cola Cookie stays)")
  const u = new T({ a: [PEP], b: ['BS7-076', 'BS7-070'], turn: 1 })
  u.pick((o) => o.t === 'skill').till('main', yes)
  check(u.uid('BS7-076', 1) < 0, 'BS7-076 Cherry Cola Cookie: without Timekeeper Cookie it goes to the bottom of the deck')
  const w = new T({ a: ['BS6-010'], b: ['BS11-102'], handB: ['BS11-112'], supB: 'KKK', turn: 1 })
  check(w.has((o) => o.label.includes('Pom-pom')), 'BS6-010 Timekeeper Cookie: it does not stop a Special Play')
  w.pick((o) => o.label.includes('Pom-pom')).till()
  check(w.uid('BS11-112', 1) >= 0 && w.m.P(1).trash.length >= 1, 'BS6-010 Timekeeper Cookie: the Special Play goes through')
}
{
  const t = new T({ a: ['BS9-010'], b: [Y1], handB: ['ST1-004', R1], handA: [R1], supB: 'YYY', turn: 1 })
  const c = t.ck('BS9-010')!, P1 = t.m.P(1)
  const stolen = P1.hand.splice(P1.hand.findIndex((x) => t.m.def(x).no === 'ST1-004'), 1)[0]
  while (c.hp.length > 1) t.m.P(0).deck.push(c.hp.pop()!.uid)
  c.hp.unshift({ uid: stolen, up: true })
  let who = -1
  t.attack(Y1, 'BS9-010').till('main', (r) => { if (r.kind === 'flip') { who = r.p; return r.opts.findIndex((o) => o.t === 'yes') } return undefined })
  check(who === 0 && t.hp('BS9-010') === 1 && P1.trash.includes(stolen), "BS9-010 Shadow Milk Cookie: a FLIP card taken from the opponent is used by the player whose Cookie took the damage, and the card goes to its owner's trash")
}
// ---- An Extra Deck Cookie placed in the support area stays there (Jeff's ruling 2026-12-06) ----
{
  const t = new T({ a: ['BS12-056'], b: [PEP], handA: ['BS1-056'], supA: 'GG' })
  const ex = t.uid('BS12-056')
  t.pick((o) => o.t === 'play' && t.m.def(o.uid!).no === 'BS1-056').till('main', (r) => { const i = r.opts.findIndex((o) => o.t === 'yes' || o.uid === ex); return i < 0 ? undefined : i })
  const P = t.m.P(0)
  check(P.support.some((v) => v.uid === ex) && !P.trash.includes(ex) && !P.extra.includes(ex), 'BS12-056 Apple Faerie Cookie: placed in the support area by Moon Rabbit Cookie, it stays in the support area')
  P.support.splice(P.support.findIndex((v) => v.uid === ex), 1); P.hand.push(ex)
  t.pick((o) => o.t === 'end').till('main')
  check(P.extra.includes(ex) && !P.hand.includes(ex), 'BS12-056 Apple Faerie Cookie: returned to the hand from the support area, it goes back to the Extra Deck')
}

// ---- "other than [P-104]": the card number names the card itself (Jeff 2026-12-06) ----
{
  const t = new T({ a: ['P-104', 'BS7-046'], b: [PEP] })
  const gtm = t.uid('P-104')
  // The card's own text as the simulator reads it (Jeff 2026-12-07: the old check used a hand-made filter and missed that Green Tea Mousse played by Buttercup Cookie's text).
  const step = t.m.rl(gtm).onPlay[0]?.steps[0] as { k: string; sel?: { f: object } } | undefined
  const f = (step?.k === 'select' ? step.sel!.f : {}) as Parameters<typeof t.m.fits>[1]
  check(t.m.def(gtm).name === 'Green Tea Mousse Cookie' && /other than \[P-104\]/.test(t.m.def(gtm).text), 'P-104 Green Tea Mousse Cookie plays by its own text, not by Buttercup Cookie (which shares the number P-104)')
  check(!t.m.fits(gtm, f) && t.m.fits(t.uid('BS7-046'), f), 'P-104 Green Tea Mousse Cookie: its effect cannot move a P-104 to the support area, itself included; another Cookie can be moved')
}

// ---- "Then, if ..., select ... During this turn, that Cookie deals -1": the second -1 needs the condition (2026-12-07) ----
{
  const t = new T({ a: ['BS7-042'], b: [PEP] })
  const st = t.m.rl(t.uid('BS7-042')).play!.steps
  const last = st[st.length - 1] as { k: string; steps?: { k: string }[] }
  check(st.filter((x) => x.k === 'atk').length === 1 && last.k === 'if' && !!last.steps?.some((x) => x.k === 'atk'), "BS7-042 Valiant Victor's Salvation: the second -1 attack damage is part of its If (3 [Arena] Cookies in the break area), not given every time")
}

// ---- The effect box is finished first (Jeff 2026-12-06): Truffle Cookie alone brings a Cookie out of the support area ----
{
  const t = new T({ a: ['P-115'], b: [PEP], supA: 'GG', supCardsA: ['BS7-059'] })
  let forced = false
  t.pick((o) => o.t === 'skill').till('main', (r) => { if (r.kind === 'replace' && !r.opts.some((o) => o.t === 'none')) forced = true; const i = r.opts.findIndex((o) => o.t === 'yes' || (o.uid != null && t.m.def(o.uid).no === 'BS7-059')); return i < 0 ? undefined : i })
  check(t.uid('BS7-059', 0) >= 0 && !forced, 'P-115 Truffle Cookie: alone in the battle area, its skill plays Choco Drizzle Cookie from the support area without first asking for a Cookie from hand')
}

// ---- FLIP "the LV.2 or higher Cookie with this card attached gains +1 HP" heals only a LV.2 or higher Cookie (Jeff 2026-12-08) ----
for (const [no, lv] of [['BS7-051', 1], ['BS7-049', 2]] as const) {
  const t = new T({ a: [no], b: [Y1], handA: ['BS7-056'], supB: 'YYY', turn: 1 })
  const c = t.ck(no)!, P0 = t.m.P(0)
  const durian = P0.hand.splice(P0.hand.findIndex((x) => t.m.def(x).no === 'BS7-056'), 1)[0]
  t.m.P(0).deck.push(c.hp.pop()!.uid)
  c.hp.push({ uid: durian, up: false })
  let offered = false
  const healed = () => t.m.log.some((l) => l.text === `${t.m.def(c.uid).name} gains +1 HP.`)
  t.attack(Y1, no).till('main', (r) => { if (r.kind !== 'flip') return undefined; offered = true; return r.opts.findIndex((o) => o.t === 'yes') })
  check(offered && healed() === (lv >= 2), `BS7-056 Sting Durian Cookie: as HP of a LV.${lv} Cookie it ${lv >= 2 ? 'adds' : 'does not add'} 1 HP`)
}

// ---- BS9-025 Mala Sauce Cookie (2026-12-10): "... gains +1 HP. If activated during your turn, you can select another of your Cookies." ----
// In the opponent's turn the Cookie it is attached to gains the HP; in its owner's turn any of their Cookies can (before, the other Cookie was
// selected and then nothing happened to it).
{
  const t = new T({ a: [PEP], b: [Y1], handA: ['BS9-025', R1], supB: 'YYY', turn: 1 })
  const c = t.ck(PEP)!, P0 = t.m.P(0)
  const mala = P0.hand.splice(P0.hand.findIndex((x) => t.m.def(x).no === 'BS9-025'), 1)[0]
  P0.deck.push(c.hp.pop()!.uid)
  c.hp.push({ uid: mala, up: false })
  let offered = false, chose = false
  t.attack(Y1, PEP).till('main', (r) => { if (r.kind === 'flip') { offered = true; return r.opts.findIndex((o) => o.t === 'yes') } if (r.kind === 'target' && r.p === 0) chose = true; return undefined })
  check(offered && !chose && t.m.log.some((l) => l.text === `${t.m.def(c.uid).name} gains +1 HP.`), 'BS9-025 Mala Sauce Cookie: in the opponent\'s turn the Cookie it is attached to gains +1 HP')
  const f = compile('FLIP', ALL_CARDS.find((x: any) => x.no === 'BS9-025' && !x.alt)!.text).flip!
  const mine = JSON.stringify(f.steps.find((s: any) => s.k === 'if' && s.c.k === 'myTurn'))
  check(mine.includes('"k":"select"') && mine.includes('"t":"that"'), 'BS9-025 Mala Sauce Cookie: in its owner\'s turn the +1 HP goes to the Cookie they select')
}

// ---- "choose how to pay" names each way of paying (Jeff 2026-12-08: Madeleine Cookie said "support cards" for a cost from the hand) ----
{
  const t = new T({ a: ['BS12-034', 'P-110'], b: [PEP], handA: ['P-110'], supA: 'YYYY' })
  let words = ''
  t.attack('BS12-034', PEP).till('main', (r) => { if (r.kind === 'payway') words = r.opts.map((o) => o.label).join(' / '); return r.kind === 'optional' || r.kind === 'payway' ? 0 : undefined })
  check(words === 'From your hand / From your battle area', `BS12-034 Madeleine Cookie: the two ways to pay say hand and battle area (got "${words}")`)
}

// ---- Turning HP cards face-down names whose HP each card is (Jeff 2026-12-18: Candied Yam Cookie gave a list with no Cookie names) ----
{
  const t = new T({ a: ['BS13-037', 'BS13-037'], b: [PEP], supA: 'YYY' })
  for (const k of t.m.cookies(0)) for (const h of k.hp) h.up = true
  let labels: string[] = []
  let piles: number[] = []
  t.pick((o) => o.t === 'end').till('main', (r) => { if (r.kind === 'discard' && r.p === 0 && !labels.length) { labels = r.opts.map((o) => o.label); piles = r.hpOf || [] } return r.kind === 'optional' && r.p === 0 ? yes(r) : undefined })
  check(piles.length === 2 && piles.every((u) => t.m.cookies(0).some((k) => k.uid === u)), `BS13-037 Candied Yam Cookie: the pick shows both Cookies' HP piles as pictures (got ${piles.length})`)
  check(labels.includes('Candied Yam Cookie (left), top card') && labels.includes('Candied Yam Cookie (right), 6th from top') && labels[0] === 'Candied Yam Cookie (left), 6th from top' && labels.length === 12, `BS13-037 Candied Yam Cookie: each face-up HP card names its Cookie and place (got "${labels.slice(0, 3).join(' / ')}" ... ${labels.length})`)
  check(t.said(/turns 3 of Candied Yam Cookie \(left\)'s HP cards face-down/), 'BS13-037 Candied Yam Cookie: the log says whose HP cards were turned face-down')
}
{
  const t = new T({ a: ['BS13-037', R1], b: [PEP], supA: 'YYY' })
  for (const k of t.m.cookies(0)) for (const h of k.hp) h.up = true
  let labels: string[] = []
  t.pick((o) => o.t === 'end').till('main', (r) => { if (r.kind === 'discard' && r.p === 0 && !labels.length) labels = r.opts.map((o) => o.label); return r.kind === 'optional' && r.p === 0 ? yes(r) : undefined })
  check(labels[5] === 'Candied Yam Cookie, top card' && labels.some((l) => !l.startsWith('Candied') && l.endsWith(' Cookie, top card')), `BS13-037 Candied Yam Cookie: with two different Cookies no left or right is needed (got "${labels.join(' / ')}")`)
}

// ---- A raised attack cost says which card raised it (Jeff 2026-12-18: Eternal Sugar Cookie raised costs without a word) ----
{
  const t = new T({ a: ['BS12-034'], b: ['BS10-049'], brkB: ['BS13-037', 'BS13-037'], supA: 'YYYY' })
  const mad = t.uid('BS12-034', 0)
  const w = t.m.costWords(0, mad)
  check(w.join() === '+1 [N] from Eternal Sugar Cookie', `BS10-049 Eternal Sugar Cookie: the raise is named (got "${w.join()}")`)
  t.attack('BS12-034', 'BS10-049').till('main', (r) => (r.kind === 'optional' || r.kind === 'payway' ? 0 : undefined))
  check(t.said(/^Eternal Sugar Cookie raises the attack cost of Madeleine Cookie by 1 \[N\]\.$/), 'BS10-049 Eternal Sugar Cookie: the log says it raised the attack cost')
  const u = new T({ a: ['BS12-034'], b: ['BS10-049'], supA: 'YYYY' })
  check(!u.m.costWords(0, u.uid('BS12-034', 0)).length, 'BS10-049 Eternal Sugar Cookie: no raise is named while its break area is under LV.5')
}
{
  const t = new T({ a: ['BS11-036'], b: ['BS12-034'], supB: 'YYYY', turn: 0 })
  const es = t.uid('BS11-036', 0)
  t.pick((o) => o.t === 'skill' && o.uid === es).till('main', (r) => (r.kind === 'optional' ? yes(r) : undefined))
  const w = t.m.costWords(1, t.uid('BS12-034', 1))
  check(w.join() === '+1 [N] from Eternal Sugar Cookie', `BS11-036 Eternal Sugar Cookie: the raise from its skill is named (got "${w.join()}")`)
}

// ---- Every card: a sentence about "that Cookie" or "those Cookies" chosen inside an If stays inside that If (2026-12-08 card audit: 26 cards) ----
{
  const loose: string[] = []
  const walk = (arr: any[], no: string) => { for (let i = 0; i < arr.length; i++) { const st = arr[i]; if (!st || typeof st !== 'object') continue
    let d: any = st; while (d && (d.k === 'if' || d.k === 'opt') && d.steps?.length && ['if', 'opt'].includes(d.steps[d.steps.length - 1].k)) d = d.steps[d.steps.length - 1]
    if (st.k === 'if' && d.steps?.length && d.steps[d.steps.length - 1].k === 'select' && arr[i + 1] && JSON.stringify(arr[i + 1]).includes('"t":"that"')) loose.push(no)
    for (const v of Object.values(st)) if (Array.isArray(v)) walk(v, no) } }
  const visit = (o: any, no: string) => { if (Array.isArray(o)) { walk(o, no); o.forEach((x) => visit(x, no)) } else if (o && typeof o === 'object') Object.values(o).forEach((x) => visit(x, no)) }
  for (const c of ALL_CARDS) if (!c.alt) visit(JSON.parse(JSON.stringify(compile(c.type, c.text || ''))), c.no)
  check(loose.length === 0, `every card keeps "that Cookie" inside the If that chose it (${loose.length ? 'not: ' + [...new Set(loose)].join(', ') : 'all ' + ALL_CARDS.filter((c) => !c.alt).length})`)
}

// ---- BS13 Legend of the Spirit Weapons (2026-12-11) ----
const ups = (t: T, no: string, p: 0 | 1 = 0) => t.ck(no, p)!.hp.filter((h) => h.up).length
// Yellow: HP cards turned face-up, and turned back down to pay.
{
  const t = new T({ a: [PEP], b: [PEP], supA: 'YYY', stageA: 'BS13-034' })
  t.pick((o) => o.t === 'skill').till()
  check(ups(t, PEP, 0) === 1 && t.hp(PEP, 0) === 6, 'BS13-034 The Halite Monastery: 1 HP card of the chosen Cookie turns face-up, the Cookie keeps all its HP')
}
{
  const t = new T({ a: [PEP], b: [PEP], supA: 'Y', handA: ['BS13-032'] })
  const hand = t.m.P(0).hand.length
  t.pick((o) => o.t === 'play' && t.m.def(o.uid!).no === 'BS13-032').till('main', yes)
  check(ups(t, 'BS13-032', 0) === 2 && t.m.P(0).hand.length === hand, 'BS13-032 Pine Monk Cookie: On Play turns its 2 HP cards face-up and draws 1')
}
{
  const t = new T({ a: ['BS13-027'], b: [PEP], supA: 'YYY' })
  check(!t.m.mainOpts(0).some((o) => o.t === 'skill' && t.m.def(o.uid!).no === 'BS13-027') || (t.pick((o) => o.t === 'skill').till(), t.uid('BS13-027', 0) >= 0), 'BS13-027 Flat Tofu Cookie: with no face-up HP card it stays')
  t.ck('BS13-027', 0)!.hp.forEach((h) => (h.up = true))
  t.req.opts.splice(0, t.req.opts.length, ...t.m.mainOpts(0))
  t.pick((o) => o.t === 'skill' && t.m.def(o.uid!).no === 'BS13-027').till()
  check(t.uid('BS13-027', 0) < 0 && t.m.P(0).trash.some((u) => t.m.def(u).no === 'BS13-027'), 'BS13-027 Flat Tofu Cookie: with 2 face-up HP cards it can place itself in the trash')
}
{
  const t = new T({ a: ['BS13-035'], b: [R1, PEP], supA: 'YYY' })
  const k = t.ck('BS13-035', 0)!; k.hp[0].up = true; k.hp[1].up = true
  t.attack('BS13-035', PEP).till('main', yes)
  check(ups(t, 'BS13-035', 0) === 0 && t.hp(R1, 1) === 3 && t.hp(PEP, 1) === 2, 'BS13-035 Kaymak Cookie: turning 2 HP cards face-down deals 1 damage to all opposing Cookies (3 + 1 to the attacked one)')
}
{
  const t = new T({ a: [PEP], b: [PEP], supA: 'YYY', extraA: ['BS13-038'] })
  check(!t.m.mainOpts(0).some((o) => o.t === 'extra'), 'BS13-038 Halite Gauntlet Cookie: not playable with no Cookie showing 3 face-up HP cards')
  t.ck(PEP, 0)!.hp.slice(0, 3).forEach((h) => (h.up = true))
  check(t.m.mainOpts(0).some((o) => o.t === 'extra'), 'BS13-038 Halite Gauntlet Cookie: playable once one Cookie has 3 face-up HP cards')
}
// Purple: the opponent discards, and cards that look back at it.
{
  const t = new T({ a: ['BS13-077'], b: [PEP], supA: 'PPP', handA: ['BS13-087'], handB: [R1, R1, R1, R1, R1, R1, R1] })
  const before = t.m.P(1).hand.length
  t.pick((o) => o.t === 'skill').till()
  const hpAfterEarly = t.hp(PEP, 1)
  t.req.opts.splice(0, t.req.opts.length, ...t.m.mainOpts(0))
  t.pick((o) => o.t === 'item').till()
  check(hpAfterEarly === 6 && t.m.P(1).hand.length === before - 2, 'BS13-087 Peachy Bo-staff: with 7 cards in hand the opponent discards 2; BS13-077 Lilac Cookie did nothing before that')
  t.req.opts.splice(0, t.req.opts.length, ...t.m.mainOpts(0))
  check(!t.has((o) => o.t === 'skill'), 'BS13-077 Lilac Cookie: once per turn, already used')
  const u = new T({ a: ['BS13-077'], b: [PEP], supA: 'PPP', handA: ['BS13-087'], handB: [R1, R1, R1, R1, R1, R1, R1] })
  u.pick((o) => o.t === 'item').till()
  u.pick((o) => o.t === 'skill').till()
  check(u.hp(PEP, 1) === 5, 'BS13-077 Lilac Cookie: after the opponent discarded by your effect this turn, it deals 1 damage')
}
// Blue: cards discarded from your hand by your Cookie's effect.
{
  const t = new T({ a: ['BS13-070'], b: [PEP], supA: 'BBB', handA: ['BS13-057', B1, B1] })
  t.pick((o) => o.t === 'skill').till('main', (r) => (r.kind === 'discard' ? r.opts.findIndex((o) => o.uid != null && t.m.def(o.uid).no !== 'BS13-057') : undefined))
  const hand = t.m.P(0).hand.length
  t.req.opts.splice(0, t.req.opts.length, ...t.m.mainOpts(0))
  t.pick((o) => o.t === 'play' && t.m.def(o.uid!).no === 'BS13-057').till()
  check(t.m.P(0).hand.length === hand - 1 + 2, 'BS13-057 Iced Tea Cookie: after Nimbus Cake Cookie discarded 2 cards, its On Play draws 2')
  const u = new T({ a: [PEP], b: [PEP], supA: 'BBB', handA: ['BS13-057', B1, B1] })
  const h2 = u.m.P(0).hand.length
  u.pick((o) => o.t === 'play' && u.m.def(o.uid!).no === 'BS13-057').till()
  check(u.m.P(0).hand.length === h2 - 1, 'BS13-057 Iced Tea Cookie: without a discard this turn, it draws nothing')
}
// Black: Cookies played by an effect.
{
  const t = new T({ a: ['BS13-107'], b: [PEP], supA: 'KKK', handA: ['BS13-095'] })
  t.pick((o) => o.t === 'skill').till('main', (r) => (r.kind === 'take' ? r.opts.findIndex((o) => o.uid != null && t.m.def(o.uid).no === 'BS13-095') : undefined))
  check(t.uid('BS13-095', 0) >= 0 && t.ck('BS13-095', 0)!.fxAt === t.m.s.turn, 'BS13-107 Agar Agar Cookie: places itself in the trash and plays Matcha Cookie from the hand (played by an effect)')
  t.req.opts.splice(0, t.req.opts.length, ...t.m.mainOpts(0))
  t.pick((o) => o.t === 'skill' && t.m.def(o.uid!).no === 'BS13-095').till()
  check(t.hp(PEP, 1) === 5, 'BS13-095 Matcha Cookie: played by an effect this turn, its skill deals 1 damage')
  const u = new T({ a: [PEP], b: [PEP], supA: 'KKK', handA: ['BS13-095'] })
  u.pick((o) => o.t === 'play' && u.m.def(o.uid!).no === 'BS13-095').till()
  u.req.opts.splice(0, u.req.opts.length, ...u.m.mainOpts(0))
  if (u.has((o) => o.t === 'skill')) u.pick((o) => o.t === 'skill').till()
  check(u.hp(PEP, 1) === 6, 'BS13-095 Matcha Cookie: played from the hand normally, its skill does nothing')
}
// Green: FLIP cards placed in the opponent's support area.
{
  const t = new T({ a: ['BS13-054'], b: [PEP], supA: 'GGG', supB: 'GR', trashB: ['BS13-041'] })
  t.m.P(1).support.forEach((v) => (v.rested = true))
  t.pick((o) => o.t === 'skill').till('main', (r) => (r.kind === 'target' ? r.opts.findIndex((o) => o.uid != null && t.m.def(o.uid).no !== 'BS13-041') : undefined))
  const sup = t.m.P(1).support.map((v) => t.m.def(v.uid).no)
  check(sup.includes('BS13-041') && sup.length === 2 && t.m.P(1).support.find((v) => t.m.def(v.uid).no === 'BS13-041')!.rested && t.m.P(1).trash.some((u) => t.m.def(u).no === 'BS1-057'), `BS13-054 Leek Cookie: a FLIP card from the opponent's trash goes to their support area as rested, and a rested Green card goes from there to their trash (support now ${sup.join(', ')})`)
}
{
  const t = new T({ a: ['BS13-056'], b: [R1, PEP], supA: 'GGG' })
  t.attack('BS13-056', PEP).till()
  check(t.hp(R1, 1) === 4 && t.hp(PEP, 1) === 3, 'BS13-056 Bamboo Blade Cookie: no extra damage when no card was placed in the opponent\'s support area this turn')
  const u = new T({ a: ['BS13-056', 'BS13-054'], b: [R1, PEP], supA: 'GGG', supB: 'G', trashB: ['BS13-041'] })
  u.m.P(1).support.forEach((v) => (v.rested = true))
  u.pick((o) => o.t === 'skill' && u.m.def(o.uid!).no === 'BS13-054').till()
  u.req.opts.splice(0, u.req.opts.length, ...u.m.mainOpts(0))
  u.attack('BS13-056', PEP).till()
  check(u.hp(R1, 1) === 3 && u.hp(PEP, 1) === 2, 'BS13-056 Bamboo Blade Cookie: after Leek Cookie placed a card in the opponent\'s support area, all opposing Cookies receive 1 damage')
}
// Red: a Cookie that made an opposing Cookie faint, and an opposing LV.3 Cookie fainting.
{
  const t = new T({ a: ['BS13-016'], b: [{ no: R1, hp: 3 }, PEP], supA: 'RRRRR', handA: [R1] })
  check(!t.m.mainOpts(0).some((o) => o.t === 'skill') || (() => { const v = new T({ a: ['BS13-016'], b: [PEP], supA: 'RRRRR', handA: [R1] }); v.m.P(0).support.forEach((x) => (x.rested = true)); v.req.opts.splice(0, v.req.opts.length, ...v.m.mainOpts(0)); v.pick((o) => o.t === 'skill').till(); return v.m.P(0).support.every((x) => x.rested) })(), 'BS13-016 General Jujube Cookie: before any Cookie fainted, the skill sets nothing active')
  t.attack('BS13-016', R1).till('main', (r) => (r.kind === 'replace' || r.kind === 'start' ? 0 : undefined))
  t.req.opts.splice(0, t.req.opts.length, ...t.m.mainOpts(0))
  t.pick((o) => o.t === 'skill').till('main', (r) => (r.kind === 'discard' ? 0 : undefined))
  check(t.m.P(0).support.filter((v) => !v.rested).length === 4, 'BS13-016 General Jujube Cookie: after its attack made a Cookie faint, the skill sets 2 support cards as active')
}
// Jeff, 2027-01-01 (replay TkNojYReN turn 16): its extra 1 damage turned up a FLIP as the last HP card; the faint still counts as General Jujube Cookie's.
for (const use of [true, false]) {
  const YEOT = 'BS13-001'
  const t = new T({ a: ['BS13-016'], b: [{ no: R1, hp: 4 }, PEP], supA: 'RRRRR', handA: [R1, R1], deckB: [YEOT] })
  const last = t.ck(R1, 1)!.hp[0], deck = t.m.P(1).deck, at = deck.findIndex((u) => t.m.def(u).no === YEOT)
  ;[last.uid, deck[at]] = [deck[at], last.uid]
  let asked = false
  const how = (r: Req) => { if (r.kind === 'flip') { asked = true; return r.opts.findIndex((o) => o.t === (use ? 'yes' : 'no')) } return r.kind === 'optional' || r.kind === 'discard' ? 0 : undefined }
  t.attack('BS13-016', R1).till('main', how)
  t.req.opts.splice(0, t.req.opts.length, ...t.m.mainOpts(0))
  t.pick((o) => o.t === 'skill').till('main', how)
  check(asked && t.m.P(1).brk.length === 1 && t.m.P(0).support.filter((v) => !v.rested).length === 4, `BS13-016 General Jujube Cookie: its extra 1 damage knocks out a Cookie whose last HP card is a FLIP (${use ? 'used' : 'not used'}), and the skill sets 2 support cards as active`)
}
{
  const t = new T({ a: ['BS13-003'], b: [{ no: PEP, hp: 3 }, R1], supA: 'RRR', extraA: ['BS13-018'] })
  check(!t.m.mainOpts(0).some((o) => o.t === 'extra'), 'BS13-018 Blooming Dancheong Cookie: not playable before an opposing LV.3 Cookie fainted this turn')
  t.attack('BS13-003', PEP).till('main', (r) => (r.kind === 'replace' || r.kind === 'start' ? 0 : undefined))
  check(t.m.mainOpts(0).some((o) => o.t === 'extra'), 'BS13-018 Blooming Dancheong Cookie: playable after an opposing LV.3 Cookie fainted this turn')
}

// Jeff 2026-12-11: the player chooses which HP cards turn face-up, one at a time, counted from the top.
{
  const t = new T({ a: [PEP], b: [PEP], supA: 'YYY', stageA: 'BS13-034' })
  let asked = ''
  t.pick((o) => o.t === 'skill').till('main', (r) => { if (r.kind !== 'hpPick') return undefined; asked = r.opts.map((o) => o.label).join(' | '); return r.opts.findIndex((o) => /HP card 3 from the top/.test(o.label)) })
  const k = t.ck(PEP, 0)!
  check(k.hp[k.hp.length - 3].up && k.hp.filter((h) => h.up).length === 1 && /HP card 1 from the top \(taken next\)/.test(asked) && /\(bottom\)/.test(asked), `BS13-034 The Halite Monastery: the player picks HP card 3 from the top and only that one turns face-up (offered: ${asked})`)
}
{
  const t = new T({ a: [PEP], b: [PEP], supA: 'Y', handA: ['BS13-029'] })
  let n = 0
  t.pick((o) => o.t === 'item').till('main', (r) => { if (r.kind !== 'hpPick') return undefined; n++; return n === 1 ? 0 : r.opts.findIndex((o) => o.t === 'none') })
  check(n === 2 && ups(t, PEP, 0) === 1, 'BS13-029 Mountain Ridge Halite: "up to 2" lets the player stop after one')
}
// Coin toss: the winner chooses to go first or second; old games without it start as before.
{
  const deck = Array(50).fill('st1-014')
  for (const want of [0, 1]) {
    const m = new Match({ seed: 5, decks: [deck, deck], names: ['A', 'B'], toss: true })
    check(m.req!.kind === 'toss', 'coin toss: the game starts with the toss winner choosing')
    const won = m.req!.p
    m.answer(want)
    check(m.s.first === (want === 0 ? won : 1 - won), `coin toss: choosing ${want === 0 ? 'first' : 'second'} decides who goes first`)
  }
  const old = new Match({ seed: 5, decks: [deck, deck], names: ['A', 'B'] })
  check(old.req!.kind === 'mulligan', 'coin toss: a game saved without the toss starts with the opening hand, as before')
}

// Per-set check, 2026-12-11: "You can draw 1 card. If you did, discard 1 card." The discard never happened.
{
  const t = new T({ a: [{ no: 'BS2-025', hp: 1 }], b: [PEP], supB: 'RRRRRR', turn: 1, handA: [B1, B1, B1] })
  const hand = t.m.P(0).hand.length, trash = t.m.P(0).trash.length
  t.attack(PEP, 'BS2-025').till('main', (r) => (r.kind === 'optional' ? r.opts.findIndex((o) => o.t === 'yes') : undefined))
  check(t.m.P(0).trash.length === trash + 2 && t.m.P(0).hand.length === hand - 1, 'BS2-025 Mango Cookie: when it faints it draws 1 and then discards 1 (trash +1 HP card +1 discard; hand +1 -1, -1 for the Cookie played in its place)')
}

// Per-set check BS3, 2026-12-11.
{
  // The Trap's "during this battle" effect is finished as written, so the player is not out while it is still waiting.
  const t = new T({ a: [PEP], b: [{ no: 'BS3-033', hp: 1 }], supB: 'YY', handB: ['BS3-046', 'BS1-032'], brkB: ['BS1-032'], supA: 'RRR' })
  t.attack(PEP, 'BS3-033').till('main', (r) => (r.kind === 'trap' ? r.opts.findIndex((o) => o.t === 'trap') : undefined))
  check(!t.m.s.winner && t.m.cookies(1).length === 1 && t.m.def(t.m.cookies(1)[0].uid).no === 'BS1-032', 'BS3-046 Golden Cheese Colosseum: when the last [Y] LV.2 Cookie faints, a LV.1 [Y] Cookie comes back from the break area and the game goes on')
}
{
  const t = new T({ a: [PEP], b: [PEP, 'BS1-031'], supA: 'RRR', supB: 'YY', handA: ['BS3-018'] })
  t.pick((o) => o.t === 'item').till('main', (r) => (r.kind === 'mode' ? 0 : undefined))
  check(t.m.s.seen.noBlock[1] && t.said(/B cannot use Blocker/), 'BS3-018 Mushroom Spore Punch: the Blocker ban is set and shown in the log')
}
{
  const t = new T({ a: [PEP], b: [PEP, 'BS1-007'], supA: 'BBBB', handA: ['BS3-076'] })
  t.pick((o) => o.t === 'play').till('main', (r) => (r.kind === 'target' ? r.opts.findIndex((o) => o.uid === t.uid('BS1-007', 1)) : undefined))
  check(t.m.cookies(1).length === 1 && t.said(/Melon Bun Cookie is placed on the top of B's deck/), "BS3-076 Strawberry Crepe Cookie: the Cookie goes to the top of its owner's deck and the log says so")
}

// Per-set check BS4, 2026-12-11: cards moved by a cost or a trash recycle now show in the log.
{
  const t = new T({ a: [R1], b: [PEP], supA: 'B', handA: ['BS4-073'] })
  t.pick((o) => o.t === 'play').till('main', (r) => (r.kind === 'optional' ? 0 : undefined))
  check(t.said(/Melon Bun Cookie is placed on the bottom of A's deck/), 'BS4-073 Sea Fairy Cookie: the Cookie paid to the bottom of the deck is in the log')
}
{
  const t = new T({ a: [R1], b: [PEP], supA: 'B', handA: ['BS4-074', R1, R1] })
  t.pick((o) => o.t === 'play').till('main', (r) => (r.kind === 'optional' ? 0 : undefined))
  check(t.said(/A discards Melon Bun Cookie, Melon Bun Cookie\./), 'BS4-074 Peppermint Cookie: discarding the whole hand is in the log')
}
{
  const t = new T({ a: ['BS4-091'], b: [PEP], supA: 'PP', trashA: [R1, R1] })
  t.attack('BS4-091', PEP).till('main')
  check(t.m.P(0).trash.length === 0 && t.said(/returns Melon Bun Cookie, Melon Bun Cookie from the trash to the bottom of the deck/), 'BS4-091 Wizard Cookie: the cards returned from the trash are in the log')
}

// Jeff 2026-12-11: Essence of Rejuvenation with your only Cookie as the cost still plays the LV.3 ("the effect plays out").
{
  const t = new T({ a: ['BS4-030'], b: [PEP], supA: 'YY', handA: ['BS4-040'], brkA: ['BS4-026'] })
  t.pick((o) => o.t === 'item').till('main')
  check(!t.m.s.winner && t.m.cookies(0).length === 1 && t.m.def(t.m.cookies(0)[0].uid).no === 'BS4-026', 'BS4-040 Essence of Rejuvenation: the LV.3 comes back from the break area even when the cost took the only Cookie')
}
// Jeff 2026-12-11: reaching break LV.10 ends the game at once, even while a Trap is waiting.
{
  const t = new T({ a: [PEP], b: [{ no: 'BS3-033', hp: 1 }], supB: 'YY', handB: ['BS3-046', 'BS1-032'], brkB: ['BS1-032', 'BS4-026', 'BS4-038'], supA: 'RRR' })
  t.attack(PEP, 'BS3-033').till('main', (r) => (r.kind === 'trap' ? r.opts.findIndex((o) => o.t === 'trap') : undefined))
  check(t.m.s.winner === 0 && t.said(/break area reached LV\.10/), 'BS3-046 Golden Cheese Colosseum: break LV.10 still ends the game before the Trap plays a Cookie')
}

// Per-set check BS5, 2026-12-11: more log lines (a Cookie paid into the break area, support set active at the end of the turn).
{
  const t = new T({ a: ['BS5-030'], b: [PEP], supA: 'YYY', brkA: [Y1] })
  t.attack('BS5-030', PEP).till('main', (r) => (r.kind === 'optional' ? 0 : undefined))
  check(t.said(/Buttercream Choco Cookie is placed in A's break area/), "BS5-030 Buttercream Choco Cookie: putting itself in the break area to pay is in the log")
}
{
  const t = new T({ a: ['BS5-060'], b: [PEP], supA: 'GGGGG' })
  t.attack('BS5-060', PEP).till('main').pick((o) => o.t === 'end').till('main')
  check(t.m.P(0).support.filter((v) => !v.rested).length === 5 && t.said(/A sets 3 support cards as active/), 'BS5-060 Croissant Cookie: 3 support cards come back at the end of the turn and the log says so')
}

// Jeff 2026-12-11: Pirate Cookie draws only when its attack makes the Cookie faint.
{
  const t = new T({ a: ['BS5-085'], b: [PEP, { no: R1, hp: 2 }], supA: 'BBB' })
  const h = t.m.P(0).hand.length
  t.attack('BS5-085', PEP).till('main', (r) => (r.kind === 'draw' ? 0 : undefined))
  check(t.m.P(0).hand.length === h, 'BS5-085 Pirate Cookie: no draw when the attacked Cookie survives')
  const u = new T({ a: ['BS5-085'], b: [PEP, { no: R1, hp: 2 }], supA: 'BBB' })
  u.attack('BS5-085', R1).till('main', (r) => (r.kind === 'draw' ? 0 : undefined))
  check(u.m.P(0).hand.length === h + 1, 'BS5-085 Pirate Cookie: draws 1 when its attack makes the Cookie faint')
}

// Per-set check BS6, 2026-12-11: milled cards and Cookies moved out of a break area show in the log.
{
  const t = new T({ a: ['BS6-095'], b: [PEP], supA: 'PPP', trashA: ['BS6-098'] })
  t.attack('BS6-095', PEP).till('main', (r) => (r.kind === 'take' ? 0 : undefined))
  check(t.said(/B's top 5 cards go to the trash/), 'BS6-098 Currant Cream Cookie: played from the trash, it mills 5 from the opponent and the log names them')
}
{
  const t = new T({ a: [PEP], b: [PEP, 'BS4-003'], supA: 'Y', handA: ['BS6-039'], brkB: [R1] })
  t.pick((o) => o.t === 'play').till('main', (r) => (r.kind === 'optional' ? 0 : undefined))
  check(t.said(/Melon Bun Cookie goes from B's break area to the trash/) && t.said(/Madeleine Cookie is placed in B's break area/), "BS6-039 Croissant Cookie: the break area Cookie goes to the trash and the Cookie 1 LV higher takes its place, both in the log")
}

// Per-set check BS7, 2026-12-11.
{
  // "does not have [Skill]" was read but never checked: a Cookie with a skill could be picked.
  const t = new T({ a: ['BS5-036'], b: [PEP, 'BS1-031'], supA: 'Y', supB: 'Y', handA: [Y1] })
  t.pick((o) => o.t === 'skill').till('main', (r) => (r.kind === 'target' ? r.opts.findIndex((o) => o.t === 'pick') : undefined))
  check(t.hp('BS1-031', 1) > 0, 'BS5-036 Milk Cookie: a LV.1 Cookie with a skill (Marshmallow, Blocker) cannot be made to faint')
  const u = new T({ a: [Y1], b: [PEP], supA: 'YY', handA: ['BS7-036'] })
  u.pick((o) => o.t === 'play').till('main')
  check(u.hp('BS7-036', 0) === 4, 'BS7-036 Creme Knights Preceptor: it has a skill itself, so it cannot give itself +1 HP')
}
{
  // Official FAQ (Twizzly Gummy Cookie): the only Cookie faints and its effect still plays a Cookie from the trash; then one from hand too.
  const t = new T({ a: [{ no: 'BS6-101', hp: 1 }], b: [PEP], supB: 'RRR', supA: 'P', trashA: ['BS2-053'], handA: ['BS2-053'], turn: 1 })
  t.attack(PEP, 'BS6-101').till('main', (r) => (r.kind === 'optional' || r.kind === 'take' || r.kind === 'replace' ? 0 : undefined))
  check(t.m.cookies(0).length === 2 && t.m.P(0).trash.every((u) => t.m.def(u).no !== 'BS2-053'), 'BS6-101 Twizzly Gummy Cookie: alone in the battle area, it still plays a Cookie from the trash when it faints, then one from hand')
}
{
  const t = new T({ a: ['BS7-051'], b: [PEP], supCardsA: ['BS7-060'], deckA: ['BS7-044', R1, R1] })
  t.pick((o) => o.t === 'skill').till('main', (r) => (r.kind === 'take' ? r.opts.findIndex((o) => o.t === 'pick') : undefined))
  check(t.said(/from the cards looked at in the support area as rested/) && t.said(/The other cards looked at go to the trash/), 'BS7-051 Mint Choco Cookie: the card placed in support and the ones trashed are in the log')
}

// Per-set check BS8, 2026-12-11: freezes, discards of any number and support freezes show in the log.
{
  const t = new T({ a: [R1], b: [PEP], supA: 'B', handA: ['BS8-083'] })
  t.pick((o) => o.t === 'play').till('main', (r) => (r.kind === 'optional' ? 0 : r.kind === 'target' ? r.opts.findIndex((o) => o.t === 'pick') : undefined))
  check(t.said(/Peperoncino Cookie is not set as active in B's next Active Phase/), 'BS8-083 Frost Queen Cookie: the frozen Cookie is named in the log')
}
{
  const t = new T({ a: [B1], b: [PEP], supA: 'B', stageA: 'BS8-100', handA: [B1, B1] })
  t.pick((o) => o.t === 'skill' || /Lantern/.test(o.label)).till('main', (r) => (r.kind === 'discard' ? 0 : undefined))
  check(t.said(/A discards Blueberry Pie Cookie, Blueberry Pie Cookie/) && t.said(/A draws 2 cards/), 'BS8-100 Snowfall Lantern Tree: the discarded cards and the matching draw are in the log')
}

// Per-set check BS9, 2026-12-11: more silent moves now in the log.
{
  const t = new T({ a: ['BS9-062'], b: [PEP], supA: 'GGGG' })
  t.attack('BS9-062', PEP).till('main')
  check(t.said(/A places Bellflower Cookie, Bellflower Cookie from the support area in the trash/), 'BS9-062 Carameleon Cookie: the 2 support cards placed in the trash are in the log')
}
{
  const t = new T({ a: ['BS9-077', R1], b: [PEP], supA: 'B', handA: [R1] })
  t.attack('BS9-077', PEP).till('main', (r) => (r.kind === 'mode' ? 0 : undefined))
  check(t.said(/Black Raisin Cookie is placed on the top of A's deck/), 'BS9-077 Black Raisin Cookie: going to the top of the deck is in the log')
}

// Per-set check BS10, 2026-12-11.
{
  const t = new T({ a: [{ no: 'BS1-057', hp: 1 }, 'BS1-057'], b: [PEP], supA: 'GGGG', supB: 'RRR', handA: ['BS10-062'], turn: 1 })
  t.attack(PEP, 'BS1-057').till('main', (r) => (r.kind === 'trap' ? r.opts.findIndex((o) => o.t === 'trap') : r.kind === 'target' || r.kind === 'take' ? r.opts.findIndex((o) => o.t === 'pick') : undefined))
  check(t.said(/gets Bellflower Cookie from the support area on top of its HP/), 'BS10-062 Freedom Blooms Again: the support card added to HP is in the log')
}
{
  const t = new T({ a: [{ no: 'BS10-021', hp: 3 }], b: [PEP], supA: 'RRR' })
  check(!t.has((o) => o.t === 'attack'), 'BS10-021 Hollyberry Cookie: cannot attack with 3 HP or less')
}

// Per-set check BS11, 2026-12-11.
{
  const t = new T({ a: ['BS11-086'], b: [PEP], supA: 'PP', trashA: ['BS11-087'] })
  t.attack('BS11-086', PEP).till('main', (r) => (r.kind === 'take' ? 0 : undefined))
  check(t.hp('BS11-087', 0) === 6, 'BS11-087 Dark Cacao Cookie: played from the trash by Crunchy Chip, it gets +2 HP (6)')
}
{
  const t = new T({ a: [R1], b: [PEP], supA: 'PP', handA: ['BS11-081'], trashA: [R1, R1], trashB: [R1] })
  t.pick((o) => o.t === 'item').till('main')
  check(t.m.P(0).trash.length === 0 && t.m.P(1).trash.length === 0 && t.said(/A's whole trash \(3 cards\) is shuffled into the deck/), "BS11-081 Dream Traveler's Hourglass: both trashes go back into the decks, the Hourglass with them (rule 2-5-3: it goes to the trash first), and the log says so")
}

// Per-set check BS12, 2026-12-11.
for (const other of ['BS1-007', 'BS7-013']) {
  const t = new T({ a: [{ no: 'BS12-014', rested: true }, other], b: [PEP], supB: 'R' })
  t.pick((o) => o.t === 'end').till('main').pick((o) => o.t === 'end').till('main')
  check(t.ck('BS12-014', 0)!.rested === (other === 'BS1-007'), `BS12-014 Strawberry Crepe Cookie: stays rested in the Active Phase ${other === 'BS1-007' ? 'without' : 'with'} another [Arena] Cookie ${other === 'BS1-007' ? '(stays rested)' : '(set active)'}`)
}

// Per-set check promos, 2026-12-11: HP paid as a cost counts as "this Cookie's HP was reduced".
{
  const t = new T({ a: ['P-093'], b: [PEP], supA: 'RR', handA: ['BS10-018'] })
  t.pick((o) => o.t === 'item').till('main', (r) => (r.kind === 'target' ? r.opts.findIndex((o) => o.t === 'pick') : undefined))
  const hp = t.hp(PEP, 1)
  t.pick((o) => o.t === 'skill').till('main', (r) => (r.kind === 'target' ? r.opts.findIndex((o) => o.t === 'pick') : undefined))
  check(t.hp(PEP, 1) === hp - 1, 'P-093 White Peach Cookie: after an HP card is paid from it this turn, its skill deals 1 damage')
}

// Second pass, 2026-12-11: every condition forced true, boundaries, always-on abilities.
{
  const t = new T({ a: ['P-025', 'P-026'], b: [{ no: 'BS1-012', hp: 6 }], supA: 'YYY', supCardsA: ['BS3-027', 'P-025', 'P-026', 'P-027'] })
  t.attack('P-025', 'BS1-012').till('main')
  check(t.said(/Wildberry Cookie takes 6 damage/), 'P-025 Marzipan Cookie: Marzipan Cookie 2, 3 and 4 count as [Marzipan Cookie], so the attack is doubled (6)')
}
{
  const t = new T({ a: ['BS1-032'], b: [PEP], supA: 'Y', brkA: ['BS3-025'] })
  t.pick((o) => o.t === 'brkPlay').till('main')
  check(t.said(/plays Golden Cheese Cookie \(LV\.3, 1 HP\)/) && t.hp('BS3-025', 0) === 1, 'BS3-025 Golden Cheese Cookie: played from the break area with 1 HP, and the log says 1 HP')
}
{
  const t = new T({ a: ['BS1-032'], b: [PEP], supA: 'Y', brkA: ['BS8-026', 'BS1-027'], handA: ['BS9-043'], handB: ['BS3-043'] })
  const P = t.m.P(1); const u = P.hand.shift()!; P.battle[0]!.equip = { uid: u, owner: 1, grant: {} }
  t.pick((o) => o.t === 'item').till('main', (r) => (r.kind === 'target' ? r.opts.findIndex((o) => o.t === 'pick') : undefined))
  check(t.said(/Soul Jam: Light of Abundance is placed on top of Peperoncino Cookie's HP/), 'BS9-043 Heart Stained With Lies: the Soul Jam moved onto the HP is in the log')
}
{
  const t = new T({ a: ['BS10-052'], b: [PEP], supA: 'GGG', supB: 'RRRRRRR' })
  t.attack('BS10-052', PEP).till('main')
  check(t.said(/A places Bellflower Cookie from the support area in the trash/) && t.said(/B places Melon Bun Cookie from the support area in the trash/), 'BS10-052 Beet Cookie: both support cards sent to the trash are in the log')
}
{
  const t = new T({ a: ['BS12-109'], b: [PEP], supA: 'KK', supB: 'RRR', handA: ['BS11-112'] })
  t.attack('BS12-109', PEP).till('main', (r) => (r.kind === 'take' || r.kind === 'target' ? r.opts.findIndex((o) => o.t === 'pick') : undefined))
  check(t.said(/gets Pom-pom Dough Cookie face-up from the hand on top of its HP/), 'BS12-109 Licorice Cookie: a face-up card put on the HP is named in the log')
}
{
  const t = new T({ a: ['BS1-032'], b: ['BS11-038'], supA: 'Y', brkA: ['BS1-007', 'BS1-007', 'BS1-007', 'BS1-007'], handA: ['BS11-031'] })
  t.pick((o) => o.t === 'item').till('main', (r) => (r.kind === 'target' ? r.opts.findIndex((o) => o.t === 'pick') : undefined))
  check(t.said(/Director Q can use an \[Activate\] skill only by discarding 2 cards/), 'BS11-031 Winged Tree: the skill tax is in the log')
}

// Jeff's ruling 2026-12-11: under the opponent's Timekeeper Cookie, Smoked Cheese Cookie's skill is not offered at all.
for (const opp of ['BS6-010', 'BS1-007']) {
  const t = new T({ a: ['BS8-034'], b: [opp], supA: 'Y', handA: ['BS1-027'], brkA: ['BS8-026'] })
  const offered = t.has((o) => o.t === 'skill')
  check(offered === (opp === 'BS1-007'), `BS8-034 Smoked Cheese Cookie: skill ${opp === 'BS6-010' ? 'not offered under the opponent\'s Timekeeper Cookie' : 'offered normally'}`)
}

// Soul Jam: Light of Resolution (BS3-115). Jeff's ruling 2026-12-15: an effect that hits several Cookies picks each one, so the equipped Cookie is protected.
const resolve = (t: T, slot = 0) => { const P = t.m.P(1); const i = P.hand.findIndex((u) => t.m.def(u).no === 'BS3-115'); const u = P.hand.splice(i, 1)[0]; P.battle[slot]!.equip = { uid: u, owner: 1, grant: { noSelect: true, noTrash: true } } }
{
  const t = new T({ a: [R1], b: ['BS3-100', PEP], handA: ['BS1-054'], handB: ['BS3-115'], supA: 'GG' })
  resolve(t)
  const dc = t.hp('BS3-100', 1), pep = t.hp(PEP, 1)
  t.pick((o) => o.t === 'play' && t.m.def(o.uid!).no === 'BS1-054').till('main', yes)
  check(t.hp('BS3-100', 1) === dc && t.hp(PEP, 1) === pep - 1, "BS3-115 Light of Resolution: Blue Lily Cookie's 1 damage to all of the opponent's Cookies skips the equipped Cookie (official FAQ)")
}
{
  const t = new T({ a: ['BS1-032'], b: ['BS3-100', PEP], handA: ['BS3-043'], handB: ['BS3-115'], supA: 'YYY' })
  resolve(t)
  const dc = t.hp('BS3-100', 1), pep = t.hp(PEP, 1)
  t.pick((o) => o.t === 'item').till('main')
  check(t.hp('BS3-100', 1) === dc && t.hp(PEP, 1) === pep - 1, "BS3-115 Light of Resolution: Light of Abundance's 1 damage to all of the opponent's Cookies skips the equipped Cookie")
}
{
  const t = new T({ a: ['BS1-044'], b: [{ no: 'BS3-100', hp: 6 }], handB: ['BS3-115'], supA: 'YYYYY' })
  resolve(t)
  t.attack('BS1-044', 'BS3-100').till('main', (r) => (r.kind === 'optional' ? r.opts.findIndex((o) => o.t === 'yes') : undefined))
  check(t.hp('BS3-100', 1) === 1 && t.said(/takes 3 damage from Bell Pepper Cookie/), 'BS3-115 Light of Resolution: Bell Pepper Cookie still deals its extra 3 damage to the Cookie it attacks (official FAQ)')
}
{
  const t = new T({ a: ['BS1-032'], b: ['BS3-100'], supA: 'Y', brkA: ['BS8-026', 'BS1-027'], handA: ['BS9-043'], handB: ['BS3-115'] })
  resolve(t)
  t.pick((o) => o.t === 'item').till('main', (r) => (r.kind === 'target' ? r.opts.findIndex((o) => o.t === 'pick') : undefined))
  check(!t.ck('BS3-100', 1)!.equip, 'BS9-043 Heart Stained With Lies: can choose Light of Resolution itself; only the Cookie is protected (official FAQ)')
}
{
  // Jeff 2026-12-15: Supreme Whipped Cream is a Trap card, not an Item.
  const t = new T({ a: [PEP], b: [PEP], handB: ['ST3-019'], supA: 'RRRR', supB: 'GG' })
  check(t.m.P(1).hand.some((u) => t.m.def(u).no === 'ST3-019' && t.m.def(u).type === 'Trap'), 'ST3-019 Supreme Whipped Cream: the card is a Trap')
  const hp = t.hp(PEP, 1)
  t.attack(PEP, PEP).till('main', (r) => (r.kind === 'trap' ? r.opts.findIndex((o) => o.t === 'trap') : undefined))
  check(t.said(/uses the Trap Supreme Whipped Cream/) && t.hp(PEP, 1) === hp && t.m.P(1).support.length === 1, 'ST3-019 Supreme Whipped Cream: used as a Trap, the attack deals -3 and 1 support card goes to the trash')
}

// Full check of every card, 2026-12-15 (Jeff: "Find other cards that are not working properly").
// Dark Cacao under "cannot activate On Play"
{
  const t = new T({ a: ['BS11-086'], b: [PEP], supA: 'PP', trashA: ['BS11-087'] })
  t.m.s.mods.push({ on: -1, k: 'noOnPlay', n: 1, dur: 'turn', by: 1 })
  t.attack('BS11-086', PEP).till('main', (r) => (r.kind === 'take' ? 0 : undefined))
  check(t.hp('BS11-087', 0) === 6, 'BS11-087 Dark Cacao Cookie: "cannot activate [On Play]" (Wildberry, Pom-pom Dough) does not stop its +2 HP when played from the trash')
}
// newest onPlaySwap wins
{
  const t = new T({ a: [PEP], b: [PEP], supA: 'RR', handA: ['BS1-001'] })
  const st = (no: string) => (compile('Item', ({ 'BS11-047': '<[G]> <Return 1 card from your support area to your hand.> During this turn, your opponent\'s Cookies\' [On Play] become "<[N]> Return 1 card from your support area to your hand".', 'BS11-064': '<[B]> <Discard 1 card.> During this turn, your opponent\'s Cookies\' [On Play] become "<[N]> Draw up to 1 card from your deck".' } as Record<string, string>)[no]).play!.steps as any)[0]
  for (const no of ['BS11-047', 'BS11-064']) { const s = st(no); t.m.s.mods.push({ on: -1, k: 'onPlaySwap', n: 0, dur: 'turn', by: 1, steps: s.steps, text: s.text }) }
  let seen = ''
  t.pick((o) => o.t === 'play').till('main', (r) => { if (!seen) seen = r.text; return undefined })
    check(/Draw up to 1 card/.test(seen), 'BS11-047 and BS11-064: when two effects replace the On Play, the most recent one is used (official FAQ)')
}
// White Choco: the LV.1 bonus needs the attacked Cookie to be LV.1
{
  const t = new T({ a: ['BS2-075'], b: [PEP, R1], supA: 'PP' })
  t.attack('BS2-075', PEP).till('main', yes)
  check(t.hp(PEP, 1) === 5, 'BS2-075 White Choco Cookie: attacking an LV.3 Cookie deals only 1, even with an LV.1 Cookie beside it (official FAQ)')
  const u = new T({ a: ['BS2-075'], b: [PEP, { no: R1, hp: 6 }], supA: 'PP' })
  u.attack('BS2-075', R1).till('main', yes)
  check(u.hp(R1, 1) === 2, 'BS2-075 White Choco Cookie: attacking an LV.1 Cookie deals 1 and then 3')
}
// Dragon's Breath on the opponent's Cookie
{
  const t = new T({ a: [PEP], b: [PEP, R1], supA: 'PPP', handA: ['BS2-078'] })
  let can: string[] = []
  t.pick((o) => o.t === 'item').till('main', (r) => { if (r.kind === 'target') { can = r.opts.map((o) => o.label); const i = r.opts.findIndex((o) => o.uid === t.uid(R1, 1)); return i } return undefined })
  check(t.uid(R1, 1) < 0, "BS2-078 Dragon's Breath: can trash the opponent's LV.2 or lower Cookie (official FAQ)")
}
// Miniature Dragon Boat asks how many
{
  const t = new T({ a: [R1], b: [PEP], supA: 'RR', handA: ['BS3-020'] })
  const h = t.m.P(0).hand.length
  let q = ''
  t.pick((o) => o.t === 'item').till('main', (r) => { if (r.kind === 'target') return r.opts.findIndex((o) => o.t === 'pick'); if (r.kind === 'draw') { q = r.opts.map((o) => o.label).join(','); return r.opts.findIndex((o) => o.label === 'Return 2') } return undefined })
  check(t.hp(R1, 0) === 2 && t.m.P(0).hand.length === h - 1 + 2, 'BS3-020 Miniature Dragon Boat: the player chooses how many HP cards (up to 3) go back to the hand')
}
// Truthless Recluse stops Stolen Light of Truth
{
  const t = new T({ turn: 1, a: [PEP, R1], b: ['BS9-035'], handA: ['BS9-021'], supA: 'RRR', supB: 'YYY' })
  t.m.s.mods.push({ on: -1, k: 'noHeal', n: 0, dur: 'turn', by: 1 })
  const r1 = t.hp(R1, 0), rc = t.hp('BS9-035', 1)
  t.attack('BS9-035', PEP).till('main', (r) => (r.kind === 'trap' ? r.opts.findIndex((o) => o.t === 'trap') : r.kind === 'target' && r.p === 0 ? 0 : undefined))
  check(t.said(/uses the Trap Stolen Light of Truth/) && t.hp('BS9-035', 1) === rc && t.hp(R1, 0) === r1, 'BS9-035 Truthless Recluse: stops Stolen Light of Truth from adding HP (official FAQ)')
}
// Hollyberry covers only the Cookies there now
{
  const t = new T({ a: ['BS9-017', R1], b: [PEP], supA: 'RRR' })
  t.attack('BS9-017', PEP).till('main')
  const m = t.m.s.mods.find((x) => x.k === 'wardCap')
  check(!!m && JSON.stringify(m.uids) === JSON.stringify([t.uid('BS9-017', 0)]), "BS9-017 Hollyberry Cookie: the shield covers only the [Ancient] Cookies in the battle area when it is used (official FAQ)")
}
// Light of Apathy: equipping is a choice
{
  const t = new T({ a: ['BS8-059'], b: [PEP], supA: 'GG', supB: 'RRRRR', handA: ['BS8-072'] })
  let asked = false
  t.pick((o) => o.t === 'item').till('main', (r) => { if (r.kind === 'optional') { asked = true; return r.opts.findIndex((o) => o.t === 'no') } return undefined })
  check(asked && !t.ck('BS8-059', 0)!.equip, 'BS8-072 Soul Jam: Light of Apathy: equipping is a choice ("you can")')
}
// Buttercream Choco alone still plays the LV.1 from the break area
{
  const t = new T({ a: ['BS5-030'], b: [PEP], supA: 'YYY', brkA: [Y1] })
  t.attack('BS5-030', PEP).till('main', (r) => (r.kind === 'optional' ? 0 : r.kind === 'target' || r.kind === 'take' ? r.opts.findIndex((o) => o.t === 'pick') : undefined))
  check(t.uid(Y1, 0) >= 0, 'BS5-030 Buttercream Choco Cookie: alone in the battle area, it still plays the LV.1 Cookie after placing itself in the break area')
}
// Peppermint with an empty hand
{
  const t = new T({ a: [R1], b: [PEP], supA: 'BB', handA: ['BS4-074'] })
  let asked = false
  t.pick((o) => o.t === 'play').till('main', (r) => { if (r.kind === 'optional') asked = true; return undefined })
  check(!asked && t.m.P(0).hand.length === 0, 'BS4-074 Peppermint Cookie: with an empty hand, "discard your entire hand" cannot be paid (official FAQ)')
}
// Cookies of Legend with nothing to move
{
  const t = new T({ a: [PEP], b: [PEP], stageA: 'BS4-111', supA: 'RRRRR' })
  t.pick((o) => o.t === 'skill').till()
  check(t.hp(PEP, 0) === 6, 'BS4-111 Cookies of Legend: with no LV.2 or lower Cookie to move, the +1 HP does not happen (official FAQ)')
}
// Moonlight mills past the end of the deck
{
  const t = new T({ a: [PEP], b: [PEP], handA: ['BS4-089'] })
  const P = t.m.P(1); P.trash = P.deck.splice(0, P.deck.length - 2)
  t.pick((o) => o.t === 'play').till('main')
  check(P.trash.length === 3, 'BS4-089 Moonlight Cookie: milling past the end of the deck refreshes, then the rest go to the trash (official FAQ)')
}
// Herb Cookie: only this Cookie counts
for (const from of ['hand', 'support']) {
  const t = new T({ a: ['BS12-055', PEP], b: [PEP], handA: [R1] })
  t.m.s.seen.n[0]['from:support'] = 1
  t.ck('BS12-055', 0)!.from = from; t.ck('BS12-055', 0)!.at = t.m.s.turn
  t.m.req!.opts.splice(0, t.m.req!.opts.length, ...t.m.mainOpts(0))
  const sup = t.m.P(0).support.length
  if (t.has((o) => o.t === 'skill')) t.pick((o) => o.t === 'skill').till('main', (r) => (r.kind === 'optional' ? r.opts.findIndex((o) => o.t === 'yes') : r.kind === 'draw' ? 0 : undefined))
  const used = t.uid('BS12-055', 0) < 0 && t.m.P(0).support.length === sup + 1
  check(used === (from === 'support'), `BS12-055 Herb Cookie: played from the ${from}, its skill ${from === 'support' ? 'works' : 'does nothing'} (only this Cookie counts)`)
}
// Jeff's answers 2026-12-15: Blackberry can count itself; Light of Silence needs a refresh at any point this game.
for (const brk of [[], ['BS1-032', 'BS1-032']]) {
  const t = new T({ a: ['BS2-011'], b: ['BS1-007'], supA: 'YY', brkA: brk })
  t.pick((o) => o.t === 'skill').till('replace', (r) => (r.kind === 'take' ? r.opts.findIndex((o) => o.uid != null && t.m.def(o.uid).no === 'BS2-011') : undefined))
  // It is back in hand, so the empty battle area offers to play it again.
  const back = t.m.P(0).hand.filter((u) => t.m.def(u).no === 'BS2-011').length
  check(back === 1, `BS2-011 Blackberry Cookie: with ${brk.length} other Cookies in the break area it can return itself (LV.3)`)
}
for (const when of ['never', 'earlier'] as const) {
  const t = new T({ a: ['BS10-122'], b: ['BS1-007'], supA: 'PP', handA: ['BS10-119'] })
  if (when === 'earlier') t.m.P(0).refreshed = true
  const hp = t.hp('BS1-007', 1)
  t.pick((o) => o.t === 'item' && t.m.def(o.uid!).no === 'BS10-119').till('main', (r) => (r.kind === 'optional' ? r.opts.findIndex((o) => o.t === 'yes') : undefined))
  const hit = t.hp('BS1-007', 1) < hp, worn = !!t.ck('BS10-122', 0)?.equip
  check(when === 'earlier' ? hit && worn : !hit && !worn, `BS10-119 Light of Silence: ${when === 'earlier' ? 'refreshed earlier this game, it deals 1 damage and equips' : 'never refreshed, it does nothing'}`)
}

// Jeff 2026-12-15: placing a Stage whose text says "Place in your stage area and draw 1 card" must draw. Stages never ran their placing effect before.
for (const [no, col] of [['BS13-015', 'RRRR'], ['BS13-034', 'YYYY'], ['BS13-053', 'GGGG']] as const) {
  const t = new T({ a: [PEP], b: [PEP], handA: [no], supA: col })
  const hand = t.m.P(0).hand.length, deck = t.m.P(0).deck.length
  t.pick((o) => o.t === 'stage').till()
  const P = t.m.P(0)
  check(!!P.stage && t.m.def(P.stage.uid).no === no && P.hand.length === hand && P.deck.length === deck - 1, `${no}: placing it in the stage area draws 1 card`)
}
// Replacing a Stage with another draw Stage also draws.
{
  const t = new T({ a: [PEP], b: [PEP], handA: ['BS13-015'], supA: 'RRRR', stageA: 'BS13-034' })
  const deck = t.m.P(0).deck.length
  t.pick((o) => o.t === 'stage').till()
  check(t.m.def(t.m.P(0).stage!.uid).no === 'BS13-015' && t.m.P(0).deck.length === deck - 1 && t.m.P(0).trash.some((u) => t.m.def(u).no === 'BS13-034'), 'BS13-015 Plum Blossom Palace: replacing an old Stage trashes it and still draws 1')
}

done()

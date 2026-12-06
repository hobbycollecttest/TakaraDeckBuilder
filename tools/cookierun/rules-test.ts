// Rule tests for the CookieRun engine: small arranged matches that check one rule each.
// Run: npx tsx tools/cookierun/rules-test.ts   (rule numbers are from Comprehensive Rules 1.8)
import { DEFS, Match, type Opt, type Side } from '../../src/sim/cr/engine.js'
const id = (no: string) => [...DEFS.values()].find((d) => d.no === no)!.id
const G = id('ST1-011') // GingerBrave: LV.1, 2 HP, <N> 1 damage
const C = id('ST1-004') // Carrot Cookie: FLIP, LV.1, 1 HP; FLIP: <Discard 1 card.> +1 HP
const P = id('ST1-014') // Peperoncino Cookie: LV.3, 6 HP, <NNN> 3 damage
let failed = 0
const check = (ok: boolean, what: string) => { if (!ok) { failed++; console.log('FAIL', what) } else console.log('ok  ', what) }
/** A deck given in the order it will be drawn. */
const deck = (drawn: string[]) => [...drawn, ...Array(60 - drawn.length).fill(G)].reverse()
const pick = (m: Match, f: (o: Opt) => boolean) => { const i = m.req!.opts.findIndex(f); if (i < 0) throw new Error(`no such option in ${m.req!.kind}: ${m.req!.opts.map((o) => o.t + ':' + o.label).join(' | ')}`); m.answer(i) }
const endTurn = (m: Match) => pick(m, (o) => o.t === 'end')
const support = (m: Match) => pick(m, (o) => o.t === 'support')
const attack = (m: Match) => pick(m, (o) => o.t === 'attack')
const hp = (m: Match, p: Side) => m.cookies(p)[0]?.hp.length

// Hand of six GingerBrave; the starting Cookie gets a Carrot (bottom) and a GingerBrave (top) as HP.
const plain = () => deck([G, G, G, G, G, G, C, G])
{
  const m = new Match({ seed: 1, decks: [plain(), plain()], names: ['A', 'B'], fixed: 0 })
  pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.t === 'keep'); m.answer(0); m.answer(0)
  check(m.s.turn === 1 && m.req!.kind === 'support' && m.P(0).hand.length === 5, '6-3-1: the first player does not draw on the first turn')
  support(m)
  check(!m.req!.opts.some((o) => o.t === 'attack'), '6-5-4-1: the first player cannot attack on the first turn')
  check(m.req!.opts.some((o) => o.t === 'play'), '3-5-6: a second Cookie can be played while a slot is free')
  endTurn(m)
  check(m.s.turn === 2 && m.P(1).hand.length === 7, '6-3-1: the second player draws two')
  support(m)
  attack(m)
  check(hp(m, 0) === 1 && m.req!.kind === 'main', '4-6-2: 1 damage turns up the top HP card; a card that is not a FLIP card offers nothing')
  check(m.find(m.cookies(1)[0].uid)!.c.rested, '7-1-1-1: the attacker is rested')
  check(!m.req!.opts.some((o) => o.t === 'attack'), '7-1: a rested Cookie cannot attack again')
  endTurn(m)
  support(m); attack(m); endTurn(m)
  support(m); attack(m)
  check(m.req!.kind === 'flip' && m.req!.p === 0, '4-6-3: a FLIP card turned up by damage may be used by its owner')
  pick(m, (o) => o.t === 'yes')
  check(m.req!.kind === 'discard', '8-2: the FLIP cost (discard 1) is paid first')
  m.answer(0)
  check(m.cookies(0).length === 1 && hp(m, 0) === 1 && m.breakLv(0) === 0, 'FLIP +1 HP on the last HP card keeps the Cookie in play')
  endTurn(m)
  support(m); attack(m)
  check(m.req!.kind === 'flip' && m.req!.p === 1, 'the defender is offered its own FLIP')
  pick(m, (o) => o.t === 'no')
  check(m.breakLv(1) === 1, '7-1-3-2, 10-2-1: at 0 HP the Cookie faints and its level is added to the break area')
  check(m.req!.kind === 'replace' && m.req!.p === 1 && !m.req!.opts.some((o) => o.t === 'none'), '9-6: the player must replace the Cookie when the battle area is empty')
  m.answer(0)
  check(m.cookies(1).length === 1 && m.req!.kind === 'main' && m.req!.p === 0, '9-6-1: play continues in the attacker\'s Main Phase')
}
// Break area LV.10 ends the game: Peperoncino (LV.3) with 1 HP card left faints four times in a row.
{
  const strong = deck([P, P, P, P, P, P, G, G, G, G, G, G])
  const weak = deck([P, P, P, P, P, P])
  const m = new Match({ seed: 1, decks: [strong, weak], names: ['A', 'B'], fixed: 0 })
  pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.t === 'keep'); m.answer(0); m.answer(0)
  let guard = 0
  while (m.req && guard++ < 400) {
    const r = m.req
    // B never attacks; A attacks whenever it can.
    if (r.kind === 'support') support(m)
    else if (r.kind === 'main') { if (r.p === 0 && r.opts.some((o) => o.t === 'attack')) attack(m); else endTurn(m) }
    else m.answer(0)
  }
  check(m.s.winner === 0 && /break area reached LV\.1[0-2]/.test(m.s.reason), `1-2-1-1-1: a break area of LV.10 or more loses the game (${m.s.reason})`)
}
// Refresh: an empty deck takes one Cookie from the trash to the break area.
{
  const m = new Match({ seed: 3, decks: [plain(), plain()], names: ['A', 'B'], fixed: 0 })
  pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.t === 'keep'); m.answer(0); m.answer(0)
  const P0 = m.P(0)
  P0.trash.push(...P0.deck.splice(0, P0.deck.length - 1))
  support(m); endTurn(m); support(m); endTurn(m)
  check(P0.refreshed && m.breakLv(0) === 1 && P0.deck.length > 40, '9-3: drawing the last card refreshes: one Cookie goes to the break area and the trash becomes the deck')
}
console.log(failed ? `${failed} FAILED` : 'All rule tests passed.')
process.exit(failed ? 1 : 0)

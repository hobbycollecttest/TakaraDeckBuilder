// Rule tests for the CookieRun engine: small arranged matches that check one rule each.
// Run: npx tsx tools/cookierun/rules-test.ts   (rule numbers are from Comprehensive Rules 1.8)
import { DEFS, Match, rules, type Ctx, type Gen, type Opt, type Req, type Side } from '../../src/sim/cr/engine.js'
import { compile } from '../../src/sim/cr/text.js'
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
// Icons on older cards: On Play happens once when the Cookie is played; Activate with Once Per Turn can be used once each turn.
{
  const N2 = id('ST1-002') // Ninja Cookie: [On Play] <R> ...
  const D = id('ST1-003') // Dino-Sour Cookie: [Activate] [Once Per Turn] <RRNN> 2 damage to up to 2 Cookies
  const m = new Match({ seed: 5, decks: [deck([G, N2, D, G, G, G]), plain()], names: ['A', 'B'], fixed: 0 })
  pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.label === 'GingerBrave'); m.answer(0)
  const P0 = m.P(0)
  // Give A five Red support cards so costs can be paid.
  for (let i = 0; i < 5; i++) P0.support.push({ uid: P0.deck.shift()!, rested: false })
  pick(m, (o) => o.t === 'none')
  pick(m, (o) => o.t === 'play' && o.label.includes('Dino'))
  const skills = () => m.req!.opts.filter((o) => o.t === 'skill').length
  check(m.req!.kind === 'main' && skills() === 1, 'Activate: the skill is offered in the Main Phase')
  pick(m, (o) => o.t === 'skill')
  while (m.req!.kind !== 'main') m.answer(0)
  check(skills() === 0 && hp(m, 1) === 0 + (m.cookies(1)[0]?.hp.length ?? 0), 'Once Per Turn: the skill is not offered again this turn')
  check(m.log.some((l) => /takes 2 damage from Dino-Sour/.test(l.text)), 'the skill dealt its 2 damage')
}
{
  const N2 = id('ST1-002')
  const m = new Match({ seed: 6, decks: [deck([G, N2, G, G, G, G]), plain()], names: ['A', 'B'], fixed: 0 })
  pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.label === 'GingerBrave'); m.answer(0)
  const P0 = m.P(0)
  for (let i = 0; i < 3; i++) P0.support.push({ uid: P0.deck.shift()!, rested: false })
  pick(m, (o) => o.t === 'none')
  pick(m, (o) => o.t === 'play' && o.label.includes('Ninja'))
  check(m.req!.kind === 'optional', 'On Play: the effect is offered once, at the moment the Cookie is played')
  pick(m, (o) => o.t === 'no')
  check(m.req!.kind === 'main' && !m.req!.opts.some((o) => o.t === 'skill'), 'On Play: it cannot be used again later like an Activate skill')
}
// Captain Ice Cookie: once per turn it takes 1 less attack damage from LV.1 Cookies (ruling from Jeff, 2026-12-06).
{
  const ICE = id('BS4-080')
  const m = new Match({ seed: 7, decks: [plain(), deck([ICE, G, G, G, G, G])], names: ['A', 'B'], fixed: 0 })
  pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.t === 'keep'); m.answer(0); pick(m, (o) => o.label.includes('Captain Ice'))
  const P0 = m.P(0)
  for (let i = 0; i < 3; i++) P0.support.push({ uid: P0.deck.shift()!, rested: false })
  pick(m, (o) => o.t === 'none'); pick(m, (o) => o.t === 'play'); endTurn(m)
  pick(m, (o) => o.t === 'none'); endTurn(m)
  pick(m, (o) => o.t === 'none')
  const before = hp(m, 1)!
  attack(m)
  while (m.req!.kind !== 'main') pick(m, (o) => o.t === 'none' || o.t === 'no')
  check(hp(m, 1) === before, 'once per turn: the first attack from a LV.1 Cookie is reduced by 1 (to 0)')
  attack(m)
  while (m.req && m.req.kind !== 'main') pick(m, (o) => o.t === 'none' || o.t === 'no')
  check(hp(m, 1) === before - 1, 'once per turn: the second attack that turn deals its full damage')
}
// Special Play (4-10): only in your own Main Phase, by giving up what the card asks for; never as a starting or replacement Cookie.
{
  const MOLD = id('BS11-111') // [Special Play] Place 1 Black LV.1 Cookie from your battle area into your trash.
  const K1 = [...DEFS.values()].find((d) => d.color === 'Black' && d.lv === 1 && d.type === 'Cookie' && !/Special Play/.test(d.text))!.id
  const m = new Match({ seed: 8, decks: [deck([MOLD, K1, G, G, G, G]), plain()], names: ['A', 'B'], fixed: 0 })
  pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.t === 'keep')
  check(!m.req!.opts.some((o) => o.label.includes('Mold')), '4-10-1-1: a Special Play Cookie cannot be the starting Cookie')
  pick(m, (o) => o.label === 'GingerBrave'); m.answer(0)
  pick(m, (o) => o.t === 'none')
  check(!m.req!.opts.some((o) => o.t === 'play' && o.label.includes('Mold')), 'Special Play is not offered without the Cookie it asks for')
  pick(m, (o) => o.t === 'play' && !o.label.includes('Ginger') && !o.label.includes('Mold'))
  while (m.req!.kind !== 'main') m.answer(m.req!.opts.length - 1)
  check(m.req!.opts.some((o) => o.t === 'play' && o.label.includes('Mold')), 'Special Play is offered once a Black LV.1 Cookie is in the battle area, even with both slots full')
  pick(m, (o) => o.t === 'play' && o.label.includes('Mold'))
  while (m.req!.kind !== 'main') m.answer(0)
  check(m.cookies(0).some((c) => m.name(c.uid).includes('Mold')) && m.P(0).trash.some((u) => m.s.cards[u] === K1) && m.cookies(0).length === 2, 'the Black LV.1 Cookie went to the trash and the Special Play Cookie took its place')
}
// Extra Deck (6-5-2-2, 9-4): one Extra Cookie a turn when its condition is met; it never goes to the hand.
{
  const SW = id('BS10-123') // [EXTRA] If you refreshed during this game, <discard 2 cards.> Play this Cookie.
  const m = new Match({ seed: 9, decks: [plain(), plain()], extras: [[SW, SW], []], names: ['A', 'B'], fixed: 0 })
  pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.t === 'keep'); m.answer(0); m.answer(0)
  pick(m, (o) => o.t === 'none')
  check(!m.req!.opts.some((o) => o.t === 'extra'), 'an Extra Cookie is not offered while its condition is not met')
  m.P(0).refreshed = true
  endTurn(m); pick(m, (o) => o.t === 'none'); endTurn(m); pick(m, (o) => o.t === 'none')
  check(m.req!.opts.filter((o) => o.t === 'extra').length === 1, 'it is offered once the condition is met')
  const hand = m.P(0).hand.length
  pick(m, (o) => o.t === 'extra')
  while (m.req!.kind !== 'main') m.answer(0)
  check(m.cookies(0).length === 2 && m.P(0).hand.length === hand - 2 && m.P(0).extra.length === 1, 'its cost (discard 2) was paid and it came from the Extra Deck')
  check(!m.req!.opts.some((o) => o.t === 'extra'), '6-5-2-2: only one Extra Cookie can be played each turn')
}
// 6-6-1-1: "When your turn ends" effects happen in the End Phase of their owner's turn only.
{
  const LB = id('BS1-066') // Lillybell Cookie: When your turn ends, set 1 card from your support area as active.
  const m = new Match({ seed: 10, decks: [deck([LB, G, G, G, G, G]), plain()], names: ['A', 'B'], fixed: 0 })
  pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.label.includes('Lillybell')); m.answer(0)
  const P0 = m.P(0)
  for (let i = 0; i < 2; i++) P0.support.push({ uid: P0.deck.shift()!, rested: true })
  pick(m, (o) => o.t === 'none'); endTurn(m); m.answer(0)
  check(P0.support.filter((x) => x.rested).length === 1, 'the end-of-turn effect set exactly 1 support card as active')
  check(m.log.filter((l) => /end-of-turn effect of Lillybell/.test(l.text)).length === 1, 'it was used once')
  pick(m, (o) => o.t === 'none'); endTurn(m)
  check(m.log.filter((l) => /end-of-turn effect of Lillybell/.test(l.text)).length === 1 && m.s.turn === 3, 'it does not happen at the end of the opponent\'s turn')
}
// ---------- one effect at a time ----------
// A quiet board: each side has a GingerBrave with 2 HP, five cards in hand and three active support cards.
function board() {
  const m = new Match({ seed: 20, decks: [plain(), plain()], names: ['A', 'B'], fixed: 0 })
  pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.t === 'keep'); m.answer(0); m.answer(0)
  for (const p of [0, 1] as Side[]) for (let i = 0; i < 3; i++) m.P(p).support.push({ uid: m.P(p).deck.shift()!, rested: false })
  return m
}
/** Carries out one card text for player A. `choose` answers the questions it asks (default: the first option). */
function run(m: Match, text: string, choose: (r: Req) => number = () => 0) {
  const c = compile('Item', text)
  if (!c.ok) throw new Error(`not understood: ${text}: ${c.why.join(' | ')}`)
  const x: Ctx = { p: 0, self: m.cookies(0)[0].uid, sel: [] }
  const g: Gen = m.exec(c.play!.steps, x)
  let r = g.next()
  while (!r.done) r = g.next(choose(r.value))
}
const eff = (what: string, text: string, test: (m: Match) => boolean, prep?: (m: Match) => void, choose?: (r: Req) => number) => {
  const m = board()
  prep?.(m)
  let ok = false
  try { run(m, text, choose); ok = test(m) } catch (e) { console.log('   ', String(e)) }
  check(ok, `${what}: "${text.replace(/¶/g, ' / ')}"`)
}
const last = (r: Req) => r.opts.length - 1
eff('draw to a hand size', 'Draw cards from your deck until there are 7 cards in your hand.', (m) => m.P(0).hand.length === 7)
eff('heal all your Cookies', 'All of your Cookies gain +1 HP.', (m) => hp(m, 0) === 3 && hp(m, 1) === 2)
eff('draw then discard', 'Draw up to 2 cards from your deck and discard 1 card.', (m) => m.P(0).hand.length === 6 && m.P(0).trash.length === 1)
eff('choose one (second choice)', 'Select 1 of the following.¶Draw up to 1 card from your deck.¶All of your Cookies gain +1 HP.', (m) => hp(m, 0) === 3 && m.P(0).hand.length === 5, undefined, (r) => (r.kind === 'mode' ? 1 : 0))
eff('break area to trash lowers the level', 'Place up to 1 LV.1 Cookie from your break area into your trash.', (m) => m.breakLv(0) === 0 && m.P(0).trash.length === 1, (m) => { m.P(0).brk.push(m.P(0).deck.shift()!) })
eff('return a Cookie from the trash', 'Return up to 1 Cookie from your trash to your hand.', (m) => m.P(0).hand.length === 6 && m.P(0).trash.length === 0, (m) => { m.P(0).trash.push(m.P(0).deck.shift()!) })
eff('play a Cookie from the trash', 'Play up to 1 Cookie from your trash.', (m) => m.cookies(0).length === 2 && m.cookies(0)[1].hp.length === 2, (m) => { m.P(0).trash.push(m.P(0).deck.shift()!) })
eff('no third Cookie', 'Play up to 1 Cookie from your trash.', (m) => m.cookies(0).length === 2 && m.P(0).trash.length === 1, (m) => { const P = m.P(0); P.trash.push(P.deck.shift()!); P.battle[1] = { uid: P.deck.shift()!, rested: false, hp: [], once: [] } })
eff('freeze', "Select up to 1 of your opponent's Cookies. That Cookie is not set as active during your opponent's next Active Phase.", (m) => m.cookies(1)[0].frozen === true)
eff('placed in the break area is not a faint', "Select up to 1 of your opponent's Cookies. Place that Cookie in your opponent's break area.", (m) => m.breakLv(1) === 1 && m.cookies(1).length === 0 && m.s.seen.fainted[1] === 0 && m.P(1).owed === 1)
eff('both players mill', 'Both players place 2 cards from the top of their decks into the trash.', (m) => m.P(0).trash.length === 2 && m.P(1).trash.length === 2)
eff('a required choice that cannot be made stops the rest', 'Select 1 of your Cookies whose remaining HP is 9 or more. Draw 2 cards from your deck.', (m) => m.P(0).hand.length === 5)
eff('an "up to" choice of none lets the rest happen', "Select up to 1 of your opponent's Cookies whose remaining HP is 9 or more. Draw 2 cards from your deck.", (m) => m.P(0).hand.length === 7)
eff('each player trashes a support card', "Place 1 card from each player's support area into their trash.", (m) => m.P(0).support.length === 2 && m.P(1).support.length === 2)
eff('damage to every Cookie', 'All Cookies receive 1 damage.', (m) => hp(m, 0) === 1 && hp(m, 1) === 1)
eff('damage that empties the HP pile makes the Cookie faint', "All of your opponent's Cookies receive 2 damage.", (m) => m.cookies(1).length === 0 && m.breakLv(1) === 1 && m.s.seen.fainted[1] === 1, undefined, last)
eff('attack damage up for the turn', 'Select up to 1 of your Cookies. During this turn, that Cookie gains +2 attack damage.', (m) => m.damage(m.cookies(0)[0].uid, 0, m.cookies(1)[0].uid) === 3)
eff('attack damage never goes below 0', "Select up to 1 of your opponent's Cookies. During this turn, that Cookie deals -3 attack damage.", (m) => m.damage(m.cookies(1)[0].uid, 0, m.cookies(0)[0].uid) === 0)
eff('HP card to hand', "Select up to 1 of your Cookies. Return 1 card from the top of that Cookie's HP to your hand.", (m) => hp(m, 0) === 1 && m.P(0).hand.length === 6)
eff('trashing HP cards is not damage (no FLIP)', "Select up to 1 of your opponent's Cookies. Place 1 card from the top of that Cookie's HP into the trash.", (m) => hp(m, 1) === 1 && m.P(1).trash.length === 1)
eff('opponent discards by their own choice', 'Your opponent places 1 card from their hand into their trash.', (m) => m.P(1).hand.length === 4)
eff('random discard', "Place 1 random card from your opponent's hand into the trash.", (m) => m.P(1).hand.length === 4 && m.P(1).trash.length === 1)
eff('support from the deck', 'Take 1 card from the top of your deck and place it in your support area as rested.', (m) => m.P(0).support.length === 4 && m.P(0).support[3].rested)
eff('looks back: nobody fainted yet', "During this turn, if your opponent's Cookie fainted, draw up to 1 card from your deck.", (m) => m.P(0).hand.length === 5)
eff('looks back: a Cookie fainted', "During this turn, if your opponent's Cookie fainted, draw up to 1 card from your deck.", (m) => m.P(0).hand.length === 6, (m) => { m.s.seen.fainted[1] = 1 })
eff('bounce', "Select up to 1 of your opponent's Cookies. Return that Cookie to its owner's hand.", (m) => m.cookies(1).length === 0 && m.P(1).hand.length === 6 && m.P(1).trash.length === 2)
eff('reveal the top card: it matches', 'Reveal 1 card from the top of your deck. If that card is a [R] LV.1 Cookie, draw up to 2 cards from your deck.', (m) => m.P(0).hand.length === 7 && m.log.some((l) => /reveals GingerBrave/.test(l.text)))
eff('reveal the top card: it does not match', 'Reveal 1 card from the top of your deck. If that card is a [B] LV.2 Cookie, draw up to 2 cards from your deck.', (m) => m.P(0).hand.length === 5 && m.P(0).deck.length === 49)
eff('a failed reveal does not reuse an earlier choice', "Select up to 1 of your opponent's Cookies. That Cookie receives 1 damage. Then, reveal 1 card from the top of your deck. If that card is a [B] LV.2 Cookie, select up to 1 of your opponent's Cookies. That Cookie receives 1 damage.", (m) => hp(m, 1) === 1)
eff('look at the top cards and take one', 'View 3 cards from the top of your deck, reveal up to 1 [R] card from the viewed cards, and add it to your hand. Then, place the remaining cards in the trash.', (m) => m.P(0).hand.length === 6 && m.P(0).trash.length === 2 && m.P(0).deck.length === 46)
eff('look at the top cards with only two left: no Refresh in the middle', 'View 3 cards from the top of your deck, reveal up to 1 [R] card from the viewed cards, and add it to your hand. Then, place the remaining cards in the trash.', (m) => m.P(0).hand.length === 6 && m.P(0).refreshed && m.breakLv(0) === 1, (m) => { const P = m.P(0); P.trash.push(...P.deck.splice(0, P.deck.length - 2)) })
eff('reorder the top of the deck', 'View 3 cards from the top of your deck; place them back to the top of your deck in any order.', (m) => m.P(0).deck.length === 49 && m.P(0).hand.length === 5)
// Equip (10-1-7): the card goes under the Cookie, gives what it says, and is trashed when the Cookie leaves.
{
  const SJ = id('BS3-019') // Soul Jam: Light of Passion: 2 damage, then you can Equip to Hollyberry Cookie: +1 attack damage
  const HOLLY = [...DEFS.values()].find((d) => d.name === 'Hollyberry Cookie' && d.type === 'Cookie')!.id
  const m = board()
  const P0 = m.P(0)
  m.s.cards[m.cookies(0)[0].uid] = HOLLY
  const sj = P0.hand[0]
  m.s.cards[sj] = SJ
  const before = m.damage(m.cookies(0)[0].uid, 0, m.cookies(1)[0].uid)
  pick(m, (o) => o.t === 'none')
  pick(m, (o) => o.t === 'item')
  pick(m, (o) => o.t === 'none') // 2 damage: choose nobody, to keep the board
  check(m.req!.kind === 'optional', 'Equip with "you can" is offered as a choice')
  pick(m, (o) => o.t === 'yes')
  while (m.req!.kind !== 'main') m.answer(0)
  const c = m.cookies(0)[0]
  check(c.equip?.uid === sj && !P0.trash.includes(sj), 'the Soul Jam sits under the Cookie, not in the trash')
  check(m.damage(c.uid, 0, m.cookies(1)[0].uid) === before + 1, 'the equipped Cookie deals +1 attack damage')
  m.s.cards[P0.hand[0]] = SJ
  check(!m.req!.opts.some((o) => o.t === 'item') || (() => { pick(m, (o) => o.t === 'item'); pick(m, (o) => o.t === 'none'); return m.req!.kind === 'main' })(), '10-1-7-2: a second card cannot be equipped to the same Cookie')
  const g = m.exec([{ k: 'bounce', t: 'this' }], { p: 0, self: c.uid, sel: [] })
  let r = g.next(); while (!r.done) r = g.next(0)
  check(P0.trash.includes(sj), '10-1-7-1: when the Cookie leaves, the equipped card goes to the trash')
}
eff('damage for each Cookie in your break area', "Select up to 1 of your opponent's Cookies. That Cookie receives 1 damage for each LV.1 Cookie in your break area.", (m) => hp(m, 1) === 1, (m) => { m.P(0).brk.push(m.P(0).deck.shift()!) })
eff('damage for each: none in the break area', "Select up to 1 of your opponent's Cookies. That Cookie receives 1 damage for each LV.1 Cookie in your break area.", (m) => hp(m, 1) === 2)
eff('no Blocker this turn', 'During this turn, your opponent cannot activate [Blocker].', (m) => m.s.seen.noBlock[1] && !m.s.seen.noBlock[0])
eff('break area Cookie to the trash, two-sentence wording', 'Select up to 1 LV.2 or lower Cookie from your break area. Place that Cookie in the trash.', (m) => m.breakLv(0) === 0, (m) => { m.P(0).brk.push(m.P(0).deck.shift()!) })
eff('weaker attacks during the opponent\'s next turn', "Select up to 2 of your opponent's Cookies. Those Cookies deal -1 attack damage each during your opponent's next turn.", (m) => m.damage(m.cookies(1)[0].uid, 0, m.cookies(0)[0].uid) === 0)
eff('HP cannot reach 0 this battle', "Select up to 1 of your Cookies. That Cookie's HP cannot reach 0 during this battle. Then, all Cookies receive 3 damage.", (m) => hp(m, 0) === 1 && m.cookies(1).length === 0, undefined, (r) => (r.kind === 'order' ? 0 : 0))
eff('return your own Cookie to hand', 'Return 1 [R] Cookie whose remaining HP is 2 or more to your hand.', (m) => m.cookies(0).length === 0 && m.P(0).hand.length === 6 && m.cookies(1).length === 1)
eff('draw then put one back on top', 'Draw up to 2 cards from your deck and place 1 card from your hand on the top of your deck.', (m) => m.P(0).hand.length === 6 && m.P(0).deck.length === 48)
eff('your Cookie to the support area', 'Select 1 Cookie from your battle area that is LV.2 or lower and place it in your support area as active.', (m) => m.cookies(0).length === 0 && m.P(0).support.length === 4 && m.P(0).trash.length === 2)
eff('trash an opposing Cookie', "Place up to 1 Cookie that is LV.2 or lower from your opponent's battle area into their trash.", (m) => m.cookies(1).length === 0 && m.breakLv(1) === 0 && m.P(1).trash.length === 3)
eff('top HP card of every opposing Cookie', "Place 1 card from the top of all of your opponent's Cookies' HP into the trash.", (m) => hp(m, 1) === 1)
eff('only on your turn', 'If activated during your turn, draw up to 1 card from your deck.', (m) => m.P(0).hand.length === 6)
eff('"if you did": it happened', 'Take 1 card from your support area to your hand. If you did, you can draw 1 card from your deck.', (m) => m.P(0).hand.length === 7 && m.P(0).support.length === 2)
eff('"if you did": it could not happen', 'Take 1 card from your support area to your hand. If you did, you can draw 1 card from your deck.', (m) => m.P(0).hand.length === 5, (m) => { m.P(0).support.length = 0 })
eff('freeze that can be bought off', "Select up to 1 of your opponent's Cookies. During your opponent's next Active Phase, that Cookie is not set as active unless your opponent discards 2 cards from their hand.", (m) => m.cookies(1)[0].frozen === true && m.cookies(1)[0].thaw === 2)
eff('set your Cookie as active', 'Set up to 1 of your Cookies as active.', (m) => !m.cookies(0)[0].rested, (m) => { m.cookies(0)[0].rested = true })
// Cake Hounds: when it faints on your turn you may move it from the break area to the trash for an effect.
{
  const m = board()
  const HOUND = id('BS8-012') // [Your Turn] When this Cookie faints, <place this Cookie from the break area into the trash.> Draw up to 1 card.
  const me = m.cookies(0)[0].uid
  m.s.cards[me] = HOUND
  let g: Gen = m.exec([{ k: 'faint', t: 'this' }], { p: 0, self: me, sel: [] })
  let r = g.next(); while (!r.done) r = g.next(0)
  check(m.breakLv(0) === 1, 'the Cake Hound fainted and counts LV.1 in the break area')
  g = (m as unknown as { settle: () => Gen }).settle()
  r = g.next(); while (!r.done) r = g.next(0)
  check(m.breakLv(0) === 0 && m.P(0).trash.includes(me) && m.P(0).hand.length === 5, 'paying its cost moved it to the trash (break area back to LV.0) and drew 1; a new Cookie was played from hand')
}
// Awaken (4-9): the Awakened Cookie goes on top, keeps the HP cards, comes in active, and uses the turn's one Extra Deck play.
{
  const AW = id('BS8-104') // Dark Cacao Cookie: if [Dark Cacao Cookie] was played from your trash this turn, you can Awaken that Cookie
  const BASE = [...DEFS.values()].find((d) => d.name === 'Dark Cacao Cookie' && d.type === 'Cookie')!.id
  const m = new Match({ seed: 21, decks: [plain(), plain()], extras: [[AW], []], names: ['A', 'B'], fixed: 0 })
  pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.t === 'keep'); m.answer(0); m.answer(0)
  const c = m.cookies(0)[0]
  const old = c.uid
  m.s.cards[old] = BASE
  check(!m.mainOpts(0).some((o) => o.t === 'awaken'), 'Awaken is not offered for a Cookie that was not played from the trash this turn')
  c.from = 'trash'; c.at = m.s.turn; c.rested = true
  pick(m, (o) => o.t === 'none')
  pick(m, (o) => o.t === 'awaken')
  while (m.req!.kind !== 'main') pick(m, (o) => o.t === 'no' || o.t === 'none' || true)
  check(c.uid !== old && m.name(c.uid) === 'Dark Cacao Cookie' && c.under?.[0] === old && c.hp.length === 4 && !c.rested && m.P(0).extra.length === 0, 'the Awakened Cookie is on top, kept the 2 HP cards, added its HP+2 (2-4-2-2) and is active')
  check(!m.mainOpts(0).some((o) => o.t === 'awaken' || o.t === 'extra'), 'no second Extra Deck play this turn, and an Awakened Cookie cannot be awakened again')
}
eff('looks back: an Item was used this turn', "During this turn, if an Item card was activated, draw up to 1 card from your deck.", (m) => m.P(0).hand.length === 6, (m) => { m.s.seen.n[0].item = 1 })
eff('looks back: no Item was used', "During this turn, if an Item card was activated, draw up to 1 card from your deck.", (m) => m.P(0).hand.length === 5)
/** A cost in front of an effect, as on an On Play or Activate line: paid if it can be, then the effect happens. */
const cst = (what: string, text: string, test: (m: Match) => boolean, prep?: (m: Match) => void, choose: (r: Req) => number = () => 0) => {
  const m = board()
  prep?.(m)
  let ok = false
  try {
    const c = compile('Cookie', `[On Play] ${text}\n<[R]> Deals 1 damage.`)
    if (!c.ok) throw new Error(`not understood: ${c.why.join(' | ')}`)
    const ab = c.onPlay[0]
    const x: Ctx = { p: 0, self: m.cookies(0)[0].uid, sel: [] }
    if (m.canPay(ab.costs, x)) {
      for (const g of [m.pay(ab.costs, x), m.exec(ab.steps, x)]) { let r = g.next(); while (!r.done) r = g.next(choose(r.value)) }
    }
    ok = test(m)
  } catch (e) { console.log('   ', String(e)) }
  check(ok, `${what}: "${text}"`)
}
// Batch 3: bottom reveals, opponent support, trash recycling, attack cost changes, taunt.
eff('reveal the bottom card: it matches', 'Reveal 1 card from the bottom of your deck. If that card is a [R] Cookie, add it to your hand and draw up to 1 card from your deck.', (m) => m.P(0).hand.length === 7 && m.P(0).deck.length === 47)
eff('reveal the bottom card: no match stops the "Then" part too (official FAQ, DJ MIYA)', 'Reveal 1 card from the bottom of your deck. If that card is a [B] Cookie, add it to your hand. Then, draw up to 1 card from your deck.', (m) => m.P(0).hand.length === 5 && m.P(0).deck.length === 49)
eff("rest the opponent's support card", "Select up to 1 active card from your opponent's support area. Rest that card.", (m) => m.P(1).support.filter((s) => s.rested).length === 1)
eff("trash the opponent's support card", "Select up to 1 active card from your opponent's support area. Place that card in the trash.", (m) => m.P(1).support.length === 2 && m.P(1).trash.length === 1)
eff('shuffle trash cards back', 'Select up to 2 cards from your trash that do not have FLIP. Return those cards to your deck and shuffle it.', (m) => m.P(0).trash.length === 0 && m.P(0).deck.length === 49, (m) => { const P = m.P(0); P.trash.push(P.deck.shift()!, P.deck.shift()!) })
eff("all of the opponent's Cookies hit softer", "During this turn, all of your opponent's Cookies deal -1 attack damage.", (m) => m.damage(m.cookies(1)[0].uid, 0, m.cookies(0)[0].uid) === 0)
{
  const m = board()
  const me = m.cookies(0)[0].uid
  const base = m.atkCosts(0, me, 0).find((c) => c.k === 'energy') as { c: string }
  run(m, 'Select up to 1 of your Cookies. During this turn, the attack cost of that Cookie is increased by 1 [N].')
  const up = m.atkCosts(0, me, 0).find((c) => c.k === 'energy') as { c: string }
  check(up.c.length === base.c.length + 1, 'an attack cost increase adds one energy')
  const m2 = board()
  run(m2, 'Select up to 1 of your Cookies. During this turn, the attack cost of that Cookie is reduced by 1 [B].')
  const same = m2.atkCosts(0, m2.cookies(0)[0].uid, 0).find((c) => c.k === 'energy') as { c: string }
  check(same.c === base.c, 'a cost reduction of a color the attack does not use changes nothing (official FAQ)')
}
// Batch 4.
eff('play a Cookie from the break area (its level leaves with it)', 'Select up to 1 [R] LV.1 Cookie from your break area and play them.', (m) => m.cookies(0).length === 2 && m.breakLv(0) === 0, (m) => { m.P(0).brk.push(m.P(0).deck.shift()!) })
eff('keep some support cards, the rest go to hand', 'Select 2 cards to keep in your support area and return the rest to your hand.', (m) => m.P(0).support.length === 2 && m.P(0).hand.length === 6)
eff('damage for each card rested by the effect', "Set up to 1 [R] cards in your support area as rested. Then, select up to 1 of your opponent's Cookies. That Cookie receives damage equal to the number of cards rested by this card.", (m) => m.P(0).support.filter((v) => v.rested).length === 1 && hp(m, 1) === 1)
eff('damage for each card rested: none rested, no damage', "Set up to 1 [B] cards in your support area as rested. Then, select up to 1 of your opponent's Cookies. That Cookie receives damage equal to the number of cards rested by this card.", (m) => hp(m, 1) === 2)
{
  const m = board()
  run(m, "Until the end of your opponent's turn, all of your Cookies receive -1 damage from effects.")
  run(m, 'All Cookies receive 1 damage.')
  check(hp(m, 0) === 2 && hp(m, 1) === 1, 'less damage from effects until the end of the opponent\'s turn')
  const m2 = board()
  run(m2, "Until the end of your opponent's turn, any time your [R] Cookie would receive 2 or more damage, the damage is reduced to 1.")
  run(m2, 'This Cookie receives 2 damage.')
  check(hp(m2, 0) === 1, 'a damage cap put up by an effect')
}
eff('attack damage for every 3 break area levels', 'For each 3 levels your break area has reached, during this turn, this Cookie gains +1 attack damage.', (m) => m.damage(m.cookies(0)[0].uid, 0, m.cookies(1)[0].uid) === 2, (m) => { const P = m.P(0); P.brk.push(P.deck.shift()!, P.deck.shift()!, P.deck.shift()!) })
{
  const m = board()
  const top = m.P(0).deck[m.P(0).deck.length - 1]
  run(m, 'View 1 card from the top of your deck and place it on the top or bottom of your deck.', () => 1)
  check(m.P(0).deck[0] === top && m.P(0).deck.length === 49, 'look at the top card and send it to the bottom')
}
eff('support card becomes an HP card', "Place up to 1 [R] card from your support area to the top of this Cookie's HP.", (m) => hp(m, 0) === 3 && m.P(0).support.length === 2)
eff("a Cookie from the opponent's trash to their break area", "Select up to 1 LV.1 Cookie from your opponent's trash. Place that Cookie in your opponent's break area.", (m) => m.breakLv(1) === 1 && m.P(1).trash.length === 0, (m) => { m.P(1).trash.push(m.P(1).deck.shift()!) })
eff('two conditions joined by "and if, during this turn"', 'If there are 5 cards or less in your hand and if, during this turn, an Item card was activated, draw 1 card from your deck.', (m) => m.P(0).hand.length === 6, (m) => { m.s.seen.n[0].item = 1 })
eff('the same, but no Item was used', 'If there are 5 cards or less in your hand and if, during this turn, an Item card was activated, draw 1 card from your deck.', (m) => m.P(0).hand.length === 5)
eff('"or if, during this turn": the second half is true', 'If there are 4 [Arena] Cookies or more in your break area or if, during this turn, an [Arena] Cookie has been placed in your break area, draw 1 card from your deck.', (m) => m.P(0).hand.length === 6, (m) => { m.s.seen.arenaBroke[0] = true })
eff('counts only active support cards', 'If there are 2 active cards or more in your support area, draw 1 card from your deck.', (m) => m.P(0).hand.length === 5, (m) => { m.P(0).support[0].rested = true; m.P(0).support[1].rested = true })
cst('"discard 1 card or more" lets you discard more', '<Discard 1 card or more.> Draw up to 1 card from your deck.', (m) => m.P(0).hand.length === 1 && m.P(0).trash.length === 5)
cst('pay by taking an HP card into your hand', "<Return 1 card from the top of this Cookie's HP to your hand.> Draw up to 1 card from your deck.", (m) => hp(m, 0) === 1 && m.P(0).hand.length === 7)
cst('"your other Cookie" cannot be this one', "<Place 1 card from the top of your other Cookie's HP into the trash.> Draw up to 1 card from your deck.", (m) => m.P(0).hand.length === 5 && hp(m, 0) === 2)
{
  const c = compile('Trap', "If there are 5 cards or less in your hand, the cost to activate this card is reduced by 1 [R].\n<[R]> Draw 1 card from your deck.")
  check(c.ok && c.playCut?.color === 'R' && !!c.play, 'a Trap that costs less while a condition holds')
}
// Batch 5.
eff('the opponent chooses which support card to rest', 'Your opponent rests 1 active card in their support area.', (m) => m.P(1).support.filter((v) => v.rested).length === 1)
eff("a support card that misses the next Active Phase", "Select up to 1 card in your opponent's support area. That card is not set as active during your opponent's next Active Phase.", (m) => m.P(1).support.filter((v) => v.frozen).length === 1)
eff('a hand card becomes an HP card', "Add up to 1 card from your hand to the top of this Cookie's HP.", (m) => hp(m, 0) === 3 && m.P(0).hand.length === 4)
eff("HP card to the bottom of its owner's deck", "Select up to 1 of your opponent's Cookies. Place 1 card from the top of that Cookie's HP on the bottom of your opponent's deck.", (m) => hp(m, 1) === 1 && m.P(1).deck.length === 50 && m.P(1).trash.length === 0)
eff('damage split between two Cookies', "Select up to 2 of your opponent's Cookies. Deals 2 damage to 1 of the Cookies and 1 damage to the other.", (m) => m.cookies(1).length === 0, undefined, (r) => (r.kind === 'target' ? 0 : last(r)))
eff('all cards from the trash back into the deck', 'Return all cards from your trash to your deck and shuffle it.', (m) => m.P(0).trash.length === 0 && m.P(0).deck.length === 49, (m) => { const P = m.P(0); P.trash.push(P.deck.shift()!, P.deck.shift()!) })
eff('FLIP switched off for the turn', "Select up to 1 of your opponent's Cookies. During this turn, that Cookie's HP-attached FLIP effect cannot be activated.", (m) => m.s.mods.some((x) => x.k === 'noFlip'))
eff("a Cookie leaves the opponent's break area", "Place 1 Cookie from your opponent's break area into the trash.", (m) => m.breakLv(1) === 0 && m.P(1).trash.length === 1, (m) => { m.P(1).brk.push(m.P(1).deck.shift()!) })
eff('"if you did" after playing a Cookie from the trash', 'Play up to 1 [R] Cookie that has 2 HP from your trash. If you did, draw 1 card from your deck.', (m) => m.cookies(0).length === 2 && m.P(0).hand.length === 6, (m) => { m.P(0).trash.push(m.P(0).deck.shift()!) })
eff('"if you did": nothing to play', 'Play up to 1 [R] Cookie that has 2 HP from your trash. If you did, draw 1 card from your deck.', (m) => m.P(0).hand.length === 5)
eff('two things in one sentence', 'Return 1 card from your support area to your hand, and place 1 card from the top of your deck into your support area as active.', (m) => m.P(0).hand.length === 6 && m.P(0).support.length === 3 && m.P(0).deck.length === 48)
eff('set as active by an effect is remembered', 'Select up to 1 of your Cookies. Set that Cookie as active. If during this turn, this Cookie has been set as active by an effect, draw 1 card from your deck.', (m) => m.P(0).hand.length === 6, (m) => { m.cookies(0)[0].rested = true })
eff('already active: not "set as active by an effect"', 'Select up to 1 of your Cookies. Set that Cookie as active. If during this turn, this Cookie has been set as active by an effect, draw 1 card from your deck.', (m) => m.P(0).hand.length === 5)
{
  const c = compile('Cookie', "When this Cookie attacks, if this Cookie's remaining HP is 4 or less, during this battle, your opponent cannot activate traps.\n<[R]> Deals 1 damage.")
  check(c.ok && c.onAttack?.[0].k === 'if', '"When this Cookie attacks" is read')
  const e = compile('Cookie', "At the end of your opponent's turn, if there are 2 Cookies in your battle area, this Cookie receives 3 damage.\n<[R]> Deals 1 damage.")
  check(e.ok && !!e.onOppTurnEnd, '"At the end of your opponent\'s turn" is read')
  const f = compile('FLIP', "Draw up to 1 card from your deck.\n<[Y]> Deals 1 damage.\nFLIP: Draw up to 1 card from your deck.")
  check(f.ok && !!f.flip && f.attacks.length === 1, 'a FLIP text printed twice is read once')
}
// Batch 6.
cst('pay by placing your Cookie in the break area', '<Place 1 [R] Cookie from your battle area into your break area.> Draw up to 1 card from your deck.', (m) => m.breakLv(0) === 1 && m.P(0).hand.length >= 6 && m.s.seen.fainted[0] === 0, undefined, (r) => (r.kind === 'start' || r.kind === 'replace' ? last(r) : 0))
cst('pay with a Cookie from the trash to the break area', '<Place 1 [R] Cookie from your trash into your break area.> Draw up to 1 card from your deck.', (m) => m.breakLv(0) === 1 && m.P(0).trash.length === 0 && m.P(0).hand.length === 6, (m) => { m.P(0).trash.push(m.P(0).deck.shift()!) })
cst('pay by revealing a card (it stays in the hand)', '<Reveal 1 [R] Cookie from your hand.> Draw up to 1 card from your deck.', (m) => m.P(0).hand.length === 6 && m.log.some((l) => /reveals/.test(l.text)))
cst('pay by revealing a card to the bottom of the deck', '<Reveal 1 [R] card from your hand and place it on the bottom of your deck.> Draw up to 1 card from your deck.', (m) => m.P(0).hand.length === 5 && m.P(0).deck.length === 49)
cst('pay by resting your Cookies', '<Set 1 [R] Cookies in your battle area as rested.> Draw up to 1 card from your deck.', (m) => m.cookies(0)[0].rested && m.P(0).hand.length === 6)
cst('a rested Cookie cannot pay a "rest" cost', '<Set 1 [R] Cookies in your battle area as rested.> Draw up to 1 card from your deck.', (m) => m.P(0).hand.length === 5, (m) => { m.cookies(0)[0].rested = true })
cst('two costs in one bracket', '<Place this Cookie and 2 cards from your support area into your trash.> Draw up to 1 card from your deck.', (m) => m.P(0).support.length === 1 && m.P(0).hand.length >= 6, undefined, (r) => (r.kind === 'start' || r.kind === 'replace' ? last(r) : 0))
{
  const m = board()
  run(m, "Select up to 1 of your Cookies. During this turn, that Cookie receives -1 effect damage.")
  run(m, 'All Cookies receive 1 damage.')
  check(hp(m, 0) === 2 && hp(m, 1) === 1, 'less effect damage for one Cookie')
  const m2 = board()
  run(m2, "During this turn, your opponent cannot add HP to Cookies via card effects.")
  const g = m2.exec(compile('Item', 'All of your Cookies gain +1 HP.').play!.steps, { p: 1, self: m2.cookies(1)[0].uid, sel: [] })
  let r = g.next(); while (!r.done) r = g.next(0)
  check(hp(m2, 1) === 2, 'the opponent cannot add HP this turn')
  const m3 = board()
  run(m3, "Your opponent selects 1 of their Cookies. Place 1 card from the top of that Cookie's HP into your opponent's trash.")
  check(hp(m3, 1) === 1, 'the opponent picks their own Cookie')
  const m4 = board()
  m4.P(0).brk.push(m4.P(0).deck.shift()!, m4.P(0).deck.shift()!)
  run(m4, "Select up to 1 of your opponent's Cookies. That Cookie receives damage equal to the difference in LV.", (r) => (r.kind === 'target' ? 0 : last(r)))
  check(m4.cookies(1).length === 0, 'damage equal to the break area level difference')
  const m5 = board()
  run(m5, 'All of your Cookies gain +1 HP. Then, when your turn ends, draw 1 card from your deck.')
  check(m5.P(0).hand.length === 5 && m5.s.later.length === 1, 'an effect that waits for the end of the turn')
}
eff('modal choice behind a condition', 'If there are 5 cards or less in your hand, select 1 of the following.¶Draw up to 1 card from your deck.¶All of your Cookies gain +1 HP', (m) => m.P(0).hand.length === 6)
eff('modal choice behind a condition that fails', 'If there are 2 cards or less in your hand, select 1 of the following.¶Draw up to 1 card from your deck.¶All of your Cookies gain +1 HP', (m) => m.P(0).hand.length === 5)
{
  const a = compile('Cookie', '<[R][N] Dragon Hunter 1')
  check(a.ok && a.attacks[0]?.dmg === 1, 'an attack line with a missing bracket is repaired')
  const b = compile('Cookie', '<[P][P][P]> Ghost Stories 101 3')
  check(b.ok && b.attacks[0]?.dmg === 3 && b.attacks[0]?.name === 'Ghost Stories 101', 'an attack name that ends in a number')
}
// Batch 7.
eff('heal only the Cookies at or under an HP mark', 'All your Cookies that have 1 or less HP gain +1 HP.', (m) => hp(m, 0) === 2)
eff('damage only the Cookies at or over an HP mark', 'All Cookies with 3 or more HP remaining receive 1 damage.', (m) => hp(m, 0) === 2 && hp(m, 1) === 2)
eff('the opponent puts a hand card on the bottom of their deck', 'Your opponent must place 1 card from their hand on the bottom of their deck.', (m) => m.P(1).hand.length === 4 && m.P(1).deck.length === 50)
eff('the opponent trashes their own support card', 'Your opponent places 1 card from their support area into their trash.', (m) => m.P(1).support.length === 2 && m.P(1).trash.length === 1)
eff("return the opponent's support cards to their hand", "Return up to 2 cards from your opponent's support area to your opponent's hand.", (m) => m.P(1).support.length === 1 && m.P(1).hand.length === 7)
eff('only rested support cards can be picked', "Place up to 1 of your opponent's rested cards from their support area into their trash.", (m) => m.P(1).support.length === 3)
eff('draw until you match the opponent', "Draw cards from your deck until the number of cards in your hand equals the number of cards in your opponent's hand.", (m) => m.P(0).hand.length === 7, (m) => { m.P(1).hand.push(m.P(1).deck.shift()!, m.P(1).deck.shift()!) })
eff('hand back into the deck', 'Return all cards in your hand to your deck and shuffle it.', (m) => m.P(0).hand.length === 0 && m.P(0).deck.length === 54)
eff("both trashes back into the decks", "Return all cards from both players' trash to their decks and shuffle them.", (m) => m.P(0).trash.length === 0 && m.P(1).trash.length === 0 && m.P(1).deck.length === 49, (m) => { for (const p of [0, 1] as Side[]) m.P(p).trash.push(m.P(p).deck.shift()!, m.P(p).deck.shift()!) })
eff('draw for each matching break area card', 'Draw up to 1 card from your deck for each Cookie that is LV.1 or higher in your break area.', (m) => m.P(0).hand.length === 7, (m) => { const P = m.P(0); P.brk.push(P.deck.shift()!, P.deck.shift()!) })
eff('looks back: a Cookie was played from the trash', 'Play up to 1 Cookie from your trash. During this turn, if a Cookie was played from your trash, draw 1 card from your deck.', (m) => m.P(0).hand.length === 6, (m) => { m.P(0).trash.push(m.P(0).deck.shift()!) })
eff('looks back: no Cookie was played from the trash', 'During this turn, if a Cookie was played from your trash, draw 1 card from your deck.', (m) => m.P(0).hand.length === 5)
eff('exactly one Cookie in your battle area', 'If there is 1 Cookie in your battle area, draw 1 card from your deck.', (m) => m.P(0).hand.length === 6)
eff('a mandatory return from the break area', 'Return 1 LV.1 Cookie from your break area to your hand.', (m) => m.P(0).hand.length === 6 && m.breakLv(0) === 0, (m) => { m.P(0).brk.push(m.P(0).deck.shift()!) })
// Jeff's rulings, 2026-12-06.
cst('down to 1 HP as a cost', "<Place 1 of your Cookies' HP cards in the trash until the Cookie's HP reaches 1.> Draw up to 1 card from your deck.", (m) => hp(m, 0) === 1 && m.P(0).hand.length === 6)
cst('a Cookie already at 1 HP cannot pay it', "<Place 1 of your Cookies' HP cards in the trash until the Cookie's HP reaches 1.> Draw up to 1 card from your deck.", (m) => m.P(0).hand.length === 5, (m) => { const c = m.cookies(0)[0]; m.P(0).trash.push(c.hp.pop()!.uid) })
cst('"set as active" cost needs a rested Cookie', '<Set 1 [R] Cookie in your battle area as active.> Draw up to 1 card from your deck.', (m) => m.P(0).hand.length === 5)
cst('"set as active" cost with a rested Cookie', '<Set 1 [R] Cookie in your battle area as active.> Draw up to 1 card from your deck.', (m) => m.P(0).hand.length === 6 && !m.cookies(0)[0].rested, (m) => { m.cookies(0)[0].rested = true })
// Batch 8: HP cards taken from the opponent, and Cookies that effects cannot move.
{
  const m = board()
  run(m, "Select up to 1 of your opponent's Cookies. Add 1 card from the top of that Cookie's HP face-up to the bottom of your Cookie's HP.")
  const mine = m.cookies(0)[0]
  check(hp(m, 0) === 3 && hp(m, 1) === 1 && mine.hp[0].up && m.own(mine.hp[0].uid) === 1, "an opponent's HP card goes face-up under your Cookie's HP")
  check(m.holds({ k: 'stolenHp' }, { p: 0, self: mine.uid, sel: [] }), '"your Cookie has an opponent\'s card as HP" is seen')
  run(m, "This Cookie receives 3 damage.", last)
  check(m.P(1).trash.length === 1 && m.P(0).trash.length === 2, "a taken HP card goes to its owner's trash (9-5-1)")
  const m2 = board()
  const tk = compile('Cookie', "If this Cookie is in the battle area, your opponent cannot use effects to move either player's Cookies from the battle area.\n<[R]> Deals 1 damage.")
  check(tk.ok && tk.statics[0]?.k === 'noMove', 'Timekeeper Cookie\'s protection is read')
  const h = compile('Item', "Add up to 1 card from your opponent's hand face-up to the bottom of this Cookie's HP.")
  const g = m2.exec(h.play!.steps, { p: 0, self: m2.cookies(0)[0].uid, sel: [] }); let r = g.next(); while (!r.done) r = g.next(0)
  check(hp(m2, 0) === 3 && m2.P(1).hand.length === 4, "a card from the opponent's hand becomes HP, chosen unseen")
}
{
  // Timekeeper Cookie (BS6-010) in play: the opponent's effects cannot move Cookies; its owner's effects still can.
  const TK = id('BS6-010')
  const m = new Match({ seed: 11, decks: [deck([TK, G, G, G, G, G]), plain()], names: ['A', 'B'], fixed: 0 })
  pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.label.includes('Timekeeper')); m.answer(0)
  const tk = m.cookies(0)[0].uid
  const bounce = compile('Item', "Select up to 1 of your opponent's Cookies. Return that Cookie to its owner's hand.").play!.steps
  let g = m.exec(bounce, { p: 1, self: m.cookies(1)[0].uid, sel: [] }); let r = g.next(); while (!r.done) r = g.next(0)
  check(!!m.find(tk), "the opponent's effect cannot return a Cookie to hand while Timekeeper Cookie is out")
  const hit = compile('Item', "Select up to 1 of your opponent's Cookies. That Cookie receives 1 damage.").play!.steps
  const before = m.cookies(0)[0].hp.length
  g = m.exec(hit, { p: 1, self: m.cookies(1)[0].uid, sel: [] }); r = g.next(); while (!r.done) r = g.next(0)
  check(m.cookies(0)[0].hp.length === before - 1, 'damage still gets through')
  g = m.exec(bounce, { p: 0, self: tk, sel: [] }); r = g.next(); while (!r.done) r = g.next(0)
  check(m.cookies(1).length === 0, "Timekeeper Cookie's owner can still move the opponent's Cookies")
}
{
  // Chess Piece Strawberry Cookie (BS9-106): discarded by a Shadow Milk Cookie, even as a cost (Jeff's ruling), it draws up to 2.
  const CP = id('BS9-106'), SM = id('BS9-079')
  for (const [src, want, what] of [[SM, 2, 'a discard paid as a Shadow Milk Cookie cost sets off the Chess Piece Cookie'], [G, 0, 'a discard for any other Cookie does not']] as const) {
    const m = new Match({ seed: 12, decks: [deck([G, CP, G, G, G, G, src]), plain()], names: ['A', 'B'], fixed: 0 })
    pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.t === 'keep'); m.answer(0); m.answer(0)
    const P = m.P(0)
    const cp = P.hand.find((u) => m.def(u).no === 'BS9-106')!
    const self = m.s.cards.findIndex((c, u) => c === src && u !== cp && u < 60)
    const hand = P.hand.length
    const run2 = (g: Generator<Req, unknown, number>) => { let r = g.next(); while (!r.done) r = g.next(r.value.kind === 'discard' ? r.value.opts.findIndex((o) => o.uid === cp) : 0) }
    run2(m.pay([{ k: 'discard', n: 1, f: {} }], { p: 0, self, sel: [] }))
    run2((m as any).settle())
    check(P.hand.length === hand - 1 + want, what)
  }
  // Shadow Milk Cookie (BS9-030): a discarded FLIP is used with no Cookie attached, so "the Cookie with this card attached" parts do nothing (Jeff's ruling).
  const m = board()
  const flip = compile('FLIP', '<[R]> Deals 1 damage.\nFLIP: The Cookie with this card attached for HP gains +1 HP.')
  check(flip.ok && !!flip.flip, 'test FLIP reads')
  const g = m.exec(flip.flip!.steps, { p: 0, self: m.P(0).hand[0], sel: [] }); let r = g.next(); while (!r.done) r = g.next(0)
  check(hp(m, 0) === 2, 'a FLIP with no Cookie attached heals nobody')
}
// Batch 9.
eff('HP card moves from your other Cookie to this one', "Select up to 1 of your other Cookies. Take 1 card from the top of that Cookie's HP and place it to the top of this Cookie's HP.", (m) => m.cookies(0)[0].hp.length === 3 && m.cookies(0)[1].hp.length === 1, (m) => { const P = m.P(0); P.battle[1] = { uid: P.deck.shift()!, rested: false, hp: [{ uid: P.deck.shift()!, up: false }, { uid: P.deck.shift()!, up: false }], once: [] } })
eff('one Cookie from each player', 'Select 1 Cookie from each player. Those Cookies gain +2 HP.', (m) => hp(m, 0) === 4 && hp(m, 1) === 4)
eff('"if you did" fails when nothing came back from the break area', 'You can return 1 LV.1 Cookie from your break area to your hand. If you did, place 1 Cookie from your hand into your break area.', (m) => m.breakLv(0) === 0 && m.P(0).hand.length === 5)
eff('swap a break area Cookie with one from the hand', 'You can return 1 LV.1 Cookie from your break area to your hand. If you did, place 1 Cookie from your hand into your break area.', (m) => m.breakLv(0) === 1 && m.P(0).hand.length === 5, (m) => { m.P(0).brk.push(m.P(0).deck.shift()!) })
eff('no play from the break area into an empty battle area (official FAQ)', 'Place 1 Cookie from your battle area into your break area, then play up to 1 LV.1 Cookie from your break area.', (m) => m.breakLv(0) === 1, undefined, (r) => (r.kind === 'start' || r.kind === 'replace' ? last(r) : 0))
eff('draw as many as went back into the deck', 'Return all cards in your hand to your deck and shuffle it. Then, draw the same number of cards you returned to your deck.', (m) => m.P(0).hand.length === 5 && m.P(0).deck.length === 49)
eff('the opponent draws', 'Your opponent draws 2 cards from their deck.', (m) => m.P(1).hand.length === 7)
eff('draw for each Cookie in either battle area', 'Draw up to 1 card from your deck for each LV.1 Cookie in either battle area.', (m) => m.P(0).hand.length === 7)
{
  const c = compile('Cookie', "If this Cookie remains in the battle area after receiving damage, draw up to 1 card from your deck.\n<[B]> Deals 1 damage.")
  check(c.ok && !!c.onHurt, '"remains in the battle area after receiving damage" is read')
  const k = compile('Cookie', "If your opponent's Cookie faints from this Cookie's attack, draw 1 card from your deck and discard 1 card.\n<[R][R]> Deals 2 damage.")
  check(k.ok && k.attacks[0].then[0]?.k === 'if', 'a "when it makes a Cookie faint" line is tied to the attack')
  const i = compile('Cookie', "If your hand contains 5 cards or less, this Cookie takes no damage from effects.\n<[B]> Deals 1 damage.")
  check(i.ok && i.statics[0]?.k === 'immune', '"takes no damage from effects" is read')
}
for (const [no, what, test] of [
  ['BS5-068', 'GingerBright draws after surviving damage', (m: Match, hand: number, hpWas: number) => m.P(0).hand.length === hand + 1 && m.cookies(0)[0].hp.length === hpWas - 1],
  ['BS3-082', 'GingerBrave (BS3-082) takes no effect damage with 5 cards or less in hand', (m: Match, hand: number, hpWas: number) => m.cookies(0)[0].hp.length === hpWas],
] as const) {
  const C = id(no)
  const m = new Match({ seed: 13, decks: [deck([C, G, G, G, G, G]), plain()], names: ['A', 'B'], fixed: 0 })
  pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.t === 'keep'); pick(m, (o) => !o.label.includes('GingerBrave (Red)') || no === 'BS3-082' && /Blue|GingerBrave$/.test(o.label)); m.answer(0)
  const me = m.cookies(0)[0]
  if (m.def(me.uid).no !== no) { check(false, `${what}: wrong starting Cookie ${m.def(me.uid).no}`); continue }
  const hand = m.P(0).hand.length, hpWas = me.hp.length
  const hit = compile('Item', "Select up to 1 of your opponent's Cookies. That Cookie receives 1 damage.").play!.steps
  const g = m.exec(hit, { p: 1, self: m.cookies(1)[0].uid, sel: [] }); let r = g.next(); while (!r.done) r = g.next(0)
  check(test(m, hand, hpWas), what)
}
// Jeff's rulings, 2026-12-06 11:03.
eff('"1 less card": exactly 1 less', "If there is 1 less card in your support area than your opponent's support area, draw 1 card from your deck.", (m) => m.P(0).hand.length === 6, (m) => { m.P(0).support.pop() })
eff('"1 less card": 2 less does not count', "If there is 1 less card in your support area than your opponent's support area, draw 1 card from your deck.", (m) => m.P(0).hand.length === 5, (m) => { m.P(0).support.pop(); m.P(0).support.pop() })
{
  const m = board()
  run(m, "Select up to 1 of your opponent's Cookies. That Cookie cannot attack during the next turn.")
  while (m.req!.kind !== 'main') m.answer(m.req!.opts.length - 1)
  pick(m, (o) => o.t === 'end')
  while (m.req!.kind !== 'main') m.answer(m.req!.opts.length - 1)
  check(m.s.active === 1 && !m.req!.opts.some((o) => o.t === 'attack'), "the chosen Cookie cannot attack on the opponent's next turn")
  pick(m, (o) => o.t === 'end')
  while (m.req!.kind !== 'main') m.answer(m.req!.opts.length - 1)
  pick(m, (o) => o.t === 'end')
  while (m.req!.kind !== 'main') m.answer(m.req!.opts.length - 1)
  check(m.s.active === 1 && m.req!.opts.some((o) => o.t === 'attack'), 'it can attack again the turn after')
}
// Batch 10.
eff("an opponent's Cookie or their stage card: the Cookie", "Place 1 of your opponent's LV.1 Cookies from their battle area or 1 stage card from their stage area into the trash.", (m) => m.cookies(1).length === 0 && m.s.seen.fainted[1] === 0, undefined, (r) => (r.kind === 'target' ? 0 : last(r)))
eff('an HP card becomes a support card', 'Select up to 1 of your [R] Cookies. Place 1 of their attached HP cards in your support area as rested.', (m) => hp(m, 0) === 1 && m.P(0).support.length === 4 && m.P(0).support[3].rested)
eff('every small Cookie on both sides goes to the trash', 'Place all LV.2 or lower Cookies from both battle areas into the trash.', (m) => m.cookies(1).length === 0, undefined, last)
eff('rested Cookies anywhere are counted', 'If there are 2 rested Cookies or more in the battle area, draw 1 card from your deck.', (m) => m.P(0).hand.length === 6, (m) => { m.cookies(0)[0].rested = true; m.cookies(1)[0].rested = true })
eff('"HP was reduced this turn" is remembered', "This Cookie receives 1 damage. If during this turn, this Cookie's HP was reduced, draw 1 card from your deck.", (m) => m.P(0).hand.length === 6)
eff('"HP was reduced": it was not', "If during this turn, this Cookie's HP was reduced, draw 1 card from your deck.", (m) => m.P(0).hand.length === 5)
eff('refresh count', 'If you refreshed 2 or more times during this game, draw 1 card from your deck.', (m) => m.P(0).hand.length === 6, (m) => { m.P(0).refreshes = 2 })
{
  const m = board()
  run(m, 'During this turn, your opponent cannot activate [On Play].')
  check(m.s.mods.some((x) => x.k === 'noOnPlay' && x.by === 0), 'On Play is switched off for the opponent this turn')
  const h = compile('Cookie', "[Your Turn] If this Cookie is in your battle area, your Cookies take no damage from your opponent.\n<[R][R]> Deals 2 damage.")
  check(h.ok && h.statics[0]?.k === 'guard', 'Hero Cookie\'s protection is read')
  const e = compile('Cookie', "If this Cookie is in your battle area, your opponent must place 2 Cookies in their break area when refreshing.\n<[P]> Deals 1 damage.")
  check(e.ok && e.statics[0]?.k === 'oppRefresh', 'Everything Pie Cookie is read')
  check([...DEFS.values()].filter((d) => d.no === 'BS4-032').every((d) => d.type === 'FLIP' && /FLIP: Draw up to 1/.test(d.text)), 'every printing of a card plays by the same text')
}
// Batch 11.
eff('put back as many support cards as you took', 'Return up to 2 cards from your support area to your hand. Then, place the same number of [R] cards from your hand into your support area as rested.', (m) => m.P(0).support.length === 3 && m.P(0).support.filter((v) => v.rested).length === 2 && m.P(0).hand.length === 5)
cst('pay HP cards spread over your Cookies', "<Place a total of 2 cards from the top of your [R] Cookies' HP into your trash.> Draw up to 1 card from your deck.", (m) => m.P(0).trash.length === 2 && m.P(0).hand.length >= 6, undefined, (r) => (r.kind === 'start' || r.kind === 'replace' ? last(r) : 0))
cst('not enough HP in total: cannot pay', "<Place a total of 3 cards from the top of your [R] Cookies' HP into your trash.> Draw up to 1 card from your deck.", (m) => m.P(0).hand.length === 5 && hp(m, 0) === 2)
eff('reveal two for the support area, one active', 'Reveal up to 2 cards from the top of your deck, place up to 1 of them in your support area as active, and place the rest in your support area as rested.', (m) => m.P(0).support.length === 5 && m.P(0).support.filter((v) => v.rested).length === 1)
{
  const m = board()
  run(m, "Select up to 1 of your opponent's Cookies. Until the end of your opponent's next turn, that Cookie cannot attack unless your opponent discards 2 cards from their hand.")
  check(m.attackTax(1, m.cookies(1)[0].uid) === 2 && m.attackTax(0, m.cookies(0)[0].uid) === 0, 'a price to attack is put on one Cookie')
  const e = compile('Item', "<[N]> [Equip] this card to one of your [Dragon] Cookies. If that Cookie's remaining HP is 3 or less, that Cookie gains +1 attack damage and receives -1 attack damage.")
  check(e.ok && JSON.stringify(e.play).includes('"low"'), 'Wrath of the Dragons is read')
  const r = compile('Item', "<[P][P][P]> Draw 1 card from your deck. Then, you can [Equip] this card to your [Dark Cacao Cookie]. That Cookie cannot be selected by your opponent's effects and cannot be trashed.")
  check(r.ok && JSON.stringify(r.play).includes('"noSelect":true'), 'Light of Resolution is read')
  const t = compile('Trap', '<[R][R]> If one of your [R] LV.1 Cookies faints during this battle, draw 1 card from your deck.')
  check(t.ok && t.play!.steps[0].k === 'afterBattle', 'a Trap that waits for a faint in this battle is read')
  // The waiting Trap: nothing happens unless the Cookie faints in that battle.
  const b = board()
  b.fight = { att: b.cookies(1)[0].uid, target: b.cookies(0)[0].uid, p: 1 }
  const g = b.exec(t.play!.steps, { p: 0, self: b.P(0).hand[0], sel: [] }); let q = g.next(); while (!q.done) q = g.next(0)
  check(b.fight.after?.length === 1 && b.P(0).hand.length === 5, 'the Trap waits and does nothing yet')
}
for (const [lose, gain, what, ff] of [[1, 1, 'the waiting Trap happens when the Cookie faints in that battle', {}], [1, 0, 'and does not when a different kind of Cookie fainted', { lv: ['=', 3] }]] as const) {
  const m = board()
  while (m.req!.kind !== 'main') m.answer(m.req!.opts.length - 1)
  pick(m, (o) => o.t === 'end')
  while (m.req!.kind !== 'main') m.answer(m.req!.opts.length - 1)
  const d = m.cookies(0)[0]
  for (let i = 0; i < lose; i++) m.P(0).trash.push(d.hp.pop()!.uid)
  const hand = m.P(0).hand.length
  pick(m, (o) => o.t === 'attack')
  let armed = false
  for (let i = 0; i < 30 && m.req && !(m.req.kind === 'main' && armed); i++) {
    if (m.fight && !armed) { armed = true; m.fight.after = [{ p: 0, self: d.uid, f: ff as any, steps: compile('Item', 'Draw 1 card from your deck.').play!.steps, from: m.s.faintLog.length }] }
    m.answer(m.req.opts.length - 1)
  }
  check(armed && m.P(0).hand.length - hand === gain - (lose && m.cookies(0).length ? 1 : 0), what)
}
// Batch 12.
eff('one effect or the other by trash size: small trash', 'Apply the effect below based on the number of cards in your trash.¶14 cards or less: Place 5 cards from the top of your deck into your trash.¶15 cards or more: Place 3 cards from the top of your opponent\'s deck into your opponent\'s trash.', (m) => m.P(0).trash.length === 5 && m.P(1).trash.length === 0)
eff('reveal the top card and act on its type', "Reveal 1 card from the top of your deck and apply the effect below based on that card's type.¶Cookie: During this turn, all of your opponent's Cookies deal -1 attack damage.¶Non-Cookie: Draw up to 1 card from your deck.", (m) => m.P(0).hand.length === 5 && m.P(0).deck.length === 49 && m.damage(m.cookies(1)[0].uid, 0, m.cookies(0)[0].uid) === 0)
eff('"was among the placed cards"', 'Place up to 3 cards from the top of your deck into the trash. If a [R] Cookie was among the placed cards, draw 1 card from your deck.', (m) => m.P(0).trash.length === 3 && m.P(0).hand.length === 6)
eff('"up to" lets you place none', 'Place up to 3 cards from the top of your deck into the trash. If a [R] Cookie was among the placed cards, draw 1 card from your deck.', (m) => m.P(0).trash.length === 0 && m.P(0).hand.length === 5, undefined, last)
eff('discard any number, draw that many', 'Discard any number of [R] cards from your hand. Then, draw as many cards from your deck as you discarded.', (m) => m.P(0).hand.length === 5 && m.P(0).trash.length === 5)
eff('two break area Cookies within a level total', 'Select 2 Cookies in your break area with a total LV. sum of 3 or lower. Return those Cookies to your hand.', (m) => m.P(0).hand.length === 7 && m.breakLv(0) === 0, (m) => { const P = m.P(0); P.brk.push(P.deck.shift()!, P.deck.shift()!) })
eff('only one Cookie there: nothing happens', 'Select 2 Cookies in your break area with a total LV. sum of 3 or lower. Return those Cookies to your hand.', (m) => m.P(0).hand.length === 5 && m.breakLv(0) === 1, (m) => { const P = m.P(0); P.brk.push(P.deck.shift()!) })
eff('bottom card: a Cookie goes to the top of the deck', 'Reveal up to 1 card from the bottom of your deck. If that card is a Cookie, place that card on the top of your deck. If it is non-Cookie card, add that card to your hand.', (m) => m.P(0).hand.length === 5 && m.P(0).deck.length === 49)
eff('look at the top cards and play a Cookie', 'View 5 cards from the top of your deck and play up to 1 [R] Cookie. Then, place the remaining cards in the trash.', (m) => m.cookies(0).length === 2 && m.P(0).trash.length === 4)
cst('a different card number than the Cookie that paid', '<Place 1 [R] Cookie from your battle area into your break area.> Play up to 1 LV.1 Cookie with a different card number than the Cookie placed in your break area.', (m) => m.cookies(0).length === 1 && m.breakLv(0) === 1, (m) => { const P = m.P(0); P.battle[1] = { uid: P.deck.shift()!, rested: false, hp: [{ uid: P.deck.shift()!, up: false }], once: [] } })
{
  // Espresso Cookie (BS12-033): placed in the break area by an [Arena] card's cost or effect on its owner's turn, it draws.
  const E = id('BS12-033')
  for (const [src, gain, what] of [[E, 0, 'placed in the break area by an [Arena] card: the Cookie draws'], [G, -1, 'placed there by a card that is not [Arena]: nothing']] as const) {
    const m = new Match({ seed: 14, decks: [deck([G, E, G, G, G, G, E]), plain()], names: ['A', 'B'], fixed: 0 })
    pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.t === 'keep'); m.answer(0); m.answer(0)
    const P = m.P(0)
    const e = P.hand.find((u) => m.def(u).no === 'BS12-033')!
    const self = m.s.cards.findIndex((c, u) => c === src && u !== e && u < 60)
    const hand = P.hand.length
    const go = (g: Generator<Req, unknown, number>) => { let r = g.next(); while (!r.done) r = g.next(r.value.kind === 'discard' ? r.value.opts.findIndex((o) => o.uid === e) : 0) }
    go(m.pay([{ k: 'handToBreak', n: 1, f: {} }], { p: 0, self, sel: [] }))
    go((m as any).settle())
    check(P.hand.length === hand + gain && m.breakLv(0) >= 1, what)
  }
  const bl = compile('Cookie', "When one of your Cookies faints, if there are 3 cards or more in your opponent's hand, your opponent places 1 card from their hand into their trash.\n<[P]> Deals 1 damage.")
  check(bl.ok && !!bl.onAllyFaint, '"When one of your Cookies faints" is read')
  const py = compile('Cookie', "[Your Turn] [Once Per Turn] When a card is placed from your support area into your trash, <[G]> place 1 card from the top of your deck in your support area as rested.\n<[G]> Deals 1 damage.")
  check(py.ok && py.onSupTrashed?.[0].k === 'opt', 'Purple Yam Cookie is read')
  const pr = compile('Cookie', "During this turn, when this Cookie attacks your opponent's Cookie whose remaining HP is 4 or more, this Cookie gains +1 attack damage.\n<[R][R]> Deals 1 damage.")
  check(pr.ok && pr.statics[0]?.k === 'atkVsHp', 'Princess Cookie is read')
}
// Jeff's ruling 2026-12-06 11:27: "until their total LV. sum reaches LV.3" means exactly 3.
eff('levels must add up to exactly 3', 'Select [R] Cookies from your break area until their total LV. sum reaches LV.3. Return those Cookies to your hand.', (m) => m.P(0).hand.length === 8 && m.breakLv(0) === 1, (m) => { const P = m.P(0); P.brk.push(P.deck.shift()!, P.deck.shift()!, P.deck.shift()!, P.deck.shift()!) })
eff('cannot reach exactly 3: nothing happens', 'Select [R] Cookies from your break area until their total LV. sum reaches LV.3. Return those Cookies to your hand.', (m) => m.P(0).hand.length === 5 && m.breakLv(0) === 2, (m) => { const P = m.P(0); P.brk.push(P.deck.shift()!, P.deck.shift()!) })
eff('hand Cookies to the break area, then play one from there', 'Select [R] cards from your hand until their total LV. sum reaches LV.3. Place those Cookies in your break area. Then, play 1 [R] LV.1 Cookie from your break area.', (m) => m.P(0).hand.length === 2 && m.cookies(0).length === 2 && m.breakLv(0) === 2)
{
  const m = board()
  run(m, 'During this turn, your opponent\'s Cookies\' [On Play] become "<[N]> Draw up to 1 card from your deck".')
  check(m.s.mods.some((x) => x.k === 'onPlaySwap' && x.steps?.[0].k === 'draw'), "the opponent's On Play is replaced for the turn")
  const m2 = board()
  m2.P(1).brk.push(m2.P(1).deck.shift()!)
  run(m2, "Place 1 Cookie from your opponent's break area into the trash. Then, select up to 1 Cookie in your opponent's battle area that is 1 LV. higher than that Cookie. Place the selected Cookie in your opponent's break area.")
  check(m2.breakLv(1) === 0 && m2.cookies(1).length === 1, 'no Cookie exactly 1 level higher: only the break area card moves')
}
{
  // Golden Cheese Cookie (BS3-025): from the break area, once per game for each card, with 1 HP. Not into an empty battle area (official FAQ).
  const GC = id('BS3-025')
  const m = new Match({ seed: 15, decks: [deck([G, GC, GC, GC, GC, GC]), plain()], names: ['A', 'B'], fixed: 0 })
  pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.label.includes('GingerBrave')); m.answer(0)
  const P = m.P(0)
  const gcs = P.hand.filter((u) => m.def(u).no === 'BS3-025')
  const gc = gcs[0]
  P.hand.splice(P.hand.indexOf(gc), 1); P.brk.push(gc)
  for (const u of gcs.slice(1, 3)) { P.hand.splice(P.hand.indexOf(u), 1); P.support.push({ uid: u, rested: false }) }
  while (m.req!.kind !== 'main') m.answer(m.req!.opts.length - 1)
  check(m.req!.opts.some((o) => o.t === 'brkPlay'), 'Golden Cheese Cookie can be played from the break area')
  pick(m, (o) => o.t === 'brkPlay')
  while (m.req!.kind !== 'main') m.answer(0)
  const k = m.find(gc)
  check(!!k && k.c.hp.length === 1 && m.breakLv(0) === 0 && P.support.filter((v) => v.rested).length === 1, 'it comes in with 1 HP and its cost is paid')
  const f = (m as any).leave(gc); P.brk.push(gc)
  check(!!f && !m.mainOpts(0).some((o) => o.t === 'brkPlay'), 'the same card cannot do it a second time in the game')
  const w = compile('Stage', "<[R][Y][G][B][P]> Place in your stage area.\n[Activate] <[R][Y][G][B][P]> <Rest this card.> If your battle area and support area contain 5 different [Ancient] Cookies and 5 different [Soul Jam] cards, you win the game.")
  check(w.ok && JSON.stringify(w.skills).includes('"win"'), 'Age of Heroes and Kingdoms is read')
  const h = compile('Extra', "[EXTRA] <Discard 1 card.> You can [Awaken] your [Hollyberry Cookie] with 3 or less HP remaining.\n[On Play] Until the end of your opponent's next turn, this Cookie receives -1 from all damage.\n<[R][R]> Shield of Conviction 2")
  check(h.ok && h.awaken?.costs?.length === 1 && h.awaken.f.hp?.[1] === 3, 'Hollyberry Cookie (BS10-024) Awaken with its cost and HP limit, read from the card picture')
  const b = compile('Cookie', "[On Play] If today is your birthday, receive a happy birthday congratulation from your opponent.\n<[R][R]> Happy birthday! 1\nThen, if today is your birthday, during this turn, this Cookie gains +1 attack damage.")
  check(b.ok, 'Birthday Cake Cookie is read (the simulator cannot know your birthday, so the bonus never applies)')
}
eff('level changed for the turn', 'During this turn, the LV. of this Cookie in your battle area becomes 3. If there is a LV.3 Cookie in your battle area, draw 1 card from your deck.', (m) => m.P(0).hand.length === 6)
{
  // Jeff's rulings 2026-12-06 11:36 on the last three cards.
  const SM10 = id('BS9-010'), AV = id('BS11-091')
  const mk = () => { const m = new Match({ seed: 16, decks: [plain(), plain()], extras: [[SM10, AV], []], names: ['A', 'B'], fixed: 0 }); pick(m, (o) => o.t === 'keep'); pick(m, (o) => o.t === 'keep'); m.answer(0); m.answer(0); for (const p of [0, 1] as Side[]) for (let i = 0; i < 3; i++) m.P(p).support.push({ uid: m.P(p).deck.shift()!, rested: false }); return m }
  const go = (g: Generator<Req, unknown, number>) => { let r = g.next(); while (!r.done) r = g.next(0) }
  const a = mk()
  go(a.exec(rules(id('BS9-079')).attacks[0].then, { p: 0, self: a.cookies(0)[0].uid, sel: [], battle: a.cookies(1)[0].uid }))
  check(a.cookies(0)[0].hp.length === 3 && a.cookies(1)[0].hp.length === 1 && a.P(0).extra.length === 2 && a.P(0).support.filter((v) => v.rested).length === 1, 'BS9-079 borrows an Extra Deck attack effect: its cost is paid and "this Cookie" is the attacker')
  const b = mk()
  go(b.exec(rules(id('BS11-071')).attacks[0].then, { p: 0, self: b.cookies(0)[0].uid, sel: [], battle: b.cookies(1)[0].uid }))
  check(b.P(0).extra.length === 1 && b.P(0).trash.some((u) => b.def(u).no === 'BS9-010') && b.cookies(0)[0].hp.length === 3 && b.P(1).hand.length === 4, 'BS11-071 sends a Shadow Milk Cookie from the Extra Deck to the trash and uses its On Play')
  const c = mk()
  const me = c.cookies(0)[0].uid
  const sk = rules(id('BS11-090')).skills[0]
  const x = { p: 0 as Side, self: me, sel: [] as number[] }
  go(c.pay(sk.costs, x)); go(c.exec(sk.steps, x))
  const av = c.cookies(0)[0]
  check(!!av && c.def(av.uid).no === 'BS11-091' && av.hp.length === c.def(av.uid).hp + 3 && !c.P(0).extraPlayed && c.breakLv(0) === 1, 'BS11-090: Avatar of Destiny comes into the empty battle area with +3 HP and the Extra play is not used up')
}
console.log(failed ? `${failed} FAILED` : 'All rule tests passed.')
process.exit(failed ? 1 : 0)

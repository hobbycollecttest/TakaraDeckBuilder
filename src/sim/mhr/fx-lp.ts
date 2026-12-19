// Card effects for EB01 (Extra Booster 1), LP01 (Legend Pack 1), PB01 and PB02 (Premium Boosters) that the text reader cannot read on its own.
import {
  A, NO, R, SL, T, add, at, attachFromHand, attachSelf, attack, base, battle, bbMoved, call, canPlace, col, discardN, discardedByEffect, enter, field, fromBattle, hand,
  hostAura, lose, lostOrOppEffect, nm, o, one, placeInto, placeOne, ret, same, sum, tr, upTo, voidOf, where, win,
  type App, type MHR, type Side,
} from './fx-kit.js'

/** Player p's battle characters. */
const lvSum = (m: MHR, list: number[]) => sum(list.map((u) => m.def(u).lv))
const onlyColor = (m: MHR, list: number[], c: string) => list.length > 0 && list.every((u) => col(m, u, c))

add({
  'EB01-006': [T((m, e, s, p) => e.t === 'enter' && m.ctl(e.uid!) === o(p) && m.onField(e.uid!) && m.lv(e.uid!) === 6 && { that: e.uid }, function* (m, s, p, c) {
    yield* m.mod(s, s, 'power', -1000)
    if (m.onField(c.that!)) yield* m.mod(s, c.that!, 'power', -1000)
  })],
  'EB01-007': [R(function* (m, s, p) {
    const lv3 = (u: number) => m.lv(u) === 3 && tr(m, u, 'Avengers')
    const u = yield* one(m, p, s, where(field(m, p), lv3), 'Retreat which of your Lv3 Avengers characters?', false, true)
    if (u == null || !(yield* m.retreat(u, 'effect', s))) return
    yield* placeOne(m, p, s, where(hand(m, p), (v) => m.def(v).lv === 3 && tr(m, v, 'Avengers')), 'battle', true)
  }, (m, s, p) => field(m, p).some((u) => m.lv(u) === 3 && tr(m, u, 'Avengers')))],
  'EB01-008': [T(bbMoved, function* (m, s, p) { yield* m.mod(s, s, 'power', voidOf(m, p).length * 1000) })],
  'EB01-009': [T(win, function* (m, s, p) {
    const u = yield* one(m, p, s, where(battle(m, o(p)), (v) => m.lv(v) <= 3), "Retreat which of your opponent's Lv3 or lower characters?")
    yield* m.retreat(s, 'effect', s)
    if (u != null) yield* m.retreat(u, 'effect', s)
  }, { may: true, if: (m, s, p) => battle(m, o(p)).some((v) => m.lv(v) <= 3) })],
  'EB01-014': [
    T((m, e, s, p) => e.t === 'attach' && e.uid === s && e.byP === p && {}, function* (m, s, p) {
      const pool = [...ret(m, p), ...voidOf(m, p)].filter((u) => tr(m, u, 'Web'))
      const u = yield* one(m, p, s, pool, 'Move which Web character to your HAND?', false, true)
      if (u != null) yield* m.toHand(u, s)
    }),
    R(function* (m, s, p) {
      const pool = where(ret(m, p), (u) => tr(m, u, 'Web'))
      const pick = yield* upTo(m, p, s, pool, 5, 'Prune 5 Web characters in your RETREAT.', 5)
      if (pick.length < 5) return
      for (const u of pick) yield* m.prune(u, s)
      if (yield* placeInto(m, p, s, s, 'battle')) {
        const t = yield* one(m, p, s, field(m, o(p)), "Retreat which of your opponent's characters?")
        if (t != null) yield* m.retreat(t, 'effect', s)
      }
    }, (m, s, p) => SL.some((z) => at(m, p, z) == null) && where(ret(m, p), (u) => tr(m, u, 'Web')).length >= 5 && !m.uniqueBlocks(p, s)),
  ],

  'LP01-001': [T((m, e, s, p) => e.t === 'attach' && e.host === s && {}, function* (m, s, p) {
    const atts = [...m.attOf(s)]
    let x = 0
    for (const a of atts) if (yield* m.retreat(a, 'effect', s)) x += m.def(a).lv
    if (!x) return
    const u = yield* one(m, p, s, where(field(m, o(p)), (v) => m.lv(v) <= x), `Prune which of your opponent's characters with Lv${x} or lower?`)
    if (u != null) yield* m.prune(u, s)
  }, { may: true, if: (m, s, p) => battle(m, o(p)).some((u) => m.lv(u) >= 5) && m.attOf(s).length > 0 })],
  'LP01-002': [
    R(function* (m, s, p) {
      const h = yield* one(m, p, s, where(field(m, p), (u) => u !== s), 'Attach this card to which character?', false, true)
      if (h == null || !(yield* m.attach(s, h, s))) return
      const a = yield* one(m, p, s, m.attOf(h).filter((u) => u !== s), 'Retreat which attached card?', false, false)
      if (a != null) yield* m.retreat(a, 'effect', s)
    }, (m, s, p) => m.onField(s) && field(m, p).some((u) => u !== s)),
    hostAura((m, h) => [{ to: h, stat: 'r', n: 2 }, { to: h, stat: 'power', n: 2500 }]),
  ],
  'LP01-003': [T((m, e, s, p) => e.t === 'stat' && (e.stat === 'r' || e.stat === 'power') && (e.n ?? 0) > 0 && m.isOnField(e.uid!) && m.ctl(e.uid!) === p && {}, function* (m, s, p) {
    const u = yield* one(m, p, s, battle(m, o(p)), "Choose your opponent's character: Power-1000.")
    if (u != null) yield* m.mod(s, u, 'power', -1000)
  }, { if: (m, s, p) => battle(m, o(p)).length > 0 })],
  'LP01-005': [T(call, function* (m, s, p) {
    const pick = yield* upTo(m, p, s, m.P(p).base, 2, 'Retreat 2 of your cards in BASE.', 2, false)
    if (pick.length < 2) return
    const red = pick.every((u) => col(m, u, 'Red'))
    let n = 0
    for (const u of pick) if (yield* m.retreat(u, 'effect', s)) n++
    if (n === 2 && red) m.draw(p, 2)
  }, { may: true, if: (m, s, p) => m.P(p).base.length >= 2 })],
  'LP01-006': [R(function* (m, s, p) {
    if (!(yield* m.discard(s, s))) return
    const a = yield* one(m, p, s, battle(m, p), 'Retreat which of your characters in BATTLE?', false, false)
    const b = yield* one(m, p, s, base(m, p), 'Retreat which of your characters in BASE?', false, false)
    const c = yield* one(m, p, s, where(battle(m, o(p)), (u) => m.lv(u) <= 5), "Retreat which of your opponent's Lv5 or lower characters in BATTLE?")
    for (const u of [a, b, c]) if (u != null) yield* m.retreat(u, 'effect', s)
  })],
  // The Starter Deck printing says "1 of your cards in BASE" (a set card can be chosen), the Legend Pack printing says "characters".
  'SD01-006': [R(function* (m, s, p) {
    if (!(yield* m.discard(s, s))) return
    const a = yield* one(m, p, s, battle(m, p), 'Retreat which of your characters in BATTLE?', false, false)
    const b = yield* one(m, p, s, m.P(p).base, 'Retreat which of your cards in BASE?', false, false)
    const c = yield* one(m, p, s, where(battle(m, o(p)), (u) => m.lv(u) <= 5), "Retreat which of your opponent's Lv5 or lower characters in BATTLE?")
    for (const u of [a, b, c]) if (u != null) yield* m.retreat(u, 'effect', s)
  })],
  'LP01-008': [A((m, s, p) => ([p, o(p)] as Side[]).every((q) => field(m, q).every((u) => m.lv(u) < 4)) ? [{ to: s, stat: 'lv', n: -2 }] : [])],
  'LP01-009': [
    R(function* (m, s, p) {
      if (!(yield* discardN(m, p, s, 1)).length) return
      const h = yield* one(m, p, s, field(m, p), 'Attach this card to which character?', false, true)
      if (h != null) yield* m.attach(s, h, s)
    }, (m, s, p) => m.P(p).hand.length > 1 && field(m, p).length > 0),
    T((m, e, s) => e.t === 'retreat' && e.uid === s && (e.from === 'base' || e.from === 'att' || SL.includes(e.from as never)) && !e.down && {}, function* (m, s, p) {
      const shown = yield* one(m, p, s, m.setCards(p), 'Show which of your set cards?', false, true)
      if (shown == null) return
      m.reveal([shown], p)
      const lv = m.def(shown).lv
      for (let i = 0; i < 2; i++) {
        if (!m.spots(p, 'base').length) break
        const u = yield* one(m, p, s, where(ret(m, p), (v) => v !== s && m.def(v).lv === lv), `Place which Lv${lv} character face down into BASE?`, false, true)
        if (u == null) break
        yield* m.place(u, 'base', p, 'effect', true, s)
      }
    }, { if: (m, s, p) => m.setCards(p).length > 0 }),
  ],
  'LP01-010': [attachFromHand((m, u) => tr(m, u, 'Human')), hostAura((m, h) => [{ to: h, stat: 'r', n: 1 }])],
  'LP01-019': [null, A((m, s, p) => ret(m, p).filter((u) => col(m, u, 'Yellow')).length >= 9 ? where(battle(m, p), (u) => m.lv(u) === 1 && tr(m, u, 'Machine')).map((u): App => ({ to: u, stat: 'power', n: m.setCards(p).length * 1000 })) : [])],
  'LP01-020': [null, T((m, e, s, p) => e.t === 'retreat' && e.fromP === p && fromBattle(e) && !e.down && e.why === 'fight' && tr(m, e.uid!, 'Machine') && { that: e.uid }, function* (m, s, p, c) {
    if (m.where(c.that!) === 'retreat' && m.spots(p, 'base').length) yield* m.place(c.that!, 'base', p, 'effect', true, s)
  })],
  'LP01-024': [
    T(call, function* (m, s, p) {
      const pick = yield* upTo(m, p, s, where(ret(m, p), (u) => m.def(u).lv === 1 && tr(m, u, 'Machine')), 2, 'Attach up to 2 Lv1 Machine characters from RETREAT to this card.', 0, true)
      for (const u of pick) yield* m.attach(u, s, s)
    }, { may: true, if: (m, s, p) => ret(m, p).some((u) => m.def(u).lv === 1 && tr(m, u, 'Machine')) }),
    R(function* (m, s, p) {
      const u = yield* one(m, p, s, m.attOf(s).filter((v) => m.def(v).lv === 1), 'Move which attached card to your BASE?', false, true)
      if (u != null) yield* m.detach(u, 'base', s)
    }, (m, s, p) => m.attOf(s).some((v) => m.def(v).lv === 1) && m.spots(p, 'base').length > 0),
  ],
  'LP01-025': [R(function* (m, s, p) { yield* placeInto(m, p, s, s, 'field') }, (m, s, p) => ret(m, p).length >= 9 && onlyColor(m, ret(m, p), 'Yellow') && canPlace(m, p, 'field') && !m.uniqueBlocks(p, s))],
  'LP01-029': [T((m, e, s, p) => lose(e) && m.ctl(e.uid!) === p && m.def(e.uid!).lv <= 3 && { that: e.uid }, function* (m, s, p, c) {
    const shown = yield* one(m, p, s, m.setCards(p), 'Show which of your set cards?', false, true)
    if (shown == null) return
    m.reveal([shown], p)
    if (m.def(shown).lv === m.lv(c.that!)) yield* m.flipUp(shown, s)
  }, { if: (m, s, p) => m.setCards(p).length > 0 })],
  'LP01-038': [T(enter, function* (m, s, p) {
    const u = yield* one(m, p, s, where(battle(m, o(p)), (v) => (m.slotOf(v) === 'wing1' || m.slotOf(v) === 'wing2') && m.lv(v) <= 4), "Move which of your opponent's characters in WING to their BASE?")
    if (u == null || !(yield* m.moveTo(u, 'base', s))) return
    if (m.P(o(p)).base.length >= 4) yield* m.cover(u, s)
  }, { if: (m, s, p) => m.spots(o(p), 'base').length > 0 })],
  'LP01-039': [T(bbMoved, function* (m, s, p) {
    if ((yield* placeOne(m, p, s, where(hand(m, p), (u) => tr(m, u, 'Avengers')), 'battle', true)) != null) yield* m.retreat(s, 'effect', s)
  }, { may: true, if: (m, s, p) => hand(m, p).some((u) => tr(m, u, 'Avengers')) && canPlace(m, p, 'battle') })],
  'LP01-045': [T((m, e, s, p) => e.t === 'win' && m.ctl(e.uid!) === p && e.uid !== s && { that: e.uid }, function* (m, s, p, c) {
    if (m.onField(c.that!) && m.onField(s)) yield* m.swap(s, c.that!, s)
  }, { may: true, if: (m, s, p, c) => m.onField(s) })],
  'LP01-055': [
    R(function* (m, s, p) {
      const pool = [...field(m, p), ...field(m, o(p))].filter((u) => tr(m, u, 'Human'))
      const h = yield* one(m, p, s, pool, 'Attach this card to which Human character?', false)
      if (h != null) yield* m.attach(s, h, s)
    }, (m, s, p) => [...field(m, p), ...field(m, o(p))].some((u) => tr(m, u, 'Human'))),
    hostAura((m, h) => [{ to: h, stat: 'r', set: 0 }, { to: h, stat: 'power', n: 1000 }]),
  ],
  'LP01-056': [T(enter, function* (m, s, p) {
    const milled = yield* m.mill(p, 2, s)
    if (!milled.length) return
    const x = lvSum(m, milled)
    const u = yield* one(m, p, s, battle(m, o(p)), `Choose your opponent's character: Power-${x}000.`)
    if (u != null) yield* m.mod(s, u, 'power', -x * 1000, null)
  })],
  'LP01-057': [T((m, e, s) => e.t === 'retreat' && e.uid === s && (e.from === 'base' || e.from === 'att' || SL.includes(e.from as never)) && !e.down && {}, function* (m, s, p) {
    if (!(yield* m.prune(s, s))) return
    const mine = battle(m, p), theirs = battle(m, o(p))
    const hi = Math.max(...mine.map((u) => m.lv(u))), lo = Math.min(...theirs.map((u) => m.lv(u)))
    const a = yield* one(m, p, s, where(mine, (u) => m.lv(u) === hi), 'Move which of your highest Lv characters to HAND?', false, true)
    const b = yield* one(m, p, s, where(theirs, (u) => m.lv(u) === lo), "Move which of your opponent's lowest Lv characters to their HAND?")
    if (a != null) yield* m.toHand(a, s)
    if (b != null) yield* m.toHand(b, s)
  })],
  'LP01-060': [T(bbMoved, function* (m, s, p) {
    const u = yield* one(m, p, s, where(field(m, p), (v) => tr(m, v, 'Avengers')), 'Move which Avengers character to your HAND?', false, true)
    if (u != null && (yield* m.toHand(u, s))) m.draw(p, 1)
  }, { if: (m, s, p) => field(m, p).some((v) => tr(m, v, 'Avengers')) })],
  'LP01-063': [T(discardedByEffect, function* (m, s, p) {
    if (!(yield* placeInto(m, p, s, s, 'field'))) return
    yield* m.setTop(o(p), 1, s)
  }, { may: true, if: (m, s, p) => canPlace(m, p, 'field') && !m.uniqueBlocks(p, s) })],
  'LP01-065': [R(function* (m, s, p) {
    const u = yield* one(m, p, s, battle(m, p), 'Choose your character: its R changes to 2 this turn.', false, true)
    if (u != null) m.setStat(s, u, 'r', 2)
  }, (m, s, p) => battle(m, p).length > 0)],

  'PB01-001': [T(win, function* (m, s, p) { for (const u of where(battle(m, p), (v) => v !== s && tr(m, v, 'GOTG'))) yield* m.mod(s, u, 'r', 1) })],
  'PB01-002': [T((m, e, s) => e.t === 'attack' && e.uid === s && e.target != null && !!e.again && { that: e.target }, function* (m, s, p, c) { if (m.onField(c.that!)) yield* m.retreat(c.that!, 'effect', s) })],
  'PB01-003': [T((m, e, s, p) => e.t === 'enter' && m.ctl(e.uid!) === o(p) && e.by != null && e.how !== 'call' && e.how !== 'counter' && { that: e.uid }, function* (m, s, p, c) {
    if ((yield* m.prune(s, s)) && m.isOnField(c.that!)) yield* m.toDeck(c.that!, true, s)
  }, { may: true })],
  'PB01-004': [A((m, s, p) => { const x = where(battle(m, p), (u) => u !== s && tr(m, u, 'GOTG')).length; return x ? [{ to: s, stat: 'r', n: x }, { to: s, stat: 'power', n: x * 1000 }] : [] })],
  'PB01-005': [R(function* (m, s, p) { yield* placeInto(m, p, s, s, 'field') }, (m, s, p) => where(battle(m, p), (u) => tr(m, u, 'GOTG')).length >= 2 && canPlace(m, p, 'field') && !m.uniqueBlocks(p, s))],
  'PB01-006': [A((m, s, p) => { const x = m.P(p).hand.length; return x ? [{ to: s, stat: 'power', n: -x * 1000 }] : [] })],
  'PB01-007': [T((m, e, s) => e.t === 'attack' && e.uid === s && e.target != null && m.power(e.target) > m.power(s) && { that: e.target }, function* (m, s, p, c) { if (m.onField(c.that!)) yield* m.mod(s, c.that!, 'power', -2000) })],
  'PB01-008': [A((m, s, p) => (onlyColor(m, battle(m, p), 'Yellow') ? [{ to: s, kw: 'COUNTER' }] : []))],
  'PB01-010': [
    R(function* (m, s, p) {
      const z = yield* m.chooseSpot(o(p), s, 'battle', p)
      if (z && z !== 'base') yield* m.place(s, z, o(p), 'effect', false, s)
    }, (m, s, p) => m.setCards(p).length > m.setCards(o(p)).length && SL.some((z) => at(m, o(p), z) == null) && !m.uniqueBlocks(o(p), s)),
    T(enter, function* (m, s, p) {
      const u = yield* one(m, p, s, where(battle(m, p), (v) => m.power(v) <= 4500), 'Retreat which of your characters with Power 4500 or lower?', false, false)
      if (u != null) yield* m.retreat(u, 'effect', s)
    }),
  ],
  'PB01-011': [R(function* (m, s, p) {
    const u = yield* one(m, p, s, where(ret(m, p), (v) => m.def(v).lv >= 4), 'Prune which Lv4 or higher character in your RETREAT?', false, false)
    if (u != null && (yield* m.prune(u, s))) yield* placeInto(m, p, s, s, 'field')
  }, (m, s, p) => ret(m, p).some((v) => m.def(v).lv >= 4) && canPlace(m, p, 'field') && !m.uniqueBlocks(p, s))],

  'PB02-001': [
    R(function* (m, s, p) {
      const u = yield* one(m, p, s, where(ret(m, p), (v) => tr(m, v, 'GOTG')), 'Attach which GOTG character from RETREAT to this card?', false, true)
      if (u != null) yield* m.attach(u, s, s)
    }, (m, s, p) => m.onField(s) && ret(m, p).some((v) => tr(m, v, 'GOTG'))),
    // "Would have a card attached": resolved right after the card is attached; the 2-card check counts the cards it had before.
    T((m, e, s) => e.t === 'attach' && e.host === s && {}, function* (m, s, p) {
      if (!(yield* discardN(m, p, s, 1)).length) return
      if (!SL.some((z) => at(m, p, z) == null)) return
      const u = yield* one(m, p, s, m.attOf(s), 'Move which attached card to your BATTLE?', true, true)
      if (u == null) return
      const z = yield* m.chooseSpot(p, u, 'battle')
      if (z && z !== 'base') yield* m.detach(u, z, s)
    }, { may: true, if: (m, s, p) => m.attOf(s).length - 1 >= 2 && m.P(p).hand.length > 0 }),
  ],
  'PB02-002': [
    A((m, s, p) => (voidOf(m, p).some((u) => nm(m, u, 'Nick Fury') || nm(m, u, 'Captain Marvel')) ? [{ to: s, kw: 'COUNTER' }] : [])),
    T(enter, function* (m, s, p) {
      const u = yield* one(m, p, s, where(battle(m, o(p)), (v) => m.lv(v) <= 3), "Attach which of your opponent's Lv3 or lower characters to this card?")
      if (u != null) yield* m.attach(u, s, s)
    }, { may: true, if: (m, s, p) => m.P(p).points < m.P(o(p)).points && battle(m, o(p)).some((v) => m.lv(v) <= 3) }),
  ],
  'PB02-003': [
    A((m, s) => { const x = lvSum(m, m.attOf(s)); return x ? [{ to: s, stat: 'r', n: x }, { to: s, stat: 'power', n: x * 1000 }] : [] }),
    T((m, e, s, p) => lostOrOppEffect(e, p) && tr(m, e.uid!, 'GOTG') && { that: e.uid }, function* (m, s, p, c) {
      if ((yield* placeInto(m, p, s, s, 'field')) && m.where(c.that!) === 'retreat') yield* m.attach(c.that!, s, s)
    }, { may: true, if: (m, s, p) => canPlace(m, p, 'field') && !m.uniqueBlocks(p, s) }),
  ],
})
same('EB01-012', 'BP01-066')
same('LP01-016', 'BP01-023')
same('LP01-051', 'BP01-080')
same('LP01-052', 'BP01-081')
same('LP01-068', 'BP01-119')
// Starter Decks reprint these cards with the same text (checked word by word; only spelling and spacing differ).
same('SD01-001', 'LP01-001')
same('SD01-003', 'LP01-003')
same('SD01-005', 'LP01-005')
same('SD01-008', 'LP01-008')
same('SD01-009', 'LP01-009')
same('SD01-010', 'LP01-010')
same('SD01-016', 'BP01-023')
same('SD02-006', 'LP01-024')
same('SD02-007', 'LP01-025')
same('SD02-011', 'LP01-029')
same('SD03-002', 'LP01-038')
same('SD03-003', 'LP01-039')
same('SD03-009', 'LP01-045')
same('SD03-015', 'BP01-080')
same('SD03-016', 'BP01-081')
same('SD04-001', 'LP01-055')
same('SD04-002', 'LP01-056')
same('SD04-003', 'LP01-057')
same('SD04-006', 'LP01-060')
same('SD04-009', 'LP01-063')
same('SD04-011', 'LP01-065')
same('SD04-014', 'BP01-119')
same('SD01-002', 'LP01-002')
same('SD02-001', 'LP01-019')
same('SD02-002', 'LP01-020')
void NO; void attack; void attachSelf; void fromBattle

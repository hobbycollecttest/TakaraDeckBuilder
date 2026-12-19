// Card effects for SD05, SD06 (Starter Decks) and SP01 (Spider-Verse pack, first part) that the text reader cannot read on its own.
// An effect with no duration printed ("gets Power-1000.") lasts until the card leaves the field (rule 301.45.b).
import {
  A, R, SL, T, add, at, attack, battle, base, call, canPlace, col, discardN, discardedByEffect, enter, field, hand, hostAura, nm, o, one, placeInto, placeOne, ret, sum, tr, upTo, voidOf, where,
  type App, type GE, type MHR, type Side,
} from './fx-kit.js'

const fromFieldE = (e: GE) => e.from === 'base' || e.from === 'att' || SL.includes(e.from as never)
const orange = (m: MHR, u: number) => col(m, u, 'Orange')
const humanOrAsgard = (m: MHR, u: number) => tr(m, u, 'Human') || tr(m, u, 'Asgard')
function* prunePurple(m: MHR, p: Side, s: number, f = (u: number) => col(m, u, 'Purple'), text = 'Prune which purple character in your RETREAT?') {
  const u = yield* one(m, p, s, where(ret(m, p), f), text, false, false)
  return u != null && (yield* m.prune(u, s))
}
/** A card going into a player's BASE (placed, set, moved, or detached there). */
const intoBase = (m: MHR, e: GE, p: Side) =>
  (e.t === 'enter' || e.t === 'set' || e.t === 'bbMove' || e.t === 'bMove') && e.how !== 'flip' && e.from !== 'base' && e.uid != null && m.where(e.uid) === 'base' && m.ctl(e.uid) === p
/** Has an ACTI effect (COUNTER·ACTI included) in its text. */
const hasActi = (m: MHR, u: number) => m.effs(u).some((x) => x.kind === 'ACTI' || x.kind === 'CACTI')

add({
  'SD05-001': [T((m, e, s, p) => e.t === 'turnEnd' && e.p === p && {}, function* (m, s, p) {
    const x = m.power(s)
    const u = yield* one(m, p, s, base(m, o(p)), `Choose your opponent's character in BASE: Power-${x} this turn.`)
    if (u == null || !(yield* m.mod(s, u, 'power', -x))) return
    // The character is retreated by its 0 Power right after this effect (rule 301.10); it counts as retreated by this effect.
    if (m.power(u) <= 0) { m.say(`${m.name(u)} will be retreated, so ${m.nm(p)} draws 1 extra card.`, { t: 'note', p }); m.draw(p, 1) }
  }, { if: (m, s, p) => base(m, o(p)).length > 0 })],
  'SD05-002': [R(function* (m, s, p) {
    const x = m.power(s)
    const u = yield* one(m, p, s, where(field(m, o(p)), (v) => m.power(v) <= x), `Prune which of your opponent's characters with Power ${x} or lower?`)
    yield* m.prune(s, s)
    if (u != null) yield* m.prune(u, s)
  })],
  'SD05-003': [T((m, e, s, p) => e.t === 'enter' && m.ctl(e.uid!) === o(p) && m.onField(e.uid!) && { x: m.lv(e.uid!) }, function* (m, s, p, c) {
    if ((yield* discardN(m, p, s, 2)).length < 2) return
    yield* placeOne(m, p, s, where(ret(m, p), (u) => orange(m, u) && m.def(u).lv === c.x), 'battle')
  }, { may: true, if: (m, s, p, c) => m.P(p).hand.length >= 2 })],
  'SD05-004': [T(enter, function* (m, s, p) {
    if (!(yield* m.mill(p, 1, s)).length) return
    yield* placeOne(m, p, s, where(ret(m, p), (u) => orange(m, u) && m.def(u).lv <= 3 && tr(m, u, 'Human')), 'field')
    yield* m.retreat(s, 'effect', s)
  }, { may: true, if: (m, s, p) => m.P(p).deck.length > 0 })],
  'SD05-005': [T(enter, function* (m, s, p) {
    const top = m.top(p, 3)
    if (!top.length) return
    m.reveal(top, p)
    const got = yield* placeOne(m, p, s, where(top, (u) => orange(m, u) && m.def(u).lv === 3 && humanOrAsgard(m, u)), 'field')
    for (const u of top) if (u !== got && m.where(u) === 'deck') yield* m.retreat(u, 'mill', s)
  })],
  'SD05-006': [R(function* (m, s, p) {
    if (!(yield* m.discard(s, s))) return
    const u = yield* one(m, p, s, where(ret(m, p), (v) => orange(m, v) && m.def(v).lv === 3 && humanOrAsgard(m, v)), 'Move which character to your HAND?', false, true)
    if (u != null) yield* m.toHand(u, s)
  })],
  'SD05-007': [
    A((m, s) => [{ to: s, flag: 'noAttack' }]),
    R(function* (m, s, p) { if ((yield* discardN(m, p, s, 1)).length) { m.flag(s, 'lose'); m.say(`${m.name(s)} loses its effects this turn.`, { t: 'note', p }) } }, (m, s, p) => m.P(p).hand.length > 0),
  ],
  'SD05-008': [T((m, e, s, p) => e.t === 'enter' && m.ctl(e.uid!) === p && m.onField(e.uid!) && orange(m, e.uid!) && {}, function* (m, s, p) {
    const u = yield* one(m, p, s, where(ret(m, p), (v) => tr(m, v, 'Human')), 'Move which Human character to the bottom of your deck?', false, true)
    if (u != null) yield* m.toDeck(u, true, s)
  }, { may: true, if: (m, s, p) => ret(m, p).some((v) => tr(m, v, 'Human')) })],
  'SD05-009': [null, T((m, e, s, p) => e.t === 'turnEnd' && e.p === o(p) && {}, function* (m, s, p) {
    if (!(yield* m.retreat(s, 'effect', s))) return
    const u = yield* one(m, p, s, where(battle(m, o(p)), (v) => m.lv(v) === 3), "Retreat which of your opponent's Lv3 characters?")
    if (u != null) yield* m.retreat(u, 'effect', s)
  }, { may: true })],
  'SD05-012': [null, R(function* (m, s, p) { m.reveal([s], p); yield* m.toDeck(s, false, s) })],
  'SD05-013': [R(function* (m, s, p) {
    if (!(yield* discardN(m, p, s, 1)).length) return
    const u = yield* one(m, p, s, field(m, p), 'Choose your character: R+1 and Power+1000 this turn (Power+2000 for Asgard).', false, true)
    if (u == null) return
    yield* m.mod(s, u, 'r', 1)
    yield* m.mod(s, u, 'power', tr(m, u, 'Asgard') ? 2000 : 1000)
  }, (m, s, p) => m.P(p).hand.length > 0 && field(m, p).length > 0)],
  'SD05-014': [R(function* (m, s, p) {
    if (!(yield* discardN(m, p, s, 1)).length) return
    const x = m.power(s)
    const u = yield* one(m, p, s, where(battle(m, o(p)), (v) => m.power(v) <= x), "Move which of your opponent's characters to their BASE?")
    if (u != null) yield* m.moveTo(u, 'base', s)
  }, (m, s, p) => m.P(p).hand.length > 0)],
  'SD05-016': [
    A((m, s, p) => (m.s.turn === p && m.attOf(s).length === 1 ? [{ to: s, stat: 'power', n: 2000 }] : [])),
    T(enter, function* (m, s, p) {
      if (!(yield* m.mill(p, 1, s)).length) return
      const u = yield* one(m, p, s, where(ret(m, p), (v) => tr(m, v, 'Asgard')), 'Attach which Asgard character from RETREAT to this card?', false, true)
      if (u != null && m.onField(s)) yield* m.attach(u, s, s)
    }, { may: true, if: (m, s, p) => m.P(p).deck.length > 0 }),
  ],
  'SD05-017': [T(discardedByEffect, function* (m, s, p) { yield* placeOne(m, p, s, where(ret(m, p), (u) => nm(m, u, 'Hela')), 'field') }, { may: true, if: (m, s, p) => canPlace(m, p, 'field') })],
  'SD05-018': [T(discardedByEffect, function* (m, s, p) { yield* placeOne(m, p, s, where(ret(m, p), (u) => tr(m, u, 'Asgard')), 'field') }, { may: true, if: (m, s, p) => canPlace(m, p, 'field') })],

  'SD06-002': [T(call, function* (m, s, p) {
    if (!(yield* prunePurple(m, p, s)) || m.slotOf(s) !== 'front') return
    const u = yield* one(m, p, s, where(battle(m, o(p)), (v) => m.injured(v) && m.lv(v) <= 5), "Retreat which of your opponent's wounded characters?")
    if (u != null) yield* m.retreat(u, 'effect', s)
  }, { may: true, if: (m, s, p) => ret(m, p).some((u) => col(m, u, 'Purple')) })],
  'SD06-003': [T(call, function* (m, s, p) {
    if (!(yield* prunePurple(m, p, s)) || m.slotOf(s) !== 'front') return
    const u = yield* one(m, p, s, where(battle(m, o(p)), (v) => m.range(v) === 0), "Retreat which of your opponent's characters with R0?")
    if (u != null) yield* m.retreat(u, 'effect', s)
  }, { may: true, if: (m, s, p) => ret(m, p).some((u) => col(m, u, 'Purple')) })],
  'SD06-004': [T(call, function* (m, s, p) {
    if (!(yield* prunePurple(m, p, s))) return
    const n = m.slotOf(s) === 'front' ? 3000 : 1000
    const u = yield* one(m, p, s, battle(m, o(p)), `Choose your opponent's character: Power-${n}.`)
    if (u != null) yield* m.mod(s, u, 'power', -n, null)
  }, { may: true, if: (m, s, p) => ret(m, p).some((u) => col(m, u, 'Purple')) })],
  'SD06-005': [T(call, function* (m, s, p) {
    if (!(yield* prunePurple(m, p, s))) return
    let x: number
    if (m.slotOf(s) === 'front') x = sum(battle(m, p).map((u) => m.power(u)))
    else {
      const u = yield* one(m, p, s, battle(m, p), 'This card gets Power+X this turn. X is the Power of which of your characters?', false, true)
      x = u == null ? 0 : m.power(u)
    }
    if (x) yield* m.mod(s, s, 'power', x)
  }, { may: true, if: (m, s, p) => ret(m, p).some((u) => col(m, u, 'Purple')) })],
  'SD06-006': [T(call, function* (m, s, p) {
    if (!(yield* prunePurple(m, p, s))) return
    const n = m.slotOf(s) === 'front' ? 3 : 1
    const u = yield* one(m, p, s, battle(m, o(p)), `Choose your opponent's character: R-${n} this turn.`)
    if (u != null) yield* m.mod(s, u, 'r', -n)
  }, { may: true, if: (m, s, p) => ret(m, p).some((u) => col(m, u, 'Purple')) })],
  'SD06-010': [T(call, function* (m, s, p) {
    if (!(yield* prunePurple(m, p, s, (u) => tr(m, u, 'The Cabal'), 'Prune which of your The Cabal characters in RETREAT?'))) return
    const u = yield* one(m, p, s, where(ret(m, p), (v) => tr(m, v, 'Black Order') && m.def(v).name !== m.def(s).name), 'Move which Black Order character to your HAND?', false, true)
    if (u != null) yield* m.toHand(u, s)
  }, { may: true, if: (m, s, p) => ret(m, p).some((u) => tr(m, u, 'The Cabal')) })],
  'SD06-013': [
    A((m, s, p) => (m.s.turn !== p ? where(hand(m, p), (u) => m.def(u).lv === 4 && tr(m, u, 'Black Order')).map((u): App => ({ to: u, kw: 'COUNTER' })) : [])),
    A((m, s, p) => { const f = at(m, p, 'front'); return f != null ? [{ to: f, stat: 'r', n: 1 }] : [] }),
  ],
  'SD06-014': [T((m, e, s, p) => e.t === 'void' && e.uid === s && e.from === 'retreat' && e.byP === p && {}, function* (m, s, p) {
    m.draw(p, 1)
    yield* discardN(m, p, s, 1)
  })],
  'SD06-015': [T((m, e, s, p) => e.t === 'void' && e.uid === s && e.from === 'retreat' && e.byP === p && {}, function* (m, s, p) {
    const u = yield* one(m, p, s, battle(m, o(p)), "Choose your opponent's character: Power-1000 this turn.")
    if (u != null && (yield* m.mod(s, u, 'power', -1000)) && m.where(s) === 'void') yield* m.toDeck(s, true, s)
  })],
  'SD06-016': [T((m, e, s, p) => e.t === 'void' && e.uid === s && e.from === 'retreat' && e.byP === p && {}, function* (m, s, p) {
    yield* placeOne(m, p, s, where(voidOf(m, p), (u) => m.def(u).lv <= 2 && tr(m, u, 'The Cabal')), 'battle')
  }, { may: true, if: (m, s, p) => voidOf(m, p).some((u) => m.def(u).lv <= 2 && tr(m, u, 'The Cabal')) })],
  'SD06-017': [T(enter, function* (m, s, p) {
    if (!(yield* m.mill(p, 1, s)).length) return
    const u = yield* one(m, p, s, where(ret(m, p), (v) => tr(m, v, 'The Cabal')), 'Move which The Cabal character to your HAND?', true, true)
    if (u != null) yield* m.toHand(u, s)
  }, { may: true, if: (m, s, p) => m.P(p).deck.length > 0 })],
  'SD06-018': [T(enter, function* (m, s, p) {
    if (!(yield* m.mill(p, 1, s)).length) return
    const u = yield* one(m, p, s, where(battle(m, o(p)), (v) => m.lv(v) <= 3 && hasActi(m, v)), "Retreat which of your opponent's Lv3 or lower characters with an ACTI effect?")
    if (u != null) yield* m.retreat(u, 'effect', s)
  }, { may: true, if: (m, s, p) => m.P(p).deck.length > 0 })],

  'SP01-001': [
    T((m, e, s) => e.t === 'retreat' && e.uid === s && fromFieldE(e) && !e.down && {}, function* (m, s, p) {
      if (!(yield* discardN(m, p, s, 1)).length) return
      const h = yield* one(m, p, s, where(field(m, p), (u) => m.def(u).lv <= 5 && tr(m, u, 'Human')), 'Attach this card to which character?', false, true)
      if (h != null && m.where(s) === 'retreat') yield* m.attach(s, h, s)
    }, { may: true, if: (m, s, p) => m.P(p).hand.length > 0 && field(m, p).some((u) => m.def(u).lv <= 5 && tr(m, u, 'Human')) }),
    T((m, e, s, p) => e.t === 'attach' && e.uid === s && e.byP === p && e.host != null && m.inBattle(e.host) && {}, function* (m, s, p) {
      const pool = battle(m, o(p))
      if (!pool.length) return
      const lo = Math.min(...pool.map((u) => m.power(u)))
      const u = yield* one(m, p, s, where(pool, (v) => m.power(v) === lo), "Choose your opponent's character with the lowest Power: Power-2000 this turn.")
      if (u != null) yield* m.mod(s, u, 'power', -2000)
    }),
  ],
  // "Would have a card attached": resolved right after the card is attached.
  'SP01-002': [T((m, e, s) => e.t === 'attach' && e.host === s && {}, function* (m, s, p) {
    const u = yield* one(m, p, s, where(hand(m, p), (v) => col(m, v, 'Red')), 'Reveal which red character in your HAND?', false, true)
    if (u == null) return
    m.reveal([u], p)
    if (m.inBattle(s) && m.lv(s) === m.def(u).lv) yield* placeInto(m, p, s, u, 'battle')
  }, { if: (m, s, p) => hand(m, p).some((v) => col(m, v, 'Red')) })],
  'SP01-003': [
    R(function* (m, s, p) {
      const u = yield* one(m, p, s, where(battle(m, p), (v) => m.lv(v) === 6), 'Retreat which of your Lv6 characters?', false, false)
      if (u != null && (yield* m.retreat(u, 'effect', s))) yield* placeInto(m, p, s, s, 'field')
    }, (m, s, p) => battle(m, p).length < battle(m, o(p)).length && battle(m, p).some((v) => m.lv(v) === 6) && !m.uniqueBlocks(p, s)),
    T((m, e, s) => e.t === 'enter' && e.uid === s && e.from === 'retreat' && {}, function* (m, s, p) {
      const u = yield* one(m, p, s, where(battle(m, o(p)), (v) => m.lv(v) === 6), "Retreat which of your opponent's Lv6 characters?")
      if (u == null || !(yield* m.retreat(u, 'effect', s))) return
      const h = yield* m.pick(p, 'Move which card from your HAND to the bottom of your deck?', hand(m, p), false, (v) => 10 - m.def(v).lv)
      if (h != null) yield* m.toDeck(h, true, s)
      m.flag(s, 'noPay')
    }),
  ],
  'SP01-004': [
    T((m, e, s, p) => e.t === 'enter' && m.ctl(e.uid!) === o(p) && m.onField(e.uid!) && m.lv(e.uid!) <= 3 && tr(m, e.uid!, 'Human') && { that: e.uid }, function* (m, s, p, c) {
      if (!(yield* placeInto(m, p, s, s, 'battle'))) return
      if (field(m, p).some((u) => nm(m, u, 'Daredevil')) && m.isOnField(c.that!)) yield* m.prune(c.that!, s)
    }, { may: true, if: (m, s, p) => SL.some((z) => at(m, p, z) == null) && !m.uniqueBlocks(p, s) }),
    T((m, e, s) => e.t === 'retreat' && e.uid === s && fromFieldE(e) && !e.down && e.by != null && (e.why === 'effect' || e.why === 'discard' || e.why === 'mill') && {}, function* (m, s, p) {
      const u = yield* one(m, p, s, field(m, p), 'Choose your character: R+1 this turn.', false, true)
      if (u != null) yield* m.mod(s, u, 'r', 1)
    }, { if: (m, s, p) => field(m, p).length > 0 }),
  ],
  'SP01-005': [
    R(function* (m, s, p) {
      const busters = [...m.fieldCards(p), ...m.attached(p)].filter((u) => !(m.s.cs[u].down && m.where(u) === 'base') && nm(m, u, 'Buster'))
      let n = 0
      for (const u of busters) if (m.isOnField(u) && (yield* m.retreat(u, 'effect', s))) n++
      if (n) yield* placeInto(m, p, s, s, 'battle')
    }, (m, s, p) => SL.some((z) => at(m, p, z) == null) && [...m.fieldCards(p), ...m.attached(p)].some((u) => !(m.s.cs[u].down && m.where(u) === 'base') && nm(m, u, 'Buster')) && !m.uniqueBlocks(p, s)),
    A((m, s, p) => { const x = ret(m, p).filter((u) => nm(m, u, 'Buster')).length; return x ? [{ to: s, stat: 'power', n: x * 1000 }] : [] }),
  ],
  'SP01-006': [R(function* (m, s, p) {
    const pool = [...field(m, p), ...m.attached(p)].filter((u) => u !== s && !m.attOf(s).includes(u))
    const pool2 = [...pool, ...m.attOf(s)]
    const u = yield* one(m, p, s, pool2, 'Prune which other character or attached card of yours?', false, false)
    if (u == null) return
    const x = m.lv(s) + (m.where(u) === 'att' ? m.def(u).lv : m.lv(u))
    if (!(yield* m.prune(s, s))) return
    if (m.isOnField(u) && !(yield* m.prune(u, s))) return
    const t = yield* one(m, p, s, where(battle(m, o(p)), (v) => m.lv(v) === x), `Prune which of your opponent's Lv${x} characters?`)
    if (t != null) yield* m.prune(t, s)
  }, (m, s, p) => [...field(m, p), ...m.attached(p)].some((u) => u !== s))],
  'SP01-007': [hostAura((m, h) => [{ to: h, kw: 'ASSAULT' }, ...(tr(m, h, 'Web') ? [{ to: h, stat: 'r' as const, n: 1 }] : [])])],
  'SP01-008': [T((m, e, s, p) => e.t === 'retreat' && e.fromP === p && fromFieldE(e) && e.from !== 'att' && !e.down && tr(m, e.uid!, 'Human') && {}, function* (m, s, p) {
    const u = yield* one(m, p, s, m.P(p).base, 'Retreat which of your cards in BASE?', false, false)
    if (u != null && (yield* m.retreat(u, 'effect', s))) m.draw(p, 1)
  }, { may: true, if: (m, s, p) => m.P(p).base.length > 0 })],
  'SP01-009': [
    R(function* (m, s, p) {
      const toMe = m.attached(p).filter((u) => m.s.cs[u].host !== s)
      const mine = m.attOf(s)
      const opts = [
        ...(toMe.length ? [{ t: 'in', label: 'Attach one of your attached cards to this card', w: 1 }] : []),
        ...(mine.length && battle(m, p).some((u) => u !== s) ? [{ t: 'out', label: "Attach one of this card's attached cards to another character", w: 1 }] : []),
      ]
      if (!opts.length) return
      const c = opts.length === 1 ? opts[0] : yield* m.ask(p, 'pick', `${m.name(s)}: which way?`, opts)
      if (c.t === 'in') {
        const u = yield* one(m, p, s, toMe, 'Attach which attached card to this card?', false, true)
        if (u != null) yield* m.attach(u, s, s)
      } else {
        const u = yield* one(m, p, s, mine, 'Move which of this card\'s attached cards?', false, true)
        const h = u == null ? null : yield* one(m, p, s, where(battle(m, p), (v) => v !== s), 'Attach it to which of your characters?', false, true)
        if (u != null && h != null) yield* m.attach(u, h, s)
      }
    }, (m, s, p) => m.attached(p).some((u) => m.s.cs[u].host !== s) || (m.attOf(s).length > 0 && battle(m, p).some((u) => u !== s))),
    // "Would have a card attached to it by its own effect": resolved right after that attach.
    T((m, e, s) => e.t === 'attach' && e.host === s && e.by === s && {}, function* (m, s, p) { yield* m.mill(o(p), 2, s) }),
  ],
  'SP01-010': [R(function* (m, s, p) {
    const h = hand(m, o(p))
    if (!h.length) return
    const r = h[Math.floor(m.rand() * h.length)]
    m.reveal([r], o(p))
    const lv = m.def(r).lv
    if (!m.spots(p, 'base').length) return
    const u = yield* one(m, p, s, where(ret(m, p), (v) => m.def(v).lv === lv), `Place which Lv${lv} character face down into your BASE?`, false, true)
    if (u != null) yield* m.place(u, 'base', p, 'effect', true, s)
  }, (m, s, p) => hand(m, o(p)).length > 0)],
  'SP01-011': [R(function* (m, s, p) {
    const x = battle(m, o(p)).length
    if ((yield* discardN(m, p, s, x)).length < x) return
    yield* m.mod(s, s, 'lv', x); yield* m.mod(s, s, 'r', x); yield* m.mod(s, s, 'power', x * 1000)
  }, (m, s, p) => battle(m, o(p)).length > 0 && m.P(p).hand.length >= battle(m, o(p)).length)],
  'SP01-012': [R(function* (m, s, p) {
    const u = yield* one(m, p, s, where(battle(m, p), (v) => tr(m, v, 'Human')), 'Retreat which of your Human characters?', false, false)
    if (u == null || !(yield* m.retreat(u, 'effect', s))) return
    if (battle(m, p).length >= battle(m, o(p)).length) return
    const t = yield* one(m, p, s, where(battle(m, o(p)), (v) => m.lv(v) <= 3), "Prune which of your opponent's Lv3 or lower characters?")
    if (t != null) yield* m.prune(t, s)
  }, (m, s, p) => battle(m, p).some((v) => tr(m, v, 'Human')))],
  'SP01-013': [A((m, s, p) => { const k = field(m, p).filter((u) => m.lv(u) === 6).length; return k ? battle(m, p).map((u): App => ({ to: u, flag: 'lessReduce', v: 500 * k })) : [] })],
  'SP01-014': [T((m, e, s) => e.t === 'retreat' && e.uid === s && e.why === 'follow' && {}, function* (m, s, p) {
    if (!m.spots(p, 'base').length) return
    const u = yield* one(m, p, s, [...ret(m, p), ...voidOf(m, p)].filter((v) => v !== s && m.def(v).lv <= 3 && tr(m, v, 'Web')), 'Place which Web character into your BASE?', false, true)
    if (u != null && !m.uniqueBlocks(p, u)) yield* m.place(u, 'base', p, 'effect', false, s)
  })],
  'SP01-015': [
    T((m, e, s) => e.t === 'attack' && m.where(s) === 'att' && e.uid === m.s.cs[s].host && {}, function* (m, s, p) { yield* m.pruneDeck(p, 1, false, s); yield* m.pruneDeck(o(p), 1, false, s) }, { may: true }),
    T((m, e, s) => e.t === 'enter' && e.uid === s && e.by != null && e.by !== s && tr(m, e.by, 'Web') && {}, function* (m, s, p) { yield* m.pruneDeck(p, 3, false, s); yield* m.pruneDeck(o(p), 3, false, s) }, { may: true }),
  ],
  'SP01-016': [T((m, e, s, p) => intoBase(m, e, p) && {}, function* (m, s, p) {
    yield* m.mod(s, s, 'r', 1)
    const u = yield* one(m, p, s, field(m, o(p)), "Choose your opponent's character: Power-500 this turn.")
    if (u != null) yield* m.mod(s, u, 'power', -500)
  })],
})
void attack; void upTo

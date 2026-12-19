// Card effects for BP01 (Booster Pack 1) that the text reader cannot read on its own.
import {
  A, NO, R, SL, T, add, anyOf, arrange, at, attachFromHand, attachSelf, attack, attacked, base, battle, battleMove, bbMoved, bottomOne, call, canPlace, changeTarget,
  col, dig, discardN, enter, field, fromBattle, fromField, hand, handOne, hasAuto, hasTrig, hostAura, lostFight, lvOf, modOne, myEnd, myStart, nm, o, one, oppStart, otherTargets,
  placeInto, placeOne, pruneOne, pwOf, ret, retreatFromField, retreatOne, success, sum, toBottomInOrder, tr, upTo, voidOf, where, win, wings, anyEnd, discardedByEffect, weaknessAttacked,
  type App, type MHR, type Side, type Slot, type Stat,
} from './fx-kit.js'

add({
  'BP01-001': [T(call, function* (m, s, p, c) { yield* pruneOne(m, p, s, where(field(m, o(p)), (u) => m.lv(u) <= (c.paid ?? 0))) })],
  'BP01-003': [T(myEnd, function* (m, s, p) { yield* modOne(m, p, s, battle(m, o(p)), 'power', -m.power(s)) }, { if: (m, s) => m.s.cs[s].atk !== m.s.turnNo })],
  'BP01-004': [A((m, s, p) => {
    if (!field(m, p).every((u) => col(m, u, 'Red'))) return []
    const x = battle(m, o(p)).length
    return [{ to: s, stat: 'lv', n: x }, { to: s, stat: 'power', n: x * 1000 }]
  })],
  'BP01-006': [A((m, s, p) => (m.P(p).hand.length % 2 === 1 ? [{ to: s, stat: 'r', n: 2 }] : [{ to: s, stat: 'power', n: 5500 }]))],
  'BP01-007': [T((m, e, s) => e.t === 'void' && e.uid === s && e.from === 'retreat' && {}, function* (m, s, p) {
    const d = yield* discardN(m, p, s, 2)
    if (d.length < 2) return
    yield* placeInto(m, p, s, s, 'field')
    const f = at(m, o(p), 'front')
    if (f != null) yield* m.mod(s, f, 'power', -1000)
  }, { may: true, if: (m, s, p) => m.P(p).hand.length >= 2 })],
  'BP01-008': [T(enter, function* (m, s) {
    for (const q of [0, 1] as Side[]) for (const u of m.attached(q)) yield* m.prune(u, s)
  }, { may: true, if: (m) => m.attached(0).length + m.attached(1).length > 0 })],
  'BP01-009': [R(function* (m, s, p) {
    const u = yield* pruneOne(m, p, s, where(ret(m, p), (v) => col(m, v, 'Red') && m.def(v).lv >= 5))
    if (u != null) yield* modOne(m, p, s, battle(m, o(p)), 'power', -1000)
  }, (m, s, p) => m.P(p).base.length === 0 && ret(m, p).some((v) => col(m, v, 'Red') && m.def(v).lv >= 5))],
  'BP01-010': [
    attachFromHand((m, u) => m.lv(u) >= 4 && tr(m, u, 'Machine')),
    R(function* (m, s, p) {
      const u = yield* m.pick(p, 'Show 1 of your set cards in BASE.', m.setCards(p), false)
      if (u == null) return
      m.reveal([u], p)
      if (m.def(u).lv === 1 && tr(m, u, 'Machine')) yield* m.toHand(u, s)
    }, (m, s, p) => m.setCards(p).length > 0),
  ],
  'BP01-011': [T(call, function* (m, s, p) { if (m.draw(p, 1)) m.extraAttack(s, true) })],
  'BP01-012': [T(call, function* (m, s, p) { yield* m.setTop(p, 2, s) }, { may: true, if: (m, s, p) => base(m, p).some((u) => col(m, u, 'Red')) })],
  'BP01-013': [T(call, function* (m, s, p) {
    if (m.P(o(p)).base.length >= 6) return
    const u = yield* one(m, p, s, where(battle(m, o(p)), (v) => tr(m, v, 'Human') && m.power(v) >= 5000), 'Move which character to its BASE?')
    if (u != null && (yield* m.moveTo(u, 'base', s))) yield* m.cover(u, s)
  })],
  'BP01-014': [T(call, function* (m, s, p) { yield* retreatOne(m, p, s, where(battle(m, o(p)), (u) => m.lv(u) <= 3)) }, { may: true, if: (m, s, p) => field(m, p).some((u) => u !== s && nm(m, u, 'Ultron')) && battle(m, o(p)).some((u) => m.lv(u) <= 3) })],
  'BP01-015': [T(call, function* (m, s, p) { yield* pruneOne(m, p, s, where(battle(m, o(p)), (u) => m.power(u) <= 4000)) }, { may: true, if: (m, s, p) => battle(m, o(p)).some((u) => m.power(u) <= 4000) })],
  'BP01-019': [T(attack, function* (m, s, p) { if ((yield* m.mill(p, 1, s)).length) yield* m.mod(s, s, 'power', 2000) }, { may: true })],
  'BP01-021': [T(call, function* (m, s, p) { yield* dig(m, p, s, 3, (u) => tr(m, u, 'Human')) })],
  'BP01-022': [T(call, function* (m, s, p) { yield* retreatOne(m, p, s, where(field(m, o(p)), (u) => m.lv(u) <= 3 && hasAuto(m, u))) }, { may: true, if: (m, s, p) => field(m, p).some((u) => u !== s && tr(m, u, 'Avengers')) && field(m, o(p)).some((u) => m.lv(u) <= 3 && hasAuto(m, u)) })],
  'BP01-023': [attachSelf(), hostAura((m, h) => [{ to: h, stat: 'power', n: 1000 }])],
  'BP01-024': [A((m, s, p) => where(battle(m, p), (u) => nm(m, u, 'Iron Man')).map((u) => ({ to: u, stat: 'r', set: 2 })))],
  'BP01-027': [A((m, s, p) => {
    const w = wings(m, p)
    const f = at(m, o(p), 'front')
    return w.length === 2 && m.def(w[0]).lv === m.def(w[1]).lv && f != null ? [{ to: f, stat: 'power', n: -1000 }] : []
  })],
  'BP01-028': [
    R(function* (m, s, p) { yield* m.place(s, 'base', o(p), 'effect', false, s) }, (m, s, p) => base(m, o(p)).length > 0 && m.P(o(p)).base.length < 6),
    T(enter, function* (m, s, p) {
      const u = yield* one(m, o(p), s, where(base(m, p), (v) => m.lv(v) <= 3), `Choose ${m.nm(p)}'s character in BASE to retreat.`)
      if (u != null) yield* m.retreat(u, 'effect', s)
    }),
  ],
  'BP01-029': [A((m, s, p) => {
    const w = wings(m, p)
    return w.length === 2 && m.def(w[0]).lv === m.def(w[1]).lv ? w.map((u): App => ({ to: u, stat: 'r', set: 2 })) : []
  })],
  'BP01-030': [attachFromHand((m, u) => col(m, u, 'Red') && m.lv(u) === 1), hostAura((m, h) => [{ to: h, stat: 'lv', set: 6 }])],
  'BP01-031': [A((m, s, p) => where(wings(m, p), (u) => tr(m, u, 'Machine')).flatMap((u): App[] => [{ to: u, stat: 'power', n: 1000 }, ...(nm(m, u, 'Ultron') ? [{ to: u, stat: 'r' as Stat, n: 1 }] : [])]))],
  'BP01-032': [T((m, e, s, p) => e.t === 'bothLose' && m.ctl(e.uid!) === p && col(m, e.uid!, 'Yellow') && { that: e.uid }, function* (m, s, p) {
    if (yield* placeInto(m, p, s, s, 'battle')) yield* modOne(m, p, s, battle(m, o(p)), 'power', -1000)
  }, { may: true, if: (m, s, p) => canPlace(m, p, 'battle') && !m.uniqueBlocks(p, s) })],
  'BP01-034': [T(call, function* (m, s, p) { yield* dig(m, p, s, 3, (u) => tr(m, u, 'Machine')) })],
  'BP01-035': [attachSelf(), T((m, e, s) => e.t === 'attach' && e.uid === s && m.inBattle(e.host!) && { that: e.host }, function* (m, s, p, c) { yield* battleMove(m, p, s, c.that!) })],
  'BP01-036': [A((m, s, p) => [{ to: s, stat: 'power', n: 1000 * where(battle(m, p), (u) => u !== s && col(m, u, 'Yellow')).length }])],
  'BP01-037': [T(call, function* (m, s, p) { yield* placeOne(m, p, s, where(ret(m, p), (u) => m.def(u).lv <= 2 && nm(m, u, 'Ultron')), 'field') }, { may: true, if: (m, s, p) => canPlace(m, p, 'field') && ret(m, p).some((u) => m.def(u).lv <= 2 && nm(m, u, 'Ultron')) })],
  'BP01-038': [T(oppStart, function* (m, s, p) {
    const f = at(m, p, 'front')
    if (f == null || f === s) return
    if (yield* m.swap(s, f, s)) yield* m.mod(s, s, 'power', 2500)
  }, { may: true, if: (m, s, p) => { const f = at(m, p, 'front'); return f != null && f !== s && col(m, f, 'Yellow') && !nm(m, f, 'Wasp') } })],
  'BP01-039': [R(function* (m, s, p) { yield* placeInto(m, p, s, s, 'battle') }, (m, s, p) => where(battle(m, p), (u) => col(m, u, 'Yellow')).length >= 3 && canPlace(m, p, 'battle') && !m.uniqueBlocks(p, s))],
  'BP01-040': [R(function* (m, s, p) {
    const names = new Set<string>()
    const out: number[] = []
    for (let i = 0; i < 3; i++) {
      const pool = where(ret(m, p), (u) => tr(m, u, 'Machine') && !names.has(m.name(u)))
      const u = yield* m.pick(p, `Prune a 【Machine】 character from RETREAT (${i + 1} of 3, all with different names).`, pool, false)
      if (u == null) break
      names.add(m.name(u)); out.push(u)
    }
    if (out.length < 3) return
    for (const u of out) yield* m.prune(u, s)
    yield* placeInto(m, p, s, s, 'field')
  }, (m, s, p) => new Set(where(ret(m, p), (u) => tr(m, u, 'Machine')).map((u) => m.name(u))).size >= 3 && canPlace(m, p, 'field') && !m.uniqueBlocks(p, s))],
  'BP01-041': [T(success, function* (m, s, p) { if (m.draw(p, 1)) yield* discardN(m, p, s, 1) })],
  'BP01-042': [T(call, function* (m, s, p) { yield* placeOne(m, p, s, where(ret(m, p), (u) => col(m, u, 'Yellow') && m.def(u).lv <= 2), 'battle') })],
  'BP01-043': [T(call, function* (m, s, p) {
    const u = yield* retreatOne(m, p, s, where(field(m, p), (v) => nm(m, v, 'Ultron')))
    if (u == null) return
    m.draw(p, 1)
    yield* placeOne(m, p, s, where(hand(m, p), (v) => m.lv(v) <= 3 && tr(m, v, 'Machine')), 'field', true)
  })],
  'BP01-044': [T((m, e, s, p) => e.t === 'enter' && m.ctl(e.uid!) !== p && m.s.turn === p && { that: e.uid }, function* (m, s, p) {
    if (!(yield* m.retreat(s, 'effect', s))) return
    const f = at(m, p, 'front')
    if (f == null) return
    const u = yield* one(m, p, s, where(field(m, p), (v) => v !== f && m.lv(v) <= 4 && nm(m, v, 'Iron Man')), 'Swap which character with your FRONT?', true, true)
    if (u != null) yield* m.swap(u, f, s)
  }, { may: true })],
  'BP01-045': [T((m, e, s) => e.t === 'stat' && e.uid === s && e.stat === 'power' && (e.n ?? 0) > 0 && { x: e.n }, function* (m, s, p, c) {
    yield* modOne(m, p, s, where(battle(m, p), (u) => u !== s && tr(m, u, 'Machine')), 'power', c.x ?? 0)
  })],
  'BP01-046': [A((m, s, p) => [{ to: s, stat: 'lv', n: -where(field(m, p), (u) => tr(m, u, 'Avengers')).length }])],
  'BP01-047': [R(function* (m, s, p) {
    const u = yield* one(m, p, s, where(m.attached(p), (v) => nm(m, v, 'Hulk Buster')), 'Which attached card goes into BATTLE?', false, true)
    if (u == null) return
    const z = yield* m.chooseSpot(p, u, 'battle')
    if (z && (yield* m.detach(u, z, s))) yield* m.mod(s, u, 'power', 1000)
  }, (m, s, p) => canPlace(m, p, 'battle') && m.attached(p).some((v) => nm(m, v, 'Hulk Buster')))],
  'BP01-048': [R(function* (m, s, p) { const t = m.top(p, 3); if (t.length) { m.say(`${m.nm(p)} looks at the top ${t.length} cards of their deck.`); yield* arrange(m, p, t, 3) } }, (m, s, p) => m.P(p).deck.length > 0)],
  'BP01-049': [A((m, s, p) => (m.s.turn === p ? [{ to: s, flag: 'dist:back', v: 1 }] : []))],
  'BP01-050': [T(call, function* (m, s, p) {
    const u = yield* one(m, p, s, field(m, o(p)), "Choose your opponent's character that cannot move this turn.")
    if (u != null) m.flag(u, 'noMove')
  })],
  'BP01-052': [T((m, e, s, p) => e.t === 'enter' && m.ctl(e.uid!) === p && m.lv(e.uid!) >= 4 && tr(m, e.uid!, 'Machine') && {}, function* (m, s, p) {
    yield* placeInto(m, p, s, s, 'field')
  }, { may: true, if: (m, s, p) => !field(m, p).some((u) => nm(m, u, 'Hulk Buster')) && canPlace(m, p, 'field') })],
  'BP01-054': [T(call, function* (m, s, p) {
    const d = yield* discardN(m, p, s, 1, (u) => tr(m, u, 'Machine'))
    if (d.length) yield* handOne(m, p, s, where(ret(m, p), (u) => m.def(u).lv >= 4 && (nm(m, u, 'Ultron') || tr(m, u, 'Ultron'))))
  }, { may: true, if: (m, s, p) => hand(m, p).some((u) => tr(m, u, 'Machine')) })],
  'BP01-055': [A((m, s, p) => { const f = at(m, o(p), 'front'); return f == null ? [] : [{ to: s, stat: 'r', n: Math.floor(m.power(f) / 3000) }] })],
  'BP01-057': [T(call, function* (m, s, p) { yield* placeOne(m, p, s, where(ret(m, p), (u) => m.def(u).lv === 1 && tr(m, u, 'Machine')), 'base') })],
  'BP01-058': [A((m, s, p) => (sum(battle(m, o(p)).map((u) => m.range(u))) >= 3 ? [{ to: s, stat: 'power', n: 3500 }] : []))],
  'BP01-061': [R(function* (m, s, p) {
    for (let i = 0; i < 2; i++) {
      const u = yield* m.pick(p, `Retreat a set card from your BASE (${i + 1} of 2).`, m.setCards(p), false)
      if (u == null) return
      yield* m.retreat(u, 'effect', s)
    }
    const b = yield* one(m, p, s, where(battle(m, p), (u) => col(m, u, 'Blue') && m.lv(u) >= 4 && m.name(u) !== m.name(s)), 'Swap this card with which character?', false, true)
    if (b != null) yield* m.swap(s, b, s)
  }, (m, s, p) => m.setCards(p).length >= 2 && battle(m, p).some((u) => col(m, u, 'Blue') && m.lv(u) >= 4 && m.name(u) !== m.name(s)))],
  'BP01-062': [
    R(function* (m, s, p) { if (yield* m.bbMove(p, s, true, s)) yield* modOne(m, p, s, battle(m, p), 'power', 1000) }, (m, s, p) => (m.inBattle(s) ? m.P(p).base.length < 6 : SL.some((z) => at(m, p, z) == null)) && !m.hasFlag(s, 'noMove')),
    A((m, s) => [{ to: s, flag: 'shieldLv', v: 4 }]),
  ],
  'BP01-063': [T((m, e, s, p) => e.t === 'stat' && e.stat === 'power' && (e.n ?? 0) < 0 && m.ctl(e.uid!) === p && m.isOnField(e.uid!) && {}, function* (m, s, p) {
    if (yield* m.prune(s, s)) yield* pruneOne(m, p, s, where(battle(m, o(p)), (u) => m.power(u) <= 3500))
  }, { may: true })],
  'BP01-064': [A((m, s, p) => (m.s.phase === 'battle' && battle(m, p).some((u) => u !== s && col(m, u, 'Blue')) ? [{ to: s, stat: 'power', n: 2500 }] : []))],
  'BP01-065': [T(lostFight, function* (m, s, p) { yield* m.setTop(p, 2, s) })],
  'BP01-066': [T((m, e, s, p) => e.t === 'retreat' && e.fromP === p && fromBattle(e) && !e.down && (e.why === 'fight' || (e.why === 'effect' && e.byP === o(p))) && m.def(e.uid!).lv <= 4 && tr(m, e.uid!, 'Human') && { that: e.uid }, function* (m, s, p, c) {
    if ((yield* m.prune(s, s)) && m.where(c.that!) === 'retreat') yield* placeInto(m, p, s, c.that!, 'field')
  }, { may: true })],
  'BP01-067': [T((m, e, s, p) => e.t === 'attack' && m.ctl(e.uid!) !== p && {}, function* (m, s, p) { yield* changeTarget(m, p) }, { may: true, if: (m) => otherTargets(m).length > 0 })],
  'BP01-068': [T(lostFight, function* (m, s, p, c) { if (c.that != null && m.onField(c.that)) yield* m.retreat(c.that, 'effect', s) }, { if: (m, s, p, c) => c.that != null && tr(m, c.that, 'Human') })],
  'BP01-069': [R(function* (m, s, p) {
    const pairs = (b: number) => where(hand(m, p), (h) => m.lv(h) === m.lv(b) + 1)
    const b = yield* one(m, p, s, where(battle(m, p), (u) => u !== s && pairs(u).length > 0), 'Swap which character in BATTLE?', false, false)
    if (b == null) return
    const h = yield* m.pick(p, `Choose a character in HAND with Lv${m.lv(b) + 1}.`, pairs(b), false, (u) => m.def(u).power)
    if (h == null) return
    if (yield* m.swap(h, b, s)) { m.draw(p, 1); if (m.isOnField(s)) yield* m.toDeck(s, true, s) }
  }, (m, s, p) => battle(m, p).some((b) => b !== s && hand(m, p).some((h) => m.lv(h) === m.lv(b) + 1)))],
  'BP01-070': [T((m, e, s, p) => e.t === 'enter' && m.ctl(e.uid!) === p && col(m, e.uid!, 'Blue') && {}, function* (m, s, p) { yield* m.setTop(p, 1, s) }, { may: true, if: (m, s, p) => m.P(p).base.length < 6 && m.P(p).deck.length > 0 })],
  'BP01-072': [T((m, e, s, p) => e.t === 'attack' && m.ctl(e.uid!) !== p && e.target == null && {}, function* (m, s, p) {
    if (!(yield* m.prune(s, s))) return
    yield* bottomOne(m, p, s, where(ret(m, p), (v) => !nm(m, v, 'Invisible Woman')))
    yield* modOne(m, p, s, battle(m, o(p)), 'r', -2)
  }, { may: true })],
  'BP01-073': [T((m, e, s, p) => e.t === 'deck' && e.bottom === true && m.own(e.uid!) === p && e.byP === p && e.why !== 'follow' && {}, function* (m, s, p) {
    yield* m.mod(s, s, 'r', 1)
    yield* m.mod(s, s, 'power', 1000 * where([...field(m, p), ...m.attached(p)], (u) => tr(m, u, 'Fantastic Four')).length)
  })],
  'BP01-074': [R(function* (m, s, p) {
    if (m.P(p).hand.length === 4) yield* placeOne(m, p, s, where(hand(m, p), (u) => m.lv(u) === 4), 'field')
    else yield* bottomOne(m, p, s, ret(m, p))
  }, (m, s, p) => (m.P(p).hand.length === 4 ? hand(m, p).some((u) => m.lv(u) === 4) && canPlace(m, p, 'field') : ret(m, p).length > 0))],
  'BP01-075': [A((m, s, p) => where(hand(m, p), (u) => tr(m, u, 'Fantastic Four')).map((u): App => ({ to: u, stat: 'lv', n: -1 })))],
  'BP01-076': [A((m, s, p) => [{ to: s, stat: 'power', n: 1000 * where(ret(m, p), (u) => nm(m, u, 'Loki')).length }])],
  'BP01-078': [T(lostFight, function* (m, s, p) {
    const t = m.top(p, 1)[0]
    if (t == null) return
    m.reveal([t], p)
    if (col(m, t, 'Blue') && m.def(t).lv === 4 && m.P(p).base.length < 6 && !m.uniqueBlocks(p, t)) yield* m.place(t, 'base', p, 'effect', false, s)
    else yield* m.retreat(t, 'mill', s)
  }, { may: true })],
  'BP01-079': [A((m, s, p) => { const b = at(m, p, 'back'); return b != null && field(m, o(p)).some((u) => m.power(u) >= 5000) ? [{ to: b, stat: 'r', n: 1 }] : [] })],
  'BP01-080': [T((m, e, s, p) => e.t === 'attack' && m.ctl(e.uid!) !== p && m.lv(e.uid!) === 3 && { that: e.uid }, function* (m, s, p, c) {
    if ((yield* m.prune(s, s)) && m.onField(c.that!)) yield* m.retreat(c.that!, 'effect', s)
  }, { may: true, if: (m, s, p) => sum(battle(m, p).map((u) => m.lv(u))) < sum(battle(m, o(p)).map((u) => m.lv(u))) })],
  'BP01-081': [
    T((m, e, s, p) => e.t === 'attacked' && m.ctl(e.uid!) === p && col(m, e.uid!, 'Blue') && e.other != null && { that: e.other }, function* (m, s, p, c) {
      if (c.that != null && m.inBattle(c.that)) yield* m.attach(s, c.that, s)
    }, { may: true, if: (m, s, p, c) => c.that != null && m.inBattle(c.that) && m.targetable([c.that], s).length > 0 }),
    hostAura((m, h) => [{ to: h, stat: 'r', set: 1 }]),
  ],
  'BP01-082': [A((m, s, p) => { const f = at(m, o(p), 'front'); return f != null && tr(m, f, 'Human') ? [{ to: f, stat: 'power', n: -500 }] : [] })],
  'BP01-084': [A((m, s, p) => { const f = at(m, p, 'front'); return f != null && battle(m, p).length === battle(m, o(p)).length ? [{ to: f, stat: 'r', n: 1 }] : [] })],
  'BP01-086': [A((m, s, p) => { const f = at(m, p, 'front'); return f != null && tr(m, f, 'Human') ? [{ to: f, stat: 'power', n: 500 }] : [] })],
  'BP01-088': [A((m, s, p) => (battle(m, o(p)).some((u) => m.power(u) >= 5000) ? [{ to: s, stat: 'r', n: 3 }] : []))],
  'BP01-089': [A((m, s, p) => { const six = where(battle(m, o(p)), (u) => m.lv(u) === 6); return six.length === 1 ? [{ to: s, stat: 'r', n: 1 }, { to: six[0], stat: 'r', n: -1 }] : [] })],
  'BP01-090': [R(function* (m, s, p) {
    if (!(yield* m.prune(s, s))) return
    m.playerFlag(p, 'skipBattle')
    yield* modOne(m, p, s, battle(m, o(p)), 'power', -sum(battle(m, p).map((u) => m.power(u))))
  })],
  'BP01-091': [T((m, e, s, p) => e.t === 'set' && e.p === o(p) && {}, function* (m, s, p) {
    if (!(yield* discardN(m, p, s, 1)).length) return
    for (let i = 0; i < 2; i++) {
      const u = yield* one(m, p, s, m.setCards(o(p)), "Retreat your opponent's set card in BASE.")
      if (u == null) break
      yield* m.retreat(u, 'effect', s)
    }
  }, { may: true, if: (m, s, p) => field(m, p).every((u) => col(m, u, 'Green')) && m.P(p).hand.length > 0 })],
  'BP01-092': [T(retreatFromField, function* (m, s, p) {
    if (!(yield* m.prune(s, s))) return
    if (m.P(p).base.length < 4) return
    yield* placeOne(m, p, s, where(hand(m, p), (u) => tr(m, u, 'Avengers')), 'base', true)
  })],
  'BP01-093': [T(attack, function* (m, s, p) {
    const pool = where(wings(m, p), (u) => u !== s && m.power(u) <= 4000 && m.s.cs[u].atk !== m.s.turnNo)
    const u = yield* one(m, p, s, pool, 'Choose the character in WING that lends its Power.', false, true)
    if (u == null) return
    if (yield* m.mod(s, s, 'power', m.power(u))) m.flag(u, 'noAttack')
  }, { if: (m, s, p) => wings(m, p).some((u) => u !== s && m.power(u) <= 4000 && m.s.cs[u].atk !== m.s.turnNo) })],
  'BP01-094': [T(myEnd, function* (m, s, p) {
    const x = where(battle(m, p), (u) => m.s.cs[u].atk !== m.s.turnNo).length
    const chars = where(field(m, o(p)), (u) => m.lv(u) === x)
    const sets = m.setCards(o(p))
    const opts = [{ t: 'char', label: `Retreat 1 character with Lv${x}`, w: 1 }, { t: 'sets', label: `Retreat ${x} set card${x === 1 ? '' : 's'}`, w: 1 }, { t: 'no', label: "Don't", w: 0.2 }]
      .filter((x0) => (x0.t === 'char' ? chars.length > 0 : x0.t === 'sets' ? x > 0 && sets.length >= x : true))
    if (opts.length === 1) return
    const c = yield* m.ask(p, 'pick', `${m.name(s)}: X is ${x}.`, opts)
    if (c.t === 'char') yield* retreatOne(m, p, s, chars)
    else if (c.t === 'sets') for (let i = 0; i < x; i++) { const u = yield* one(m, p, s, m.setCards(o(p)), "Retreat your opponent's set card."); if (u == null) break; yield* m.retreat(u, 'effect', s) }
  })],
  'BP01-096': [R(function* (m, s, p) {
    const pool = where(battle(m, p), (u) => u !== s && nm(m, u, 'Captain America'))
    if (!(yield* discardN(m, p, s, 1)).length) return
    const u = yield* one(m, p, s, pool, 'Swap this card with which character?', false, true)
    if (u != null) yield* m.swap(s, u, s)
  }, (m, s, p) => battle(m, p).some((u) => u !== s && nm(m, u, 'Captain America')) && m.P(p).hand.length > 0)],
  'BP01-097': [A((m, s, p) => { const f = at(m, p, 'front'); return f != null ? [{ to: f, stat: 'r', set: 3 }] : [] })],
  'BP01-098': [
    T(discardedByEffect, function* (m, s, p) {
      const h = yield* one(m, p, s, field(m, o(p)), "Attach this card to which of your opponent's characters?")
      if (h != null && (yield* m.attach(s, h, s))) for (const a of m.attOf(h).filter((u) => u !== s)) yield* m.retreat(a, 'effect', s)
    }, { may: true, if: (m, s, p) => field(m, o(p)).length > 0 }),
    hostAura((m, h) => [{ to: h, flag: 'onlyLv', v: 6 }]),
  ],
  'BP01-099': [T((m, e, s, p) => e.t === 'enter' && m.ctl(e.uid!) === o(p) && m.lv(e.uid!) >= 4 && {}, function* (m, s, p) {
    if ((yield* discardN(m, p, s, 2)).length < 2) return
    const u = yield* one(m, p, s, field(m, o(p)), "Prune which of your opponent's characters?")
    yield* m.prune(s, s)
    if (u != null) yield* m.prune(u, s)
  }, { may: true, if: (m, s, p) => m.P(p).hand.length >= 2 })],
  'BP01-101': [T(weaknessAttacked, function* (m, s, p) {
    const sets = yield* upTo(m, p, s, m.setCards(p), 3, 'Retreat up to 3 of your set cards.', 1, false)
    let x = 0
    for (const u of sets) if (yield* m.retreat(u, 'effect', s)) x++
    if (!x) return
    yield* placeOne(m, p, s, where(hand(m, p), (u) => m.def(u).lv === x), 'battle', true)
  }, { may: true, if: (m, s, p) => m.setCards(p).length > 0 })],
  'BP01-103': [T(bbMoved, function* (m, s, p) { const f = at(m, o(p), 'front'); if (f != null) yield* m.moveTo(f, 'back', s) }, { may: true, if: (m, s, p) => at(m, o(p), 'front') != null && at(m, o(p), 'back') == null })],
  'BP01-104': [
    T(discardedByEffect, function* (m, s, p) {
      const mine = where(battle(m, p), (u) => battle(m, o(p)).some((v) => m.lv(v) === m.lv(u)))
      const a = yield* one(m, p, s, mine, 'Choose your character to return to the top of your deck.', false, false)
      if (a == null) return
      const b = yield* one(m, p, s, where(battle(m, o(p)), (v) => m.lv(v) === m.lv(a)), "Choose your opponent's character with the same Lv.")
      if (b == null) return
      yield* m.toDeck(a, false, s)
      yield* m.toDeck(b, false, s)
    }, { may: true, if: (m, s, p) => battle(m, p).some((u) => battle(m, o(p)).some((v) => m.lv(v) === m.lv(u))) }),
    R(function* (m, s, p) { yield* bottomOne(m, p, s, ret(m, p)) }, (m, s, p) => ret(m, p).length > 0),
  ],
  'BP01-105': [T((m, e, s, p) => e.t === 'attack' && m.ctl(e.uid!) === p && e.target != null && m.power(e.target) >= 5000 && { that: e.uid }, function* (m, s, p, c) { if (m.inBattle(c.that!)) yield* m.mod(s, c.that!, 'power', 1000) })],
  'BP01-106': [T(call, function* (m, s, p) { if ((yield* discardN(m, p, s, 1, (u) => col(m, u, 'Green'))).length) m.draw(p, 2) }, { may: true, if: (m, s, p) => hand(m, p).some((u) => col(m, u, 'Green')) })],
  'BP01-107': [
    A((m, s, p) => (battle(m, p).some((u) => col(m, u, 'Green') && m.power(u) >= 4000) ? where(battle(m, o(p)), (u) => m.lv(u) <= 4).map((u): App => ({ to: u, stat: 'power', n: -500 })) : [])),
    T(discardedByEffect, function* (m, s, p) { if (m.spots(p, 'base').length) yield* m.place(s, 'base', p, 'effect', true, s) }, { may: true, if: (m, s, p) => m.spots(p, 'base').length > 0 }),
  ],
  'BP01-109': [T(enter, function* (m, s, p) {
    const q = o(p)
    if (!m.P(q).hand.length || m.P(q).base.length >= 6) return
    const u = yield* m.pick(q, 'Place 1 of your cards from HAND face down into your BASE.', hand(m, q), false, (v) => 10 - m.def(v).lv)
    if (u != null) yield* m.place(u, 'base', q, 'effect', true, s)
  })],
  'BP01-110': [A((m, s, p) => (battle(m, p).length === 0 ? [{ to: s, stat: 'lv', set: 5 }] : []))],
  'BP01-112': [T(enter, function* (m, s, p) { const u = yield* one(m, p, s, m.setCards(o(p)), "Retreat your opponent's set card."); if (u != null) yield* m.retreat(u, 'effect', s) })],
  'BP01-113': [T((m, e, s, p) => e.t === 'attack' && m.ctl(e.uid!) === o(p) && m.slotOf(e.uid!) === 'back' && {}, function* (m, s, p) { yield* m.bbMove(p, s, true, s) }, { may: true })],
  'BP01-116': [T((m, e, s, p) => e.t === 'attack' && m.ctl(e.uid!) === o(p) && (m.slotOf(e.uid!) === 'wing1' || m.slotOf(e.uid!) === 'wing2') && {}, function* (m, s, p) {
    const u = yield* one(m, p, s, where(battle(m, p), (v) => !m.hasFlag(v, 'noMove')), 'Move which character to your BASE?', false, true)
    if (u != null && (yield* m.moveTo(u, 'base', s))) yield* m.bbMove(p, s, true, s)
  }, { may: true, if: (m, s, p) => m.spots(p, 'base').length > 0 && battle(m, p).length > 0 })],
  'BP01-117': [A((m, s, p) => { const f = at(m, o(p), 'front'); const mine = at(m, p, 'front'); return f != null && mine != null && m.def(f).color !== m.def(s).color ? [{ to: mine, stat: 'r', n: 1 }] : [] })],
  'BP01-119': [T(discardedByEffect, function* (m, s, p) {
    const u = yield* one(m, p, s, where(field(m, p), (v) => m.lv(v) === 6), 'Swap this card with which Lv6 character?', false, false)
    if (u != null) yield* m.swap(s, u, s)
  }, { may: true, if: (m, s, p) => field(m, p).some((v) => m.lv(v) === 6) })],
  'BP01-120': [T(retreatFromField, function* (m, s, p) {
    if (!(yield* m.prune(s, s))) return
    const u = yield* one(m, p, s, where(voidOf(m, p), (v) => m.def(v).lv === 3 && !nm(m, v, 'Ant-Man')), 'Move which character from VOID to the top of your deck?', false, true)
    if (u != null) yield* m.toDeck(u, false, s)
  })],
})


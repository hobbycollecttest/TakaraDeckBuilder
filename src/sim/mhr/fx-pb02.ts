// Card effects for PB02 (Premium Booster 2) that the text reader cannot read on its own.
import { A, R, SL, T, add, at, attack, battle, call, canPlace, col, enter, field, hand, nm, o, one, placeInto, ret, sum, tr, where, type App, type MHR, type Side } from './fx-kit.js'

const gotg = (m: MHR, u: number) => tr(m, u, 'GOTG')
/** "You prune 1 of your characters in RETREAT" as a cost inside an effect. */
function* pruneRet(m: MHR, p: Side, s: number, f?: (u: number) => boolean) {
  const u = yield* one(m, p, s, where(ret(m, p), f), 'Prune which of your characters in RETREAT?', false, false)
  return u != null && (yield* m.prune(u, s)) ? u : null
}

add({
  'PB02-004': [null, R(function* (m, s, p) { yield* placeInto(m, p, s, s, 'battle') }, (m, s, p) => sum(battle(m, p).map((u) => m.power(u))) === 6500 && SL.some((z) => at(m, p, z) == null) && !m.uniqueBlocks(p, s))],
  'PB02-005': [A((m, s, p) => { const f = at(m, p, 'front'); return f != null && gotg(m, f) ? [{ to: f, kw: 'AIR STRIKE' }] : [] })],
  'PB02-006': [R(function* (m, s, p) {
    const t = m.top(p, 1)[0]
    if (t == null) return
    m.reveal([t], p)
    if (m.def(t).lv === 2 && gotg(m, t)) yield* m.toHand(t, s)
    else yield* m.retreat(t, 'mill', s)
  }, (m, s, p) => m.P(p).deck.length > 0)],
  'PB02-007': [
    A((m, s) => [{ to: s, flag: 'noMove' }]),
    A((m, s, p) => { const b = at(m, o(p), 'back'); return b != null && battle(m, p).some((u) => u !== s && gotg(m, u)) ? [{ to: b, flag: 'noAttack' }, { to: b, flag: 'noMove' }] : [] }),
  ],
  'PB02-008': [T(enter, function* (m, s, p) {
    const milled = yield* m.mill(p, 3, s)
    if (!milled.length) return
    const u = yield* one(m, p, s, where(ret(m, p), (v) => gotg(m, v) && m.def(v).name !== m.def(s).name), 'Move which GOTG character with a different name to your HAND?', false, true)
    if (u != null) yield* m.toHand(u, s)
  }, { may: true, if: (m, s, p) => m.P(p).deck.length > 0 })],
  'PB02-009': [T(enter, function* (m, s, p) {
    const u = yield* one(m, p, s, ret(m, o(p)), "Prune which of your opponent's characters in RETREAT?", false)
    if (u == null) return
    const x = m.def(u).power
    if (!(yield* m.prune(u, s))) return
    const t = yield* one(m, p, s, battle(m, o(p)), `Choose your opponent's character: Power-${x}.`)
    if (t != null) yield* m.mod(s, t, 'power', -x)
  }, { may: true, if: (m, s, p) => ret(m, o(p)).length > 0 })],
  'PB02-010': [A((m, s, p) => { const f = at(m, o(p), 'front'); if (f == null) return []; return [{ to: f, stat: 'r', n: field(m, p).some((u) => nm(m, u, 'Star-Lord')) ? 1 : -1 }] })],
  'PB02-011': [T((m, e, s, p) => e.t === 'enter' && m.s.turn === p && m.ctl(e.uid!) === o(p) && {}, function* (m, s, p) {
    const pick = yield* m.choose(p, 'Prune 3 of your characters in RETREAT.', ret(m, p), 3, { min: 3, good: false })
    if (pick.length < 3) return
    let n = 0
    for (const u of pick) if (yield* m.prune(u, s)) n++
    if (n < 3) return
    const t = yield* one(m, p, s, battle(m, o(p)), "Prune which of your opponent's characters in BATTLE?")
    if (t != null) yield* m.prune(t, s)
  }, { may: true, if: (m, s, p) => m.P(p).points >= 6 && ret(m, p).length >= 3 })],
  'PB02-012': [T(attack, function* (m, s, p, c) {
    if ((yield* pruneRet(m, p, s)) == null) return
    const t = m.s.fight?.target
    if (t != null && m.onField(t)) yield* m.mod(s, t, 'power', -2000)
  }, { may: true, if: (m, s, p) => ret(m, p).length > 0 && m.s.fight?.target != null })],
  'PB02-013': [
    A((m, s, p) => { const x = ret(m, p).filter((u) => nm(m, u, 'Captain Marvel')).length; return x ? [{ to: s, stat: 'power', n: x * 1000 }] : [] }),
    R(function* (m, s, p) {
      const u = yield* one(m, p, s, where(ret(m, p), (v) => nm(m, v, 'Captain Marvel')), 'Gain the effects of which Captain Marvel in your RETREAT?', false, true)
      if (u != null) { m.gain(s, m.def(u).id); m.say(`${m.name(s)} gets the effects of ${m.name(u)} this turn.`, { t: 'buff', uid: s }) }
    }, (m, s, p) => ret(m, p).some((v) => nm(m, v, 'Captain Marvel'))),
  ],
  'PB02-014': [A((m, s, p) => { const x = m.P(p).base.length; if (!x) return []; return x <= 2 ? [{ to: s, stat: 'r', n: x }] : [{ to: s, stat: 'power', n: x * 1000 }] })],
  'PB02-015': [R(function* (m, s, p) {
    if ((yield* pruneRet(m, p, s)) == null) return
    const pool = [...field(m, p), ...field(m, o(p))]
    const u = yield* one(m, p, s, pool, 'Choose a character on the field: Lv-1 this turn.', false)
    if (u != null) yield* m.mod(s, u, 'lv', -1)
  }, (m, s, p) => ret(m, p).length > 0)],
  'PB02-016': [T(attack, function* (m, s, p) { if ((yield* pruneRet(m, p, s)) != null) m.grant(s, 'Double Attack') }, { may: true, if: (m, s, p) => ret(m, p).length > 0 })],
  'PB02-017': [T(call, function* (m, s, p) {
    if ((yield* pruneRet(m, p, s, (u) => col(m, u, 'Purple'))) == null) return
    for (const u of battle(m, o(p))) yield* m.mod(s, u, 'power', -500)
  }, { may: true, if: (m, s, p) => ret(m, p).some((u) => col(m, u, 'Purple')) })],
  'PB02-018': [R(function* (m, s, p) {
    const c = yield* pruneRet(m, p, s)
    if (c == null) return
    const sets = m.setCards(o(p))
    if (!sets.length) return
    const u = sets[Math.floor(m.rand() * sets.length)]
    const same = m.def(u).lv === m.def(c).lv
    if ((yield* m.prune(u, s)) && same) { m.moreUse(s, '0'); m.say(`${m.name(s)} can use its effect once more this turn.`, { t: 'note', p }) }
  }, (m, s, p) => ret(m, p).length > 0)],
  'PB02-019': [T(enter, function* (m, s, p) {
    if ((yield* pruneRet(m, p, s)) == null) return
    if (battle(m, p).length !== 1 || battle(m, p)[0] !== s) return
    for (const u of where(field(m, o(p)), (v) => m.lv(v) === 1)) yield* m.retreat(u, 'effect', s)
  }, { may: true, if: (m, s, p) => ret(m, p).length > 0 })],
  'PB02-020': [T(enter, function* (m, s, p) {
    const u = yield* one(m, p, s, battle(m, p), 'Choose your character: R+1 and Power+1000 this turn.', false, true)
    if (u != null) { yield* m.mod(s, u, 'r', 1); yield* m.mod(s, u, 'power', 1000) }
  }, { if: (m, s, p) => battle(m, p).length > 0 })],
  'PB02-021': [A((m, s, p) => { const f = at(m, p, 'front'); return m.s.turn !== p && f != null && tr(m, f, 'Web') ? [{ to: f, stat: 'power', n: 1000 }] : [] })],
})
void canPlace; void hand
export type { App }

// Helpers for the hand-written card effects (fx-<set>.ts files).
//
// A script supplies what a line of card text does: `on` (when it triggers), `if`, `may`, `can`, `run` or `aura`
// (a continuous effect). The line's kind, zone and once-per-turn limit come from its printed header.
// Every script follows the card's printed English text and the Comprehensive Rules V1.04.
//
// Nothing here may use engine values at load time (the engine imports this through fx.ts), only inside functions.
import type { App, Ctx, Eff, GE, Gen, MHR, Side, Slot, Stat } from './engine.js'

export type Script = Partial<Omit<Eff, 'key' | 'text' | 'line'>> & { ok?: boolean }
export type Run = (m: MHR, s: number, p: Side, c: Ctx) => Gen<unknown>
export type On = NonNullable<Eff['on']>
export type Pred = (u: number) => boolean
export type { App, Ctx, GE, Gen, MHR, Side, Slot, Stat }

const BY_NO: Record<string, (Script | null)[]> = {}
export function lookup(no: string, i: number, _text: string): Script | undefined { return BY_NO[no]?.[i] ?? undefined }
export function add(cards: Record<string, (Script | null)[]>) {
  for (const [k, v] of Object.entries(cards)) { if (BY_NO[k]) throw new Error(`Script for ${k} written twice`); BY_NO[k] = v }
}
/** A reprint whose text is the same as another card's. */
export function same(no: string, as: string) { BY_NO[no] = BY_NO[as] }
/** Every scripted card (for checks). */
export function scripted() { return BY_NO }

// ---------- small helpers ----------
export const SL: Slot[] = ['front', 'wing1', 'wing2', 'back']
export const WINGS: Slot[] = ['wing1', 'wing2']
export const o = (p: Side) => (1 - p) as Side
export const T = (on: On, run: Run, x: Script = {}): Script => ({ on, run, ...x })
export const A = (aura: (m: MHR, s: number, p: Side) => App[], x: Script = {}): Script => ({ aura, ...x })
export const R = (run: Run, can?: (m: MHR, s: number, p: Side) => boolean, x: Script = {}): Script => ({ run, can, ...x })
/** A line the simulator cannot carry out exactly; the board marks it. */
export const NO: Script = { ok: false }

export const nm = (m: MHR, u: number, s: string) => m.name(u).includes(s)
export const tr = (m: MHR, u: number, t: string) => m.def(u).trait.split('/').includes(t)
export const col = (m: MHR, u: number, c: string) => m.def(u).color === c
export const battle = (m: MHR, p: Side) => m.battle(p).map((c) => c.uid)
export const base = (m: MHR, p: Side) => m.P(p).base.filter((u) => !m.s.cs[u].down)
/** Face-up characters in BATTLE and BASE. */
export const field = (m: MHR, p: Side) => m.chars(p)
export const at = (m: MHR, p: Side, z: Slot) => m.P(p).zone[z]
export const wings = (m: MHR, p: Side) => WINGS.map((z) => m.P(p).zone[z]).filter((u): u is number => u != null)
export const hand = (m: MHR, p: Side) => [...m.P(p).hand]
export const ret = (m: MHR, p: Side) => [...m.P(p).retreat]
export const voidOf = (m: MHR, p: Side) => [...m.P(p).void]
export const where = (list: number[], f?: Pred) => (f ? list.filter(f) : list)
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0)
export const hasAuto = (m: MHR, u: number) => m.effs(u).some((e) => e.kind === 'AUTO')
export const hasTrig = (m: MHR, u: number) => m.effs(u).some((e) => e.kind === 'TRIG')
export const canPlace = (m: MHR, p: Side, w: 'field' | 'battle' | 'base') => m.spots(p, w).length > 0
export const lvOf = (m: MHR, u: number) => (m.isOnField(u) || m.where(u) === 'hand' ? m.lv(u) : m.def(u).lv)
export const pwOf = (m: MHR, u: number) => (m.isOnField(u) ? m.power(u) : m.def(u).power)
export const foe = "Choose your opponent's character"

/** One card from a pool (Immunity and similar protections apply on the field). */
export function* one(m: MHR, p: Side, s: number, pool: number[], text: string, opt = false, good?: boolean): Gen<number | null> {
  const ok = m.targetable(pool, s)
  if (!ok.length) return null
  const r = yield* m.choose(p, text, ok, 1, { min: opt ? 0 : 1, good })
  return r[0] ?? null
}
export function* upTo(m: MHR, p: Side, s: number, pool: number[], n: number, text: string, min = 0, good?: boolean): Gen<number[]> {
  return yield* m.choose(p, text, m.targetable(pool, s), n, { min, good })
}
export function* modOne(m: MHR, p: Side, s: number, pool: number[], stat: Stat, n: number, opt = false): Gen<number | null> {
  const mine = pool.length > 0 && m.ctl(pool[0]) === p
  const u = yield* one(m, p, s, pool, `${mine ? 'Choose your character' : foe}: ${stat === 'power' ? 'Power' : stat === 'r' ? 'R' : 'Lv'}${n >= 0 ? '+' : ''}${n}.`, opt, (n >= 0) === mine)
  if (u != null) yield* m.mod(s, u, stat, n)
  return u
}
export function* retreatOne(m: MHR, p: Side, s: number, pool: number[], opt = false): Gen<number | null> {
  const u = yield* one(m, p, s, pool, 'Choose a card to retreat.', opt)
  if (u != null && (yield* m.retreat(u, 'effect', s))) return u
  return null
}
export function* pruneOne(m: MHR, p: Side, s: number, pool: number[], opt = false): Gen<number | null> {
  const u = yield* one(m, p, s, pool, 'Choose a card to prune.', opt)
  if (u != null && (yield* m.prune(u, s))) return u
  return null
}
export function* handOne(m: MHR, p: Side, s: number, pool: number[], opt = false): Gen<number | null> {
  const u = yield* one(m, p, s, pool, 'Choose a card to move to HAND.', opt, pool.length ? m.own(pool[0]) === p : true)
  if (u != null && (yield* m.toHand(u, s))) return u
  return null
}
export function* bottomOne(m: MHR, p: Side, s: number, pool: number[], opt = false): Gen<number | null> {
  const u = yield* one(m, p, s, pool, 'Choose a card to move to the bottom of its deck.', opt)
  if (u != null && (yield* m.toDeck(u, true, s))) return u
  return null
}
/** Places a card into a player's field (they choose an empty Battle Zone, or BASE). */
export function* placeInto(m: MHR, p: Side, s: number, u: number, w: 'field' | 'battle' | 'base', down = false): Gen<boolean> {
  if (!down && m.uniqueBlocks(p, u)) return false
  const z = w === 'base' ? (m.spots(p, 'base').length ? 'base' : null) : yield* m.chooseSpot(p, u, w)
  if (!z) return false
  return yield* m.place(u, z, p, 'effect', down, s)
}
export function* placeOne(m: MHR, p: Side, s: number, pool: number[], w: 'field' | 'battle' | 'base', opt = false, down = false): Gen<number | null> {
  if (!canPlace(m, p, w)) return null
  const ok = pool.filter((u) => down || !m.uniqueBlocks(p, u))
  if (!ok.length) return null
  const u = yield* m.pick(p, `Choose a card to place into your ${w === 'field' ? 'field' : w.toUpperCase()}.`, ok, opt, (v) => m.def(v).lv + m.def(v).power / 1000)
  if (u != null && (yield* placeInto(m, p, s, u, w, down))) return u
  return null
}
export function* discardN(m: MHR, p: Side, s: number, n: number, f?: Pred, opt = false): Gen<number[]> {
  const out: number[] = []
  for (let i = 0; i < n; i++) {
    const pool = where(hand(m, p), f).filter((u) => u !== s)
    const u = yield* m.pick(p, `Discard a card from your HAND${n > 1 ? ` (${i + 1} of ${n})` : ''}.`, pool, opt && i === 0, (v) => 10 - m.lv(v))
    if (u == null) break
    yield* m.discard(u, s)
    out.push(u)
  }
  return out
}
/** Shows the top n cards, adds up to k that fit to HAND, and discards (or bottoms) the rest. */
export function* dig(m: MHR, p: Side, s: number, n: number, f: Pred, k = 1, rest: 'discard' | 'bottom' = 'discard', opt = false): Gen<number[]> {
  const top = m.top(p, n)
  if (!top.length) return []
  m.reveal(top, p)
  const got: number[] = []
  for (let i = 0; i < k; i++) {
    const ok = top.filter((u) => f(u) && !got.includes(u))
    const u = yield* m.pick(p, 'Add a card to your HAND.', ok, opt || i > 0, (v) => m.def(v).lv + m.def(v).power / 2000)
    if (u == null) break
    got.push(u)
    yield* m.toHand(u, s)
  }
  const left = top.filter((u) => !got.includes(u))
  if (rest === 'discard') for (const u of left) yield* m.retreat(u, 'mill', s)
  else yield* toBottomInOrder(m, p, s, left)
  return got
}
/** Puts cards on the bottom of the deck in an order their owner chooses. */
export function* toBottomInOrder(m: MHR, p: Side, s: number, cards: number[]): Gen {
  let left = [...cards]
  while (left.length > 1) {
    const c = yield* m.ask(p, 'look', 'Order the cards going to the bottom of your deck (first chosen goes in first).', left.map((u) => ({ t: 'card', uid: u, label: m.name(u), w: 1 })), cards)
    yield* m.toDeck(c.uid!, true, s)
    left = left.filter((u) => u !== c.uid)
  }
  for (const u of left) yield* m.toDeck(u, true, s)
}
/** Looks at cards from the top of the deck and puts up to `maxTop` back on top in any order, the rest on the bottom in any order. */
export function* arrange(m: MHR, p: Side, cards: number[], maxTop: number, maxBottom = cards.length): Gen {
  const top: number[] = []
  let left = [...cards]
  while (left.length && top.length < maxTop) {
    const opts = left.map((u) => ({ t: 'card', uid: u, label: `${m.name(u)} on top`, w: m.def(u).lv }))
    if (left.length <= maxBottom) opts.push({ t: 'rest', label: 'Put the rest on the bottom', uid: -1, w: 0.2 })
    const c = yield* m.ask(p, 'look', 'Choose cards to put back on top of your deck. The last one chosen ends up on top.', opts, cards)
    if (c.t === 'rest') break
    top.push(c.uid!)
    left = left.filter((u) => u !== c.uid)
  }
  const bottom: number[] = []
  while (left.length > 1) {
    const c = yield* m.ask(p, 'look', 'Order the cards going to the bottom (first chosen goes in first).', left.map((u) => ({ t: 'card', uid: u, label: m.name(u), w: 1 })), cards)
    bottom.push(c.uid!)
    left = left.filter((u) => u !== c.uid)
  }
  bottom.push(...left)
  m.lookOrder(p, top, bottom)
}

// ---------- when effects trigger ----------
export const call: On = (m, e, s) => e.t === 'enter' && e.uid === s && (e.how === 'call' || e.how === 'counter') && { that: s, paid: m.lastPaid }
export const enter: On = (m, e, s) => e.t === 'enter' && e.uid === s && { that: s }
export const attack: On = (m, e, s) => e.t === 'attack' && e.uid === s && { that: s, target: e.target }
export const attacked: On = (m, e, s) => e.t === 'attacked' && e.uid === s && { that: e.other }
export const myEnd: On = (m, e, _s, p) => e.t === 'turnEnd' && e.p === p && {}
export const anyEnd: On = (m, e) => e.t === 'turnEnd' && {}
export const myStart: On = (m, e, _s, p) => e.t === 'turnStart' && e.p === p && {}
export const oppStart: On = (m, e, _s, p) => e.t === 'turnStart' && e.p !== p && {}
export const success: On = (m, e, s) => e.t === 'success' && e.uid === s && {}
export const win: On = (m, e, s) => e.t === 'win' && e.uid === s && { that: e.other }
export const bbMoved: On = (m, e, s) => e.t === 'bbMove' && e.uid === s && { that: s }
/** Enters RETREAT by losing the fight (Both Lose included); `that` is the winner when there is one. */
export const lostFight: On = (m, e, s) => e.t === 'retreat' && e.uid === s && e.why === 'fight' && { that: e.other ?? undefined }
export const fromField = (e: GE) => e.from === 'base' || e.from === 'att' || SL.includes(e.from as Slot)
export const fromBattle = (e: GE) => SL.includes(e.from as Slot)
export const retreatFromField: On = (m, e, s) => e.t === 'retreat' && e.uid === s && fromField(e) && !e.down && {}
/** "When this card enters RETREAT by discarding of effect": discarded from HAND or the top of the deck by an effect. */
export const discardedByEffect: On = (m, e, s) => e.t === 'retreat' && e.uid === s && (e.why === 'discard' || e.why === 'mill') && e.by != null && {}
/** "When your weakness is attacked". */
export const weaknessAttacked: On = (m, e, _s, p) => e.t === 'attack' && m.ctl(e.uid!) === o(p) && !!e.weak && {}
/** "When ... loses the fight" (Both Lose counts as losing). */
export const lose = (e: GE) => e.t === 'lose' || e.t === 'bothLose'
/** "... enters RETREAT from BATTLE by losing the fight or your opponent's effect" for a card of player p. */
export const lostOrOppEffect = (e: GE, p: Side) => e.t === 'retreat' && e.fromP === p && fromBattle(e) && !e.down && (e.why === 'fight' || (e.why === 'effect' && e.byP === o(p)))
export const anyOf = (...ons: On[]): On => (m, e, s, p) => { for (const f of ons) { const r = f(m, e, s, p); if (r) return r } return null }

// ---------- shared shapes ----------
/** "COUNTER·ACTI: You attach this card from the field to 1 of your characters in the field. If you do, you retreat all the attaching cards of that character except this card." */
export function attachSelf(): Script {
  return R(function* (m, s, p) {
    const h = yield* one(m, p, s, where(field(m, p), (u) => u !== s), 'Attach this card to which character?', false, true)
    if (h == null) return
    if (yield* m.attach(s, h, s)) for (const a of m.attOf(h).filter((u) => u !== s)) yield* m.retreat(a, 'effect', s)
  }, (m, s, p) => m.onField(s) && field(m, p).some((u) => u !== s))
}
/** "ACTI【HAND】: You attach this card from HAND to 1 of your characters ... in the field." */
export function attachFromHand(f: (m: MHR, u: number, p: Side) => boolean): Script {
  return R(function* (m, s, p) {
    const h = yield* one(m, p, s, where(field(m, p), (u) => f(m, u, p)), 'Attach this card to which character?', false, true)
    if (h != null) yield* m.attach(s, h, s)
  }, (m, s, p) => field(m, p).some((u) => f(m, u, p)))
}
/** "AUTO: The character attached by this card ..." */
export function hostAura(f: (m: MHR, host: number, p: Side) => App[]): Script {
  return A((m, s, p) => { const h = m.s.cs[s].host; return h != null && m.where(s) === 'att' ? f(m, h, p) : [] })
}
/** Other targets the current attacker could choose now. */
export function otherTargets(m: MHR) {
  const f = m.s.fight
  if (!f) return []
  return m.targetsOf(f.att).filter((t) => !(t.uid === f.target && t.slot === f.slot && t.air === f.air))
}
export function* changeTarget(m: MHR, p: Side, list = otherTargets(m)): Gen {
  if (!list.length) return
  const c = yield* m.ask(p, 'pick', 'Choose the new target of the attack.', list.map((t, i) => ({ t: 'tgt', n: i, label: t.uid == null ? `The empty ${t.slot}` : t.air ? `${t.slot} as a weakness` : m.label(t.uid), w: t.uid == null ? 0.1 : 1 })))
  m.setTarget(list[c.n!])
}
/** A BATTLE Move by an effect: to an empty Battle Zone of its own side. */
export function* battleMove(m: MHR, p: Side, s: number, u: number, opt = true): Gen<boolean> {
  if (!m.inBattle(u) || m.hasFlag(u, 'noMove')) return false
  const free = SL.filter((z) => m.P(m.ctl(u)).zone[z] == null)
  if (!free.length) return false
  const opts = free.map((x) => ({ t: 'spot', slot: x, uid: u, label: x === 'front' ? 'Front' : x === 'back' ? 'Back' : x === 'wing1' ? 'Left Wing' : 'Right Wing', w: 1 }))
  if (opt) opts.push({ t: 'no', label: "Don't move", w: 0.5, slot: 'front', uid: u })
  const z = yield* m.ask(p, 'place', `Move ${m.name(u)} to which Battle Zone?`, opts)
  if (z.t !== 'spot') return false
  return yield* m.moveTo(u, z.slot as Slot, s)
}

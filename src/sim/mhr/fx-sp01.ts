// Card effects for SP01 (Spider-Verse pack, second part) and TB01 that the text reader cannot read on its own.
// An effect with no duration printed ("gets Power-1000.") lasts until the card leaves the field (rule 301.45.b).
import {
  A, R, SL, T, WINGS, add, at, attacked, battle, base, bbMoved, call, col, discardN, enter, field, hand, handOne, hostAura, lostFight,
  modOne, myEnd, myStart, nm, o, one, oppStart, placeInto, placeOne, ret, same, tr, voidOf, where, win,
  type App, type GE, type Gen, type MHR, type Side, type Slot,
} from './fx-kit.js'

const web = (m: MHR, u: number) => tr(m, u, 'Web')
const human = (m: MHR, u: number) => tr(m, u, 'Human')
const machine = (m: MHR, u: number) => tr(m, u, 'Machine')
const hostOf = (m: MHR, s: number) => (m.where(s) === 'att' ? m.s.cs[s].host : null)
/** A card that was not on the field before (from HAND, deck, RETREAT or VOID) enters it. */
const entersField = (e: GE) => e.t === 'enter' && e.how !== 'flip' && !(e.from === 'base' || e.from === 'att' || SL.includes(e.from as Slot))
/** "When you attach this card to a character on the field". */
const attachedByMe = (m: MHR, e: GE, s: number, p: Side) => e.t === 'attach' && e.uid === s && e.byP === p && e.host != null
/** "When this card follows the character this card is attached to and enters RETREAT from the field". */
const followed = (e: GE, s: number) => e.t === 'retreat' && e.uid === s && e.why === 'follow'
/** Every face-up card on the field (characters and attached cards), both sides. */
const faceUpCards = (m: MHR) => ([0, 1] as Side[]).flatMap((q) => [...field(m, q), ...m.attached(q)])
/** The abilities a character has (rule 305): keyword abilities plus UNIQUE, COUNTER and BLOCK. */
function abilities(m: MHR, u: number) {
  const a = new Set(m.kws(u))
  if (m.isUnique(u)) a.add('UNIQUE')
  if (m.canCounter(u)) a.add('COUNTER')
  if (m.canBlock(u)) a.add('BLOCK')
  return a.size
}
/** Discards the bottom n cards of a deck. */
function* millBottom(m: MHR, p: Side, n: number, s: number): Gen<number> {
  let k = 0
  for (let i = 0; i < n && m.P(p).deck.length; i++) if (yield* m.retreat(m.P(p).deck[0], 'mill', s)) k++
  return k
}
/** Prunes the top n cards of your deck; true when all n were pruned. */
function* pruneTop(m: MHR, p: Side, n: number, s: number) { return (yield* m.pruneDeck(p, n, false, s)).length === n }
/** "the character with Power ... is retreated by this effect": its Power reached 0, so the rules retreat it now. */
function* zeroed(m: MHR, u: number): Gen<boolean> {
  if (!m.onField(u) || m.power(u) > 0) return false
  yield* m.retreat(u, 'rule')
  return m.where(u) === 'retreat'
}
/** Chooses an empty zone of a player's BATTLE (chosen by `chooser`). */
function* emptyZone(m: MHR, q: Side, chooser: Side, u: number): Gen<Slot | null> {
  const free = SL.filter((z) => at(m, q, z) == null)
  if (!free.length) return null
  if (free.length === 1) return free[0]
  const c = yield* m.ask(chooser, 'place', `Move ${m.name(u)} to which Battle Zone?`, free.map((z) => ({ t: 'spot', slot: z, uid: u, label: z === 'front' ? 'Front' : z === 'back' ? 'Back' : z === 'wing1' ? 'Left Wing' : 'Right Wing', w: 1 })))
  return c.slot as Slot
}
/** SP01-064 and SP01-065 have the same text. */
const swapFamily = [
  R(function* (m, s) {
    const h = hostOf(m, s)
    if (h != null && (yield* m.swap(s, h, s))) m.grant(s, 'AIR STRIKE')
  }, (m, s) => { const h = hostOf(m, s); return h != null && web(m, h) }),
  T(oppStart, function* (m, s, p) {
    const a = yield* one(m, p, s, where(m.attOf(s), (u) => web(m, u)), 'Swap this card with which of its attached Web cards?', false, true)
    if (a != null && (yield* m.swap(a, s, s))) m.grant(a, 'BLOCK')
  }, { if: (m, s) => m.onField(s) && m.attOf(s).some((u) => web(m, u)) }),
]

add({
  'SP01-018': [A((m, s, p) => {
    if (m.s.phase !== 'battle') return []
    const x = battle(m, o(p)).reduce((n, u) => n + abilities(m, u), 0)
    return x ? [{ to: s, stat: 'power', n: x * 1000 }] : []
  })],
  'SP01-019': [R(function* (m, s, p) {
    const w = yield* one(m, p, s, where(wings(m, p), (u) => u !== s && m.range(u) >= 2), 'Retreat which other character on your WING?', false, false)
    if (w == null) return
    if (!(yield* m.retreat(s, 'effect', s)) || !(yield* m.retreat(w, 'effect', s))) return
    const t = yield* one(m, p, s, where([...wings(m, o(p)), ...(at(m, o(p), 'back') != null ? [at(m, o(p), 'back')!] : [])], (u) => m.lv(u) <= 5), "Retreat which of your opponent's Lv5 or lower characters on WING or BACK?")
    if (t != null) yield* m.retreat(t, 'effect', s)
  }, (m, s, p) => wings(m, p).some((u) => u !== s && m.range(u) >= 2))],
  'SP01-020': [R(function* (m, s, p) {
    const u = yield* one(m, p, s, where(base(m, o(p)), (v) => m.lv(v) <= m.lv(s) && human(m, v)), "Turn which of your opponent's Human characters in BASE face down?")
    if (u != null && (yield* m.cover(u, s))) yield* m.cover(s, s)
  }, (m, s, p) => base(m, o(p)).some((v) => m.lv(v) <= m.lv(s) && human(m, v)))],
  'SP01-021': [
    T((m, e, s, p) => entersField(e) && m.ctl(e.uid!) === p && web(m, e.uid!) && {}, function* (m, s, p) {
      const c = yield* one(m, p, s, where(hand(m, p), (u) => web(m, u)), 'Attach which Web character from your HAND?', false, true)
      if (c == null) return
      const h = yield* one(m, p, s, [...field(m, p), ...field(m, o(p))], 'Attach it to which character?', false, true)
      if (h != null) yield* m.attach(c, h, s)
    }, { may: true, if: (m, s, p) => hand(m, p).some((u) => web(m, u)) }),
    T((m, e, s, p) => e.t === 'void' && e.uid === s && e.by != null && e.byP === p && {}, function* (m, s, p) { yield* placeInto(m, p, s, s, 'base') }, { may: true }),
  ],
  'SP01-022': [
    T((m, e, s, p) => attachedByMe(m, e, s, p) && { that: e.host }, function* (m, s, p, c) { if (m.onField(c.that!)) m.grant(c.that!, 'Double Attack') }),
    T((m, e, s, p) => e.t === 'win' && m.s.fight?.att === e.uid && m.ctl(e.uid!) === p && web(m, e.uid!) && { that: e.uid }, function* (m, s, p, c) {
      if (!m.inBattle(c.that!) || m.uniqueBlocks(p, s)) return
      if (yield* m.swap(s, c.that!, s)) m.grant(s, 'Double Attack')
    }, { may: true }),
  ],
  'SP01-023': [
    T((m, e, s, p) => attachedByMe(m, e, s, p) && nm(m, e.host!, 'Knull') && { that: e.host }, function* (m, s, p, c) { if (m.onField(c.that!)) yield* m.retreat(c.that!, 'effect', s) }),
    R(function* (m, s, p) {
      const u = yield* one(m, p, s, where(battle(m, p), (v) => v !== s && m.lv(v) <= 3 && human(m, v)), 'Prune which of your Lv3 or lower Human characters?', false, false)
      if (u == null) return
      const x = m.power(u)
      if (yield* m.prune(u, s)) yield* m.mod(s, s, 'power', x)
    }, (m, s, p) => battle(m, p).some((v) => v !== s && m.lv(v) <= 3 && human(m, v))),
  ],
  'SP01-024': [
    hostAura((m, h) => (machine(m, h) ? [{ to: h, stat: 'power', n: -1000 }] : [])),
    T((m, e, s) => followed(e, s) && {}, function* (m, s, p) {
      if (!(yield* placeInto(m, p, s, s, 'battle'))) return
      const u = yield* one(m, p, s, where(ret(m, p), (v) => machine(m, v)), 'Attach which Machine character from your RETREAT?', false, true)
      if (u != null) yield* m.attach(u, s, s)
    }, { may: true }),
  ],
  'SP01-025': [
    T((m, e, s) => e.t === 'attack' && e.uid === hostOf(m, s) && {}, function* (m, s, p) { yield* m.pruneDeck(p, 1, false, s) }),
    T(call, function* (m, s, p) {
      const top = m.top(p, 3)
      if (!top.length) return
      m.reveal(top, p)
      const u = yield* m.pick(p, 'Add which Web card to your HAND?', where(top, (v) => web(m, v)), false, (v) => m.def(v).lv + m.def(v).power / 2000)
      if (u != null) yield* m.toHand(u, s)
      for (const v of top) if (v !== u) yield* m.prune(v, s)
    }),
  ],
  'SP01-026': [
    R(function* (m, s) { const h = hostOf(m, s); if (h != null) yield* m.swap(s, h, s) }, (m, s) => { const h = hostOf(m, s); return h != null && human(m, h) }),
    R(function* (m, s, p) {
      const u = yield* one(m, p, s, where(field(m, p), (v) => nm(m, v, 'Ghost-Spider') || nm(m, v, 'Gwen')), 'Swap this card with which of your characters?', false, true)
      if (u == null || !(yield* m.swap(s, u, s))) return
      yield* modOne(m, p, s, battle(m, o(p)), 'power', -1000)
    }, (m, s, p) => !m.uniqueBlocks(p, s) && field(m, p).some((v) => nm(m, v, 'Ghost-Spider') || nm(m, v, 'Gwen'))),
  ],
  'SP01-027': [
    A((m, s, p) => { const x = voidOf(m, p).filter((u) => m.def(u).name !== m.def(s).name && web(m, u)).length; return x ? [{ to: s, stat: 'power', n: 500 * x }] : [] }),
    T((m, e, s, p) => attachedByMe(m, e, s, p) && web(m, e.host!) && {}, function* (m, s, p) {
      if (m.uniqueBlocks(p, s)) return
      const z = yield* m.chooseSpot(p, s, 'battle')
      if (z) yield* m.detach(s, z, s)
    }, { may: true, if: (m, s, p) => m.spots(p, 'battle').length > 0 }),
  ],
  'SP01-028': [
    hostAura((m, h) => [{ to: h, stat: 'r', n: -1 }]),
    T((m, e, s) => followed(e, s) && {}, function* (m, s, p) { yield* placeInto(m, p, s, s, 'battle') }, { may: true }),
  ],
  'SP01-029': [
    hostAura((m, h) => (m.lv(h) === 4 && m.attOf(h).length === 1 ? [{ to: h, stat: 'power', n: 3000 }] : [])),
    R(function* (m, s, p) {
      const h = yield* one(m, p, s, where(field(m, p), (u) => u !== s), 'Attach this card to which of your characters?', false, true)
      if (h != null && (yield* m.attach(s, h, s))) yield* m.mod(s, h, 'r', 1)
    }, (m, s, p) => field(m, p).some((u) => u !== s)),
  ],
  'SP01-030': [
    T((m, e, s, p) => attachedByMe(m, e, s, p) && {}, function* (m, s, p) {
      const u = yield* one(m, p, s, where(ret(m, p), (v) => web(m, v)), 'Prune which Web character in your RETREAT?', false, false)
      if (u == null) return
      if ((yield* m.prune(s, s)) && (yield* m.prune(u, s))) m.draw(p, 2)
    }, { may: true, if: (m, s, p) => ret(m, p).some((v) => web(m, v)) }),
    R(function* (m, s, p) {
      const u = yield* one(m, p, s, where(hand(m, p), (v) => web(m, v)), 'Prune which Web character in your HAND?', false, false)
      if (u != null && (yield* m.prune(u, s))) m.draw(p, 1)
    }, (m, s, p) => hand(m, p).some((v) => web(m, v))),
  ],
  'SP01-031': [T((m, e, s, p) => lostFight(m, e, s, p) && SL.includes(e.from as Slot) && {}, function* (m, s, p) {
    if (!(yield* pruneTop(m, p, 3, s))) return
    const pool = where(voidOf(m, p), (u) => web(m, u))
    if (!pool.length) return
    const lo = Math.min(...pool.map((u) => m.def(u).lv))
    yield* placeOne(m, p, s, where(pool, (u) => m.def(u).lv === lo), 'battle')
  })],
  'SP01-032': [
    A((m, s, p) => field(m, o(p)).flatMap((u): App[] => { const x = m.attOf(u).filter((a) => web(m, a)).length; return x ? [{ to: u, stat: 'power', n: -1000 * x }] : [] })),
    T((m, e, s) => e.t === 'void' && e.uid === s && e.by != null && web(m, e.by) && {}, function* (m, s, p) {
      if (yield* pruneTop(m, p, 3, s)) m.draw(p, 1)
    }, { may: true, if: (m, s, p) => m.P(p).deck.length > 3 }),
  ],
  'SP01-033': [
    hostAura((m, h) => [{ to: h, stat: 'r', n: 1 }, { to: h, stat: 'power', n: 1000 }]),
    A((m, s, p) => (m.s.turn === p && battle(m, p).length === battle(m, o(p)).length ? where(battle(m, p), (u) => web(m, u)).flatMap((u): App[] => [{ to: u, stat: 'r', n: 1 }, { to: u, stat: 'power', n: 1000 }]) : [])),
  ],
  'SP01-034': [
    T((m, e, s, p) => attachedByMe(m, e, s, p) && { that: e.host }, function* (m, s, p, c) {
      for (const a of m.attOf(c.that!).filter((u) => u !== s)) yield* m.retreat(a, 'effect', s)
    }),
    R(function* (m, s, p) {
      const u = yield* one(m, p, s, where(ret(m, p), (v) => web(m, v)), 'Prune which Web character in your RETREAT?', false, false)
      const h = hostOf(m, s)
      if (u != null && (yield* m.prune(u, s)) && h != null) yield* m.mod(s, h, 'power', 1000)
    }, (m, s, p) => hostOf(m, s) != null && ret(m, p).some((v) => web(m, v))),
  ],
  'SP01-035': [T((m, e, s, p) => e.t === 'retreat' && e.fromP === p && SL.includes(e.from as Slot) && e.why === 'fight' && !e.down && human(m, e.uid!) && {}, function* (m, s, p) {
    if (!(yield* m.prune(s, s))) return
    yield* placeOne(m, p, s, where(voidOf(m, p), (u) => u !== s && m.def(u).lv === 3 && nm(m, u, 'Spider-Man')), 'field')
  }, { may: true, if: (m, s) => m.inBattle(s) })],
  'SP01-036': [
    hostAura((m, h) => [{ to: h, stat: 'power', n: 1000 }]),
    R(function* (m, s, p) {
      if (!(yield* m.prune(s, s))) return
      const pool = where(field(m, p), (u) => col(m, u, 'Yellow') && human(m, u))
      if (pool.length) yield* handOne(m, p, s, pool)
    }),
  ],
  'SP01-037': [
    hostAura((m, h) => [{ to: h, stat: 'r', n: 2 }]),
    T((m, e, s) => followed(e, s) && {}, function* (m, s, p) { yield* placeInto(m, p, s, s, 'base') }, { may: true }),
  ],
  'SP01-038': [R(function* (m, s, p) {
    if (!(yield* m.retreat(s, 'effect', s))) return
    const u = yield* one(m, p, s, field(m, o(p)), "Choose your opponent's character: Power-1000 this turn.")
    if (u == null || !(yield* m.mod(s, u, 'power', -1000))) return
    // The character is retreated by its 0 Power right after this effect (rule 301.10); it counts as retreated by this effect.
    if (m.power(u) <= 0) { m.say(`${m.name(u)} will be retreated, so ${m.nm(p)} draws 1 extra card.`, { t: 'note', p }); m.draw(p, 1) }
  })],
  'SP01-039': [T((m, e, s) => e.t === 'enter' && e.uid === s && e.from === 'retreat' && {}, function* (m, s, p) {
    if (!(yield* placeOne(m, p, s, where(ret(m, p), (u) => nm(m, u, 'Ultron')), 'battle'))) return
    for (const u of hand(m, p)) { if (!m.spots(p, 'base').length) break; yield* m.place(u, 'base', p, 'effect', true, s) }
  }, { if: (m, s, p) => m.P(p).base.length <= 3 })],
  'SP01-040': [
    A((m, s) => [{ to: s, stat: 'lv', set: m.range(s) }]),
    R(function* (m, s, p) {
      const u = yield* one(m, p, s, where(battle(m, p), (v) => nm(m, v, 'Hulk')), 'Prune which of your Hulk characters?', false, false)
      if (u == null) return
      const x = m.lv(u)
      if (!(yield* m.prune(u, s))) return
      if (!(yield* placeInto(m, p, s, s, 'battle'))) return
      const t = yield* one(m, p, s, where(battle(m, o(p)), (v) => m.lv(v) === x), `Choose your opponent's Lv${x} character: Power-${x * 1000} this turn.`)
      if (t != null) yield* m.mod(s, t, 'power', -1000 * x)
    }, (m, s, p) => !m.uniqueBlocks(p, s) && battle(m, p).some((v) => nm(m, v, 'Hulk'))),
  ],
  'SP01-041': [
    A((m, s, p) => { const f = at(m, o(p), 'front'); const x = m.attOf(s).length; return f != null && x ? [{ to: f, stat: 'r', n: -x }] : [] }),
    T(win, function* (m, s, p) {
      const u = yield* one(m, p, s, where(battle(m, o(p)), (v) => m.power(v) <= 4000), "Move which of your opponent's characters with Power 4000 or lower to their BASE?")
      if (u == null || !(yield* m.moveTo(u, 'base', s))) return
      if (faceUpCards(m).some((v) => machine(m, v))) yield* m.prune(u, s)
    }),
  ],
  'SP01-042': [
    R(function* (m, s, p) {
      if (!(yield* pruneTop(m, p, 1, s))) return
      m.draw(p, 2)
      if (m.inBattle(s)) yield* m.moveTo(s, 'base', s, o(p))
    }, (m, s, p) => m.P(p).deck.length > 0),
    T(myStart, function* (m, s, p) { yield* m.pruneDeck(p, 3, true, s) }, { if: (m, s, p) => m.own(s) !== p }),
  ],
  // "【Archenemy】 in their features": no card has Archenemy as a feature; the cards say it in their names
  // (「Spider-Archenemy」), so the name is read here (see the note for Jeff).
  'SP01-043': [R(function* (m, s, p) {
    if ((yield* discardN(m, p, s, 1)).length < 1) return
    yield* placeOne(m, p, s, where(hand(m, p), (u) => nm(m, u, 'Archenemy')), 'battle', true)
  }, (m, s, p) => hand(m, p).length > 0)],
  'SP01-044': [T((m, e, s) => entersField(e) && e.uid === s && {}, function* (m, s, p) {
    const u = yield* one(m, p, s, [...base(m, p), ...base(m, o(p))].filter((v) => m.def(v).lv <= 3), 'Turn which character with original Lv3 or lower in BASE face down?', false, false)
    if (u == null || !(yield* m.cover(u, s))) return
    yield* m.mod(s, s, 'r', 3); yield* m.mod(s, s, 'power', 3000)
  }, { may: true, if: (m, s, p) => [...base(m, p), ...base(m, o(p))].some((v) => m.def(v).lv <= 3) })],
  'SP01-045': [A((m, s, p) => { const x = battle(m, p).filter((u) => m.def(u).power === 500).length; return battle(m, p).map((u): App => ({ to: u, stat: 'r', set: x })) })],
  'SP01-046': [T((m, e, s) => entersField(e) && e.uid === s && {}, function* (m, s, p) {
    const x = m.setCards(p).length
    const u = yield* one(m, p, s, where(base(m, o(p)), (v) => m.lv(v) <= x), `Prune which of your opponent's Lv${x} or lower characters in BASE?`)
    if (u == null || !(yield* m.prune(u, s))) return
    yield* m.mod(s, s, 'r', x); yield* m.mod(s, s, 'power', 1000 * x)
  })],
  'SP01-047': [
    A((m, s) => { const x = m.attOf(s).length; return x ? [{ to: s, stat: 'r', n: x }, { to: s, stat: 'power', n: 1000 * x }] : [] }),
    R(function* (m, s, p) {
      if (!(yield* placeInto(m, p, s, s, 'battle'))) return
      const names = new Set<string>()
      for (;;) {
        const pool = where(ret(m, p), (u) => tr(m, u, 'Symbiote') && !names.has(m.def(u).name))
        // Venom (SP01-023) retreats a Knull it is attached to.
        const u = yield* m.pick(p, 'Attach a Symbiote character from your RETREAT to this card (each with a different name)?', pool, true, (v) => (nm(m, v, 'Venom') && m.def(v).no === 'SP01-023' ? -5 : 1 + m.def(v).lv))
        if (u == null) break
        names.add(m.def(u).name)
        if (!(yield* m.attach(u, s, s))) break
        if (!m.onField(s)) break
      }
    }, (m, s, p) => !m.uniqueBlocks(p, s) && m.spots(p, 'battle').length > 0 && ret(m, p).filter((u) => tr(m, u, 'Symbiote')).length >= 4),
    R(function* (m, s, p) {
      const a = yield* one(m, p, s, m.attOf(s), 'This card gets the effects of which attached card this turn?', false, true)
      if (a != null) m.gain(s, m.s.cards[a])
    }, (m, s) => m.attOf(s).length > 0),
  ],
  'SP01-049': [R(function* (m, s, p) {
    const a = battle(m, p).length, b = battle(m, o(p)).length
    if (a === b) return
    const q: Side = a < b ? p : o(p)
    if (m.draw(q, 1)) yield* millBottom(m, q, 1, s)
  }, (m, s, p) => battle(m, p).length !== battle(m, o(p)).length)],
  'SP01-050': [
    T(call, function* (m, s, p) {
      const u = yield* one(m, p, s, where(ret(m, o(p)), (v) => m.def(v).lv === 3 && human(m, v)), "Place which of your opponent's Lv3 Human characters onto your BATTLE?", false, true)
      if (u == null || !(yield* placeInto(m, p, s, u, 'battle'))) return
      if (m.onField(s)) yield* m.attach(s, u, s)
    }, { may: true, if: (m, s, p) => m.spots(p, 'battle').length > 0 && ret(m, o(p)).some((v) => m.def(v).lv === 3 && human(m, v)) }),
    hostAura((m, h) => [h, ...m.attOf(h)].map((u): App => ({ to: u, flag: 'shieldLvEq', v: 1 }))),
  ],
  'SP01-051': [
    A((m, s, p) => (field(m, o(p)).some((u) => m.lv(u) === 1) ? [{ to: s, kw: 'Double Attack' }] : [])),
    A((m, s, p) => (battle(m, o(p)).some((u) => m.lv(u) === 6) ? [{ to: s, kw: 'ASSAULT' }] : [])),
  ],
  'SP01-052': [A((m, s) => [{ to: s, flag: 'doubleSelf' }])],
  'SP01-053': [
    T((m, e, s, p) => e.t === 'attack' && m.ctl(e.uid!) === o(p) && human(m, e.uid!) && m.def(e.uid!).power <= 3000 && { that: e.uid }, function* (m, s, p, c) {
      if ((yield* millBottom(m, p, 3, s)) < 3) return
      if (m.onField(c.that!) && m.where(s) === 'hand') yield* m.attach(s, c.that!, s)
    }, { may: true, if: (m, s, p) => m.P(p).deck.length > 3 }),
    hostAura((m, h) => (human(m, h) ? [{ to: h, stat: 'power', n: -1000 * m.def(h).r }] : [])),
  ],
  'SP01-054': [T((m, e, s, p) => e.t === 'bbMove' && m.ctl(e.uid!) === o(p) && { that: e.uid }, function* (m, s, p, c) {
    const u = c.that!
    if (!m.onField(u) || !(yield* m.mod(s, u, 'power', -1000))) return
    if (yield* zeroed(m, u)) yield* m.prune(u, s)
  })],
  'SP01-055': [T(bbMoved, function* (m, s, p) {
    if ((yield* discardN(m, p, s, 3)).length < 3) return
    const u = yield* one(m, p, s, where(ret(m, p), (v) => machine(m, v)), 'Attach which Machine character from your RETREAT?', false, true)
    if (u != null && m.onField(s)) yield* m.attach(u, s, s)
  }, { may: true, if: (m, s, p) => m.P(p).hand.length >= 3 })],
  'SP01-056': [T(bbMoved, function* (m, s, p) {
    const sc = m.setCards(o(p))
    if (sc.length) yield* m.retreat(sc[Math.floor(m.rand() * sc.length)], 'effect', s)
  })],
  'SP01-058': [R(function* (m, s, p) {
    const x = wings(m, o(p)).length
    const a = yield* millBottom(m, p, x, s)
    const b = yield* millBottom(m, o(p), x, s)
    if (a === x && b === x && m.onField(s)) yield* m.mod(s, s, 'r', x)
  }, (m, s, p) => wings(m, o(p)).length > 0)],
  'SP01-059': [
    R(function* (m, s, p) {
      const h = yield* one(m, p, s, where([...field(m, p), ...field(m, o(p))], (u) => human(m, u)), 'Attach this card to which Human character?', false, true)
      if (h != null && (yield* m.attach(s, h, s))) yield* m.mod(s, h, 'power', 1000)
    }, (m, s, p) => [...field(m, p), ...field(m, o(p))].some((u) => human(m, u))),
    T(myEnd, function* (m, s) {
      const h = hostOf(m, s)
      if (h != null) yield* m.prune(h, s)
    }, { if: (m, s) => { const h = hostOf(m, s); return h != null && m.s.cs[h].atk !== m.s.turnNo } }),
  ],
  'SP01-060': [T(bbMoved, function* (m, s, p) {
    const c = yield* one(m, p, s, m.setCards(p), 'Reveal which of your set cards in BASE?', false, true)
    if (c == null) return
    m.reveal([c], p)
    const lv = m.def(c).lv
    if (!m.spots(p, 'base').length) return
    const u = yield* one(m, p, s, where(ret(m, p), (v) => m.def(v).lv === lv), `Place which Lv${lv} character face down into your BASE?`, false, true)
    if (u != null) yield* m.place(u, 'base', p, 'effect', true, s)
  }, { if: (m, s, p) => m.setCards(p).length > 0 })],
  'SP01-061': [
    R(function* (m, s, p) {
      const free = WINGS.filter((z) => at(m, p, z) == null)
      if (!free.length) return
      const z = yield* m.chooseSpot(p, s, 'battle', p, free)
      if (!z || !(yield* m.place(s, z, p, 'effect', false, s))) return
      const ups = base(m, p), downs = m.setCards(p)
      for (const u of ups) yield* m.cover(u, s)
      for (const u of downs) yield* m.flipUp(u, s)
    }, (m, s, p) => m.s.turn === p && m.s.calls === 0 && m.setCards(p).length === base(m, p).length && WINGS.some((z) => at(m, p, z) == null) && !m.uniqueBlocks(p, s)),
    T((m, e, s) => entersField(e) && e.uid === s && {}, function* (m, s, p) {
      m.playerFlag(p, 'noPayLv', m.s.turnNo, 5)
      m.say(`${m.nm(p)} cannot retreat characters with Lv5 or above to call this turn.`, { t: 'note', p })
    }),
  ],
  'SP01-062': [R(function* (m, s, p) {
    const u = yield* one(m, p, s, where(hand(m, p), (v) => human(m, v)), 'Prune which Human character in your HAND?', false, false)
    if (u == null) return
    const x = m.def(u).lv
    if (!(yield* m.prune(u, s))) return
    m.draw(p, 1)
    yield* placeOne(m, p, s, where(hand(m, p), (v) => m.def(v).lv === x && !m.def(v).text.trim()), 'battle', true)
  }, (m, s, p) => hand(m, p).some((v) => human(m, v)))],
  'SP01-063': [
    T((m, e, s, p) => entersField(e) && m.ctl(e.uid!) === p && web(m, e.uid!) && {}, function* (m, s, p) { yield* placeInto(m, p, s, s, 'field') }, { may: true, if: (m, s, p) => !m.uniqueBlocks(p, s) && m.spots(p, 'field').length > 0 }),
    T((m, e, s) => entersField(e) && e.uid === s && {}, function* (m, s, p) {
      const h = hand(m, o(p))
      if (!h.length || !m.spots(o(p), 'base').length) return
      yield* m.place(h[Math.floor(m.rand() * h.length)], 'base', o(p), 'effect', true, s)
    }),
  ],
  'SP01-064': swapFamily,
  'SP01-066': [R(function* (m, s, p) {
    if ((yield* discardN(m, p, s, 1)).length < 1) return
    const u = yield* placeOne(m, p, s, where(voidOf(m, p), (v) => tr(m, v, 'Multiverse')), 'battle')
    if (u != null && m.def(u).lv >= 4) yield* discardN(m, p, s, 1)
  }, (m, s, p) => hand(m, p).length > 0)],
  'SP01-067': [
    hostAura((m, h) => [{ to: h, flag: 'lose' }]),
    T(call, function* (m, s, p) {
      const h = yield* one(m, p, s, where([...field(m, p), ...field(m, o(p))], (u) => u !== s), 'Attach this card to which character?')
      if (h != null) yield* m.attach(s, h, s)
    }, { may: true, if: (m, s) => m.inBattle(s) }),
  ],
  'SP01-068': [
    T((m, e, s, p) => lostFight(m, e, s, p) && SL.includes(e.from as Slot) && {}, function* (m, s, p) {
      const h = yield* one(m, p, s, battle(m, o(p)), "Attach this card to which of your opponent's characters?")
      if (h != null && m.where(s) === 'retreat') yield* m.attach(s, h, s)
    }),
    T((m, e, s) => e.t === 'attach' && e.uid === s && e.byP === m.own(s) && e.host != null && m.inBattle(e.host) && { that: e.host }, function* (m, s, p, c) {
      const h = c.that!
      if (!m.inBattle(h) || m.power(h) > 4000) return
      if (!(yield* m.moveTo(h, 'base', s))) return
      if (faceUpCards(m).some((v) => v !== s && machine(m, v))) yield* m.cover(h, s)
    }),
  ],
  'SP01-069': [R(function* (m, s, p) {
    const u = yield* one(m, p, s, where(field(m, p), (v) => web(m, v)), 'Choose your Web character: R+1 and Power+500 this turn.', false, true)
    if (u == null) return
    yield* m.mod(s, u, 'r', 1); yield* m.mod(s, u, 'power', 500)
    yield* m.cover(s, s)
  }, (m, s, p) => field(m, p).some((v) => web(m, v)))],
  'SP01-070': [
    T((m, e, s, p) => attachedByMe(m, e, s, p) && {}, function* (m, s, p) { yield* m.mill(p, 3, s) }),
    T((m, e, s, p) => e.t === 'void' && e.uid !== s && m.own(e.uid!) === p && web(m, e.uid!) && { that: e.uid }, function* (m, s, p, c) {
      if (!(yield* m.prune(s, s))) return
      const u = c.that!
      if (m.where(u) !== 'void' || !(yield* placeInto(m, p, s, u, 'battle'))) return
      if (m.def(u).lv >= 4) yield* discardN(m, p, s, 1)
    }, { may: true, if: (m, s) => m.isOnField(s) }),
  ],
  'SP01-071': [
    T((m, e, s, p) => e.t === 'stat' && e.stat === 'power' && (e.n ?? 0) < 0 && e.uid === hostOf(m, s) && e.byP === o(p) && { that: e.uid }, function* (m, s, p, c) {
      const x = m.onField(c.that!) ? m.power(c.that!) : 0
      yield* modOne(m, p, s, field(m, o(p)), 'power', -x)
    }),
    R(function* (m, s, p) {
      const h = yield* one(m, p, s, where(field(m, p), (u) => human(m, u)), 'Attach this card to which of your Human characters?', false, true)
      if (h == null || !(yield* m.attach(s, h, s))) return
      yield* modOne(m, p, s, battle(m, o(p)), 'lv', -3)
    }, (m, s, p) => field(m, p).some((u) => human(m, u))),
  ],
  'SP01-072': [R(function* (m, s, p) {
    const u = yield* one(m, p, s, where(battle(m, p), (v) => web(m, v) || nm(m, v, 'Archenemy')), 'Which of your characters takes a BATTLE-BASE Move?', false, true)
    if (u != null && (yield* m.bbMove(p, u, true, s))) m.draw(p, 1)
  }, (m, s, p) => m.spots(p, 'base').length > 0 && battle(m, p).some((v) => web(m, v) || nm(m, v, 'Archenemy')))],
  'SP01-073': [A((m, s, p) => (battle(m, o(p)).some((u) => web(m, u)) ? [{ to: s, stat: 'power', n: -3000 }] : []))],
  'SP01-074': [
    T((m, e, s, p) => attachedByMe(m, e, s, p) && {}, function* (m, s, p) { yield* m.mill(p, 2, s) }),
    R(function* (m, s, p) {
      if ((yield* discardN(m, p, s, 1, (u) => web(m, u))).length < 1) return
      const sc = m.setCards(o(p))
      if (sc.length) yield* m.retreat(sc[Math.floor(m.rand() * sc.length)], 'effect', s)
    }, (m, s, p) => hand(m, p).some((u) => web(m, u))),
  ],
  'SP01-075': [R(function* (m, s, p) {
    const u = yield* one(m, p, s, where(hand(m, p), (v) => human(m, v)), 'Prune which Human character in your HAND?', false, false)
    if (u == null) return
    const n = m.def(u).name
    if (!(yield* m.prune(u, s))) return
    yield* placeOne(m, p, s, [...hand(m, p), ...ret(m, p)].filter((v) => m.def(v).name === n), 'field', true)
  }, (m, s, p) => hand(m, p).some((v) => human(m, v)))],
  'SP01-076': [
    R(function* (m, s, p) {
      const pool = battle(m, p).flatMap((u) => [u, ...m.attOf(u)]).filter((u) => human(m, u))
      const u = yield* one(m, p, s, pool, 'Retreat which of your Human cards on BATTLE?', false, false)
      if (u != null && (yield* m.retreat(u, 'effect', s))) yield* placeInto(m, p, s, s, 'battle')
    }, (m, s, p) => !m.uniqueBlocks(p, s) && battle(m, p).flatMap((u) => [u, ...m.attOf(u)]).some((u) => human(m, u))),
    T(attacked, function* (m, s, p, c) { if (c.that != null && m.inBattle(c.that)) m.grant(c.that, 'ASSAULT') }),
  ],
  'SP01-077': [
    hostAura((m, h) => [{ to: h, flag: 'onlyFront' }]),
    R(function* (m, s, p) {
      if (!(yield* m.discard(s, s))) return
      const inRet = where(ret(m, p), (u) => web(m, u)), inVoid = where(voidOf(m, p), (u) => web(m, u))
      const c = yield* m.ask(p, 'pick', 'Spider-Punk: which one?', [
        { t: 'prune', label: `Prune all your Web characters in RETREAT (${inRet.length})`, w: 0.5 },
        { t: 'back', label: `Put all your Web characters from VOID into RETREAT (${inVoid.length})`, w: 1 + inVoid.length },
      ])
      if (c.t === 'prune') for (const u of inRet) yield* m.prune(u, s)
      else for (const u of inVoid) yield* m.retreat(u, 'effect', s)
    }),
  ],
  'SP01-079': [
    hostAura((m, h) => (m.lv(h) <= 3 ? [{ to: h, flag: 'noPay' }] : [])),
    T((m, e, s) => e.t === 'void' && e.uid === s && {}, function* (m, s, p) { yield* modOne(m, p, s, battle(m, o(p)), 'power', -1000) }),
  ],
  'SP01-080': [null, T(call, function* (m, s, p) {
    const u = yield* one(m, p, s, where(base(m, o(p)), (v) => m.lv(v) <= 3), "Move which of your opponent's Lv3 or lower characters to their BATTLE?")
    if (u == null) return
    const z = yield* emptyZone(m, o(p), p, u)
    if (z) yield* m.moveTo(u, z, s)
  }, { may: true, if: (m, s, p) => SL.some((z) => at(m, o(p), z) == null) && base(m, o(p)).some((v) => m.lv(v) <= 3) })],
  'TB01-001': [T(call, function* (m, s, p) {
    const pool = [...m.fieldCards(o(p)), ...m.attached(o(p))].filter((u) => m.lv(u) <= 2)
    const u = yield* one(m, p, s, pool, "Prune which of your opponent's Lv2 or lower cards on the field?", false, false)
    if (u != null) yield* m.prune(u, s)
  }, { may: true, if: (m, s, p) => [...m.fieldCards(o(p)), ...m.attached(o(p))].some((u) => m.lv(u) <= 2) })],
})
same('SP01-065', 'SP01-064')

function wings(m: MHR, p: Side) { return WINGS.map((z) => at(m, p, z)).filter((u): u is number => u != null) }
void enter

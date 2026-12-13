// The MARVEL HERO RUSH rules engine.
//
// Rules from the official quick start rules (Marvel Hero Rush, Chinese edition, read 2026-12-13), the
// Hobby Collect "How to play" guide, and the reminder text printed on the cards:
// - 50 character cards in at most 2 colors, up to 3 with the same name, plus 9 Rush Point cards.
// - Battle Zones: one Front, two Wings, one Back. BASE holds up to 6 cards, face-down set cards count as Lv1.
// - Turn: draw 2, then in any order: Base Deployment once (a hand card face down into BASE, then draw 1),
//   call up to 3 characters (the first player calls 1 on their first turn; Lv4 and above retreat your own
//   cards whose Lv adds up to exactly its Lv), BATTLE-BASE Move each character once, use ACTI effects.
// - Battle Phase (not on the first player's first turn): rearrange the Battle Zones once, then attack with
//   Front, then the Wings, then Back. R1 reaches the opponent's Front, R2 also the Wings, R3 also the Back.
//   A Counter Step follows each attack. Higher Power wins the fight and the loser retreats; a tie retreats both.
//   Attacking an empty zone (a weakness) places your top Rush Point on your Timeline.
// - Counter Phase, then the End Phase: discard down to 9 cards.
// - Win with 9 Rush Points on your Timeline, or when your opponent's deck runs out.
//
// The whole match is a generator: each yield is a question for one player (`req`), answered by index.
// All randomness comes from the setup's seed, so a match replays exactly from its answers.
import raw from '../../marvel.json' with { type: 'json' }
import { parse, type Cond, type Filt, type Line, type Num, type Rules, type Sel, type Stat, type Step, type Tgt, type Trig, type Zone } from './text'

export type Side = 0 | 1
export type Slot = 'front' | 'wing1' | 'wing2' | 'back'
export const SLOTS: Slot[] = ['front', 'wing1', 'wing2', 'back']
export const SLOT_NAME: Record<Slot, string> = { front: 'Front', wing1: 'Left Wing', wing2: 'Right Wing', back: 'Back' }
export type Phase = 'setup' | 'start' | 'action' | 'battle' | 'counter' | 'end' | 'over'
export const PHASE_LABEL: Record<Phase, string> = { setup: 'Setup', start: 'Start', action: 'Action Phase', battle: 'Battle Phase', counter: 'Counter Phase', end: 'End Phase', over: 'Match over' }

export type Def = { id: string; no: string; alt: number; name: string; set: string; rarity: string; color: string; lv: number; r: number; power: number; trait: string; text: string; pic: string }
export const DEFS = new Map<string, Def>((raw as Def[]).map((c) => [c.id, c]))
const RULES = new Map<string, Rules>()
/** What the engine understood of a card's text. */
export function rules(id: string): Rules {
  const d = DEFS.get(id)
  const key = d?.no || id
  let r = RULES.get(key)
  if (!r) { r = parse(d?.text || ''); RULES.set(key, r) }
  return r
}
/** Every line of the card's text is carried out by the simulator. */
export const playable = (id: string) => rules(id).ok
export const traits = (d: Def) => d.trait.split('/')

export type PS = {
  deck: number[] // the last card is the top of the deck
  hand: number[]; base: number[]; retreat: number[]; void: number[]
  zone: Record<Slot, number | null>
  rush: number // Rush Point cards still in the Rush Deck
  points: number // Rush Point cards on the Timeline
}
type Mod = { stat: Stat; n: number; turn: number | null }
export type CS = { down: boolean; in: number; moved: number; atk: number; atks: number; mods: Mod[]; kws: { kw: string; turn: number | null }[]; used: Record<number, [number, number]>; called: boolean }
export type State = {
  ps: [PS, PS]; cards: string[]; owner: Side[]; cs: CS[]
  turn: Side; first: Side; turnNo: number; phase: Phase; winner: Side | null; reason: string
  calls: number; deployed: boolean; counterCalled: [number, number]
  fight: { att: number; target: number | null; slot: Slot; air: boolean } | null
}
export type Opt = { t: string; label: string; uid?: number; slot?: Slot | 'base'; n?: number; w?: number }
export type Req = { p: Side; kind: string; text: string; opts: Opt[]; show?: number[] }
/** The table as it stood when an event happened, so the board can play a turn back one step at a time. */
export type View = { ps: [PS, PS]; down: boolean[]; pw: Record<number, number>; turn: Side; turnNo: number; phase: Phase; fight: State['fight'] }
export type Ev = { t: string; text: string; p?: Side; uid?: number; view?: View }
export type Setup = { seed: number; decks: [string[], string[]]; names: [string, string] }
export type Gen<T = void> = Generator<Req, T, number>
type Ctx = { that?: number; target?: number | null; paid?: number; x?: number }
type Hook = { uid: number; li: number; ctx: Ctx }

class Over {
  constructor(public winner: Side, public reason: string) {}
}
function mulberry32(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const cmp = (op: string, a: number, b: number) => (op === '>=' ? a >= b : op === '<=' ? a <= b : a === b)
const other = (p: Side) => (1 - p) as Side
const HAND_LIMIT = 9
const BASE_MAX = 6
const RUSH = 9

export class MHR {
  s: State
  req: Req | null = null
  log: { turn: number; text: string }[] = []
  events: Ev[] = []
  answers: number[] = []
  /** On the table, each event keeps a picture of the board (off in the CPU's sample games, where it would only cost time). */
  record = false
  rand: () => number
  private gen: Gen
  private depth = 0

  constructor(public setup: Setup) {
    this.rand = mulberry32(setup.seed)
    const cards: string[] = []
    const owner: Side[] = []
    const mk = (p: Side, ids: string[]): PS => ({
      deck: ids.map((id) => { owner.push(p); return cards.push(id) - 1 }), hand: [], base: [], retreat: [], void: [],
      zone: { front: null, wing1: null, wing2: null, back: null }, rush: RUSH, points: 0,
    })
    const a = mk(0, setup.decks[0])
    const b = mk(1, setup.decks[1])
    this.s = {
      ps: [a, b], cards, owner, cs: cards.map(() => fresh()), turn: 0, first: 0, turnNo: 0, phase: 'setup', winner: null, reason: '',
      calls: 0, deployed: false, counterCalled: [-1, -1], fight: null,
    }
    this.gen = this.run()
    this.step()
  }
  static replay(setup: Setup, answers: number[]) {
    const m = new MHR(setup)
    for (const a of answers) m.answer(a)
    return m
  }
  answer(i: number) {
    if (!this.req || !Number.isInteger(i) || i < 0 || i >= this.req.opts.length) throw new Error('That is not a legal choice.')
    this.answers.push(i)
    this.step(i)
  }
  private step(v?: number) {
    try {
      const r = this.gen.next(v as number)
      this.req = r.done ? null : r.value
    } catch (e) {
      if (!(e instanceof Over)) throw e
      this.s.winner = e.winner
      this.s.reason = e.reason
      this.s.phase = 'over'
      this.s.fight = null
      this.req = null
      this.say(`${this.nm(e.winner)} wins the match. ${e.reason}`, { t: 'victory', p: e.winner })
    }
  }

  // ---------- reading the table ----------
  P(p: Side) { return this.s.ps[p] }
  nm(p: Side) { return this.setup.names[p] }
  def(uid: number) { return DEFS.get(this.s.cards[uid])! }
  rl(uid: number) { return rules(this.s.cards[uid]) }
  own(uid: number) { return this.s.owner[uid] }
  name(uid: number) { return this.def(uid).name }
  /** Where a card is now. */
  where(uid: number): Slot | 'base' | 'hand' | 'deck' | 'retreat' | 'void' {
    const P = this.P(this.own(uid))
    for (const z of SLOTS) if (P.zone[z] === uid) return z
    if (P.base.includes(uid)) return 'base'
    if (P.hand.includes(uid)) return 'hand'
    if (P.retreat.includes(uid)) return 'retreat'
    if (P.void.includes(uid)) return 'void'
    return 'deck'
  }
  slotOf(uid: number): Slot | null { const w = this.where(uid); return SLOTS.includes(w as Slot) ? (w as Slot) : null }
  inBattle(uid: number) { return this.slotOf(uid) != null }
  /** A face-up character in BATTLE or BASE. */
  onField(uid: number) { const w = this.where(uid); return SLOTS.includes(w as Slot) || (w === 'base' && !this.s.cs[uid].down) }
  battle(p: Side) { return SLOTS.flatMap((z) => (this.P(p).zone[z] != null ? [{ uid: this.P(p).zone[z]!, slot: z }] : [])) }
  /** Face-up characters on the field (BATTLE and BASE). */
  chars(p: Side) { return [...this.battle(p).map((c) => c.uid), ...this.P(p).base.filter((u) => !this.s.cs[u].down)] }
  /** Everything on the field that can pay a calling cost: characters and set cards. */
  fieldCards(p: Side) { return [...this.battle(p).map((c) => c.uid), ...this.P(p).base] }
  setCards(p: Side) { return this.P(p).base.filter((u) => this.s.cs[u].down) }
  inZone(uid: number, z: Zone) {
    const w = this.where(uid)
    const down = this.s.cs[uid].down
    switch (z) {
      case 'FIELD': return SLOTS.includes(w as Slot) || (w === 'base' && !down)
      case 'BATTLE': return SLOTS.includes(w as Slot)
      case 'BASE': return w === 'base' && !down
      case 'FRONT': return w === 'front'
      case 'BACK': return w === 'back'
      case 'WING': return w === 'wing1' || w === 'wing2'
      case 'HAND': return w === 'hand'
      case 'RETREAT': return w === 'retreat'
      case 'VOID': return w === 'void'
    }
  }

  // ---------- numbers on a character ----------
  /** Continuous effects that change a card right now. */
  private auras(uid: number): { stat: Stat; n: number }[] {
    if (this.depth > 3) return []
    this.depth++
    try {
      const out: { stat: Stat; n: number }[] = []
      const p = this.own(uid)
      const sources = [...this.chars(0), ...this.chars(1), ...(this.where(uid) === 'hand' ? [uid] : [])]
      for (const src of sources) {
        const r = this.rl(src)
        if (!r.lines.length) continue
        const sp = this.own(src)
        r.lines.forEach((l) => {
          if (l.kind !== 'AUTO' || !l.ok || !l.auras || !this.inZone(src, l.zone)) return
          for (const a of l.auras) {
            if (a.k !== 'stat') continue
            const hit = a.t.k === 'this' ? src === uid : sp !== p && this.slotMatches(uid, a.t.slot)
            if (!hit) continue
            if (l.cond && !this.check(sp, src, l.cond, {})) continue
            out.push({ stat: a.stat, n: a.sign * this.amount(sp, src, a.v, {}) })
          }
        })
      }
      return out
    } finally { this.depth-- }
  }
  private slotMatches(uid: number, slot: 'front' | 'back' | 'wing') {
    const w = this.slotOf(uid)
    return slot === 'wing' ? w === 'wing1' || w === 'wing2' : w === slot
  }
  private stat(uid: number, k: Stat) {
    let n = 0
    for (const m of this.s.cs[uid].mods) if (m.stat === k) n += m.n
    for (const a of this.auras(uid)) if (a.stat === k) n += a.n
    return n
  }
  lv(uid: number) { return this.s.cs[uid].down ? 1 : Math.max(0, this.def(uid).lv + this.stat(uid, 'lv')) }
  power(uid: number) { return Math.max(0, this.def(uid).power + this.stat(uid, 'power')) }
  range(uid: number) { return Math.max(0, this.def(uid).r + this.stat(uid, 'r')) }
  kws(uid: number): string[] {
    const out = [...this.rl(uid).kws, ...this.s.cs[uid].kws.map((k) => k.kw)]
    const r = this.rl(uid)
    r.lines.forEach((l) => {
      if (l.kind !== 'AUTO' || !l.ok || !l.auras || !this.inZone(uid, l.zone)) return
      if (l.cond && !this.check(this.own(uid), uid, l.cond, {})) return
      for (const a of l.auras) if (a.k === 'kw') out.push(a.kw)
    })
    return [...new Set(out)]
  }
  noBothLose(uid: number) {
    return this.rl(uid).lines.some((l) => l.kind === 'AUTO' && l.ok && this.inZone(uid, l.zone) && (!l.cond || this.check(this.own(uid), uid, l.cond, {})) && l.auras?.some((a) => a.k === 'noBothLose'))
  }
  private amount(p: Side, uid: number, v: Num, ctx: Ctx): number {
    if (!v.x) return v.n
    const x = (() => {
      switch (v.x) {
        case 'yourSet': return this.setCards(p).length
        case 'oppBattle': return this.battle(other(p)).length
        case 'yourBattle': return this.battle(p).length
        case 'thisPower': return this.def(uid).power + this.s.cs[uid].mods.filter((m) => m.stat === 'power').reduce((a, m) => a + m.n, 0)
        case 'yourRetreat': return this.P(p).retreat.length
        case 'oppBase': return this.P(other(p)).base.length
        default: return ctx.x ?? ctx.paid ?? 0
      }
    })()
    return x * (v.mult || 1) + v.n
  }

  /** The board right now: zones, piles, which BASE cards lie face down, and the Power of every character on the field. */
  view(): View {
    const s = this.s
    const pw: Record<number, number> = {}
    for (const p of [0, 1] as Side[]) for (const u of this.fieldCards(p)) if (!s.cs[u].down) pw[u] = this.power(u)
    return { ps: JSON.parse(JSON.stringify(s.ps)) as [PS, PS], down: s.cs.map((c) => c.down), pw, turn: s.turn, turnNo: s.turnNo, phase: s.phase, fight: s.fight ? { ...s.fight } : null }
  }
  // ---------- log ----------
  say(text: string, e: Omit<Ev, 'text'> = { t: 'note' }) {
    this.log.push({ turn: this.s.turnNo, text })
    this.events.push(this.record ? { ...e, text, view: this.view() } : { ...e, text })
    if (this.events.length > 400) this.events.splice(0, this.events.length - 400)
  }
  shuffle(list: number[]) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(this.rand() * (i + 1))
      ;[list[i], list[j]] = [list[j], list[i]]
    }
  }

  // ---------- moving cards ----------
  private take(uid: number) {
    const P = this.P(this.own(uid))
    for (const z of SLOTS) if (P.zone[z] === uid) P.zone[z] = null
    for (const k of ['hand', 'base', 'retreat', 'void', 'deck'] as const) {
      const i = P[k].indexOf(uid)
      if (i >= 0) P[k].splice(i, 1)
    }
  }
  /** A card leaving the field forgets everything that happened to it. */
  private reset(uid: number) { const c = fresh(); c.used = this.s.cs[uid].used; this.s.cs[uid] = c }
  draw(p: Side, n: number) {
    const P = this.P(p)
    let got = 0
    for (let i = 0; i < n && P.deck.length; i++) { P.hand.push(P.deck.pop()!); got++ }
    if (got) this.say(`${this.nm(p)} draws ${got === 1 ? 'a card' : `${got} cards`}.`, { t: 'draw', p })
    return got
  }
  /** To RETREAT from wherever it is. */
  private *toRetreat(uid: number, why: 'cost' | 'fight' | 'effect' | 'discard' | 'rule', by?: Side): Gen {
    const was = this.where(uid)
    const fromField = SLOTS.includes(was as Slot) || was === 'base'
    this.take(uid)
    this.reset(uid)
    const p = this.own(uid)
    this.P(p).retreat.push(uid)
    if (why !== 'discard') this.say(`${this.name(uid)} is retreated${why === 'fight' ? ' after losing the fight' : why === 'cost' ? ' to pay for a call' : ''}.`, { t: 'retreat', p, uid })
    if (fromField) yield* this.fire({ on: why === 'cost' ? 'retreatByCall' : 'retreatField', uid, also: why === 'cost' ? ['retreatField'] : [] })
    if (why === 'discard' && by === p) yield* this.fire({ on: 'discarded', uid })
  }
  private toVoid(uid: number) {
    this.take(uid)
    this.reset(uid)
    this.P(this.own(uid)).void.push(uid)
    this.say(`${this.name(uid)} is pruned (removed to the VOID).`, { t: 'prune', p: this.own(uid), uid })
  }
  /** Puts a character into a Battle Zone or BASE. */
  private *place(uid: number, to: Slot | 'base', how: 'call' | 'effect' | 'counter', down = false): Gen {
    const p = this.own(uid)
    this.take(uid)
    this.reset(uid)
    const c = this.s.cs[uid]
    c.in = this.s.turnNo
    c.down = down
    c.called = how !== 'effect'
    if (to === 'base') this.P(p).base.push(uid)
    else this.P(p).zone[to] = uid
    if (down) { this.say(`${this.nm(p)} sets a card face down in BASE.`, { t: 'set', p }); return }
    this.say(`${this.nm(p)} ${how === 'effect' ? 'places' : 'calls'} ${this.name(uid)} into ${to === 'base' ? 'BASE' : SLOT_NAME[to]}.`, { t: 'call', p, uid })
    yield* this.fire({ on: how === 'effect' ? 'enter' : 'callEnter', uid, also: how === 'effect' ? [] : ['enter'] })
  }

  // ---------- questions ----------
  *ask(p: Side, kind: string, text: string, opts: Opt[], show?: number[]): Gen<Opt> {
    if (!opts.length) throw new Error(`No options for ${kind}`)
    const i = yield { p, kind, text, opts, show }
    return opts[i]
  }
  *yesNo(p: Side, text: string, w = 1, show?: number[]): Gen<boolean> {
    const o = yield* this.ask(p, 'confirm', text, [{ t: 'yes', label: 'Yes', w }, { t: 'no', label: 'No', w: 0 }], show)
    return o.t === 'yes'
  }
  *pick(p: Side, text: string, uids: number[], optional: boolean, w?: (uid: number) => number): Gen<number | null> {
    if (!uids.length) return null
    const opts: Opt[] = uids.map((uid) => ({ t: 'card', uid, label: this.label(uid), w: w ? w(uid) : 1 }))
    if (optional) opts.push({ t: 'no', label: "Don't", w: 0.3 })
    const o = yield* this.ask(p, 'pick', text, opts)
    return o.t === 'card' ? o.uid! : null
  }
  label(uid: number) {
    const w = this.where(uid)
    const at = SLOTS.includes(w as Slot) ? ` (${this.own(uid) === this.s.turn ? '' : ''}${SLOT_NAME[w as Slot]})` : w === 'base' ? ' (BASE)' : w === 'retreat' ? ' (RETREAT)' : ''
    return this.s.cs[uid].down && w === 'base' ? 'Face-down set card (BASE)' : `${this.name(uid)}${at}`
  }
  /** Where a character may go: empty Battle Zones, and BASE while it has room. */
  private spots(p: Side, battleOnly = false): (Slot | 'base')[] {
    const out: (Slot | 'base')[] = SLOTS.filter((z) => this.P(p).zone[z] == null)
    if (!battleOnly && this.P(p).base.length < BASE_MAX) out.push('base')
    return out
  }
  private *chooseSpot(p: Side, uid: number, battleOnly = false): Gen<Slot | 'base' | null> {
    const sp = this.spots(p, battleOnly)
    if (!sp.length) return null
    const o = yield* this.ask(p, 'place', `Where does ${this.name(uid)} go?`, sp.map((z) => ({ t: 'spot', slot: z, label: z === 'base' ? 'BASE' : SLOT_NAME[z], uid, w: z === 'base' ? 0.3 : 1 })))
    return o.slot as Slot | 'base'
  }

  // ---------- calling ----------
  /** No other character with the same name while a UNIQUE one is on the field. */
  private uniqueBlocks(p: Side, uid: number) {
    const name = this.name(uid)
    const mine = this.chars(p).filter((u) => this.name(u) === name)
    if (!mine.length) return false
    return this.rl(uid).unique || mine.some((u) => this.rl(u).unique)
  }
  /** Can the player pay this Lv exactly with the cards on their field? */
  private payable(p: Side, lv: number, except?: number) {
    if (lv <= 3) return true
    const vals = this.fieldCards(p).filter((u) => u !== except).map((u) => this.lv(u))
    return subsetSum(vals, lv)
  }
  canCall(p: Side, uid: number) {
    if (this.rl(uid).noCall || this.uniqueBlocks(p, uid)) return false
    const lv = this.lv(uid)
    if (lv <= 3) return this.spots(p).length > 0
    return this.payable(p, lv)
  }
  private *call(p: Side, uid: number, how: 'call' | 'counter'): Gen<boolean> {
    const lv = this.lv(uid)
    let paid = 0
    if (lv > 3) {
      let need = lv
      const chosen: number[] = []
      while (need > 0) {
        const pool = this.fieldCards(p).filter((u) => !chosen.includes(u))
        const ok = pool.filter((u) => this.lv(u) <= need && subsetSum(pool.filter((v) => v !== u).map((v) => this.lv(v)), need - this.lv(u)))
        const opts: Opt[] = ok.map((u) => ({ t: 'card', uid: u, label: `${this.label(u)}, Lv${this.lv(u)}`, w: 1 }))
        if (!chosen.length) opts.push({ t: 'no', label: 'Cancel', w: 0 })
        const o = yield* this.ask(p, 'cost', `Calling ${this.name(uid)} (Lv${lv}): retreat cards whose Lv adds up to exactly ${lv}. ${need} to go.`, opts, [uid])
        if (o.t === 'no') return false
        chosen.push(o.uid!)
        need -= this.lv(o.uid!)
      }
      for (const u of chosen) yield* this.toRetreat(u, 'cost')
      paid = chosen.length
    }
    const to = yield* this.chooseSpot(p, uid)
    if (!to) return false
    this.s.cs[uid].in = this.s.turnNo
    this.lastPaid = paid
    yield* this.place(uid, to, how)
    return true
  }
  lastPaid = 0

  // ---------- conditions and effects ----------
  check(p: Side, uid: number, c: Cond, ctx: Ctx): boolean {
    switch (c.k) {
      case 'fewerBattle': return this.battle(p).length < this.battle(other(p)).length
      case 'oppHas': return this.inPlace(other(p), c.place).some((u) => this.fits(u, c.f))
      case 'targetLv': return ctx.target != null && cmp(c.op, this.lv(ctx.target), c.n)
      case 'onlyThis': { const b = this.battle(p); return b.length === 1 && b[0].uid === uid }
      case 'oppBattlePhase': return this.s.turn !== p && (this.s.phase === 'battle')
      case 'yourTurn': return this.s.turn === p
      case 'oppTurn': return this.s.turn !== p
      case 'oppFrontR': { const f = this.P(other(p)).zone.front; return f != null && this.range(f) === c.n }
      case 'count': return this.inPlace(c.who === 'you' ? p : other(p), c.place).filter((u) => this.fits(u, c.f)).length >= c.n
    }
  }
  private inPlace(p: Side, place: Sel['place']): number[] {
    const P = this.P(p)
    switch (place) {
      case 'battle': return this.battle(p).map((c) => c.uid)
      case 'field': return this.chars(p)
      case 'front': case 'back': return P.zone[place] != null ? [P.zone[place]!] : []
      case 'wing': return [P.zone.wing1, P.zone.wing2].filter((u): u is number => u != null)
      case 'base': return P.base.filter((u) => !this.s.cs[u].down)
      case 'retreat': return [...P.retreat]
      case 'hand': return [...P.hand]
    }
  }
  fits(uid: number, f: Filt, x?: number): boolean {
    const d = this.def(uid)
    if (f.color && d.color !== f.color) return false
    if (f.lv && !cmp(f.lv[0], this.lv(uid), f.lv[1])) return false
    if (f.origLv && !cmp(f.origLv[0], d.lv, f.origLv[1])) return false
    if (f.lvX && x != null && this.lv(uid) > x) return false
    if (f.trait && !f.trait.every((t) => traits(d).includes(t))) return false
    return true
  }
  /** The characters an effect lands on. The effect's owner chooses. */
  private *targets(p: Side, src: number, t: Tgt, ctx: Ctx, verb: string, good: boolean, optional = false): Gen<number[]> {
    if (t.k === 'this') return this.onField(src) || this.where(src) === 'retreat' || this.where(src) === 'hand' ? [src] : []
    if (t.k === 'that') return ctx.that != null && this.onField(ctx.that) ? [ctx.that] : []
    if (t.k === 'oppSlot') return this.inPlace(other(p), t.slot === 'wing' ? 'wing' : t.slot)
    const sel = t.sel
    const side = sel.who === 'you' ? p : other(p)
    const pool = this.inPlace(side, sel.place).filter((u) => this.fits(u, sel.f, ctx.paid) && (!sel.f.notThis || u !== src))
    if (t.k === 'all' || sel.all) return pool
    const out: number[] = []
    for (let i = 0; i < sel.n && pool.length; i++) {
      const left = pool.filter((u) => !out.includes(u))
      if (!left.length) break
      const u = yield* this.pick(p, `Choose ${sel.n > 1 ? `${sel.n - i} more` : '1'} ${sel.who === 'you' ? 'of your' : "of your opponent's"} characters to ${verb}.`, left, optional && i === 0, (u) => ((sel.who === 'you') === good ? this.worth(u) : 20 / this.worth(u)))
      if (u == null) break
      out.push(u)
    }
    return out
  }
  /** How much a card matters: strong enemies are the ones to hit, strong friends the ones to help, weak friends the ones to give up. */
  private worth(uid: number) { return 1 + this.power(uid) / 1000 + this.lv(uid) + (this.inBattle(uid) ? 2 : 0) }

  private *doStep(p: Side, src: number, st: Step, ctx: Ctx, optional: boolean): Gen<boolean> {
    const P = this.P(p)
    switch (st.k) {
      case 'draw': return this.draw(p, st.n) > 0
      case 'mod': {
        const us = yield* this.targets(p, src, st.t, ctx, st.sign > 0 ? 'boost' : 'weaken', st.sign > 0, optional)
        const n = st.sign * this.amount(p, src, st.v, ctx)
        for (const u of us) {
          this.s.cs[u].mods.push({ stat: st.stat, n, turn: this.s.turnNo })
          this.say(`${this.name(u)} gets ${st.stat === 'power' ? 'Power' : st.stat === 'r' ? 'R' : 'Lv'}${n >= 0 ? '+' : ''}${n} this turn.`, { t: n >= 0 ? 'buff' : 'debuff', p: this.own(u), uid: u })
        }
        return us.length > 0
      }
      case 'retreat': case 'prune': {
        const us = yield* this.targets(p, src, st.t, ctx, st.k, false, optional)
        for (const u of us) { if (st.k === 'prune') this.toVoid(u); else yield* this.toRetreat(u, 'effect') }
        return us.length > 0
      }
      case 'toOppBase': {
        if (this.P(other(p)).base.length >= BASE_MAX) return false
        const us = yield* this.targets(p, src, st.t, ctx, 'move to BASE', false, optional)
        for (const u of us) { this.take(u); this.P(other(p)).base.push(u); this.say(`${this.name(u)} is moved to ${this.nm(other(p))}'s BASE.`, { t: 'move', uid: u }) }
        return us.length > 0
      }
      case 'discard': {
        const pool = P.hand.filter((u) => (!st.f.notThis || u !== src) && this.fits(u, st.f))
        if (pool.length < st.n) return false
        for (let i = 0; i < st.n; i++) {
          const u = yield* this.pick(p, `Discard a card from your HAND.`, P.hand.filter((v) => pool.includes(v)), optional && i === 0, (v) => 10 - this.lv(v))
          if (u == null) return false
          yield* this.toRetreat(u, 'discard', p)
        }
        return true
      }
      case 'discardThis': if (this.where(src) !== 'hand') return false; yield* this.toRetreat(src, 'discard', p); return true
      case 'mill': {
        let n = 0
        for (let i = 0; i < st.n && P.deck.length; i++) { const u = P.deck.pop()!; P.retreat.push(u); n++; yield* this.fire({ on: 'discarded', uid: u }) }
        if (n) this.say(`${this.nm(p)} discards the top ${n} of their deck.`, { t: 'mill', p })
        ctx.x = n
        return n > 0
      }
      case 'setTop': {
        let n = 0
        for (let i = 0; i < st.n && P.deck.length && P.base.length < BASE_MAX; i++) { const u = P.deck.pop()!; this.reset(u); this.s.cs[u].down = true; P.base.push(u); n++ }
        if (n) this.say(`${this.nm(p)} places ${n === 1 ? 'the top card' : `the top ${n} cards`} of their deck face down into BASE.`, { t: 'set', p })
        return n > 0
      }
      case 'cover': {
        if (this.where(src) !== 'base' || this.s.cs[src].down) return false
        this.s.cs[src].down = true
        this.say(`${this.name(src)} is covered (turned face down in BASE).`, { t: 'set', p })
        return true
      }
      case 'grant': {
        const us = yield* this.targets(p, src, st.t, ctx, 'give the ability', true, optional)
        for (const u of us) { this.s.cs[u].kws.push({ kw: st.kw, turn: this.s.turnNo }); this.say(`${this.name(u)} gets ${st.kw} this turn.`, { t: 'buff', uid: u }) }
        return us.length > 0
      }
      case 'retreatBase': {
        const pool = st.set ? this.setCards(p) : [...P.base]
        if (pool.length < st.n) return false
        for (let i = 0; i < st.n; i++) {
          const u = yield* this.pick(p, `Retreat a card from your BASE.`, (st.set ? this.setCards(p) : [...P.base]), optional && i === 0, (v) => (this.s.cs[v].down ? 3 : 1))
          if (u == null) return false
          yield* this.toRetreat(u, 'effect')
        }
        return true
      }
      case 'pruneRetreat': {
        const pool = P.retreat.filter((u) => this.fits(u, st.f))
        if (pool.length < st.n) return false
        for (let i = 0; i < st.n; i++) {
          const u = yield* this.pick(p, `Prune a card from your RETREAT.`, P.retreat.filter((v) => this.fits(v, st.f)), optional && i === 0, (v) => 10 - this.lv(v))
          if (u == null) return false
          this.toVoid(u)
        }
        return true
      }
      case 'revive': {
        let n = 0
        for (let i = 0; i < st.n; i++) {
          const pool = P.retreat.filter((u) => this.fits(u, st.f))
          if (!pool.length || (st.to === 'base' && P.base.length >= BASE_MAX) || (st.to === 'field' && !this.spots(p).length)) break
          const u = yield* this.pick(p, `Choose a character in your RETREAT.`, pool, optional && i === 0, (v) => this.lv(v) + this.def(v).power / 1000)
          if (u == null) break
          if (st.to === 'base') yield* this.place(u, 'base', 'effect', Boolean(st.down))
          else { const z = yield* this.chooseSpot(p, u); if (!z) break; yield* this.place(u, z, 'effect') }
          n++
        }
        return n > 0
      }
      case 'selfPlace': {
        if (this.where(src) !== 'hand') return false
        const z = yield* this.chooseSpot(p, src, st.to === 'battle')
        if (!z) return false
        yield* this.place(src, z, 'effect')
        return true
      }
      case 'returnSet': {
        const u = yield* this.pick(p, 'Return a set card from BASE to your HAND.', this.setCards(p), optional)
        if (u == null) return false
        this.take(u); this.reset(u); P.hand.push(u)
        this.say(`${this.nm(p)} returns a set card from BASE to their HAND.`, { t: 'note', p })
        return true
      }
      case 'bbMove': {
        const movers = this.chars(p).filter((u) => this.moveSpots(p, u).length)
        const u = yield* this.pick(p, 'Choose a character to take a BATTLE-BASE Move.', movers, optional)
        if (u == null) return false
        return yield* this.bbMove(p, u, true)
      }
      case 'toDeckBottom': {
        if (this.where(src) !== 'retreat') return false
        this.take(src); P.deck.unshift(src)
        this.say(`${this.name(src)} goes to the bottom of ${this.nm(p)}'s deck.`, { t: 'note', p })
        return true
      }
    }
  }
  /** Carries out one line of card text. */
  private *runLine(p: Side, src: number, line: Line, ctx: Ctx): Gen<boolean> {
    let did = true
    let any = false
    for (let i = 0; i < line.steps.length; i++) {
      if (line.ifDo[i] && !did) break
      const st = line.steps[i]
      if (line.may[i]) {
        const ok = yield* this.yesNo(p, `${this.name(src)}: ${this.stepText(st)}?`, this.mayWeight(p, st), [src])
        if (!ok) { did = false; continue }
      }
      did = yield* this.doStep(p, src, st, ctx, false)
      any = any || did
      if (st.k === 'retreatBase' || st.k === 'discard' || st.k === 'pruneRetreat') ctx.x = ctx.x ?? st.n
    }
    return any
  }
  private mayWeight(p: Side, st: Step) {
    if (st.k === 'discard' || st.k === 'retreatBase') return this.P(p).hand.length > 5 ? 1 : 0.6
    return 1
  }
  stepText(st: Step): string {
    switch (st.k) {
      case 'draw': return `Draw ${st.n}`
      case 'mod': return `Give ${st.stat === 'power' ? 'Power' : st.stat === 'r' ? 'R' : 'Lv'}${st.sign > 0 ? '+' : '-'}${st.v.x ? 'X' : st.v.n}`
      case 'retreat': return 'Retreat a character'
      case 'prune': return 'Prune a character'
      case 'discard': return `Discard ${st.n} from your HAND`
      case 'mill': return `Discard the top ${st.n} of your deck`
      case 'setTop': return `Place the top ${st.n === 1 ? 'card' : `${st.n} cards`} of your deck face down into BASE`
      case 'retreatBase': return `Retreat ${st.n} of your ${st.set ? 'set ' : ''}cards in BASE`
      case 'pruneRetreat': return `Prune ${st.n} from your RETREAT`
      case 'revive': return 'Bring back a character from RETREAT'
      case 'selfPlace': return 'Place this card from HAND'
      case 'returnSet': return 'Return a set card to your HAND'
      case 'bbMove': return 'Give a character a BATTLE-BASE Move'
      case 'grant': return `Give ${st.kw}`
      default: return 'Use this effect'
    }
  }

  // ---------- triggers ----------
  /** Runs every TRIG line set off by one event, the turn player's first. */
  private *fire(e: { on: Trig; uid: number; also?: Trig[]; that?: number; target?: number | null }): Gen {
    const kinds = [e.on, ...(e.also || [])]
    const hooks: Hook[] = []
    const ev = e.uid
    const evOwner = this.own(ev)
    const order = [this.s.turn, other(this.s.turn)]
    for (const p of order) {
      const pool = [...this.chars(p), ...this.P(p).hand, ...this.P(p).retreat]
      for (const uid of pool) {
        this.rl(uid).lines.forEach((l, li) => {
          if (l.kind !== 'TRIG' || !l.ok || !l.on || !this.inZone(uid, l.zone)) return
          const self = uid === ev
          let hit = false
          for (const k of kinds) {
            if (l.on !== k && !(k === 'callEnter' && l.on === 'yourCallEnter') && !(k === 'enter' && l.on === 'oppEnter') && !(k === 'attack' && l.on === 'yourAttack') && !(k === 'attacked' && l.on === 'yourAttacked')) continue
            if (['callEnter', 'enter', 'attack', 'move', 'retreatField', 'attacked', 'retreatByCall', 'discarded'].includes(l.on) && l.on === k) hit = hit || self
            else if (l.on === 'yourCallEnter' || l.on === 'yourAttack' || l.on === 'yourAttacked') hit = hit || (evOwner === p && this.fits(ev, l.f || {}))
            else if (l.on === 'oppEnter') hit = hit || (evOwner !== p && this.fits(ev, l.f || {}))
            else if (l.on === 'yourWin') hit = hit || evOwner === p
            else if (l.on === 'turnEnd' || l.on === 'turnStart') hit = hit || p === this.s.turn
            else if (l.on === 'oppTurnStart') hit = hit || p !== this.s.turn
          }
          if (hit) hooks.push({ uid, li, ctx: { that: e.that ?? ev, target: e.target } })
        })
      }
    }
    for (const h of hooks) {
      const l = this.rl(h.uid).lines[h.li]
      const p = this.own(h.uid)
      if (!this.inZone(h.uid, l.zone)) continue
      if (l.times && !this.canUse(h.uid, h.li, l.times)) continue
      if (l.cond && !this.check(p, h.uid, l.cond, h.ctx)) continue
      if (l.on === 'callEnter' && h.uid === ev) h.ctx.paid = this.lastPaid
      if (l.times) this.use(h.uid, h.li)
      this.say(`${this.name(h.uid)}: ${l.text.replace(/^[^:]*:\s*/, '').slice(0, 160)}`, { t: 'effect', p, uid: h.uid })
      yield* this.runLine(p, h.uid, l, h.ctx)
      yield* this.checks()
    }
  }
  private canUse(uid: number, li: number, times: number) { const u = this.s.cs[uid].used[li]; return !u || u[0] !== this.s.turnNo || u[1] < times }
  private use(uid: number, li: number) { const u = this.s.cs[uid].used[li]; this.s.cs[uid].used[li] = u && u[0] === this.s.turnNo ? [u[0], u[1] + 1] : [this.s.turnNo, 1] }

  /** Things the rules check all the time: Power 0 retreats, an empty deck loses. */
  private *checks(): Gen {
    for (const p of [this.s.turn, other(this.s.turn)]) {
      for (const c of this.battle(p)) if (this.power(c.uid) <= 0) { this.say(`${this.name(c.uid)} has 0 Power.`); yield* this.toRetreat(c.uid, 'rule') }
    }
    for (const p of [0, 1] as Side[]) if (this.P(p).points >= RUSH) throw new Over(p, `${this.nm(p)} has 9 Rush Points on their Timeline.`)
    for (const p of [this.s.turn, other(this.s.turn)]) if (!this.P(p).deck.length) throw new Over(other(p), `${this.nm(p)} has no cards left in their deck.`)
  }

  // ---------- moves and effects you choose ----------
  moveSpots(p: Side, uid: number): (Slot | 'base')[] {
    const c = this.s.cs[uid]
    if (c.down || c.in === this.s.turnNo || c.moved === this.s.turnNo) return []
    if (this.inBattle(uid)) return this.P(p).base.length < BASE_MAX ? ['base'] : []
    if (this.where(uid) === 'base') return SLOTS.filter((z) => this.P(p).zone[z] == null)
    return []
  }
  private *bbMove(p: Side, uid: number, free = false): Gen<boolean> {
    const sp = free ? (this.inBattle(uid) ? (this.P(p).base.length < BASE_MAX ? ['base' as const] : []) : SLOTS.filter((z) => this.P(p).zone[z] == null)) : this.moveSpots(p, uid)
    if (!sp.length) return false
    let to = sp[0]
    if (sp.length > 1) {
      const o = yield* this.ask(p, 'place', `Move ${this.name(uid)} to which Battle Zone?`, sp.map((z) => ({ t: 'spot', slot: z, uid, label: z === 'base' ? 'BASE' : SLOT_NAME[z], w: 1 })))
      to = o.slot!
    }
    this.take(uid)
    if (to === 'base') this.P(p).base.push(uid)
    else this.P(p).zone[to] = uid
    if (!free) this.s.cs[uid].moved = this.s.turnNo
    this.say(`${this.name(uid)} moves to ${to === 'base' ? 'BASE' : SLOT_NAME[to]}.`, { t: 'move', p, uid })
    yield* this.fire({ on: 'move', uid })
    return true
  }
  /** ACTI (and COUNTER·ACTI) lines the player can use now. */
  actis(p: Side, counter: boolean): { uid: number; li: number }[] {
    const out: { uid: number; li: number }[] = []
    for (const uid of [...this.chars(p), ...this.P(p).hand]) {
      this.rl(uid).lines.forEach((l, li) => {
        if (!l.ok || !(counter ? l.kind === 'CACTI' : l.kind === 'ACTI' || l.kind === 'CACTI') || !this.inZone(uid, l.zone)) return
        if (l.times && !this.canUse(uid, l.times ? li : li, l.times)) return
        if (l.cond && !this.check(p, uid, l.cond, {})) return
        if (!this.stepPossible(p, uid, l.steps[0])) return
        out.push({ uid, li })
      })
    }
    return out
  }
  private stepPossible(p: Side, uid: number, st: Step): boolean {
    const P = this.P(p)
    switch (st.k) {
      case 'discard': return P.hand.filter((u) => (!st.f.notThis || u !== uid) && this.fits(u, st.f)).length >= st.n
      case 'retreatBase': return (st.set ? this.setCards(p) : P.base).length >= st.n
      case 'pruneRetreat': return P.retreat.filter((u) => this.fits(u, st.f)).length >= st.n
      case 'mill': return P.deck.length > st.n
      case 'cover': return this.where(uid) === 'base' && !this.s.cs[uid].down
      case 'selfPlace': return this.spots(p, st.to === 'battle').length > 0
      case 'mod': case 'retreat': case 'prune': return st.t.k === 'this' || st.t.k === 'that' || st.t.k === 'oppSlot' ? true : this.inPlace(st.t.sel.who === 'you' ? p : other(p), st.t.sel.place).some((u) => this.fits(u, st.t.k === 'sel' || st.t.k === 'all' ? st.t.sel.f : {}))
      default: return true
    }
  }
  private *useActi(p: Side, uid: number, li: number): Gen {
    const l = this.rl(uid).lines[li]
    if (l.times) this.use(uid, li)
    this.say(`${this.nm(p)} uses ${this.name(uid)}: ${l.text.replace(/^[^:]*:\s*/, '').slice(0, 160)}`, { t: 'effect', p, uid })
    yield* this.runLine(p, uid, l, {})
    yield* this.checks()
  }

  // ---------- the match ----------
  private *run(): Gen {
    const s = this.s
    for (const p of [0, 1] as Side[]) this.shuffle(this.P(p).deck)
    s.first = this.rand() < 0.5 ? 0 : 1
    s.turn = s.first
    this.say(`${this.nm(s.first)} goes first.`)
    for (const p of [s.first, other(s.first)]) this.draw(p, 6)
    for (const p of [s.first, other(s.first)]) yield* this.mulligan(p)
    for (;;) {
      s.turnNo++
      yield* this.turn()
      s.turn = other(s.turn)
    }
  }
  private *mulligan(p: Side): Gen {
    const P = this.P(p)
    const back: number[] = []
    for (;;) {
      const opts: Opt[] = P.hand.map((u) => ({ t: 'card', uid: u, label: `Put back ${this.name(u)}`, w: this.def(u).lv >= 5 ? 0.5 : 0.05 }))
      opts.unshift({ t: 'done', label: back.length ? `Done, draw ${back.length} new` : 'Keep this hand', w: 1.5 })
      const o = yield* this.ask(p, 'mulligan', back.length ? `${back.length} set aside. Choose more to put back, or finish.` : 'Mulligan: choose cards to put at the bottom of your deck and draw that many again, or keep your hand.', opts)
      if (o.t === 'done') break
      P.hand.splice(P.hand.indexOf(o.uid!), 1)
      back.push(o.uid!)
    }
    if (!back.length) { this.say(`${this.nm(p)} keeps their hand.`); return }
    for (const u of back) P.deck.unshift(u)
    this.say(`${this.nm(p)} puts back ${back.length} and draws again.`)
    for (let i = 0; i < back.length; i++) P.hand.push(P.deck.pop()!)
    this.shuffle(P.deck)
  }
  private *turn(): Gen {
    const s = this.s
    const p = s.turn
    s.calls = 0
    s.deployed = false
    s.phase = 'start'
    this.say(`Turn ${s.turnNo}: ${this.nm(p)}.`, { t: 'turn', p })
    yield* this.fire({ on: 'turnStart', uid: this.anyCard(p), also: ['oppTurnStart'] })
    this.draw(p, 2)
    yield* this.checks()
    s.phase = 'action'
    yield* this.action(p)
    if (!(s.turnNo === 1)) {
      s.phase = 'battle'
      yield* this.battlePhase(p)
    }
    s.phase = 'counter'
    yield* this.counterLoop(other(p), 'Counter Phase')
    s.phase = 'end'
    yield* this.fire({ on: 'turnEnd', uid: this.anyCard(p) })
    const P = this.P(p)
    while (P.hand.length > HAND_LIMIT) {
      const u = yield* this.pick(p, `Discard down to ${HAND_LIMIT} cards (${P.hand.length - HAND_LIMIT} to go).`, [...P.hand], false, (v) => 10 - this.def(v).lv)
      yield* this.toRetreat(u!, 'discard')
    }
    for (const c of s.cs) {
      c.mods = c.mods.filter((m) => m.turn == null || m.turn > s.turnNo)
      c.kws = c.kws.filter((m) => m.turn == null || m.turn > s.turnNo)
    }
    s.fight = null
  }
  private anyCard(p: Side) { const P = this.P(p); return P.deck[0] ?? P.hand[0] ?? P.retreat[0] ?? 0 }
  private maxCalls() { return this.s.turnNo === 1 ? 1 : 3 }
  private *action(p: Side): Gen {
    const s = this.s
    const P = this.P(p)
    for (;;) {
      const opts: Opt[] = []
      if (s.calls < this.maxCalls()) for (const u of P.hand) if (this.canCall(p, u)) opts.push({ t: 'call', uid: u, label: `Call ${this.name(u)} (Lv${this.lv(u)})`, w: 1 })
      if (!s.deployed && P.base.length < BASE_MAX && P.hand.length) opts.push({ t: 'deploy', label: 'Base Deployment: set a card face down, draw 1', w: 1 })
      for (const u of this.chars(p)) if (this.moveSpots(p, u).length) opts.push({ t: 'move', uid: u, label: `Move ${this.name(u)} to ${this.inBattle(u) ? 'BASE' : 'BATTLE'}`, w: 0.3 })
      for (const a of this.actis(p, false)) opts.push({ t: 'acti', uid: a.uid, n: a.li, label: `Use ${this.name(a.uid)}`, w: 0.7 })
      opts.push({ t: 'end', label: s.turnNo === 1 ? 'End your turn' : 'Go to Battle Phase', w: 0.2 })
      const o = yield* this.ask(p, 'main', `${this.nm(p)}'s Action Phase. Calls ${s.calls}/${this.maxCalls()}${s.deployed ? '' : ', Base Deployment ready'}.`, opts)
      if (o.t === 'end') return
      if (o.t === 'call') { if (yield* this.call(p, o.uid!, 'call')) s.calls++ }
      else if (o.t === 'deploy') {
        const u = yield* this.pick(p, 'Base Deployment: choose a card to set face down in BASE.', [...P.hand], true, (v) => 10 - this.def(v).lv)
        if (u != null) {
          this.take(u); this.reset(u); this.s.cs[u].down = true; this.s.cs[u].in = s.turnNo; P.base.push(u)
          s.deployed = true
          this.say(`${this.nm(p)} sets a card face down in BASE.`, { t: 'set', p })
          this.draw(p, 1)
        }
      } else if (o.t === 'move') yield* this.bbMove(p, o.uid!)
      else if (o.t === 'acti') yield* this.useActi(p, o.uid!, o.n!)
      yield* this.checks()
    }
  }
  /** Each player in turn may call a COUNTER character or use COUNTER·ACTI until both pass. */
  private *counterLoop(first: Side, label: string): Gen {
    let p = first
    let passes = 0
    while (passes < 2) {
      const opts = this.counterOpts(p)
      if (!opts.length) { passes++; p = other(p); continue }
      opts.push({ t: 'pass', label: 'Pass', w: 1 })
      const o = yield* this.ask(p, 'counter', `${label}: ${this.nm(p)} may respond.`, opts)
      if (o.t === 'pass') { passes++; p = other(p); continue }
      passes = 0
      if (o.t === 'ccall') { if (yield* this.call(p, o.uid!, 'counter')) this.s.counterCalled[p] = this.s.turnNo }
      else if (o.t === 'acti') yield* this.useActi(p, o.uid!, o.n!)
      else if (o.t === 'block') {
        this.use(o.uid!, -1)
        if (this.s.fight) { this.s.fight.target = o.uid!; this.s.fight.slot = this.slotOf(o.uid!)!; this.say(`${this.name(o.uid!)} blocks: the attack now targets it.`, { t: 'block', p, uid: o.uid! }) }
      }
      yield* this.checks()
      p = other(p)
    }
  }
  counterOpts(p: Side): Opt[] {
    const out: Opt[] = []
    if (this.s.counterCalled[p] !== this.s.turnNo) for (const u of this.P(p).hand) if (this.rl(u).counter && this.canCall(p, u)) out.push({ t: 'ccall', uid: u, label: `Counter call ${this.name(u)} (Lv${this.lv(u)})`, w: 1 })
    for (const a of this.actis(p, true)) out.push({ t: 'acti', uid: a.uid, n: a.li, label: `Use ${this.name(a.uid)}`, w: 0.6 })
    const f = this.s.fight
    if (f && this.own(f.att) !== p) {
      for (const c of this.battle(p)) {
        if (!this.rl(c.uid).block || c.uid === f.target || !this.canUse(c.uid, -1, 1) || !this.reaches(f.att, c.slot)) continue
        out.push({ t: 'block', uid: c.uid, label: `BLOCK with ${this.name(c.uid)}`, w: 1 })
      }
    }
    return out
  }
  /** R1 reaches the Front, R2 also the Wings, R3 and above also the Back. */
  reaches(att: number, slot: Slot) {
    const r = this.range(att)
    return slot === 'front' ? r >= 1 : slot === 'back' ? r >= 3 : r >= 2
  }
  /** What a character can attack: characters and empty zones in reach. */
  attackOpts(att: number): Opt[] {
    const q = other(this.own(att))
    const out: Opt[] = []
    const air = this.kws(att).some((k) => k === 'AIR ATTACK' || k === 'AIR STRIKE')
    for (const z of SLOTS) {
      if (!this.reaches(att, z)) continue
      const t = this.P(q).zone[z]
      if (t == null) out.push({ t: 'weak', slot: z, label: `Attack the empty ${SLOT_NAME[z]} (a weakness)`, w: 3 })
      else {
        out.push({ t: 'atk', uid: t, slot: z, label: `Attack ${this.name(t)} (${SLOT_NAME[z]}, Power ${this.power(t)})`, w: this.power(att) > this.power(t) ? 2 : 0.3 })
        if (air) out.push({ t: 'air', uid: t, slot: z, label: `AIR ATTACK the ${SLOT_NAME[z]} as a weakness`, w: 2.5 })
      }
    }
    return out
  }
  private *battlePhase(p: Side): Gen {
    this.say(`${this.nm(p)}'s Battle Phase.`, { t: 'phase', p })
    yield* this.rearrange(p)
    const order: Slot[] = ['front']
    const P = this.P(p)
    if (P.zone.wing1 != null && P.zone.wing2 != null) {
      const o = yield* this.ask(p, 'order', 'Which Wing attacks first?', [{ t: 'w1', label: `Left Wing: ${this.name(P.zone.wing1)}`, slot: 'wing1', w: 1 }, { t: 'w2', label: `Right Wing: ${this.name(P.zone.wing2)}`, slot: 'wing2', w: 1 }])
      order.push(...(o.t === 'w1' ? ['wing1', 'wing2'] as Slot[] : ['wing2', 'wing1'] as Slot[]))
    } else order.push('wing1', 'wing2')
    order.push('back')
    for (const z of order) {
      const att = P.zone[z]
      if (att == null) continue
      let tries = this.kws(att).includes('Double Attack') ? 2 : 1
      while (tries-- > 0) {
        if (P.zone[z] !== att || this.s.winner != null) break
        const opts = this.attackOpts(att)
        if (!opts.length) break
        opts.push({ t: 'skip', label: `Don't attack with ${this.name(att)}`, w: 0.2 })
        const o = yield* this.ask(p, 'attack', `${this.name(att)} (${SLOT_NAME[z]}, Power ${this.power(att)}, R${this.range(att)}) may attack.`, opts, [att])
        if (o.t === 'skip') break
        yield* this.attack(p, att, o)
      }
    }
  }
  private *rearrange(p: Side): Gen {
    const P = this.P(p)
    if (this.battle(p).length < 1) return
    const moved = new Set<number>()
    for (;;) {
      const opts: Opt[] = [{ t: 'done', label: 'Keep this line-up', w: 3 }]
      for (let i = 0; i < SLOTS.length; i++) for (let j = i + 1; j < SLOTS.length; j++) {
        const a = P.zone[SLOTS[i]], b = P.zone[SLOTS[j]]
        if (a == null && b == null) continue
        const would = new Set(moved); if (a != null) would.add(a); if (b != null) would.add(b)
        if (would.size > 4) continue
        opts.push({ t: 'swap', n: i * 4 + j, label: `Swap ${SLOT_NAME[SLOTS[i]]} and ${SLOT_NAME[SLOTS[j]]}`, w: 0.1 })
      }
      if (opts.length === 1) return
      const o = yield* this.ask(p, 'arrange', 'Rearrange your Battle Zones before attacking (up to 4 characters).', opts)
      if (o.t === 'done') return
      const a = SLOTS[Math.floor(o.n! / 4)], b = SLOTS[o.n! % 4]
      const x = P.zone[a], y = P.zone[b]
      P.zone[a] = y; P.zone[b] = x
      if (x != null) moved.add(x)
      if (y != null) moved.add(y)
      this.say(`${this.nm(p)} swaps ${SLOT_NAME[a]} and ${SLOT_NAME[b]}.`, { t: 'move', p })
    }
  }
  private *attack(p: Side, att: number, o: Opt): Gen {
    const q = other(p)
    const s = this.s
    s.fight = { att, target: o.t === 'weak' ? null : o.uid!, slot: o.slot as Slot, air: o.t === 'air' }
    this.s.cs[att].atk = s.turnNo
    this.say(o.t === 'weak' ? `${this.name(att)} attacks the empty ${SLOT_NAME[o.slot as Slot]}.` : `${this.name(att)} attacks ${this.name(o.uid!)}${o.t === 'air' ? ' from the air' : ''}.`, { t: 'attack', p, uid: att })
    yield* this.fire({ on: 'attack', uid: att, target: s.fight.target })
    if (s.fight.target != null) yield* this.fire({ on: 'attacked', uid: s.fight.target, that: att })
    yield* this.counterLoop(q, 'Counter Step')
    const f = s.fight
    if (!f || !this.inBattle(att)) { this.say('The attack ends.'); s.fight = null; return }
    // The target may have changed: re-target when it is no longer there or no longer what was attacked.
    const now = this.P(q).zone[f.slot]
    const stale = f.target == null ? now != null && !f.air : f.target !== now || !this.reaches(att, f.slot)
    if (stale) {
      const opts = this.attackOpts(att)
      if (!opts.length) { this.say('The attack has no target and ends.'); s.fight = null; return }
      const o2 = yield* this.ask(p, 'attack', `${this.name(att)}'s target changed. Choose a new target.`, opts, [att])
      s.fight = { att, target: o2.t === 'weak' ? null : o2.uid!, slot: o2.slot as Slot, air: o2.t === 'air' }
    }
    const g = s.fight!
    if (g.target == null || g.air) { yield* this.score(p, att); s.fight = null; return }
    const def = g.target
    const a = this.power(att), d = this.power(def)
    this.say(`Fight: ${this.name(att)} ${a} against ${this.name(def)} ${d}.`, { t: 'fight', p })
    if (a > d) {
      yield* this.toRetreat(def, 'fight')
      yield* this.fire({ on: 'yourWin', uid: att, that: att })
      if (this.kws(att).includes('ASSAULT') && this.inBattle(att)) yield* this.score(p, att)
    } else if (a < d) {
      yield* this.toRetreat(att, 'fight')
      yield* this.fire({ on: 'yourWin', uid: def, that: def })
    } else {
      const keepA = this.noBothLose(att) || this.kws(att).includes('QUICK ATTACK')
      const keepD = this.noBothLose(def)
      this.say('Both Lose.', { t: 'fight' })
      if (!keepD) yield* this.toRetreat(def, 'fight')
      if (!keepA) yield* this.toRetreat(att, 'fight')
    }
    s.fight = null
    yield* this.checks()
  }
  /** A successful attack on a weakness: the top Rush Point goes to the Timeline. */
  private *score(p: Side, att: number): Gen {
    const P = this.P(p)
    const n = Math.min(P.rush, this.kws(att).includes('ONSLAUGHT') ? 2 : 1)
    P.rush -= n
    P.points += n
    this.say(`${this.name(att)} attacks the weakness successfully: ${this.nm(p)} places ${n === 1 ? 'a Rush Point' : `${n} Rush Points`} (${P.points}/9).`, { t: 'point', p, uid: att })
    yield* this.checks()
  }
}

function fresh(): CS { return { down: false, in: -1, moved: -1, atk: -1, atks: 0, mods: [], kws: [], used: {}, called: false } }
/** Can some of these values add up to exactly `target`? */
export function subsetSum(vals: number[], target: number): boolean {
  if (target === 0) return true
  if (target < 0) return false
  let can = 1n
  const mask = (1n << BigInt(target + 1)) - 1n
  for (const v of vals) if (v > 0) can = (can | (can << BigInt(v))) & mask
  return ((can >> BigInt(target)) & 1n) === 1n
}

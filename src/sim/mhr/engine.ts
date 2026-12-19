// The MARVEL HERO RUSH rules engine, built to the official Comprehensive Rules V1.04 (English, updated 2026-09-30).
//
// - 50 character cards in at most 2 colors, up to 3 with the same name, plus 9 Rush Point cards.
// - BATTLE: one FRONT, two WING areas, one BACK. BASE holds up to 6 cards; face-down set cards count as Lv1 when paying a call.
// - Turn: start-of-turn effects, draw 2, Action Phase (Base Deployment once, up to 3 calls (1 on the first player's first
//   turn), one BATTLE-BASE Move per character, ACTI effects), Battle Phase (not on the first player's first turn),
//   Counter Phase, End Phase (end-of-turn effects, then "this turn" effects end, then discard down to 9).
// - Attack distance: FRONT to FRONT is 1, each step to a WING or BACK adds 1, on both sides (rule 303.2.a.4.3.1.1).
// - Triggered effects wait until the effect that set them off has finished; same-timing effects go turn player first, and each
//   player orders their own (rule 304.1).
// - Win with 9 Rush Points on your Timeline, or when your opponent's deck is empty.
//
// Card effects: lines the text reader understands (text.ts) and hand-written scripts for the rest (fx.ts) become one kind of
// effect object (Eff), so every card works the same way.
//
// The whole match is a generator: each yield is a question for one player (`req`), answered by index.
// All randomness comes from the setup's seed, so a match replays exactly from its answers.
import raw from '../../marvel.json' with { type: 'json' }
import { parse, type Filt, type Line, type Num, type Rules, type Sel, type Stat, type Step, type Tgt, type Zone } from './text.js'
import { scriptFor, type Script } from './fx.js'
import { sbCards, sbFlag, type SbBoard, type SbCard, type SbSide } from '../sandbox.js'
import { rockPaperScissors, wonLine, type Round } from '../rps.js'

export type Side = 0 | 1
export type Slot = 'front' | 'wing1' | 'wing2' | 'back'
export const SLOTS: Slot[] = ['front', 'wing1', 'wing2', 'back']
export const SLOT_NAME: Record<Slot, string> = { front: 'Front', wing1: 'Left Wing', wing2: 'Right Wing', back: 'Back' }
export type Phase = 'setup' | 'start' | 'action' | 'battle' | 'counter' | 'end' | 'over'
export const PHASE_LABEL: Record<Phase, string> = { setup: 'Setup', start: 'Start', action: 'Action Phase', battle: 'Battle Phase', counter: 'Counter Phase', end: 'End Phase', over: 'Match over' }
export type { Stat }

export type Def = { id: string; no: string; alt: number; name: string; set: string; rarity: string; color: string; lv: number; r: number; power: number; trait: string; text: string; pic: string }
export const DEFS = new Map<string, Def>((raw as Def[]).map((c) => [c.id, c]))
export const traits = (d: Def) => d.trait.split('/')

// ---------- effects ----------
export type Kind = 'TRIG' | 'AUTO' | 'ACTI' | 'CACTI'
/** Something that happened, which triggered effects look at. */
export type GE = {
  t: 'enter' | 'set' | 'attack' | 'attacked' | 'bbMove' | 'bMove' | 'retreat' | 'void' | 'hand' | 'deck' | 'win' | 'lose' | 'bothLose' | 'success' | 'turnStart' | 'turnEnd' | 'stat' | 'attach' | 'detach' | 'draw' | 'flip' | 'swap' | 'pointPlaced'
  uid?: number; p?: Side
  how?: 'call' | 'counter' | 'effect' | 'swap' | 'detach' | 'flip'
  from?: Z; fromP?: Side; to?: Z
  why?: 'fight' | 'cost' | 'effect' | 'discard' | 'mill' | 'rule' | 'limit' | 'follow'
  by?: number; byP?: Side; other?: number; host?: number; stat?: Stat; n?: number; target?: number | null; weak?: boolean; bottom?: boolean; down?: boolean
  /** On an attack: its target had already been attacked earlier in this turn. */
  again?: boolean
}
export type Ctx = { that?: number; target?: number | null; paid?: number; x?: number; e?: GE; [k: string]: unknown }
/** A continuous effect's result on one card or one player. */
export type App =
  | { to: number; stat: Stat; n: number }
  | { to: number; stat: Stat; set: number }
  | { to: number; kw: string }
  | { to: number; flag: string; v?: number }
  | { pl: Side; flag: string; v?: number }
export type Eff = {
  key: string; kind: Kind; zone: Zone; times: number; text: string; ok: boolean
  line?: Line
  on?: (m: MHR, e: GE, src: number, p: Side) => Ctx | null | false | undefined
  if?: (m: MHR, src: number, p: Side, ctx: Ctx) => boolean
  may?: boolean
  can?: (m: MHR, src: number, p: Side) => boolean
  run?: (m: MHR, src: number, p: Side, ctx: Ctx) => Gen<unknown>
  aura?: (m: MHR, src: number, p: Side) => App[]
  /** Not a real line of text: a keyword ability (lost with "loses its effects"). */
}
export type CardFx = { rules: Rules; effs: Eff[]; ok: boolean; unique: boolean; counter: boolean; block: boolean; kws: string[]; trig: boolean }
const CARD_FX = new Map<string, CardFx>()
/** Everything the engine knows about a card's text. */
export function cardFx(id: string): CardFx {
  const d = DEFS.get(id)
  const key = d?.no || id
  let c = CARD_FX.get(key)
  if (c) return c
  const r = parse(d?.text || '')
  const effs: Eff[] = r.lines.map((l, i) => {
    const sc: Script | undefined = scriptFor(key, i, l.text)
    const e: Eff = { key: `${i}`, kind: l.kind, zone: l.zone, times: l.times, text: l.text, ok: l.ok, line: l }
    if (sc) {
      Object.assign(e, sc)
      e.ok = sc.ok !== false
      if (sc.kind) e.kind = sc.kind
      if (sc.zone) e.zone = sc.zone
      if (sc.times != null) e.times = sc.times
      l.ok = e.ok
    } else if (l.ok) compileLine(e, l)
    return e
  })
  for (const e of effs) if (e.kind === 'TRIG' && !e.on) e.ok = false
  r.ok = effs.every((e) => e.ok)
  c = { rules: r, effs, ok: r.ok, unique: r.unique, counter: r.counter, block: r.block, kws: r.kws, trig: effs.some((e) => e.kind === 'TRIG' && e.ok) }
  CARD_FX.set(key, c)
  return c
}
/** What the engine understood of a card's text (the board marks lines it does not carry out). */
export function rules(id: string): Rules { return cardFx(id).rules }
/** Every line of the card's text is carried out by the simulator. */
export const playable = (id: string) => cardFx(id).ok

export type Z = Slot | 'base' | 'hand' | 'deck' | 'retreat' | 'void' | 'att'
export type PS = {
  deck: number[] // the last card is the top of the deck
  hand: number[]; base: number[]; retreat: number[]; void: number[]
  zone: Record<Slot, number | null>
  rush: number // Rush Point cards still in the Rush Deck
  points: number // Rush Point cards on the Timeline
}
type Mod = { stat: Stat; n?: number; set?: number; until: number | null; seq: number }
type Flag = { f: string; until: number | null; v?: number }
export type CS = {
  down: boolean; in: number; moved: number; atk: number; atks: number; hit: number
  extra: { turn: number; charOnly: boolean }[]
  mods: Mod[]; kws: { kw: string; until: number | null }[]; flags: Flag[]
  used: Record<string, [number, number]>; called: boolean
  host: number | null; att: number[]
  gained: { id: string; until: number | null }[]
  fought?: number; paid?: number
}
export type State = {
  ps: [PS, PS]; cards: string[]; owner: Side[]; cs: CS[]; loc: { z: Z; p: Side }[]
  turn: Side; first: Side; turnNo: number; phase: Phase; winner: Side | null; reason: string
  calls: number; deployed: boolean; counterCalled: [number, number]
  fight: { att: number; target: number | null; slot: Slot; air: boolean } | null
  seq: number; aseq: Record<string, number>
  pflags: [Flag[], Flag[]]
}
export type Opt = { t: string; label: string; uid?: number; slot?: Slot | 'base'; n?: number; w?: number }
export type Req = { p: Side; kind: string; text: string; opts: Opt[]; show?: number[]; /** Rock paper scissors thrown so far (src/sim/rps.ts). */ rps?: Round[]; /** One pick of several: the most cards, the fewest that must be chosen, and how many are already chosen. The table lets the player choose them all, then confirm. */ many?: Many }
export type Many = { n: number; min: number; at: number }
/** The table as it stood when an event happened, so the board can play a turn back one step at a time. */
export type View = { ps: [PS, PS]; down: boolean[]; pw: Record<number, number>; att: Record<number, number[]>; turn: Side; turnNo: number; phase: Phase; fight: State['fight'] }
export type Ev = { t: string; text: string; p?: Side; uid?: number; view?: View }
export type Setup = { seed: number; decks: [string[], string[]]; names: [string, string]; board?: SbBoard; /** Rock paper scissors decides who goes first (Jeff, 2026-12-15). Older games picked at random. */ rps?: boolean; /** Each character gets its attack opportunities back every turn (rule 303.2.a.4.4). Games started before this fix (2026-12-16) never gave them back, so their saves and replays keep the old count and still play back the same. */ turnAttacks?: boolean }
export type Gen<T = void> = Generator<Req, T, number>
type Pend = { src: number; eff: Eff; p: Side; ctx: Ctx; lb: boolean }
type Cache = { st: Map<number, { stat: Stat; n?: number; set?: number; key: string }[]>; kw: Map<number, Set<string>>; fl: Map<number, Map<string, number[]>>; pf: [Map<string, number[]>, Map<string, number[]>] }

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
export const cmp = (op: string, a: number, b: number) => (op === '>=' ? a >= b : op === '<=' ? a <= b : op === '<' ? a < b : op === '>' ? a > b : a === b)
export const other = (p: Side) => (1 - p) as Side
const HAND_LIMIT = 9
export const BASE_MAX = 6
const RUSH = 9
const DEPTH: Record<Slot, number> = { front: 0, wing1: 1, wing2: 1, back: 2 }
export const isSlot = (z: string): z is Slot => z === 'front' || z === 'wing1' || z === 'wing2' || z === 'back'
const BIG = 1e12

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
  private cache: Cache | null = null
  private building = false
  private pend: Pend[] = []
  private queue: Pend[] = []
  lastPaid = 0

  constructor(public setup: Setup) {
    this.rand = mulberry32(setup.seed)
    const cards: string[] = []
    const owner: Side[] = []
    const loc: { z: Z; p: Side }[] = []
    const mk = (p: Side, ids: string[]): PS => ({
      deck: ids.map((id) => { owner.push(p); loc.push({ z: 'deck', p }); return cards.push(id) - 1 }), hand: [], base: [], retreat: [], void: [],
      zone: { front: null, wing1: null, wing2: null, back: null }, rush: RUSH, points: 0,
    })
    // Sandbox: each zone of a hand-set board. In BASE and the BATTLE slots, a card marked `att` is attached to the
    // card before it. Face-down BASE cards carry `down`.
    const marks: { uid: number; c: SbCard; from: string }[] = []
    const fromBoard = (p: Side, S: SbSide): PS => {
      const add = (c: SbCard, z: Z, from: string = z) => { owner.push(p); loc.push({ z, p }); const u = cards.push(c.id) - 1; marks.push({ uid: u, c, from: p + from }); return u }
      const pile = (z: 'deck' | 'hand' | 'retreat' | 'void') => sbCards(S, z).map((c) => add(c, z))
      const P: PS = { deck: pile('deck'), hand: pile('hand'), base: [], retreat: pile('retreat'), void: pile('void'), zone: { front: null, wing1: null, wing2: null, back: null }, rush: RUSH, points: 0 }
      for (const z of ['base', ...SLOTS] as const) {
        for (const c of sbCards(S, z)) {
          if (sbFlag(c, 'att')) { add(c, 'att', z); continue }
          if (z === 'base') { if (P.base.length < BASE_MAX) P.base.push(add(c, 'base')) }
          else if (P.zone[z] == null) P.zone[z] = add(c, z)
        }
      }
      return P
    }
    const sb = setup.board
    const a = sb ? fromBoard(0, sb.sides[0]) : mk(0, setup.decks[0])
    const b = sb ? fromBoard(1, sb.sides[1]) : mk(1, setup.decks[1])
    this.s = {
      ps: [a, b], cards, owner, cs: cards.map(() => fresh()), loc, turn: 0, first: 0, turnNo: 0, phase: 'setup', winner: null, reason: '',
      calls: 0, deployed: false, counterCalled: [-1, -1], fight: null, seq: 0, aseq: {}, pflags: [[], []],
    }
    if (sb) {
      let host: number | null = null
      let at = ''
      for (const { uid, c, from } of marks) {
        const z = loc[uid].z
        if (from !== at) { at = from; host = null }
        if (z === 'att') {
          if (host == null) { loc[uid] = { z: 'retreat', p: owner[uid] }; this.s.ps[owner[uid]].retreat.push(uid); continue }
          this.s.cs[uid].host = host
          this.s.cs[host].att.push(uid)
          loc[uid] = { z: 'att', p: loc[host].p }
        } else if (z === 'base' || isSlot(z)) {
          host = uid
          if (z === 'base') this.s.cs[uid].down = sbFlag(c, 'down')
        } else host = null
      }
      for (const p of [0, 1] as Side[]) {
        const n = Math.max(0, Math.min(RUSH - 1, Math.floor(Number(sb.at['pts' + p]) || 0)))
        this.s.ps[p].points = n
        this.s.ps[p].rush = RUSH - n
      }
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
  fx(uid: number) { return cardFx(this.s.cards[uid]) }
  rl(uid: number) { return this.fx(uid).rules }
  own(uid: number) { return this.s.owner[uid] }
  name(uid: number) { return this.def(uid).name }
  /** Where a card is now. Attached cards say 'att'. */
  where(uid: number): Z { return this.s.loc[uid].z }
  /** Whose FIELD the card is on (its controller); off the field, its owner. */
  ctl(uid: number): Side { return this.s.loc[uid].p }
  /** "Your side" for a card's effect: its controller on the field, its owner off it (rule 301.47). */
  side(uid: number): Side { const z = this.where(uid); return z === 'hand' || z === 'deck' || z === 'retreat' || z === 'void' ? this.own(uid) : this.ctl(uid) }
  /** The card an attached card sits under, followed to the top. */
  hostOf(uid: number): number { let u = uid; for (let i = 0; i < 8 && this.s.cs[u].host != null; i++) u = this.s.cs[u].host!; return u }
  /** Where a card counts as being: attached cards count as in their host's area (rule 301.25.k). */
  area(uid: number): Z { return this.where(this.hostOf(uid)) }
  slotOf(uid: number): Slot | null { const w = this.where(uid); return isSlot(w) ? w : null }
  inBattle(uid: number) { return this.slotOf(uid) != null }
  /** A face-up character in BATTLE or BASE. */
  onField(uid: number) { const w = this.where(uid); return isSlot(w) || (w === 'base' && !this.s.cs[uid].down) }
  /** On the field in any form: characters, set cards, attached cards. */
  isOnField(uid: number) { const w = this.where(uid); return isSlot(w) || w === 'base' || w === 'att' }
  battle(p: Side) { return SLOTS.flatMap((z) => (this.P(p).zone[z] != null ? [{ uid: this.P(p).zone[z]!, slot: z }] : [])) }
  /** Face-up characters on the field (BATTLE and BASE). */
  chars(p: Side) { return [...this.battle(p).map((c) => c.uid), ...this.P(p).base.filter((u) => !this.s.cs[u].down)] }
  /** Everything on the field that can pay a calling cost: characters and set cards. */
  fieldCards(p: Side) { return [...this.battle(p).map((c) => c.uid), ...this.P(p).base] }
  setCards(p: Side) { return this.P(p).base.filter((u) => this.s.cs[u].down) }
  /** Cards attached to a character (in attach order). */
  attOf(uid: number) { return this.s.cs[uid].att }
  /** Every attached card on a player's field. */
  attached(p: Side) { return this.fieldCards(p).flatMap((u) => this.s.cs[u].att) }
  inZone(uid: number, z: Zone) {
    const w = this.area(uid)
    const down = this.s.cs[this.hostOf(uid)].down && this.where(uid) !== 'att' ? true : this.s.cs[uid].down
    switch (z) {
      case 'FIELD': return isSlot(w) || (w === 'base' && !down)
      case 'BATTLE': return isSlot(w)
      case 'BASE': return w === 'base' && !down
      case 'FRONT': return w === 'front'
      case 'BACK': return w === 'back'
      case 'WING': return w === 'wing1' || w === 'wing2'
      case 'HAND': return w === 'hand'
      case 'RETREAT': return w === 'retreat'
      case 'VOID': return w === 'void'
    }
  }
  zoneHas(z: Zone, w: Z | undefined) {
    if (!w) return false
    switch (z) {
      case 'FIELD': return isSlot(w) || w === 'base' || w === 'att'
      case 'BATTLE': return isSlot(w)
      case 'BASE': return w === 'base'
      case 'FRONT': return w === 'front'
      case 'BACK': return w === 'back'
      case 'WING': return w === 'wing1' || w === 'wing2'
      case 'HAND': return w === 'hand'
      case 'RETREAT': return w === 'retreat'
      case 'VOID': return w === 'void'
    }
  }

  // ---------- continuous effects ----------
  dirty() { this.cache = null }
  private effsLive(uid: number, lost: (u: number) => boolean): Eff[] {
    const c = this.s.cs[uid]
    if (c.down && this.where(uid) === 'base') return []
    if (lost(uid)) return []
    const out = this.fx(uid).effs
    if (!c.gained.length) return out
    return [...out, ...c.gained.flatMap((g) => cardFx(g.id).effs)]
  }
  /** The effects a card has right now: none face down or after losing its effects. */
  effs(uid: number): Eff[] { return this.effsLive(uid, (u) => this.lostFx(u)) }
  lostFx(uid: number) { return this.hasFlag(uid, 'lose') }
  /** Cards whose AUTO effects can apply: face-up on the field (with attached cards), and cards in HAND, RETREAT and VOID. */
  private auraSources(): number[] {
    const out: number[] = []
    for (const p of [0, 1] as Side[]) {
      const P = this.P(p)
      for (const u of this.fieldCards(p)) { if (!this.s.cs[u].down) out.push(u); out.push(...this.s.cs[u].att) }
      out.push(...P.hand, ...P.retreat, ...P.void)
    }
    return out
  }
  private build(prev: Cache | null): Cache {
    const c: Cache = { st: new Map(), kw: new Map(), fl: new Map(), pf: [new Map(), new Map()] }
    const was = this.cache
    this.cache = prev
    const lost = (u: number) => this.flagFrom(prev, u, 'lose')
    try {
      for (const src of this.auraSources()) {
        const effs = this.effsLive(src, lost)
        for (let i = 0; i < effs.length; i++) {
          const e = effs[i]
          if (e.kind !== 'AUTO' || !e.ok || !e.aura || !this.inZone(src, e.zone)) continue
          const p = this.side(src)
          let apps: App[]
          try { apps = e.aura(this, src, p) } catch { continue }
          apps.forEach((a, j) => {
            if ('pl' in a) { const m = c.pf[a.pl]; m.set(a.flag, [...(m.get(a.flag) || []), a.v ?? 1]); return }
            if ('stat' in a) {
              const key = `${src}:${e.key}:${j}:${a.to}:${a.stat}:${'set' in a ? 'c' : 'd'}`
              const l = c.st.get(a.to) || []
              l.push({ stat: a.stat, n: 'n' in a ? a.n : undefined, set: 'set' in a ? a.set : undefined, key })
              c.st.set(a.to, l)
            } else if ('kw' in a) { const s = c.kw.get(a.to) || new Set(); s.add(a.kw); c.kw.set(a.to, s) }
            else { const m = c.fl.get(a.to) || new Map(); m.set(a.flag, [...(m.get(a.flag) || []), a.v ?? 1]); c.fl.set(a.to, m) }
          })
        }
      }
    } finally { this.cache = was }
    return c
  }
  private get ac(): Cache {
    if (this.cache) return this.cache
    if (this.building) return EMPTY
    this.building = true
    try {
      // Two passes: the second sees the first's result, so effects that look at Power or Lv see continuous changes too.
      const one = this.build(null)
      this.cache = this.build(one)
    } finally { this.building = false }
    return this.cache
  }
  private flagFrom(c: Cache | null, uid: number, f: string) {
    if (this.s.cs[uid].flags.some((x) => x.f === f)) return true
    return !!c?.fl.get(uid)?.has(f)
  }
  /** Gives continuous effects their place in time (rule 301.41) at fixed points of the match, so replays match exactly. */
  private sync() {
    const c = this.ac
    const seen = new Set<string>()
    const fresh: { key: string; to: number; stat: Stat; change: boolean }[] = []
    for (const [to, l] of c.st) for (const a of l) { seen.add(a.key); if (!(a.key in this.s.aseq)) fresh.push({ key: a.key, to, stat: a.stat, change: a.set != null }) }
    for (const k of Object.keys(this.s.aseq)) if (!seen.has(k)) delete this.s.aseq[k]
    if (!fresh.length) return
    fresh.sort((a, b) => Number(a.change) - Number(b.change))
    let changed = false
    for (const f of fresh) {
      const seq = ++this.s.seq
      this.s.aseq[f.key] = seq
      if (f.change) {
        // A continuous change ends earlier increases and decreases from effects that resolved (rule 301.41.b).
        const cs = this.s.cs[f.to]
        const n = cs.mods.length
        cs.mods = cs.mods.filter((m) => m.stat !== f.stat || m.seq > seq)
        if (cs.mods.length !== n) changed = true
      }
    }
    if (changed) this.dirty()
  }
  hasFlag(uid: number, f: string) { return this.flagFrom(this.ac, uid, f) }
  flagVals(uid: number, f: string): number[] {
    return [...this.s.cs[uid].flags.filter((x) => x.f === f).map((x) => x.v ?? 1), ...(this.ac.fl.get(uid)?.get(f) || [])]
  }
  pflag(p: Side, f: string): number[] { return [...this.s.pflags[p].filter((x) => x.f === f).map((x) => x.v ?? 1), ...(this.ac.pf[p].get(f) || [])] }

  // ---------- numbers on a character ----------
  /** The value before the minimum of 0: reductions past 0 still count (rules 301.8 to 301.11). */
  raw(uid: number, k: Stat): number {
    const printed = k === 'power' ? this.def(uid).power : k === 'r' ? this.def(uid).r : this.def(uid).lv
    const cs = this.s.cs[uid]
    const autos = this.ac.st.get(uid)
    let base = printed, top = -1, autoTop = -1
    for (const m of cs.mods) if (m.stat === k && m.set != null && m.seq > top) { top = m.seq; base = m.set }
    if (autos) for (const a of autos) if (a.stat === k && a.set != null) {
      const seq = this.s.aseq[a.key] ?? BIG + 1
      if (seq > top) { top = seq; base = a.set }
      autoTop = Math.max(autoTop, seq)
    }
    let v = base
    for (const m of cs.mods) if (m.stat === k && m.n != null && m.seq > top) v += m.n
    // A character's own "Power-reductions are reduced by N" (a continuous effect) also lessens continuous reductions.
    const less = k === 'power' && autos ? this.flagVals(uid, 'lessReduce').reduce((a, b) => a + b, 0) : 0
    const dbl = k === 'power' && autos && this.flagVals(uid, 'doubleSelf').length ? 2 : 1
    if (autos) for (const a of autos) if (a.stat === k && a.n != null) { const seq = this.s.aseq[a.key] ?? BIG; if (seq > top) v += a.n < 0 ? dbl * (less ? Math.min(0, a.n + less) : a.n) : a.n }
    void autoTop
    return v
  }
  lv(uid: number) { return this.s.cs[uid].down && this.where(uid) === 'base' ? 1 : Math.max(0, this.raw(uid, 'lv')) }
  power(uid: number) { return Math.max(0, this.raw(uid, 'power')) }
  range(uid: number) { return Math.max(0, this.raw(uid, 'r')) }
  /** Injured: current Power on the field below its original but not 0 (rule 301.9). */
  injured(uid: number) { const p = this.power(uid); return p > 0 && p < this.def(uid).power }
  kws(uid: number): string[] {
    const lost = this.lostFx(uid)
    const out = lost ? [] : [...this.fx(uid).kws, ...this.s.cs[uid].gained.flatMap((g) => cardFx(g.id).kws)]
    if (!lost) for (const k of this.s.cs[uid].kws) out.push(k.kw)
    if (!lost) for (const k of this.ac.kw.get(uid) || []) out.push(k)
    return [...new Set(out)]
  }
  hasKw(uid: number, kw: string) { return this.kws(uid).includes(kw) }
  isUnique(uid: number) { return this.fx(uid).unique }
  canCounter(uid: number) { return !this.lostFx(uid) && (this.fx(uid).counter || this.hasKw(uid, 'COUNTER') || this.hasFlag(uid, 'counter')) }
  canBlock(uid: number) { return !this.lostFx(uid) && (this.fx(uid).block || this.hasKw(uid, 'BLOCK')) }
  noBothLose(uid: number) { return this.hasFlag(uid, 'noBothLose') || (this.s.turn === this.ctl(uid) && this.hasKw(uid, 'QUICK ATTACK')) }
  immune(uid: number) { return this.hasFlag(uid, 'immune') }

  /** The board right now: zones, piles, which BASE cards lie face down, and the Power of every character on the field. */
  view(): View {
    const s = this.s
    const pw: Record<number, number> = {}
    const att: Record<number, number[]> = {}
    for (const p of [0, 1] as Side[]) for (const u of this.fieldCards(p)) {
      if (!s.cs[u].down) pw[u] = this.power(u)
      if (s.cs[u].att.length) att[u] = [...s.cs[u].att]
    }
    return { ps: JSON.parse(JSON.stringify(s.ps)) as [PS, PS], down: s.cs.map((c) => c.down), pw, att, turn: s.turn, turnNo: s.turnNo, phase: s.phase, fight: s.fight ? { ...s.fight } : null }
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
  /** Takes a card out of wherever it is (an attached card leaves its host's stack). */
  private take(uid: number) {
    const l = this.s.loc[uid]
    const P = this.P(l.p)
    if (isSlot(l.z)) { if (P.zone[l.z] === uid) P.zone[l.z] = null }
    else if (l.z === 'att') {
      const h = this.s.cs[uid].host
      if (h != null) { const a = this.s.cs[h].att; const i = a.indexOf(uid); if (i >= 0) a.splice(i, 1) }
      this.s.cs[uid].host = null
    } else {
      const arr = P[l.z]
      const i = arr.indexOf(uid)
      if (i >= 0) arr.splice(i, 1)
    }
    this.dirty()
  }
  /** Puts a card somewhere; HAND, deck, RETREAT and VOID always belong to the card's owner. */
  private put(uid: number, z: Z, p: Side, bottom = false) {
    if (z === 'hand' || z === 'deck' || z === 'retreat' || z === 'void') p = this.own(uid)
    this.s.loc[uid] = { z, p }
    const P = this.P(p)
    if (isSlot(z)) P.zone[z] = uid
    else if (z !== 'att') { if (bottom) P[z].unshift(uid); else P[z].push(uid) }
    // Attached cards follow their host's controller.
    for (const a of this.s.cs[uid].att) this.s.loc[a] = { z: 'att', p }
    this.dirty()
  }
  /** Rebuilds the table of where each card is from the piles (after the CPU reshuffles hidden cards in a sample game). */
  relocate() {
    for (const p of [0, 1] as Side[]) {
      const P = this.P(p)
      for (const z of ['deck', 'hand', 'retreat', 'void', 'base'] as const) for (const u of P[z]) this.s.loc[u] = { z, p }
      for (const z of SLOTS) if (P.zone[z] != null) this.s.loc[P.zone[z]!] = { z, p }
    }
    for (let u = 0; u < this.s.cs.length; u++) for (const a of this.s.cs[u].att) { this.s.loc[a] = { z: 'att', p: this.s.loc[u].p }; this.s.cs[a].host = u }
    this.dirty()
  }
  /** A card leaving the field forgets everything that happened to it (rule 301.45.b). */
  private reset(uid: number) { const c = fresh(); c.used = this.s.cs[uid].used; c.att = this.s.cs[uid].att; this.s.cs[uid] = c; this.dirty() }
  /** Attached cards of a card that stops being a character go to RETREAT (rule 301.25.l). */
  private *dropAttached(uid: number): Gen {
    const list = [...this.s.cs[uid].att]
    this.s.cs[uid].att = []
    for (const a of list) {
      this.s.cs[a].host = null
      this.s.loc[a] = { z: 'retreat', p: this.own(a) }
      this.P(this.own(a)).retreat.push(a)
      this.reset(a)
      this.fire({ t: 'retreat', uid: a, from: 'att', why: 'follow' })
    }
  }
  /** Draws n cards. A card leaving the deck when it is empty is the deck running out (rule 103.1.b). */
  draw(p: Side, n: number) {
    const P = this.P(p)
    let got = 0
    for (let i = 0; i < n && P.deck.length; i++) { const u = P.deck[P.deck.length - 1]; this.take(u); this.put(u, 'hand', p); got++ }
    if (got) { this.say(`${this.nm(p)} draws ${got === 1 ? 'a card' : `${got} cards`}.`, { t: 'draw', p }); this.fire({ t: 'draw', p, n: got }) }
    return got
  }
  /** Moves a card off the field (or between off-field areas) to RETREAT, VOID, HAND or deck, with its attached cards. */
  private *leave(uid: number, to: 'retreat' | 'void' | 'hand' | 'deck', why: GE['why'], src?: number, bottom = false, winner?: number): Gen<boolean> {
    if (this.where(uid) === to && to !== 'deck') return false
    const from = this.where(uid)
    const fromP = this.ctl(uid)
    const field = from === 'base' || isSlot(from) || from === 'att'
    const wasDown = this.s.cs[uid].down
    const atts = [...this.s.cs[uid].att]
    this.s.cs[uid].att = []
    this.take(uid)
    if (field || from === 'hand') this.reset(uid)
    this.s.cs[uid].att = []
    this.put(uid, to, this.own(uid), bottom)
    // Attached cards follow to HAND or the deck, in attach order; anywhere else they go to RETREAT.
    for (const a of atts) {
      this.s.cs[a].host = null
      this.reset(a)
      if (to === 'hand' || to === 'deck') { this.put(a, to, this.own(a), bottom); this.fire({ t: to, uid: a, from: 'att', why: 'follow' }) }
      else { this.put(a, 'retreat', this.own(a)); this.fire({ t: 'retreat', uid: a, from: 'att', why: 'follow' }) }
    }
    const byP = src != null ? this.side(src) : undefined
    this.fire({ t: to === 'retreat' ? 'retreat' : to === 'void' ? 'void' : to, uid, from, fromP, why, by: src, byP, down: wasDown, weak: wasDown, bottom: to === 'deck' ? bottom : undefined, other: winner })
    return true
  }
  /** To RETREAT from wherever it is. */
  *retreat(uid: number, why: NonNullable<GE['why']> = 'effect', src?: number, winner?: number): Gen<boolean> {
    if (src != null && this.blocked(uid, 'noRetreat', src)) return false
    const from = this.where(uid)
    const wasName = this.label(uid)
    const ok = yield* this.leave(uid, 'retreat', why, src, false, winner)
    if (!ok) return false
    if (why === 'discard' || why === 'limit') this.say(`${this.nm(this.own(uid))} discards ${this.name(uid)}.`, { t: 'discard', p: this.own(uid), uid })
    else if (why === 'mill') this.say(`${this.name(uid)} is discarded from the top of ${this.nm(this.own(uid))}'s deck.`, { t: 'mill', p: this.own(uid), uid })
    else this.say(`${from === 'base' && wasName.startsWith('Face-down') ? 'A face-down set card' : this.name(uid)} is retreated${why === 'fight' ? ' after losing the fight' : why === 'cost' ? ' to pay for a call' : why === 'rule' ? ' (0 Power)' : ''}.`, { t: 'retreat', p: this.own(uid), uid })
    return true
  }
  /** Prune: to the VOID. */
  *prune(uid: number, src?: number): Gen<boolean> {
    if (src != null && this.blocked(uid, 'noPrune', src)) return false
    const ok = yield* this.leave(uid, 'void', 'effect', src)
    if (ok) this.say(`${this.name(uid)} is pruned (removed to the VOID).`, { t: 'prune', p: this.own(uid), uid })
    return ok
  }
  /** Back to its owner's HAND. */
  *toHand(uid: number, src?: number): Gen<boolean> {
    if (src != null && this.blocked(uid, 'noHand', src)) return false
    const from = this.where(uid)
    const ok = yield* this.leave(uid, 'hand', 'effect', src)
    if (ok) this.say(`${from === 'deck' ? 'A card' : this.name(uid)} goes ${from === 'deck' ? 'from the deck ' : ''}to ${this.nm(this.own(uid))}'s HAND.`, { t: 'note', p: this.own(uid), uid })
    return ok
  }
  /** To the top or bottom of its owner's deck. */
  *toDeck(uid: number, bottom: boolean, src?: number): Gen<boolean> {
    if (src != null && this.blocked(uid, 'noDeck', src)) return false
    const ok = yield* this.leave(uid, 'deck', 'effect', src, bottom)
    if (ok) this.say(`${this.name(uid)} goes to the ${bottom ? 'bottom' : 'top'} of ${this.nm(this.own(uid))}'s deck.`, { t: 'note', p: this.own(uid), uid })
    return ok
  }
  /** "Cannot be retreated / pruned ... by your opponent's effects" and Immunity-like protections. */
  blocked(uid: number, what: string, src: number) {
    if (!this.isOnField(uid)) return false
    if (this.shielded(uid, src)) return true
    for (const v of this.flagVals(uid, what)) {
      if (v === 1) return true // by any effect
      if (v === 2 && this.side(src) !== this.ctl(uid)) return true // by the opponent's effects
    }
    return false
  }
  /** Puts a character into a Battle Zone or BASE (by calling or by an effect). */
  *place(uid: number, to: Slot | 'base', p: Side, how: 'call' | 'effect' | 'counter' | 'swap' | 'detach' = 'effect', down = false, src?: number): Gen<boolean> {
    if (isSlot(to) && this.P(p).zone[to] != null) return false
    if (to === 'base' && this.P(p).base.length >= BASE_MAX) return false
    const from = this.where(uid)
    const fromP = this.ctl(uid)
    const atts = from === 'att' ? [] : [...this.s.cs[uid].att]
    this.take(uid)
    const keepState = from === 'base' || isSlot(from)
    if (!keepState) this.reset(uid)
    const c = this.s.cs[uid]
    c.att = atts
    if (!keepState) { c.in = this.s.turnNo; c.called = how === 'call' || how === 'counter' }
    c.down = down
    this.put(uid, to, p)
    if (down) {
      this.say(`${this.nm(p)} sets a card face down in BASE.`, { t: 'set', p })
      this.fire({ t: 'set', uid, p, from, fromP, by: src })
      return true
    }
    this.say(`${this.nm(p)} ${how === 'call' || how === 'counter' ? 'calls' : 'places'} ${this.name(uid)} into ${to === 'base' ? 'BASE' : SLOT_NAME[to]}${p !== this.own(uid) ? ` on ${this.nm(p)}'s side` : ''}.`, { t: 'call', p, uid })
    this.fire({ t: 'enter', uid, p, how, from, fromP, by: src, byP: src != null ? this.side(src) : undefined })
    return true
  }

  // ---------- questions ----------
  *ask(p: Side, kind: string, text: string, opts: Opt[], show?: number[], many?: Many): Gen<Opt> {
    if (!opts.length) throw new Error(`No options for ${kind}`)
    this.sync()
    const i = yield many ? { p, kind, text, opts, show, many } : { p, kind, text, opts, show }
    return opts[i]
  }
  *yesNo(p: Side, text: string, w = 1, show?: number[]): Gen<boolean> {
    const o = yield* this.ask(p, 'confirm', text, [{ t: 'yes', label: 'Yes', w }, { t: 'no', label: 'No', w: 0 }], show)
    return o.t === 'yes'
  }
  *pick(p: Side, text: string, uids: number[], optional: boolean, w?: (uid: number) => number, kind = 'pick', many?: Many): Gen<number | null> {
    if (!uids.length) return null
    const opts: Opt[] = uids.map((uid) => ({ t: 'card', uid, label: this.label(uid, p), w: w ? w(uid) : 1 }))
    if (optional) opts.push({ t: 'no', label: "Don't", w: 0.3 })
    const o = yield* this.ask(p, kind, text, opts, undefined, many)
    return o.t === 'card' ? o.uid! : null
  }
  /** Chooses up to n cards from a pool, one at a time. `min` cards must be chosen when possible. */
  *choose(p: Side, text: string, pool: number[], n: number, o: { min?: number; good?: boolean; w?: (u: number) => number } = {}): Gen<number[]> {
    const out: number[] = []
    const min = Math.min(o.min ?? n, pool.length)
    const w = o.w ?? ((u: number) => (o.good === false ? (this.ctl(u) === p ? 20 / this.worth(u) : this.worth(u)) : this.ctl(u) === p ? this.worth(u) : 20 / this.worth(u)))
    for (let i = 0; i < n; i++) {
      const left = pool.filter((u) => !out.includes(u))
      if (!left.length) break
      const most = Math.min(n, pool.length)
      const u = yield* this.pick(p, n > 1 ? `${text} (${out.length + 1} of up to ${n})` : text, left, i >= min, w, 'pick', most > 1 ? { n: most, min, at: out.length } : undefined)
      if (u == null) break
      out.push(u)
    }
    return out
  }
  label(uid: number, viewer?: Side) {
    const w = this.where(uid)
    if (this.s.cs[uid].down && w === 'base' && viewer !== this.ctl(uid)) return 'Face-down set card (BASE)'
    if (w === 'deck' && viewer !== this.own(uid)) return 'A card from the deck'
    const at = isSlot(w) ? ` (${SLOT_NAME[w]})` : w === 'base' ? (this.s.cs[uid].down ? ' (face-down in BASE)' : ' (BASE)') : w === 'retreat' ? ' (RETREAT)' : w === 'void' ? ' (VOID)' : w === 'att' ? ' (attached)' : w === 'deck' ? ' (deck)' : ''
    return `${this.name(uid)}${at}`
  }
  /** Where a character may go: empty Battle Zones, and BASE while it has room. */
  spots(p: Side, where: 'field' | 'battle' | 'base' = 'field'): (Slot | 'base')[] {
    const out: (Slot | 'base')[] = where === 'base' ? [] : SLOTS.filter((z) => this.P(p).zone[z] == null)
    if (where !== 'battle' && this.P(p).base.length < BASE_MAX) out.push('base')
    return out
  }
  *chooseSpot(p: Side, uid: number, where: 'field' | 'battle' | 'base' = 'field', chooser: Side = p, list?: (Slot | 'base')[]): Gen<Slot | 'base' | null> {
    const sp = list ?? this.spots(p, where)
    if (!sp.length) return null
    if (sp.length === 1) return sp[0]
    const o = yield* this.ask(chooser, 'place', `Where does ${this.name(uid)} go?`, sp.map((z) => ({ t: 'spot', slot: z, label: z === 'base' ? 'BASE' : SLOT_NAME[z], uid, w: z === 'base' ? 0.3 : 1 })))
    return o.slot as Slot | 'base'
  }

  // ---------- calling ----------
  /** UNIQUE: no other card with the same name on your FIELD (characters and attached cards). */
  uniqueBlocks(p: Side, uid: number) {
    const name = this.name(uid)
    const mine = [...this.chars(p), ...this.attached(p)].filter((u) => u !== uid && this.name(u) === name)
    if (!mine.length) return false
    return this.isUnique(uid) || mine.some((u) => this.isUnique(u))
  }
  /** Can the player pay this Lv exactly with the cards on their field? */
  private payable(p: Side, lv: number, uid: number) {
    if (lv <= 3) return true
    const vals = this.payers(p, uid).map((u) => this.lv(u))
    return subsetSum(vals, lv)
  }
  private payers(p: Side, uid: number) {
    // "You cannot retreat any of your characters with LvN or above to call a character this turn" (SP01-061).
    const hi = this.pflag(p, 'noPayLv')
    const max = hi.length ? Math.min(...hi) : 99
    return this.fieldCards(p).filter((u) => u !== uid && !(this.hasFlag(u, 'noPay')) && !(this.onField(u) && this.lv(u) >= max))
  }
  callLv(uid: number) { return this.lv(uid) }
  canCall(p: Side, uid: number) {
    if (this.hasFlag(uid, 'noCall') || this.pflag(p, 'noCall').length || this.uniqueBlocks(p, uid)) return false
    const lim = this.pflag(p, 'callLvMax')
    const lv = this.callLv(uid)
    if (lim.length && lv > Math.min(...lim)) return false
    if (lv <= 3) return this.spots(p).length > 0
    return this.payable(p, lv, uid)
  }
  *call(p: Side, uid: number, how: 'call' | 'counter', src?: number): Gen<boolean> {
    const lv = this.callLv(uid)
    let paid = 0
    const chosen: number[] = []
    if (lv > 3) {
      let need = lv
      while (need > 0) {
        const pool = this.payers(p, uid).filter((u) => !chosen.includes(u))
        const ok = pool.filter((u) => this.lv(u) <= need && subsetSum(pool.filter((v) => v !== u).map((v) => this.lv(v)), need - this.lv(u)))
        const opts: Opt[] = ok.map((u) => ({ t: 'card', uid: u, label: `${this.label(u, p)}, Lv${this.lv(u)}`, w: 1 }))
        if (!chosen.length) opts.push({ t: 'no', label: 'Cancel', w: 0 })
        if (!opts.length || (opts.length === 1 && opts[0].t === 'no')) return false
        const o = yield* this.ask(p, 'cost', `Calling ${this.name(uid)} (Lv${lv}): retreat cards whose Lv adds up to exactly ${lv}. ${need} to go.`, opts, [uid])
        if (o.t === 'no') return false
        chosen.push(o.uid!)
        need -= this.lv(o.uid!)
      }
      for (const u of chosen) yield* this.retreat(u, 'cost', src)
      paid = chosen.length
    }
    const to = yield* this.chooseSpot(p, uid)
    if (!to) return false
    this.lastPaid = paid
    this.s.cs[uid].in = this.s.turnNo
    yield* this.place(uid, to, p, how, false, src)
    this.s.cs[uid].paid = paid
    return true
  }

  // ---------- triggers ----------
  /** Notes every triggered effect an event sets off; they resolve later, when `flush` runs (rule 304.1.h). */
  fire(e: GE) {
    this.dirty()
    const pools: number[] = []
    for (const p of [0, 1] as Side[]) {
      const P = this.P(p)
      for (const u of this.fieldCards(p)) { pools.push(u); pools.push(...this.s.cs[u].att) }
      pools.push(...P.hand, ...P.retreat, ...P.void)
    }
    if (e.uid != null && !pools.includes(e.uid)) pools.push(e.uid)
    for (const src of pools) {
      if (!this.fx(src).trig && !this.s.cs[src].gained.length) continue
      const effs = this.effs(src)
      for (const eff of effs) {
        if (eff.kind !== 'TRIG' || !eff.ok || !eff.on) continue
        const here = this.inZone(src, eff.zone)
        // A card that has just left a zone still sees the event that moved it (it "looks back").
        const lb = !here && e.uid === src && this.zoneHas(eff.zone, e.from)
        if (!here && !lb) continue
        const p = lb ? (e.fromP ?? this.side(src)) : this.side(src)
        let ctx: Ctx | null | false | undefined
        try { ctx = eff.on(this, e, src, p) } catch { ctx = null }
        if (!ctx) continue
        ctx.e = e
        this.pend.push({ src, eff, p, ctx, lb })
      }
    }
  }
  /** Resolves every waiting triggered effect, the derived ones first (rule 304.1). */
  *flush(): Gen {
    let guard = 0
    for (;;) {
      yield* this.settle()
      if (this.pend.length) {
        const batch = this.pend
        this.pend = []
        const ordered = yield* this.orderBatch(batch)
        this.queue.unshift(...ordered)
      }
      if (!this.queue.length) return
      if (++guard > 400) { this.queue = []; this.pend = []; return }
      const t = this.queue.shift()!
      yield* this.resolve(t)
    }
  }
  /** Same-timing effects: the turn player's first; each player orders their own (rule 304.1.f-g). */
  private *orderBatch(batch: Pend[]): Gen<Pend[]> {
    const out: Pend[] = []
    for (const p of [this.s.turn, other(this.s.turn)]) {
      let mine = batch.filter((b) => b.p === p)
      while (mine.length > 1) {
        const same = mine.every((b) => b.src === mine[0].src && b.eff === mine[0].eff)
        if (same) break
        const o = yield* this.ask(p, 'torder', 'Several of your effects trigger at once. Which resolves first?', mine.map((b, i) => ({ t: 'trig', uid: b.src, n: i, label: `${this.name(b.src)}: ${shortText(b.eff.text)}`, w: 1 })))
        out.push(mine[o.n!])
        mine = mine.filter((_, i) => i !== o.n)
      }
      out.push(...mine)
    }
    return out
  }
  private *resolve(t: Pend): Gen {
    const { src, eff, ctx } = t
    const p = t.lb ? t.p : this.side(src)
    if (!t.lb && (!this.inZone(src, eff.zone) || !this.effs(src).includes(eff))) return
    if (eff.times && !this.canUse(src, eff.key, eff.times)) return
    if (eff.if && !eff.if(this, src, p, ctx)) return
    if (eff.may) {
      const ok = yield* this.yesNo(p, `${this.name(src)}: ${shortText(eff.text)}`, 1, [src])
      if (!ok) return
    }
    if (eff.times) this.use(src, eff.key)
    if (this.where(src) === 'hand') this.say(`${this.nm(p)} reveals ${this.name(src)} from their HAND.`, { t: 'note', p, uid: src })
    this.say(`${this.name(src)}: ${shortText(eff.text, 200)}`, { t: 'effect', p, uid: src })
    if (eff.run) yield* eff.run(this, src, p, ctx)
  }
  canUse(uid: number, key: string, times: number) { const u = this.s.cs[uid].used[key]; return !u || u[0] !== this.s.turnNo || u[1] < times }
  /** "This effect gets activation+1 this turn." */
  moreUse(uid: number, key: string) { const u = this.s.cs[uid].used[key]; if (u && u[0] === this.s.turnNo && u[1] > 0) u[1]-- }
  use(uid: number, key: string) { const u = this.s.cs[uid].used[key]; this.s.cs[uid].used[key] = u && u[0] === this.s.turnNo ? [u[0], u[1] + 1] : [this.s.turnNo, 1] }

  /** Things the rules check all the time: 0 Power retreats, 9 Rush Points win, an empty deck loses. */
  *settle(): Gen {
    for (let guard = 0; guard < 40; guard++) {
      this.sync()
      let any = false
      for (const p of [this.s.turn, other(this.s.turn)]) {
        for (const u of this.chars(p)) if (this.raw(u, 'power') <= 0) {
          this.say(`${this.name(u)} has 0 Power.`)
          yield* this.retreat(u, 'rule')
          any = true
        }
      }
      if (!any) break
    }
    for (const p of [this.s.turn, other(this.s.turn)]) if (this.P(p).points >= RUSH) throw new Over(p, `${this.nm(p)} has 9 Rush Points on their Timeline.`)
    for (const p of [this.s.turn, other(this.s.turn)]) if (!this.P(p).deck.length) throw new Over(other(p), `${this.nm(p)} has no cards left in their deck.`)
  }

  // ---------- what effects do (used by the parsed lines and the scripts) ----------
  /** How much a card matters: strong enemies are the ones to hit, strong friends the ones to help, weak friends the ones to give up. */
  worth(uid: number) { return 1 + (this.onField(uid) ? this.power(uid) : this.def(uid).power) / 1000 + this.lv(uid) + (this.inBattle(uid) ? 2 : 0) }
  /** Cards an effect from `src` may choose (Immunity: cannot be chosen by card effects, rule 301.39). */
  targetable(uids: number[], src: number) { return uids.filter((u) => u === src || !(this.isOnField(u) && (this.immune(u) || this.shielded(u, src)))) }
  /** "Cannot be affected by the effects of characters with LvN or below" (BP01-062). */
  shielded(uid: number, src: number) {
    if (uid === src || !this.isOnField(uid)) return false
    const v = this.flagVals(uid, 'shieldLv'), eq = this.flagVals(uid, 'shieldLvEq')
    if (!v.length && !eq.length) return false
    const lv = this.isOnField(src) || this.where(src) === 'hand' ? this.lv(src) : this.def(src).lv
    return v.some((n) => lv <= n) || eq.includes(lv)
  }
  /** Changes the current attack's target (an effect, or BLOCK). */
  setTarget(t: { uid: number | null; slot: Slot; air: boolean }) {
    const f = this.s.fight
    if (!f) return
    f.target = t.uid; f.slot = t.slot; f.air = t.air
    this.dirty()
    if (t.uid != null) { this.s.cs[t.uid].hit = this.s.turnNo; this.say(`The attack now targets ${this.name(t.uid)}.`, { t: 'note' }); this.fire({ t: 'attacked', uid: t.uid, other: f.att }) }
    else this.say(`The attack now targets the ${SLOT_NAME[t.slot]}.`, { t: 'note' })
  }
  /** Lv, R or Power + or - for this turn (or longer). Fires the "gets Power+" triggers (rule 301.40). */
  *mod(src: number, uid: number, stat: Stat, n: number, until: number | null = this.s.turnNo): Gen<boolean> {
    if (!this.isOnField(uid) && this.where(uid) !== 'hand') return false
    if (this.hasFlag(uid, `lose${stat}`) || this.shielded(uid, src)) return false
    if (stat === 'power' && n < 0) {
      // Effects that lessen or double Power reductions (rule order: lessen first, then double).
      const p = this.ctl(uid)
      const less = this.pflag(p, 'lessReduce').reduce((a, b) => a + b, 0) + this.flagVals(uid, 'lessReduce').reduce((a, b) => a + b, 0)
      if (less) n = Math.min(0, n + less)
      if (this.pflag(other(p), 'doubleReduce').length && this.side(src) === other(p)) n *= 2
      if (this.flagVals(uid, 'doubleSelf').length) n *= 2 // "Any Power-reductions to this card are doubled" (SP01-052)
      if (n === 0) return false
    }
    const c = this.s.cs[uid]
    c.mods.push({ stat, n, until, seq: ++this.s.seq })
    this.dirty()
    this.say(`${this.name(uid)} gets ${stat === 'power' ? 'Power' : stat === 'r' ? 'R' : 'Lv'}${n >= 0 ? '+' : ''}${n}${until === this.s.turnNo ? ' this turn' : until == null ? '' : ' until the next turn ends'}.`, { t: n >= 0 ? 'buff' : 'debuff', p: this.ctl(uid), uid })
    this.fire({ t: 'stat', uid, stat, n, by: src, byP: this.side(src) })
    return true
  }
  /** "Lv / R / Power changes to X" from an effect that resolved (rule 301.41.a). */
  setStat(src: number, uid: number, stat: Stat, v: number, until: number | null = this.s.turnNo) {
    const c = this.s.cs[uid]
    void src
    c.mods = c.mods.filter((m) => m.stat !== stat)
    c.mods.push({ stat, set: v, until, seq: ++this.s.seq })
    this.dirty()
    this.say(`${this.name(uid)}'s ${stat === 'power' ? 'Power' : stat === 'r' ? 'R' : 'Lv'} changes to ${v}.`, { t: 'note', p: this.ctl(uid), uid })
  }
  grant(uid: number, kw: string, until: number | null = this.s.turnNo) {
    if (this.lostFx(uid)) return false
    this.s.cs[uid].kws.push({ kw, until })
    this.dirty()
    this.say(`${this.name(uid)} gets ${kw}${until === this.s.turnNo ? ' this turn' : ''}.`, { t: 'buff', uid })
    return true
  }
  flag(uid: number, f: string, until: number | null = this.s.turnNo, v?: number) { this.s.cs[uid].flags.push({ f, until, v }); this.dirty() }
  playerFlag(p: Side, f: string, until: number | null = this.s.turnNo, v?: number) { this.s.pflags[p].push({ f, until, v }); this.dirty() }
  /** Gains another card's effects (rule 301.31; losing effects wins over gaining them). */
  gain(uid: number, id: string, until: number | null = this.s.turnNo) {
    if (this.lostFx(uid)) return false
    this.s.cs[uid].gained.push({ id, until })
    this.dirty()
    return true
  }
  /** Discards a card from HAND. */
  *discard(uid: number, src?: number): Gen<boolean> { if (this.where(uid) !== 'hand') return false; return yield* this.retreat(uid, 'discard', src) }
  /** Discards the top n cards of a deck. */
  *mill(p: Side, n: number, src?: number): Gen<number[]> {
    const out: number[] = []
    for (let i = 0; i < n && this.P(p).deck.length; i++) {
      const u = this.P(p).deck[this.P(p).deck.length - 1]
      out.push(u)
      yield* this.retreat(u, 'mill', src)
    }
    return out
  }
  /** Prunes the top (or bottom) n cards of a deck. */
  *pruneDeck(p: Side, n: number, bottom = false, src?: number): Gen<number[]> {
    const out: number[] = []
    for (let i = 0; i < n && this.P(p).deck.length; i++) {
      const d = this.P(p).deck
      const u = bottom ? d[0] : d[d.length - 1]
      out.push(u)
      yield* this.leave(u, 'void', 'effect', src)
      this.say(`${this.name(u)} is pruned from the ${bottom ? 'bottom' : 'top'} of ${this.nm(p)}'s deck.`, { t: 'prune', p, uid: u })
    }
    return out
  }
  /** The top n cards of a deck, top first. */
  top(p: Side, n: number) { const d = this.P(p).deck; return d.slice(Math.max(0, d.length - n)).reverse() }
  /** After looking at cards from the top of a deck: `top` goes back on top (the last one ends up on top), `bottom` goes under it one by one. */
  lookOrder(p: Side, top: number[], bottom: number[]) {
    const d = this.P(p).deck
    const all = new Set([...top, ...bottom])
    const keep = d.filter((u) => !all.has(u))
    d.length = 0
    for (const u of bottom) keep.unshift(u)
    d.push(...keep, ...top)
    this.dirty()
    if (top.length || bottom.length) this.say(`${this.nm(p)} puts ${top.length} card${top.length === 1 ? '' : 's'} back on top of the deck${bottom.length ? ` and ${bottom.length} on the bottom` : ''}.`, { t: 'note', p })
  }
  /** "Can attack once more in this turn." */
  extraAttack(uid: number, charOnly = false) { this.s.cs[uid].extra.push({ turn: this.s.turnNo, charOnly }) }
  /** Sets the top n cards of a deck face down into BASE. */
  *setTop(p: Side, n: number, src?: number): Gen<number> {
    let k = 0
    for (let i = 0; i < n && this.P(p).deck.length && this.P(p).base.length < BASE_MAX; i++) {
      const u = this.P(p).deck[this.P(p).deck.length - 1]
      yield* this.place(u, 'base', p, 'effect', true, src)
      k++
    }
    return k
  }
  /** Turns a face-up BASE character face down (cover). It forgets what happened to it (rule 301.14). */
  *cover(uid: number, src?: number): Gen<boolean> {
    if (this.where(uid) !== 'base' || this.s.cs[uid].down) return false
    if (src != null && this.blocked(uid, 'noCover', src)) return false
    yield* this.dropAttached(uid)
    this.reset(uid)
    this.s.cs[uid].down = true
    this.dirty()
    this.say(`${this.name(uid)} is turned face down in BASE.`, { t: 'set', p: this.ctl(uid) })
    this.fire({ t: 'flip', uid, how: 'flip', by: src })
    return true
  }
  /** Flips a face-down set card face up; a UNIQUE clash reveals it instead (rule 301.22.d). */
  *flipUp(uid: number, src?: number): Gen<boolean> {
    if (this.where(uid) !== 'base' || !this.s.cs[uid].down) return false
    const p = this.ctl(uid)
    if (this.uniqueBlocks(p, uid)) { this.say(`${this.nm(p)} reveals the set card ${this.name(uid)} (it cannot be flipped face up because of UNIQUE).`, { t: 'note', p, uid }); return false }
    this.s.cs[uid].down = false
    this.s.cs[uid].in = -1 // a flipped card may still take a BATTLE-BASE Move this turn (rule 301.22.b)
    this.dirty()
    this.say(`${this.nm(p)} flips ${this.name(uid)} face up in BASE.`, { t: 'call', p, uid })
    this.fire({ t: 'enter', uid, p, how: 'flip', from: 'base', fromP: p, by: src })
    return true
  }
  /** Attaches a card under a character (rule 301.25). */
  *attach(uid: number, host: number, src?: number): Gen<boolean> {
    if (uid === host || !this.onField(host) || this.s.cs[host].host === uid) return false
    const from = this.where(uid)
    const fromP = this.ctl(uid)
    const own = [...this.s.cs[uid].att]
    this.s.cs[uid].att = []
    this.take(uid)
    if (from !== 'base' && !isSlot(from)) this.reset(uid)
    else { const c = fresh(); c.used = this.s.cs[uid].used; this.s.cs[uid] = c }
    this.s.cs[uid].att = []
    this.s.cs[uid].host = host
    this.s.cs[host].att.push(uid)
    this.s.loc[uid] = { z: 'att', p: this.ctl(host) }
    // A card that becomes attached is no longer a character: its own attached cards go to RETREAT.
    for (const a of own) { this.s.cs[a].host = null; this.reset(a); this.put(a, 'retreat', this.own(a)); this.fire({ t: 'retreat', uid: a, from: 'att', why: 'follow' }) }
    this.dirty()
    this.say(`${this.name(uid)} is attached to ${this.name(host)}.`, { t: 'note', p: this.ctl(host), uid })
    this.fire({ t: 'attach', uid, host, from, fromP, by: src, byP: src != null ? this.side(src) : undefined })
    return true
  }
  /** Detaches a card into a Battle Zone or BASE: it becomes a character again (rule 301.26). */
  *detach(uid: number, to: Slot | 'base', src?: number): Gen<boolean> {
    if (this.where(uid) !== 'att') return false
    const p = this.ctl(uid)
    return yield* this.place(uid, to, p, 'detach', false, src)
  }
  /** BATTLE-BASE Move or BATTLE Move by an effect or by the player. */
  *moveTo(uid: number, to: Slot | 'base', src?: number, side?: Side): Gen<boolean> {
    const from = this.where(uid)
    const p = this.ctl(uid)
    // `side`: the field it moves to, when an effect moves it to the other player's field (SP01-042).
    const q = side ?? p
    if (!(isSlot(from) || from === 'base') || this.s.cs[uid].down) return false
    if (this.hasFlag(uid, 'noMove')) return false
    if (isSlot(to) && this.P(q).zone[to] != null) return false
    if (to === 'base' && ((from === 'base' && q === p) || this.P(q).base.length >= BASE_MAX)) return false
    this.take(uid)
    this.put(uid, to, q)
    this.say(`${this.name(uid)} moves to ${q !== p ? `${this.nm(q)}'s ` : ''}${to === 'base' ? 'BASE' : SLOT_NAME[to]}.`, { t: 'move', p: q, uid })
    const bb = from === 'base' || to === 'base'
    this.fire({ t: bb ? 'bbMove' : 'bMove', uid, from, fromP: p, to, by: src })
    return true
  }
  /** Swaps two cards' places, states and attached cards (rule 301.18). */
  *swap(a: number, b: number, src?: number): Gen<boolean> {
    const la = { ...this.s.loc[a] }, lb = { ...this.s.loc[b] }
    const field = (z: Z) => isSlot(z) || z === 'base'
    if ((field(la.z) && this.hasFlag(a, 'noMove')) || (field(lb.z) && this.hasFlag(b, 'noMove'))) return false
    if (la.z === 'att' || lb.z === 'att') {
      // A character and one of its attached cards trade places: the attached card becomes the character.
      const [att, host] = la.z === 'att' ? [a, b] : [b, a]
      if (this.s.cs[att].host !== host) return false
      const hz = this.where(host), hp = this.ctl(host)
      if (!field(hz)) return false
      const others = this.s.cs[host].att.filter((x) => x !== att)
      const st = this.s.cs[host]
      this.take(att)
      this.take(host)
      const ca = this.s.cs[att]
      this.s.cs[att] = { ...st, att: [], host: null }
      this.s.cs[host] = { ...ca, att: [], host: null, used: st.used }
      this.put(att, hz, hp)
      this.s.cs[host].host = att
      this.s.cs[att].att = [host, ...others]
      for (const o of others) this.s.cs[o].host = att
      for (const x of this.s.cs[att].att) this.s.loc[x] = { z: 'att', p: hp }
      this.dirty()
      this.say(`${this.name(att)} and ${this.name(host)} swap places.`, { t: 'move', p: hp, uid: att })
      this.fire({ t: 'enter', uid: att, p: hp, how: 'swap', from: 'att', fromP: hp, by: src })
      this.fire({ t: 'attach', uid: host, host: att, from: hz, fromP: hp, by: src })
      return true
    }
    // Take both out, then put each where the other was.
    const sa = this.s.cs[a], sb = this.s.cs[b]
    const attA = [...sa.att], attB = [...sb.att]
    this.take(a); this.take(b)
    const idx = (l: { z: Z; p: Side }, u: number) => (field(l.z) || l.z === 'att' ? -1 : this.P(l.p)[l.z as 'hand'].indexOf(u))
    void idx
    if (field(la.z) && field(lb.z)) { this.s.cs[a] = { ...sb, used: sa.used, att: attB }; this.s.cs[b] = { ...sa, used: sb.used, att: attA } }
    else {
      // Off the field, a card returns to its plain state; on it, it takes the other card's state.
      const fa = fresh(); fa.used = sa.used
      const fb = fresh(); fb.used = sb.used
      this.s.cs[a] = field(lb.z) ? { ...sb, used: sa.used, att: attB } : { ...fa, att: [] }
      this.s.cs[b] = field(la.z) ? { ...sa, used: sb.used, att: attA } : { ...fb, att: [] }
      if (!field(lb.z)) for (const x of attA) { this.s.cs[x].host = null; this.reset(x); this.put(x, 'retreat', this.own(x)) }
      if (!field(la.z)) for (const x of attB) { this.s.cs[x].host = null; this.reset(x); this.put(x, 'retreat', this.own(x)) }
    }
    for (const x of this.s.cs[a].att) this.s.cs[x].host = a
    for (const x of this.s.cs[b].att) this.s.cs[x].host = b
    this.put(a, lb.z, lb.p)
    this.put(b, la.z, la.p)
    this.dirty()
    this.say(`${this.label(a)} and ${this.label(b)} swap places.`, { t: 'move', uid: a })
    // Rule 301.18.d-g: between two field cards both move; a card coming from HAND or the deck is placed, the other moves;
    // between two other areas both are placed.
    const ev = (u: number, from: { z: Z; p: Side }, to: { z: Z; p: Side }, placed: boolean) => {
      if (!field(to.z)) { this.fire({ t: to.z === 'retreat' ? 'retreat' : to.z === 'void' ? 'void' : to.z === 'hand' ? 'hand' : 'deck', uid: u, from: from.z, fromP: from.p, why: 'effect', by: src }); return }
      if (placed) this.fire({ t: 'enter', uid: u, p: to.p, how: 'swap', from: from.z, fromP: from.p, by: src, byP: src != null ? this.side(src) : undefined })
      else this.fire({ t: field(from.z) && (from.z === 'base') !== (to.z === 'base') ? 'bbMove' : 'bMove', uid: u, from: from.z, fromP: from.p, to: to.z, by: src })
    }
    const both = field(la.z) && field(lb.z)
    const handA = la.z === 'hand' || la.z === 'deck', handB = lb.z === 'hand' || lb.z === 'deck'
    ev(a, la, lb, !both && (handA || !handB))
    ev(b, lb, la, !both && (handB || !handA))
    this.fire({ t: 'swap', uid: a, other: b, by: src })
    return true
  }
  /** Shows cards to both players. */
  reveal(uids: number[], p: Side) { if (uids.length) this.say(`${this.nm(p)} reveals ${uids.map((u) => this.name(u)).join(', ')}.`, { t: 'note', p }) }
  /** Places Rush Points on a player's Timeline (from their Rush Point Deck). */
  *points(p: Side, n: number, by?: number): Gen<number> {
    const P = this.P(p)
    const k = Math.min(P.rush, n)
    P.rush -= k
    P.points += k
    if (k) this.fire({ t: 'pointPlaced', p, n: k, by })
    return k
  }

  // ---------- moves and effects you choose ----------
  moveSpots(p: Side, uid: number): (Slot | 'base')[] {
    const c = this.s.cs[uid]
    if (c.down || c.in === this.s.turnNo || c.moved === this.s.turnNo || this.hasFlag(uid, 'noMove') || this.hasFlag(uid, 'noBB')) return []
    if (this.inBattle(uid)) return this.P(p).base.length < BASE_MAX ? ['base'] : []
    if (this.where(uid) === 'base') return SLOTS.filter((z) => this.P(p).zone[z] == null)
    return []
  }
  *bbMove(p: Side, uid: number, free = false, src?: number, chooser: Side = p): Gen<boolean> {
    const sp = free ? (this.hasFlag(uid, 'noMove') ? [] : this.inBattle(uid) ? (this.P(p).base.length < BASE_MAX ? ['base' as const] : []) : this.where(uid) === 'base' ? SLOTS.filter((z) => this.P(p).zone[z] == null) : []) : this.moveSpots(p, uid)
    if (!sp.length) return false
    let to = sp[0]
    if (sp.length > 1) {
      const o = yield* this.ask(chooser, 'place', `Move ${this.name(uid)} to which Battle Zone?`, sp.map((z) => ({ t: 'spot', slot: z, uid, label: z === 'base' ? 'BASE' : SLOT_NAME[z], w: 1 })))
      to = o.slot!
    }
    const ok = yield* this.moveTo(uid, to, src)
    if (ok && !free) this.s.cs[uid].moved = this.s.turnNo
    return ok
  }
  /** ACTI (and COUNTER·ACTI) effects the player can use now. */
  actis(p: Side, counter: boolean): { uid: number; eff: Eff }[] {
    const out: { uid: number; eff: Eff }[] = []
    const P = this.P(p)
    const pool = [...this.fieldCards(p).flatMap((u) => [u, ...this.s.cs[u].att]), ...P.hand, ...P.retreat, ...P.void]
    for (const uid of pool) {
      if (this.side(uid) !== p) continue
      for (const eff of this.effs(uid)) {
        if (!eff.ok || !(counter ? eff.kind === 'CACTI' : eff.kind === 'ACTI' || eff.kind === 'CACTI') || !this.inZone(uid, eff.zone)) continue
        if (eff.times && !this.canUse(uid, eff.key, eff.times)) continue
        if (eff.if && !eff.if(this, uid, p, {})) continue
        let can = true
        try { can = eff.can ? eff.can(this, uid, p) : true } catch { can = false }
        if (!can) continue
        out.push({ uid, eff })
      }
    }
    return out
  }
  private *useActi(p: Side, uid: number, eff: Eff): Gen {
    if (eff.times) this.use(uid, eff.key)
    if (this.where(uid) === 'hand') this.say(`${this.nm(p)} reveals ${this.name(uid)} from their HAND.`, { t: 'note', p, uid })
    this.say(`${this.nm(p)} uses ${this.name(uid)}: ${shortText(eff.text, 200)}`, { t: 'effect', p, uid })
    if (eff.run) yield* eff.run(this, uid, p, {})
    yield* this.flush()
  }

  // ---------- the match ----------
  /** The table as a sandbox board, so a match in progress can be opened in the sandbox editor. */
  board(): SbBoard {
    const s = this.s
    const c = (u: number, f?: Record<string, boolean>): SbCard => (f && Object.values(f).some(Boolean) ? { id: s.cards[u], f } : { id: s.cards[u] })
    const withAtt = (u: number, f?: Record<string, boolean>) => [c(u, f), ...s.cs[u].att.map((a) => c(a, { att: true }))]
    const side = (P: PS): SbSide => {
      const o: SbSide = {
        deck: P.deck.map((u) => c(u)), hand: P.hand.map((u) => c(u)), retreat: P.retreat.map((u) => c(u)), void: P.void.map((u) => c(u)),
        base: P.base.flatMap((u) => withAtt(u, { down: s.cs[u].down })),
      }
      for (const z of SLOTS) o[z] = P.zone[z] != null ? withAtt(P.zone[z]!) : []
      return o
    }
    return {
      v: 1, sides: [side(s.ps[0]), side(s.ps[1])],
      at: { turn: s.turn, turnNo: Math.max(1, s.turnNo), start: s.phase === 'action' ? 'action' : 'turn', pts0: s.ps[0].points, pts1: s.ps[1].points },
    }
  }

  private *run(): Gen {
    const s = this.s
    const sb = this.setup.board
    if (sb) {
      // Sandbox: the board is already laid out, so skip the coin toss, the opening hands and the mulligan.
      s.turn = Number(sb.at.turn) === 1 ? 1 : 0
      const no = Math.max(1, Math.floor(Number(sb.at.turnNo) || 1))
      s.first = no % 2 === 1 ? s.turn : other(s.turn)
      s.turnNo = no - 1
      this.say('Sandbox: the match starts from a board set up by hand.')
      let skip = sb.at.start === 'action'
      for (;;) {
        s.turnNo++
        yield* this.turn(skip)
        skip = false
        s.turn = other(s.turn)
      }
    }
    for (const p of [0, 1] as Side[]) this.shuffle(this.P(p).deck)
    s.first = this.rand() < 0.5 ? 0 : 1
    if (this.setup.rps) {
      this.sync()
      const { winner: w, rounds } = yield* rockPaperScissors(this.setup.names, 'who goes first', (text, won) => this.say(text, won == null ? { t: 'note' } : { t: 'rps', p: won }))
      const opts: Opt[] = [{ t: 'first', label: 'Go first', w: 1 }, { t: 'second', label: 'Go second', w: 0 }]
      const i = yield { p: w, kind: 'first', text: `${wonLine(this.setup.names, w)} Go first or second?`, opts, rps: rounds }
      s.first = opts[i]?.t === 'second' ? other(w) : w
      this.say(`${this.nm(w)} ${this.nm(w) === 'You' ? 'choose' : 'chooses'} to go ${s.first === w ? 'first' : 'second'}.`)
    }
    s.turn = s.first
    this.say(`${this.nm(s.first)} ${this.nm(s.first) === 'You' ? 'go' : 'goes'} first.`)
    for (const p of [s.first, other(s.first)]) { for (let i = 0; i < 6; i++) { const d = this.P(p).deck; const u = d[d.length - 1]; this.take(u); this.put(u, 'hand', p) } }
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
      const opts: Opt[] = P.hand.filter((u) => !back.includes(u)).map((u) => ({ t: 'card', uid: u, label: `Put back ${this.name(u)}`, w: this.def(u).lv >= 5 ? 0.5 : 0.05 }))
      opts.unshift({ t: 'done', label: back.length ? `Done, draw ${back.length} new` : 'Keep this hand', w: 1.5 })
      const o = yield* this.ask(p, 'mulligan', back.length ? `${back.length} set aside. Choose more to put back, or finish.` : 'Mulligan: choose cards to put at the bottom of your deck and draw that many again, or keep your hand.', opts)
      if (o.t === 'done') break
      back.push(o.uid!)
    }
    if (!back.length) { this.say(`${this.nm(p)} keeps their hand.`); return }
    for (const u of back) { this.take(u); this.put(u, 'deck', p, true) }
    this.say(`${this.nm(p)} puts back ${back.length} and draws again.`)
    for (let i = 0; i < back.length; i++) { const d = P.deck; const u = d[d.length - 1]; this.take(u); this.put(u, 'hand', p) }
    this.shuffle(P.deck)
  }
  /** `skip` (sandbox only) leaves out the start of the turn and its draw, so the board starts as it was set. */
  private *turn(skip = false): Gen {
    const s = this.s
    const p = s.turn
    s.calls = 0
    s.deployed = false
    s.phase = 'start'
    this.dirty()
    this.say(`Turn ${s.turnNo}: ${this.nm(p)}.`, { t: 'turn', p })
    if (!skip) {
      this.fire({ t: 'turnStart', p })
      yield* this.flush()
      this.draw(p, 2)
      yield* this.flush()
    }
    s.phase = 'action'
    this.dirty()
    yield* this.action(p)
    if (s.turnNo !== 1 && !this.pflag(p, 'skipBattle').length) {
      s.phase = 'battle'
      this.dirty()
      yield* this.battlePhase(p)
    }
    s.fight = null
    s.phase = 'counter'
    this.dirty()
    yield* this.counterLoop(other(p), 'Counter Phase')
    s.phase = 'end'
    this.dirty()
    // End Phase: end-of-turn effects, then "this turn" effects end, then discard down to 9 (rule 303.2.a.6).
    this.fire({ t: 'turnEnd', p })
    yield* this.flush()
    for (const c of s.cs) {
      c.mods = c.mods.filter((m) => m.until == null || m.until > s.turnNo)
      c.kws = c.kws.filter((m) => m.until == null || m.until > s.turnNo)
      c.flags = c.flags.filter((m) => m.until == null || m.until > s.turnNo)
      c.gained = c.gained.filter((m) => m.until == null || m.until > s.turnNo)
      c.extra = []
    }
    for (const q of [0, 1] as Side[]) s.pflags[q] = s.pflags[q].filter((m) => m.until == null || m.until > s.turnNo)
    this.dirty()
    yield* this.flush()
    const P = this.P(p)
    while (P.hand.length > HAND_LIMIT) {
      const u = yield* this.pick(p, `Discard down to ${HAND_LIMIT} cards (${P.hand.length - HAND_LIMIT} to go).`, [...P.hand], false, (v) => 10 - this.def(v).lv)
      yield* this.retreat(u!, 'limit')
    }
    yield* this.flush()
    s.fight = null
  }
  private maxCalls() { return this.s.turnNo === 1 ? 1 : 3 }
  private *action(p: Side): Gen {
    const s = this.s
    const P = this.P(p)
    for (;;) {
      yield* this.flush()
      const opts: Opt[] = []
      if (s.calls < this.maxCalls()) for (const u of P.hand) if (this.canCall(p, u)) opts.push({ t: 'call', uid: u, label: `Call ${this.name(u)} (Lv${this.callLv(u)})`, w: 1 })
      if (!s.deployed && P.base.length < BASE_MAX && P.hand.length) opts.push({ t: 'deploy', label: 'Base Deployment: set a card face down, draw 1', w: 1 })
      for (const u of this.chars(p)) if (this.moveSpots(p, u).length) opts.push({ t: 'move', uid: u, label: `Move ${this.name(u)} to ${this.inBattle(u) ? 'BASE' : 'BATTLE'}`, w: 0.3 })
      this.actis(p, false).forEach((a, i) => opts.push({ t: 'acti', uid: a.uid, n: i, label: `Use ${this.name(a.uid)}${this.where(a.uid) === 'hand' ? ' (from HAND)' : this.where(a.uid) === 'retreat' ? ' (from RETREAT)' : ''}: ${shortText(a.eff.text, 60)}`, w: 0.7 }))
      opts.push({ t: 'end', label: s.turnNo === 1 ? 'End your turn' : 'Go to Battle Phase', w: 0.2 })
      const o = yield* this.ask(p, 'main', `${this.nm(p)}'s Action Phase. Calls ${s.calls}/${this.maxCalls()}${s.deployed ? '' : ', Base Deployment ready'}.`, opts)
      if (o.t === 'end') return
      if (o.t === 'call') { if (yield* this.call(p, o.uid!, 'call')) s.calls++ }
      else if (o.t === 'deploy') {
        const u = yield* this.pick(p, 'Base Deployment: choose a card to set face down in BASE.', [...P.hand], true, (v) => 10 - this.def(v).lv)
        if (u != null) {
          s.deployed = true
          yield* this.place(u, 'base', p, 'effect', true)
          this.s.cs[u].in = s.turnNo
          this.draw(p, 1)
        }
      } else if (o.t === 'move') yield* this.bbMove(p, o.uid!)
      else if (o.t === 'acti') { const a = this.actis(p, false)[o.n!]; if (a) yield* this.useActi(p, a.uid, a.eff) }
    }
  }
  /** Each player in turn may call a COUNTER character or use COUNTER·ACTI until both pass. Returns false if the fight ended. */
  private *counterLoop(first: Side, label: string): Gen<'done' | 'retarget' | 'end'> {
    let p = first
    let passes = 0
    while (passes < 2) {
      yield* this.flush()
      const f = this.s.fight
      if (f) { const st = this.fightState(); if (st !== 'ok') return st }
      const opts = this.counterOpts(p)
      if (!opts.length) { passes++; p = other(p); continue }
      opts.push({ t: 'pass', label: 'Pass', w: 1 })
      const o = yield* this.ask(p, 'counter', `${label}: ${this.nm(p)} may respond.`, opts)
      if (o.t === 'pass') { passes++; p = other(p); continue }
      passes = 0
      if (o.t === 'ccall') { if (yield* this.call(p, o.uid!, 'counter')) this.s.counterCalled[p] = this.s.turnNo }
      else if (o.t === 'acti') { const a = this.actis(p, true)[o.n!]; if (a) yield* this.useActi(p, a.uid, a.eff) }
      else if (o.t === 'block') {
        this.use(o.uid!, 'block')
        if (this.s.fight) {
          this.s.fight.target = o.uid!; this.s.fight.slot = this.slotOf(o.uid!)!; this.s.fight.air = false
          this.s.cs[o.uid!].hit = this.s.turnNo
          this.say(`${this.name(o.uid!)} blocks: the attack now targets it.`, { t: 'block', p, uid: o.uid! })
          this.fire({ t: 'attacked', uid: o.uid!, other: this.s.fight.att })
        }
      }
      yield* this.flush()
      p = other(p)
    }
    if (this.s.fight) { const st = this.fightState(); if (st !== 'ok') return st }
    return 'done'
  }
  counterOpts(p: Side): Opt[] {
    const out: Opt[] = []
    if (this.s.counterCalled[p] !== this.s.turnNo && !this.pflag(p, 'noCounterCall').length) for (const u of this.P(p).hand) if (this.canCounter(u) && this.canCall(p, u)) out.push({ t: 'ccall', uid: u, label: `Counter call ${this.name(u)} (Lv${this.callLv(u)})`, w: 1 })
    this.actis(p, true).forEach((a, i) => out.push({ t: 'acti', uid: a.uid, n: i, label: `Use ${this.name(a.uid)}: ${shortText(a.eff.text, 60)}`, w: 0.6 }))
    const f = this.s.fight
    if (f && this.ctl(f.att) !== p) {
      for (const c of this.battle(p)) {
        if (!this.canBlock(c.uid) || c.uid === f.target || !this.canUse(c.uid, 'block', 1)) continue
        if (!this.targetsOf(f.att).some((t) => t.uid === c.uid)) continue
        out.push({ t: 'block', uid: c.uid, label: `BLOCK with ${this.name(c.uid)}`, w: 1 })
      }
    }
    return out
  }
  /** Distance from the attacker's zone to the target zone: FRONT to FRONT is 1, each step out to a WING or BACK adds 1. */
  dist(from: Slot, to: Slot) { return DEPTH[from] + DEPTH[to] + 1 }
  /** Can this character's attack reach that zone of the other side's BATTLE? */
  reaches(att: number, slot: Slot) {
    const at = this.slotOf(att)
    const r = this.attackRange(att)
    if (!at) return r >= DEPTH[slot] + 1
    const fix = this.flagVals(att, `dist:${slot === 'wing2' ? 'wing1' : slot}`)
    const d = fix.length ? Math.min(...fix) : this.dist(at, slot)
    return r >= d
  }
  attackRange(att: number) {
    const fix = this.flagVals(att, 'distAll')
    return fix.length ? 99 : this.range(att)
  }
  /** Characters and empty zones this character could choose as its attack target now (rule 303.2.a.4.6). */
  targetsOf(att: number, charOnly = false): { uid: number | null; slot: Slot; air: boolean }[] {
    const q = other(this.ctl(att))
    const out: { uid: number | null; slot: Slot; air: boolean }[] = []
    if (!this.inBattle(att) || this.range(att) <= 0 && !this.flagVals(att, 'distAll').length) return out
    const air = this.hasKw(att, 'AIR ATTACK') || this.hasKw(att, 'AIR STRIKE')
    // "Can attack the character with LvX only": no weaknesses, no strikes from the air.
    const onlyLv = this.flagVals(att, 'onlyLv')
    const onlyChar = charOnly || this.hasFlag(att, 'charOnly') || onlyLv.length > 0
    const onlyFront = this.hasFlag(att, 'onlyFront') // "can only attack your opponent's FRONT or the character on FRONT" (SP01-077)
    for (const z of SLOTS) {
      if (!this.reaches(att, z) || (onlyFront && z !== 'front')) continue
      const t = this.P(q).zone[z]
      if (t == null) { if (!onlyChar && !this.hasFlag(att, 'noWeak')) out.push({ uid: null, slot: z, air: false }) }
      else {
        if (!this.hasFlag(t, 'noBeAttacked') && !this.pflag(q, `shield:${z}`).length && onlyLv.every((v) => this.lv(t) === v)) out.push({ uid: t, slot: z, air: false })
        if (air && !onlyChar) out.push({ uid: t, slot: z, air: true })
      }
    }
    return out
  }
  /** What a character can attack: characters and empty zones in reach. */
  attackOpts(att: number, charOnly = false): Opt[] {
    return this.targetsOf(att, charOnly).map((t) => (t.uid == null
      ? { t: 'weak', slot: t.slot, label: `Attack the empty ${SLOT_NAME[t.slot]} (a weakness)`, w: 3 }
      : t.air ? { t: 'air', uid: t.uid, slot: t.slot, label: `AIR STRIKE the ${SLOT_NAME[t.slot]} as a weakness`, w: 2.5 }
        : { t: 'atk', uid: t.uid, slot: t.slot, label: `Attack ${this.name(t.uid)} (${SLOT_NAME[t.slot]}, Power ${this.power(t.uid)})`, w: this.power(att) > this.power(t.uid) ? 2 : 0.3 }))
  }
  /** Attack opportunities this turn: 1, a second with Double Attack, and extra ones from effects. */
  private attackChances(att: number) {
    const c = this.s.cs[att]
    const out: { charOnly: boolean }[] = [{ charOnly: false }]
    if (this.hasKw(att, 'Double Attack')) out.push({ charOnly: false })
    for (const e of c.extra) if (e.turn === this.s.turnNo) out.push({ charOnly: e.charOnly })
    return out
  }
  /** Attacks this character has made this turn. Older games counted every attack since it reached the field. */
  attacksThisTurn(att: number) { const c = this.s.cs[att]; return !this.setup.turnAttacks || c.atk === this.s.turnNo ? c.atks : 0 }
  canAttack(att: number) { return this.inBattle(att) && !this.hasFlag(att, 'noAttack') && !this.pflag(this.ctl(att), 'noAttack').length }
  private *battlePhase(p: Side): Gen {
    this.say(`${this.nm(p)}'s Battle Phase.`, { t: 'phase', p })
    yield* this.rearrange(p)
    yield* this.flush()
    const P = this.P(p)
    const done = new Set<number>()
    // After a battle, a different character now in that zone (swapped in by an effect) attacks if it has an attack
    // opportunity left (rule 303.2.a.4.8 to 303.2.a.4.10).
    const fightFrom = function* (this: MHR, z: Slot): Gen {
      for (let guard = 0; guard < 6; guard++) {
        const att = P.zone[z]
        if (att == null || done.has(att) || this.s.winner != null) return
        done.add(att)
        const chances = this.attackChances(att)
        for (let i = 0; i < chances.length; i++) {
          if (P.zone[z] !== att || this.s.winner != null || !this.canAttack(att)) break
          if (this.attacksThisTurn(att) > i) continue
          const opts = this.attackOpts(att, chances[i].charOnly)
          if (!opts.length) break
          opts.push({ t: 'skip', label: `Don't attack with ${this.name(att)}`, w: 0.2 })
          const o = yield* this.ask(p, 'attack', `${this.name(att)} (${SLOT_NAME[z]}, Power ${this.power(att)}, R${this.range(att)}) may attack${i ? ' again' : ''}.`, opts, [att])
          if (o.t === 'skip') break
          yield* this.attack(p, att, o, chances[i].charOnly)
        }
      }
    }.bind(this)
    yield* fightFrom('front')
    if (P.zone.wing1 != null && P.zone.wing2 != null) {
      const o = yield* this.ask(p, 'order', 'Which Wing attacks first?', [{ t: 'w1', label: `Left Wing: ${this.name(P.zone.wing1)}`, slot: 'wing1', w: 1 }, { t: 'w2', label: `Right Wing: ${this.name(P.zone.wing2)}`, slot: 'wing2', w: 1 }])
      for (const z of (o.t === 'w1' ? ['wing1', 'wing2'] : ['wing2', 'wing1']) as Slot[]) yield* fightFrom(z)
    } else { yield* fightFrom('wing1'); yield* fightFrom('wing2') }
    yield* fightFrom('back')
  }
  private *rearrange(p: Side): Gen {
    const P = this.P(p)
    if (this.battle(p).length < 1) return
    const moved = new Set<number>()
    // Any line-up of the 4 zones takes at most 3 swaps; 6 leaves room to undo a slip.
    for (let k = 0; k < 6; k++) {
      const opts: Opt[] = [{ t: 'done', label: 'Keep this line-up', w: 3 }]
      for (let i = 0; i < SLOTS.length; i++) for (let j = i + 1; j < SLOTS.length; j++) {
        const a = P.zone[SLOTS[i]], b = P.zone[SLOTS[j]]
        if (a == null && b == null) continue
        if ((a != null && this.hasFlag(a, 'noMove')) || (b != null && this.hasFlag(b, 'noMove'))) continue
        const would = new Set(moved); if (a != null) would.add(a); if (b != null) would.add(b)
        if (would.size > 4) continue
        opts.push({ t: 'swap', n: i * 4 + j, label: `Swap ${SLOT_NAME[SLOTS[i]]} and ${SLOT_NAME[SLOTS[j]]}`, w: 0.1 })
      }
      if (opts.length === 1) return
      const o = yield* this.ask(p, 'arrange', 'Rearrange your Battle Zones before attacking (up to 4 characters).', opts)
      if (o.t === 'done') return
      const a = SLOTS[Math.floor(o.n! / 4)], b = SLOTS[o.n! % 4]
      const x = P.zone[a], y = P.zone[b]
      // Rearranging is not movement (rule 303.2.a.4.2.1.1).
      P.zone[a] = y; P.zone[b] = x
      if (x != null) { moved.add(x); this.s.loc[x] = { z: b, p } }
      if (y != null) { moved.add(y); this.s.loc[y] = { z: a, p } }
      this.dirty()
      this.say(`${this.nm(p)} swaps ${SLOT_NAME[a]} and ${SLOT_NAME[b]}.`, { t: 'move', p })
    }
  }
  /** Is the fight still on? 'end' when the attacker left or cannot attack; 'retarget' when its target is no longer valid. */
  private fightState(): 'ok' | 'end' | 'retarget' {
    const f = this.s.fight
    if (!f) return 'end'
    if (!this.inBattle(f.att) || !this.canAttack(f.att)) return 'end'
    const now = this.targetsOf(f.att, this.fightCharOnly)
    const ok = now.some((t) => t.slot === f.slot && t.uid === f.target && t.air === f.air)
    return ok ? 'ok' : 'retarget'
  }
  private fightCharOnly = false
  private *attack(p: Side, att: number, o: Opt, charOnly: boolean): Gen {
    const q = other(p)
    const s = this.s
    this.fightCharOnly = charOnly
    s.fight = { att, target: o.t === 'weak' || o.t === 'air' ? null : o.uid!, slot: o.slot as Slot, air: o.t === 'air' }
    const c = this.s.cs[att]
    if (this.setup.turnAttacks && c.atk !== s.turnNo) c.atks = 0
    c.atk = s.turnNo
    c.atks++
    this.dirty()
    this.say(o.t === 'weak' ? `${this.name(att)} attacks the empty ${SLOT_NAME[o.slot as Slot]}.` : o.t === 'air' ? `${this.name(att)} strikes the ${SLOT_NAME[o.slot as Slot]} from the air.` : `${this.name(att)} attacks ${this.name(o.uid!)}.`, { t: 'attack', p, uid: att })
    const again = s.fight.target != null && this.s.cs[s.fight.target].hit === s.turnNo
    if (s.fight.target != null) this.s.cs[s.fight.target].hit = s.turnNo
    this.fire({ t: 'attack', uid: att, target: s.fight.target, weak: s.fight.target == null, n: SLOTS.indexOf(s.fight.slot), p, again })
    if (s.fight.target != null) this.fire({ t: 'attacked', uid: s.fight.target, other: att })
    // Select Target Step, then the Counter Step; a target that stops being valid is chosen again (rule 303.2.a.4.3).
    for (let round = 0; round < 6; round++) {
      yield* this.flush()
      let st: 'ok' | 'end' | 'retarget' | 'done' = this.fightState()
      if (st === 'retarget') {
        const opts = this.attackOpts(att, charOnly)
        if (!opts.length) { this.say('The attack has no target and ends.'); s.fight = null; return }
        const o2 = yield* this.ask(p, 'attack', `${this.name(att)}'s target changed. Choose a new target.`, opts, [att])
        s.fight = { att, target: o2.t === 'weak' || o2.t === 'air' ? null : o2.uid!, slot: o2.slot as Slot, air: o2.t === 'air' }
        if (s.fight.target != null) { this.s.cs[s.fight.target].hit = s.turnNo; this.fire({ t: 'attacked', uid: s.fight.target, other: att }) }
        continue
      }
      if (st === 'end') { this.say('The attack ends.'); s.fight = null; return }
      st = yield* this.counterLoop(q, 'Counter Step')
      if (st === 'end') { this.say('The attack ends.'); s.fight = null; return }
      if (st === 'retarget') continue
      break
    }
    const g = s.fight
    if (!g) return
    if (g.target == null || g.air) {
      yield* this.score(p, att)
      yield* this.flush()
      s.fight = null
      return
    }
    const def = g.target
    const a = this.power(att), d = this.power(def)
    this.say(`Fight: ${this.name(att)} ${a} against ${this.name(def)} ${d}.`, { t: 'fight', p })
    this.s.cs[att].fought = s.turnNo
    this.s.cs[def].fought = s.turnNo
    if (a > d) {
      this.fire({ t: 'win', uid: att, other: def })
      this.fire({ t: 'lose', uid: def, other: att })
      yield* this.retreat(def, 'fight', undefined, att)
      if (this.hasKw(att, 'ASSAULT') && this.inBattle(att)) yield* this.score(p, att)
    } else if (a < d) {
      this.fire({ t: 'win', uid: def, other: att })
      this.fire({ t: 'lose', uid: att, other: def })
      yield* this.retreat(att, 'fight', undefined, def)
    } else {
      this.say('Both Lose.', { t: 'fight' })
      this.fire({ t: 'bothLose', uid: def, other: att })
      this.fire({ t: 'bothLose', uid: att, other: def })
      if (!this.noBothLose(def)) yield* this.retreat(def, 'fight')
      if (!this.noBothLose(att)) yield* this.retreat(att, 'fight')
    }
    yield* this.flush()
    s.fight = null
  }
  /** A successful attack on a weakness: the top Rush Point goes to the Timeline (ONSLAUGHT: one more). */
  private *score(p: Side, att: number): Gen {
    const extra = (this.hasKw(att, 'ONSLAUGHT') ? 1 : 0) + this.flagVals(att, 'morePoints').reduce((a, b) => a + b, 0)
    if (this.hasFlag(att, 'noPoints')) { this.say(`${this.name(att)} attacks the weakness, but places no Rush Point.`); return }
    const n = yield* this.points(p, 1 + extra, att)
    const P = this.P(p)
    this.say(`${this.name(att)} attacks the weakness successfully: ${this.nm(p)} places ${n === 1 ? 'a Rush Point' : `${n} Rush Points`} (${P.points}/9).`, { t: 'point', p, uid: att })
    this.fire({ t: 'success', uid: att, p, n })
    yield* this.settle()
  }
  /** A parsed line's X value. */
  amount(p: Side, uid: number, v: Num, ctx: Ctx): number {
    if (!v.x) return v.n
    const x = (() => {
      switch (v.x) {
        case 'yourSet': return this.setCards(p).length
        case 'oppBattle': return this.battle(other(p)).length
        case 'yourBattle': return this.battle(p).length
        case 'thisPower': return this.power(uid)
        case 'yourRetreat': return this.P(p).retreat.length
        case 'oppBase': return this.P(other(p)).base.length
        case 'paid': return ctx.paid ?? this.s.cs[uid].paid ?? 0
        default: return ctx.x ?? 0
      }
    })()
    return x * (v.mult || 1) + v.n
  }
}
const EMPTY: Cache = { st: new Map(), kw: new Map(), fl: new Map(), pf: [new Map(), new Map()] }
export function shortText(t: string, n = 120) { const s = t.replace(/^[^:]*:\s*/, ''); return s.length > n ? s.slice(0, n - 1) + '…' : s }
function fresh(): CS { return { down: false, in: -1, moved: -1, atk: -1, atks: 0, hit: -1, extra: [], mods: [], kws: [], flags: [], used: {}, called: false, host: null, att: [], gained: [] } }
/** Can some of these values add up to exactly `target`? */
export function subsetSum(vals: number[], target: number): boolean {
  if (target === 0) return true
  if (target < 0) return false
  let can = 1n
  const mask = (1n << BigInt(target + 1)) - 1n
  for (const v of vals) if (v > 0) can = (can | (can << BigInt(v))) & mask
  return ((can >> BigInt(target)) & 1n) === 1n
}

// ---------- the text reader's lines as effects ----------
function compileLine(e: Eff, l: Line) {
  if (l.kind === 'AUTO') { e.aura = (m, src, p) => lineAura(m, src, p, l); return }
  e.run = (m, src, p, ctx) => runLine(m, p, src, l, ctx)
  if (l.cond) { const c = l.cond; e.if = (m, src, p, ctx) => checkCond(m, p, src, c, ctx) }
  if (l.kind === 'TRIG' && l.on) e.on = lineOn(l)
  if (l.kind === 'ACTI' || l.kind === 'CACTI') e.can = (m, src, p) => stepPossible(m, p, src, l.steps[0])
}
function lineOn(l: Line): Eff['on'] {
  const f = l.f || {}
  switch (l.on!) {
    case 'callEnter': return (m, e, src) => e.t === 'enter' && e.uid === src && (e.how === 'call' || e.how === 'counter') && { that: src, paid: m.lastPaid }
    case 'enter': return (m, e, src) => e.t === 'enter' && e.uid === src && { that: src }
    case 'attack': return (m, e, src) => e.t === 'attack' && e.uid === src && { that: src, target: e.target }
    case 'move': return (m, e, src) => e.t === 'bbMove' && e.uid === src && { that: src }
    case 'turnEnd': return (m, e, src, p) => e.t === 'turnEnd' && e.p === p && {}
    case 'turnEndAny': return (m, e) => e.t === 'turnEnd' && {}
    case 'retreatField': return (m, e, src) => e.t === 'retreat' && e.uid === src && (e.from === 'base' || isSlot(e.from!)) && !e.weak && { that: src }
    case 'attacked': return (m, e, src) => e.t === 'attacked' && e.uid === src && { that: e.other }
    case 'yourWin': return (m, e, src, p) => e.t === 'win' && m.ctl(e.uid!) === p && { that: e.uid }
    case 'yourAttack': return (m, e, src, p) => e.t === 'attack' && m.ctl(e.uid!) === p && fitsF(m, e.uid!, f) && { that: e.uid, target: e.target }
    case 'yourAttacked': return (m, e, src, p) => e.t === 'attacked' && m.ctl(e.uid!) === p && fitsF(m, e.uid!, f) && { that: e.uid }
    case 'oppEnter': return (m, e, src, p) => e.t === 'enter' && m.ctl(e.uid!) !== p && fitsF(m, e.uid!, f) && { that: e.uid }
    case 'yourCallEnter': return (m, e, src, p) => e.t === 'enter' && (e.how === 'call' || e.how === 'counter') && m.ctl(e.uid!) === p && fitsF(m, e.uid!, f) && { that: e.uid }
    case 'turnStart': return (m, e, src, p) => e.t === 'turnStart' && e.p === p && {}
    case 'oppTurnStart': return (m, e, src, p) => e.t === 'turnStart' && e.p !== p && {}
    case 'retreatByCall': return (m, e, src) => e.t === 'retreat' && e.uid === src && e.why === 'cost' && !e.weak && { that: src }
    case 'discarded': return (m, e, src) => e.t === 'retreat' && e.uid === src && (e.why === 'discard' || e.why === 'mill') && e.by != null && { that: src }
  }
  return undefined
}
export function fitsF(m: MHR, uid: number, f: Filt, x?: number): boolean {
  const d = m.def(uid)
  if (f.color && d.color !== f.color) return false
  if (f.lv && !cmp(f.lv[0], m.lv(uid), f.lv[1])) return false
  if (f.origLv && !cmp(f.origLv[0], d.lv, f.origLv[1])) return false
  if (f.lvX && x != null && m.lv(uid) > x) return false
  if (f.trait && !f.trait.every((t) => traits(d).includes(t))) return false
  return true
}
function lineAura(m: MHR, src: number, p: Side, l: Line): App[] {
  if (l.cond && !checkCond(m, p, src, l.cond, {})) return []
  const out: App[] = []
  for (const a of l.auras || []) {
    if (a.k === 'stat') {
      const n = a.sign * m.amount(p, src, a.v, {})
      const to = a.t.k === 'this' ? [src] : inPlace(m, other(p), a.t.slot === 'wing' ? 'wing' : a.t.slot)
      for (const u of to) out.push({ to: u, stat: a.stat, n })
    } else if (a.k === 'kw') out.push({ to: src, kw: a.kw })
    else if (a.k === 'noBothLose') out.push({ to: src, flag: 'noBothLose' })
    else if (a.k === 'noCall') out.push({ to: src, flag: 'noCall' })
  }
  return out
}
export function checkCond(m: MHR, p: Side, uid: number, c: NonNullable<Line['cond']>, ctx: Ctx): boolean {
  switch (c.k) {
    case 'fewerBattle': return m.battle(p).length < m.battle(other(p)).length
    case 'oppHas': return inPlace(m, other(p), c.place).some((u) => fitsF(m, u, c.f))
    case 'targetLv': return ctx.target != null && cmp(c.op, m.lv(ctx.target), c.n)
    case 'onlyThis': { const b = m.battle(p); return b.length === 1 && b[0].uid === uid }
    case 'oppBattlePhase': return m.s.turn !== p && m.s.phase === 'battle'
    case 'yourTurn': return m.s.turn === p
    case 'oppTurn': return m.s.turn !== p
    case 'oppFrontR': { const f = m.P(other(p)).zone.front; return f != null && m.range(f) === c.n }
    case 'count': return inPlace(m, c.who === 'you' ? p : other(p), c.place).filter((u) => fitsF(m, u, c.f)).length >= c.n
  }
}
export function inPlace(m: MHR, p: Side, place: Sel['place']): number[] {
  const P = m.P(p)
  switch (place) {
    case 'battle': return m.battle(p).map((c) => c.uid)
    case 'field': return m.chars(p)
    case 'front': case 'back': return P.zone[place] != null ? [P.zone[place]!] : []
    case 'wing': return [P.zone.wing1, P.zone.wing2].filter((u): u is number => u != null)
    case 'base': return P.base.filter((u) => !m.s.cs[u].down)
    case 'retreat': return [...P.retreat]
    case 'hand': return [...P.hand]
  }
}
/** The characters a parsed line lands on. The effect's owner chooses. */
function* targets(m: MHR, p: Side, src: number, t: Tgt, ctx: Ctx, verb: string, good: boolean, optional = false): Gen<number[]> {
  if (t.k === 'this') return m.onField(src) || m.where(src) === 'retreat' || m.where(src) === 'hand' ? [src] : []
  if (t.k === 'that') return ctx.that != null && m.onField(ctx.that) ? [ctx.that] : []
  if (t.k === 'oppSlot') return inPlace(m, other(p), t.slot === 'wing' ? 'wing' : t.slot)
  const sel = t.sel
  const side = sel.who === 'you' ? p : other(p)
  let pool = inPlace(m, side, sel.place).filter((u) => fitsF(m, u, sel.f, ctx.paid) && (!sel.f.notThis || u !== src))
  if (t.k === 'all' || sel.all) return pool
  pool = m.targetable(pool, src)
  return yield* m.choose(p, `Choose ${sel.who === 'you' ? 'your' : "your opponent's"} character to ${verb}.`, pool, sel.n, { min: optional ? 0 : sel.n, good: (sel.who === 'you') === good ? true : false, w: (u) => ((sel.who === 'you') === good ? m.worth(u) : 20 / m.worth(u)) })
}
function* doStep(m: MHR, p: Side, src: number, st: Step, ctx: Ctx, optional: boolean): Gen<boolean> {
  const P = m.P(p)
  switch (st.k) {
    case 'draw': return m.draw(p, st.n) > 0
    case 'mod': {
      const us = yield* targets(m, p, src, st.t, ctx, st.sign > 0 ? 'boost' : 'weaken', st.sign > 0, optional)
      const n = st.sign * m.amount(p, src, st.v, ctx)
      let any = false
      for (const u of us) any = (yield* m.mod(src, u, st.stat, n)) || any
      return any || us.length > 0
    }
    case 'retreat': case 'prune': {
      const us = yield* targets(m, p, src, st.t, ctx, st.k, false, optional)
      let any = false
      for (const u of us) any = (st.k === 'prune' ? yield* m.prune(u, src) : yield* m.retreat(u, 'effect', src)) || any
      return any
    }
    case 'toOppBase': {
      const q = other(p)
      if (m.P(q).base.length >= BASE_MAX) return false
      const us = yield* targets(m, p, src, st.t, ctx, 'move to BASE', false, optional)
      let any = false
      for (const u of us) any = (yield* m.moveTo(u, 'base', src)) || any
      return any
    }
    case 'discard': {
      const pool = P.hand.filter((u) => (!st.f.notThis || u !== src) && fitsF(m, u, st.f))
      if (pool.length < st.n) return false
      for (let i = 0; i < st.n; i++) {
        const u = yield* m.pick(p, `Discard a card from your HAND.`, P.hand.filter((v) => pool.includes(v)), optional && i === 0, (v) => 10 - m.lv(v))
        if (u == null) return false
        yield* m.discard(u, src)
      }
      return true
    }
    case 'discardThis': if (m.where(src) !== 'hand') return false; return yield* m.discard(src, src)
    case 'mill': { const got = yield* m.mill(p, st.n, src); ctx.x = got.length; return got.length > 0 }
    case 'setTop': return (yield* m.setTop(p, st.n, src)) > 0
    case 'cover': return yield* m.cover(src, src)
    case 'grant': {
      const us = yield* targets(m, p, src, st.t, ctx, 'give the ability', true, optional)
      for (const u of us) m.grant(u, st.kw)
      return us.length > 0
    }
    case 'retreatBase': {
      const pool = st.set ? m.setCards(p) : [...P.base]
      if (pool.length < st.n) return false
      for (let i = 0; i < st.n; i++) {
        const u = yield* m.pick(p, `Retreat a card from your BASE.`, (st.set ? m.setCards(p) : [...P.base]), optional && i === 0, (v) => (m.s.cs[v].down ? 3 : 1))
        if (u == null) return false
        yield* m.retreat(u, 'effect', src)
      }
      return true
    }
    case 'pruneRetreat': {
      const pool = P.retreat.filter((u) => fitsF(m, u, st.f))
      if (pool.length < st.n) return false
      for (let i = 0; i < st.n; i++) {
        const u = yield* m.pick(p, `Prune a card from your RETREAT.`, P.retreat.filter((v) => fitsF(m, v, st.f)), optional && i === 0, (v) => 10 - m.lv(v))
        if (u == null) return false
        yield* m.prune(u, src)
      }
      return true
    }
    case 'revive': {
      let n = 0
      for (let i = 0; i < st.n; i++) {
        const pool = P.retreat.filter((u) => fitsF(m, u, st.f))
        if (!pool.length || (st.to === 'base' && P.base.length >= BASE_MAX) || (st.to === 'field' && !m.spots(p).length)) break
        const u = yield* m.pick(p, `Choose a character in your RETREAT.`, pool, optional && i === 0, (v) => m.lv(v) + m.def(v).power / 1000)
        if (u == null) break
        if (st.to === 'base') yield* m.place(u, 'base', p, 'effect', Boolean(st.down), src)
        else { const z = yield* m.chooseSpot(p, u); if (!z) break; yield* m.place(u, z, p, 'effect', false, src) }
        n++
      }
      return n > 0
    }
    case 'selfPlace': {
      if (m.where(src) !== 'hand') return false
      const z = yield* m.chooseSpot(p, src, st.to === 'battle' ? 'battle' : 'field')
      if (!z) return false
      return yield* m.place(src, z, p, 'effect', false, src)
    }
    case 'returnSet': {
      const u = yield* m.pick(p, 'Return a set card from BASE to your HAND.', m.setCards(p), optional)
      if (u == null) return false
      return yield* m.toHand(u, src)
    }
    case 'bbMove': {
      const movers = m.chars(p).filter((u) => (m.inBattle(u) ? P.base.length < BASE_MAX : SLOTS.some((z) => P.zone[z] == null)) && !m.hasFlag(u, 'noMove'))
      const u = yield* m.pick(p, 'Choose a character to take a BATTLE-BASE Move.', movers, optional)
      if (u == null) return false
      return yield* m.bbMove(p, u, true, src)
    }
    case 'toDeckBottom': {
      if (m.where(src) !== 'retreat') return false
      return yield* m.toDeck(src, true, src)
    }
  }
}
/** Carries out one parsed line of card text. */
function* runLine(m: MHR, p: Side, src: number, line: Line, ctx: Ctx): Gen<boolean> {
  let did = true
  let any = false
  for (let i = 0; i < line.steps.length; i++) {
    if (line.ifDo[i] && !did) break
    const st = line.steps[i]
    if (line.may[i]) {
      if (!stepPossible(m, p, src, st)) { did = false; continue }
      const ok = yield* m.yesNo(p, `${m.name(src)}: ${stepText(st)}?`, mayWeight(m, p, st), [src])
      if (!ok) { did = false; continue }
    }
    did = yield* doStep(m, p, src, st, ctx, false)
    any = any || did
    if (st.k === 'retreatBase' || st.k === 'discard' || st.k === 'pruneRetreat') ctx.x = ctx.x ?? st.n
  }
  return any
}
function mayWeight(m: MHR, p: Side, st: Step) {
  if (st.k === 'discard' || st.k === 'retreatBase') return m.P(p).hand.length > 5 ? 1 : 0.6
  return 1
}
export function stepText(st: Step): string {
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
function stepPossible(m: MHR, p: Side, uid: number, st: Step): boolean {
  const P = m.P(p)
  switch (st.k) {
    case 'discard': return P.hand.filter((u) => (!st.f.notThis || u !== uid) && fitsF(m, u, st.f)).length >= st.n
    case 'discardThis': return m.where(uid) === 'hand'
    case 'retreatBase': return (st.set ? m.setCards(p) : P.base).length >= st.n
    case 'pruneRetreat': return P.retreat.filter((u) => fitsF(m, u, st.f)).length >= st.n
    case 'mill': return P.deck.length > 0
    case 'cover': return m.where(uid) === 'base' && !m.s.cs[uid].down
    case 'selfPlace': return m.where(uid) === 'hand' && m.spots(p, st.to === 'battle' ? 'battle' : 'field').length > 0
    case 'revive': return P.retreat.some((u) => fitsF(m, u, st.f)) && (st.to === 'base' ? P.base.length < BASE_MAX : m.spots(p).length > 0)
    case 'returnSet': return m.setCards(p).length > 0
    case 'toDeckBottom': return m.where(uid) === 'retreat'
    case 'mod': case 'retreat': case 'prune': case 'grant': case 'toOppBase':
      return st.t.k === 'this' || st.t.k === 'that' ? true : st.t.k === 'oppSlot' ? inPlace(m, other(p), st.t.slot).length > 0 : inPlace(m, st.t.sel.who === 'you' ? p : other(p), st.t.sel.place).some((u) => fitsF(m, u, st.t.k === 'sel' || st.t.k === 'all' ? st.t.sel.f : {}))
    default: return true
  }
}

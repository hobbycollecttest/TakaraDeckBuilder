// The super bot's fast player: reads the whole game (both hands, both decks in order, every card under every Cookie) and gives each choice a mark, and
// the board a chance to win. Nothing in here is a playing rule: every number comes from its own games (tools/cookierun/super/learn.py).
// The cards go in by what they do (traits.ts), so the same numbers work for cards it has never played.
import { Match, type Cookie, type Opt, type Side } from '../engine.js'
import type { Cond, Cost, Filt, Step } from '../text.js'
import { CARDS, CARD_IX, facts } from './traits.js'

/** Sizes of the net: the numbers a card becomes, the two layers that read the board, and the layer that marks a choice. */
export type Dims = { E: number; H1: number; H2: number; HP: number }
export const DIMS: Dims[] = [{ E: 32, H1: 96, H2: 64, HP: 64 }, { E: 48, H1: 192, H2: 96, HP: 96 }]
// Where a card is. For "me" (the player who decides) first, then the same places for the other player.
const Z = { hand: 0, next: 1, deck: 2, trash: 3, brk: 4, supOn: 5, supOff: 6, stage: 7, extra: 8, flipTop: 9, flipUnder: 10, on: 11 /* 5 by HP left */, off: 16 /* 5 */ }
const SIDE = 21
export const ZONES = SIDE * 2 + 2 // and the attacker and its target while a fight goes on
export const SCALARS = 96
export const ROWS = 1024
// What a card is being chosen for. The card's own numbers mean something else for each.
const ROLE: Record<string, number> = { play: 0, skill: 1, attack: 2, aim: 3, item: 4, stage: 5, extra: 6, support: 7, trap: 8, discard: 9, take: 10, target: 11, flip: 12, replace: 13, start: 14, refresh: 15, other: 16, source: 17, yes: 18, hitTarget: 19 }
export const ROLES = 20

export type Weights = {
  vocab: string[]; d: Dims
  /** facts to card numbers */ T: Float32Array; Tb: Float32Array
  /** card numbers to each place */ W: Float32Array
  S: Float32Array; b1: Float32Array
  W2: Float32Array; b2: Float32Array
  v: Float32Array; vb: Float32Array
  A: Float32Array; B: Float32Array; R: Float32Array; c: Float32Array; q: Float32Array
  /** how the board changes what a card is worth, for each use */ G: Float32Array; Gb: Float32Array
}
export const SHAPES = (k: number, { E, H1, H2, HP }: Dims): [keyof Weights, number[]][] => [
  ['T', [k, E]], ['Tb', [E]], ['W', [ZONES, E, H1]], ['S', [SCALARS, H1]], ['b1', [H1]], ['W2', [H1, H2]], ['b2', [H2]], ['v', [H2]], ['vb', [1]],
  ['A', [H2, HP]], ['B', [ROWS, HP]], ['R', [ROLES, E, HP]], ['c', [HP]], ['q', [HP]], ['G', [ROLES, H2, E]], ['Gb', [ROLES, E]],
]
const size = (k: number, d: Dims) => SHAPES(k, d).reduce((n, [, s]) => n + s.reduce((a, b) => a * b, 1), 0)
export function unpack(vocab: string[], flat: Float32Array): Weights {
  const d = DIMS.find((x) => size(vocab.length, x) === flat.length)
  if (!d) throw new Error(`no net has ${flat.length} numbers`)
  const w: any = { vocab, d }
  let at = 0
  for (const [k, s] of SHAPES(vocab.length, d)) { const n = s.reduce((a, b) => a * b, 1); w[k] = flat.subarray(at, at + n); at += n }
  return w
}

/** Reading of one board, as lists: cards by place, and plain numbers. Shared by playing and learning. */
export type Board = { n: number; z: Int32Array; w: Float32Array; s: Float32Array }
const newBoard = (): Board => ({ n: 0, z: new Int32Array(600), w: new Float32Array(600), s: new Float32Array(SCALARS) })
const N = CARDS.length
/** Card numbers of a match, looked up once for all its copies. */
const ixOf = new WeakMap<string[], Int32Array>()
function ix(m: Match): Int32Array {
  const key = (m as any).look().ids as string[]
  let a = ixOf.get(key)
  if (!a) { a = Int32Array.from(key, (id) => CARD_IX.get(id)!); ixOf.set(key, a) }
  return a
}
const bucket = (hp: number) => (hp <= 1 ? 0 : hp === 2 ? 1 : hp === 3 ? 2 : hp <= 5 ? 3 : 4)
const energyOf = (cs: Cost[]) => { let n = 0; for (const c of cs) if (c.k === 'energy') n += c.c.length; return n }

export function readBoard(m: Match, p: Side, B: Board): Board {
  const s = m.s, id = ix(m), S = B.s
  S.fill(0)
  let n = 0
  const add = (z: number, u: number, w = 1) => { B.z[n] = z * N + id[u]; B.w[n++] = w }
  for (let side = 0; side < 2; side++) {
    const q = (side ? 1 - p : p) as Side, P = s.ps[q], o = side * SIDE, k = side * 36
    for (const u of P.hand) add(o + Z.hand, u)
    const D = P.deck.length
    for (let i = 0; i < D; i++) add(o + (i >= D - 3 ? Z.next : Z.deck), P.deck[i], i >= D - 3 ? 1 : 0.1)
    for (const u of P.trash) add(o + Z.trash, u, 0.2)
    let lv = 0, lv1 = 0
    for (const u of P.brk) { add(o + Z.brk, u); lv += m.def(u).lv; if (m.def(u).lv === 1) lv1++ }
    let on = 0
    for (const v of P.support) { add(o + (v.rested ? Z.supOff : Z.supOn), v.uid, 0.5); if (!v.rested) on++ }
    if (P.stage) { add(o + Z.stage, P.stage.uid); S[k + 30] = P.stage.rested ? 0.5 : 1 }
    for (const u of P.extra) add(o + Z.extra, u, 0.5)
    S[k] = lv / 10
    S[k + 1 + Math.min(9, lv)] = 1
    S[k + 11] = P.hand.length / 8
    S[k + 12] = D / 40
    S[k + 13] = P.support.length / 8
    S[k + 14] = on / 8
    S[k + 15] = P.trash.length / 40
    S[k + 16] = P.hand.length ? 0 : 1
    S[k + 17] = Math.min(6, on) / 6
    S[k + 18] = lv1 / 5
    S[k + 31] = P.owed ? 1 : 0
    S[k + 32] = P.refreshes ? 1 : 0
    let slot = 0
    for (const c of P.battle) {
      if (!c) continue
      const hp = c.hp.length, d = m.def(c.uid)
      add(o + (c.rested ? Z.off : Z.on) + bucket(hp), c.uid)
      for (let i = 0; i < hp; i++) { const h = c.hp[i].uid; if (m.def(h).type === 'FLIP') add(o + (i === hp - 1 ? Z.flipTop : Z.flipUnder), h, 0.5) }
      if (slot < 2) {
        const t = k + 19 + slot * 5
        S[t] = 1; S[t + 1] = hp / 6; S[t + 2] = c.rested ? 1 : 0; S[t + 3] = d.lv / 3
        if (!c.rested) { let best = 0; const as = m.rl(c.uid).attacks; for (let a = 0; a < as.length; a++) if (energyOf(as[a].costs) <= on && as[a].dmg > best) best = as[a].dmg; S[t + 4] = best / 4 }
        if (lv + d.lv >= 10) S[k + 33] += 1
        slot++
      }
    }
    S[k + 34] = s.seen.fainted[q] / 2
  }
  S[72] = s.active === p ? 1 : 0
  S[73] = s.active === p ? 0 : 1
  S[74] = s.first === p ? 1 : 0
  S[75] = Math.min(1.5, s.turn / 20)
  S[76] = s.turn <= 2 ? 1 : 0
  S[77] = s.phase === 'setup' ? 1 : 0
  S[78] = s.phase === 'main' ? 1 : 0
  S[79] = s.phase === 'support' ? 1 : 0
  const f = m.fight
  if (f) {
    add(SIDE * 2, f.att); add(SIDE * 2 + 1, f.target)
    const t = m.find(f.target)
    S[80] = f.p === p ? 1 : 0; S[81] = f.p === p ? 0 : 1
    if (t && f.a != null && m.find(f.att)) { const d = m.damage(f.att, f.a, f.target); S[82] = d / 4; S[83] = t.c.hp.length / 4; S[84] = d >= t.c.hp.length ? 1 : 0; S[85] = S[84] && m.breakLv(t.p) + m.def(f.target).lv >= 10 ? 1 : 0 }
  }
  B.n = n
  return B
}

// Small words become one of ROWS numbers, always the same one.
const rowMemo = new Map<string, number>()
function row(k: string): number {
  let r = rowMemo.get(k)
  if (r == null) { let h = 2166136261; for (let i = 0; i < k.length; i++) h = Math.imul(h ^ k.charCodeAt(i), 16777619); h ^= h >>> 15; r = 40 + ((h >>> 0) % (ROWS - 40)); rowMemo.set(k, r) }
  return r
}
/** One choice, as lists: small facts (row, amount) and cards (use, card). */
export type Choice = { n: number; r: Int32Array; w: Float32Array; k: number; role: Int32Array; card: Int32Array }
const newChoice = (): Choice => ({ n: 0, r: new Int32Array(48), w: new Float32Array(48), k: 0, role: new Int32Array(4), card: new Int32Array(4) })

// What an effect asks for and looks for, per card, read once: is its condition true now, and is there anything to take?
type Ask = { conds: Cond[]; looks: { zone: 'trash' | 'brk' | 'support' | 'hand' | 'you' | 'opp'; f: Filt }[] }
const asks = new Map<string, Ask>()
function askOf(m: Match, u: number, part: 'play' | 'skill' | 'attack', a: number): Ask {
  const key = `${m.s.cards[u]}|${part}|${a}`
  let r = asks.get(key)
  if (r) return r
  r = { conds: [], looks: [] }
  const rl = m.rl(u)
  const walk = (ss: Step[]) => {
    for (const s of ss as any[]) {
      if (s.k === 'if' || s.k === 'branch') r!.conds.push(s.c)
      if (s.k === 'select') r!.looks.push({ zone: s.sel.who === 'you' ? 'you' : 'opp', f: s.sel.f })
      if ((s.k === 'recover' || s.k === 'revive') && s.f) r!.looks.push({ zone: s.from, f: s.f })
      if (s.k === 'trashToSupport' && s.f) r!.looks.push({ zone: 'trash', f: s.f })
      if (s.steps) walk(s.steps)
      if (s.a && Array.isArray(s.a)) { walk(s.a); walk(s.b) }
    }
  }
  const st = part === 'play' ? [...(rl.play ? [rl.play] : []), ...rl.onPlay] : part === 'skill' ? (rl.skills[a] ? [rl.skills[a]] : []) : []
  for (const x of st) walk(x.steps)
  if (part === 'attack' && rl.attacks[a]) walk(rl.attacks[a].then)
  asks.set(key, r)
  return r
}
const KIND_ROLE: Record<string, string> = { support: 'support', discard: 'discard', take: 'take', target: 'target', flip: 'flip', replace: 'replace', start: 'start', refresh: 'refresh', trap: 'trap' }

export function readChoice(m: Match, o: Opt, C: Choice): Choice {
  const r = m.req!, p = r.p, id = ix(m), K = r.kind
  let n = 0, k = 0
  const put = (i: number, w = 1) => { if (w && n < 48) { C.r[n] = i; C.w[n++] = w } }
  const word = (s: string, w = 1) => put(row(s), w)
  const card = (role: string, u: number | undefined) => { if (u != null && u >= 0 && k < 4) { C.role[k] = ROLE[role] ?? ROLE.other; C.card[k++] = id[u] } }
  word(`${K}|${o.t}`)
  const P = m.s.ps[p]
  let after = ''
  if (K !== 'main' && K !== 'support' && K !== 'mulligan') {
    after = m.after ? (m.after as any).k : ''
    if (after) word(`${K}|${o.t}|${after}`)
    if (m.s.active !== p) word(`${K}|${o.t}|theirs`)
  }
  const spend = (e: number) => { const on = m.active(p).length; put(1, e / 4); put(2, (on - e) / 6); if (on - e < 2) put(3) ; if (on - e === 0) put(4) }
  const askNow = (u: number, part: 'play' | 'skill' | 'attack', a: number) => {
    const q = askOf(m, u, part, a)
    if (q.conds.length) { let yes = 0; for (const c of q.conds) { try { if (m.holds(c, { p, self: u, sel: [] } as any)) yes++ } catch { /* asks about something only known later */ } } put(5, yes / q.conds.length); put(6, 1 - yes / q.conds.length) }
    for (const l of q.looks.slice(0, 2)) {
      let c = 0
      if (l.zone === 'you' || l.zone === 'opp') { for (const x of m.cookies((l.zone === 'you' ? p : 1 - p) as Side)) if (m.fits(x.uid, l.f, x.hp.length)) c++ }
      else { const L = l.zone === 'support' ? P.support.map((v) => v.uid) : P[l.zone]; for (const u2 of L || []) { if (m.fits(u2, l.f)) c++; if (c > 2) break } }
      if (c) put(7, Math.min(3, c) / 3); else put(8)
    }
  }
  if (o.uid != null && o.uid >= 0) {
    const u = o.uid, d = m.def(u), at = m.find(u)
    const role = K === 'main' || K === 'trap' ? (o.t === 'awaken' || o.t === 'brkPlay' || o.t === 'brkSwap' ? 'extra' : ROLE[o.t] != null ? o.t : o.t === 'block' || o.t === 'react' ? 'trap' : 'other') : KIND_ROLE[K] ?? (o.t === 'yes' || o.t === 'no' ? 'yes' : 'other')
    if (o.t !== 'no') card(role, u)
    word(`${K}|lv${d.lv}`)
    if (at) {
      const mine = at.p === p, hp = at.c.hp.length, top = m.def(at.c.hp[hp - 1]?.uid ?? u)
      word(`${K}|${mine ? 'my' : 'their'}|${after}`)
      put(mine ? 9 : 10, hp / 5)
      word(`${K}|${mine ? 'my' : 'their'}|hp${Math.min(5, hp)}`)
      if (at.c.rested) word(`${K}|${mine ? 'my' : 'their'}|rested`)
      if (!mine && m.breakLv(at.p) + d.lv >= 10) put(11)
      if (mine && m.breakLv(at.p) + d.lv >= 10) put(12)
      if (top.type === 'FLIP') word(`${K}|${mine ? 'my' : 'their'}|flipnext`)
      const a = m.after as any
      if (a && a.k === 'dmg' && typeof a.n === 'number') { put(13, a.n / 3); if (a.n >= hp) { put(14); word(`${K}|kill|${mine ? 'my' : 'their'}`) } }
    } else {
      let twin = 0
      for (const h of P.hand) if (h !== u && id[h] === id[u]) twin++
      if (twin) { put(15, twin / 2); word(`${K}|twin`) }
      if (K === 'support' || K === 'discard') { const c = d.color; let same = 0, hand = 0; for (const v of P.support) if (m.def(v.uid).color === c) same++; for (const h of P.hand) if (m.def(h).color === c) hand++; put(16, same / 6); put(17, hand / 6); if (!same) word(`${K}|newcolor`) }
    }
    if (K === 'main') {
      const rl = m.rl(u)
      if (o.t === 'attack') {
        const t = m.find(o.target!), dmg = m.damage(u, o.a!, o.target!), cost = energyOf(m.atkCosts(p, u, o.a!))
        spend(cost); word('atkcost', cost / 3); put(18, dmg / 4)
        if (t) {
          const hp = t.c.hp.length, lv = m.def(o.target!).lv
          card('aim', o.target)
          put(19, hp / 5); put(20, (dmg - hp) / 4)
          if (dmg >= hp) { put(21); word(`kill${lv}`); if (m.breakLv(t.p) + lv >= 10) put(22) } else word(`left${Math.min(4, hp - dmg)}`)
          if (t.c.rested) put(23)
          let fl = 0; for (let i = 0; i < Math.min(hp, dmg); i++) if (m.def(t.c.hp[hp - 1 - i].uid).type === 'FLIP') fl++
          if (fl) put(24, fl / 2)
        }
        if (rl.attacks[o.a!]?.then.length) { word('atkthen'); askNow(u, 'attack', o.a!) }
        word(`atk${Math.min(2, o.a!)}`)
      } else if (o.t === 'skill') {
        const s = rl.skills[o.a ?? 0]
        if (s) { spend(energyOf(s.costs)); if (!s.costs.length) word('skillfree'); askNow(u, 'skill', o.a ?? 0) }
        if (at) word(at.c.rested ? 'skillrested' : 'skillready')
      } else {
        const own = m.cookies(p).length
        if (rl.play) spend(energyOf(rl.play.costs))
        word(`${o.t}|own${own}`); askNow(u, 'play', 0)
        if (o.t === 'play') { word(`play|${Math.min(5, d.hp)}hp`); let hit = 0; for (const x of rl.attacks) if (energyOf(x.costs) <= m.active(p).length) hit = Math.max(hit, x.dmg); put(25, hit / 4); if (rl.onPlay.length) word('playfx') }
      }
    }
    if (K === 'trap' && o.t === 'trap') { if (rlPlay(m, u)) spend(energyOf(m.rl(u).play!.costs)); askNow(u, 'play', 0) }
    if (K === 'replace') word(`replace|${Math.min(5, d.hp)}hp`)
  } else if (K === 'main' && o.t === 'end') {
    const on = m.active(p).length
    put(26, on / 6)
    let ready = 0; for (const c of m.cookies(p)) if (!c.rested) ready++
    put(27, ready / 2); put(28, P.hand.length / 8); put(29, (r.opts.length - 1) / 10)
  }
  if (K !== 'main' && K !== 'support' && K !== 'mulligan' && K !== 'start' && r.show?.length === 1) card('source', r.show[0])
  if (K === 'target' || K === 'optional' || K === 'mode') { /* the card whose effect is being carried out */ const src = m.offer as any; if (src?.costs) { put(30, energyOf(src.costs) / 3); for (const c of src.costs) word(`offer|${c.k}`); for (const s of src.steps || []) word(`gives|${s.k}`) } }
  if (o.a != null && K === 'hpPick') put(31, o.a / 5)
  if (o.t === 'n') { const g = /\d+/.exec(o.label); word(`${K}|n${g ? g[0] : 0}`) }
  if (o.t === 'mode') { const i = r.opts.indexOf(o); word(`mode|${i}`); const st = (m.modes as any)?.[i]; if (Array.isArray(st)) for (const s of st) word(`gives|${s.k}`) }
  if (o.uids) { const c: Record<string, number> = {}; for (const v of o.uids) { const d = m.def(v); c[d.color] = (c[d.color] || 0) + 1 } ; for (const q in c) { let have = 0; for (const v of m.active(p)) if (m.def(v.uid).color === q) have++; put(32, c[q] / 3); if (have - c[q] === 0) put(33) } }
  C.n = n; C.k = k
  return C
}
const rlPlay = (m: Match, u: number) => !!m.rl(u).play

const relu = (a: Float32Array) => { for (let i = 0; i < a.length; i++) if (a[i] < 0) a[i] = 0; return a }

export type Taken = { board: Board; choices: Choice[]; count: number }
/** A player with one set of numbers. */
export class Net {
  private cardE: (Float32Array | undefined)[] = []
  private placed = new Map<number, Float32Array>()
  private used = new Map<number, Float32Array>()
  board = newBoard()
  choices: Choice[] = []
  private h1: Float32Array
  h2: Float32Array
  private a: Float32Array
  private u: Float32Array
  private vix: Map<string, number>
  logits: number[] = []
  constructor(public w: Weights) { const d = w.d; this.h1 = new Float32Array(d.H1); this.h2 = new Float32Array(d.H2); this.a = new Float32Array(d.HP); this.u = new Float32Array(d.HP); this.vix = new Map(w.vocab.map((k, i) => [k, i])) }
  card(i: number): Float32Array {
    let e = this.cardE[i]
    if (e) return e
    const { E } = this.w.d
    e = new Float32Array(E)
    e.set(this.w.Tb)
    for (const [k, v] of facts(CARDS[i].id)) { const t = this.vix.get(k); if (t == null) continue; for (let j = 0; j < E; j++) e[j] += v * this.w.T[t * E + j] }
    return (this.cardE[i] = relu(e))
  }
  private place(zc: number): Float32Array {
    let r = this.placed.get(zc)
    if (r) return r
    const { E, H1 } = this.w.d
    r = new Float32Array(H1)
    const z = Math.floor(zc / N), e = this.card(zc % N), W = this.w.W, o = z * E * H1
    for (let i = 0; i < E; i++) { const x = e[i]; if (x) for (let j = 0; j < H1; j++) r[j] += x * W[o + i * H1 + j] }
    this.placed.set(zc, r)
    return r
  }
  private use(role: number, c: number): Float32Array {
    const key = role * N + c
    let r = this.used.get(key)
    if (r) return r
    const { E, HP } = this.w.d
    r = new Float32Array(HP)
    const e = this.card(c), R = this.w.R, o = role * E * HP
    for (let i = 0; i < E; i++) { const x = e[i]; if (x) for (let j = 0; j < HP; j++) r[j] += x * R[o + i * HP + j] }
    this.used.set(key, r)
    return r
  }
  /** Reads the board for player p. */
  see(m: Match, p: Side) {
    const B = readBoard(m, p, this.board), h = this.h1, { S, W2, b2, d: { H1, H2 } } = this.w
    h.set(this.w.b1)
    for (let i = 0; i < B.n; i++) { const r = this.place(B.z[i]), w = B.w[i]; for (let j = 0; j < H1; j++) h[j] += w * r[j] }
    for (let i = 0; i < SCALARS; i++) { const x = B.s[i]; if (x) { const o = i * H1; for (let j = 0; j < H1; j++) h[j] += x * S[o + j] } }
    const g = this.h2
    g.set(b2)
    for (let i = 0; i < H1; i++) { const x = h[i]; if (x > 0) { const o = i * H2; for (let j = 0; j < H2; j++) g[j] += x * W2[o + j] } }
    relu(g)
  }
  /** The chance that the player the board was read for wins, 0 to 1. */
  chance(): number { const H2 = this.h2.length; let v = this.w.vb[0]; for (let j = 0; j < H2; j++) v += this.h2[j] * this.w.v[j]; return 1 / (1 + Math.exp(-v)) }
  value(m: Match, p: Side): number { if (m.s.winner != null) return m.s.winner === p ? 1 : 0; this.see(m, p); return this.chance() }
  /** A mark for each choice of the question now asked. Also leaves the board and the choices read (for learning). */
  marks(m: Match): number[] {
    const r = m.req!, { A, B, c, q, G, Gb, d: { E, H2, HP } } = this.w, a = this.a, u = this.u, L = this.logits
    this.see(m, r.p)
    a.set(c)
    for (let i = 0; i < H2; i++) { const x = this.h2[i]; if (x) { const o = i * HP; for (let j = 0; j < HP; j++) a[j] += x * A[o + j] } }
    L.length = r.opts.length
    const gs: (Float32Array | undefined)[] = []
    for (let oi = 0; oi < r.opts.length; oi++) {
      const C = readChoice(m, r.opts[oi], (this.choices[oi] ||= newChoice()))
      u.set(a)
      for (let i = 0; i < C.n; i++) { const o = C.r[i] * HP, w = C.w[i]; for (let j = 0; j < HP; j++) u[j] += w * B[o + j] }
      let s = 0
      for (let i = 0; i < C.k; i++) {
        const role = C.role[i], R = this.use(role, C.card[i])
        for (let j = 0; j < HP; j++) u[j] += R[j]
        let g = gs[role]
        if (!g) { g = gs[role] = new Float32Array(E); const go = role * H2 * E; for (let j = 0; j < E; j++) g[j] = Gb[role * E + j]; for (let x = 0; x < H2; x++) { const y = this.h2[x]; if (y) for (let j = 0; j < E; j++) g[j] += y * G[go + x * E + j] } }
        const e = this.card(C.card[i])
        for (let j = 0; j < E; j++) s += g[j] * e[j]
      }
      for (let j = 0; j < HP; j++) if (u[j] > 0) s += u[j] * q[j]
      L[oi] = s
    }
    return L
  }
  /** Plays by its marks: with `heat` 1 as often as it believes in each choice, lower is stricter, 0 always the best. */
  pick(m: Match, rnd: () => number, heat = 1): number {
    const n = m.req!.opts.length
    if (n < 2) return 0
    return draw(this.marks(m), rnd, heat)
  }
}
export function draw(L: number[], rnd: () => number, heat = 1): number {
  let top = 0
  for (let i = 1; i < L.length; i++) if (L[i] > L[top]) top = i
  if (heat <= 0) return top
  let sum = 0
  const x: number[] = []
  for (let i = 0; i < L.length; i++) sum += x[i] = Math.exp((L[i] - L[top]) / heat)
  let t = rnd() * sum
  for (let i = 0; i < L.length; i++) { t -= x[i]; if (t <= 0) return i }
  return top
}
export type { Cookie }

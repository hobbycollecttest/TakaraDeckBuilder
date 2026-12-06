// The arranged board used by cards-test.ts: real cards laid out by hand, then played through the real game flow.
// new T({ a: [...], b: [...], ... }) starts on turn 3 in A's Main Phase (turn: 1 gives B's Main Phase on turn 4).
import { DEFS, Match, type Cookie, type Opt, type Req, type Side } from '../../src/sim/cr/engine.js'
const byNo = new Map([...DEFS.values()].map((d) => [d.no, d]))
const id = (no: string) => { const d = byNo.get(no); if (!d) throw new Error(`no card ${no}`); return d.id }
// One plain LV.1 Cookie of each color, used as HP cards, support cards and hand filler.
const FILL: Record<string, string> = { R: id('BS1-007'), Y: id('BS1-032'), G: id('BS1-057'), B: id('BS2-032'), P: id('BS2-053'), K: id('BS11-102') }
let failed = 0, passed = 0
export const check = (ok: boolean, what: string) => { if (!ok) { failed++; console.log('FAIL', what) } else { passed++; if (process.argv.includes('-v')) console.log('ok  ', what) } }
type Spec = { no: string; hp?: number; rested?: boolean } | string
type Board = { a?: Spec[]; b?: Spec[]; handA?: string[]; handB?: string[]; supA?: string; supB?: string; /** Particular cards in the support area, after the plain ones. */ supCardsA?: string[]; supCardsB?: string[]; trashA?: string[]; trashB?: string[]; brkA?: string[]; brkB?: string[]; extraA?: string[]; extraB?: string[]; stageA?: string; stageB?: string; deckA?: string[]; deckB?: string[]; /** Whose Main Phase it is (default A). */ turn?: Side }
export class T {
  m: Match
  constructor(b: Board) {
    const all = (p: Side) => { const k = p ? 'B' : 'A'; const g = b as Record<string, unknown>; return [...((p ? b.b : b.a) || []).map((s) => (typeof s === 'string' ? s : s.no)), ...((g['hand' + k] as string[]) || []), ...((g['trash' + k] as string[]) || []), ...((g['brk' + k] as string[]) || []), ...((g['deck' + k] as string[]) || []), ...((g['supCards' + k] as string[]) || []), ...(g['stage' + k] ? [g['stage' + k] as string] : [])].map(id) }
    const fill = (p: Side) => { const sup = ((p ? b.supB : b.supA) || '').split('').map((c) => FILL[c]); return [...Array(60).fill(FILL.R), ...sup, ...all(p)] }
    const m = this.m = new Match({ seed: 9, decks: [fill(0), fill(1)], extras: [(b.extraA || []).map(id), (b.extraB || []).map(id)], names: ['A', 'B'], fixed: 0 })
    // Get past the opening with filler only, then lay the board out by hand.
    for (const p of [0, 1] as Side[]) { const P = m.P(p); const want = P.deck.filter((u) => m.def(u).id !== FILL.R); P.deck = [...want, ...P.deck.filter((u) => m.def(u).id === FILL.R)] }
    let guard = 0
    while (!(m.req!.kind === 'main' && m.s.turn === (b.turn ? 4 : 3)) && guard++ < 60) { const r = m.req!; const i = r.opts.findIndex((o) => o.t === 'keep' || o.t === 'none' || o.t === 'end'); m.answer(i < 0 ? 0 : i) }
    if (guard >= 60) throw new Error('setup did not reach the Main Phase')
    for (const p of [0, 1] as Side[]) {
      const P = m.P(p), k = p ? 'B' : 'A', g = b as Record<string, unknown>
      for (const c of P.battle) if (c) { P.deck.push(c.uid, ...c.hp.map((h) => h.uid)) }
      P.battle = P.battle.map(() => null)
      P.deck.push(...P.hand.splice(0), ...P.trash.splice(0), ...P.support.splice(0).map((v) => v.uid))
      const pull = (no: string) => { for (const z of [P.deck, P.extra]) { const i = z.findIndex((u) => m.def(u).no === no); if (i >= 0) return z.splice(i, 1)[0] } throw new Error(`${no} is not in the deck`) }
      const filler = (cid = FILL.R) => { const i = P.deck.findIndex((u) => m.def(u).id === cid); return P.deck.splice(i, 1)[0] }
      ;((p ? b.b : b.a) || []).forEach((s, slot) => { const sp = typeof s === 'string' ? { no: s } : s; const uid = pull(sp.no); const n = sp.hp ?? m.def(uid).hp; P.battle[slot] = { uid, rested: !!sp.rested, hp: Array.from({ length: n }, () => ({ uid: filler(), up: false })), once: [], from: 'hand', at: 1 } as Cookie })
      for (const no of (g['hand' + k] as string[]) || []) P.hand.push(pull(no))
      for (const no of (g['trash' + k] as string[]) || []) P.trash.push(pull(no))
      for (const no of (g['brk' + k] as string[]) || []) P.brk.push(pull(no))
      for (const c of ((p ? b.supB : b.supA) || '').split('')) P.support.push({ uid: filler(FILL[c]), rested: false })
      for (const no of (g['supCards' + k] as string[]) || []) P.support.push({ uid: pull(no), rested: false })
      const st = g['stage' + k] as string | undefined
      if (st) P.stage = { uid: pull(st), rested: false, once: [] }
      // The cards named for the deck go on top, first named drawn first; the rest of the named cards are already gone.
      const top = ((g['deck' + k] as string[]) || []).map(pull)
      P.deck.push(...top.reverse())
    }
    // The Main Phase is already waiting with its old list of choices: refill that same list.
    m.req!.opts.splice(0, m.req!.opts.length, ...m.mainOpts(m.req!.p))
  }
  get req(): Req { return this.m.req! }
  uid(no: string, p?: Side) { for (const q of p == null ? [0, 1] as Side[] : [p]) { const c = this.m.cookies(q).find((k) => this.m.def(k.uid).no === no); if (c) return c.uid } return -1 }
  ck(no: string, p?: Side): Cookie | undefined { const u = this.uid(no, p); return u < 0 ? undefined : this.m.find(u)!.c }
  hp(no: string, p?: Side) { return this.ck(no, p)?.hp.length ?? -1 }
  opts(f: (o: Opt) => boolean) { return this.req.opts.filter(f) }
  has(f: (o: Opt) => boolean) { return this.req.opts.some(f) }
  pick(f: (o: Opt) => boolean) { const i = this.req.opts.findIndex(f); if (i < 0) throw new Error(`no such option in ${this.req.kind} "${this.req.text}": ${this.req.opts.map((o) => o.t + ':' + o.label).join(' | ')}`); this.m.answer(i); return this }
  /** Attack with one card at another (by card number). */
  attack(att: string, target: string) { const a = this.uid(att, this.req.p), t = this.uid(target, this.req.p ? 0 : 1); return this.pick((o) => o.t === 'attack' && o.uid === a && o.target === t) }
  /** Answer questions until the Main Phase (or the given kind) comes back. `how` picks an answer for a question; otherwise optional effects, FLIPs, Traps and the support step are declined and every other question takes its first choice. */
  till(kind = 'main', how: (r: Req) => number | undefined = () => undefined) { let g = 0; while (this.m.req && this.req.kind !== kind && g++ < 80) { const r = this.req; const w = how(r); if (w != null && w >= 0) { this.m.answer(w); continue } const i = ['optional', 'flip', 'trap', 'support'].includes(r.kind) ? r.opts.findIndex((o) => ['no', 'pass', 'none', 'skip'].includes(o.t)) : -1; this.m.answer(i < 0 ? 0 : i) } return this }
  said(re: RegExp) { return this.m.log.some((l) => re.test(l.text)) }
}
export const done = () => { console.log(failed ? `${failed} FAILED, ${passed} passed` : `All ${passed} card tests passed.`); process.exit(failed ? 1 : 0) }

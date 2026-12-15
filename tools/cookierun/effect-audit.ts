// Plays every CookieRun card on an arranged board in each way it can be used and checks, step by step, that each effect really happens.
// Written 2026-12-15 after Plum Blossom Palace (BS13-015): its "draw 1" was read correctly but never ran, because Stages never ran their placing effect.
// Reading card text against the compiled steps could not see that. This tool watches the steps actually run:
//  - NEVER RAN: an ability of the card whose steps did not run at all in the ways the card was used.
//  - NO EFFECT: a step that ran and changed nothing on the board.
//  - WRONG CHANGE: a step that ran but did not change what its kind should (a draw that added no card to a hand, damage that took no HP, ...).
//  - CRASH: the game threw an error.
// Every "if" counts as met (Match.forceIf), and every effect that asks is used with the first choice.
// Run: npx tsx tools/cookierun/effect-audit.ts [SET or card no ...] [--all-lines] > audit.md
import { readFileSync } from 'node:fs'
import { T } from './card-board.js'
import { compile, type Step, type Ability, type Compiled } from '../../src/sim/cr/text.js'
import { Match, rules, DEFS, type Req, type Ctx } from '../../src/sim/cr/engine.js'
Match.forceIf = !process.argv.includes('--no-force-if')

type Card = { id: string; no: string; alt: number; name: string; type: string; color: string; lv: number | null; hp: number | null; text: string }
const ALL = (JSON.parse(readFileSync(new URL('../../src/cookierun.json', import.meta.url), 'utf8')) as Card[]).filter((c) => !c.alt)
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const cards = ALL.filter((c) => !args.length || args.some((a) => c.no === a || c.no.split('-')[0] === a || (a === 'Stage' && c.type === 'Stage') || (a === c.type)))
const LETTER: Record<string, string> = { Red: 'R', Yellow: 'Y', Green: 'G', Blue: 'B', Purple: 'P', Black: 'K', Pure: 'R' }
const COLOR: Record<string, string> = { R: 'Red', Y: 'Yellow', G: 'Green', B: 'Blue', P: 'Purple', K: 'Black' }
const FILL: Record<string, string> = { R: 'BS1-007', Y: 'BS1-032', G: 'BS1-057', B: 'BS2-032', P: 'BS2-053', K: 'BS11-102' }
const PEP = 'ST1-014'
// Plain cards of each color for the trash and the deck, so that effects that look for a LV.2 or LV.3 Cookie, an Item, a Trap or a Stage find one.
const plain = (col: string, f: (c: Card, r: Compiled) => boolean) => ALL.find((c) => c.color === col && f(c, compile(c.type, c.text)))?.no
const quiet = (r: Compiled) => r.ok && !r.onPlay.length && !r.skills.length && !r.flip && !r.onFaint.length && !r.onTurnEnd.length && !r.special && !r.attacks.some((a) => a.then.length) && !r.statics.length && !r.onAttacked.length && !r.onTrashed.length && !r.blocker
const KIT: Record<string, { l2: string; l3: string; item: string; trap: string; stage: string }> = {}
for (const L of Object.keys(FILL)) {
  const col = COLOR[L]
  KIT[L] = {
    l2: plain(col, (c, r) => c.type === 'Cookie' && c.lv === 2 && quiet(r)) || FILL[L],
    l3: plain(col, (c, r) => c.type === 'Cookie' && c.lv === 3 && quiet(r)) || FILL[L],
    item: plain(col, (c, r) => c.type === "Item" && r.ok) || FILL[L], trap: plain(col, (c, r) => c.type === "Trap" && r.ok) || FILL[L], stage: plain(col, (c, r) => c.type === "Stage" && r.ok && !r.statics.length) || FILL[L],
  }
}

// ---------- cards that fit what the card asks for ----------
// Every filter in the card's costs and steps ("1 LV.2 or higher [Y] Cookie", "1 [Arena] card", ...) gets a card that fits it,
// placed in the hand, trash, break area, support area, deck and battle areas, so that costs can be paid and effects find something.
const IDS = [...DEFS.keys()]
const CAT = new Match({ seed: 1, decks: [IDS, IDS], names: ['A', 'B'], fixed: 0 })
const catUid = new Map<string, number>()
for (const [u, id] of CAT.s.cards.entries()) if (!catUid.has(id)) catUid.set(id, u)
const rank = (id: string) => { const r = rules(id); return (r.ok ? 0 : 100) + r.onPlay.length + r.skills.length + (r.flip ? 1 : 0) + r.onFaint.length + r.statics.length + r.onTurnEnd.length + r.attacks.filter((a) => a.then.length).length + (r.special ? 5 : 0) }
function filters(o: unknown, out: Record<string, unknown>[] = []): Record<string, unknown>[] {
  if (Array.isArray(o)) { for (const v of o) filters(v, out); return out }
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if ((k === 'f' || k === 'per') && v && typeof v === 'object' && !Array.isArray(v)) out.push(v as Record<string, unknown>); filters(v, out) }
  return out
}
const fitMemo = new Map<string, string | undefined>()
function fitting(f: Record<string, unknown>, color: string, self: string): string | undefined {
  const g = { ...f }; delete g.fromBrk; delete g.rested; delete g.fxPlayed; delete g.hp
  if (!Object.keys(g).length) return undefined
  const key = JSON.stringify(g) + color + self
  if (fitMemo.has(key)) return fitMemo.get(key)
  let best: string | undefined, score = 1e9
  for (const [id, u] of catUid) {
    const d = DEFS.get(id)!
    if (d.no === self || d.type === 'Extra' || !CAT.fits(u, g as never)) continue
    const sc = rank(id) + (d.color === color ? 0 : 50) + (/-\d+$/.test(id) ? 1 : 0)
    if (sc < score) { score = sc; best = d.no }
  }
  fitMemo.set(key, best)
  return best
}

// ---------- watching the steps run ----------
type Hit = { st: Step; before: string; after: string; b: Shot; a: Shot; x: string }
type Shot = { up: number; mine: number; hand: number[]; deck: number[]; trash: number[]; brk: number[]; sup: number[]; hp: number; cookies: number; stage: number; mods: number; later: number }
let hits: Hit[] | null = null
let ran = new Set<Step>()
const shot = (m: Match): Shot => {
  const q = [0, 1] as const
  return { up: q.reduce((n, p) => n + m.cookies(p).reduce((a, k) => a + k.hp.filter((h) => h.up).length, 0), 0), mine: m.cookies(0).length, hand: q.map((p) => m.P(p).hand.length), deck: q.map((p) => m.P(p).deck.length), trash: q.map((p) => m.P(p).trash.length), brk: q.map((p) => m.P(p).brk.length), sup: q.map((p) => m.P(p).support.length), hp: q.reduce((n, p) => n + m.cookies(p).reduce((a, k) => a + k.hp.length, 0), 0), cookies: m.cookies(0).length + m.cookies(1).length, stage: (m.P(0).stage ? 1 : 0) + (m.P(1).stage ? 1 : 0), mods: m.s.mods.length, later: m.s.later.length }
}
const fp = (m: Match, x: Ctx) => JSON.stringify([m.s.ps, m.s.mods, m.s.later, m.s.seen, m.s.usedOnce, m.s.faintLog, m.s.winner, (m as unknown as { queued: unknown }).queued, x])
const orig = Match.prototype.exec
Match.prototype.exec = function* (steps: Step[], x: Ctx) {
  for (const [si, st] of steps.entries()) {
    if (x.stop) return
    ran.add(st)
    const b = shot(this), before = fp(this, x)
    // The real runner looks one step ahead only for a select's question text.
    const one = st.k === 'select' && steps[si + 1] ? [st, { k: 'noop' } as unknown as Step] : [st]
    yield* orig.call(this, one, x)
    if (hits) hits.push({ st, before, after: fp(this, x), b, a: shot(this), x: JSON.stringify({ sel: x.sel, stop: x.stop }) })
  }
}

// ---------- what each kind of step should change ----------
const sum = (a: number[]) => a[0] + a[1]
const up = (k: keyof Shot) => (h: Hit) => sum(h.a[k] as number[]) > sum(h.b[k] as number[]) || (h.a[k] as number[]).some((v, i) => v > (h.b[k] as number[])[i])
const down = (k: keyof Shot) => (h: Hit) => (h.a[k] as number[]).some((v, i) => v < (h.b[k] as number[])[i])
const EXPECT: Partial<Record<string, (h: Hit) => boolean>> = {
  draw: up('hand'), oppDraw: up('hand'), drawTo: up('hand'),
  dmg: (h) => h.a.hp < h.b.hp || h.a.cookies < h.b.cookies, splitDmg: (h) => h.a.hp < h.b.hp || h.a.cookies < h.b.cookies,
  heal: (h) => h.a.hp > h.b.hp, hpUp: (h) => h.a.up > h.b.up,
  discard: down('hand'), oppDiscard: down('hand'), oppRandomDiscard: down('hand'), discardAny: down('hand'),
  mill: down('deck'), oppMill: down('deck'), millBoth: down('deck'),
  revive: (h) => h.a.cookies > h.b.cookies || h.a.hp > h.b.hp, playShown: (h) => h.a.cookies > h.b.cookies,
  toBreak: up('brk'), ownTrashToBreak: up('brk'), oppTrashToBreak: up('brk'), handToBreak: up('brk'), shownToBreak: up('brk'),
  trashToSupport: up('sup'), deckToSupport: up('sup'), handToSupport: up('sup'), hpToSupport: up('sup'), toSupport: up('sup'),
  hpToHand: up('hand'), flipToHand: up('hand'), recycle: (h) => up('hand')(h) || up('deck')(h),
  atk: (h) => h.a.mods > h.b.mods || h.a.later > h.b.later, def: (h) => h.a.mods > h.b.mods || h.a.later > h.b.later,
}
// The amount: a step with a plain number (no "for every", no "up to") must move exactly that many.
const amount = (h: Hit, sel: number[]) => {
  const st = h.st as unknown as Record<string, unknown>
  if (typeof st.n !== 'number' || st.upto || Object.keys(st).some((k) => /^(per|every|oppHand|half|by)/.test(k)) || st.n === 0) return ''
  const n = st.n as number
  const all = typeof st.t === 'string' && st.t.startsWith('all')
  const fits = (got: number) => (all ? got > 0 && got % n === 0 : got === n * many)
  const many = st.t === 'that' ? Math.max(1, sel.length) : 1
  const d = (k: 'hand' | 'deck') => sum(h.a[k]) - sum(h.b[k])
  if (st.k === 'draw' && h.b.deck.every((v) => v >= n) && d('hand') !== n) return `WRONG AMOUNT: hand changed by ${d('hand')}, not ${n}`
  if (st.k === 'heal' && !fits(h.a.hp - h.b.hp) && h.a.cookies === h.b.cookies) return `WRONG AMOUNT: HP changed by ${h.a.hp - h.b.hp}, not +${n * many}`
  if (st.k === 'dmg' && h.a.cookies === h.b.cookies && !fits(h.b.hp - h.a.hp)) return `WRONG AMOUNT: HP changed by ${h.a.hp - h.b.hp}, not -${n * many}`
  if (st.k === 'mill' && d('deck') !== -n && h.b.deck.every((v) => v >= n)) return `WRONG AMOUNT: deck changed by ${d('deck')}, not -${n}`
  return ''
}
// Steps that only choose or branch; what they lead to is checked in the steps inside them.
const CONTROL = new Set(['select', 'if', 'opt', 'branch', 'choose', 'revealBranch', 'noop', 'cost', 'payEither', 'selectEach', 'selectLvAbove', 'cookieOrStage'])

// ---------- answering questions the way a player trying the card would ----------
const eager = (r: Req) => {
  if (['optional', 'flip'].includes(r.kind)) { const i = r.opts.findIndex((o) => o.t === 'yes'); return i < 0 ? undefined : i }
  if (r.kind === 'trap') { const i = r.opts.findIndex((o) => o.t === 'pass' || o.t === 'none'); return i < 0 ? undefined : i }
  return undefined
}
const pickAns = (r: Req) => { const e = eager(r); if (e != null) return e; const i = ['support'].includes(r.kind) ? r.opts.findIndex((o) => ['no', 'pass', 'none', 'skip'].includes(o.t)) : -1; return i < 0 ? 0 : i }
/** Drive one of the engine's own generators by hand (for ways of playing a card that need another card to set them up). */
function drive(m: Match, g: Generator<Req, unknown, number>) { let r = g.next(); let n = 0; while (!r.done && n++ < 200) { const q = r.value; r = g.next(pickAns(q)) } }

type Way = { what: string; make: () => T; go: (t: T) => void; abilities: (r: Compiled) => Step[][] }
type Result = { no: string; name: string; type: string; what: string; issues: string[] }
const results: Result[] = []
const never = new Map<string, string[]>()

function rootSteps(r: Compiled): { name: string; steps: Step[] }[] {
  const o: { name: string; steps: Step[] }[] = []
  const ab = (name: string, a: Ability | null | undefined) => { if (a && a.steps.length) o.push({ name, steps: a.steps }) }
  if (r.play) ab(r.play.text ? 'play' : 'play', r.play)
  r.onPlay.forEach((a, i) => ab(`On Play ${i + 1}${a.from ? ` (from ${a.from})` : ''}`, a))
  r.skills.forEach((a, i) => ab(`skill ${i + 1}`, a))
  r.attacks.forEach((a, i) => { if (a.then.length) o.push({ name: `attack ${i + 1} effect`, steps: a.then }) })
  ab('FLIP', r.flip)
  r.onFaint.forEach((a, i) => ab(`when it faints ${i + 1}`, a))
  r.onTurnEnd.forEach((a, i) => ab(`end of turn ${i + 1}`, a))
  r.onTrashed.forEach((a, i) => ab(`placed in the trash ${i + 1}`, a))
  r.onAttacked.forEach((a, i) => ab(`when attacked ${i + 1}`, a))
  for (const k of ['onHurt', 'onBroken', 'onAllyFaint', 'onSupTrashed', 'onAttack', 'onOppTurnEnd'] as const) { const s = r[k]; if (s && s.length) o.push({ name: k, steps: s }) }
  if (r.onDiscardBy) o.push({ name: 'onDiscardBy', steps: r.onDiscardBy.steps })
  for (const s of r.statics) if ('steps' in s && s.steps.length) o.push({ name: `static ${s.k}`, steps: s.steps })
  return o
}

/** Per card: each step that ran, whether it ever really did its job, and what went wrong when it did not. */
let good = new Set<Step>()
let bad = new Map<Step, string[]>()
function attempt(c: Card, what: string, make: () => T, go: (t: T) => void) {
  const issues: string[] = []
  let t: T
  try { t = make() } catch (e) { results.push({ no: c.no, name: c.name, type: c.type, what, issues: [`BOARD: ${(e as Error).message.slice(0, 160)}`] }); return }
  hits = []
  try { go(t) } catch (e) { const msg = (e as Error).message; issues.push(/no such option/.test(msg) ? `NOT OFFERED: ${msg.slice(0, 200)}` : `CRASH: ${msg.slice(0, 200)}`) }
  const hs = hits; hits = null
  for (const h of hs) {
    if (CONTROL.has(h.st.k)) continue
    const what2 = JSON.stringify(h.st).slice(0, 160)
    const sel = (JSON.parse(h.x) as { sel: number[] }).sel
    // A Cookie can only be played into an empty slot of the battle area.
    if (['revive', 'playShown', 'extraPlay', 'extraUse'].includes(h.st.k) && h.b.mine >= 2 && h.a.mine >= 2) continue
    // "Then, deals 1 damage to the Cookie that battled": nothing left to hit once the attack made it faint.
    if ('t' in h.st && (h.st as { t: unknown }).t === 'battle' && /1 HP/.test(what)) continue
    const aimed = 't' in h.st && (h.st as { t: unknown }).t === 'that'
    let why = ''
    if (h.before === h.after) why = `${aimed && !sel.length ? 'NOTHING CHOSEN' : 'NO EFFECT'}`
    else { const ex = EXPECT[h.st.k]; if (ex && !ex(h)) why = 'WRONG CHANGE'; else { const am = amount(h, sel); if (am) why = am } }
    if (!why) { good.add(h.st); continue }
    const l = bad.get(h.st) || []; l.push(`${why} (${what}): ${what2}`); bad.set(h.st, l)
  }
  // The late-game board is only there to give choosing steps something to choose; a way that cannot be used on it is no news.
  if (issues.length && !/late-game/.test(what)) results.push({ no: c.no, name: c.name, type: c.type, what, issues })
}

for (const c of cards) {
  const L = LETTER[c.color] || 'R'
  const F = FILL[L], K = KIT[L]
  const r = compile(c.type, c.text)
  if (!r.ok) continue
  const want = [...new Set(filters(rules(c.id)).map((f) => fitting(f, c.color, c.no)).filter((x): x is string => !!x))].slice(0, 4)
  const wantCookie = want.find((no) => { const d = [...DEFS.values()].find((x) => x.no === no)!; return d.type === 'Cookie' || d.type === 'FLIP' })
  const wantCookies = want.filter((no) => { const d = [...DEFS.values()].find((x) => x.no === no)!; return d.type === 'Cookie' || d.type === 'FLIP' })
  const M2 = wantCookie || F, M1 = wantCookies[1] || F
  const base = { supA: L.repeat(8) + 'RYGBPK'.replace(L, ''), supB: 'RRRRRRR', supCardsA: [...want], handB: [FILL.R, FILL.R, FILL.R, FILL.R, FILL.R], handA: [F, K.l2, K.l3, K.item, ...want, ...want], trashA: [F, K.l2, K.l3, K.item, K.trap, K.stage, K.item, F, ...want, ...want], trashB: [FILL.R, KIT.R.l2, KIT.R.item], brkA: [F, K.l2, ...want], brkB: [FILL.R], stageB: KIT.R.stage, deckA: [F, K.l2, K.item, ...want, K.l3, K.trap, K.stage, F, F], deckB: [FILL.R, FILL.R, FILL.R] }
  const foe = { b: [PEP, wantCookie || FILL.R] as const }
  ran = new Set(); good = new Set(); bad = new Map()
  // A board in the middle of a game: every Cookie with 2 HP or more has lost 1, and 2 of each player's support cards are rested,
  // so that effects that heal, make cards active or count damage have something to do.
  const rough = (t: T) => {
    for (const p of [0, 1] as const) {
      const P = t.m.P(p)
      for (const k of t.m.cookies(p)) if (k.hp.length >= 2) P.deck.splice(Math.floor(P.deck.length / 2), 0, k.hp.shift()!.uid)
      P.support.slice(0, 2).forEach((v) => (v.rested = true))
    }
    if (t.req.kind === 'main') t.req.opts.splice(0, t.req.opts.length, ...t.m.mainOpts(t.req.p))
    return t
  }
  // A board late in a game, for steps that pick a Cookie with little HP, a rested one or one played by an effect this turn:
  // every Cookie is down to 1 HP, the opponent's are rested, and yours count as played by an effect this turn.
  const low = (t: T) => {
    for (const p of [0, 1] as const) {
      const P = t.m.P(p)
      for (const k of t.m.cookies(p)) { while (k.hp.length > 1) P.deck.splice(Math.floor(P.deck.length / 2), 0, k.hp.shift()!.uid); if (p === 1) k.rested = true; else (k as { fxAt?: number }).fxAt = t.m.s.turn }
    }
    if (t.req.kind === 'main') t.req.opts.splice(0, t.req.opts.length, ...t.m.mainOpts(t.req.p))
    return t
  }
  const lowToo = /"(hp|rested|fxPlayed|lv)":/.test(JSON.stringify(rules(c.id)))
  const W = (what: string, make: () => T, go: (t: T) => void) => { attempt(c, what, () => rough(make()), go); if (lowToo) attempt(c, what + ', late-game board', () => low(rough(make())), go) }
  const mine = (t: T) => (o: { uid?: number }) => o.uid != null && t.m.def(o.uid).no === c.no
  if (c.type === 'Cookie' || c.type === 'FLIP' || c.type === 'Extra') {
    if (c.type !== 'Extra') W('played from the hand', () => new T({ ...base, ...foe, b: [...foe.b], a: [F], handA: [c.no, ...base.handA] }), (t) => t.pick((o) => o.t === 'play' && mine(t)(o)).till('main', eager))
    if (c.type === 'Extra') W('played from the Extra Deck', () => new T({ ...base, b: [...foe.b], a: [M1, M2], extraA: [c.no], handA: base.handA }), (t) => t.pick((o) => (o.t === 'extra' || o.t === 'awaken') && mine(t)(o)).till('main', eager))
    for (const from of ['trash', 'support', 'brk'] as const) if (r.onPlay.some((a) => a.from === from)) W(`played from the ${from} by another effect`, () => new T({ ...base, b: [...foe.b], a: [F], ...(from === 'trash' ? { trashA: [...base.trashA, c.no] } : from === 'brk' ? { brkA: [...base.brkA, c.no] } : { supCardsA: [c.no] }), handA: base.handA }), (t) => { const P = t.m.P(0); const z = from === 'trash' ? P.trash : from === 'brk' ? P.brk : null; let u: number; if (z) { u = z.find((x) => t.m.def(x).no === c.no)!; z.splice(z.indexOf(u), 1) } else { const i = P.support.findIndex((v) => t.m.def(v.uid).no === c.no); u = P.support[i].uid; P.support.splice(i, 1) } drive(t.m, (t.m as unknown as { playCookie: (p: number, u: number, on: boolean, f: string, hp?: number, by?: boolean) => Generator<Req, unknown, number> }).playCookie(0, u, true, from, undefined, true)) })
    r.skills.forEach((_, i) => W(`skill ${i + 1}`, () => new T({ ...base, b: [...foe.b], a: [c.no, M2], handA: base.handA }), (t) => t.pick((o) => o.t === 'skill' && mine(t)(o) && o.a === i).till('main', eager)))
    r.attacks.forEach((at, i) => W(`attack ${i + 1} on Peperoncino Cookie`, () => new T({ ...base, b: [...foe.b], a: [c.no, M2], handA: base.handA }), (t) => { const a = t.uid(c.no, 0), tg = t.uid(PEP, 1); t.pick((o) => o.t === 'attack' && o.uid === a && o.a === i && o.target === tg).till('main', eager) }))
    r.attacks.forEach((at, i) => { if (at.then.length) W(`attack ${i + 1} on a LV.1 Cookie with 1 HP`, () => new T({ ...base, b: [PEP, { no: FILL.R, hp: 1 }], a: [c.no, M2], handA: base.handA }), (t) => { const a = t.uid(c.no, 0), tg = t.uid(FILL.R, 1); t.pick((o) => o.t === 'attack' && o.uid === a && o.a === i && o.target === tg).till('main', eager) }) })
    if (r.onFaint.length) W('fainting', () => new T({ ...base, a: [{ no: c.no, hp: 1 }, F], b: [PEP], supB: 'RRRRRRRR', turn: 1, handA: base.handA }), (t) => t.attack(PEP, c.no).till('main', eager))
    if (r.flip) W('as an HP card turned over by an attack', () => { const t = new T({ ...base, a: [K.l2, M2], b: [PEP], supB: 'RRRRRRRR', turn: 1, handA: [c.no, ...base.handA] }); const P = t.m.P(0); const u = P.hand.splice(P.hand.findIndex((x) => t.m.def(x).no === c.no), 1)[0]; const k = t.m.cookies(0)[0]; P.deck.push(k.hp.pop()!.uid); k.hp.push({ uid: u, up: false }); return t }, (t) => { const tg = t.m.cookies(0)[0].uid; t.pick((o) => o.t === 'attack' && o.target === tg).till('main', eager) })
    if (r.blocker) W('as a Blocker', () => new T({ ...base, a: [F, c.no], b: [PEP], supB: 'RRRRRRRR', turn: 1, handA: base.handA }), (t) => t.attack(PEP, F).till('main', (q) => (q.kind === 'trap' ? q.opts.findIndex((o) => o.t === 'block') : eager(q))))
    if (r.onAttacked.length) W('when the opponent attacks it', () => new T({ ...base, a: [c.no, M2], b: [PEP], supB: 'RRRRRRRR', turn: 1, handA: base.handA }), (t) => t.attack(PEP, c.no).till('main', (q) => (q.kind === 'trap' ? q.opts.findIndex((o) => mine(t)(o)) : eager(q))))
    if (r.onTurnEnd.length) W('at the end of your turn', () => { const t = new T({ ...base, b: [...foe.b], a: [c.no, M2], handA: base.handA }); t.m.P(0).support.slice(0, 3).forEach((v) => (v.rested = true)); t.req.opts.splice(0, t.req.opts.length, ...t.m.mainOpts(0)); return t }, (t) => t.pick((o) => o.t === 'end').till('main', eager))
    if (r.onOppTurnEnd?.length) W("at the end of the opponent's turn", () => new T({ ...base, a: [c.no, M2], b: [PEP], turn: 1, handA: base.handA }), (t) => t.pick((o) => o.t === 'end').till('main', eager))
    if (r.onHurt?.length) W('attacked and still in the battle area', () => new T({ ...base, a: [{ no: c.no, hp: 8 }, F], b: [PEP], supB: 'RRRRRRRR', turn: 1, handA: base.handA }), (t) => t.attack(PEP, c.no).till('main', eager))
    if (r.onAllyFaint?.length) W('when another of your Cookies faints', () => new T({ ...base, a: [c.no, { no: F, hp: 1 }], b: [PEP], supB: 'RRRRRRRR', turn: 1, handA: base.handA }), (t) => t.attack(PEP, F).till('main', eager))
  } else if (c.type === 'Item') {
    W('used from the hand', () => new T({ ...base, b: [...foe.b], a: [M1, M2], handA: [c.no, ...base.handA] }), (t) => t.pick((o) => o.t === 'item' && mine(t)(o)).till('main', eager))
  } else if (c.type === 'Trap') {
    W('used when the opponent attacks', () => new T({ ...base, a: [F, { no: F, hp: 1 }], b: [PEP], supB: 'RRRRRRRR', turn: 1, handA: [c.no, ...base.handA] }), (t) => t.attack(PEP, F).till('main', (q) => (q.kind === 'trap' ? q.opts.findIndex((o) => mine(t)(o)) : eager(q))))
  } else if (c.type === 'Stage') {
    W('placed from the hand', () => new T({ ...base, b: [...foe.b], a: [M1, M2], handA: [c.no, ...base.handA] }), (t) => t.pick((o) => o.t === 'stage' && mine(t)(o)).till('main', eager))
    r.skills.forEach((_, i) => W(`its Activate ${i + 1}`, () => new T({ ...base, b: [...foe.b], a: [M1, M2], stageA: c.no, handA: base.handA }), (t) => t.pick((o) => o.t === 'skill' && o.a === i && mine(t)(o)).till('main', eager)))
    if (r.onTurnEnd.length) W('at the end of your turn', () => new T({ ...base, b: [...foe.b], a: [M1, M2], stageA: c.no, handA: base.handA }), (t) => t.pick((o) => o.t === 'end').till('main', eager))
  }
  // Second tries with the board set the other way: room in the battle area, and your Cookies rested.
  const plays = /"(revive|playShown|extraPlay|extraUse)"/.test(JSON.stringify(rules(c.id)))
  if (plays && (c.type === 'Cookie' || c.type === 'FLIP')) {
    W('played from the hand into an empty battle area', () => { const t = new T({ ...base, b: [...foe.b], a: [F], handA: [c.no, ...base.handA] }); const P = t.m.P(0); P.deck.push(P.battle[0]!.uid, ...P.battle[0]!.hp.map((h) => h.uid)); P.battle[0] = null; t.req.opts.splice(0, t.req.opts.length, ...t.m.mainOpts(0)); return t }, (t) => t.pick((o) => o.t === 'play' && mine(t)(o)).till('main', eager))
    r.skills.forEach((_, i) => W(`skill ${i + 1} with a free slot`, () => new T({ ...base, b: [...foe.b], a: [c.no], handA: base.handA }), (t) => t.pick((o) => o.t === 'skill' && mine(t)(o) && o.a === i).till('main', eager)))
    r.attacks.forEach((at, i) => { if (at.then.length) W(`attack ${i + 1} with a free slot`, () => new T({ ...base, b: [...foe.b], a: [c.no], handA: base.handA }), (t) => { const a = t.uid(c.no, 0), tg = t.uid(PEP, 1); t.pick((o) => o.t === 'attack' && o.uid === a && o.a === i && o.target === tg).till('main', eager) }) })
  }
  if (plays && (c.type === 'Item' || c.type === 'Stage')) W(c.type === 'Item' ? 'used from the hand with a free slot' : 'its Activate with a free slot', () => new T({ ...base, b: [...foe.b], a: [M2], handA: [c.no, ...base.handA], ...(c.type === 'Stage' ? { stageA: c.no } : {}) }), (t) => t.pick((o) => (o.t === 'item' || o.t === 'skill') && mine(t)(o)).till('main', eager))
  if (/"k":"active"/.test(JSON.stringify(rules(c.id)))) {
    const rest = (t: T) => { for (const k of t.m.cookies(0)) k.rested = true; t.req.opts.splice(0, t.req.opts.length, ...t.m.mainOpts(0)); return t }
    if (c.type !== 'Stage') r.skills.forEach((_, i) => W(`skill ${i + 1} with your Cookies rested`, () => rest(new T({ ...base, b: [...foe.b], a: [c.no, M2], handA: base.handA })), (t) => t.pick((o) => o.t === 'skill' && mine(t)(o) && o.a === i).till('main', eager)))
    if (c.type === 'Item' || c.type === 'Stage') W('used with your Cookies rested', () => rest(new T({ ...base, b: [...foe.b], a: [M1, M2], handA: [c.no, ...base.handA], ...(c.type === 'Stage' ? { stageA: c.no } : {}) })), (t) => t.pick((o) => (o.t === 'item' || o.t === 'skill') && mine(t)(o)).till('main', eager))
  }
  // Things a test board cannot easily make happen by playing: the event is made to happen inside the engine, then the game settles what it set off.
  type Eng = { hurt: (u: number, n: number, why: string) => Generator<Req, unknown, number>; settle: () => Generator<Req, unknown, number>; trashCookie: (u: number) => boolean; leave: (u: number) => unknown; toBrk: (u: number, p: number, by?: Ctx) => void; thrown: (u: number, x: Ctx) => void; note: (p: number, k: string) => void; playCookie: (p: number, u: number, on?: boolean, from?: string) => Generator<Req, unknown, number> }
  const E = (t: T) => t.m as unknown as Eng
  const me = (t: T) => t.uid(c.no, 0)
  if (r.onFaint.some((a) => a.yourTurn)) W('fainting on your own turn (1 damage from an effect)', () => new T({ ...base, b: [...foe.b], a: [{ no: c.no, hp: 1 }, M2], handA: base.handA }), (t) => { drive(t.m, E(t).hurt(me(t), 1, 'test')); drive(t.m, E(t).settle()) })
  if (r.onTrashed.length) W('placed from the battle area into the trash by an effect', () => new T({ ...base, b: [...foe.b], a: [c.no, M2], handA: base.handA }), (t) => { E(t).trashCookie(me(t)); drive(t.m, E(t).settle()) })
  if (r.onBroken?.length) W('placed in the break area by an [Arena] card effect on your turn', () => new T({ ...base, b: [...foe.b], a: [c.no, M2], handA: [...base.handA, 'BS7-086'] }), (t) => { const u = me(t); const ar = t.m.P(0).hand.find((x) => t.m.def(x).no === 'BS7-086')!; E(t).leave(u); E(t).toBrk(u, 0, { p: 0, self: ar, sel: [] }); drive(t.m, E(t).settle()) })
  if (r.onSupTrashed?.length) W('a support card placed in the trash on your turn', () => new T({ ...base, b: [...foe.b], a: [c.no, M2], handA: base.handA }), (t) => { const P = t.m.P(0); P.trash.push(P.support.shift()!.uid); E(t).note(0, 'supTrashed'); drive(t.m, E(t).settle()) })
  if (r.onDiscardBy) { const by = [...DEFS.values()].find((d) => d.name === r.onDiscardBy!.name && d.type === 'Cookie')?.no; if (by) W(`discarded by the effect of ${r.onDiscardBy.name}`, () => new T({ ...base, b: [...foe.b], a: [by, M2], handA: [c.no, ...base.handA] }), (t) => { const P = t.m.P(0); const u = P.hand.find((x) => t.m.def(x).no === c.no)!; P.hand.splice(P.hand.indexOf(u), 1); P.trash.push(u); E(t).thrown(u, { p: 0, self: t.uid(by, 0), sel: [] }); drive(t.m, E(t).settle()) }) }
  if (c.type === 'Extra' && r.onPlay.length) W('played from the Extra Deck (its condition left aside)', () => new T({ ...base, b: [...foe.b], a: [F], extraA: [c.no], handA: base.handA }), (t) => { const u = t.m.P(0).extra.find((x) => t.m.def(x).no === c.no)!; drive(t.m, E(t).playCookie(0, u)); drive(t.m, E(t).settle()) })
  // Steps that never once did their job in any of the ways above.
  const failed: string[] = []
  for (const [st, l] of bad) if (!good.has(st)) failed.push(l[0] + (l.length > 1 ? ` (and ${l.length - 1} more tries)` : ''))
  if (failed.length) results.push({ no: c.no, name: c.name, type: c.type, what: 'steps that never did their job', issues: [...new Set(failed)] })
  // Abilities whose steps never ran in any of the ways above.
  // The engine keeps its own copy of the card's steps: those are the ones that run.
  // A card can have several prints with their own ids; the board uses one of them.
  const prints = [...DEFS.values()].filter((d) => d.no === c.no).map((d) => rootSteps(rules(d.id)))
  const dead = prints[0].map((a, i) => ({ name: a.name, ok: prints.some((pr) => pr[i]?.steps.some((s) => ran.has(s))) })).filter((a) => !a.ok).map((a) => a.name)
  if (dead.length) never.set(c.no, dead)
}

if (process.argv.includes("--kit")) console.error(JSON.stringify(KIT))
const out: string[] = [`# Effect audit (${new Date().toISOString().slice(0, 10)}), ${cards.length} cards`, '']
out.push(`## Abilities that never ran (${never.size} cards)`, '')
for (const [no, d] of never) { const c = ALL.find((x) => x.no === no)!; out.push(`- ${no} ${c.name} (${c.type}): ${d.join(', ')}`) }
// Cards whose effect needs a board made for it are played in cards-play-test.ts (or cards-test.ts): those are listed apart.
const tested = new Set(['cards-play-test.ts', 'cards-test.ts', 'rules-test.ts'].flatMap((f) => readFileSync(new URL(f, import.meta.url), 'utf8').match(/\b(?:BS|ST|P)\d*-\d{3}\b/g) || []))
const open = results.filter((r) => !tested.has(r.no)), handled = results.filter((r) => tested.has(r.no))
out.push('', `## Steps that ran but did nothing, or the wrong thing, on a card with no test of its own (${open.length} uses)`, '')
for (const r of open) out.push(`- ${r.no} ${r.name} (${r.type}), ${r.what}:`, ...r.issues.map((i) => `    - ${i}`))
out.push('', `## The same, on cards played on a board made for them in cards-play-test.ts, cards-test.ts or rules-test.ts (${handled.length} uses)`, '')
for (const r of handled) out.push(`- ${r.no} ${r.name} (${r.type}), ${r.what}:`, ...r.issues.map((i) => `    - ${i}`))
console.log(out.join('\n'))

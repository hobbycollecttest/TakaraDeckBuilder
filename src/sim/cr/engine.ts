// CookieRun: Braverse rules engine. Follows the Comprehensive Rules, version 1.8 (2026-11-09).
// Rule numbers in the comments point into tools/cookierun/rules/rules-1.8.txt.
//
// Built the same way as the HORO-BEAT engine: the whole game is one generator that runs until it
// needs a decision, hands out a request with the legal options, and continues with the answer.
// A match is its setup (seed and both decks) plus the list of answers, so it can be replayed anywhere.
import raw from '../../cookierun.json' with { type: 'json' }
import tags from './tags.json' with { type: 'json' }
import hold from './hold.json' with { type: 'json' }
import { compile, type Grant, type Ability, type Compiled, type Cond, type Cost, type Dur, type Filt, type Sel, type Step, type Tgt } from './text.js'
import { sbCards, sbFlag, type SbBoard, type SbSide } from '../sandbox.js'
import { rockPaperScissors, wonLine, type Round } from '../rps.js'

export type Side = 0 | 1
export type Def = { id: string; pic: string; no: string; name: string; type: string; color: string; lv: number; hp: number; text: string; set: string }
type RawCard = { id: string; pic: string; no: string; name: string; type: string; color: string; lv: number | null; hp: number | null; text: string; set: string }
// Every printing of a card plays by one printing's text. Reprints word things differently
// (and some carry a stray FLIP line), but they are the same card.
// A few numbers are shared by two different cards in the official list (P-103 Blossom and Choco Drizzle, P-104 Buttercup and
// Green Tea Mousse, P-105 Bubbles and Pudding a la Mode, BS12-021 Mango and Greenbell), so the card is the number AND the name.
// Jeff 2026-12-07: Green Tea Mousse P-104 played by Buttercup's text ("other than [Buttercup Cookie]") and could move itself.
// Of the printings of one card, the first whose text the simulator can read is used (p-104-1 has a typo in its attack line).
const BASE = new Map<string, RawCard>()
const cardKey = (c: { no: string; name: string }) => `${c.no}|${c.name}`
for (const c of raw as RawCard[]) {
  const k = cardKey(c)
  const had = BASE.get(k)
  if (!had || (!compile(had.type, had.text).ok && compile(c.type, c.text).ok)) BASE.set(k, c)
}
export const DEFS = new Map<string, Def>((raw as RawCard[]).map((c) => { const b = BASE.get(cardKey(c))!; return [c.id, { ...c, type: b.type, text: b.text, lv: b.lv ?? 0, hp: b.hp ?? 0, color: b.color }] }))
const HOLD = new Set(hold as string[])
const compiled = new Map<string, Compiled>()
/** Replaying games recorded before 2026-12-20: skills whose whole effect sits behind a cost (paidSkill) were then offered even when they could do nothing,
 * and asked Pay or Skip. Tools that replay old records (tools/cookierun/bot-test.ts) turn this on so their answer lists still fit. */
export const OLD = { askPaid: false }
export function rules(id: string): Compiled {
  let c = compiled.get(id)
  if (!c) {
    const d = DEFS.get(id)!
    c = compile(d.type, d.text)
    // Cards whose text in our database does not match the official card list are kept out until they are corrected.
    if (HOLD.has(d.no)) { c.ok = false; c.why.push('text needs checking against the official card') }
    compiled.set(id, c)
  }
  return c
}
/** Can the simulator play this card by its printed text? */
export const playable = (id: string) => DEFS.has(id) && rules(id).ok
const LETTER: Record<string, string> = { Red: 'R', Yellow: 'Y', Green: 'G', Blue: 'B', Purple: 'P', Black: 'K' }
// The tag printed in the lower left corner of a card (Arena, Ancient, Beast, Dragon), from the official card list.
const TAGS = tags as Record<string, string>
export const tagOf = (d: Def) => TAGS[d.no] || ''
/** A Cookie that lives in the main deck. */
export const isCookie = (d: Def) => d.type === 'Cookie' || d.type === 'FLIP'
const isExtra = (d: Def) => d.type === 'Extra'

export type Opt = { t: string; label: string; uid?: number; a?: number; target?: number; /** The support cards one way of paying would rest. */ uids?: number[] }
export type Req = { p: Side; kind: string; text: string; opts: Opt[]; show?: number[]; /** The energy being paid, as color letters. */ cost?: string; /** Rock paper scissors thrown so far (src/sim/rps.ts). */ rps?: Round[]; /** Where my own Cookies chosen to pay a cost go (faint, brk, trash, bottom, hand), so a player can weigh the break area. */ to?: string; /** One pick of several: the most cards, the fewest that must be chosen, and how many are already chosen. The table lets the player choose them all, then confirm. */ many?: { n: number; min: number; at: number }; /** An HP pick shown as the Cookies' HP piles (Jeff 2026-12-18: Candied Yam Cookie): these Cookies' piles are laid out like the face-up screen. */ hpOf?: number[] }
export type HP = { uid: number; up: boolean }
/** A Cookie in the battle area. The last HP card is the top one. */
export type Cookie = { uid: number; rested: boolean; hp: HP[]; once: string[]; frozen?: boolean; /** HP count when last looked at, and the turn it last went down. */ seenHp?: number; lost?: number; /** The turn an effect last set it as active. */ woke?: number; /** The turn its attack last made an opposing Cookie faint, and a skill waiting for that to happen this turn (Tarte Tatin Cookie). */ slew?: number; armed?: { turn: number; steps: Step[] }; /** Where it was played from and on which turn, for Awaken conditions. */ from?: string; at?: number; /** The Cookie under an Awakened Cookie (4-9). */ under?: number[]; /** Cards the controller may discard at the Active Phase to set it active anyway. */ thaw?: number; /** The card equipped to it and what that gives (10-1-7). */ equip?: { uid: number; owner: Side; grant: Grant }; /** The turn its once-a-turn damage reduction was last used. */ shielded?: number; /** The turn it was played by an effect (BS13 Black). */ fxAt?: number }
export type Mod = { steps?: Step[]; text?: string; /** Lasts until the end of this turn number, whoever's turn it is. */ until?: number; on: number; k: 'atk' | 'def' | 'floor' | 'cost' | 'wardFx' | 'wardCap' | 'noFlip' | 'defFx' | 'capAtk' | 'noHeal' | 'noAttack' | 'noOnPlay' | 'costAny' | 'onPlaySwap' | 'lv' | 'skillPrice'; n: number; dur: Dur; by: Side; color?: string; min?: number; f?: Filt; /** The card whose effect made this change. */ from?: number; /** Only these Cookies are covered (Hollyberry's shield: those in the battle area when it was used). */ uids?: number[] }
export type PlayerState = {
  deck: number[] // the last card is the top of the deck
  hand: number[]
  /** The Extra Deck (3-9), and whether one of its Cookies was already played this turn (6-5-2-2). */
  extra: number[]
  extraPlayed: boolean
  trash: number[]
  brk: number[]
  support: { uid: number; rested: boolean; frozen?: boolean }[]
  stage: { uid: number; rested: boolean; once: string[] } | null
  battle: (Cookie | null)[]
  /** How many of this player's Cookies left the battle area and may be replaced from hand (9-6). */
  owed: number
  refreshed: boolean
  refreshes?: number
}
export type State = {
  ps: [PlayerState, PlayerState]
  cards: string[] // card id of every card in the match, by uid
  first: Side
  turn: number
  active: Side
  phase: 'setup' | 'support' | 'main' | 'battle' | 'end' | 'over'
  mods: Mod[]
  /** Cards whose once-a-game skill has been used. */
  usedOnce?: number[]
  /** Effects that wait for the end of a player's turn. */
  later: { p: Side; self: number; steps: Step[] }[]
  /** Every faint, with its turn, for cards that ask about the opponent's previous turn. */
  faintLog: { turn: number; p: Side; uid: number; /** The card whose attack or effect was being carried out when it fainted. */ by?: number }[]
  /** What has happened so far this turn, for cards that look back ("if your opponent's Cookie fainted"). */
  seen: { fainted: [number, number]; healed: [boolean, boolean]; arenaBroke: [boolean, boolean]; /** Players who cannot use Blocker for the rest of this turn. */ noBlock: [boolean, boolean]; /** Counters for things cards ask about: item, special, supTrashed, bottomed, bottomedArena. */ n: [Record<string, number>, Record<string, number>] }
  winner: Side | null
  reason: string
}
export type Ev = { t: string; text: string; p?: Side; uid?: number; target?: number; n?: number; view: State; /** A step that is only shown, not written in the log. */ mute?: boolean }
/** `fixed` is for rule tests only: decks keep their order (last card on top) and that player goes first. */
export type Setup = { seed: number; decks: [string[], string[]]; names: [string, string]; fixed?: Side; /** A coin toss whose winner chooses to go first or second (games before 2026-12-11 had none). */ toss?: boolean; /** Rock paper scissors in place of the coin toss: the winner chooses to go first or second (Jeff, 2026-12-15). */ rps?: boolean; extras?: [string[], string[]]; /** Players who choose for themselves which support cards to rest. */ manualPay?: [boolean, boolean]; /** Sandbox: the match starts from this board instead of an opening hand (src/sim/sandbox.ts). */ board?: SbBoard }
export type Gen<T = void> = Generator<Req, T, number>
/** What an effect knows while it runs. */
export type Ctx = { p: Side; self: number; sel: number[]; /** The player had a Cookie in the battle area when this effect began: the effect is then finished as written even if paying for it emptied the battle area (Jeff's ruling 2026-12-06, Truffle Cookie). */ began?: boolean; attached?: number; battle?: number; killed?: boolean; /** The last optional or moving step really happened ("if you did"). */ did?: boolean; /** Cards revealed or discarded to pay, for effects that refer back to them. */ shown?: number[]; /** Cards revealed from hand to pay, kept apart because a Cookie played in between replaces `shown` (Puny Strength). */ revealed?: number[]; /** How many cards an effect rested, for damage that depends on it. */ count?: number; /** Cards taken off the deck to be looked at, waiting to be put somewhere. */ viewed?: number[]; /** A required step could not be done, so the rest of the effect does not happen (official FAQ, Cookies of Legend). */ stop?: boolean; /** The cost step this skill is used by paying: paid with no question (paidSkill). */ prepaid?: Step }

/** "A Cookie that does not have [Skill]": any printed ability other than its attacks (and a FLIP card's FLIP effect). Per-set check 2026-12-11: the filter was read but never applied. */
const skillMemo = new Map<string, boolean>()
function hasSkill(d: { id: string; type: string; text: string }) {
  let v = skillMemo.get(d.id)
  if (v == null) {
    const lines = d.text.split('\n').map((l) => l.trim()).filter(Boolean)
    v = d.type === 'FLIP' ? lines.some((l) => /^\[/.test(l)) : lines.some((l) => !/^<(?:\[[A-Z]\])+>?/.test(l) && !/^Then,/.test(l) && !/^FLIP:/.test(l) && !/^\(/.test(l))
    skillMemo.set(d.id, v)
  }
  return v
}
class Over {
  constructor(public winner: Side, public reason: string) {}
}

function mulberry32(seed: number) {
  let a = seed >>> 0
  const f = () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  /** Where the dice are now: mulberry32(f.at()) goes on from there. */
  f.at = () => a
  return f
}
/** A match as it stood at the start of a turn, before `n` answers more were given: a copy can start from here instead of from the first card (Match.copier). */
export type Mark = { n: number; rand: number; f: Record<string, unknown>; /** Taken in the middle of this player's Main Phase, at the question what to do next (Match.snap). */ mid?: Side }
type Look = { /** The cards when they were looked up (a rule test may put another card in a place). */ ids: string[]; defs: Def[]; rls: Compiled[] }
const looks = new WeakMap<string[], Look>()
const lookOf = (cards: string[]): Look => { let l = looks.get(cards); if (!l) looks.set(cards, l = { ids: [...cards], defs: cards.map((c) => DEFS.get(c)!), rls: [] }); return l }
/** Left out of a mark: what a copy makes itself. */
const OWN = new Set(['gen', 'rand', 'req', 'setup', 'tap', 'events', 'record', 'marks', 'mark', 'copies', 'from', 'looked'])
/** Parts that never change once made (the card list, the rules a card's effect was read into): shared by all copies. */
const FIXED = new Set(['cards', 'steps', 'grant', 'costs'])
function cloned<T>(v: T): T {
  if (v === null || typeof v !== 'object') return v
  if (Array.isArray(v)) { const n = v.length, a = new Array(n); for (let i = 0; i < n; i++) { const x = v[i]; a[i] = x !== null && typeof x === 'object' ? cloned(x) : x } return a as T }
  const o: Record<string, unknown> = {}
  for (const k in v) { const x = v[k] as unknown; o[k] = x !== null && typeof x === 'object' && !FIXED.has(k) ? cloned(x) : x }
  return o as T
}
/** `cloned` for the table, which is copied most: lists of card numbers are copied as they are. */
const sidesOf = (P: PlayerState): PlayerState => ({
  ...P, deck: P.deck.slice(), extra: P.extra.slice(), hand: P.hand.slice(), trash: P.trash.slice(), brk: P.brk.slice(),
  support: P.support.map((v) => ({ ...v })), stage: P.stage && cloned(P.stage), battle: P.battle.map((k) => k && { ...(cloned({ ...k, hp: [] }) as Cookie), hp: k.hp.map((h) => ({ uid: h.uid, up: h.up })) }),
})
const tableOf = (s: State): State => ({ ...s, ps: [sidesOf(s.ps[0]), sidesOf(s.ps[1])], mods: cloned(s.mods), later: cloned(s.later), faintLog: s.faintLog.slice(), seen: cloned(s.seen), usedOnce: s.usedOnce?.slice() })
const partOf = (k: string, v: unknown): unknown => (k === 's' ? tableOf(v as State) : k === 'log' ? (v as unknown[]).slice() : v !== null && typeof v === 'object' ? cloned(v) : v)
const other = (p: Side) => (1 - p) as Side
const test = (v: number, [op, n]: [string, number]) => (op === '=' ? v === n : op === '>=' ? v >= n : v <= n)

const MOVES = new Set(['bounce', 'faint', 'trash', 'toBreak', 'toDeckBottom', 'toDeckTop', 'toSupport', 'topOrBottom'])
const flat = (costs: Cost[]): Cost[] => costs.flatMap((c) => (c.k === 'both' ? flat([c.a, c.b]) : [c]))

/** Words for one way of paying, for the "choose how to pay" question (Jeff 2026-12-08: Madeleine Cookie said "support cards" for a cost paid from the hand). */
function payWords(c: Cost): string {
  const n = (c as { n?: number }).n ?? 1
  const cards = (k: number) => (k === 1 ? '1 card' : `${k} cards`)
  const cookies = (k: number) => (k === 1 ? '1 Cookie' : `${k} Cookies`)
  switch (c.k) {
    case 'energy': return `Rest ${c.c.length} support card${c.c.length === 1 ? '' : 's'}`
    case 'discard': return `Discard ${cards(n)} from your hand`
    case 'handToBreak': return `Place ${cookies(n)} from your hand in the break area`
    case 'trashToBreak': return `Place ${cookies(n)} from your trash in the break area`
    case 'ownCookie': return c.to === 'brk' ? `Place ${cookies(n)} from your battle area in the break area` : c.to === 'hand' ? `Return ${cookies(n)} from your battle area to your hand` : c.to === 'trash' ? `Place ${cookies(n)} from your battle area in the trash` : `Use ${cookies(n)} from your battle area`
    case 'moveToSupport': return `Place it from your ${c.from} in the support area`
    default: return 'Pay this cost'
  }
}
/** What equipping this card gives, read from its own text: for a card placed straight onto a Cookie in the sandbox. */
function equipGrant(id: string): Grant {
  let found: Grant | null = null
  const walk = (o: unknown) => {
    if (found || !o || typeof o !== 'object') return
    if ((o as { k?: string }).k === 'equip' && (o as { grant?: Grant }).grant) { found = (o as { grant: Grant }).grant; return }
    for (const v of Object.values(o as Record<string, unknown>)) walk(v)
  }
  walk(rules(id))
  return found ?? {}
}
/** Which part of Match.exec carries out a step. In parts, because one function for all of them was so long that V8 kept preparing it again whenever it was entered fresh: the winning-turn solver runs 3 times faster (2027-01-01). */
const PART: Partial<Record<Step['k'], 'exec1' | 'exec2' | 'exec3' | 'exec4' | 'exec5' | 'exec6' | 'exec7' | 'exec8' | 'exec9' | 'exec10' | 'exec11' | 'exec12' | 'exec13' | 'exec14' | 'exec15' | 'exec16' | 'exec17' | 'exec18' | 'exec19'>> = { select: 'exec1', if: 'exec1', opt: 'exec1', dmg: 'exec1', heal: 'exec2', atk: 'exec2', def: 'exec2', draw: 'exec2', discard: 'exec2', mill: 'exec2', trashStage: 'exec2', bounce: 'exec3', faint: 'exec3', trash: 'exec3', active: 'exec3', rest: 'exec3', hpTrash: 'exec3', oppDiscard: 'exec3', defFx: 'exec3', capAtk: 'exec3', noHeal: 'exec3', atTurnEnd: 'exec3', oppHandToBottom: 'exec4', oppSupportSelfTrash: 'exec4', handToDeckAll: 'exec4', peekHand: 'exec4', recycleBoth: 'exec4', hpSteal: 'exec4', handSteal: 'exec5', shownFlip: 'exec5', shownToBreak: 'exec5', hpMove: 'exec5', handToBreak: 'exec6', ownTrashToBreak: 'exec6', hpUp: 'exec6', flipSwap: 'exec6', oppDraw: 'exec6', selectEach: 'exec7', peekHp: 'exec7', noAttack: 'exec7', cookieOrStage: 'exec7', hpToSupport: 'exec7', noOnPlay: 'exec7', stageToBottom: 'exec7', massMove: 'exec7', afterBattle: 'exec7', atkUntilMyNext: 'exec7', attackPrice: 'exec7', costAnyTurn: 'exec7', deckSplit: 'exec8', playShown: 'exec8', branch: 'exec8', revealBranch: 'exec8', discardAny: 'exec8', brkPick: 'exec8', bottomSort: 'exec9', stageToTrash: 'exec9', selfTrashToBreak: 'exec9', payEither: 'exec9', sumPick: 'exec9', onPlaySwap: 'exec9', unequip: 'exec10', selectLvAbove: 'exec10', win: 'exec10', noop: 'exec10', setLv: 'exec10', skillPrice: 'exec10', extraAtkFx: 'exec10', extraUse: 'exec10', extraPlay: 'exec11', scry: 'exec11', hpArrange: 'exec11', supportKeep: 'exec11', supportToHp: 'exec11', restSupport: 'exec11', oppTrashToBreak: 'exec11', ward: 'exec12', revealBottom: 'exec12', oppSupport: 'exec12', recycle: 'exec12', cost: 'exec13', oppRestSupport: 'exec13', activeSupport: 'exec13', oppSupportFreeze: 'exec13', handToHp: 'exec13', hpToDeck: 'exec13', splitDmg: 'exec13', noFlip: 'exec14', eitherMill: 'exec14', oppBrkToTrash: 'exec14', deckToSupport: 'exec14', recover: 'exec14', revive: 'exec15', handToSupport: 'exec15', millBoth: 'exec15', oppMill: 'exec15', choose: 'exec15', equip: 'exec16', floor: 'exec16', handToDeckTop: 'exec16', trashToSupport: 'exec16', banTurn: 'exec16', ban: 'exec16', reveal: 'exec16', reorderTop: 'exec16', dig: 'exec17', digRest: 'exec17', drawTo: 'exec17', toDeckBottom: 'exec17', bothSupportTrash: 'exec17', toSupport: 'exec17', selfToSupport: 'exec18', hpToHand: 'exec18', brkToTrash: 'exec18', freeze: 'exec18', topOrBottom: 'exec18', redirect: 'exec19', toBreak: 'exec19', toDeckTop: 'exec19', supportOut: 'exec19', oppRandomDiscard: 'exec19', flipToHand: 'exec19' }
export class Match {
  /** Test switch only: treat every "if" in card text as met. */
  static forceIf = false
  s!: State
  req: Req | null = null
  log: { turn: number; text: string }[] = []
  answers: number[] = []
  /** Turn on to keep a step-by-step record for animation. Off for tests and the computer's thinking. */
  record = false
  /** For the mass-play tool: told about every step without the cost of a snapshot. */
  tap: ((t: string, uid?: number) => void) | null = null
  events: Ev[] = []
  private gen: Gen
  rand: () => number
  /** Card numbers below this belong to the first player. */
  split = 0
  /** While an effect is moving Cookies: whose effect it is. Protected Cookies are skipped. */
  moving: Side | null = null
  /** Whose cost or effect is being carried out right now. */
  actor: Side | null = null
  /** Whose attack or effect is dealing damage right now. */
  src: Side | null = null
  /** The fight in progress, if any. */
  fight: { att: number; target: number; p: Side; a?: number; ban?: ('trap' | 'flip' | 'blocker')[]; after?: { p: Side; self: number; f: Filt; steps: Step[]; from: number; began?: boolean }[] } | null = null
  /** The optional effect being offered right now, so the computer can weigh its price against what it does. */
  offer: { costs: Cost[]; steps: Step[] } | null = null
  /** The card each player last put on the bottom of their own deck, or last revealed there (both players saw it). The computer knows the bottom card while it is still this one. */
  bottomSeen: [number, number] = [-1, -1]
  /** The choices of a "select 1 of the following" being offered right now, for the computer. */
  modes: Step[][] | null = null

  /** Keep a mark at the start of every turn (`mark` is the last one). */
  marks = false
  mark: Mark | null = null
  /** The mark this copy was made from. */
  private from: Mark | null = null

  constructor(public setup: Setup, rec = false, from?: Mark, marks = false) {
    this.record = rec
    this.marks = marks
    if (from) {
      this.from = from
      this.rand = mulberry32(from.rand)
      for (const k in from.f) (this as unknown as Record<string, unknown>)[k] = partOf(k, from.f[k])
      this.gen = from.mid == null ? this.loop() : this.resume(from.mid)
      this.step()
      return
    }
    this.rand = mulberry32(setup.seed)
    const cards: string[] = []
    const mk = (ids: string[], extra: string[]): PlayerState => ({
      deck: ids.map((id) => cards.push(id) - 1), extra: extra.map((id) => cards.push(id) - 1), extraPlayed: false, hand: [], trash: [], brk: [], support: [], stage: null, battle: [null, null], owed: 0, refreshed: false,
    })
    const sb = setup.board
    const a = sb ? this.fromBoard(sb.sides[0], cards, 0) : mk(setup.decks[0], setup.extras?.[0] ?? [])
    this.split = cards.length
    const b = sb ? this.fromBoard(sb.sides[1], cards, 1) : mk(setup.decks[1], setup.extras?.[1] ?? [])
    this.s = { ps: [a, b], cards, first: 0, turn: 0, active: 0, phase: 'setup', mods: [], later: [], faintLog: [], seen: { fainted: [0, 0], healed: [false, false], arenaBroke: [false, false], noBlock: [false, false], n: [{}, {}] }, winner: null, reason: '' }
    this.gen = this.run()
    this.step()
  }

  // ---------- sandbox ----------
  /** One side of a sandbox board as the engine keeps it. Cards are numbered in the order they are met, first player's side first. */
  private fromBoard(S: SbSide, cards: string[], p: Side): PlayerState {
    const add = (id: string) => cards.push(id) - 1
    const ids = (z: string) => sbCards(S, z).filter((c) => DEFS.has(c.id))
    const P: PlayerState = { deck: [], extra: [], extraPlayed: false, hand: [], trash: [], brk: [], support: [], stage: null, battle: [null, null], owed: 0, refreshed: false }
    P.deck = ids('deck').map((c) => add(c.id))
    P.hand = ids('hand').map((c) => add(c.id))
    P.extra = ids('extra').map((c) => add(c.id))
    P.trash = ids('trash').map((c) => add(c.id))
    P.brk = ids('brk').map((c) => add(c.id))
    P.support = ids('support').map((c) => ({ uid: add(c.id), rested: sbFlag(c, 'rested') }))
    const st = (S.stage || [])[0]
    if (st && DEFS.has(st.id)) P.stage = { uid: add(st.id), rested: sbFlag(st, 'rested'), once: [] }
    for (const i of [0, 1]) {
      const c = (S.battle || [])[i]
      if (!c || !DEFS.has(c.id)) continue
      const k: Cookie = { uid: add(c.id), rested: sbFlag(c, 'rested'), hp: ids(`hp${i}`).map((h) => ({ uid: add(h.id), up: sbFlag(h, 'up') })), once: [] }
      const eq = (S[`eq${i}`] || [])[0]
      if (eq && DEFS.has(eq.id)) {
        const uid = add(eq.id)
        k.equip = { uid, owner: p, grant: equipGrant(eq.id) }
      }
      P.battle[i] = k
    }
    return P
  }
  /** The table as it stands, as a sandbox board, so a match in progress can be edited and played on (Jeff 2026-12-15). */
  board(): SbBoard {
    const s = this.s
    const side = (p: Side): SbSide => {
      const P = this.P(p)
      const c = (u: number, f?: Record<string, boolean>) => ({ id: s.cards[u], ...(f ? { f } : {}) })
      const out: SbSide = {
        deck: P.deck.map((u) => c(u)), hand: P.hand.map((u) => c(u)), extra: P.extra.map((u) => c(u)),
        // Cookies under an Awakened Cookie have no zone of their own in the sandbox: they go to the trash.
        trash: [...P.trash, ...P.battle.flatMap((k) => k?.under ?? [])].map((u) => c(u)), brk: P.brk.map((u) => c(u)),
        support: P.support.map((v) => c(v.uid, v.rested ? { rested: true } : undefined)),
        stage: [P.stage ? c(P.stage.uid, P.stage.rested ? { rested: true } : undefined) : null],
        battle: P.battle.map((k) => (k ? c(k.uid, k.rested ? { rested: true } : undefined) : null)),
      }
      P.battle.forEach((k, i) => {
        out[`hp${i}`] = (k?.hp ?? []).map((h) => c(h.uid, h.up ? { up: true } : undefined))
        out[`eq${i}`] = [k?.equip ? c(k.equip.uid) : null]
      })
      return out
    }
    return { v: 1, sides: [side(0), side(1)], at: { active: s.active, turn: Math.max(1, s.turn), start: s.phase === 'main' ? 'main' : 'turn' } }
  }

  static replay(setup: Setup, answers: number[]) {
    const m = new Match(setup)
    for (const a of answers) m.answer(a)
    return m
  }
  private copies: { n: number; make: () => Match } | null = null
  /** A copy of the match as it stands, for looking ahead. */
  copy(answers = this.answers): Match {
    if (this.copies?.n !== this.answers.length) this.copies = { n: this.answers.length, make: Match.copier(this.setup, this.answers, this.mark ?? this.from) }
    const m = this.copies.make()
    // Answers past this point: these are played on the copy.
    for (let i = this.answers.length; i < answers.length; i++) m.answer(answers[i])
    return m
  }
  /** Copies of the match as it stands, for many of them. */
  fork(): () => Match { const base = this.copies?.n === this.answers.length ? this.copies.make : Match.copier(this.setup, this.answers, this.mark ?? this.from); return base }
  /** Everything about the match at this moment, apart from the question waiting. */
  private still(): Mark {
    const f: Record<string, unknown> = {}
    for (const k of Object.keys(this)) if (!OWN.has(k)) f[k] = partOf(k, (this as unknown as Record<string, unknown>)[k])
    return { n: this.answers.length, rand: (this.rand as unknown as { at: () => number }).at(), f }
  }
  /** Copies of the match as it stands in the middle of a turn, without playing the turn again (Jeff, 2027-01-01: the winning-turn solver looks at thousands of positions). Only at the question what to do next
   * in the Main Phase; null anywhere else. */
  snap(): (() => Match) | null {
    if (this.req?.kind !== 'main' || !('at' in this.rand)) return null
    const mark: Mark = { ...this.still(), mid: this.req.p }
    return () => new Match(this.setup, false, mark)
  }
  /** The board as one text: two turns that leave the same one are the same turn. */
  boardKey(): string { const s = this.s, up = (a: number[]) => [...a].sort((x, y) => x - y); return JSON.stringify([s.ps.map((P) => ({ ...P, hand: up(P.hand), trash: up(P.trash) })), s.mods.length, s.later.length, s.winner, s.turn, this.req?.kind]) }
  /** Makes copies of the match at this point, each from the start of the turn being played instead of from the first card (Jeff, 2026-12-31: more practice games in the same 10 seconds). */
  static copier(setup: Setup, answers: number[], from: Mark | null = null): () => Match {
    const first = new Match(setup, false, from ?? undefined, true)
    for (let i = from?.n ?? 0; i < answers.length; i++) first.answer(answers[i])
    const mark = first.mark ?? from, rest = mark ? answers.slice(mark.n) : answers
    return () => { const m = new Match(setup, false, mark ?? undefined); for (const a of rest) m.answer(a); return m }
  }
  /** A finished game played again from the first card with every step kept, for watching it back (replays, Jeff 2026-12-11). */
  static watch(setup: Setup, answers: number[]) {
    const m = new Match(setup, true)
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
      this.fight = null
      this.req = null
      this.say(`${this.sv(e.winner, 'wins')}. ${e.reason}`, { t: 'victory', p: e.winner })
    }
  }

  // ---------- reading the table ----------
  P(p: Side) { return this.s.ps[p] }
  nm(p: Side) { return this.setup.names[p] }
  /** "You draw" but "CPU draws". */
  private sv(p: Side, verb: string) {
    const n = this.nm(p)
    if (n !== 'You') return `${n} ${verb}`
    return `You ${verb === 'has' ? 'have' : verb.replace(/(sh)es$/, '$1').replace(/s$/, '')}`
  }
  private poss(p: Side) { return this.nm(p) === 'You' ? 'Your' : `${this.nm(p)}'s` }
  def(uid: number) { const c = this.s.cards[uid], l = this.look(); return l.ids[uid] === c ? l.defs[uid] : DEFS.get(c)! }
  name(uid: number) { return this.def(uid).name }
  rl(uid: number) { const l = this.look(); if (l.ids[uid] !== this.s.cards[uid]) return rules(this.s.cards[uid]); return (l.rls[uid] ??= rules(this.s.cards[uid])) }
  /** The cards of this match looked up once, shared by all its copies. */
  private look() { return this.looked ??= lookOf(this.s.cards) }
  private looked: Look | null = null
  cookies(p: Side) { return this.P(p).battle.filter((c): c is Cookie => !!c) }
  /** The Cookie in the battle area with this card on top, and whose it is. */
  find(uid: number): { c: Cookie; p: Side; slot: number } | null {
    for (const p of [0, 1] as Side[]) {
      const slot = this.P(p).battle.findIndex((c) => c?.uid === uid)
      if (slot >= 0) return { c: this.P(p).battle[slot]!, p, slot }
    }
    return null
  }
  breakLv(p: Side) { return this.P(p).brk.reduce((a, u) => a + this.def(u).lv, 0) }
  active(p: Side) { return this.P(p).support.filter((x) => !x.rested) }
  letter(uid: number) { return LETTER[this.def(uid).color] || '' }
  fits(uid: number, f: Filt, hp?: number) {
    const d = this.def(uid)
    if (f.color && this.letter(uid) !== f.color) return false
    if (f.lv && !((isCookie(d) || isExtra(d)) && test(this.lvOf(uid), f.lv))) return false
    if (f.special && !this.rl(uid).special) return false
    if (f.hp && !(hp != null && test(hp, f.hp))) return false
    // The site numbers some cards that share one printed name (Marzipan Cookie 2, 3 and 4 are all [Marzipan Cookie]).
    if (f.name && d.name !== f.name && d.name.replace(/ \d$/, '') !== f.name) return false
    // "other than [P-104]": a card number in the brackets means the cards with that number (Jeff 2026-12-06: Green Tea Mousse Cookie cannot move itself).
    if (f.notName && (d.name === f.notName || d.no === f.notName)) return false
    if (f.group && !d.name.startsWith(f.group)) return false
    if (f.noFlip && d.type === 'FLIP') return false
    if (f.fromBrk) { const k = this.find(uid)?.c; if (!k || k.from !== 'brk' || k.at !== this.s.turn) return false }
    if (f.fxPlayed && this.find(uid)?.c.fxAt !== this.s.turn) return false
    if (f.blocker && !this.rl(uid).blocker) return false
    if (f.or && !f.or.some((g) => this.fits(uid, g, hp))) return false
    if (f.nonCookie && (isCookie(d) || isExtra(d))) return false
    if (f.tag && tagOf(d) !== f.tag) return false
    if (f.flip && d.type !== 'FLIP') return false
    if (f.type && !(f.type === 'Cookie' ? isCookie(d) || isExtra(d) : d.type === f.type)) return false
    if (f.printedHp && !(isCookie(d) && test(d.hp, f.printedHp))) return false
    if (f.rested != null && this.find(uid)?.c.rested !== f.rested) return false
    if (f.lacks === 'Blocker' && this.rl(uid).blocker) return false
    if (f.lacks === 'Skill' && hasSkill(d)) return false
    return true
  }
  holds(c: Cond, x: Ctx): boolean {
    const side = (w: 'you' | 'opp') => (w === 'you' ? x.p : other(x.p))
    switch (c.k) {
      case 'and': return this.holds(c.a, x) && this.holds(c.b, x)
      case 'breakLv': return test(this.breakLv(side(c.who)), [c.op, c.n])
      case 'hand': return test(this.P(side(c.who)).hand.length, [c.op, c.n])
      case 'support': return test(this.P(side(c.who)).support.length, [c.op, c.n])
      case 'trash': return test(this.P(side(c.who)).trash.length, [c.op, c.n])
      case 'supportLess': return c.exact ? this.P(x.p).support.length + c.by === this.P(other(x.p)).support.length : this.P(x.p).support.length + c.by <= this.P(other(x.p)).support.length
      case 'count': {
        const S = this.P(side(c.who))
        const list = c.zone === 'hand' ? S.hand : c.zone === 'trash' ? S.trash : c.zone === 'brk' ? S.brk : S.support.filter((v) => (!c.active || !v.rested) && (!c.restedOnly || v.rested)).map((v) => v.uid)
        return test(list.filter((u) => this.fits(u, c.f)).length, [c.op, c.n])
      }
      case 'overHp': return [0, 1].some((p) => this.cookies(p as Side).some((k) => k.hp.length > (this.def(k.uid).hp || 0)))
      case 'lvSum': return this.cookies(x.p).reduce((n, k) => n + (this.def(k.uid).lv || 0), 0) >= c.n
      case 'kinds': return new Set(this.cookies(x.p).filter((k) => this.fits(k.uid, { name: c.name })).map((k) => this.s.cards[k.uid])).size >= c.battle && new Set(this.P(x.p).support.filter((v) => this.fits(v.uid, { name: c.name })).map((v) => this.s.cards[v.uid])).size >= c.support
      case 'youAllRested': return this.P(x.p).support.every((v) => v.rested)
      case 'battleHp': { const b = x.battle != null ? this.find(x.battle) : null; return !!b && test(b.c.hp.length, [c.op, c.n]) }
      case 'turnFaintedF': return this.s.faintLog.filter((e) => e.turn === this.s.turn && e.p === x.p && this.fits(e.uid, c.f)).length >= c.n
      case 'stolenHp': return this.cookies(x.p).some((k) => k.hp.some((h) => this.own(h.uid) !== x.p))
      case 'thatHp': return x.sel.some((u) => this.find(u)?.c.hp.length === c.n)
      case 'refreshes': return (this.P(x.p).refreshes || 0) >= c.n
      case 'restedCookies': return [0, 1].flatMap((q) => this.cookies(q as Side)).filter((k) => k.rested).length >= c.n
      case 'lostHp': this.watch(); return this.find(x.self)?.c.lost === this.s.turn
      case 'selfGone': return !this.find(x.self)
      case 'shownHas': return (x.shown || []).some((u) => this.fits(u, c.f))
      case 'selHas': return x.sel.some((u) => this.fits(u, c.f))
      case 'kindsIn': return new Set(this.P(x.p).trash.filter((u) => this.fits(u, c.f)).map((u) => this.def(u).name)).size >= c.n
      case 'never': return false
      case 'heroes': {
        const P = this.P(x.p)
        const all = [...this.cookies(x.p).flatMap((k) => [k.uid, ...(k.equip ? [k.equip.uid] : [])]), ...P.support.map((v) => v.uid)]
        return new Set(all.filter((u) => tagOf(this.def(u)) === 'Ancient' && (isCookie(this.def(u)) || isExtra(this.def(u)))).map((u) => this.def(u).name)).size >= c.n && new Set(all.filter((u) => this.def(u).name.startsWith('Soul Jam')).map((u) => this.def(u).name)).size >= c.n
      }
      case 'bigAttack': return !!this.fight && this.fight.a != null && !!this.find(this.fight.att) && !!this.find(this.fight.target) && this.damage(this.fight.att, this.fight.a, this.fight.target) > c.n
      case 'oppAllRested': return this.P(other(x.p)).support.every((v) => v.rested)
      case 'supportVs': return c.op === '=' ? this.P(x.p).support.length === this.P(other(x.p)).support.length : this.P(x.p).support.length <= this.P(other(x.p)).support.length
      case 'cookies': { const n = (c.who === 'any' ? [0, 1] as Side[] : [side(c.who)]).flatMap((q) => this.cookies(q)).filter((k) => this.fits(k.uid, c.f, k.hp.length)).length; return c.exact ? n === c.n : n >= c.n }
      case 'woke': return this.find(x.self)?.c.woke === this.s.turn
      case 'refreshed': return this.P(x.p).refreshed
      case 'brkHigher': return this.breakLv(x.p) >= this.breakLv(other(x.p)) + c.by
      case 'battleLv': return x.battle != null && (c.op ? test(this.lvOf(x.battle), [c.op, c.n]) : this.lvOf(x.battle) === c.n)
      case 'killed': return !!x.killed || (x.battle == null && this.find(x.self)?.c.slew === this.s.turn)
      case 'turnFainted': return this.s.seen.fainted[x.p] >= c.n
      case 'myTurn': return this.s.active === x.p
      case 'did': return !!x.did
      case 'seen': {
        // "This Cookie has been played from your support area" this turn.
        if (c.key.startsWith('self:')) { const k = this.find(x.self)?.c; return !!k && k.from === c.key.slice(5) && k.at === this.s.turn }
        return (this.s.seen.n[x.p][c.key] || 0) >= c.n
      }
      case 'prevFainted': return this.s.faintLog.filter((e) => e.turn === this.s.turn - 1 && e.p === x.p && this.fits(e.uid, c.f)).length >= c.n
      case 'stage': return !!this.P(x.p).stage && this.def(this.P(x.p).stage!.uid).name === c.name
      case 'not': return !this.holds(c.c, x)
      case 'or': return this.holds(c.a, x) || this.holds(c.b, x)
      case 'oppCookies': return this.cookies(other(x.p)).length === c.n
      case 'turn': return c.what === 'oppFainted' ? this.s.seen.fainted[other(x.p)] > 0 : c.what === 'youFainted' ? this.s.seen.fainted[x.p] > 0 : c.what === 'healed' ? this.s.seen.healed[x.p] : this.s.seen.arenaBroke[x.p]
      case 'thisHp': { const f = this.find(x.self); return !!f && test(f.c.hp.length, [c.op, c.n]) }
      case 'has': return this.cookies(side(c.who)).some((k) => (!c.other || k.uid !== x.self) && this.fits(k.uid, c.f, k.hp.length))
      case 'second': return this.s.first !== x.p
      case 'faceUp': {
        const up = (k: Cookie) => k.hp.filter((h) => h.up).length
        if (c.scope === 'this') { const f = this.find(x.self); return !!f && up(f.c) >= c.n }
        if (c.scope === 'total') return this.cookies(x.p).reduce((a, k) => a + up(k), 0) >= c.n
        if (c.scope === 'any') return this.cookies(x.p).some((k) => up(k) >= c.n)
        return x.sel.some((u) => { const k = this.find(u)?.c; return !!k && k.hp.length > 0 && k.hp.every((h) => h.up) })
      }
      case 'fxPlayed': return this.find(x.self)?.c.fxAt === this.s.turn
      case 'slewAny': return this.find(x.self)?.c.slew === this.s.turn || this.s.faintLog.some((e) => e.turn === this.s.turn && e.p !== x.p && e.by === x.self)
      case 'oppFaintedF': return this.s.faintLog.some((e) => e.turn === this.s.turn && e.p !== x.p && this.fits(e.uid, c.f))
      case 'flipBoth': return ([0, 1] as Side[]).reduce((a: number, q) => a + this.P(q).support.filter((v) => this.def(v.uid).type === 'FLIP').length, 0) >= c.n
      case 'oppSupIn': return (this.s.seen.n[other(x.p)].supIn || 0) > 0
    }
  }
  /** How much damage this attack would deal to this target right now (1-3-5: never below 0; multipliers last). */
  damage(att: number, a: number, target: number): number {
    const f = this.find(att)
    if (!f) return 0
    const r = this.rl(att)
    let n = r.attacks[a].dmg
    let mult = 1
    const x: Ctx = { p: f.p, self: att, sel: [] }
    for (const st of r.statics) if (st.k === 'atk' && (!st.yourTurn || this.s.active === f.p) && (!st.c || this.holds(st.c, x))) { if (st.mult) mult *= st.n; else n += st.n }
    for (const st of r.statics) if (st.k === 'atkVsHp' && (this.find(target)?.c.hp.length ?? 0) >= st.min) n += st.n
    for (const st of r.statics) if (st.k === 'atkPerTrash') n += st.n * Math.floor(this.P(f.p).trash.length / st.every)
    n += f.c.equip?.grant.atk ?? 0
    const lowA = f.c.equip?.grant.low
    if (lowA && f.c.hp.length <= lowA.hp) n += lowA.atk
    const tgt = this.find(target)?.c
    const lowD = tgt?.equip?.grant.low
    if (lowD && tgt!.hp.length <= lowD.hp) n -= lowD.def
    for (const k of this.cookies(f.p)) for (const st of this.rl(k.uid).statics) if (st.k === 'aura' && (!st.other || k.uid !== att) && this.fits(att, st.f, f.c.hp.length) && (!st.c || this.holds(st.c, { p: f.p, self: k.uid, sel: [] }))) n += st.n
    for (const m of this.s.mods) if (m.k === 'atk' && m.on === att) n += m.n
    for (const m of this.s.mods) if (m.k === 'def' && m.on === target) n -= m.n
    for (const st of this.rl(target).statics) if (st.k === 'defLv' && this.def(att).lv === st.lv && !(st.once && this.find(target)?.c.shielded === this.s.turn)) n -= st.n
    return Math.max(0, n) * mult
  }

  // ---------- telling the story ----------
  /** The last line of the log about damage. */
  lastHit() { for (let i = this.log.length - 1; i >= 0; i--) if (/ takes \d+ damage/.test(this.log[i].text)) return this.log[i]; return undefined }
  say(text: string, fx?: Omit<Ev, 'text' | 'view'>) {
    this.log.push({ turn: this.s.turn, text })
    if (this.tap) this.tap(fx?.t || 'note', fx?.uid)
    if (this.record) this.events.push({ t: 'note', ...fx, text, view: structuredClone(this.s) })
  }

  /** A step worth showing on its own (one card drawn, one HP card lost) that the log does not need a line for. */
  private beat(text: string, fx: Omit<Ev, 'text' | 'view'>) {
    if (this.record) this.events.push({ ...fx, text, mute: true, view: structuredClone(this.s) })
  }

  // ---------- moving cards ----------
  private shuffle(a: number[]) {
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.rand() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
  }
  /** 9-3: the deck ran out. One Cookie from the trash goes to the break area, the rest becomes the new deck. */
  private *refresh(p: Side): Gen {
    const P = this.P(p)
    if (P.deck.length) return
    if (this.cookies(p).some((k) => this.rl(k.uid).statics.some((st) => st.k === 'freeRefresh'))) {
      P.refreshes = (P.refreshes || 0) + 1
      const all = P.trash.splice(0)
      P.extra.push(...all.filter((u) => isExtra(this.def(u))))
      P.deck = all.filter((u) => !isExtra(this.def(u)))
      // With nothing in the trash either there is no deck to make. Treated as running out of cards (ruling asked of Jeff, 2026-12-06).
      if (!P.deck.length) throw new Over(other(p), `${this.sv(p, 'ran')} out of cards with nothing in the trash to Refresh.`)
      this.shuffle(P.deck)
      P.refreshed = true
      this.say(`${this.sv(p, 'refreshes')} without placing a Cookie in the break area.`, { t: 'refresh', p })
      return
    }
    const cookies = P.trash.filter((u) => isCookie(this.def(u)) && this.def(u).lv >= 1)
    P.refreshes = (P.refreshes || 0) + 1
    // Everything Pie Cookie: the opponent places one more Cookie. Official FAQ: with too few Cookies in the trash, that player loses.
    const more = Math.max(0, ...this.cookies(other(p)).flatMap((k) => this.rl(k.uid).statics.map((st) => (st.k === 'oppRefresh' ? st.n - 1 : 0))))
    if (more && cookies.length <= more) throw new Over(other(p), `${this.sv(p, 'ran')} out of cards without enough Cookies in the trash to pay for a Refresh.`)
    for (let i = 0; i < more; i++) {
      const got = yield* this.choose(p, 'refresh', 'Everything Pie Cookie: choose another Cookie from your trash to place in your break area.', P.trash.filter((u) => isCookie(this.def(u)) && this.def(u).lv >= 1), 1, false)
      P.trash.splice(P.trash.indexOf(got[0]), 1); this.toBrk(got[0], p); cookies.splice(cookies.indexOf(got[0]), 1)
    }
    if (!cookies.length) throw new Over(other(p), `${this.sv(p, 'ran')} out of cards with no Cookie in the trash to pay for a Refresh.`)
    // The player chooses which Cookie pays for the Refresh. With only one level to choose from there is nothing to ask.
    let pay = cookies[0]
    if (new Set(cookies.map((u) => this.def(u).lv)).size > 1) {
      const kinds = [...new Map(cookies.map((u) => [this.s.cards[u], u])).values()].sort((a, b) => this.def(a).lv - this.def(b).lv)
      const a = yield { p, kind: 'refresh', text: 'Your deck is empty. Choose one Cookie from your trash to place in your break area. The rest of your trash becomes your new deck.', opts: kinds.map((u) => ({ t: 'pick', label: `${this.name(u)} (LV.${this.def(u).lv})`, uid: u })), show: kinds }
      pay = kinds[a]
    }
    P.trash.splice(P.trash.indexOf(pay), 1)
    this.toBrk(pay, p)
    P.refreshed = true
    const back = P.trash.splice(0)
    P.extra.push(...back.filter((u) => isExtra(this.def(u))))
    P.deck = back.filter((u) => !isExtra(this.def(u)))
    this.shuffle(P.deck)
    this.say(`${this.sv(p, 'refreshes')}: ${this.name(pay)} goes to the break area and the trash becomes the new deck.`, { t: 'refresh', p, uid: pay })
    this.checkBreak(p)
  }
  /** Every card that reaches a break area goes through here, so the level check and the turn record cannot be missed. */
  private toBrk(uid: number, p: Side, by?: Ctx) {
    this.P(p).brk.push(uid)
    // "When this Cookie is placed in your break area by an [Arena] card effect" (its owner's turn only).
    const ob = this.rl(uid).onBroken
    if (ob && by && by.p === p && this.s.active === p && tagOf(this.def(by.self)) === 'Arena') this.queued.push({ p, self: uid, steps: ob })
    if (tagOf(this.def(uid)) === 'Arena') this.s.seen.arenaBroke[p] = true
  }
  private checkBreak(p: Side) {
    if (this.breakLv(p) >= 10) throw new Over(other(p), `${this.poss(p)} break area reached LV.${this.breakLv(p)}.`)
  }
  /** Takes the top card of the deck. Refreshes first if the deck is empty, and again right after the last card leaves. */
  private *takeTop(p: Side): Gen<number> {
    const P = this.P(p)
    if (!P.deck.length) yield* this.refresh(p)
    const u = P.deck.pop()!
    if (!P.deck.length) yield* this.refresh(p)
    return u
  }
  /** Cards from the top of a deck to the trash, named in the log (the trash is public). */
  private *mill(p: Side, n: number): Generator<Req, number[], number> {
    const got: number[] = []
    // The milled card reaches the trash before an empty deck refreshes, so it joins the new deck (official FAQ, Moonlight Cookie BS4-089).
    const P = this.P(p)
    for (let i = 0; i < n; i++) {
      if (!P.deck.length) yield* this.refresh(p)
      const u = P.deck.pop()!
      got.push(u); this.toTrash(u, p)
      if (!P.deck.length) yield* this.refresh(p)
    }
    if (got.length) this.say(`${this.poss(p)} top ${got.length === 1 ? 'card goes' : `${got.length} cards go`} to the trash: ${got.map((u) => this.name(u)).join(', ')}.`, { t: 'trashed', p })
    return got
  }
  *draw(p: Side, n: number): Gen {
    for (let i = 0; i < n; i++) { this.P(p).hand.push(yield* this.takeTop(p)); this.beat(`${this.sv(p, 'draws')} a card.`, { t: 'draw1', p }) }
    if (n) this.say(`${this.sv(p, 'draws')} ${n} card${n === 1 ? '' : 's'}.`, { t: 'draw', p, n })
  }
  private *addHp(c: Cookie, p: Side, n: number, gain = false): Gen {
    for (let i = 0; i < n; i++) c.hp.push({ uid: yield* this.takeTop(p), up: false })
    if (gain && n > 0) this.s.seen.healed[p] = true
  }
  /** A Cookie's level right now. An effect can change it while the Cookie is in the battle area (Licorice Cookie). */
  lvOf(uid: number): number { const m = this.s.mods.find((x) => x.k === 'lv' && x.on === uid); return m && this.find(uid) ? m.n : this.def(uid).lv }
  /** Who a card belongs to. A card always goes to its owner's trash, hand or deck, wherever it was (9-5-1). */
  own(uid: number): Side { return uid < this.split ? 0 : 1 }
  private toTrash(uid: number, _owner: Side) { this.P(this.own(uid)).trash.push(uid) }
  /** A card enters a support area. Counted for "if a card has been placed in your opponent's support area" (BS13 Green). */
  /**
   * Turns face-down HP cards of a Cookie face-up (BS13 Yellow). HP cards are hidden from their owner too (3-10-3), so "of your choice" is a choice of places
   * in the pile: the player picks them one at a time, counted from the top (Jeff 2026-12-11: "implement features to handle this better").
   * Turning a card up does not use its FLIP (that happens on damage, 2-8-1).
   */
  private *turnUp(p: Side, c: Cookie, n: number, uid: number, upto = false): Gen<number> {
    let done = 0
    for (; done < n; done++) {
      const down = c.hp.map((h, i) => ({ h, i })).filter(({ h }) => !h.up)
      if (!down.length) break
      const opts: Opt[] = down.reverse().map(({ i }) => ({ t: 'hp', label: `HP card ${c.hp.length - i} from the top${i === c.hp.length - 1 ? ' (taken next)' : i === 0 ? ' (bottom)' : ''}`, a: i, target: uid }))
      if (upto) opts.push({ t: 'none', label: done ? 'Stop here' : 'Turn none' })
      const left = n - done
      const a = yield { p, kind: 'hpPick', text: `${this.name(uid)}: choose ${left === 1 ? 'an HP card' : `${left} HP cards, one at a time,`} to turn face-up.${upto ? ' You may stop.' : ''}`, opts, show: [uid] }
      const o = opts[a]
      if (!o || o.t === 'none') break
      const h = c.hp[o.a!]
      h.up = true
      this.say(`${this.name(uid)} turns its HP card ${c.hp.length - o.a!} from the top face-up: ${this.name(h.uid)}.`, { t: 'faceup', p, uid, target: h.uid })
    }
    return done
  }
  private supIn(P: PlayerState, e: { uid: number; rested: boolean }) { P.support.push(e); this.note(this.s.ps.indexOf(P) as Side, 'supIn') }
  private note(p: Side, key: string) {
    this.s.seen.n[p][key] = (this.s.seen.n[p][key] || 0) + 1
    if (key === 'supTrashed' && this.s.active === p) for (const k of this.cookies(p)) { const st = this.rl(k.uid).onSupTrashed; if (st && !k.once.includes('supT') && !this.queued.some((q) => q.self === k.uid && q.once === 'supT')) this.queued.push({ p, self: k.uid, steps: st, once: 'supT' }) }
  }
  /** A Cookie that just left the battle area goes to the bottom of its owner's deck. */
  private toBottom(uid: number, p: Side) {
    this.note(p, 'bottomed')
    this.note(p, 'decked')
    if (tagOf(this.def(uid)) === 'Arena') this.note(p, 'bottomedArena')
    this.toPrivate(uid, p, 'bottom')
    this.say(`${this.name(uid)} is placed on the bottom of ${this.poss(this.own(uid))} deck.`, { t: 'bounce', p: this.own(uid), uid })
  }
  /** A card going to a hand or deck. An Extra Deck Cookie goes back to its Extra Deck instead (9-4-1). */
  private toPrivate(uid: number, _owner: Side, where: 'hand' | 'top' | 'bottom') {
    const P = this.P(this.own(uid))
    if (isExtra(this.def(uid))) P.extra.push(uid)
    else if (where === 'hand') P.hand.push(uid)
    else if (where === 'top') P.deck.push(uid)
    else { P.deck.unshift(uid); this.bottomSeen[this.own(uid)] = uid }
  }
  /** Takes a Cookie out of the battle area. Its HP cards go to the trash; its player may replace it (9-6). */
  private leave(uid: number): { p: Side; c: Cookie } | null {
    const f = this.find(uid)
    if (!f) return null
    this.P(f.p).battle[f.slot] = null
    for (const h of f.c.hp) this.toTrash(h.uid, f.p)
    // 10-1-7-1: when the Cookie leaves, its equipped card goes to the trash.
    if (f.c.equip) this.toTrash(f.c.equip.uid, f.c.equip.owner)
    // 9-4-2: the cards under an Awakened Cookie go to the trash.
    for (const u of f.c.under ?? []) this.toTrash(u, f.p)
    this.s.mods = this.s.mods.filter((m) => m.on !== uid)
    this.P(f.p).owed++
    return f
  }
  /** 10-2-1: the Cookie goes to the break area. Its "when this Cookie faints" effects wait their turn. */
  private pendingFaint: { uid: number; p: Side; trashed?: boolean }[] = []
  /** A Cookie goes from the battle area to the trash (not a faint). Its "when placed in the trash" effects wait their turn. */
  private trashCookie(uid: number): boolean {
    if (this.find(uid)?.c.equip?.grant.noTrash) { this.say(`${this.name(uid)} cannot be placed in the trash.`, { t: 'mod', uid }); return false }
    const f = this.leave(uid)
    if (!f) return false
    this.toTrash(uid, f.p)
    const sg = this.P(other(f.p)).stage
    // Windswept Valley (ST5-022), Jeff's ruling 2026-12-09: "When your opponent places a Cookie from their battle area into the trash by effect" also counts
    // when MY effect places their Cookie there ("opponent also works"); before, only their own effects and costs did.
    if (sg) for (const st of this.rl(sg.uid).statics) if (st.k === 'oppSelfTrash') this.queued.push({ p: other(f.p), self: sg.uid, steps: st.steps })
    this.say(`${this.name(uid)} is placed in the trash.`, { t: 'trashed', p: f.p, uid })
    if (this.rl(uid).onTrashed.length) this.pendingFaint.push({ uid, p: f.p, trashed: true })
    return true
  }
  private faint(uid: number) {
    const f = this.leave(uid)
    if (!f) return
    this.toBrk(uid, f.p)
    this.s.seen.fainted[f.p]++
    this.s.faintLog.push({ turn: this.s.turn, p: f.p, uid, ...(this.cause != null ? { by: this.cause } : {}) })
    this.say(`${this.name(uid)} faints. ${this.poss(f.p)} break area is now LV.${this.breakLv(f.p)}.`, { t: 'faint', p: f.p, uid })
    this.checkBreak(f.p)
    if (this.rl(uid).onFaint.length) this.pendingFaint.push({ uid, p: f.p })
    for (const k of this.cookies(f.p)) { const af = this.rl(k.uid).onAllyFaint; if (af) this.queued.push({ p: f.p, self: k.uid, steps: af }) }
  }
  /** 4-6: flip HP cards one at a time. A FLIP card may be used as it is turned up. */
  private *hurt(uid: number, n: number, why: string): Gen {
    const f = this.find(uid)
    if (!f || n <= 0) return
    // Who deals this damage: a FLIP used on the way carries out its own effect, and must not get the credit for the faint (Jeff, 2027-01-01, replay TkNojYReN turn 16).
    const by = this.cause
    // Hollyberry Cookie: any damage of 3 or more becomes 2, from attacks and effects alike (official FAQ).
    if (this.s.active === f.p && this.src === other(f.p) && this.cookies(f.p).some((k) => this.rl(k.uid).statics.some((st) => st.k === 'guard'))) { this.say(`${this.name(uid)} takes no damage from the opponent.`, { t: 'mod', uid }); return }
    for (const st of this.rl(uid).statics) if (st.k === 'immune' && (st.what === 'all' || why) && (!st.yourTurn || this.s.active === f.p) && this.holds(st.c, { p: f.p, self: uid, sel: [] })) { this.say(`${this.name(uid)} takes no damage.`, { t: 'mod', uid }); return }
    for (const st of this.rl(uid).statics) if (st.k === 'cap' && n >= st.min && (!st.c || this.holds(st.c, { p: f.p, self: uid, sel: [] }))) n = st.to
    // Protection a player's effect put up until the end of the opponent's turn.
    for (const m of this.s.mods) {
      if (m.by !== f.p || m.on !== -1) continue
      if (m.k === 'wardCap' && n >= (m.min || 0) && this.fits(uid, m.f || {}) && (!m.uids || m.uids.includes(uid))) n = m.n
      if (m.k === 'wardFx' && why) n -= m.n
    }
    const hg = f.c.equip?.grant.handGuard
    if (hg && this.s.active === f.p && this.P(f.p).hand.length <= hg.hand) n -= hg.n
    for (const m of this.s.mods) {
      if (m.on !== uid) continue
      if (m.k === 'defFx' && why) n -= m.n
      if (m.k === 'capAtk' && !why && n >= (m.min || 0)) n = m.n
    }
    if (n <= 0) return
    this.say(`${this.name(uid)} takes ${n} damage${why}.`, { t: 'damage', p: f.p, uid, n })
    for (let i = 0; i < n; i++) {
      const c = this.find(uid)?.c
      if (!c || !c.hp.length) break
      // Divine Light Crystal: the Cookie soaks up damage down to its last HP card and no further.
      if (c.hp.length === 1 && this.s.mods.some((m) => m.k === 'floor' && m.on === uid)) { this.say(`${this.name(uid)} cannot go below 1 HP this battle.`, { t: 'mod', uid }); break }
      // The HP card is turned face up where it lies, then goes to the trash.
      c.hp[c.hp.length - 1].up = true
      this.beat(`${this.name(uid)} loses an HP card.`, { t: 'hpshow', p: f.p, uid, target: c.hp[c.hp.length - 1].uid })
      const h = c.hp.pop()!
      this.toTrash(h.uid, f.p)
      this.beat(`${this.name(uid)} loses an HP card.`, { t: 'hp', p: f.p, uid, target: h.uid, n: 1 })
      // 2-8-1-1: a FLIP card that was already face up can be activated too. Jeff's ruling 2026-12-06: that includes a card taken from the opponent, and the player whose Cookie took the damage uses it.
      const fl = this.def(h.uid).type === 'FLIP' && !this.fight?.ban?.includes('flip') && !this.s.mods.some((m) => m.k === 'noFlip' && m.on === uid) ? this.rl(h.uid).flip : null
      if (fl) yield* this.useFlip(f.p, h.uid, uid, fl)
    }
    const c = this.find(uid)?.c
    if (c && !c.hp.length) { this.cause = by; this.faint(uid) }
    else if (c && this.rl(uid).onHurt) yield* this.exec(this.rl(uid).onHurt!, { p: f.p, self: uid, sel: [] })
  }
  private *useFlip(p: Side, card: number, cookie: number, fl: Ability): Gen {
    const x: Ctx = { p, self: card, sel: [], attached: cookie }
    if (!this.canPay(fl.costs, x)) return
    const a = yield { p, kind: 'flip', text: `${this.name(card)} was flipped. Use its FLIP? ${fl.text.replace(/^FLIP:\s*/, '')}`, opts: [{ t: 'yes', label: 'Use FLIP', uid: card }, { t: 'no', label: 'Skip' }], show: [card] }
    if (a !== 0) return
    yield* this.pay(fl.costs, x)
    this.say(`${this.sv(p, 'uses')} the FLIP of ${this.name(card)}.`, { t: 'flip', p, uid: card, target: cookie })
    yield* this.exec(fl.steps, x)
  }

  // ---------- costs ----------
  /** Can this energy cost be paid with the active support cards? Colorless cards only pay "any color" (1-3-8-2-3). */
  private canEnergy(p: Side, cost: string, spent: number[] = []): number[] | null {
    const pool = this.active(p).filter((x) => !spent.includes(x.uid))
    const use: number[] = []
    const need = [...cost].sort((a, b) => (a === 'N' ? 1 : 0) - (b === 'N' ? 1 : 0))
    for (const col of need) {
      const left = pool.filter((x) => !use.includes(x.uid))
      let pick: { uid: number } | undefined
      if (col !== 'N') pick = left.find((x) => this.letter(x.uid) === col)
      else {
        // Pay "any color" with what is least useful: colorless first, then the color there is most of.
        const count = (l: string) => left.filter((x) => this.letter(x.uid) === l).length
        pick = left.find((x) => !this.letter(x.uid)) ?? [...left].sort((a, b) => count(this.letter(b.uid)) - count(this.letter(a.uid)))[0]
      }
      if (!pick) return null
      use.push(pick.uid)
    }
    return use
  }
  /** Every set of active support cards that pays this cost. The one the game would pick itself comes first. */
  private energyWays(p: Side, cost: string, spent: number[], first: number[]): number[][] {
    const pool = this.active(p).filter((x) => !spent.includes(x.uid)).map((x) => x.uid)
    const need: Record<string, number> = {}
    for (const l of cost) if (l !== 'N') need[l] = (need[l] || 0) + 1
    const out: number[][] = [first]
    const same = (a: number[], b: number[]) => a.length === b.length && a.every((u) => b.includes(u))
    const walk = (i: number, got: number[]) => {
      if (got.length === cost.length) {
        if (Object.entries(need).every(([l, n]) => got.filter((u) => this.letter(u) === l).length >= n) && !same(got, first)) out.push(got)
        return
      }
      if (out.length >= 400) return
      for (let j = i; j < pool.length; j++) walk(j + 1, [...got, pool[j]])
    }
    walk(0, [])
    return out
  }
  canPay(costs: Cost[], x: Ctx): boolean {
    const P = this.P(x.p)
    let spent: number[] = []
    let hand = P.hand.filter((u) => u !== x.self)
    costs = flat(costs)
    for (const c of costs) {
      if (c.k === 'either') { if (!this.canPay([c.a], x) && !this.canPay([c.b], x)) return false; continue }
      if (c.k === 'energy') {
        const use = this.canEnergy(x.p, c.c, spent)
        if (!use) return false
        spent = spent.concat(use)
      } else if (c.k === 'discardAll') {
        // "Discard your entire hand" needs at least 1 card to discard (official FAQ, Peppermint Cookie BS4-074).
        if (!hand.length) return false
        hand = []
      } else if (c.k === 'discard' || c.k === 'handToBreak') {
        const ok = hand.filter((u) => this.fits(u, c.f))
        if (ok.length < c.n) return false
        hand = hand.filter((u) => !ok.slice(0, c.n).includes(u))
      } else if (c.k === 'restThis') {
        const f = this.find(x.self)
        const st = P.stage?.uid === x.self ? P.stage : null
        if (!(f ? !f.c.rested : st ? !st.rested : false)) return false
      } else if (c.k === 'trashSupport' || c.k === 'bounceSupport') {
        if (P.support.filter((s) => this.fits(s.uid, c.f)).length < c.n) return false
      } else if (c.k === 'hpTop') {
        const f = this.find(x.self)
        if (!f || f.c.hp.length < c.n) return false
      } else if (c.k === 'hpUp') {
        const f = this.find(x.self)
        if (!f || f.c.hp.filter((h) => !h.up).length < c.n) return false
      } else if (c.k === 'hpDown') {
        if (this.cookies(x.p).filter((k) => !c.other || k.uid !== x.self).reduce((a, k) => a + k.hp.filter((h) => h.up).length, 0) < c.n) return false
      } else if (c.k === 'mill') {
        if (P.deck.length + P.trash.length < c.n) return false
      } else if (c.k === 'trashThis' && P.stage?.uid === x.self) {
        // A Stage that places itself in the trash to pay.
      } else if (c.k === 'trashThis' || c.k === 'thisToDeckBottom' || c.k === 'faintThis' || c.k === 'thisToBreak') {
        if (!this.find(x.self) || !this.canMove(x.self, x.p)) return false
      } else if (c.k === 'ownCookie') {
        if (!c.upto && this.cookies(x.p).filter((k) => (!c.other || k.uid !== x.self) && this.fits(k.uid, c.f) && this.canMove(k.uid, x.p)).length < c.n) return false
      } else if (c.k === 'trashToBreak') {
        if (P.trash.filter((u) => this.fits(u, c.f)).length < c.n) return false
      } else if (c.k === 'show' || c.k === 'handToDeckBottom') {
        const ok = hand.filter((u) => this.fits(u, c.f))
        if (ok.length < c.n) return false
        if (c.k === 'handToDeckBottom') hand = hand.filter((u) => !ok.slice(0, c.n).includes(u))
      } else if (c.k === 'cookieOrStage') {
        if (!this.cosOptions(x.p, c.f, 'either').length) return false
      } else if (c.k === 'moveToSupport') {
        if (!(c.from === 'hand' ? hand : P.trash).some((u) => this.fits(u, c.f))) return false
      } else if (c.k === 'hpTotal') {
        if (this.cookies(x.p).filter((k) => this.fits(k.uid, c.f)).reduce((n, k) => n + k.hp.length, 0) < c.n) return false
      } else if (c.k === 'pickSupport') {
        if (!P.support.some((v) => this.fits(v.uid, c.f))) return false
      } else if (c.k === 'hpDownTo1') {
        // Jeff's ruling: at least 1 card must be trashed, so a Cookie already at 1 HP cannot pay.
        if (!this.cookies(x.p).some((k) => k.hp.length >= 2)) return false
      } else if (c.k === 'wakeCookies') {
        // Jeff's ruling: it cannot be paid with a Cookie that is already active.
        if (this.cookies(x.p).filter((k) => k.rested && this.fits(k.uid, c.f)).length < c.n) return false
      } else if (c.k === 'restCookies') {
        if (this.cookies(x.p).filter((k) => !k.rested && this.fits(k.uid, c.f)).length < c.n) return false
      } else if (c.k === 'hpTopAny') {
        if (!this.cookies(x.p).some((k) => k.hp.length >= c.n && (!c.other || k.uid !== x.self) && (!c.f || this.fits(k.uid, c.f, k.hp.length)))) return false
      } else if (c.k === 'hpTopToHand') {
        const f = this.find(x.self)
        if (!f || f.c.hp.length < c.n) return false
      } else if (c.k === 'restSupport') {
        // "Up to": resting none is allowed.
      } else if (c.k === 'brkThisToTrash') {
        if (!P.brk.includes(x.self)) return false
      } else if (c.k === 'recycle') {
        if (P.trash.filter((u) => this.fits(u, c.f)).length < c.n) return false
      }
    }
    return true
  }
  private *choose(p: Side, kind: string, text: string, uids: number[], n: number, upto: boolean, to?: string, label?: (u: number) => string, extra?: Partial<Req>): Gen<number[]> {
    const out: number[] = []
    let left = [...uids]
    while (out.length < n && left.length) {
      if (!upto && left.length <= n - out.length) { out.push(...left); break }
      const opts: Opt[] = left.map((u) => ({ t: 'pick', label: label ? label(u) : this.name(u), uid: u }))
      if (upto) opts.push({ t: 'none', label: out.length ? 'Done' : 'None' })
      const most = Math.min(n, uids.length)
      const a = yield most > 1 ? { p, kind, text, opts, show: left, many: { n: most, min: upto ? 0 : most, at: out.length }, ...(to ? { to } : {}), ...extra } : { p, kind, text, opts, show: left, ...(to ? { to } : {}), ...extra }
      if (opts[a].t === 'none') break
      out.push(left[a])
      left = left.filter((_, i) => i !== a)
    }
    return out
  }
  /** A Cookie's name, with its side of the battle area when both of the player's Cookies share a name. */
  private hpOwner(p: Side, uid: number) {
    const B = this.P(p).battle
    const i = B.findIndex((k) => k?.uid === uid)
    const twin = i >= 0 && B[1 - i] && this.name(B[1 - i]!.uid) === this.name(uid)
    return twin ? `${this.name(uid)} (${i === 0 ? 'left' : 'right'})` : this.name(uid)
  }
  /** An HP card as a choice: whose HP it is and where it sits in the pile, counted from the top. */
  private hpLabel(p: Side, u: number) {
    for (const k of this.cookies(p)) {
      const i = k.hp.findIndex((h) => h.uid === u)
      if (i >= 0) { const n = k.hp.length - i; return `${this.hpOwner(p, k.uid)}, ${n === 1 ? 'top card' : `${n}${n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'} from top`}` }
    }
    return this.name(u)
  }
  /** The player puts cards in an order of their choice; the first one picked is the first in the list. */
  private *arrange(p: Side, cards: number[], text: string): Gen<number[]> {
    const out: number[] = []
    let left = [...cards]
    while (left.length > 1) {
      const a = yield { p, kind: 'order', text, opts: left.map((u) => ({ t: 'pick', label: this.name(u), uid: u })), show: left }
      out.push(left[a])
      left = left.filter((_, i) => i !== a)
    }
    return [...out, ...left]
  }
  *pay(costs: Cost[], x: Ctx): Gen {
    const P = this.P(x.p)
    costs = flat(costs)
    // Note the HP counts before a cost takes HP cards, so "if this Cookie's HP was reduced" sees HP paid as a cost (per-set check 2026-12-11, White Peach Cookie P-093).
    this.watch()
    this.actor = x.p
    const spent: number[] = []
    for (const c0 of costs) {
      let c = c0
      if (c.k === 'either') {
        // Two ways to pay: the player picks one they can afford.
        const okA = this.canPay([c.a], x), okB = this.canPay([c.b], x)
        // Both ways move a card to the same place (Madeleine Cookie BS12-034: hand or battle area into the break area): ask only where it comes from, so the buttons stay short (Jeff 2026-12-18: the long buttons were cut off).
        const way = (k: Cost): [string, string, number] | null => k.k === 'handToBreak' ? ['your hand', 'break area', k.n] : k.k === 'trashToBreak' ? ['your trash', 'break area', k.n] : k.k === 'ownCookie' && k.to === 'brk' ? ['your battle area', 'break area', k.n] : k.k === 'moveToSupport' ? [`your ${k.from}`, 'support area', 1] : null
        const wa = way(c.a), wb = way(c.b)
        const short = wa && wb && wa[1] === wb[1] && wa[2] === wb[2] ? wa : null
        const what = short ? (short[1] === 'support area' ? '1 card' : short[2] === 1 ? '1 Cookie' : `${short[2]} Cookies`) : ''
        const text = short ? `${this.name(x.self)}: to pay, place ${what} in your ${short[1]}. Where from?` : `${this.name(x.self)}: choose how to pay.`
        const a = okA && okB ? yield { p: x.p, kind: 'payway', text, opts: [{ t: 'a', label: short ? `From ${wa![0]}` : payWords(c.a) }, { t: 'b', label: short ? `From ${wb![0]}` : payWords(c.b) }] } : okA ? 0 : 1
        c = a === 0 ? c.a : c.b
        if (c.k === 'either') continue
      }
      if (c.k === 'energy') {
        let use = this.canEnergy(x.p, c.c, spent)!
        if (this.setup.manualPay?.[x.p] && use.length) {
          const ways = this.energyWays(x.p, c.c, spent, use)
          const a = yield { p: x.p, kind: 'pay', text: `${this.name(x.self)}: choose which support cards to rest.`, opts: ways.map((w) => ({ t: 'pay', label: w.map((u) => this.name(u)).join(', '), uids: w })), show: [x.self], cost: c.c }
          use = ways[a]
        }
        for (const u of use) { P.support.find((s) => s.uid === u)!.rested = true; spent.push(u) }
      } else if (c.k === 'discard') {
        const got = yield* this.choose(x.p, 'discard', `Discard ${c.n} card${c.n === 1 ? '' : 's'} to pay.`, P.hand.filter((u) => u !== x.self && this.fits(u, c.f)), c.n, false)
        if (c.more) got.push(...(yield* this.choose(x.p, 'discard', 'Discard more cards if you want to.', P.hand.filter((u) => u !== x.self && !got.includes(u)), P.hand.length, true)))
        for (const u of got) { P.hand.splice(P.hand.indexOf(u), 1); this.toTrash(u, x.p); this.thrown(u, x) }
        x.shown = got
        this.say(`${this.sv(x.p, 'discards')} ${got.map((u) => this.name(u)).join(', ')}.`, { t: 'discard', p: x.p })
      } else if (c.k === 'hpTopToHand') {
        const f = this.find(x.self)!
        for (let i = 0; i < c.n; i++) this.toPrivate(f.c.hp.pop()!.uid, x.p, 'hand')
        if (!f.c.hp.length) this.faint(x.self)
      } else if (c.k === 'restSupport') {
        const got = yield* this.choose(x.p, 'take', `Rest up to ${c.n} cards in your support area.`, P.support.filter((v) => !v.rested).map((v) => v.uid), c.n, true)
        for (const u of got) P.support.find((v) => v.uid === u)!.rested = true
        x.count = got.length
      } else if (c.k === 'handToBreak') {
        const got = yield* this.choose(x.p, 'discard', `Place ${c.n} Cookie from your hand into your break area to pay.`, P.hand.filter((u) => u !== x.self && this.fits(u, c.f)), c.n, false)
        x.shown = got
        for (const u of got) { P.hand.splice(P.hand.indexOf(u), 1); this.toBrk(u, x.p, x) }
        this.say(`${this.sv(x.p, 'places')} ${got.map((u) => this.name(u)).join(', ')} in the break area.`, { t: 'discard', p: x.p })
        this.checkBreak(x.p)
      } else if (c.k === 'restThis') {
        const f = this.find(x.self)
        if (f) f.c.rested = true
        else if (P.stage?.uid === x.self) P.stage.rested = true
      } else if (c.k === 'trashSupport' || c.k === 'bounceSupport') {
        const got = yield* this.choose(x.p, 'discard', c.k === 'trashSupport' ? `Place ${c.n} support card${c.n === 1 ? '' : 's'} in the trash to pay.` : `Return ${c.n} support card${c.n === 1 ? '' : 's'} to your hand to pay.`, P.support.filter((s) => this.fits(s.uid, c.f)).map((s) => s.uid), c.n, false)
        for (const u of got) {
          P.support.splice(P.support.findIndex((s) => s.uid === u), 1)
          if (c.k === 'trashSupport') { this.toTrash(u, x.p); this.note(x.p, 'supTrashed') }
          else P.hand.push(u)
          this.say(c.k === 'trashSupport' ? `${this.sv(x.p, 'places')} ${this.name(u)} from the support area in the trash.` : `${this.sv(x.p, 'returns')} ${this.name(u)} from the support area to the hand.`, { t: c.k === 'trashSupport' ? 'trashed' : 'bounce', p: x.p, uid: u })
        }
      } else if (c.k === 'handTrashToDeck') {
        P.deck.push(...P.hand.splice(0), ...P.trash.splice(0))
        this.shuffle(P.deck)
        this.say(`${this.sv(x.p, 'returns')} the hand and trash to the deck and shuffles it.`, { t: 'note', p: x.p })
      } else if (c.k === 'hpUp') {
        yield* this.turnUp(x.p, this.find(x.self)!.c, c.n, x.self)
      } else if (c.k === 'hpDown') {
        // Face-up HP cards are public, so the player picks which ones.
        // Each choice names the Cookie the HP card belongs to and its place in the pile (Jeff 2026-12-18: Candied Yam Cookie showed a list of HP cards with no Cookie names).
        const mine = this.cookies(x.p).filter((k) => !c.other || k.uid !== x.self)
        // Same order as before (bottom of each pile first), so saved games and replays play back the same.
        const pool = mine.flatMap((k) => k.hp.filter((h) => h.up).map((h) => h.uid))
        // The table lays out each Cookie's HP pile, top card first, like the face-up screen (Jeff 2026-12-18).
        const got = yield* this.choose(x.p, 'discard', `Turn ${c.n} face-up HP card${c.n === 1 ? '' : 's'} of your Cookies face-down to pay.`, pool, c.n, false, undefined, (u) => this.hpLabel(x.p, u), { hpOf: mine.map((k) => k.uid) })
        const by = new Map<number, number>()
        for (const u of got) for (const k of this.cookies(x.p)) { const h = k.hp.find((v) => v.uid === u); if (h) { h.up = false; by.set(k.uid, (by.get(k.uid) ?? 0) + 1) } }
        const parts = [...by].map(([k, n]) => `${n} of ${this.hpOwner(x.p, k)}'s`)
        this.say(`${this.sv(x.p, 'turns')} ${parts.join(' and ')} HP cards face-down.`, { t: 'note', p: x.p })
      } else if (c.k === 'hpTop') {
        const f = this.find(x.self)!
        x.shown = []
        for (let i = 0; i < c.n; i++) { const h = f.c.hp.pop()!.uid; x.shown.push(h); this.toTrash(h, x.p) }
        this.say(`${this.name(x.self)} pays ${c.n} HP card${c.n === 1 ? '' : 's'}.`, { t: 'damage', p: x.p, uid: x.self, n: c.n })
        if (!f.c.hp.length) this.faint(x.self)
      } else if (c.k === 'mill') {
        yield* this.mill(x.p, c.n)
      } else if (c.k === 'trashThis' && P.stage?.uid === x.self) {
        P.stage = null
        this.toTrash(x.self, x.p)
        this.say(`${this.name(x.self)} is placed in the trash.`, { t: 'stageOut', p: x.p, uid: x.self })
      } else if (c.k === 'trashThis') {
        this.trashCookie(x.self)
      } else if (c.k === 'thisToDeckBottom') {
        if (this.leave(x.self)) this.toBottom(x.self, x.p)
      } else if (c.k === 'faintThis') {
        this.faint(x.self)
      } else if (c.k === 'thisToBreak') {
        if (this.leave(x.self)) { this.toBrk(x.self, x.p, x); this.say(`${this.name(x.self)} is placed in ${this.poss(x.p)} break area (LV.${this.breakLv(x.p)}).`, { t: 'faint', p: x.p, uid: x.self }); this.checkBreak(x.p) }
      } else if (c.k === 'recycle') {
        const got = yield* this.choose(x.p, 'take', `Choose ${c.n} cards in your trash to shuffle back into your deck.`, P.trash.filter((u) => this.fits(u, c.f)), c.n, false)
        for (const u of got) { P.trash.splice(P.trash.indexOf(u), 1); this.toPrivate(u, x.p, 'bottom') }
        if (!c.bottom) this.shuffle(P.deck)
        if (got.length) this.say(`${this.sv(x.p, 'returns')} ${got.map((u) => this.name(u)).join(', ')} from the trash to the ${c.bottom ? 'bottom of the deck' : 'deck'}.`, { t: 'recover', p: x.p })
      } else if (c.k === 'trashToBreak') {
        const got = yield* this.choose(x.p, 'discard', `Place ${c.n} Cookie from your trash into your break area to pay.`, P.trash.filter((u) => this.fits(u, c.f)), c.n, false)
        x.shown = got
        for (const u of got) { P.trash.splice(P.trash.indexOf(u), 1); this.toBrk(u, x.p, x) }
        this.say(`${this.sv(x.p, 'places')} ${got.map((u) => this.name(u)).join(', ')} in the break area (LV.${this.breakLv(x.p)}).`, { t: 'discard', p: x.p })
        this.checkBreak(x.p)
      } else if (c.k === 'show' || c.k === 'handToDeckBottom') {
        const got = yield* this.choose(x.p, 'discard', c.k === 'show' ? `Reveal ${c.n} card from your hand to pay.` : `Reveal ${c.n} card from your hand and place it on the bottom of your deck to pay.`, P.hand.filter((u) => u !== x.self && this.fits(u, c.f)), c.n, false)
        this.say(`${this.sv(x.p, 'reveals')} ${got.map((u) => this.name(u)).join(', ')}.`, { t: 'reveal', p: x.p, uid: got[0] })
        if (c.k === 'handToDeckBottom') { for (const u of got) { P.hand.splice(P.hand.indexOf(u), 1); P.deck.unshift(u); this.bottomSeen[x.p] = u } if (got.length) this.say(`${this.sv(x.p, 'places')} ${got.length === 1 ? 'a card' : `${got.length} cards`} from the hand on the bottom of the deck.`, { t: 'bounce', p: x.p }) }
        else { x.shown = got; x.revealed = got }
      } else if (c.k === 'cookieOrStage') {
        yield* this.cos(x, c.f, 'either', 'bottom', false)
      } else if (c.k === 'moveToSupport') {
        const zone = c.from === 'hand' ? P.hand : P.trash
        const got = yield* this.choose(x.p, 'discard', `Place 1 card from your ${c.from} in your support area to pay.`, zone.filter((u) => u !== x.self && this.fits(u, c.f)), 1, false)
        for (const u of got) { zone.splice(zone.indexOf(u), 1); this.supIn(P, { uid: u, rested: c.rested }); this.say(`${this.name(u)} is placed in ${this.poss(x.p)} support area${c.rested ? ' as rested' : ''}.`, { t: 'support', p: x.p, uid: u }) }
      } else if (c.k === 'hpTotal') {
        for (let i = 0; i < c.n; i++) {
          const got = yield* this.choose(x.p, 'discard', `Choose a Cookie to pay an HP card from (${c.n - i} left).`, this.cookies(x.p).filter((k) => k.hp.length && this.fits(k.uid, c.f)).map((k) => k.uid), 1, false)
          const f = this.find(got[0])!
          this.toTrash(f.c.hp.pop()!.uid, x.p)
          this.say(`${this.name(got[0])} pays 1 HP card.`, { t: 'damage', p: x.p, uid: got[0], n: 1 })
          if (!f.c.hp.length) this.faint(got[0])
        }
      } else if (c.k === 'pickSupport') {
        x.shown = yield* this.choose(x.p, 'take', 'Choose the card in your support area.', P.support.filter((v) => this.fits(v.uid, c.f)).map((v) => v.uid), 1, false)
      } else if (c.k === 'hpDownTo1') {
        const got = yield* this.choose(x.p, 'discard', 'Choose the Cookie that goes down to 1 HP.', this.cookies(x.p).filter((k) => k.hp.length >= 2).map((k) => k.uid), 1, false)
        const f = this.find(got[0])!
        const was = f.c.hp.length
        while (f.c.hp.length > 1) this.toTrash(f.c.hp.pop()!.uid, x.p)
        this.say(`${this.name(got[0])} pays ${was - 1} HP card${was - 1 === 1 ? '' : 's'} and is down to 1 HP.`, { t: 'damage', p: x.p, uid: got[0], n: was - 1 })
      } else if (c.k === 'wakeCookies') {
        const got = yield* this.choose(x.p, 'discard', `Set ${c.n} of your rested Cookies as active to pay.`, this.cookies(x.p).filter((k) => k.rested && this.fits(k.uid, c.f)).map((k) => k.uid), c.n, false)
        // Jeff's ruling 2026-12-06: being set as active to pay a cost counts as "set as active by an effect" (Strawberry Mochi Cookie).
        for (const u of got) { const k = this.find(u)!.c; k.rested = false; k.woke = this.s.turn }
      } else if (c.k === 'restCookies') {
        const got = yield* this.choose(x.p, 'discard', `Rest ${c.n} of your Cookies to pay.`, this.cookies(x.p).filter((k) => !k.rested && this.fits(k.uid, c.f)).map((k) => k.uid), c.n, false)
        for (const u of got) this.find(u)!.c.rested = true
      } else if (c.k === 'brkThisToTrash') {
        P.brk.splice(P.brk.indexOf(x.self), 1)
        this.toTrash(x.self, x.p)
        this.say(`${this.name(x.self)} goes from the break area to the trash (now LV.${this.breakLv(x.p)}).`, { t: 'recover', p: x.p, uid: x.self })
      } else if (c.k === 'discardAll') {
        const all = P.hand.splice(0)
        if (all.length) this.say(`${this.sv(x.p, 'discards')} ${all.map((u) => this.name(u)).join(', ')}.`, { t: 'discard', p: x.p })
        for (const u of all) { this.toTrash(u, x.p); this.thrown(u, x) }
      } else if (c.k === 'ownCookie') {
        const got = yield* this.choose(x.p, 'discard', `Choose ${c.upto ? 'up to ' : ''}${c.n} of your Cookies to pay.`, this.cookies(x.p).filter((k) => (!c.other || k.uid !== x.self) && this.fits(k.uid, c.f) && this.canMove(k.uid, x.p)).map((k) => k.uid), c.n, !!c.upto, c.to ?? 'hand')
        x.shown = got
        for (const u of got) {
          if (c.to === 'faint') this.faint(u)
          else if (c.to === 'brk') { const f = this.leave(u); if (f) { this.toBrk(u, f.p, x); this.say(`${this.name(u)} is placed in ${this.poss(f.p)} break area (LV.${this.breakLv(f.p)}).`, { t: 'faint', p: f.p, uid: u }); this.checkBreak(f.p) } }
          else if (c.to === 'trash') this.trashCookie(u)
          else if (this.leave(u)) { if (c.to === 'bottom') this.toBottom(u, x.p); else { this.toPrivate(u, x.p, 'hand'); this.say(`${this.name(u)} returns to ${this.poss(x.p)} hand.`, { t: 'bounce', p: x.p, uid: u }) } }
        }
      } else if (c.k === 'hpTopAny') {
        const got = yield* this.choose(x.p, 'discard', 'Choose one of your Cookies to pay HP from.', this.cookies(x.p).filter((k) => k.hp.length >= c.n && (!c.other || k.uid !== x.self) && (!c.f || this.fits(k.uid, c.f, k.hp.length))).map((k) => k.uid), 1, false)
        const f = this.find(got[0])!
        for (let i = 0; i < c.n; i++) { const h = f.c.hp.pop()!.uid; if (c.toHand) this.toPrivate(h, x.p, 'hand'); else this.toTrash(h, x.p) }
        this.say(`${this.name(got[0])} ${c.toHand ? 'returns' : 'pays'} ${c.n} HP card${c.n === 1 ? '' : 's'}${c.toHand ? ' to the hand' : ''}.`, { t: c.toHand ? 'note' : 'damage', p: x.p, uid: got[0], n: c.n })
        if (!f.c.hp.length) this.faint(got[0])
        // "That Cookie gains ...": the Cookie that paid is the one meant (not for Spoiler Raid, where "that Cookie" is the opponent's).
        if (!c.keepSel) x.sel = this.find(got[0]) ? [got[0]] : []
      }
    }
  }

  // ---------- effects ----------
  /** Your Cookies this card could be equipped to: the right Cookie, with nothing equipped yet (10-1-7-2), and the card itself still where it should be. */
  private equipTargets(f: Filt, x: Ctx): number[] {
    if (!this.P(x.p).trash.includes(x.self) && !this.find(x.self)) return []
    return this.cookies(x.p).filter((c) => c.uid !== x.self && !c.equip && this.fits(c.uid, f, c.hp.length)).map((c) => c.uid)
  }
  /**
   * Soul Jam: Light of Resolution (BS3-115): "That Cookie cannot be selected by your opponent's effects". Jeff's ruling 2026-12-15:
   * an effect that hits several Cookies ("all of your opponent's Cookies", "each") picks each of them, so it is protected too
   * (official FAQ: Blue Lily BS1-054 "all of your opponent's Cookies" does not affect it). Extra damage to the attack target is not a pick (Bell Pepper BS1-044).
   */
  private unpickable(uid: number, by: Side): boolean {
    const f = this.find(uid)
    return !!(f && f.p !== by && f.c.equip?.grant.noSelect)
  }
  targets(sel: Sel, x: Ctx): number[] {
    const sides: Side[] = sel.who === 'opp' ? [other(x.p)] : sel.who === 'you' ? [x.p] : [x.p, other(x.p)]
    return sides.flatMap((p) => this.cookies(p).filter((c) => !(p !== x.p && (c.equip?.grant.noSelect || (c.equip?.grant.noTrap && this.def(x.self)?.type === 'Trap'))))).filter((c) => (!sel.other || c.uid !== x.self) && this.fits(c.uid, sel.f, c.hp.length)).map((c) => c.uid)
  }
  /** An opponent's Cookie or a stage card, whichever the player picks. */
  private cosOptions(p: Side, f: Filt, stage: 'opp' | 'either'): number[] {
    const o = other(p)
    return [...this.cookies(o).filter((k) => this.fits(k.uid, f, k.hp.length) && this.canMove(k.uid, p) && !this.unpickable(k.uid, p)).map((k) => k.uid), ...(this.P(o).stage ? [this.P(o).stage!.uid] : []), ...(stage === 'either' && this.P(p).stage ? [this.P(p).stage!.uid] : [])]
  }
  private *cos(x: Ctx, f: Filt, stage: 'opp' | 'either', to: 'trash' | 'bottom', upto: boolean): Gen {
    const got = yield* this.choose(x.p, 'target', `${this.name(x.self)}: choose ${upto ? 'up to ' : ''}1 Cookie or stage card.`, this.cosOptions(x.p, f, stage), 1, upto)
    for (const u of got) {
      const q = ([0, 1] as Side[]).find((s) => this.P(s).stage?.uid === u)
      if (q != null) { this.P(q).stage = null; if (to === 'trash') this.toTrash(u, q); else this.toPrivate(u, q, 'bottom'); this.say(`${this.name(u)} leaves the stage area.`, { t: 'stageOut', p: q, uid: u }) }
      else if (to === 'trash') this.trashCookie(u)
      else { const k = this.leave(u); if (k) this.toBottom(u, k.p) }
    }
  }
  /** Notes which Cookies have fewer HP cards than when last looked at ("if this Cookie's HP was reduced"). */
  /** 9-4-1, Jeff's ruling 2026-12-06: an Extra Deck Cookie stays wherever it is placed (support area, trash, break area, HP) and goes back to the Extra Deck only when it would go to a hand or a deck. */
  private home() {
    for (const q of [0, 1] as Side[]) {
      const Q = this.P(q)
      if (Q.hand.some((u) => isExtra(this.def(u)))) { Q.extra.push(...Q.hand.filter((u) => isExtra(this.def(u)))); Q.hand = Q.hand.filter((u) => !isExtra(this.def(u))) }
      if (Q.deck.some((u) => isExtra(this.def(u)))) { Q.extra.push(...Q.deck.filter((u) => isExtra(this.def(u)))); Q.deck = Q.deck.filter((u) => !isExtra(this.def(u))) }
    }
  }
  private watch() {
    this.home()
    for (const q of [0, 1] as Side[]) for (const k of this.cookies(q)) { if (k.seenHp != null && k.hp.length < k.seenHp) k.lost = this.s.turn; k.seenHp = k.hp.length }
  }
  /** Can this player's effect take that Cookie out of the battle area? (Timekeeper Cookie, Warped Timeline.) */
  /** 6-5-2-2-1: the cost of a Special Play, an Extra Deck play or an Awaken is paid as a rule procedure, not as an effect, so "cannot be moved by effects" does not stop it (Jeff's ruling 2026-12-06). */
  /** A cost set by a rule is being paid (Awaken, a special way to play a card). */
  byRule = false
  private ruled<V>(f: () => V): V { this.byRule = true; try { return f() } finally { this.byRule = false } }
  /** Jeff's ruling 2026-12-11: a skill whose whole effect sits behind moving this Cookie (Smoked Cheese Cookie BS8-034) is not offered while that move is locked (Timekeeper Cookie). */
  /** Jeff's ruling 2026-12-20 (Sikhye Cookie BS13-025): a skill whose whole effect sits behind a cost in its text ("If ..., <place this Cookie in your trash.> ...")
   * is used only by paying that cost. It is offered only when its conditions hold and the cost can be paid, and using it pays the cost with no Pay or Skip
   * question. Before, the bot used the skill, skipped the cost, nothing happened, and it used the skill again without end. */
  paidSkill(steps: Step[]): { conds: Cond[]; opt: Extract<Step, { k: 'opt' }> } | null {
    const conds: Cond[] = []
    let s = steps
    while (s.length === 1 && s[0].k === 'if') { conds.push(s[0].c); s = s[0].steps }
    return s.length === 1 && s[0].k === 'opt' && s[0].costs.length ? { conds, opt: s[0] } : null
  }
  private paidReady(steps: Step[], x: Ctx): boolean {
    const g = OLD.askPaid ? null : this.paidSkill(steps)
    return !g || (g.conds.every((c) => this.holds(c, x)) && this.canPay(g.opt.costs, x))
  }
  /** Skills used this turn that changed nothing on the table, as "turn:uid:skill". The bot does not use them again that turn (Jeff 2026-12-20). */
  idleUse: string[] = []
  /** A cheap fingerprint of the table: where every card is, rested or not, face-up HP, and the effects in play. */
  private table() {
    const s = this.s
    const z = (P: PlayerState) => [P.deck.length, P.hand.length, P.trash.length, P.brk.length, P.extra.length, P.support.map((v) => v.uid + (v.rested ? 'r' : '')).join(), P.stage ? P.stage.uid + (P.stage.rested ? 'r' : '') : '',
      P.battle.map((k) => (k ? `${k.uid}${k.rested ? 'r' : ''}:${k.hp.map((h) => h.uid + (h.up ? 'u' : '')).join('.')}` : '-')).join('|')].join(';')
    return `${z(s.ps[0])}#${z(s.ps[1])}#${s.mods.length}#${s.later.length}`
  }
  private moveLocked(steps: Step[], x: Ctx): boolean {
    let s = steps
    while (s.length === 1 && s[0].k === 'if') s = s[0].steps
    if (s.length !== 1 || s[0].k !== 'opt') return false
    const self = (c: Cost): boolean => c.k === 'both' ? self(c.a) || self(c.b) : ['trashThis', 'thisToDeckBottom', 'faintThis', 'thisToBreak'].includes(c.k)
    return s[0].costs.some(self) && !!this.find(x.self) && !this.canMove(x.self, x.p)
  }
  canMove(uid: number, by: Side): boolean {
    const f = this.find(uid)
    if (!f) return true
    if (this.byRule) return true
    for (const q of [0, 1] as Side[]) {
      for (const k of this.cookies(q)) for (const st of this.rl(k.uid).statics) {
        if (st.k !== 'noMove') continue
        if (st.c && !this.holds(st.c, { p: q, self: k.uid, sel: [] })) continue
        if (st.scope === 'all' && by !== q) return false
        if (st.scope === 'this' && k.uid === uid && by !== q) return false
      }
      const sg = this.P(q).stage
      if (sg && q === f.p) for (const st of this.rl(sg.uid).statics) if (st.k === 'noMove' && st.scope === 'name' && this.fits(uid, { name: st.name })) return false
    }
    return true
  }
  private aim(t: Tgt, x: Ctx): number[] {
    let list = this.aim0(t, x)
    if (t === 'allOpp' || t === 'all' || t === 'allOther') list = list.filter((u) => !this.unpickable(u, x.p))
    if (this.def(x.self)?.type === 'Trap') list = list.filter((u) => { const f = this.find(u); return !(f && f.p !== x.p && f.c.equip?.grant.noTrap) })
    return this.moving == null ? list : list.filter((u) => this.canMove(u, this.moving!))
  }
  private aim0(t: Tgt, x: Ctx): number[] {
    const live = (u: number | undefined) => (u != null && this.find(u) ? [u] : [])
    switch (t) {
      case 'that': return x.sel.filter((u) => this.find(u))
      case 'this': return live(x.self)
      case 'attached': return live(x.attached)
      case 'battle': return live(x.battle)
      case 'allOpp': return this.cookies(other(x.p)).map((c) => c.uid)
      case 'allYou': return this.cookies(x.p).map((c) => c.uid)
      case 'all': return [this.s.active, other(this.s.active)].flatMap((p) => this.cookies(p)).map((c) => c.uid)
      case 'allOther': return ([0, 1] as Side[]).flatMap((p) => this.cookies(p)).map((c) => c.uid).filter((u) => u !== x.self)
    }
  }
  /** While a "select" is being asked: the step that will use the selection, so a player can tell what the choice is for. */
  after: Step | null = null;
  *exec(steps: Step[], x: Ctx): Gen {
    for (const [si, st] of steps.entries()) {
      if (x.stop) return
      if (st.k === 'select') this.after = steps[si + 1] ?? null
      this.moving = MOVES.has(st.k) ? x.p : null
      this.actor = x.p
      this.cause = x.self
      this.watch()
      const part = PART[st.k]
      if (part && (yield* this[part](st, x))) return
    }
  }
  /** exec, part 1: true when the rest of the effect is not carried out. */
  private *exec1(st: Step, x: Ctx): Gen<boolean> {
      switch (st.k) {
        case 'select': {
          const who = st.sel.who === 'opp' ? "your opponent's" : st.sel.who === 'any' ? "either player's" : 'your'
          x.sel = st.sel.byOpp ? yield* this.choose(other(x.p), 'target', `${this.name(x.self)}: choose ${st.sel.n} of your Cookies.`, this.targets(st.sel, x), st.sel.n, false) : yield* this.choose(x.p, 'target', `${this.name(x.self)}: choose ${st.sel.upto ? 'up to ' : ''}${st.sel.n} of ${who} Cookies.`, this.targets(st.sel, x), st.sel.n, st.sel.upto)
          if (!st.sel.upto && x.sel.length < st.sel.n) x.stop = true
          break
        }
        case 'if': {
          // Test switch (tools/cookierun/set-check.ts --force-if): every "if" counts as met, to see what each conditional effect does.
          if (!Match.forceIf && !this.holds(st.c, x)) {
            if (st.steps[0]?.k === 'select') x.sel = []
            // "During this turn, if your opponent's Cookie faints from this Cookie's attack": used before the attack, it waits for it.
            if (st.c.k === 'killed' && x.battle == null) { const me = this.find(x.self)?.c; if (me) me.armed = { turn: this.s.turn, steps: st.steps } }
            break
          }
          // "If a LV.3 Cookie has been played from your break area, that Cookie ...": the Cookies played that way this turn are the ones meant.
          if (st.c.k === 'seen' && st.c.key.startsWith('from:')) { const [, from, lv] = st.c.key.split(':'); x.sel = this.cookies(x.p).filter((k) => k.from === from && k.at === this.s.turn && (!lv || this.def(k.uid).lv === Number(lv))).map((k) => k.uid) }
          yield* this.exec(st.steps, x)
          break
        }
        case 'opt': {
          if (!this.canPay(st.costs, x)) break
          if (st.steps[0]?.k === 'equip' && !this.equipTargets(st.steps[0].f, x).length) break
          this.offer = { costs: st.costs, steps: st.steps }
          const a = x.prepaid === st ? 0 : yield { p: x.p, kind: 'optional', text: st.costs.length ? `${this.name(x.self)}: pay the extra cost for its next effect?` : `${this.name(x.self)}: use its optional effect?`, opts: [{ t: 'yes', label: st.costs.length ? 'Pay' : 'Use', uid: x.self }, { t: 'no', label: 'Skip' }], show: [x.self] }
          x.did = false
          if (a !== 0) break
          yield* this.pay(st.costs, x)
          x.did = true
          yield* this.exec(st.steps, x)
          break
        }
        case 'dmg': {
          // Several Cookies hit at once: the player whose effect it is chooses the order.
          this.src = x.p
          let left = this.aim(st.t, x).filter((u) => (!st.notName || !this.fits(u, { name: st.notName })) && (!st.minHp || this.find(u)!.c.hp.length >= st.minHp))
          let amount = st.byBrkDiff ? Math.max(0, this.breakLv(x.p) - this.breakLv(other(x.p))) : st.every ? st.n * Math.floor(this.P(x.p).brk.filter((u) => this.fits(u, st.per!)).length / st.every) : st.byCount ? x.count || 0 : st.per ? st.n * this.P(x.p).brk.filter((u) => this.fits(u, st.per!)).length : st.n
          const src = this.find(x.self)
          if (src && src.p === x.p && amount > 0) {
            for (const k of this.cookies(x.p)) for (const a of this.rl(k.uid).statics) if (a.k === 'fxAura' && this.fits(x.self, a.f, src.c.hp.length)) amount += a.n
            if (left.length && tagOf(this.def(x.self)) === 'Arena') this.note(x.p, 'arenaFx')
          }
          while (left.length) {
            let u = left[0]
            if (left.length > 1) {
              const a = yield { p: x.p, kind: 'order', text: `${this.name(x.self)}: choose which Cookie takes the ${amount} damage first.`, opts: left.map((v) => ({ t: 'pick', label: this.name(v), uid: v })), show: left }
              u = left[a]
            }
            left = left.filter((v) => v !== u)
            yield* this.hurt(u, amount, ` from ${this.name(x.self)}`)
          }
          break
        }
      }
      return false
  }
  /** exec, part 2: true when the rest of the effect is not carried out. */
  private *exec2(st: Step, x: Ctx): Gen<boolean> {
      switch (st.k) {
        case 'heal': {
          const n = st.per ? st.n * Math.floor(this.P(x.p).brk.filter((u) => this.fits(u, st.per!)).length / (st.every || 1)) : st.n
          if (this.s.mods.some((m) => m.k === 'noHeal' && m.by === other(x.p))) { this.say(`${this.sv(x.p, 'cannot')} add HP this turn.`, { t: 'mod', uid: x.self }); break }
          if (n > 0) for (const u of this.aim(st.t, x)) { const f = this.find(u)!; if (st.maxHp != null && f.c.hp.length > st.maxHp) continue; if (st.minLv != null && this.def(u).lv < st.minLv) continue; yield* this.addHp(f.c, f.p, n, true); this.say(`${this.name(u)} gains +${n} HP.`, { t: 'heal', p: f.p, uid: u, n }) }
          break
        }
        case 'atk': case 'def':
          for (const u of this.aim(st.t, x)) {
            const n = st.k === 'atk' && st.perBrk ? st.n * Math.floor(this.breakLv(x.p) / st.perBrk) : st.k === 'atk' && st.per ? st.n * Math.floor(this.P(x.p).brk.filter((v) => this.fits(v, st.per!)).length / (st.every || 1)) : st.n
            if (!n) continue
            this.s.mods.push({ on: u, k: st.k, n, dur: st.dur, by: x.p })
            this.say(st.k === 'atk' ? `${this.name(u)} ${n > 0 ? `gains +${n}` : `deals ${n}`} attack damage ${st.dur === 'battle' ? 'this battle' : st.dur === 'oppTurn' ? (this.s.active === x.p ? "during the opponent's next turn" : 'this turn') : 'this turn'}.` : `${this.name(u)} takes ${st.n} less attack damage${st.dur === 'oppTurn' && this.s.active === x.p ? " during the opponent's next turn" : ''}.`, { t: 'mod', uid: u, n: st.n })
          }
          break
        case 'draw': {
          let n = st.byCount ? x.count || 0 : st.perFaint ? st.n * this.s.seen.fainted[other(x.p)] : st.perCookies ? st.n * [0, 1].flatMap((q) => this.cookies(q as Side)).filter((k) => this.fits(k.uid, st.perCookies!, k.hp.length)).length : st.per ? st.n * this.P(x.p).brk.filter((u) => this.fits(u, st.per!)).length : st.n
          const most = n
          if (st.upto && most > 0) {
            const a = yield { p: x.p, kind: 'draw', text: `${this.name(x.self)}: draw up to ${most}.`, opts: [...Array(most + 1).keys()].reverse().map((k) => ({ t: 'n', label: k ? `Draw ${k}` : 'Draw 0' })) }
            n = most - a
          }
          yield* this.draw(x.p, n)
          // "You can draw 1 card. If you did, ..." (Mango Cookie; found by the per-set check 2026-12-11: the discard never happened).
          x.did = n > 0
          break
        }
        case 'discard': {
          const P = this.P(x.p)
          const got = yield* this.choose(x.p, 'discard', `Discard ${st.n}.`, [...P.hand], st.n, false)
          for (const u of got) { P.hand.splice(P.hand.indexOf(u), 1); this.toTrash(u, x.p); this.thrown(u, x) }
          if (got.length) this.say(`${this.sv(x.p, 'discards')} ${got.map((u) => this.name(u)).join(', ')}.`, { t: 'discard', p: x.p })
          break
        }
        case 'mill': {
          let n = st.n
          if (st.upto) { const a = yield { p: x.p, kind: 'draw', text: `${this.name(x.self)}: place up to ${st.n} cards from the top of your deck in the trash.`, opts: [...Array(st.n + 1).keys()].reverse().map((k) => ({ t: 'n', label: k ? `Place ${k}` : 'Place none' })) }; n = st.n - a }
          x.shown = []
          x.shown = yield* this.mill(x.p, n)
          break
        }
        case 'trashStage': {
          const O = this.P(other(x.p))
          if (O.stage) { this.say(`${this.name(O.stage.uid)} is placed in the trash.`, { t: 'stageOut', p: other(x.p), uid: O.stage.uid }); this.toTrash(O.stage.uid, other(x.p)); O.stage = null }
          break
        }
      }
      return false
  }
  /** exec, part 3: true when the rest of the effect is not carried out. */
  private *exec3(st: Step, x: Ctx): Gen<boolean> {
      switch (st.k) {
        case 'bounce': {
          for (const u of this.aim(st.t, x)) { const f = this.leave(u); if (f) { this.toPrivate(u, f.p, 'hand'); this.say(`${this.name(u)} returns to ${this.poss(f.p)} hand.`, { t: 'bounce', p: f.p, uid: u }) } }
          // "When this Cookie faints ... return this Cookie to your hand" (DJ Cookie): by then it is in the break area.
          const B = this.P(x.p).brk
          if (st.t === 'this' && B.includes(x.self)) { B.splice(B.indexOf(x.self), 1); this.toPrivate(x.self, x.p, 'hand'); this.say(`${this.name(x.self)} returns to ${this.poss(x.p)} hand from the break area (now LV.${this.breakLv(x.p)}).`, { t: 'recover', p: x.p, uid: x.self }) }
          break
        }
        case 'faint': for (const u of this.aim(st.t, x)) this.faint(u); break
        case 'trash': x.did = false; for (const u of this.aim(st.t, x)) if (this.trashCookie(u)) x.did = true; break
        case 'active': for (const u of this.aim(st.t, x)) { const c = this.find(u)!.c; if (c.rested) { c.woke = this.s.turn; this.say(`${this.name(u)} is set as active.`, { t: 'effect', p: x.p, uid: u }) } c.rested = false } break
        case 'rest': for (const u of this.aim(st.t, x)) { this.find(u)!.c.rested = true; this.say(`${this.name(u)} is rested.`, { t: 'effect', p: x.p, uid: u }) } break
        case 'hpTrash':
          for (const u of this.aim(st.t, x)) {
            const f = this.find(u)!
            if (st.minHp && f.c.hp.length < st.minHp) continue
            let n = Math.min(st.n, f.c.hp.length)
            // "Up to" on your own Cookie: you pick how many. On an opponent's Cookie the most is always taken.
            if (st.upto && f.p === x.p && n > 0) { const a = yield { p: x.p, kind: 'draw', text: `${this.name(x.self)}: place up to ${n} HP card${n === 1 ? '' : 's'} of ${this.name(u)} in the trash.`, opts: [...Array(n + 1).keys()].reverse().map((k) => ({ t: 'n', label: k ? `Place ${k}` : 'Place none' })), show: [u] }; n -= a }
            if (!n) continue
            for (let i = 0; i < n; i++) this.toTrash(f.c.hp.pop()!.uid, f.p)
            this.say(`${this.name(u)} loses ${n} HP card${n === 1 ? '' : 's'}.`, { t: 'damage', p: f.p, uid: u, n })
            if (!f.c.hp.length) this.faint(u)
          }
          break
        case 'oppDiscard': {
          const o = other(x.p)
          const O = this.P(o)
          const got = yield* this.choose(o, 'discard', `Place ${st.n} card${st.n === 1 ? '' : 's'} from your hand in the trash.`, [...O.hand], st.n, false)
          for (const u of got) { O.hand.splice(O.hand.indexOf(u), 1); this.toTrash(u, o); this.note(x.p, 'oppDisc') }
          if (got.length) this.say(`${this.sv(o, 'discards')} ${got.map((u) => this.name(u)).join(', ')}.`, { t: 'discard', p: o })
          break
        }
        case 'defFx': for (const u of this.aim(st.t, x)) { this.s.mods.push({ on: u, k: 'defFx', n: st.n, dur: st.oppTurn ? 'oppTurn' : 'turn', by: x.p }); this.say(`${this.name(u)} receives -${st.n} effect damage ${st.oppTurn ? "until the end of the opponent's turn" : 'this turn'}.`, { t: 'mod', p: x.p, uid: u }) } break
        case 'capAtk': for (const u of this.aim(st.t, x)) { this.s.mods.push({ on: u, k: 'capAtk', n: st.to, min: st.min, dur: 'oppTurn', by: x.p }); this.say(`Attack damage of ${st.min} or more to ${this.name(u)} becomes ${st.to} until the end of the opponent's turn.`, { t: 'mod', p: x.p, uid: u }) } break
        case 'noHeal': this.s.mods.push({ on: -1, k: 'noHeal', n: 0, dur: 'turn', by: x.p }); this.say(`${this.sv(other(x.p), 'cannot')} add HP to Cookies with card effects this turn.`, { t: 'effect', p: x.p }); break
        case 'atTurnEnd': this.s.later.push({ p: x.p, self: x.self, steps: st.steps }); break
      }
      return false
  }
  /** exec, part 4: true when the rest of the effect is not carried out. */
  private *exec4(st: Step, x: Ctx): Gen<boolean> {
      switch (st.k) {
        case 'oppHandToBottom': {
          const o = other(x.p)
          const got = yield* this.choose(o, 'discard', `${this.name(x.self)}: place ${st.n} card from your hand on the bottom of your deck.`, [...this.P(o).hand], st.n, false)
          for (const u of got) { this.P(o).hand.splice(this.P(o).hand.indexOf(u), 1); this.P(o).deck.unshift(u) }
          if (got.length) this.say(`${this.sv(o, 'places')} a card from the hand on the bottom of the deck.`, { t: 'bounce', p: o })
          break
        }
        case 'oppSupportSelfTrash': {
          const o = other(x.p)
          const got = yield* this.choose(o, 'discard', `${this.name(x.self)}: place ${st.n} card from your support area in your trash.`, this.P(o).support.map((v) => v.uid), st.n, false)
          for (const u of got) { this.P(o).support.splice(this.P(o).support.findIndex((v) => v.uid === u), 1); this.toTrash(u, o); this.note(o, 'supTrashed') }
          if (got.length) this.say(`${this.sv(o, 'places')} ${got.map((u) => this.name(u)).join(', ')} from the support area in the trash.`, { t: 'trashed', p: o })
          break
        }
        case 'handToDeckAll': { const P = this.P(x.p); x.count = P.hand.length; P.deck.push(...P.hand.splice(0)); this.shuffle(P.deck); if (x.count) this.say(`${this.sv(x.p, 'shuffles')} the whole hand (${x.count} cards) into the deck.`, { t: 'bounce', p: x.p }); break }
        case 'peekHand': {
          const hand = [...this.P(other(x.p)).hand]
          if (hand.length) yield { p: x.p, kind: 'look', text: `${this.name(x.self)}: your opponent's hand.`, opts: [{ t: 'ok', label: 'Done' }], show: hand }
          break
        }
        case 'recycleBoth':
          for (const q of [x.p, other(x.p)]) { const Q = this.P(q); const all = Q.trash.splice(0); Q.extra.push(...all.filter((u) => isExtra(this.def(u)))); Q.deck.push(...all.filter((u) => !isExtra(this.def(u)))); this.shuffle(Q.deck); if (all.length) this.say(`${this.poss(q)} whole trash (${all.length} cards) is shuffled into the deck.`, { t: 'recover', p: q }) }
          break
        case 'hpSteal': {
          // Truthless Recluse (BS9-035) stops Stolen Light of Truth too (official FAQ): taking HP adds HP.
          if (this.s.mods.some((m) => m.k === 'noHeal' && m.by === other(x.p))) { this.say(`${this.sv(x.p, 'cannot')} add HP this turn.`, { t: 'mod', uid: x.self }); break }
          let to = this.find(x.self)
          if (st.to === 'yours') { const got = yield* this.choose(x.p, 'target', `${this.name(x.self)}: choose your Cookie that takes the HP card.`, this.cookies(x.p).map((k) => k.uid), 1, false); to = got.length ? this.find(got[0]) : null }
          if (!to) break
          for (const u of this.aim('that', x)) {
            const f = this.find(u)!
            for (let i = 0; i < st.n && f.c.hp.length; i++) {
              // Official FAQ: a Cookie whose HP cannot reach 0 keeps its last HP card.
              if (f.c.hp.length === 1 && this.s.mods.some((m) => m.k === 'floor' && m.on === u)) break
              to.c.hp.unshift({ uid: f.c.hp.pop()!.uid, up: true })
              this.say(`${this.name(to.c.uid)} takes an HP card from ${this.name(u)}.`, { t: 'damage', p: f.p, uid: u, n: 1 })
            }
            if (!f.c.hp.length) this.faint(u)
          }
          break
        }
      }
      return false
  }
  /** exec, part 5: true when the rest of the effect is not carried out. */
  private *exec5(st: Step, x: Ctx): Gen<boolean> {
      switch (st.k) {
        case 'handSteal': {
          const O = this.P(other(x.p))
          const me = this.find(x.self)
          if (!me || !O.hand.length) break
          // Official FAQ: the player chooses without looking at the opponent's hand.
          for (let i = 0; i < st.n && O.hand.length; i++) {
            const a = yield { p: x.p, kind: 'optional', text: `${this.name(x.self)}: take a card from your opponent's hand, unseen, as HP?`, opts: [{ t: 'yes', label: 'Take one', uid: x.self }, { t: 'no', label: 'Skip' }], show: [x.self] }
            if (a !== 0) break
            const u = O.hand.splice(Math.floor(this.rand() * O.hand.length), 1)[0]
            me.c.hp.unshift({ uid: u, up: true })
            this.say(`${this.name(x.self)} takes ${this.name(u)} from ${this.poss(other(x.p))} hand as HP.`, { t: 'reveal', p: x.p, uid: u })
          }
          break
        }
        case 'shownFlip':
          // Jeff's ruling: no Cookie has this card as HP, so parts that act on "the Cookie with this card attached" do nothing.
          for (const u of x.shown || []) {
            const fl = this.rl(u).flip
            const fx: Ctx = { p: x.p, self: u, sel: [] }
            if (!fl || !this.canPay(fl.costs, fx)) continue
            if (fl.costs.length) {
              const a = yield { p: x.p, kind: 'optional', text: `${this.name(u)}: pay for its FLIP? ${fl.text.replace(/^FLIP:\s*/, '')}`, opts: [{ t: 'yes', label: 'Pay', uid: u }, { t: 'no', label: 'Skip' }], show: [u] }
              if (a !== 0) continue
              yield* this.pay(fl.costs, fx)
            }
            this.say(`${this.sv(x.p, 'uses')} the FLIP of ${this.name(u)}.`, { t: 'flip', p: x.p, uid: u })
            yield* this.exec(fl.steps, fx)
          }
          break
        case 'shownToBreak': {
          const P = this.P(x.p)
          for (const u of x.revealed || x.shown || []) if (P.hand.includes(u)) { P.hand.splice(P.hand.indexOf(u), 1); this.toBrk(u, x.p, x); this.say(`${this.name(u)} is placed in ${this.poss(x.p)} break area (LV.${this.breakLv(x.p)}).`, { t: 'faint', p: x.p, uid: u }) }
          this.checkBreak(x.p)
          break
        }
        case 'hpMove': {
          // Moving an HP card onto another Cookie adds HP, so Truthless Recluse (BS9-035) stops it as well.
          if (this.s.mods.some((m) => m.k === 'noHeal' && m.by === other(x.p))) { this.say(`${this.sv(x.p, 'cannot')} add HP this turn.`, { t: 'mod', uid: x.self }); break }
          const mine = this.cookies(x.p)
          let from = st.from === 'this' ? this.find(x.self) : st.from === 'that' ? this.aim('that', x).map((u) => this.find(u))[0] : null
          if (st.from === 'choose') { const got = yield* this.choose(x.p, 'target', `${this.name(x.self)}: choose the Cookie that gives an HP card to your other Cookie.`, mine.length > 1 ? mine.map((k) => k.uid) : [], 1, true); from = got.length ? this.find(got[0]) : null }
          if (!from) break
          const to = st.to === 'this' ? this.find(x.self) : mine.filter((k) => k.uid !== from!.c.uid).map((k) => this.find(k.uid))[0]
          if (!to || to.c.uid === from.c.uid) break
          for (let i = 0; i < st.n && from.c.hp.length; i++) to.c.hp.push(from.c.hp.pop()!)
          this.say(`${this.name(from.c.uid)} gives an HP card to ${this.name(to.c.uid)}.`, { t: 'heal', p: x.p, uid: to.c.uid, n: st.n })
          if (!from.c.hp.length) this.faint(from.c.uid)
          break
        }
      }
      return false
  }
  /** exec, part 6: true when the rest of the effect is not carried out. */
  private *exec6(st: Step, x: Ctx): Gen<boolean> {
      switch (st.k) {
        case 'handToBreak': {
          const P = this.P(x.p)
          const got = yield* this.choose(x.p, 'discard', `${this.name(x.self)}: place ${st.n} Cookie from your hand into your break area.`, P.hand.filter((u) => this.fits(u, { type: 'Cookie', ...st.f })), st.n, false)
          for (const u of got) { P.hand.splice(P.hand.indexOf(u), 1); this.toBrk(u, x.p, x); this.say(`${this.sv(x.p, 'places')} ${this.name(u)} from the hand in the break area (LV.${this.breakLv(x.p)}).`, { t: 'faint', p: x.p, uid: u }) }
          this.checkBreak(x.p)
          break
        }
        case 'ownTrashToBreak': {
          const P = this.P(x.p)
          const got = yield* this.choose(x.p, 'take', `${this.name(x.self)}: choose ${st.n} Cookie in your trash to place in your break area.`, P.trash.filter((u) => this.fits(u, st.f)), st.n, false)
          for (const u of got) { P.trash.splice(P.trash.indexOf(u), 1); this.toBrk(u, x.p, x); this.say(`${this.sv(x.p, 'places')} ${this.name(u)} from the trash in the break area (LV.${this.breakLv(x.p)}).`, { t: 'faint', p: x.p, uid: u }) }
          this.checkBreak(x.p)
          break
        }
        case 'hpUp': for (const u of this.aim(st.t, x)) { const f = this.find(u); if (f) yield* this.turnUp(x.p, f.c, st.n, u, st.upto) } break
        case 'flipSwap': {
          // BS13 Green: up to N FLIP cards from the opponent's trash go to their support area as rested, then as many of their rested cards of those colors go from there to their trash.
          const o = other(x.p)
          const O = this.P(o)
          const got = yield* this.choose(x.p, 'take', `${this.name(x.self)}: choose up to ${st.n} card${st.n === 1 ? '' : 's'} that ha${st.n === 1 ? 's' : 've'} FLIP in your opponent's trash to place in their support area as rested.`, O.trash.filter((u) => this.def(u).type === 'FLIP'), st.n, true)
          for (const u of got) { O.trash.splice(O.trash.lastIndexOf(u), 1); this.supIn(O, { uid: u, rested: true }); this.say(`${this.name(u)} is placed in ${this.poss(o)} support area as rested.`, { t: 'support', p: o, uid: u }) }
          for (const u of got) {
            const col = this.letter(u)
            // Read as written: the card just placed is a rested card of that color too, so it can be the one that goes (asked Jeff).
            const can = O.support.filter((v) => v.rested && this.letter(v.uid) === col).map((v) => v.uid)
            if (!can.length) continue
            const out = yield* this.choose(x.p, 'target', `${this.name(x.self)}: choose 1 rested card of the same color as ${this.name(u)} in your opponent's support area to place in their trash.`, can, 1, false)
            for (const w of out) { O.support.splice(O.support.findIndex((v) => v.uid === w), 1); this.toTrash(w, o); this.say(`${this.name(w)} is placed in ${this.poss(o)} trash.`, { t: 'trashed', p: o, uid: w }) }
          }
          break
        }
        case 'oppDraw': {
          let n = st.n
          if (st.upto && n > 0) {
            const o = other(x.p)
            const a = yield { p: o, kind: 'optional', text: `${this.name(x.self)}: you may draw up to ${n} card${n === 1 ? '' : 's'}. Draw?`, opts: [{ t: 'yes', label: `Draw ${n}` }, { t: 'no', label: 'Do not draw' }], show: [x.self] }
            if (a !== 0) n = 0
          }
          yield* this.draw(other(x.p), n)
          break
        }
      }
      return false
  }
  /** exec, part 7: true when the rest of the effect is not carried out. */
  private *exec7(st: Step, x: Ctx): Gen<boolean> {
      switch (st.k) {
        case 'selectEach': {
          const a = yield* this.choose(x.p, 'target', `${this.name(x.self)}: choose 1 of your Cookies.`, this.cookies(x.p).map((k) => k.uid), 1, false)
          const b = yield* this.choose(x.p, 'target', `${this.name(x.self)}: choose 1 of your opponent's Cookies.`, this.cookies(other(x.p)).filter((k) => !this.unpickable(k.uid, x.p)).map((k) => k.uid), 1, false)
          x.sel = [...a, ...b]
          // Official FAQ (Sugar Gnome Cake Shop P-082): with only a protected Cookie (Light of Resolution) on the other side, your own Cookie is still chosen.
          const shielded = !b.length && this.cookies(other(x.p)).some((k) => this.unpickable(k.uid, x.p))
          if (x.sel.length < 2 && !(shielded && a.length)) x.stop = true
          break
        }
        case 'peekHp':
          for (const u of this.aim(st.t, x)) { const hp = this.find(u)!.c.hp.map((h) => h.uid); if (hp.length) yield { p: x.p, kind: 'look', text: `${this.name(u)}: its HP cards, top first.`, opts: [{ t: 'ok', label: 'Done' }], show: [...hp].reverse() } }
          break
        // Jeff's ruling: "the next turn" is the opponent's next turn.
        case 'noAttack': for (const u of this.aim(st.t, x)) this.s.mods.push({ on: u, k: 'noAttack', n: 0, dur: 'oppTurn', by: x.p }); break
        case 'cookieOrStage': yield* this.cos(x, st.f, st.stage, st.to, !!st.upto); break
        case 'hpToSupport':
          for (const u of this.aim(st.t, x)) {
            const f = this.find(u)!
            for (let i = 0; i < st.n && f.c.hp.length; i++) { const h = f.c.hp.pop()!.uid; if (this.own(h) === f.p) this.supIn(this.P(f.p), { uid: h, rested: st.rested }); else this.toTrash(h, f.p) }
            this.say(`${this.name(u)} moves ${st.n === 1 ? 'its top HP card' : `${st.n} HP cards`} to the support area.`, { t: 'support', p: f.p, uid: u })
            if (!f.c.hp.length) this.faint(u)
          }
          break
        case 'noOnPlay': this.s.mods.push({ on: -1, k: 'noOnPlay', n: st.lv, dur: 'turn', by: x.p }); break
        case 'stageToBottom': { const P = this.P(x.p); if (P.stage?.uid === x.self) { P.stage = null; this.toPrivate(x.self, x.p, 'bottom') } break }
        case 'massMove': {
          let moved = 0
          for (const k of [this.s.active, other(this.s.active)].flatMap((q) => this.cookies(q))) {
            if (!this.fits(k.uid, st.f, k.hp.length) || !this.canMove(k.uid, x.p) || this.unpickable(k.uid, x.p)) continue
            if (st.to === 'trash') { this.trashCookie(k.uid); moved++ }
            else { const f = this.leave(k.uid); if (f) { this.toBottom(k.uid, f.p); moved++ } }
          }
          // Nothing moved: the rest of the effect does not happen (official FAQ, Cookies of Legend BS4-111).
          if (!moved) x.stop = true
          break
        }
        case 'afterBattle': if (this.fight) (this.fight.after ||= []).push({ p: x.p, self: x.self, f: st.f, steps: st.steps, from: this.s.faintLog.length, began: this.cookies(x.p).length > 0 }); break
        case 'atkUntilMyNext': for (const u of this.aim(st.t, x)) this.s.mods.push({ on: u, k: 'atk', n: st.n, dur: 'turn', by: x.p, until: this.s.active === x.p ? this.s.turn + 2 : this.s.turn + 1 }); break
        // "Until the end of your opponent's next turn": played in the opponent's own turn (as a replacement Cookie), that is their turn after this one.
        case 'attackPrice': for (const u of this.aim(st.t, x)) this.s.mods.push({ on: u, k: 'noAttack', n: st.n, dur: 'oppTurn', by: x.p, until: this.s.active === x.p ? undefined : this.s.turn + 2 }); break
        case 'costAnyTurn': for (const u of this.aim(st.t, x)) this.s.mods.push({ on: u, k: 'costAny', n: 0, dur: 'turn', by: x.p }); break
      }
      return false
  }
  /** exec, part 8: true when the rest of the effect is not carried out. */
  private *exec8(st: Step, x: Ctx): Gen<boolean> {
      switch (st.k) {
        case 'deckSplit': {
          const P = this.P(x.p)
          const a = yield { p: x.p, kind: 'draw', text: `${this.name(x.self)}: reveal up to ${st.n} cards from the top of your deck.`, opts: [...Array(st.n + 1).keys()].reverse().map((k) => ({ t: 'n', label: k ? `Reveal ${k}` : 'Reveal none' })) }
          const seen: number[] = []
          for (let i = 0; i < st.n - a; i++) seen.push(yield* this.takeTop(x.p))
          const act = yield* this.choose(x.p, 'take', `${this.name(x.self)}: choose up to ${st.active} to place as active. The rest are placed rested.`, seen.filter((u) => !isExtra(this.def(u))), st.active, true)
          for (const u of seen) this.supIn(P, { uid: u, rested: !act.includes(u) })
          break
        }
        case 'playShown': {
          const P = this.P(x.p)
          for (const u of x.shown || []) {
            const i = P.support.findIndex((v) => v.uid === u)
            // Official FAQ: with no Cookie in the battle area, a Cookie can only be played from the hand.
            if (i < 0 || !P.battle.some((k) => !k) || (!this.cookies(x.p).length && !x.began)) continue
            P.support.splice(i, 1); P.hand.push(u)
            yield* this.playCookie(x.p, u, true, 'support', undefined, true)
          }
          break
        }
        case 'branch': yield* this.exec(this.holds(st.c, x) ? st.a : st.b, x); break
        case 'revealBranch': {
          const P = this.P(x.p)
          if (!P.deck.length) yield* this.refresh(x.p)
          const u = P.deck[P.deck.length - 1]
          this.say(`${this.sv(x.p, 'reveals')} ${this.name(u)} from the top of the deck.`, { t: 'reveal', p: x.p, uid: u })
          yield* this.exec(isCookie(this.def(u)) ? st.a : st.b, x)
          break
        }
        case 'discardAny': {
          const P = this.P(x.p)
          const got = yield* this.choose(x.p, 'discard', `${this.name(x.self)}: discard any number of cards.`, P.hand.filter((u) => this.fits(u, st.f)), P.hand.length, true)
          for (const u of got) { P.hand.splice(P.hand.indexOf(u), 1); this.toTrash(u, x.p); this.thrown(u, x) }
          if (got.length) this.say(`${this.sv(x.p, 'discards')} ${got.map((u) => this.name(u)).join(', ')}.`, { t: 'discard', p: x.p })
          x.count = got.length
          break
        }
        case 'brkPick': {
          const P = this.P(x.p)
          const lv = (u: number) => this.def(u).lv
          const got: number[] = []
          // Each pick must leave a way to finish within the level limit.
          const okWith = (picked: number[], u: number) => { const rest = P.brk.filter((v) => v !== u && !picked.includes(v)).map(lv).sort((a, b) => a - b); const need = st.n - picked.length - 1; const sum = [...picked, u].reduce((n, v) => n + lv(v), 0) + rest.slice(0, need).reduce((n, v) => n + v, 0); return rest.length >= need && sum <= st.max }
          for (let i = 0; i < st.n; i++) {
            const can = P.brk.filter((u) => !got.includes(u) && okWith(got, u))
            if (!can.length) break
            const a = yield* this.choose(x.p, 'take', `${this.name(x.self)}: choose ${st.n} Cookies in your break area with a level total of ${st.max} or lower.`, can, 1, false)
            got.push(a[0])
          }
          if (got.length < st.n) { x.stop = true; break }
          for (const u of got) { P.brk.splice(P.brk.indexOf(u), 1); this.toPrivate(u, x.p, 'hand') }
          if (got.length) this.say(`${this.sv(x.p, 'returns')} ${got.map((u) => this.name(u)).join(', ')} from the break area to the hand (now LV.${this.breakLv(x.p)}).`, { t: 'recover', p: x.p })
          break
        }
      }
      return false
  }
  /** exec, part 9: true when the rest of the effect is not carried out. */
  private *exec9(st: Step, x: Ctx): Gen<boolean> {
      switch (st.k) {
        case 'bottomSort': {
          const P = this.P(x.p)
          if (!P.deck.length) break
          const a = yield { p: x.p, kind: 'optional', text: `${this.name(x.self)}: reveal the bottom card of your deck?`, opts: [{ t: 'yes', label: 'Reveal', uid: x.self }, { t: 'no', label: 'Skip' }], show: [x.self] }
          if (a !== 0) break
          const u = P.deck.shift()!
          this.say(`${this.sv(x.p, 'reveals')} ${this.name(u)} from the bottom of the deck.`, { t: 'reveal', p: x.p, uid: u })
          if (isCookie(this.def(u))) P.deck.push(u); else P.hand.push(u)
          break
        }
        case 'stageToTrash': { const P = this.P(x.p); if (P.stage?.uid === x.self) { P.stage = null; this.toTrash(x.self, x.p); this.say(`${this.name(x.self)} is placed in the trash.`, { t: 'stageOut', p: x.p, uid: x.self }) } break }
        case 'selfTrashToBreak': { const P = this.P(x.p); const i = P.trash.lastIndexOf(x.self); if (i >= 0) { P.trash.splice(i, 1); this.toBrk(x.self, x.p); this.say(`${this.name(x.self)} is placed in ${this.poss(x.p)} break area (LV.${this.breakLv(x.p)}).`, { t: 'faint', p: x.p, uid: x.self }); this.checkBreak(x.p) } break }
        case 'payEither': {
          const P = this.P(x.p)
          const me = this.find(x.self)
          const can = P.hand.filter((u) => this.fits(u, st.f))
          let disc = can.length > 0
          if (disc && me) { const a = yield { p: x.p, kind: 'mode', text: `${this.name(x.self)}: discard a card or lose an HP card.`, opts: [{ t: 'mode', label: 'Discard from hand' }, { t: 'mode', label: 'Place 1 HP card in the trash' }] }; this.modes = null; disc = a === 0 }
          if (disc) { const got = yield* this.choose(x.p, 'discard', `${this.name(x.self)}: discard 1 card.`, can, 1, false); for (const u of got) { P.hand.splice(P.hand.indexOf(u), 1); this.toTrash(u, x.p); this.thrown(u, x); this.say(`${this.sv(x.p, 'discards')} ${this.name(u)}.`, { t: 'discard', p: x.p }) } }
          else if (me) { this.toTrash(me.c.hp.pop()!.uid, x.p); this.say(`${this.name(x.self)} places 1 HP card in the trash.`, { t: 'damage', p: x.p, uid: x.self, n: 1 }); if (!me.c.hp.length) this.faint(x.self) }
          break
        }
        case 'sumPick': {
          const P = this.P(x.p)
          const zone = st.zone === 'hand' ? P.hand : P.brk
          const lv = (u: number) => this.def(u).lv
          // Jeff's ruling: the levels must add up to exactly the number. Each pick has to leave a way to get there.
          const reach = (ls: number[], t: number): boolean => t === 0 || (t > 0 && ls.some((l, i) => reach(ls.slice(i + 1), t - l)))
          const got: number[] = []
          let left = st.sum
          while (left > 0) {
            // Jeff's ruling 2026-12-15: Blackberry (BS2-011) is already in the break area from its cost, so it can count itself.
            const pool = zone.filter((u) => !got.includes(u) && this.fits(u, st.f))
            const can = pool.filter((u) => lv(u) <= left && reach(pool.filter((v) => v !== u).map(lv), left - lv(u)))
            if (!can.length) break
            const a = yield* this.choose(x.p, 'take', `${this.name(x.self)}: choose Cookies whose levels add up to exactly ${st.sum} (${left} to go).`, can, 1, false)
            got.push(a[0]); left -= lv(a[0])
          }
          if (left !== 0) { x.stop = true; break }
          for (const u of got) { zone.splice(zone.indexOf(u), 1); if (st.to === 'hand') this.toPrivate(u, x.p, 'hand'); else this.toBrk(u, x.p, x) }
          if (st.to === 'brk') this.checkBreak(x.p)
          break
        }
        case 'onPlaySwap': this.s.mods.push({ on: -1, k: 'onPlaySwap', n: 0, dur: 'turn', by: x.p, steps: st.steps, text: st.text }); break
      }
      return false
  }
  /** exec, part 10: true when the rest of the effect is not carried out. */
  private *exec10(st: Step, x: Ctx): Gen<boolean> {
      switch (st.k) {
        case 'unequip': {
          const worn = this.cookies(other(x.p)).filter((k) => k.equip && this.def(k.equip.uid).name.startsWith('Soul Jam'))
          // Official FAQ: Heart Stained With Lies can choose Light of Resolution itself; only the Cookie is protected.
          const got = yield* this.choose(x.p, 'target', `${this.name(x.self)}: choose an equipped Soul Jam. It becomes the top HP card of its Cookie.`, worn.map((k) => k.uid), 1, true)
          for (const u of got) { const k = this.find(u)!.c; const j = k.equip!.uid; k.hp.push({ uid: j, up: false }); k.equip = undefined; this.say(`${this.name(j)} is placed on top of ${this.name(u)}'s HP.`, { t: 'effect', uid: u }) }
          break
        }
        case 'selectLvAbove': {
          const want = (x.shown || []).map((u) => this.def(u).lv + st.by)
          x.sel = yield* this.choose(x.p, 'target', `${this.name(x.self)}: choose up to 1 of your opponent's Cookies.`, this.cookies(other(x.p)).filter((k) => want.includes(this.def(k.uid).lv) && !this.unpickable(k.uid, x.p)).map((k) => k.uid), 1, true)
          break
        }
        case 'win': throw new Over(x.p, `${this.name(x.self)}: ${this.sv(x.p, 'wins')} the game.`)
        case 'noop': break
        case 'setLv': for (const u of this.aim(st.t, x)) { this.s.mods.push({ on: u, k: 'lv', n: st.n, dur: 'turn', by: x.p }); this.say(`${this.name(u)} is LV.${st.n} this turn.`, { t: 'effect', p: x.p, uid: u }) } break
        case 'skillPrice': for (const u of this.aim(st.t, x)) { this.s.mods.push({ on: u, k: 'skillPrice', n: st.n, dur: 'oppTurn', by: x.p }); this.say(`Until the end of the next turn, ${this.name(u)} can use an [Activate] skill only by discarding ${st.n} cards.`, { t: 'mod', uid: u }) } break
        // Jeff's rulings 2026-12-06: in the borrowed effect "this Cookie" is the Shadow Milk Cookie that attacked, and the effect's own cost is still paid.
        case 'extraAtkFx': {
          const P = this.P(x.p)
          const got = yield* this.choose(x.p, 'take', `${this.name(x.self)}: reveal up to 1 ${st.name} from your Extra Deck and use its attack effect.`, P.extra.filter((u) => this.fits(u, { name: st.name }) && this.rl(u).attacks.some((a) => a.then.length)), 1, true)
          for (const u of got) {
            this.say(`${this.sv(x.p, 'reveals')} ${this.name(u)} from the Extra Deck.`, { t: 'reveal', p: x.p, uid: u })
            const at = this.rl(u).attacks.find((a) => a.then.length)!
            yield* this.exec(at.then, x)
          }
          break
        }
        case 'extraUse': {
          const P = this.P(x.p)
          // Official FAQ: with a matching card in the Extra Deck, one must be sent and one of its effects used.
          const got = yield* this.choose(x.p, 'take', `${this.name(x.self)}: place 1 ${st.name} from your Extra Deck into your trash.`, P.extra.filter((u) => this.fits(u, { name: st.name })), 1, false)
          for (const u of got) {
            P.extra.splice(P.extra.indexOf(u), 1)
            P.trash.push(u)
            this.say(`${this.sv(x.p, 'places')} ${this.name(u)} from the Extra Deck into the trash.`, { t: 'discard', p: x.p })
            const r = this.rl(u)
            const abs = [...r.onPlay.filter((ab) => !ab.from).map((ab) => ({ ab, label: 'On Play' })), ...r.skills.map((ab) => ({ ab, label: 'Activate' }))].filter((o) => this.canPay(o.ab.costs, x))
            if (!abs.length) continue
            let pickd = abs[0]
            if (abs.length > 1) { const a = yield { p: x.p, kind: 'mode', text: `${this.name(u)}: choose the effect to use.`, opts: abs.map((o) => ({ t: 'mode', label: `${o.label}: ${o.ab.text}` })), show: [u] }; this.modes = null; pickd = abs[a] }
            yield* this.pay(pickd.ab.costs, x)
            yield* this.exec(pickd.ab.steps, { ...x, sel: [] })
          }
          break
        }
      }
      return false
  }
  /** exec, part 11: true when the rest of the effect is not carried out. */
  private *exec11(st: Step, x: Ctx): Gen<boolean> {
      switch (st.k) {
        case 'extraPlay': {
          // Jeff's ruling: it can come into an empty battle area and does not use up the turn's Extra play.
          const P = this.P(x.p)
          const u = P.extra.find((v) => this.fits(v, { name: st.name }))
          if (u == null || !P.battle.some((k) => !k)) { x.sel = []; break }
          yield* this.playCookie(x.p, u, true, 'hand', undefined, true)
          x.sel = [u]
          break
        }
        case 'scry': {
          const P = this.P(st.opp ? other(x.p) : x.p)
          if (!P.deck.length) break
          const u = P.deck[P.deck.length - 1]
          const a = yield { p: x.p, kind: 'mode', text: `${this.name(x.self)}: the top card of ${st.opp ? "your opponent's" : 'your'} deck is ${this.name(u)}. Keep it on top or put it on the bottom?`, opts: [{ t: 'mode', label: 'Top of the deck', uid: u }, { t: 'mode', label: 'Bottom of the deck', uid: u }], show: [u] }
          this.modes = null
          if (a === 1 && P.deck.length > 1) { P.deck.pop(); P.deck.unshift(u) }
          break
        }
        case 'hpArrange':
          for (const u of this.aim(st.t, x)) {
            const c = this.find(u)!.c
            if (c.hp.length < 2) continue
            // The first card picked ends up on top (the next one to take damage).
            const order = yield* this.arrange(x.p, c.hp.map((h) => h.uid), `${this.name(u)}: choose the HP card that goes on top.`)
            c.hp = order.reverse().map((v) => c.hp.find((h) => h.uid === v)!)
          }
          break
        case 'supportKeep': {
          const P = this.P(x.p)
          if (P.support.length <= st.n) break
          const keep = yield* this.choose(x.p, 'take', `${this.name(x.self)}: choose ${st.n} cards to keep in your support area. The rest return to your hand.`, P.support.map((v) => v.uid), st.n, false)
          for (const v of P.support.filter((v) => !keep.includes(v.uid))) this.toPrivate(v.uid, x.p, 'hand')
          P.support = P.support.filter((v) => keep.includes(v.uid))
          break
        }
        case 'supportToHp': {
          const P = this.P(x.p)
          const f = st.t ? this.aim(st.t, x).map((u) => this.find(u))[0] : this.find(x.self)
          if (!f) break
          const got = yield* this.choose(x.p, 'take', `${this.name(x.self)}: place up to ${st.n} card from your support area on top of a Cookie's HP.`, P.support.filter((v) => this.fits(v.uid, st.f)).map((v) => v.uid), st.n, true)
          for (const u of got) { P.support.splice(P.support.findIndex((v) => v.uid === u), 1); f.c.hp.push({ uid: u, up: false }); this.say(`${this.name(f.c.uid)} gets ${this.name(u)} from the support area on top of its HP.`, { t: 'heal', p: x.p, uid: f.c.uid, n: 1 }) }
          break
        }
        case 'restSupport': {
          const P = this.P(x.p)
          const got = yield* this.choose(x.p, 'take', `${this.name(x.self)}: rest up to ${st.n} cards in your support area.`, P.support.filter((v) => !v.rested && this.fits(v.uid, st.f)).map((v) => v.uid), st.n, true)
          for (const u of got) P.support.find((v) => v.uid === u)!.rested = true
          if (got.length) this.say(`${this.sv(x.p, 'rests')} ${got.length} support card${got.length === 1 ? '' : 's'}.`, { t: 'support', p: x.p })
          x.count = got.length
          break
        }
        case 'oppTrashToBreak': {
          const o = other(x.p)
          const O = this.P(o)
          const got = yield* this.choose(x.p, 'take', `${this.name(x.self)}: choose up to ${st.n} Cookie in your opponent's trash to place in their break area.`, O.trash.filter((u) => this.fits(u, st.f)), st.n, true)
          for (const u of got) { O.trash.splice(O.trash.indexOf(u), 1); this.toBrk(u, o); this.say(`${this.name(u)} is placed in ${this.poss(o)} break area (LV.${this.breakLv(o)}).`, { t: 'faint', p: o, uid: u }); this.checkBreak(o) }
          break
        }
      }
      return false
  }
  /** exec, part 12: true when the rest of the effect is not carried out. */
  private *exec12(st: Step, x: Ctx): Gen<boolean> {
      switch (st.k) {
        // Official FAQ (Hollyberry BS9-017): only the Cookies in the battle area when the effect is used are covered.
        case 'ward': this.s.mods.push({ on: -1, k: st.what === 'fx' ? 'wardFx' : 'wardCap', n: st.n, min: st.min, f: st.f, dur: 'oppTurn', by: x.p, uids: st.what === 'cap' ? this.cookies(x.p).filter((k) => this.fits(k.uid, st.f)).map((k) => k.uid) : undefined }); break
        case 'revealBottom': {
          const P = this.P(x.p)
          if (!P.deck.length) { x.stop = true; break }
          const a = yield { p: x.p, kind: 'optional', text: `${this.name(x.self)}: reveal the bottom card of your deck?`, opts: [{ t: 'yes', label: 'Reveal', uid: x.self }, { t: 'no', label: 'Skip' }], show: [x.self] }
          this.offer = null
          if (a !== 0) { x.stop = true; break }
          const u = P.deck[0]
          this.bottomSeen[x.p] = u
          this.say(`${this.sv(x.p, 'reveals')} ${this.name(u)} from the bottom of the deck.`, { t: 'reveal', p: x.p, uid: u })
          if (!Match.forceIf && !this.fits(u, st.f)) { x.stop = true; break }
          if (st.play) {
            if (!this.canPay(st.play, x)) break
            const b = yield { p: x.p, kind: 'optional', text: `${this.name(x.self)}: pay to play ${this.name(u)}?`, opts: [{ t: 'yes', label: 'Play it', uid: u }, { t: 'no', label: 'Skip' }], show: [u] }
            if (b !== 0) break
            yield* this.pay(st.play, x)
            // Jeff's ruling 2026-12-06 (Ice Pop Cookie): no rule check in between. Even if the Cookie that paid was the only one in the battle area, the revealed Cookie simply comes into play.
            if (!P.battle.some((k) => !k) || P.deck[0] !== u) break
            P.deck.shift()
            P.hand.push(u)
            yield* this.playCookie(x.p, u, true, 'hand', undefined, true)
            break
          }
          P.deck.shift()
          P.hand.push(u)
          if (!P.deck.length) yield* this.refresh(x.p)
          yield* this.exec(st.steps, x)
          break
        }
        case 'oppSupport': {
          const O = this.P(other(x.p))
          const got = yield* this.choose(x.p, 'take', `${this.name(x.self)}: choose up to ${st.n} ${st.act === 'hand' ? '' : st.rested ? 'rested ' : 'active '}card in your opponent's support area.`, O.support.filter((v) => (st.act === 'hand' ? true : st.rested ? v.rested : !v.rested)).map((v) => v.uid), st.n, true)
          for (const u of got) {
            const i = O.support.findIndex((v) => v.uid === u)
            if (st.act === 'hand') { O.support.splice(i, 1); this.toPrivate(u, other(x.p), 'hand') }
            else if (st.act === 'rest') O.support[i].rested = true
            else { O.support.splice(i, 1); this.toTrash(u, other(x.p)); this.note(other(x.p), 'supTrashed') }
            this.say(st.act === 'hand' ? `${this.name(u)} returns from ${this.poss(other(x.p))} support area to their hand.` : st.act === 'rest' ? `${this.name(u)} in ${this.poss(other(x.p))} support area is rested.` : `${this.name(u)} goes from ${this.poss(other(x.p))} support area to the trash.`, { t: 'support', p: other(x.p), uid: u })
          }
          break
        }
        case 'recycle': {
          const P = this.P(x.p)
          const got = st.all ? [...P.trash] : yield* this.choose(x.p, 'take', `${this.name(x.self)}: choose up to ${st.n} cards in your trash to return to your deck.`, P.trash.filter((u) => this.fits(u, st.f)), st.n, true)
          for (const u of got) { P.trash.splice(P.trash.indexOf(u), 1); this.toPrivate(u, x.p, 'bottom') }
          if (st.to === 'shuffle' && got.length) this.shuffle(P.deck)
          if (got.length) this.say(st.all ? `${this.sv(x.p, 'returns')} the whole trash (${got.length} cards) to the deck and shuffles it.` : `${this.sv(x.p, 'returns')} ${got.map((u) => this.name(u)).join(', ')} from the trash to the ${st.to === 'shuffle' ? 'deck' : 'bottom of the deck'}.`, { t: 'recover', p: x.p })
          break
        }
      }
      return false
  }
  /** exec, part 13: true when the rest of the effect is not carried out. */
  private *exec13(st: Step, x: Ctx): Gen<boolean> {
      switch (st.k) {
        case 'cost': for (const u of this.aim(st.t, x)) this.s.mods.push({ on: u, k: 'cost', n: st.n, dur: st.dur, by: x.p, color: st.color, from: x.self }); break
        case 'oppRestSupport': {
          // "Your opponent rests": the opponent chooses which cards.
          const o = other(x.p)
          const got = yield* this.choose(o, 'discard', `${this.name(x.self)}: rest ${st.n} of your active support cards.`, this.P(o).support.filter((v) => !v.rested).map((v) => v.uid), st.n, false)
          for (const u of got) this.P(o).support.find((v) => v.uid === u)!.rested = true
          if (got.length) this.say(`${this.sv(o, 'rests')} ${got.length} support card${got.length === 1 ? '' : 's'}.`, { t: 'support', p: o })
          break
        }
        case 'activeSupport': {
          const P = this.P(x.p)
          const got = yield* this.choose(x.p, 'take', `${this.name(x.self)}: set ${st.upto ? 'up to ' : ''}${st.n} of your support cards as active.`, P.support.filter((v) => v.rested && (!st.f || this.fits(v.uid, st.f))).map((v) => v.uid), st.n, !!st.upto)
          for (const u of got) P.support.find((v) => v.uid === u)!.rested = false
          if (got.length) this.say(`${this.sv(x.p, 'sets')} ${got.length} support card${got.length === 1 ? '' : 's'} as active.`, { t: 'support', p: x.p })
          break
        }
        case 'oppSupportFreeze': {
          const O = this.P(other(x.p))
          const got = yield* this.choose(x.p, 'take', `${this.name(x.self)}: choose up to ${st.n} card in your opponent's support area. It stays as it is through their next Active Phase.`, O.support.map((v) => v.uid), st.n, true)
          for (const u of got) O.support.find((v) => v.uid === u)!.frozen = true
          for (const u of got) this.say(`${this.name(u)} in ${this.poss(other(x.p))} support area stays as it is through their next Active Phase.`, { t: 'support', p: other(x.p), uid: u })
          break
        }
        case 'handToHp': {
          const P = this.P(x.p)
          for (const u of this.aim(st.t, x)) {
            const got = yield* this.choose(x.p, 'take', `${this.name(x.self)}: place up to ${st.n} card from your hand on top of ${this.name(u)}'s HP.`, P.hand.filter((h) => !st.f || this.fits(h, st.f)), st.n, !st.must)
            const c = this.find(u)!.c
            for (const h of got) { P.hand.splice(P.hand.indexOf(h), 1); c.hp.push({ uid: h, up: !!st.up }) }
            if (got.length) this.say(`${this.name(u)} gets ${st.up ? got.map((h) => this.name(h)).join(', ') + ' face-up' : got.length === 1 ? 'a card' : `${got.length} cards`} from the hand on top of its HP.`, { t: 'heal', p: x.p, uid: u, n: got.length })
          }
          break
        }
        case 'hpToDeck':
          for (const u of this.aim(st.t, x)) {
            const f = this.find(u)!
            for (let i = 0; i < st.n && f.c.hp.length; i++) this.toPrivate(f.c.hp.pop()!.uid, f.p, 'bottom')
            this.say(`${this.name(u)} loses ${st.n} HP card${st.n === 1 ? '' : 's'} to the bottom of the deck.`, { t: 'damage', p: f.p, uid: u, n: st.n })
            if (!f.c.hp.length) this.faint(u)
          }
          break
        case 'splitDmg': {
          this.src = x.p
          let left = x.sel.filter((u) => this.find(u))
          let first = left[0]
          if (left.length > 1) {
            const a = yield { p: x.p, kind: 'order', text: `${this.name(x.self)}: choose the Cookie that takes ${st.a} damage. The other takes ${st.b}.`, opts: left.map((v) => ({ t: 'pick', label: this.name(v), uid: v })), show: left }
            first = left[a]
          }
          if (first != null) yield* this.hurt(first, st.a, ` from ${this.name(x.self)}`)
          left = left.filter((u) => u !== first && this.find(u))
          if (left.length) yield* this.hurt(left[0], st.b, ` from ${this.name(x.self)}`)
          break
        }
      }
      return false
  }
  /** exec, part 14: true when the rest of the effect is not carried out. */
  private *exec14(st: Step, x: Ctx): Gen<boolean> {
      switch (st.k) {
        case 'noFlip': for (const u of this.aim(st.t, x)) { this.s.mods.push({ on: u, k: 'noFlip', n: 0, dur: 'turn', by: x.p }); this.say(`The FLIP effects of ${this.name(u)}'s HP cards cannot be used this turn.`, { t: 'effect', p: x.p, uid: u }) } break
        case 'eitherMill': {
          const a = yield { p: x.p, kind: 'mode', text: `${this.name(x.self)}: whose deck?`, opts: [{ t: 'mode', label: 'Your deck' }, { t: 'mode', label: "Your opponent's deck" }] }
          this.modes = null
          const who = a === 0 ? x.p : other(x.p)
          const b = yield { p: x.p, kind: 'draw', text: `${this.name(x.self)}: place up to ${st.n} cards from the top of that deck in the trash.`, opts: [...Array(st.n + 1).keys()].reverse().map((k) => ({ t: 'n', label: k ? `Place ${k}` : 'Place none' })) }
          yield* this.mill(who, st.n - b)
          break
        }
        case 'oppBrkToTrash': {
          const o = other(x.p)
          const O = this.P(o)
          const got = yield* this.choose(x.p, 'take', `${this.name(x.self)}: choose ${st.n} Cookie in your opponent's break area to place in their trash.`, [...O.brk], st.n, false)
          x.shown = got
          for (const u of got) { O.brk.splice(O.brk.indexOf(u), 1); this.toTrash(u, o); this.say(`${this.name(u)} goes from ${this.poss(o)} break area to the trash (now LV.${this.breakLv(o)}).`, { t: 'recover', p: o, uid: u }) }
          break
        }
        case 'deckToSupport': {
          let n = st.n
          if (st.upto) {
            const a = yield { p: x.p, kind: 'draw', text: `${this.name(x.self)}: place up to ${st.n} from the top of your deck in your support area.`, opts: [...Array(st.n + 1).keys()].reverse().map((k) => ({ t: 'n', label: k ? `Place ${k}` : 'Place none' })) }
            n = st.n - a
          }
          for (let i = 0; i < n; i++) this.supIn(this.P(x.p), { uid: yield* this.takeTop(x.p), rested: st.rested })
          if (n) this.say(`${this.sv(x.p, 'places')} the top ${n === 1 ? 'card' : `${n} cards`} of the deck in the support area${st.rested ? ' as rested' : ''}.`, { t: 'support', p: x.p })
          break
        }
        case 'recover': {
          const P = this.P(x.p)
          const zone = st.from === 'trash' ? P.trash : P.brk
          const got = yield* this.choose(x.p, 'take', `${this.name(x.self)}: return up to ${st.n} to your hand.`, zone.filter((u) => this.fits(u, st.f) && !(st.notShown && (x.shown || []).includes(u))), st.n, !st.must)
          x.did = got.length > 0
          for (const u of got) { zone.splice(zone.indexOf(u), 1); P.hand.push(u) }
          if (got.length) this.say(`${this.sv(x.p, 'returns')} ${got.map((u) => this.name(u)).join(', ')} to hand.`, { t: 'recover', p: x.p })
          break
        }
      }
      return false
  }
  /** exec, part 15: true when the rest of the effect is not carried out. */
  private *exec15(st: Step, x: Ctx): Gen<boolean> {
      switch (st.k) {
        case 'revive': {
          const P = this.P(x.p)
          x.did = false
          const played: number[] = []
          for (let i = 0; i < st.n; i++) {
            if (!P.battle.some((k) => !k)) break
            // Official FAQ: with no Cookie in the battle area, a Cookie can only be played from the hand.
            // Not when the battle area was emptied by this effect's own cost: the effect box is finished first.
            if (st.from !== 'hand' && !this.cookies(x.p).length && !x.began) break
            const pool0 = st.from === 'trash' ? P.trash.filter((u) => this.fits(u, st.f)) : st.from === 'brk' ? P.brk.filter((u) => this.fits(u, st.f)) : st.from === 'hand' ? this.startable(x.p).filter((u) => this.fits(u, st.f)) : P.support.filter((v) => this.fits(v.uid, st.f)).map((v) => v.uid)
            const pool = st.notShown ? pool0.filter((u) => !(x.shown || []).includes(u)) : st.diffShown ? pool0.filter((u) => !(x.shown || []).some((v) => this.def(v).no === this.def(u).no)) : pool0
            const got = yield* this.choose(x.p, 'take', `${this.name(x.self)}: play up to 1 Cookie from your ${st.from === 'trash' ? 'trash' : st.from === 'brk' ? 'break area' : st.from === 'hand' ? 'hand' : 'support area'}.`, pool, 1, true)
            if (!got.length) break
            x.did = true
            played.push(got[0])
            if (st.from === 'hand') { yield* this.playCookie(x.p, got[0], true, 'hand', undefined, true); continue }
            if (st.from === 'trash') P.trash.splice(P.trash.indexOf(got[0]), 1)
            else if (st.from === 'brk') P.brk.splice(P.brk.indexOf(got[0]), 1)
            else P.support.splice(P.support.findIndex((v) => v.uid === got[0]), 1)
            P.hand.push(got[0])
            yield* this.playCookie(x.p, got[0], true, st.from, undefined, true)
            if (st.setHp != null) { const k = this.find(got[0])?.c; if (k) { while (k.hp.length > st.setHp) this.toTrash(k.hp.pop()!.uid, x.p); if (k.hp.length < st.setHp) yield* this.addHp(k, x.p, st.setHp - k.hp.length) } }
          }
          if (!st.notShown && !st.diffShown) x.shown = played
          // "Then, that Cookie gains +1 HP": the Cookie just played is the one meant.
          x.sel = played.filter((u) => this.find(u))
          break
        }
        case 'handToSupport': {
          const P = this.P(x.p)
          const cap = st.byCount ? x.count || 0 : st.n
          const got = yield* this.choose(x.p, 'take', `${this.name(x.self)}: place up to ${st.n} from your hand in your support area.`, P.hand.filter((u) => !st.f || this.fits(u, st.f)), cap, !st.must)
          for (const u of got) { P.hand.splice(P.hand.indexOf(u), 1); this.supIn(P, { uid: u, rested: st.rested }); this.say(`${this.sv(x.p, 'places')} ${this.name(u)} from the hand in the support area${st.rested ? ' as rested' : ''}.`, { t: 'support', p: x.p, uid: u }) }
          break
        }
        case 'millBoth': for (const p of [this.s.active, other(this.s.active)]) yield* this.mill(p, st.n); break
        case 'oppMill': {
          let n = st.n
          if (st.upto) {
            const a = yield { p: x.p, kind: 'draw', text: `${this.name(x.self)}: place up to ${st.n} cards from the top of your opponent's deck in the trash.`, opts: [...Array(st.n + 1).keys()].reverse().map((k) => ({ t: 'n', label: k ? `Place ${k}` : 'Place none' })) }
            n = st.n - a
          }
          yield* this.mill(other(x.p), n)
          break
        }
        case 'choose': {
          this.modes = st.options
          const a = yield { p: x.p, kind: 'mode', text: `${this.name(x.self)}: choose one.`, opts: st.labels.map((l) => ({ t: 'mode', label: l })) }
          yield* this.exec(st.options[a], x)
          break
        }
      }
      return false
  }
  /** exec, part 16: true when the rest of the effect is not carried out. */
  private *exec16(st: Step, x: Ctx): Gen<boolean> {
      switch (st.k) {
        case 'equip': {
          const P = this.P(x.p)
          const can = this.equipTargets(st.f, x)
          const got = yield* this.choose(x.p, 'target', `${this.name(x.self)}: choose the Cookie to equip it to.`, can, 1, false)
          if (!got.length) { x.stop = true; break }
          // The card comes from the trash (an Item that was just used) or from the battle area (a Cookie equipping itself).
          const i = P.trash.lastIndexOf(x.self)
          if (i >= 0) P.trash.splice(i, 1)
          else if (!this.leave(x.self)) { x.stop = true; break }
          const f = this.find(got[0])!
          f.c.equip = { uid: x.self, owner: x.p, grant: st.grant }
          this.say(`${this.name(x.self)} is equipped to ${this.name(got[0])}.`, { t: 'equip', p: x.p, uid: got[0] })
          if (st.grant.hp) { yield* this.addHp(f.c, f.p, st.grant.hp, true); this.say(`${this.name(got[0])} gains +${st.grant.hp} HP.`, { t: 'heal', p: f.p, uid: got[0], n: st.grant.hp }) }
          break
        }
        case 'floor': for (const u of this.aim(st.t, x)) this.s.mods.push({ on: u, k: 'floor', n: 0, dur: 'battle', by: x.p }); break
        case 'handToDeckTop': {
          const P = this.P(x.p)
          const got = yield* this.choose(x.p, 'discard', `Place ${st.n} card from your hand on the top of your deck.`, [...P.hand], st.n, false)
          for (const u of got) {
            let top = true
            if (st.either) { top = (yield { p: x.p, kind: 'mode', text: `${this.name(u)}: top or bottom of your deck?`, opts: [{ t: 'mode', label: 'Top of the deck' }, { t: 'mode', label: 'Bottom of the deck' }] }) === 0; this.modes = null }
            P.hand.splice(P.hand.indexOf(u), 1)
            if (top) P.deck.push(u); else { P.deck.unshift(u); this.bottomSeen[x.p] = u }
            this.say(`${this.sv(x.p, 'places')} a card from the hand on the ${top ? 'top' : 'bottom'} of the deck.`, { t: 'bounce', p: x.p })
          }
          break
        }
        case 'trashToSupport': {
          const P = this.P(x.p)
          const got = yield* this.choose(x.p, 'take', `${this.name(x.self)}: place up to ${st.n} from your trash in your support area.`, P.trash.filter((u) => this.fits(u, st.f)), st.n, !st.must)
          for (const u of got) { P.trash.splice(P.trash.indexOf(u), 1); this.supIn(P, { uid: u, rested: st.rested }); this.say(`${this.sv(x.p, 'places')} ${this.name(u)} from the trash in the support area${st.rested ? ' as rested' : ''}.`, { t: 'support', p: x.p, uid: u }) }
          break
        }
        case 'banTurn': this.s.seen.noBlock[other(x.p)] = true; this.say(`${this.sv(other(x.p), 'cannot')} use Blocker for the rest of this turn.`, { t: 'effect', p: x.p }); break
        case 'ban': if (this.fight) (this.fight.ban ??= []).push(st.what); break
        case 'reveal': {
          const P = this.P(x.p)
          if (!P.deck.length) break
          const top = P.deck[P.deck.length - 1]
          this.say(`${this.sv(x.p, 'reveals')} ${this.name(top)} from the top of the deck.`, { t: 'reveal', p: x.p, uid: top })
          if (Match.forceIf || this.fits(top, st.f)) yield* this.exec(st.steps, x)
          else x.sel = []
          break
        }
        case 'reorderTop': {
          // Official FAQ: with fewer cards than asked for, use what is there, without a Refresh.
          const P = this.P(x.p)
          const seen = P.deck.splice(Math.max(0, P.deck.length - st.n))
          const order = yield* this.arrange(x.p, seen, 'Choose the card that goes on top of your deck.')
          P.deck.push(...order.reverse())
          break
        }
      }
      return false
  }
  /** exec, part 17: true when the rest of the effect is not carried out. */
  private *exec17(st: Step, x: Ctx): Gen<boolean> {
      switch (st.k) {
        case 'dig': {
          const P = this.P(x.p)
          x.viewed = P.deck.splice(Math.max(0, P.deck.length - st.n))
          const got = yield* this.choose(x.p, 'take', `${this.name(x.self)}: choose up to ${st.take} of the cards you looked at.`, x.viewed.filter((u) => this.fits(u, st.f)), st.take, true)
          x.viewed = x.viewed.filter((u) => !got.includes(u))
          for (const u of got) {
            if (st.to === 'hand') P.hand.push(u)
            else if (st.to === 'support') { this.supIn(P, { uid: u, rested: true }); this.say(`${this.sv(x.p, 'places')} ${this.name(u)} from the cards looked at in the support area as rested.`, { t: 'support', p: x.p, uid: u }) }
            else if (P.battle.some((k) => !k) && (this.cookies(x.p).length || x.began)) {
              // Official FAQ: with no Cookie in the battle area, a Cookie can only be played from the hand.
              P.hand.push(u)
              yield* this.playCookie(x.p, u, true, 'hand', undefined, true)
              const k = this.find(u)?.c
              if (k && st.plusHp) yield* this.addHp(k, x.p, st.plusHp, true)
            } else x.viewed.push(u)
          }
          if (got.length && st.to === 'hand') this.say(`${this.sv(x.p, 'reveals')} ${got.map((u) => this.name(u)).join(', ')} and adds ${got.length === 1 ? 'it' : 'them'} to hand.`, { t: 'reveal', p: x.p })
          break
        }
        case 'digRest': {
          const P = this.P(x.p)
          const rest = x.viewed ?? []
          x.viewed = []
          if (st.to === 'trash') { for (const u of rest) this.toTrash(u, x.p); if (rest.length) this.say(`The other cards looked at go to the trash: ${rest.map((u) => this.name(u)).join(', ')}.`, { t: 'trashed', p: x.p }) }
          // "at the bottom of your deck in any order": the player chooses the order (deck[0] is the very bottom). Found 2026-12-09 (Ash Salt Cookie ST11-009,
          // Captain Caviar Cookie ST4-013): the cards went under the deck as they were seen, with no choice.
          else if (st.to === 'bottom') P.deck.unshift(...(yield* this.arrange(x.p, rest, 'Choose the card that goes to the very bottom of your deck.')))
          else P.deck.push(...(yield* this.arrange(x.p, rest, 'Choose the card that goes on top of your deck.')).reverse())
          if (!P.deck.length) yield* this.refresh(x.p)
          break
        }
        case 'drawTo': { const n = (st.oppHand ? this.P(other(x.p)).hand.length : st.n) - this.P(x.p).hand.length; if (n > 0) yield* this.draw(x.p, n); break }
        case 'toDeckBottom': for (const u of this.aim(st.t, x)) { const f = this.leave(u); if (f) this.toBottom(u, f.p) } break
        case 'bothSupportTrash':
          for (const p of [this.s.active, other(this.s.active)]) {
            const S = this.P(p)
            const got = yield* this.choose(p, 'discard', `Place ${st.n} card from your support area in the trash.`, S.support.map((v) => v.uid), st.n, false)
            for (const u of got) { S.support.splice(S.support.findIndex((v) => v.uid === u), 1); this.toTrash(u, p); this.note(p, 'supTrashed'); this.say(`${this.sv(p, 'places')} ${this.name(u)} from the support area in the trash.`, { t: 'effect', p, uid: u }) }
          }
          break
        case 'toSupport': for (const u of this.aim(st.t, x)) { const f = this.leave(u); if (f) { this.supIn(this.P(f.p), { uid: u, rested: st.rested }); this.say(`${this.name(u)} is placed in ${this.poss(f.p)} support area${st.rested ? ' as rested' : ''}.`, { t: 'support', p: f.p, uid: u }) } } break
      }
      return false
  }
  /** exec, part 18: true when the rest of the effect is not carried out. */
  private *exec18(st: Step, x: Ctx): Gen<boolean> {
      switch (st.k) {
        case 'selfToSupport': {
          const P = this.P(x.p)
          const i = P.trash.lastIndexOf(x.self)
          if (i >= 0) { P.trash.splice(i, 1); this.supIn(P, { uid: x.self, rested: st.rested }); this.say(`${this.name(x.self)} is placed in the support area${st.rested ? ' as rested' : ''}.`, { t: 'support', p: x.p, uid: x.self }) }
          // A Cookie in the battle area that moves itself (Pudding à la Mode Cookie, Matcha Cookie): its HP cards go to the trash.
          else if (this.find(x.self) && this.canMove(x.self, x.p) && this.leave(x.self)) { this.supIn(P, { uid: x.self, rested: st.rested }); this.say(`${this.name(x.self)} is placed in the support area${st.rested ? ' as rested' : ''}.`, { t: 'support', p: x.p, uid: x.self }) }
          break
        }
        case 'hpToHand':
          for (const u of this.aim(st.t, x)) {
            const f = this.find(u)!
            let n = st.n
            // "Up to N" with N above 1 (Miniature Dragon Boat BS3-020): the player picks how many.
            const most = Math.min(n, f.c.hp.length)
            if (st.upto && most > 1) { const a = yield { p: x.p, kind: 'draw', text: `${this.name(x.self)}: return up to ${most} HP cards of ${this.name(u)} to your hand.`, opts: [...Array(most + 1).keys()].reverse().map((k) => ({ t: 'n', label: k ? `Return ${k}` : 'Return none' })), show: [u] }; n = most - a }
            else if (st.upto) { const a = yield { p: x.p, kind: 'optional', text: `${this.name(x.self)}: return the top HP card of ${this.name(u)} to your hand?`, opts: [{ t: 'yes', label: 'Return it', uid: u }, { t: 'no', label: 'Skip' }], show: [u] }; if (a !== 0) n = 0 }
            let back = 0
            for (let i = 0; i < n && f.c.hp.length; i++) { this.toPrivate(f.c.hp.pop()!.uid, f.p, 'hand'); back++ }
            if (back) this.say(`${this.name(u)} returns ${back === 1 ? 'its top HP card' : `${back} HP cards`} to ${this.poss(f.p)} hand.`, { t: 'effect', p: f.p, uid: u })
            if (!f.c.hp.length) this.faint(u)
          }
          break
        case 'brkToTrash': {
          const P = this.P(x.p)
          const got = yield* this.choose(x.p, 'take', `${this.name(x.self)}: place up to ${st.n} from your break area in your trash.`, P.brk.filter((u) => this.fits(u, st.f) && (!st.sameLvShown || (!(x.shown || []).includes(u) && (x.shown || []).some((v) => this.def(v).lv === this.def(u).lv)))), st.n, true)
          for (const u of got) { P.brk.splice(P.brk.indexOf(u), 1); this.toTrash(u, x.p) }
          if (got.length) this.say(`${got.map((u) => this.name(u)).join(', ')} leaves ${this.poss(x.p)} break area (now LV.${this.breakLv(x.p)}).`, { t: 'recover', p: x.p })
          break
        }
        case 'freeze': for (const u of this.aim(st.t, x)) { const c = this.find(u)!.c; c.frozen = true; c.thaw = st.unless; this.say(`${this.name(u)} is not set as active in ${this.poss(this.find(u)!.p)} next Active Phase.`, { t: 'effect', p: x.p, uid: u }) } break
        case 'topOrBottom': {
          const a = yield { p: x.p, kind: 'mode', text: `${this.name(x.self)}: top or bottom of your deck?`, opts: [{ t: 'mode', label: 'Top of the deck' }, { t: 'mode', label: 'Bottom of the deck' }] }
          this.modes = null
          for (const u of this.aim(st.t, x)) { const f = this.leave(u); if (f) { if (a === 0) { this.toPrivate(u, f.p, 'top'); this.note(f.p, 'decked'); this.say(`${this.name(u)} is placed on the top of ${this.poss(f.p)} deck.`, { t: 'bounce', p: f.p, uid: u }) } else this.toBottom(u, f.p) } }
          break
        }
      }
      return false
  }
  /** exec, part 19: true when the rest of the effect is not carried out. */
  private *exec19(st: Step, x: Ctx): Gen<boolean> {
      switch (st.k) {
        case 'redirect': {
          if (!this.fight) break
          const can = this.cookies(x.p).map((c) => c.uid).filter((u) => u !== this.fight!.target)
          const got = yield* this.choose(x.p, 'target', 'Choose the Cookie that takes the attack instead.', can, 1, false)
          if (got.length) { this.fight.target = got[0]; this.say(`The attack is redirected to ${this.name(got[0])}.`, { t: 'block', p: x.p, uid: got[0] }) }
          break
        }
        case 'toBreak': for (const u of this.aim(st.t, x)) { const f = this.leave(u); if (f) { this.toBrk(u, f.p, x); this.say(`${this.name(u)} is placed in ${this.poss(f.p)} break area (LV.${this.breakLv(f.p)}).`, { t: 'faint', p: f.p, uid: u }); this.checkBreak(f.p) } } break
        case 'toDeckTop': for (const u of this.aim(st.t, x)) { const f = this.leave(u); if (f) { this.toPrivate(u, f.p, 'top'); this.note(f.p, 'decked'); this.say(`${this.name(u)} is placed on the top of ${this.poss(f.p)} deck.`, { t: 'bounce', p: f.p, uid: u }) } } break
        case 'supportOut': {
          const P = this.P(x.p)
          const got = yield* this.choose(x.p, 'discard', st.to === 'hand' ? `Return ${st.n} support card to your hand.` : `Place ${st.n} support card in the trash.`, P.support.filter((v) => !st.f || this.fits(v.uid, st.f)).map((v) => v.uid), st.n, !!st.upto)
          x.count = got.length
          x.did = got.length >= st.n
          if (got.length < st.n && !st.upto) x.stop = true
          for (const u of got) { P.support.splice(P.support.findIndex((v) => v.uid === u), 1); if (st.to === 'hand') P.hand.push(u); else { this.toTrash(u, x.p); this.note(x.p, 'supTrashed') } }
          if (got.length) this.say(st.to === 'hand' ? `${this.sv(x.p, 'returns')} ${got.map((u) => this.name(u)).join(', ')} from the support area to the hand.` : `${this.sv(x.p, 'places')} ${got.map((u) => this.name(u)).join(', ')} from the support area in the trash.`, { t: st.to === 'hand' ? 'bounce' : 'trashed', p: x.p })
          break
        }
        case 'oppRandomDiscard': {
          const O = this.P(other(x.p))
          for (let i = 0; i < st.n && O.hand.length; i++) { const u = O.hand.splice(Math.floor(this.rand() * O.hand.length), 1)[0]; this.toTrash(u, other(x.p)); this.note(x.p, 'oppDisc'); this.say(`${this.name(u)} is placed in the trash from ${this.poss(other(x.p))} hand.`, { t: 'discard', p: other(x.p), uid: u }) }
          break
        }
        case 'flipToHand': {
          const P = this.P(x.p)
          const i = P.trash.lastIndexOf(x.self)
          if (i >= 0) { P.trash.splice(i, 1); P.hand.push(x.self) }
          break
        }
      }
      return false
  }
  private *use(ab: Ability, x: Ctx, what: string): Gen {
    x.began = x.began || this.cookies(x.p).length > 0
    yield* this.pay(ab.costs, x)
    this.say(`${this.sv(x.p, 'uses')} ${what}.`, { t: 'effect', p: x.p, uid: x.self })
    yield* this.exec(ab.steps, x)
  }
  /** 3-5: put a Cookie from hand into an empty slot with HP from the deck, then its On Play effects. */
  private *playCookie(p: Side, uid: number, onPlay = true, from: 'hand' | 'trash' | 'support' | 'brk' = 'hand', hpCards?: number, byFx = false): Gen {
    const P = this.P(p)
    if (P.hand.includes(uid)) P.hand.splice(P.hand.indexOf(uid), 1)
    else if (P.extra.includes(uid)) P.extra.splice(P.extra.indexOf(uid), 1)
    const c: Cookie = { uid, rested: false, hp: [], once: [], from, at: this.s.turn, ...(byFx ? { fxAt: this.s.turn } : {}) }
    if (from !== 'hand') { this.note(p, `from:${from}`); this.note(p, `from:${from}:${this.def(uid).lv}`) }
    P.battle[P.battle.findIndex((k) => !k)] = c
    yield* this.addHp(c, p, hpCards ?? this.def(uid).hp)
    this.say(`${this.sv(p, 'plays')} ${this.name(uid)} (LV.${this.def(uid).lv}, ${c.hp.length} HP).`, { t: 'play', p, uid })
    if (!onPlay) return
    // Official FAQ (Dumpling Censer BS11-047 and others): with two such effects, the one used most recently applies.
    const swap = [...this.s.mods].reverse().find((m) => m.k === 'onPlaySwap' && m.by === other(p))
    if (swap && this.rl(uid).onPlay.some((ab) => !ab.from)) {
      // The Cookie's own On Play is replaced for this turn by a fixed effect that costs 1 energy of any color.
      const sx: Ctx = { p, self: uid, sel: [] }
      const costs: Cost[] = [{ k: 'energy', c: 'N' }]
      if (this.canPay(costs, sx)) {
        this.offer = { costs, steps: swap.steps! }
        const a = yield { p, kind: 'optional', text: `${this.name(uid)}: its On Play is now "${swap.text}". Pay 1 energy to use it?`, opts: [{ t: 'yes', label: 'Pay', uid }, { t: 'no', label: 'Skip' }], show: [uid] }
        if (a === 0) { yield* this.pay(costs, sx); yield* this.exec(swap.steps!, sx) }
      }
      return
    }
    // "Cannot activate [On Play]" (Wildberry BS11-015, Pom-pom Dough BS11-112) stops only [On Play] skills, not "if this Cookie was played from your trash" (Dark Cacao BS11-087, a mandatory skill per the official FAQ).
    const noOn = this.s.mods.some((m) => m.k === 'noOnPlay' && m.by === other(p) && this.def(uid).lv >= m.n)
    if (noOn && this.rl(uid).onPlay.some((ab) => !ab.from)) this.say(`${this.name(uid)}'s On Play cannot be used this turn.`, { t: 'mod', uid })
    for (const ab of this.rl(uid).onPlay) {
      if (noOn && !ab.from) continue
      const x: Ctx = { p, self: uid, sel: [] }
      if (!this.find(uid) || !this.canPay(ab.costs, x) || (ab.yourTurn && this.s.active !== p) || (ab.from && ab.from !== from)) continue
      if (ab.costs.length || ab.may) {
        this.offer = { costs: ab.costs, steps: ab.steps }
        const a = yield { p, kind: 'optional', text: `${this.name(uid)}: use its On Play effect? ${ab.text}`, opts: [{ t: 'yes', label: 'Use', uid }, { t: 'no', label: 'Skip' }], show: [uid] }
        if (a !== 0) continue
      }
      yield* this.use(ab, x, `the On Play effect of ${this.name(uid)}`)
    }
  }
  /** Cookies in hand that can simply be played: not Special Play Cookies (4-10-1-1). */
  private startable(p: Side) { return this.P(p).hand.filter((u) => isCookie(this.def(u)) && !this.rl(u).special) }
  /**
   * 9-6: after anything that made Cookies leave, resolve the waiting "when this Cookie faints" effects
   * (turn player first), then each player may play a new Cookie from hand for each one that left.
   * 9-2-1-2: a player with no Cookie in the battle area and none in hand to play loses.
   */
  /** Cards discarded by a named Cookie's cost or effect, waiting for their own effect (Chess Piece Cookies). Jeff's ruling: a discard paid as a cost counts. */
  private thrownFx: { p: Side; uid: number }[] = []
  /** The card whose effect or attack is being carried out, for "fainted from this Cookie's attack or effect". */
  private cause: number | null = null
  /** Effects set off by something that just happened, waiting for the current effect to finish. */
  private queued: { p: Side; self: number; steps: Step[]; once?: string }[] = []
  private thrown(uid: number, x: Ctx) {
    // BS13 Blue: "discarded cards from your hand by your Cookie's effect". A discard paid as a cost counts too (Jeff's ruling for the Chess Piece Cookies).
    const src = this.def(x.self)
    if (this.own(uid) === x.p && src && (isCookie(src) || isExtra(src))) this.note(x.p, 'discFx')
    const d = this.rl(uid).onDiscardBy
    if (d && this.own(uid) === x.p && this.def(x.self)?.name === d.name) this.thrownFx.push({ p: x.p, uid })
  }
  private *settle(): Gen {
    this.home()
    while (this.thrownFx.length) {
      const t = this.thrownFx.shift()!
      this.say(`${this.name(t.uid)} was discarded and its effect happens.`, { t: 'flip', p: t.p, uid: t.uid })
      yield* this.exec(this.rl(t.uid).onDiscardBy!.steps, { p: t.p, self: t.uid, sel: [] })
    }
    while (this.queued.length) {
      const q = this.queued.shift()!
      const k = this.find(q.self)?.c
      if (q.once && (!k || k.once.includes(q.once))) continue
      const x: Ctx = { p: q.p, self: q.self, sel: [] }
      yield* this.exec(q.steps, x)
      if (q.once && k && x.did) k.once.push(q.once)
    }
    for (let guard = 0; guard < 40; guard++) {
      const order = [this.s.active, other(this.s.active)]
      let next = order.map((p) => this.pendingFaint.find((f) => f.p === p)).find(Boolean)
      if (next) {
        // A player with several "when this Cookie faints" effects waiting chooses their order.
        const mine = this.pendingFaint.filter((f) => f.p === next!.p)
        if (mine.length > 1) {
          const a = yield { p: next.p, kind: 'order', text: 'Several of your Cookies fainted. Choose whose effect goes first.', opts: mine.map((f) => ({ t: 'pick', label: this.name(f.uid), uid: f.uid })), show: mine.map((f) => f.uid) }
          next = mine[a]
        }
        this.pendingFaint.splice(this.pendingFaint.indexOf(next), 1)
        for (const ab of next.trashed ? this.rl(next.uid).onTrashed : this.rl(next.uid).onFaint) {
          // Official FAQ (Twizzly Gummy Cookie BS6-101): a Cookie that was the only one in the battle area can still play a Cookie from the trash with its "when this Cookie faints" effect.
          const x: Ctx = { p: next.p, self: next.uid, sel: [], began: true }
          if (!this.canPay(ab.costs, x) || (ab.yourTurn && this.s.active !== next.p)) continue
          if (ab.costs.length || ab.may) {
            this.offer = { costs: ab.costs, steps: ab.steps }
            const a = yield { p: next.p, kind: 'optional', text: `${this.name(next.uid)} fainted. Use its effect? ${ab.text}`, opts: [{ t: 'yes', label: 'Use', uid: next.uid }, { t: 'no', label: 'Skip' }], show: [next.uid] }
            if (a !== 0) continue
          }
          yield* this.use(ab, x, `the effect of ${this.name(next.uid)}`)
        }
        continue
      }
      const p = order.find((q) => this.P(q).owed > 0)
      if (p == null) break
      const P = this.P(p)
      P.owed--
      const can = this.startable(p)
      const empty = !this.cookies(p).length
      if (!can.length || !P.battle.some((k) => !k)) {
        if (empty && !can.length && !this.rescue(p)) throw new Over(other(p), `${this.sv(p, 'has')} no Cookie in the battle area and none in hand to play.`)
        continue
      }
      const opts: Opt[] = can.map((u) => ({ t: 'pick', label: `Play ${this.name(u)}`, uid: u }))
      if (!empty) opts.push({ t: 'none', label: 'Do not play a Cookie' })
      const a = yield { p, kind: 'replace', text: 'One of your Cookies left the battle area. You may play a new Cookie from your hand.', opts, show: can }
      if (opts[a].t === 'pick') yield* this.playCookie(p, can[a])
    }
    for (const p of [0, 1] as Side[]) this.P(p).owed = 0
    for (const p of [this.s.active, other(this.s.active)]) {
      if (!this.cookies(p).length && !this.startable(p).length && !this.rescue(p)) throw new Over(other(p), `${this.sv(p, 'has')} no Cookie in the battle area and none in hand to play.`)
    }
  }
  /** Golden Cheese Colosseum: a Trap that plays a Cookie once one faints in this battle is still waiting, so the empty battle area is not a loss yet. */
  private rescue(p: Side) { return !!this.fight?.after?.some((w) => w.p === p && this.s.faintLog.slice(w.from).some((e) => e.p === w.p && this.fits(e.uid, w.f))) }

  // ---------- the match ----------
  private *run(): Gen {
    const s = this.s
    const sb = this.setup.board
    if (sb) {
      // Sandbox: no coin toss and no opening hands. The turn and the player are the ones the board says.
      const active: Side = Number(sb.at.active) === 1 ? 1 : 0
      const turn = Math.max(1, Math.floor(Number(sb.at.turn) || 1))
      s.active = active
      s.first = turn % 2 === 1 ? active : other(active)
      s.turn = turn - 1
      this.say(`Sandbox: the match starts from a board set up by hand.`, { t: 'note' })
      let skip = sb.at.start === 'main'
      for (;;) {
        s.turn++
        yield* this.turn(s.active, skip)
        skip = false
        s.active = other(s.active)
      }
    }
    s.first = this.setup.fixed ?? (this.rand() < 0.5 ? 0 : 1)
    // The coin toss (5-2-1-2): the winner decides who goes first. Older saved games were made without it and keep the old start.
    if (this.setup.rps && this.setup.fixed == null) {
      const { winner: won, rounds } = yield* rockPaperScissors(this.setup.names, 'who goes first', (text, w) => this.say(text, w == null ? { t: 'note' } : { t: 'rps', p: w }))
      const a = yield { p: won, kind: 'toss', text: `${wonLine(this.setup.names, won)} Go first or second?`, opts: [{ t: 'first', label: 'Go first' }, { t: 'second', label: 'Go second' }], rps: rounds }
      s.first = a === 0 ? won : other(won)
      this.say(`${this.sv(won, 'chooses')} to go ${a === 0 ? 'first' : 'second'}.`, { t: 'note', p: won })
    } else if (this.setup.toss && this.setup.fixed == null) {
      const won = s.first
      this.say(`${this.sv(won, 'wins')} the coin toss.`, { t: 'toss', p: won })
      const a = yield { p: won, kind: 'toss', text: `${won === 0 ? 'You' : this.setup.names[won]} won the coin toss. Go first or second?`, opts: [{ t: 'first', label: 'Go first' }, { t: 'second', label: 'Go second' }] }
      s.first = a === 0 ? won : other(won)
      this.say(`${this.sv(won, 'chooses')} to go ${a === 0 ? 'first' : 'second'}.`, { t: 'note', p: won })
    }
    if (this.setup.fixed == null) for (const p of [0, 1] as Side[]) this.shuffle(this.P(p).deck)
    const order = [s.first, other(s.first)]
    // 5-2-1-5: six cards each, one optional redraw; a hand with no Cookie to start with must be redrawn.
    for (const p of order) {
      const P = this.P(p)
      yield* this.draw(p, 6)
      let redraws = 0
      for (let i = 0; i < 6; i++) {
        const none = !this.startable(p).length
        if (!none && redraws > 0) break
        if (!none) {
          const a = yield { p, kind: 'mulligan', text: 'Keep this hand, or shuffle it back and draw six new cards?', opts: [{ t: 'keep', label: 'Keep' }, { t: 'redraw', label: 'Redraw' }], show: [...P.hand] }
          if (a === 0) break
        }
        P.deck.push(...P.hand.splice(0))
        this.shuffle(P.deck)
        yield* this.draw(p, 6)
        redraws++
        this.say(`${this.sv(p, 'redraws')}${none ? ' (no Cookie to start with)' : ''}.`, { t: 'mulligan', p })
        if (redraws >= 2) yield* this.draw(other(p), 1)
      }
      if (!this.startable(p).length) throw new Over(other(p), `${this.nm(p)} could not draw a Cookie to start with.`)
    }
    const start: number[] = []
    for (const p of order) {
      const can = this.startable(p)
      const a = can.length === 1 ? 0 : yield { p, kind: 'start', text: 'Choose your first Cookie. It starts face down.', opts: can.map((u) => ({ t: 'pick', label: this.name(u), uid: u })), show: can }
      start[p] = can[a]
    }
    // 5-2-1-6: both are turned up and get their HP. This does not count as playing them.
    for (const p of order) yield* this.playCookie(p, start[p], false)
    s.active = s.first
    yield* this.loop()
  }
  /** The rest of a turn from the middle of its Main Phase, then turn after turn. */
  private *resume(p: Side): Gen {
    yield* this.mainPhase(p)
    this.s.active = other(this.s.active)
    yield* this.loop()
  }
  /** Turn after turn, from the start of one. */
  private *loop(): Gen {
    const s = this.s
    for (;;) {
      if (this.marks && 'at' in this.rand) {
        this.mark = this.still()
      }
      s.turn++
      yield* this.turn(s.active)
      s.active = other(s.active)
    }
  }
  /** One player's turn. `skip` (sandbox only) starts it at the Main Phase, as the board was set up. */
  private *turn(p: Side, skip = false): Gen {
    const s = this.s
    const P = this.P(p)
    this.say(`Turn ${s.turn}: ${this.nm(p)}.`, { t: 'turn', p })
    s.seen = { fainted: [0, 0], healed: [false, false], arenaBroke: [false, false], noBlock: [false, false], n: [{}, {}] }
    // 6-2 Active Phase
    P.extraPlayed = false
    if (!skip) {
    for (const c of this.cookies(p)) {
      c.once = []
      if (this.rl(c.uid).statics.some((st) => st.k === 'noUntap' && this.holds(st.c, { p, self: c.uid, sel: [] }))) { c.frozen = false; continue }
      if (!c.frozen) { c.rested = false; continue }
      // Frozen: it stays rested through this Active Phase. Some freezes can be bought off by discarding.
      c.frozen = false
      const price = c.thaw
      c.thaw = undefined
      if (price && c.rested && P.hand.length >= price) {
        const a = yield { p, kind: 'optional', text: `${this.name(c.uid)} stays rested this turn unless you discard ${price} cards. Discard to set it as active?`, opts: [{ t: 'yes', label: `Discard ${price}`, uid: c.uid }, { t: 'no', label: 'Leave it rested' }], show: [c.uid] }
        this.offer = null
        if (a === 0) {
          const got = yield* this.choose(p, 'discard', `Discard ${price} cards.`, [...P.hand], price, false)
          for (const u of got) { P.hand.splice(P.hand.indexOf(u), 1); this.toTrash(u, p) }
          c.rested = false
        }
      }
    }
    for (const x of P.support) { if (!x.frozen) x.rested = false; x.frozen = false }
    if (P.stage) { P.stage.rested = false; P.stage.once = [] }
    // 6-3 Draw Phase
    if (!(s.turn === 1)) yield* this.draw(p, 2)
    // 6-4 Support Phase
    s.phase = 'support'
    if (P.hand.length) {
      const opts: Opt[] = P.hand.map((u) => ({ t: 'support', label: `${this.name(u)} (${this.def(u).color})`, uid: u }))
      opts.push({ t: 'none', label: 'Place nothing' })
      const a = yield { p, kind: 'support', text: 'Support Phase: place one card from your hand in your support area. It pays for attacks and cards.', opts, show: [...P.hand] }
      if (opts[a].t === 'support') {
        const u = P.hand.splice(a, 1)[0]
        this.supIn(P, { uid: u, rested: false })
        this.say(`${this.sv(p, 'places')} ${this.name(u)} in the support area.`, { t: 'support', p, uid: u })
      }
    }
    }
    yield* this.settle()
    yield* this.mainPhase(p)
  }
  /** 6-5 Main Phase and 6-6 End Phase. */
  private *mainPhase(p: Side): Gen {
    const s = this.s
    const P = this.P(p)
    s.phase = 'main'
    // Official FAQ (Awakening Ancient Forest): the support area "decreased" if it is smaller after an effect has fully resolved.
    let sup = P.support.length
    for (let guard = 0; guard < 200; guard++) {
      if (P.support.length < sup) this.note(p, 'supDown')
      sup = P.support.length
      const opts = this.mainOpts(p)
      const a = yield { p, kind: 'main', text: 'Main Phase: play cards, use effects and attack in any order.', opts }
      const o = opts[a]
      if (o.t === 'end') break
      if (o.t === 'play') {
        // Special Play: the price is paid as a rule of the game, not as an effect, then the Cookie is played.
        const sp = this.rl(o.uid!).special
        if (sp) { this.byRule = true; try { yield* this.pay(sp, { p, self: o.uid!, sel: [] }) } finally { this.byRule = false } this.note(p, 'special') }
        yield* this.playCookie(p, o.uid!)
      } else if (o.t === 'awaken') {
        // 4-9: the Awakened Cookie goes on top of the Cookie. It keeps the HP cards, comes in active, and counts as played.
        const aw = this.rl(o.uid!).awaken!
        const can = this.awakenTargets(p, aw)
        const got = yield* this.choose(p, 'target', `Choose the Cookie to Awaken into ${this.name(o.uid!)}.`, can, 1, false)
        if (got.length) {
          const c = this.find(got[0])!.c
          if (aw.costs) { this.byRule = true; try { yield* this.pay(aw.costs, { p, self: o.uid!, sel: [] }) } finally { this.byRule = false } }
          P.extraPlayed = true
          P.extra.splice(P.extra.indexOf(o.uid!), 1)
          this.s.mods = this.s.mods.filter((m) => m.on !== got[0])
          c.under = [...(c.under ?? []), got[0]]
          c.uid = o.uid!
          c.rested = false
          c.once = []
          c.frozen = false
          this.say(`${this.sv(p, 'awakens')} ${this.name(got[0])} into ${this.name(o.uid!)}.`, { t: 'play', p, uid: o.uid })
          if (this.def(o.uid!).hp > 0) yield* this.addHp(c, p, this.def(o.uid!).hp)
          for (const ab of this.rl(o.uid!).onPlay) {
            const x: Ctx = { p, self: o.uid!, sel: [] }
            if (ab.from || !this.find(o.uid!) || !this.canPay(ab.costs, x)) continue
            if (ab.costs.length || ab.may) {
              this.offer = { costs: ab.costs, steps: ab.steps }
              const a = yield { p, kind: 'optional', text: `${this.name(o.uid!)}: use its On Play effect? ${ab.text}`, opts: [{ t: 'yes', label: 'Use', uid: o.uid }, { t: 'no', label: 'Skip' }], show: [o.uid!] }
              if (a !== 0) continue
            }
            yield* this.use(ab, x, `the On Play effect of ${this.name(o.uid!)}`)
          }
        }
      } else if (o.t === 'extra') {
        const ex = this.rl(o.uid!).extra!
        P.extraPlayed = true
        this.byRule = true; try { yield* this.pay(ex.costs, { p, self: o.uid!, sel: [] }) } finally { this.byRule = false }
        if (P.battle.some((k) => !k)) yield* this.playCookie(p, o.uid!)
      }
      else if (o.t === 'item') {
        this.note(p, 'item')
        const ab = this.rl(o.uid!).play!
        P.hand.splice(P.hand.indexOf(o.uid!), 1)
        // Jeff 2026-12-11 (Essence of Rejuvenation): an Item's effect is finished as written, like a skill (Truffle ruling).
        const ix: Ctx = { p, self: o.uid!, sel: [], began: this.cookies(p).length > 0 }
        yield* this.pay(this.playCosts(p, o.uid!), ix)
        this.toTrash(o.uid!, p)
        this.say(`${this.sv(p, 'plays')} ${this.name(o.uid!)}.`, { t: 'item', p, uid: o.uid })
        yield* this.exec(ab.steps, ix)
      } else if (o.t === 'stage') {
        // 3-6-4-1: the old Stage goes to the trash before the new one is paid for.
        if (P.stage) { this.toTrash(P.stage.uid, p); P.stage = null }
        P.hand.splice(P.hand.indexOf(o.uid!), 1)
        // Jeff 2026-12-15 (Plum Blossom Palace BS13-015): a Stage's "Place in your stage area and ..." effect happens once it is placed.
        const sx: Ctx = { p, self: o.uid!, sel: [], began: this.cookies(p).length > 0 }
        const sab = this.rl(o.uid!).play!
        yield* this.pay(sab.costs, sx)
        P.stage = { uid: o.uid!, rested: false, once: [] }
        this.say(`${this.sv(p, 'places')} ${this.name(o.uid!)} in the stage area.`, { t: 'stage', p, uid: o.uid })
        if (sab.steps.length) yield* this.exec(sab.steps, sx)
      } else if (o.t === 'brkPlay') {
        const u = o.uid!
        const bp = this.rl(u).brkPlay!
        const bx: Ctx = { p, self: u, sel: [] }
        yield* this.pay(bp.costs, bx)
        let shown: number[] = []
        if (bp.sum) {
          // The revealed Cookies must add up to exactly the number (Jeff's ruling on level sums).
          let left = bp.sum
          while (left > 0) {
            const pool = P.hand.filter((h) => isCookie(this.def(h)) && !shown.includes(h))
            const can = pool.filter((h) => this.def(h).lv <= left && this.sumOk(pool.filter((v) => v !== h).map((v) => this.def(v).lv), left - this.def(h).lv))
            if (!can.length) break
            const got = yield* this.choose(p, 'discard', `Reveal Cookies from your hand whose levels add up to exactly ${bp.sum} (${left} to go).`, can, 1, false)
            shown.push(got[0]); left -= this.def(got[0]).lv
          }
          this.say(`${this.sv(p, 'reveals')} ${shown.map((h) => this.name(h)).join(', ')}.`, { t: 'reveal', p, uid: shown[0] })
        }
        if (bp.oncePerGame) (s.usedOnce ||= []).push(u)
        P.brk.splice(P.brk.indexOf(u), 1)
        P.hand.push(u)
        yield* this.playCookie(p, u, true, 'brk', bp.hp)
        for (const h of shown) if (P.hand.includes(h)) { P.hand.splice(P.hand.indexOf(h), 1); this.toBrk(h, p, bx) }
        this.checkBreak(p)
      } else if (o.t === 'brkSwap') {
        const u = o.uid!
        const got = yield* this.choose(p, 'take', `${this.name(u)}: choose the Cookie in your trash that takes its place in the break area.`, P.trash.filter((t) => this.fits(t, { name: this.rl(u).brkSwap!.name })), 1, false)
        if (got.length) { P.brk.splice(P.brk.indexOf(u), 1); this.toTrash(u, p); P.trash.splice(P.trash.indexOf(got[0]), 1); this.toBrk(got[0], p); this.say(`${this.name(got[0])} takes the place of ${this.name(u)} in the break area.`, { t: 'recover', p }) }
      } else if (o.t === 'skill') {
        const ab = this.rl(o.uid!).skills[o.a!]
        const theirs = !this.find(o.uid!) && P.stage?.uid !== o.uid
        const holder = this.find(o.uid!)?.c ?? (theirs ? this.P(other(p)).stage! : P.stage!)
        if (ab.once) holder.once.push(theirs ? `${o.a}:${p}:${s.turn}` : String(o.a))
        const before = this.table()
        yield* this.use({ ...ab, costs: this.skillCosts(o.uid!, ab) }, { p, self: o.uid!, sel: [], prepaid: OLD.askPaid ? undefined : this.paidSkill(ab.steps)?.opt }, `${this.name(o.uid!)}'s skill`)
        if (this.table() === before) this.idleUse.push(`${s.turn}:${o.uid}:${o.a}`)
      } else if (o.t === 'attack') yield* this.attack(p, o.uid!, o.a!, o.target!)
      yield* this.settle()
    }
    // 6-6 End Phase
    s.phase = 'end'
    // 6-6-1-1: "when your turn ends" effects, one card at a time. If a Cookie leaves, its replacement and that
    // Cookie's On Play come before the next one, and a Cookie played now uses its own end-of-turn effect too (official FAQ).
    const ended = new Set<number>()
    for (let guard = 0; guard < 20; guard++) {
      const srcs = [...this.cookies(p).map((c) => c.uid), ...(P.stage ? [P.stage.uid] : [])].filter((u) => !ended.has(u) && this.rl(u).onTurnEnd.length)
      if (!srcs.length) break
      let u = srcs[0]
      if (srcs.length > 1) {
        const a = yield { p, kind: 'order', text: 'Your turn is ending. Choose which end-of-turn effect goes first.', opts: srcs.map((v) => ({ t: 'pick', label: this.name(v), uid: v })), show: srcs }
        u = srcs[a]
      }
      ended.add(u)
      for (const ab of this.rl(u).onTurnEnd) {
        const x: Ctx = { p, self: u, sel: [] }
        if (!(this.find(u) || P.stage?.uid === u) || !this.canPay(ab.costs, x)) continue
        if (ab.costs.length || ab.may) {
          this.offer = { costs: ab.costs, steps: ab.steps }
          const a = yield { p, kind: 'optional', text: `${this.name(u)}: use its end-of-turn effect? ${ab.text}`, opts: [{ t: 'yes', label: 'Use', uid: u }, { t: 'no', label: 'Skip' }], show: [u] }
          if (a !== 0) continue
        }
        yield* this.use(ab, x, `the end-of-turn effect of ${this.name(u)}`)
      }
      yield* this.settle()
    }
    for (const l of s.later.filter((l) => l.p === p)) { yield* this.exec(l.steps, { p, self: l.self, sel: [] }); yield* this.settle() }
    s.later = s.later.filter((l) => l.p !== p)
    // "At the end of your opponent's turn": the other player's Cookies.
    for (const k of this.cookies(other(p))) {
      const st = this.rl(k.uid).onOppTurnEnd
      if (st && this.find(k.uid)) { yield* this.exec(st, { p: other(p), self: k.uid, sel: [] }); yield* this.settle() }
    }
    s.mods = s.mods.filter((m) => (m.until != null ? s.turn < m.until : m.dur === 'oppTurn' && m.by === p))
    // "During your opponent's next turn" effects made by the other player have now run their turn.
    yield* this.settle()
  }
  /** What an attack costs right now, after effects that make attacks cheaper or dearer. A reduction only removes a color that is in the cost (official FAQ, Choco Drizzle Cookie). */
  /** What changes an attack's cost right now, and which card does it: shown on the attack and in the log (Jeff 2026-12-18: Eternal Sugar Cookie raised costs without a word). */
  costChanges(p: Side, att: number): { n: number; color: string; from: number | null }[] {
    const x: Ctx = { p, self: att, sel: [] }
    const out: { n: number; color: string; from: number | null }[] = []
    for (const st of this.rl(att).statics) if (st.k === 'costSelf' && (!st.c || this.holds(st.c, x))) out.push({ n: st.n, color: st.color, from: att })
    for (const k of this.cookies(other(p))) for (const st of this.rl(k.uid).statics) if (st.k === 'costOpp' && (!st.c || this.holds(st.c, { p: other(p), self: k.uid, sel: [] }))) out.push({ n: st.n, color: 'N', from: k.uid })
    for (const m of this.s.mods) if (m.k === 'cost' && m.on === att) out.push({ n: m.n, color: m.color || 'N', from: m.from ?? null })
    const stage = this.P(p).stage
    if (stage) for (const st of this.rl(stage.uid).statics) if (st.k === 'costAura' && this.def(att).name === st.name && this.holds(st.c, { p, self: stage.uid, sel: [] })) out.push({ n: -st.n, color: st.color, from: stage.uid })
    for (const q of [p, other(p)]) { const sg = this.P(q).stage; if (sg) for (const st of this.rl(sg.uid).statics) if (st.k === 'costTaxBig' && this.P(p).support.length >= st.min) out.push({ n: st.n, color: 'N', from: sg.uid }) }
    return out
  }
  /** The cost changes added up per card, then in words, such as "+1 [N] from Eternal Sugar Cookie". */
  costNotes(p: Side, att: number): { n: number; color: string; from: number | null }[] {
    const by = new Map<string, { n: number; color: string; from: number | null }>()
    for (const c of this.costChanges(p, att)) {
      const key = `${c.from}:${c.color}`
      const was = by.get(key)
      if (was) was.n += c.n; else by.set(key, { ...c })
    }
    return [...by.values()].filter((c) => c.n)
  }
  costWords(p: Side, att: number): string[] {
    return this.costNotes(p, att).map((c) => `${c.n > 0 ? '+' : '-'}${Math.abs(c.n)} [${c.color}] from ${c.from == null ? 'an effect' : c.from === att ? 'its own skill' : this.name(c.from)}`)
  }
  atkCosts(p: Side, att: number, a: number): Cost[] {
    const x: Ctx = { p, self: att, sel: [] }
    const changes: [number, string][] = this.costChanges(p, att).map((c) => [c.n, c.color])
    const any = this.rl(att).statics.some((st) => st.k === 'costAny' && this.holds(st.c, x)) || this.s.mods.some((m) => m.k === 'costAny' && m.on === att)
    if (!changes.length && !any) return this.rl(att).attacks[a].costs
    return this.rl(att).attacks[a].costs.map((c, i) => {
      if (c.k !== 'energy' || i !== this.rl(att).attacks[a].costs.findIndex((k) => k.k === 'energy')) return c
      let e = any ? 'N'.repeat(c.c.length) : c.c
      for (const [n, col] of changes) for (let t = 0; t < Math.abs(n); t++) { if (n > 0) e += col; else { const j = e.indexOf(col); if (j >= 0) e = e.slice(0, j) + e.slice(j + 1) } }
      return { k: 'energy' as const, c: e }
    })
  }
  /** What an Item or Trap costs right now. */
  playCosts(p: Side, uid: number): Cost[] {
    const r = this.rl(uid)
    const cut = r.playCut
    const tax = this.def(uid).type === 'Item' ? Math.max(0, ...this.cookies(other(p)).flatMap((k) => this.rl(k.uid).statics.map((st) => (st.k === 'itemTax' ? st.n : 0)))) : 0
    const extra: Cost[] = tax ? [{ k: 'discard', n: tax, f: {} }] : []
    if (!cut || !this.holds(cut.c, { p, self: uid, sel: [] })) return [...r.play!.costs, ...extra]
    if (cut.any) return [...r.play!.costs.map((c) => (c.k === 'energy' ? { k: 'energy' as const, c: 'N'.repeat(c.c.length) } : c)), ...extra]
    let left = cut.n
    return [...r.play!.costs.map((c) => {
      if (c.k !== 'energy' || !left) return c
      let e = c.c
      while (left > 0) { const j = e.indexOf(cut.color); if (j < 0) break; e = e.slice(0, j) + e.slice(j + 1); left-- }
      left = 0
      return { k: 'energy' as const, c: e }
    }), ...extra]
  }
  /** Cookies the opponent must attack, if any ("can only attack this Cookie"). */
  private mustAttack(p: Side): number[] {
    return this.cookies(other(p)).filter((c) => this.rl(c.uid).statics.some((st) => st.k === 'taunt' && this.holds(st.c, { p: other(p), self: c.uid, sel: [] }))).map((c) => c.uid)
  }
  /** Cards the attacker must discard to attack at all (Sherbet Cookie rested in the defender's battle area). */
  attackTax(p: Side, att?: number) {
    let n = 0
    for (const m of this.s.mods) if (m.k === 'noAttack' && m.n > 0 && m.on === att) n += m.n
    for (const c of this.cookies(other(p))) if (c.rested) for (const st of this.rl(c.uid).statics) if (st.k === 'attackTax') n += st.n
    return n
  }
  /** Cookies that this Awakened card could be placed on right now. An Awakened Cookie cannot be awakened again (4-9-1-1). */
  private awakenTargets(p: Side, aw: NonNullable<Compiled['awaken']>): number[] {
    if (aw.c && !this.holds(aw.c, { p, self: -1, sel: [] })) return []
    if (aw.costs && !this.ruled(() => this.canPay(aw.costs!, { p, self: -1, sel: [] }))) return []
    return this.cookies(p).filter((c) => !c.under?.length && this.fits(c.uid, aw.f, c.hp.length) && (!aw.from || (c.from === aw.from && c.at === this.s.turn))).map((c) => c.uid)
  }
  private sumOk(ls: number[], t: number): boolean { return t === 0 || (t > 0 && ls.some((l, i) => this.sumOk(ls.slice(i + 1), t - l))) }
  /** What an Activate skill costs right now (Winged Tree adds a discard). */
  private skillCosts(uid: number, ab: Ability): Cost[] {
    const n = this.s.mods.filter((m) => m.k === 'skillPrice' && m.on === uid).reduce((t, m) => t + m.n, 0)
    return n ? [...ab.costs, { k: 'discard', n, f: {} }] : ab.costs
  }
  mainOpts(p: Side): Opt[] {
    const P = this.P(p)
    const opts: Opt[] = []
    const free = P.battle.some((k) => !k)
    for (const u of new Set(P.hand)) {
      const d = this.def(u)
      const r = this.rl(u)
      const x: Ctx = { p, self: u, sel: [] }
      if (isCookie(d)) {
        if (r.special) { if (this.ruled(() => this.canPay(r.special!, x))) opts.push({ t: 'play', label: `Special Play ${d.name}`, uid: u }) }
        else if (free) opts.push({ t: 'play', label: `Play ${d.name}`, uid: u })
      }
      else if (d.type === 'Item' && r.play && this.canPay(this.playCosts(p, u), x)) opts.push({ t: 'item', label: `Use ${d.name}`, uid: u })
      else if (d.type === 'Stage' && r.play && this.canPay(r.play.costs, x)) opts.push({ t: 'stage', label: `Place ${d.name}`, uid: u })
    }
    // 6-5-2-2: one Cookie from the Extra Deck per turn, when its condition is met. Paying its cost may free the slot it needs.
    if (!P.extraPlayed) for (const u of new Map(P.extra.map((v) => [this.s.cards[v], v])).values()) {
      const aw = this.rl(u).awaken
      if (aw) { if (this.awakenTargets(p, aw).length) opts.push({ t: 'awaken', label: `Awaken into ${this.name(u)}`, uid: u }); continue }
      const ex = this.rl(u).extra
      const x: Ctx = { p, self: u, sel: [] }
      if (!ex || (ex.c && !this.holds(ex.c, x)) || !this.ruled(() => this.canPay(ex.costs, x))) continue
      if (free || ex.costs.some((c) => c.k === 'ownCookie')) opts.push({ t: 'extra', label: `Play ${this.name(u)} from the Extra Deck`, uid: u })
    }
    const canFight = !(this.s.turn === 1) // 6-5-4-1
    for (const c of this.cookies(p)) {
      const r = this.rl(c.uid)
      const x: Ctx = { p, self: c.uid, sel: [] }
      r.skills.forEach((ab, a) => {
        if ((!ab.once || !c.once.includes(String(a))) && this.canPay(this.skillCosts(c.uid, ab), x) && !this.moveLocked(ab.steps, x) && this.paidReady(ab.steps, x)) opts.push({ t: 'skill', label: `${this.name(c.uid)}: skill`, uid: c.uid, a })
      })
      if (!canFight || c.rested || this.s.mods.some((m) => m.k === 'noAttack' && !m.n && m.on === c.uid) || r.statics.some((st) => st.k === 'cantAttack' && this.holds(st.c, x))) continue
      if (P.hand.length < this.attackTax(p, c.uid)) continue
      r.attacks.forEach((at, a) => {
        if (!this.canPay(this.atkCosts(p, c.uid, a), x)) return
        const must = this.mustAttack(p)
        for (const t of this.cookies(other(p))) if (!must.length || must.includes(t.uid)) opts.push({ t: 'attack', label: `${this.name(c.uid)} attacks ${this.name(t.uid)} for ${this.damage(c.uid, a, t.uid)}`, uid: c.uid, a, target: t.uid })
      })
    }
    if (P.stage) {
      const st = P.stage
      this.rl(st.uid).skills.forEach((ab, a) => {
        if ((!ab.once || !st.once.includes(String(a))) && this.canPay(ab.costs, { p, self: st.uid, sel: [] }) && this.paidReady(ab.steps, { p, self: st.uid, sel: [] })) opts.push({ t: 'skill', label: `${this.name(st.uid)}: use`, uid: st.uid, a })
      })
    }
    // A Stage that says both players can use its effect.
    const os = this.P(other(p)).stage
    if (os && this.rl(os.uid).shared) this.rl(os.uid).skills.forEach((ab, a) => {
      if ((!ab.once || !os.once.includes(`${a}:${p}:${this.s.turn}`)) && !ab.costs.some((c) => c.k === 'restThis') && this.canPay(ab.costs, { p, self: os.uid, sel: [] }) && this.paidReady(ab.steps, { p, self: os.uid, sel: [] })) opts.push({ t: 'skill', label: `${this.name(os.uid)}: use`, uid: os.uid, a })
    })
    // Cards that act from the break area.
    if (this.cookies(p).length) for (const u of new Set(P.brk)) {
      const r = this.rl(u)
      const bp = r.brkPlay
      if (bp && free && !(bp.oncePerGame && this.s.usedOnce?.includes(u)) && this.canPay(bp.costs, { p, self: u, sel: [] }) && (!bp.sum || this.sumOk(P.hand.filter((h) => isCookie(this.def(h))).map((h) => this.def(h).lv), bp.sum))) opts.push({ t: 'brkPlay', label: `Play ${this.name(u)} from the break area`, uid: u })
      if (r.brkSwap && P.trash.some((t) => this.fits(t, { name: r.brkSwap!.name }))) opts.push({ t: 'brkSwap', label: `${this.name(u)}: swap with a Cookie in the trash`, uid: u })
    }
    opts.push({ t: 'end', label: 'End turn' })
    return opts
  }
  /** 7-1: Attack Step, Trap Step, Damage Step, End Battle Step. */
  private *attack(p: Side, att: number, a: number, target: number): Gen {
    const o = other(p)
    const at = this.rl(att).attacks[a]
    // The attacker is in the battle area, so an attack's "Then" that places it in the break area still finishes (Buttercream Choco BS5-030, Wind Deity BS4-029).
    const x: Ctx = { p, self: att, sel: [], battle: target, began: true }
    this.s.phase = 'battle'
    const tax = this.attackTax(p, att)
    if (tax) {
      const P = this.P(p)
      const got = yield* this.choose(p, 'discard', `Discard ${tax} card${tax === 1 ? '' : 's'} to attack.`, [...P.hand], tax, false)
      for (const u of got) { P.hand.splice(P.hand.indexOf(u), 1); this.toTrash(u, p) }
    }
    this.find(att)!.c.rested = true
    for (const c of this.costNotes(p, att)) {
      const who = c.from == null ? 'An effect' : c.from === att ? `${this.name(att)}'s own skill` : this.name(c.from)
      this.say(`${who} ${c.n > 0 ? 'raises' : 'lowers'} the attack cost of ${this.name(att)} by ${Math.abs(c.n)} [${c.color}].`, { t: 'note', p })
    }
    yield* this.pay(this.atkCosts(p, att, a), x)
    this.fight = { att, target, p, a }
    this.say(`${this.name(att)} attacks ${this.name(target)}${at.name ? ` with ${at.name}` : ''}.`, { t: 'attack', p, uid: att, target })
    const here = () => !!this.find(att) && !!this.find(this.fight!.target)
    // "When that Cookie attacks": what an equipped card gives comes first, before damage (official FAQ, Light of Truth).
    const worn = this.find(att)?.c.equip
    if (worn?.grant.onAttack) yield* this.exec(worn.grant.onAttack, { p, self: att, sel: [], battle: target })
    const own = this.rl(att).onAttack
    if (own && this.find(att)) yield* this.exec(own, { p, self: att, sel: [], battle: target })
    const sg = this.P(p).stage
    if (sg) for (const st of this.rl(sg.uid).statics) if (st.k === 'allyAttack' && this.fits(att, { name: st.name })) yield* this.exec(st.steps, { p, self: sg.uid, sel: [], battle: target })
    if (here()) {
      // 7-1-2 Trap Step: the defender may do one thing, once.
      const O = this.P(o)
      const opts: Opt[] = []
      for (const u of new Set(O.hand)) {
        const r = this.rl(u)
        if (this.def(u).type === 'Trap' && !this.fight.ban?.includes('trap') && r.play && this.canPay(this.playCosts(o, u), { p: o, self: u, sel: [] })) opts.push({ t: 'trap', label: `Use ${this.name(u)}`, uid: u })
      }
      for (const c of this.cookies(o)) {
        const b = this.rl(c.uid).blocker
        if (b && !this.fight.ban?.includes('blocker') && !this.s.seen.noBlock[o] && c.uid !== target && this.canPay(b, { p: o, self: c.uid, sel: [] })) opts.push({ t: 'block', label: `Block with ${this.name(c.uid)}`, uid: c.uid })
      }
      // 7-1-2-1-2: a Cookie's own "when your opponent's Cookie attacks" effect is another choice for this one action.
      for (const c of this.cookies(o)) this.rl(c.uid).onAttacked.forEach((ab, i) => {
        if (ab.selfOnly && c.uid !== target) return
        if (ab.once && c.once.includes(`r${i}@${this.s.turn}`)) return
        if (this.canPay(ab.costs, { p: o, self: c.uid, sel: [] })) opts.push({ t: 'react', label: `${this.name(c.uid)}: ${ab.text.replace(/^(\[[^\]]+\]\s*)+/, '')}`, uid: c.uid, a: i })
      })
      if (opts.length) {
        opts.push({ t: 'none', label: 'Do nothing' })
        const i = yield { p: o, kind: 'trap', text: `${this.name(att)} attacks ${this.name(target)} for ${this.damage(att, a, target)}. Use a Trap or a Blocker?`, opts, show: [att, target] }
        const pick = opts[i]
        if (pick.t === 'trap') {
          const ab = this.rl(pick.uid!).play!
          const tx: Ctx = { p: o, self: pick.uid!, sel: [], began: this.cookies(o).length > 0 }
          O.hand.splice(O.hand.indexOf(pick.uid!), 1)
          yield* this.pay(this.playCosts(o, pick.uid!), tx)
          this.toTrash(pick.uid!, o)
          this.say(`${this.sv(o, 'uses')} the Trap ${this.name(pick.uid!)}.`, { t: 'trap', p: o, uid: pick.uid })
          yield* this.exec(ab.steps, tx)
        } else if (pick.t === 'react') {
          const ab = this.rl(pick.uid!).onAttacked[pick.a!]
          if (ab.once) this.find(pick.uid!)!.c.once.push(`r${pick.a}@${this.s.turn}`)
          yield* this.use(ab, { p: o, self: pick.uid!, sel: [] }, `${this.name(pick.uid!)}'s effect`)
        } else if (pick.t === 'block') {
          yield* this.pay(this.rl(pick.uid!).blocker!, { p: o, self: pick.uid!, sel: [] })
          this.fight.target = pick.uid!
          x.battle = pick.uid!
          this.say(`${this.name(pick.uid!)} blocks: the attack is redirected to it.`, { t: 'block', p: o, uid: pick.uid })
        }
      }
    }
    // 7-1-2-2: if either Cookie is gone, there is no damage and no attack effect.
    if (here()) {
      const tg = this.fight.target
      const n = this.damage(att, a, tg)
      // A once-a-turn reduction is used up by this attack.
      if (this.rl(tg).statics.some((st) => st.k === 'defLv' && st.once && this.def(att).lv === st.lv)) this.find(tg)!.c.shielded = this.s.turn
      this.src = p
      this.cause = att
      yield* this.hurt(tg, n, '')
      x.killed = !this.find(tg) && this.P(o).brk.includes(tg)
      // Tarte Tatin Cookie: a skill used earlier this turn was waiting for this Cookie's attack to make a Cookie faint.
      const me = this.find(att)?.c
      if (me && x.killed) { me.slew = this.s.turn; if (me.armed?.turn === this.s.turn) { const steps = me.armed.steps; me.armed = undefined; yield* this.exec(steps, { p, self: att, sel: [] }) } }
      // 7-1-3-2-2: the attack's "Then" effect comes after all the damage is done.
      const mute = [this.fight!.target, target].some((t) => this.find(t) && this.rl(t).statics.some((st) => st.k === 'muteAtk' && st.lv === this.lvOf(att)))
      if (at.then.length && this.find(att) && !mute) yield* this.exec(at.then, x)
    }
    // Traps that waited for a Cookie to faint in this battle.
    for (const w of this.fight?.after || []) {
      if (this.s.faintLog.slice(w.from).some((e) => e.p === w.p && this.fits(e.uid, w.f))) { yield* this.exec(w.steps, { p: w.p, self: w.self, sel: [], began: w.began }); yield* this.settle() }
    }
    // 7-1-3-2: effects that are still waiting ("when this Cookie faints") are carried out before the End Battle Step, so "during this battle" effects such as Divine Light Crystal still count for them.
    yield* this.settle()
    this.s.mods = this.s.mods.filter((m) => m.dur !== 'battle')
    this.fight = null
    this.s.phase = 'main'
  }
}

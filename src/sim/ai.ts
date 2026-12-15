// The CPU opponent. It plays by the same rules as a person and only looks at what a
// person in its seat could see: its own hand and the cards that are face up.
import { DEFS, Match, type Opt, type Side } from './engine'
import { JUDGE_NET } from './judge-net'
import { EFFORT, LEVELS, dealLeaning, rng, searchChoice, shuffleSlots, planEffort, turnChoice, type Effort, type Level, type SearchGame, type TurnGame } from './search'

export { EFFORT, LEVELS, type Level }

const best = (opts: Opt[], score: (o: Opt, i: number) => number) => {
  let at = 0
  let top = -Infinity
  opts.forEach((o, i) => { const v = score(o, i); if (v > top) { top = v; at = i } })
  return at
}

/**
 * The numbers behind the Normal player's rules of thumb. They were first set by feel and are now tuned
 * by self-play in the bot lab (tools/bot-lab/tune.ts). Whole numbers are counts; the rest are weights.
 */
export const WEIGHTS = {
  mullEarly: 2, mullCost: 3,
  // Shadowing Jeff's recorded wins (2026-12-07, tools/bot-lab/shadow.ts): he charges every round, also past 6 Ena (tuned values were 6 and 9).
  chargeTo: 12, chargeMax: 12, chargeHand: 3, opensColor: 3,
  // keepWaza was tuned to 2.4. At 2 a Waza is charged before a Horobeat that can be played now: Jeff charges a single Waza 26 times of 139, the bot did 7 times (2026-12-07, daily study).
  keepWaza: 2, wazaGlut: 2, twinWaza: 0.3, soonNow: 2, soonNext: 4, soonLate: 2, keepPower: 0.5, twin: 0.5,
  // Jeff ends the Summon Phase with Ena left once three Horobeats are out. reserve 3 with reserveBodies 3 matched him in 3 more choices of 732
  // but lost 2.7 points of 6,000 Normal games, so the tuned values stay.
  body: 2, power: 2, downed: 3.5, cover: 0.1, worthIt: 0.55, reserve: 2, reserveBodies: 4,
  // He passes on a tied line (18 of 22: both Horobeats are damaged and nobody takes damage), and takes a free Waza use an effect offers (9 of 10).
  tiePass: 1, freeUse: 1,
  // farGap (0: off; tried in the daily study of 2026-12-11): a Horobeat with no text besides its Power (farPlain) that costs farGap or more Ena beyond what
  // is charged now is charged as Ena first. By the win chance of every charge in 250 recorded games it finds more winning plays (Thousand-Year Tree Spirit
  // Kyodama, cost 10, kept 20 times where charging it was best): Normal 5,181 to 5,217 of 7,815, Expert 1,162 to 1,180 of 1,555 on the new games.
  // But Normal against Normal on the five recorded decks with Kyodama lost three 100-game checks (45, 46 and 43 of 100; gap 6 and 7 the same), and
  // counting what an Overbeat onto a standing Horobeat saves (farOver) took the gain away (5,185). Expert against Expert, 100 games: 48. So it stays off
  // until the reason is found (a guess: covering with Kyodama late wins lines against the bot, which the recorded positions with Jeff do not show).
  farGap: 0, farKeep: 0, farPlain: 1, farOut: 0, farOver: 0,
  // tieHearts (daily study 2026-12-09, the win chance of 368 tied lines in 193 recorded games): the tie is broken when the opponent has this many Hearts or fewer
  // left. Then the damage of winning the line brings the Finishing Blow near, and breaking the tie gained 13 to 14 points on average; with 3 or more Hearts, 3.
  // Normal found 3,768 to 3,784 winning plays of 5,651 (battles 1,004 to 1,020, given away 5.5 to 4.4 a position).
  // tieOut: the sample games inside Hard and Expert's thinking keep the old habit. With it on there too, Expert found fewer winning plays on the stored win
  // chances (1,494 to 1,459 of 1,868; they were measured with the old habit) and played 100 games against the old one at 50 of 100: no proof either way yet.
  tieHearts: 2, tieOut: 1,
  // Jeff's review of games 503 to 505 (2026-12-11), each tried against the win chance of every play in 253 recorded games (7,872 positions):
  // tieRich 1: a tie is broken when my Horobeat there has Double Damage or does something when it wins (Horobeast Jumbo draws 3, Strike First! Shinazui & Sho
  // makes them discard). Normal battles 1,388 to 1,396 winning plays of 1,738 (given away 4.9 to 4.7). tieRichOut: kept out of Hard and Expert's sample games
  // (inside them Expert found 1,189 instead of 1,207 of 1,612; outside 1,206), but their own choice follows it: in game 503 round 4 all levels now Boost at 19,000 all.
  // freeLine 5: a Horobeat a trigger plays for free does not go to a line it loses anyway when another line is open (game 504 round 5, Hitodama Morun).
  // Checks given away 3.7 to 3.4 a position (2: 3.5, 100: 3.6). Normal against the old Normal, 100 games each: 51, 52 (test decks), 50 (green mirror);
  // Expert against the old Expert: 46 (recorded green decks), 52 (test decks).
  // Tried and left off, the win chances and 100-game checks did not agree: overWon (no Overbeat on a line already won: main 1,757 to 1,736, 47 of 100),
  // bigNew (Ena above 5 for a new Horobeat weighed twice: 1,756, 51 and 50 of 100; it does make the bot play Horobeast Shinazui instead of hard-casting
  // Horobeast Jumbo in game 503 round 8), stepUp with stackCheap (Shinazui-sama then Horobeast Shinazui as one play: main 1,751).
  tieRich: 1, tieRichOut: 1, stackCheap: 0, overWon: 0, bigNew: 0, bigNewW: 1, stepUp: 0, freeLine: 5, freeLineOut: 0,
  // fullAt (0: off). Tried in the morning of 2026-12-08 to copy Jeff (with four Horobeats out he often leaves the fifth line empty); by the win chance of every play
  // in 125 recorded games it found fewer winning Summon Phase plays (710 of 1,131 against 720 without it), so it is off.
  fullAt: 0,
  // wonFx (0: off): the Normal habit using an effect Waza on every won line lost win chance (battles 550 to 521 of 686): when to spend it depends on the line.
  // wonThink: Hard and Expert may think about such a Waza on a won line (more damage, back to hand, Ena readied) instead of the rule barring it.
  wonFx: 0, wonThink: 1,
  // xRead: Expert reads the board in sample games instead of favouring the rules' move (see cpuChoice). 1: charges and picks only; 2: every choice.
  xRead: 1,
  // turnPlan: Expert plans its whole Summon Phase on the site (search.ts turnChoice). Off: 52.0% of 200 and 49.3% of 300 games against Expert without it (2026-12-12).
  turnPlan: 0,
  // turnSearch: Expert weighs every different way to play its Summon Phase as a whole turn (searchTurn below, Jeff 2026-12-13), with up to 7.5 seconds a turn
  // (TURN_SEARCH). On, with `peek`: 51.9% of 800 games against Expert without them, every turn-search version 51.75% of 2,400. Jeff: "Publish" (2026-12-13).
  turnSearch: 1,
  // peek: Expert's sample games play each line's battle to the end of the exchange (see `peek` in habit). The lab turns it on with expert:peek.
  peek: 1,
  // Hard and Expert keep the habits' choice unless their sample games show another clearly ahead.
  trustRules: 1,
  // Game styles (Jeff, 2026-12-13: "play big or play wide or save for Ena", "use up the opponent's resources, save for the next battle, or just go for the
  // end of battle draws", "do I go for ties or for wins"). These are 0 in the ordinary habits; a style switches them on for one phase (see STYLES).
  // hold: Ena kept unused in the Summon Phase (for the Ena Draw and the battles). battleSave: pass every battle unless the Finishing Blow is near.
  // battleKey: spend cards only on the lines that matter most (line 1 decides who goes first next round, Double Damage, a win effect).
  hold: 0, battleSave: 0, battleKey: 0,
  // battleGuard (the "guard" style): while a later line is being won, a losing line gets cards only if enough Ena stays unused to answer the opponent's
  // Boosts there (Jeff's game 621: he let line 1 go and kept everything for lines 4 and 5).
  battleGuard: 0,
  // useCheap: when several cards do the same job in a battle (all Boosts give +2000 for 1 Ena), the one least worth keeping in hand goes first.
  useCheap: 0,
  // chargeNet: the charge habit learned from Jeff's recorded charges (learnedCharge). 0: the rules above. Off until Jeff decides on Normal and Hard (2026-12-13).
  chargeNet: 0,
  // mainNet: the Summon Phase habit learned from Jeff's recorded choices (learnedMain). 0: the rules below. Off until Jeff decides on Normal and Hard.
  mainNet: 0,
  // battleNet: the battle habit learned from Jeff's recorded choices (learnedBattle). 0: the rules below.
  battleNet: 0,
  // style: Expert picks a style for each phase by sample games on the site (0: off until it wins its tests).
  style: 0,
  // gameStyle: Expert picks a playstyle from both decks (GAME_STYLES, Jeff 2026-12-15: "analyzing the deck to know which playstyle to play").
  // One style for the whole match, picked at its first choice by 600 sample games played to the end: 53.2% of 600 games against the Expert
  // without it (8 of Jeff's recorded deck pairs, 2 seeds; margin about 2). A new pick every round: 50.6% of 400, left out. Picks: as usual about
  // half the time, break every tie about a third, go big about a sixth. Jeff 2026-12-15: "I think its also best we make the playstyles".
  gameStyle: 1,
  // Reading the other side of the board, and what the card itself does (see `read` below).
  openFirst: 0, openSure: 0, beats: 0, loses: 0, flips: 0, dd: 0, etbDraw: 0, winDraw: 0, engineSave: 0, engineGo: 0,
  // How the deck's own make-up bends the numbers above (see `planFor` below).
  big_body: 0, big_power: 0, big_worthIt: 0, big_reserve: 0, big_chargeTo: 0, big_soonLate: 0, big_keepWaza: 0, big_cover: 0,
  waza_body: 0, waza_power: 0, waza_worthIt: 0, waza_reserve: 0, waza_chargeTo: 0, waza_soonLate: 0, waza_keepWaza: 0, waza_cover: 0,
  draw_body: 0, draw_power: 0, draw_worthIt: 0, draw_reserve: 0, draw_chargeTo: 0, draw_soonLate: 0, draw_keepWaza: 0, draw_cover: 0,
}
export type Weights = typeof WEIGHTS
/** The first values, kept for the tutorial's suggested moves so the lesson never changes. */
const CLASSIC: Weights = { ...(Object.fromEntries(Object.keys(WEIGHTS).map((k) => [k, 0])) as Weights), mullEarly: 2, mullCost: 3, chargeTo: 6, chargeMax: 9, chargeHand: 3, opensColor: 3, keepWaza: 3.2, wazaGlut: 1, twinWaza: 0.3, soonNow: 6, soonNext: 4, soonLate: 2, keepPower: 0.5, twin: 0.5, body: 4, power: 1, downed: 3.5, cover: 0.2, worthIt: 0.55, reserve: 1, reserveBodies: 2, openFirst: 0, openSure: 0, beats: 0, loses: 0, flips: 0, dd: 0, etbDraw: 0, winDraw: 0, engineSave: 0, engineGo: 0 }
/** Lets the bot lab give each seat its own numbers when it tests one set against another. */
export const seatWeights: [Weights | null, Weights | null] = [null, null]

/**
 * Game plans. Every deck wants something different: one goes big, one goes wide, one leans on Waza.
 * The bot reads its own deck list for three things and bends the numbers above to suit:
 *   big   how expensive its Horobeat are on average
 *   waza  how many Waza it runs
 *   draw  how many of its cards draw cards
 * Each is measured against a typical deck (0 means typical, about +1 or -1 at the extremes). A number
 * named like `big_power` says how much `power` grows (or shrinks) per point of `big`. They start at 0,
 * which means "one playbook for everyone", and are tuned by self-play in the bot lab.
 */
const TRAITS = ['big', 'waza', 'draw'] as const
const BENDS = ['body', 'power', 'worthIt', 'reserve', 'chargeTo', 'soonLate', 'keepWaza', 'cover'] as const
export function deckTraits(ids: string[]): Record<(typeof TRAITS)[number], number> {
  const cards = ids.map((id) => DEFS.get(id)).filter((d): d is NonNullable<typeof d> => !!d)
  const bodies = cards.filter((d) => d.type === 'Horobeat')
  const avg = bodies.length ? bodies.reduce((a, d) => a + d.cost, 0) / bodies.length : 4.2
  const clamp = (v: number) => Math.max(-2, Math.min(2, v))
  return {
    big: clamp((avg - 4.2) / 0.8),
    waza: clamp((cards.length - bodies.length - 9) / 4),
    draw: clamp((cards.filter((d) => /draw \d/i.test(d.effect || '')).length - 6.5) / 5),
  }
}
const bent = new WeakMap<object, Map<string, Weights>>()
/** The numbers this seat plays by: the given set, bent to suit the deck in that seat. */
function planFor(m: Match, p: Side, W: Weights) {
  let byDeck = bent.get(W)
  if (!byDeck) bent.set(W, (byDeck = new Map()))
  const ids = m.setup.decks[p]
  const key = ids.join(',')
  let out = byDeck.get(key)
  if (!out) {
    const t = deckTraits(ids)
    const w = { ...W } as Record<string, number>
    for (const k of BENDS) {
      let f = 1
      for (const tr of TRAITS) f += (w[`${tr}_${k}`] || 0) * t[tr]
      w[k] = Number.isInteger(W[k]) ? Math.max(0, Math.round(W[k] * f)) : +(W[k] * Math.max(0, f)).toFixed(4)
    }
    out = w as Weights
    byDeck.set(key, out)
  }
  return out
}

/** What a card's text says it does, as far as the habits care. Read once per card. */
const traits = new Map<string, { dd: boolean; etbDraw: number; winDraw: number }>()
function read(m: Match, uid: number) {
  const d = m.def(uid)
  let t = traits.get(d.id)
  if (!t) {
    const e = d.effect || ''
    t = { dd: /Double Damage/i.test(e), etbDraw: +(/enters play, draw (\d)/i.exec(e)?.[1] ?? 0), winDraw: +(/wins a battle[^●]*?draw (\d)/i.exec(e)?.[1] ?? 0) }
    traits.set(d.id, t)
  }
  return t
}

/** How much the CPU wants to hold on to a card in its hand. */
/** The most Ena an Overbeat onto one of my standing Horobeats saves (a card covering another pays only the difference). */
function overbeatDiscount(m: Match, p: Side) {
  let best = 0
  for (let l = 0; l < m.P(p).lines.length; l++) { const t = m.top(p, l); if (t != null) best = Math.max(best, m.costInLine(t)) }
  return best
}

// Card scores (lab test only, Jeff 2026-12-15: "will it improve your decisions for what to put as ena"): private scores per card name, handed in by
// the lab with setCardScores and never shipped. scoreKeep (Effort): while that Expert thinks, a card is worth keeping by scoreKeep x score / 100 more.
// scoreCharge (Effort): its turn search weighs only the scoreCharge lowest-scored cards as Ena (with no charge and the rules' own charge).
let cardScores: Record<string, number> | null = null
export function setCardScores(s: Record<string, number> | null) { cardScores = s }
let scoreKeep = 0
let scoreCharge = 0
const scoreOf = (m: Match, uid: number) => cardScores?.[m.name(uid)] ?? 0
function keepValue(m: Match, p: Side, uid: number, W: Weights) {
  return keepValue0(m, p, uid, W) + (scoreKeep && cardScores ? (scoreKeep * scoreOf(m, uid)) / 100 : 0)
}
function keepValue0(m: Match, p: Side, uid: number, W: Weights) {
  const P = m.P(p)
  const d = m.def(uid)
  const ena = P.ena.length
  const twins = P.hand.filter((u) => m.name(u) === d.name).length - 1
  if (d.type === 'Waza') return W.keepWaza - (P.hand.filter((u) => m.def(u).type === 'Waza').length > 2 ? W.wazaGlut : 0) - twins * W.twinWaza
  // farGap (0: off): a Horobeat that costs farGap or more Ena beyond what is charged now stays dead in hand for many rounds.
  if (W.farGap > 0 && !(W.farOut && playout) && d.cost - overbeatDiscount(m, p) * W.farOver - ena >= W.farGap && (!W.farPlain || !d.effect)) return W.farKeep - twins * W.twin
  const soon = d.cost <= ena + 1 ? W.soonNow : d.cost <= ena + 3 ? W.soonNext : W.soonLate
  return soon + (d.power / 10000) * W.keepPower - twins * W.twin
}

/**
 * What the learned charge habit reads about one charge option (Jeff, 2026-12-13: "train it on my recorded wins"). The last value marks Skip.
 * Fitted on Jeff's own charges in his recorded games (tools/bot-lab/learn), see CHARGE_NET.
 */
export function chargeFeatures(m: Match, i: number): number[] {
  const req = m.req!
  const x = req.opts[i]
  const p = req.p
  const P = m.P(p)
  const ena = P.ena.length
  const hand = P.hand
  const nW = hand.filter((u) => m.def(u).type === 'Waza').length
  const nH = hand.length - nW
  if (x.t !== 'charge' || x.uid == null) {
    const big = hand.filter((u) => m.def(u).type === 'Horobeat' && m.def(u).cost > ena).length
    return [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, ena / 6, big / 3, hand.length / 6]
  }
  const d = m.def(x.uid)
  const W = d.type === 'Waza' ? 1 : 0
  const H = 1 - W
  const twins = hand.filter((u) => m.name(u) === d.name).length - 1
  const have = new Set(P.ena.map((e) => m.def(e.uid).color))
  const sameColor = hand.filter((u) => u !== x.uid && m.def(u).color === d.color).length
  const opens = !have.has(d.color) && sameColor > 0 ? 1 : 0
  const gap = d.cost - overbeatDiscount(m, p) - ena
  const r = read(m, x.uid)
  return [
    W, W * nW / 3, W * (twins > 0 ? 1 : 0), W * (d.effect ? 1 : 0), W * d.cost / 3,
    H * Math.max(-3, Math.min(5, d.cost - ena)) / 3, H * (d.cost <= ena + 1 ? 1 : 0), H * (gap >= 3 ? 1 : 0), H * d.power / 10000, H * nH / 3,
    H * (twins > 0 ? 1 : 0), H * (d.effect ? 1 : 0), H * (r.dd || r.winDraw || r.etbDraw ? 1 : 0),
    opens, have.has(d.color) ? 1 : 0, sameColor / 3, d.trigger ? 1 : 0, Math.min(m.s.round, 8) / 8 * W, 0, 0, 0, 0,
  ]
}

/**
 * What the learned Summon Phase habit reads about one option (play a Horobeat on a line, or End Summon Phase). Fitted on Jeff's own choices, see MAIN_NET.
 */
export function mainFeatures(m: Match, i: number): number[] {
  const req = m.req!
  const x = req.opts[i]
  const p = req.p
  const o = (1 - p) as Side
  const P = m.P(p)
  const free = m.unused(p)
  const mine = m.countH(p), theirs = m.countH(o)
  const hd = (m.P(p).hearts.length - m.P(o).hearts.length) / 3
  const nW = P.hand.filter((u) => m.def(u).type === 'Waza').length
  const sure = m.s.first !== p ? 1 : 0
  const z = new Array(24).fill(0)
  if (x.t === 'end') {
    const canPlay = req.opts.filter((y) => y.t === 'play').length
    z.splice(0, 10, 1, free / 6, mine / 5, theirs / 5, nW / 3, Math.min(m.s.round, 8) / 8, hd, sure, canPlay / 6, mine >= 3 ? 1 : 0)
    return z
  }
  if (x.t !== 'play' || x.uid == null || x.line == null) { z[23] = 1; return z }
  const d = m.def(x.uid)
  const was = m.top(p, x.line)
  const wasP = was == null ? 0 : m.power(p, x.line)
  const across = m.top(o, x.line)
  const theirP = across == null ? 0 : m.power(o, x.line)
  const after = d.power + (x.via === 'over' ? 0 : 0)
  const cost = x.via === 'over' && was != null ? Math.max(0, d.cost - m.costInLine(was)) : d.cost
  const r = read(m, x.uid)
  z.splice(10, 13,
    x.via === 'over' ? 1 : 0, cost / 5, (free - cost) / 6, d.power / 10000,
    across == null ? 1 : 0, across != null && after > theirP ? 1 : 0, across != null && after > theirP && (was == null || wasP <= theirP) ? 1 : 0, across != null && after < theirP ? 1 : 0,
    x.line === 0 ? 1 : 0, r.dd || r.winDraw || r.etbDraw ? 1 : 0, was != null && m.isDown(p, x.line) ? 1 : 0, mine / 5, sure)
  return z
}

/**
 * What the learned battle habit reads about one option (pass, a Boost or a Waza on the line being fought). Fitted on Jeff's own choices, see BATTLE_NET.
 */
export function battleFeatures(m: Match, i: number): number[] {
  const req = m.req!
  const x = req.opts[i]
  const p = req.p
  const o = (1 - p) as Side
  const line = m.s.line
  const mine = m.power(p, line), theirs = m.top(o, line) == null ? -1 : m.power(o, line)
  const need = theirs < 0 ? -1 : theirs - mine
  const free = m.unused(p)
  const oh = m.P(o).hearts.length
  const z = new Array(26).fill(0)
  // Later lines I am winning or hold alone, and later lines I am losing.
  let ahead = 0, behind = 0
  for (let l = line + 1; l < 5; l++) { const a = m.top(p, l), b = m.top(o, l); if (a != null && (b == null || m.power(p, l) > m.power(o, l))) ahead++; else if (b != null && (a == null || m.power(p, l) < m.power(o, l))) behind++ }
  const ctx = [free / 6, m.unused(o) / 6, line === 0 ? 1 : 0, oh <= 2 ? 1 : 0, m.P(p).hearts.length / 5, ahead / 4, behind / 4, m.P(o).hand.length / 6]
  if (x.t === 'pass') {
    z.splice(0, 12, 1, need > 0 ? 1 : 0, need === 0 ? 1 : 0, need < 0 ? 1 : 0, ...ctx)
    return z
  }
  if ((x.t !== 'waza' && x.t !== 'boost') || x.uid == null) { z[25] = 1; return z }
  const zone = m.P(p).waza[line]
  zone.push({ uid: x.uid, boost: x.t === 'boost' })
  const gain = m.power(p, line) - mine - ((theirs < 0 ? 0 : m.power(o, line)) - Math.max(0, theirs))
  zone.pop()
  const d = m.def(x.uid)
  const cost = x.t === 'boost' ? 1 : d.cost
  const sc = m.rawScript(x.uid)
  const fx = sc.wazaOnUse || sc.wazaOnWin || sc.wazaExtraDamage || sc.wazaOnBattleEnd ? 1 : 0
  const B = x.t === 'boost' ? 1 : 0
  z.splice(12, 13, B, 1 - B, cost / 3, gain / 5000, need > 0 && gain > need ? 1 : 0, need >= 0 && gain === need && need > 0 ? 1 : 0, need < 0 ? 1 : 0, need > 0 && gain < need ? 1 : 0,
    (1 - B) * fx, B * (d.type === 'Waza' ? 1 : 0), (free - cost) / 6, (free - cost < m.unused(o) ? 1 : 0) * ahead / 4, line === 0 ? 1 : 0)
  return z
}

/** Weights for battleFeatures, fitted on 4,212 of Jeff's battle choices in 415 recorded games. Same choice as Jeff on held-out games: 75% (the rules: 69%). */
export const BATTLE_NET = [0.662, -0.138, -0.595, 1.395, -0.145, 0.164, -0.327, -0.438, 1.189, 0.786, -0.036, 0.06, -0.746, 0.084, -0.393, 0.507, 1.153, 0.353, -1.395, -1.368, 0.398, 0.0, 0.341, -0.189, 0.327, 0.0]
function learnedBattle(m: Match) {
  let best = 0, bestV = -Infinity
  for (let i = 0; i < m.req!.opts.length; i++) { const f = battleFeatures(m, i); let v = 0; for (let k = 0; k < f.length; k++) v += f[k] * BATTLE_NET[k]; if (v > bestV) { bestV = v; best = i } }
  return best
}

/** Weights for mainFeatures, fitted on 3,770 of Jeff's Summon Phase choices in 415 recorded games. Same choice as Jeff on held-out games: 48% (the rules: 44%). */
export const MAIN_NET = [-1.936, -1.143, 0.791, 0.791, 0.775, 1.824, 0.136, -0.133, 0.239, 0.178, -0.597, 0.202, 0.975, 0.173, -0.015, -0.567, 0.752, -0.071, 0.267, 0.078, 1.139, -0.791, 0.133, 0.0]
function learnedMain(m: Match) {
  let best = 0, bestV = -Infinity
  for (let i = 0; i < m.req!.opts.length; i++) { const f = mainFeatures(m, i); let v = 0; for (let k = 0; k < f.length; k++) v += f[k] * MAIN_NET[k]; if (v > bestV) { bestV = v; best = i } }
  return best
}

/** Weights for chargeFeatures, fitted on 2,489 of Jeff's charges in 415 recorded games (tools/bot-lab/learn/charge-fit.py). Same card as Jeff on held-out games: 39% (the rules: 30%). */
export const CHARGE_NET = [0.235, 0.233, 0.07, -0.703, 1.014, -0.681, -0.294, 0.308, -0.055, 0.448, 0.705, -0.442, -0.284, 0.4, -0.109, 0.3, 0.426, -0.784, -0.426, 0.239, -0.936, -0.568]
function learnedCharge(m: Match) {
  let best = 0, bestV = -Infinity
  for (let i = 0; i < m.req!.opts.length; i++) { const f = chargeFeatures(m, i); let v = 0; for (let k = 0; k < f.length; k++) v += f[k] * CHARGE_NET[k]; if (v > bestV) { bestV = v; best = i } }
  return best
}

/**
 * Is there a reason to stack this card on one that only just came down? Playing a small Horobeat and
 * covering it in the same turn costs the same Ena as playing the big one alone, and spends an extra card.
 * It is worth it only when a card cares about the stack, or it is the only way to pay the color.
 */
function stackingPays(m: Match, p: Side, uid: number, line: number, paying = true) {
  const P = m.P(p)
  const base = m.top(p, line)!
  const d = m.def(uid)
  const text = (u: number) => m.def(u).effect || ''
  if (/Overbeat onto this/i.test(text(base)) && !/is downed/i.test(text(base))) return true
  if (/cards? under(neath)? (this|it)/i.test(text(uid))) return true
  if (P.hand.some((u) => u !== uid && m.def(u).type === 'Waza' && /(1|2) or more cards underneath/i.test(text(u)))) return true
  // stackCheap (Jeff, review of game 503): a Horobeat whose cost goes up while it is in a line (Shinazui-sama: 2, 3 in a line) makes covering it cheaper
  // than playing the bigger card alone (Shinazui-sama 2, then Horobeast Shinazui for 2 more: 4 Ena instead of 5, and one more card under it).
  if (WEIGHTS.stackCheap && m.def(base).cost + Math.max(0, d.cost - m.costInLine(base)) < d.cost) return true
  // Covering a card of the same color waives the color requirement.
  return paying && !P.ena.some((e) => m.def(e.uid).color === d.color)
}

/** Paying to cover a Horobeat that came down this very turn, with nothing to gain from the stack. */
function coversFresh(m: Match, x: Opt) {
  const req = m.req!
  if (req.kind !== 'main' || x.t !== 'play' || x.via !== 'over' || x.uid == null || x.line == null) return false
  const st = m.P(req.p).lines[x.line]
  return !!st && !st.down && st.at === m.turnStamp() && !stackingPays(m, req.p, x.uid, x.line)
}

/**
 * On a free play (a trigger or an effect), covering a standing Horobeat when the same card could take
 * an empty line, unless the bigger card turns a losing line into a winning one.
 */
function coversOnFreePlay(m: Match, x: Opt) {
  const req = m.req!
  if (x.via !== 'over' || x.uid == null || x.line == null) return false
  if (x.t !== 'trig-play' && !(req.kind === 'pick' && x.t === 'play')) return false
  const p = req.p
  const st = m.P(p).lines[x.line]
  if (!st || st.down) return false
  if (!req.opts.some((y) => y.uid === x.uid && y.via === 'new')) return false
  if (stackingPays(m, p, x.uid, x.line, false)) return false
  const o = (1 - p) as Side
  if (m.top(o, x.line) == null) return true
  const theirs = m.power(o, x.line)
  return !(m.power(p, x.line) <= theirs && m.def(x.uid).power > theirs)
}
const wasteful = (m: Match, x: Opt) => coversFresh(m, x) || coversOnFreePlay(m, x)

/**
 * Adding power to a line that is already being won, or that has no one across from it. Passing loses
 * nothing: if the opponent answers, the turn comes back before the battle is settled. Waza that do
 * something besides add power are left to judgement.
 */
function needless(m: Match, x: Opt) {
  const req = m.req!
  if (req.kind !== 'battle' || (x.t !== 'waza' && x.t !== 'boost') || x.uid == null) return false
  const p = req.p
  const o = (1 - p) as Side
  const line = m.s.line
  if (m.top(o, line) != null && m.power(p, line) <= m.power(o, line)) return false
  const top = m.top(p, line)
  if (x.t === 'boost') return !(top != null && m.sc(top).onBoostUsed)
  const sc = m.rawScript(x.uid)
  // A Waza that does something besides power is not needless on a won line: more damage to the player, back to hand or Ena readied when the battle ends (daily study 2026-12-08).
  return !sc.wazaOnUse && !sc.wazaOnWin && !(WEIGHTS.wonThink && (sc.wazaExtraDamage || sc.wazaOnBattleEnd)) && !(top != null && m.sc(top).onWazaUsed)
}

/** Ending the Summon Phase with no Horobeat of its own on the board when one could have been played to a line. */
function passesWithEmptyBoard(m: Match, x: Opt) {
  const req = m.req!
  if (req.kind !== 'main' || x.t !== 'end') return false
  return m.countH(req.p) === 0 && req.opts.some((y) => y.t === 'play' && y.via === 'new')
}

/** How many cards the player's standing Horobeat draw when they win a battle (a draw engine, like Horobeast Jumbo). */
function drawEngine(m: Match, p: Side) {
  let n = 0
  for (let l = 0; l < 5; l++) { const t = m.top(p, l); if (t != null && !m.isDown(p, l)) n += read(m, t).winDraw }
  return n
}
/** Ending the very first Summon Phase without a Horobeat when one could have been played. An early body sets the board up. */
function skipsTurnOne(m: Match, x: Opt) {
  const req = m.req!
  return req.kind === 'main' && x.t === 'end' && m.s.round === 1 && m.countH(req.p) === 0 && req.opts.some((y) => y.t === 'play' && y.via === 'new')
}

/** What each Boost or Waza on offer would add to the line right now, and what it costs. */
function powerPlays(m: Match, p: Side, line: number, opts: Opt[]) {
  const o = (1 - p) as Side
  const zone = m.P(p).waza[line]
  const mine = m.power(p, line)
  const theirs = m.power(o, line)
  return opts.map((x, i) => {
    if ((x.t !== 'waza' && x.t !== 'boost') || x.uid == null) return null
    zone.push({ uid: x.uid, boost: x.t === 'boost' })
    const gain = m.power(p, line) - mine - (m.power(o, line) - theirs)
    zone.pop()
    return { i, gain, cost: x.t === 'boost' ? 1 : m.def(x.uid).cost }
  }).filter((x): x is { i: number; gain: number; cost: number } => !!x && x.gain > 0)
}

/**
 * Adding power to a line that stays lost: even everything affordable would not catch up. Waza that do
 * something besides add power are left to judgement.
 */
/** Waza whose only effect on use is drawing 1 card. */
const DRAW_ONLY_WAZA = new Set(['Telepathy'])
/** Horobeat that destroy the one they beat when their power is at least double. */
const DESTROYS_AT_DOUBLE = new Set(['Blaze Overbeat Shinazuisho'])
function hopelessPower(m: Match, x: Opt) {
  const req = m.req!
  if (req.kind !== 'battle' || (x.t !== 'waza' && x.t !== 'boost') || x.uid == null) return false
  const p = req.p
  const o = (1 - p) as Side
  const line = m.s.line
  if (m.top(o, line) == null || m.power(p, line) >= m.power(o, line)) return false
  // Against a Horobeat that destroys what it beats by double, more power can still save ours.
  const theirs = m.top(o, line)!
  if (DESTROYS_AT_DOUBLE.has(m.def(theirs).name) && m.power(p, line) * 2 <= m.power(o, line)) return false
  const top = m.top(p, line)
  if (x.t === 'boost') {
    if (top != null && m.sc(top).onBoostUsed) return false
  } else {
    const sc = m.rawScript(x.uid)
    // An effect on winning never happens on a lost line. A Waza that only draws 1 when used is no better
    // than keeping the Ena: unused Ena draws at the End Phase anyway, and the Waza itself is kept.
    const onUse = sc.wazaOnUse && !DRAW_ONLY_WAZA.has(m.def(x.uid).name)
    if (onUse || (top != null && m.sc(top).onWazaUsed)) return false
  }
  let budget = m.unused(p)
  let total = 0
  for (const y of powerPlays(m, p, line, req.opts).sort((a, b) => b.gain / b.cost - a.gain / a.cost)) if (y.cost <= budget) { budget -= y.cost; total += y.gain }
  return m.power(p, line) + total < m.power(o, line)
}

/** Cards whose entry plays another card from the hand for free, and which cards they can play. */
const FREE_PLAYERS: Record<string, (m: Match, uid: number) => boolean> = {
  'Gather, Brethren! Leo & Jin': (m, u) => { const d = m.def(u); return d.type === 'Horobeat' && d.color === 'Red' && d.cost <= 2 },
}
/**
 * A play of a card that costs Ena, when another affordable card in hand would put it into play for free
 * on entering (and there would still be room for it). Playing that card first gets both for less.
 * Returns the option to play instead, or -1.
 */
function freePlayFirst(m: Match, x: Opt, budget = m.unused(m.req!.p)): number {
  const req = m.req!
  if (req.kind !== 'main' || x.t !== 'play' || x.uid == null) return -1
  const p = req.p
  const empties = m.P(p).lines.filter((st) => !st).length
  return req.opts.findIndex((y) => {
    if (y.t !== 'play' || y.uid == null || y.uid === x.uid) return false
    const can = FREE_PLAYERS[m.def(y.uid).name]
    if (!can || !can(m, x.uid!)) return false
    const cost = y.via === 'new' ? m.def(y.uid).cost : Math.max(0, m.def(y.uid).cost - m.costInLine(m.top(p, y.line!)!))
    if (cost > budget) return false
    // Room for the free one afterwards: an empty line left, or the line it was going to cover.
    if (x.via === 'new') return empties >= (y.via === 'new' ? 2 : 1)
    return !(y.via === 'over' && y.line === x.line)
  })
}
const paysForFreePlay = (m: Match, x: Opt) => freePlayFirst(m, x) >= 0
/** Paying for a Horobeat that was offered for free earlier this same turn and turned down. */
function paysAfterDeclining(m: Match, x: Opt) {
  const req = m.req!
  const d = m.declinedFree
  return req.kind === 'main' && x.t === 'play' && x.uid != null && !!d && d.stamp === m.turnStamp() && d.uids.includes(x.uid)
}

/** Turning down a free play from the hand (Gather, Brethren! Leo & Jin) when there is room to take it. */
function declinesFreePlay(m: Match, x: Opt) {
  const req = m.req!
  return req.kind === 'pick' && x.t === 'no' && /from your hand for free\?$/.test(req.text) && req.opts.some((y) => y.t === 'play')
}

/** Turning down a free card: a Waza back from the Graveyard, a draw, or a card taken from the deck. */
const FREE_CARD = /from your Graveyard to your hand\?|to draw 1\?|into your hand\?/
function declinesFreeCard(m: Match, x: Opt) {
  const req = m.req!
  if (req.kind !== 'pick' || x.t !== 'no' || !FREE_CARD.test(req.text)) return false
  // Drawing from a nearly empty deck can lose the match, so that is left to judgement.
  return /Graveyard/.test(req.text) || m.P(req.p).deck.length > 6
}

/**
 * What the computer has been taught. Each entry is a mistake a player spotted, written as a test on
 * one choice. Normal avoids them by habit. Hard and Expert never consider a `forbid` one (it can never
 * be right); the others are usually wrong, so they are weighed and chosen only when clearly better. The bot lab
 * (tools/bot-lab) counts how often each one happens and keeps saved positions to check against.
 */
export const MISTAKES: { id: string; taught: string; what: string; forbid: boolean; is: (m: Match, x: Opt) => boolean }[] = [
  { id: 'cover-fresh', taught: '2026-11-22', what: 'Plays a Horobeat and covers it in the same turn with nothing gained from the stack', forbid: true, is: coversFresh },
  { id: 'cover-on-free-play', taught: '2026-11-22', what: 'On a trigger or free play, covers a standing Horobeat when an empty line was open and the line was not being lost', forbid: false, is: coversOnFreePlay },
  { id: 'needless-power', taught: '2026-11-22', what: 'Uses a Boost or a power-only Waza on a line it is already winning, or with no one across', forbid: true, is: needless },
  { id: 'pass-with-empty-board', taught: '2026-11-22', what: 'Ends its Summon Phase with no Horobeat on the board when it could have played one', forbid: false, is: passesWithEmptyBoard },
  { id: 'hopeless-power', taught: '2026-11-22', what: 'Uses a Boost or a power-only Waza (or one that only draws 1, like Telepathy) on a line that stays lost even with everything it can afford', forbid: true, is: hopelessPower },
  { id: 'pay-for-free-play', taught: '2026-11-29', what: 'Pays for a Horobeat that another card in hand would have played for free (Gather, Brethren! Leo & Jin, then the level 2)', forbid: false, is: paysForFreePlay },
  { id: 'decline-free-play', taught: '2026-11-29', what: 'Turns down a free play from the hand (and often pays for the same card a moment later)', forbid: false, is: declinesFreePlay },
  { id: 'pay-after-declining', taught: '2026-11-29', what: 'Pays for a Horobeat it turned down playing for free earlier the same turn', forbid: true, is: paysAfterDeclining },
  { id: 'decline-free-card', taught: '2026-11-29', what: 'Turns down a free card: a Waza back from the Graveyard, a draw from revealing, or a Waza from the top 5', forbid: true, is: declinesFreeCard },
  { id: 'skip-turn-one', taught: '2026-11-23', what: 'Ends its first Summon Phase without playing a Horobeat when it could have', forbid: true, is: skipsTurnOne },
]

/** One play in a planned Summon Phase. A plan is a list of these, and always finishes by ending the phase. */
type Step = { uid: number; via: Opt['via']; line?: number }
const MAX_PLANS = 5
const MAX_NODES = 40

/** A copy of the match for thinking ahead. Imagined games always pay Ena automatically, even if the player pays by hand. */
function imagined(real: Match, path: number[] = []) {
  const m = Match.replay(real.setup, real.answers)
  m.manualPay = [false, false]
  const st = styleOf(real)
  if (st) setStyle(m, st)
  const rs = roundStyleOf(real)
  if (rs) setRoundStyle(m, rs)
  const g = giveOf(real)
  if (g) setGive(m, g)
  for (const a of path) m.answer(a)
  return m
}

/**
 * Every sensible way to spend this Summon Phase with the cards in hand right now, as whole plans.
 * The first plan is always what the Normal habits would do. Plans that end with the same board,
 * hand and Ena are the same plan (the order the cards went down in does not matter).
 */
function turnPlans(real: Match, rnd: () => number): Step[][] {
  const me = real.req!.p
  const stamp = real.turnStamp()
  const inHand = new Set(real.P(me).hand)
  const at = (path: number[]) => imagined(real, path)
  const mine = (m: Match) => !!m.req && m.req.p === me && m.turnStamp() === stamp
  // Answer the small questions a play raises (targets, "use this effect?") the way the habits would.
  const settle = (m: Match, path: number[]) => {
    for (let n = 0; n < 12 && m.req && m.req.kind !== 'main' && m.turnStamp() === stamp && m.s.phase === real.s.phase; n++) {
      const c = m.req.opts.length <= 1 ? 0 : habit(m, 'normal', rnd)
      path.push(c)
      m.answer(c)
    }
    return mine(m) && m.req!.kind === 'main'
  }
  const sign = (m: Match) => {
    const P = m.P(me)
    return P.lines.map((st) => (st ? st.cards.map((u) => m.s.cards[u]).join('+') + (st.down ? 'd' : '') : '-')).sort().join('|') + '#' + [...P.hand].map((u) => m.s.cards[u]).sort().join(',') + '#' + m.unused(me)
  }
  const plans: Step[][] = []
  const seen = new Set<string>()
  // What the habits would do, first.
  {
    const m = at([])
    const steps: Step[] = []
    for (let n = 0; n < 8 && mine(m) && m.req!.kind === 'main'; n++) {
      const c = habit(m, 'normal', rnd)
      const o = m.req!.opts[c]
      if (o.t !== 'play') break
      steps.push({ uid: o.uid!, via: o.via, line: o.line })
      m.answer(c)
      if (!settle(m, [])) break
    }
    plans.push(steps)
  }
  let nodes = 0
  const walk = (path: number[], steps: Step[]) => {
    if (plans.length >= MAX_PLANS || nodes++ > MAX_NODES) return
    const m = at(path)
    if (!(mine(m) && m.req!.kind === 'main')) return
    const key = sign(m)
    if (seen.has(key)) return
    seen.add(key)
    // Stopping here is a plan of its own.
    const same = (a: Step[], b: Step[]) => a.length === b.length && a.every((x, i) => x.uid === b[i].uid && x.via === b[i].via && x.line === b[i].line)
    if (!plans.some((pl) => same(pl, steps))) plans.push(steps)
    m.req!.opts.forEach((o, i) => {
      if (o.t !== 'play' || o.uid == null || !inHand.has(o.uid)) return
      if (MISTAKES.some((k) => k.forbid && k.is(m, o))) return
      const next = [...path, i]
      const child = at(next)
      if (!settle(child, next)) return
      walk(next, [...steps, { uid: o.uid, via: o.via, line: o.line }])
    })
  }
  walk([], [])
  return plans
}

/** Carry a plan out on a copy of the match (whose hidden cards may have been reshuffled), then end the phase. */
function followPlan(m: Match, me: Side, stamp: number, steps: Step[], rnd: () => number) {
  const here = () => !!m.req && m.req.p === me && m.turnStamp() === stamp
  const settle = () => { for (let n = 0; n < 12 && here() && m.req!.kind !== 'main'; n++) m.answer(m.req!.opts.length <= 1 ? 0 : habit(m, 'normal', rnd)) }
  for (const st of steps) {
    settle()
    if (!here() || m.req!.kind !== 'main') return
    const i = m.req!.opts.findIndex((o) => o.t === 'play' && o.uid === st.uid && o.via === st.via && o.line === st.line)
    if (i < 0) return
    m.answer(i)
  }
  settle()
  if (here() && m.req!.kind === 'main') {
    const end = m.req!.opts.findIndex((o) => o.t === 'end')
    if (end >= 0) m.answer(end)
  }
}

/** Hard and Expert in the Summon Phase: weigh whole turns against each other, then make the first play of the best one. */
function planTurn(real: Match, e: Effort, rnd: () => number): number | null {
  const me = real.req!.p
  const stamp = real.turnStamp()
  const plans = turnPlans(real, rnd)
  if (plans.length < 2) return null
  const base = searchGame(real, !e.lean, e.judge ?? 0, e.judgeNet as typeof JUDGE_NET | undefined)
  const first = (i: number) => (plans[i].length ? real.req!.opts.findIndex((o) => o.t === 'play' && o.uid === plans[i][0].uid && o.via === plans[i][0].via && o.line === plans[i][0].line) : real.req!.opts.findIndex((o) => o.t === 'end'))
  const fresh = new WeakSet<Match>()
  const game: SearchGame<Match> = {
    ...base,
    copy: () => { const m = base.copy(); fresh.add(m); return m },
    // The first answer on a copy is "follow this plan"; after that the match is played out as usual.
    answer: (m, i) => { if (fresh.has(m)) { fresh.delete(m); followPlan(m, me, stamp, plans[i], rnd) } else m.answer(i) },
    skip: undefined,
    doubt: (i) => { const o = real.req!.opts[first(i)]; return !!o && MISTAKES.some((k) => !k.forbid && k.is(real, o)) },
  }
  const pick = searchChoice(game, plans.length, 0, e, rnd)
  const choice = first(pick)
  return choice >= 0 ? choice : null
}

/** HORO-BEAT for whole-turn planning: a player's turn is its own Summon Phase. Plans branch on every option the rules allow (the habits' own choice first); moves the bot was taught are never right are left out. */
export function turnGame(real: Match, flat: boolean, rounds: number, net = JUDGE_NET): TurnGame<Match> {
  const me = real.req!.p
  return {
    ...searchGame(real, flat, rounds, net ?? JUDGE_NET),
    me,
    history: real.answers,
    id: `hb|${real.setup.seed}`,
    turn: (m) => (m.req && m.s.phase === 'summon' && m.s.active === me ? `r${m.s.round}` : null),
    mine: (m) => !!m.req && m.req.p === me,
    rank: (m, rnd) => {
      const fav = habit(m, 'normal', rnd)
      const ok = m.req!.opts.map((_, j) => j).filter((j) => j !== fav && !MISTAKES.some((k) => k.forbid && k.is(m, m.req!.opts[j])))
      return [fav, ...ok]
    },
    key: (m, i) => { const o = m.req!.opts[i]; return `${m.req!.kind}|${o.t}|${o.label}|${o.uid != null ? m.s.cards[o.uid] : ''}|${o.line ?? ''}|${o.side ?? ''}|${o.via ?? ''}` },
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Turn search (Jeff, 2026-12-13: "its whole turn planning for the best available play"). At the start of its Summon Phase, Expert lists every
// different way to play the turn: each card it could charge as Ena (or no charge), then every set of Horobeats it could play and where, including
// playing fewer or none to keep Ena for the Ena Draw and the battles. Turns that end with the same board, hand and Ena are one turn, whatever the
// order. The list is made in an imagined deal (the hidden cards reshuffled), so it never uses what Expert cannot see. Each turn is then played out
// in sample games with both real deck lists (the other player's hidden cards re-dealt from its own deck every time, the same deals for every turn),
// through the battles to the next round, where the position judge reads the board. Expert plays the turn that does best, step by step; if the game
// goes somewhere the plan did not foresee, it goes back to thinking one choice at a time.
type Turn = { charge?: number | null; steps: Step[] }
/** For the lab: turns searched, turns weighed in all, turns chosen that are not the rules' own, plans broken by a surprise. */
export const turnSearchStats = { turns: 0, weighed: 0, changed: 0, broke: 0 }
/** On the site (WEIGHTS.turnSearch): sample games for one turn's search and the longest it may take. */
export const TURN_SEARCH = { sims: 6000, ms: 7500 }
const searchedTurns = new Map<string, Turn & { at: number; sig: string; given: Map<number, { i: number; sig: string }>; mains: number; broken?: boolean }>()
function turnSign(m: Match, me: Side) {
  const P = m.P(me)
  return P.lines.map((st) => (st ? st.cards.map((u) => m.s.cards[u]).join('+') + (st.down ? 'd' : '') : '-')).sort().join('|') + '#' + [...P.hand].map((u) => m.s.cards[u]).sort().join(',') + '#' + m.unused(me) + '/' + P.ena.length + '#' + P.grave.length
}
/** Every different way to play this Summon Phase, the rules' own turn first. */
function everyTurn(real: Match, cap: number, rnd: () => number): Turn[] {
  const me = real.req!.p
  const stamp = real.turnStamp()
  const sg = searchGame(real)
  const seed = Math.floor(rnd() * 2 ** 31)
  const at = (path: number[]) => { const m = sg.copy(); sg.hide(m, rng(seed)); for (const a of path) m.answer(a); return m }
  const here = (m: Match) => !!m.req && m.turnStamp() === stamp && m.s.phase === 'summon'
  const atMain = (m: Match) => here(m) && m.req!.p === me && m.req!.kind === 'main'
  // The small questions a play raises (targets, "use this effect?") are answered the way the habits would.
  const settle = (m: Match, path: number[]) => {
    const r = rng(seed + 31 + path.length)
    for (let n = 0; n < 12 && here(m) && !(m.req!.p === me && (m.req!.kind === 'main' || m.req!.kind === 'charge')); n++) {
      const c = m.req!.opts.length <= 1 ? 0 : habit(m, 'normal', r)
      path.push(c)
      m.answer(c)
    }
    return atMain(m)
  }
  const out: Turn[] = []
  const seen = new Set<string>()
  // The rules' own turn first.
  {
    const m = at([])
    const r = rng(seed + 7)
    let charge: number | null | undefined
    const steps: Step[] = []
    for (let n = 0; n < 40 && here(m) && m.req!.p === me; n++) {
      const req = m.req!
      const c = req.opts.length <= 1 ? 0 : habit(m, 'normal', r)
      const o = req.opts[c]
      if (req.kind === 'charge') charge = o.t === 'skip' ? null : o.uid!
      else if (req.kind === 'main') { if (o.t !== 'play') break; steps.push({ uid: o.uid!, via: o.via, line: o.line }) }
      m.answer(c)
    }
    seen.add(turnSign(m, me))
    out.push({ charge, steps })
  }
  const start = at([])
  const charges: (number | null | undefined)[] = []
  if (start.req!.kind === 'charge') {
    const ids = new Set<string>()
    for (const o of start.req!.opts) {
      if (o.t === 'skip') charges.push(null)
      else if (o.uid != null && !ids.has(start.s.cards[o.uid])) { ids.add(start.s.cards[o.uid]); charges.push(o.uid) }
    }
    // scoreCharge (lab test): only the lowest-scored cards are weighed as Ena, besides no charge and the rules' own charge.
    if (scoreCharge > 0 && cardScores) {
      const own = out[0]?.charge
      const cards = charges.filter((c): c is number => c != null).sort((a, b) => scoreOf(start, a) - scoreOf(start, b))
      const keep = new Set(cards.slice(0, scoreCharge).map((c) => start.s.cards[c]))
      if (own != null) keep.add(start.s.cards[own])
      for (let i = charges.length - 1; i >= 0; i--) { const c = charges[i]; if (c != null && !keep.has(start.s.cards[c])) charges.splice(i, 1) }
    }
  } else if (start.req!.kind === 'main') charges.push(undefined)
  else return out
  const perCharge = Math.max(8, Math.ceil((cap * 2) / charges.length))
  for (const c of charges) {
    const path0: number[] = []
    if (c !== undefined) path0.push(start.req!.opts.findIndex((o) => (c === null ? o.t === 'skip' : o.uid === c)))
    const m0 = at(path0)
    if (!settle(m0, path0)) {
      const k = turnSign(m0, me)
      if (!seen.has(k)) { seen.add(k); out.push({ charge: c, steps: [] }) }
      continue
    }
    // Breadth first, so every charge gets its share of the list.
    let nodes = 0
    const queue: { m: Match; path: number[]; steps: Step[] }[] = [{ m: m0, path: path0, steps: [] }]
    while (queue.length && out.length < cap && nodes < perCharge) {
      const { m, path, steps } = queue.shift()!
      const end = m.req!.opts.find((o) => o.t === 'end')
      const k = turnSign(m, me)
      // Stopping here is a turn of its own (unless stopping is never right, like an empty board on turn 1).
      if (!seen.has(k) && !(end && MISTAKES.some((x) => x.forbid && x.is(m, end)))) { seen.add(k); out.push({ charge: c, steps }) }
      m.req!.opts.forEach((o, i) => {
        if (o.t !== 'play' || o.uid == null || nodes >= perCharge) return
        if (MISTAKES.some((x) => x.forbid && x.is(m, o))) return
        nodes++
        const next = [...path, i]
        const step = { uid: o.uid, via: o.via, line: o.line }
        let child: Match
        try { child = at(next) } catch { return }
        if (settle(child, next)) queue.push({ m: child, path: next, steps: [...steps, step] })
        else {
          const k2 = turnSign(child, me)
          if (!seen.has(k2) && out.length < cap) { seen.add(k2); out.push({ charge: c, steps: [...steps, step] }) }
        }
      })
    }
  }
  return out
}
/** Play one listed turn on a copy of the match (hidden cards possibly reshuffled), then end the phase. */
function playTurn(m: Match, me: Side, stamp: number, t: Turn, rnd: () => number) {
  if (t.charge !== undefined && m.req && m.req.p === me && m.turnStamp() === stamp && m.req.kind === 'charge') {
    const i = m.req.opts.findIndex((o) => (t.charge === null ? o.t === 'skip' : o.uid === t.charge))
    m.answer(i >= 0 ? i : habit(m, 'normal', rnd))
  }
  followPlan(m, me, stamp, t.steps, rnd)
}
/** Expert's choice by turn search, or null to think one choice at a time (not its Summon Phase, or the plan no longer fits). */
function searchTurn(real: Match, e: Effort, rnd: () => number): number | null {
  const req = real.req!
  const me = req.p
  if (real.s.phase !== 'summon' || real.s.active !== me) return null
  const key = `${real.setup.seed}|${me}|${real.s.round}`
  const n = real.answers.length
  let t = searchedTurns.get(key)
  if (t && (n < t.at || real.answers.slice(0, t.at).join(',') !== t.sig)) { searchedTurns.delete(key); t = undefined }
  // A step already given is given again only on the same game path (after an Undo, or a replay that went another way, the plan is made again).
  const was = t?.given.get(n)
  if (was && was.sig === real.answers.join(',')) return was.i
  if (was) { searchedTurns.delete(key); t = undefined }
  if (!t) {
    if (req.kind !== 'charge' && req.kind !== 'main') return null
    const list = everyTurn(real, e.turnSearchCap ?? 40, rnd)
    if (list.length < 2) return null
    const stamp = real.turnStamp()
    const base = searchGame(real, !e.lean, e.turnSearchJudge ?? e.judge ?? 0, e.judgeNet as typeof JUDGE_NET | undefined)
    // turnSearchJudge 0.5: the sample games stop at the start of the next round and the judge reads the board.
    if (e.turnSearchJudge === 0.5) { const r = real.s.round; base.stop = (m) => m.s.round > r && m.s.winner == null }
    const fresh = new WeakSet<Match>()
    const sg: SearchGame<Match> = {
      ...base,
      copy: () => { const m = base.copy(); fresh.add(m); return m },
      // The first answer on a copy is "play this whole turn"; after that the match goes on by habit.
      answer: (m, i) => { if (fresh.has(m)) { fresh.delete(m); playTurn(m, me, stamp, list[i], rnd) } else m.answer(i) },
      options: (m) => (fresh.has(m) ? list.length : m.req!.opts.length),
      skip: undefined,
      doubt: e.turnSearchTrust ? (i) => i !== 0 : undefined,
    }
    const pick = searchChoice(sg, list.length, 0, { ...e, sims: e.turnSearch!, ms: e.turnSearchMs ?? 5000, stats: undefined }, rnd)
    turnSearchStats.turns++
    turnSearchStats.weighed += list.length
    if (pick) turnSearchStats.changed++
    t = { ...list[pick], at: n, sig: real.answers.join(','), given: new Map(), mains: 0 }
    searchedTurns.set(key, t)
    if (searchedTurns.size > 64) searchedTurns.delete(searchedTurns.keys().next().value as string)
  }
  if (t.broken) return null
  let i = -1
  if (req.kind === 'charge') {
    if (t.charge === undefined) { t.broken = true; return null }
    const id = t.charge === null ? null : real.s.cards[t.charge]
    i = req.opts.findIndex((o) => (id === null ? o.t === 'skip' : o.t === 'charge' && real.s.cards[o.uid!] === id))
  } else if (req.kind === 'main') {
    const st = t.steps[t.mains]
    i = st ? req.opts.findIndex((o) => o.t === 'play' && o.uid === st.uid && o.via === st.via && o.line === st.line) : req.opts.findIndex((o) => o.t === 'end')
    if (i >= 0) t.mains++
  } else return null
  if (i < 0) { t.broken = true; turnSearchStats.broke++; return null }
  t.given.set(n, { i, sig: real.answers.join(',') })
  return i
}

// Battle search (Jeff, 2026-12-13: Boost and Waza, "use up all your opponent's resources, or save it for the next, or go for the Ena Draw").
// At its first battle choice of a round, Expert weighs which of its lines to fight for and which to give up (spend nothing there, keeping the
// cards and Ena for other lines, the Ena Draw and the next round): every set of its lines still to be fought is played out in sample games, the
// same way as the turns above. On the lines it fights for it still thinks one choice at a time (which Boost or Waza, in what order, or pass).
type Give = { p: Side; round: number; lines: number[] }
const GIVE_KEY = '__give'
function giveOf(m: Match): Give | undefined { return (m as unknown as Record<string, Give | undefined>)[GIVE_KEY] }
function setGive(m: Match, g: Give | undefined) { (m as unknown as Record<string, Give | undefined>)[GIVE_KEY] = g }
export const battleSearchStats = { rounds: 0, weighed: 0, gaveUp: 0 }
const battlePlans = new Map<string, Give & { at: number; sig: string }>()
function searchBattle(real: Match, e: Effort, rnd: () => number) {
  const req = real.req!
  const me = req.p
  if (req.kind !== 'battle' || real.s.phase !== 'battle') return
  const key = `${real.setup.seed}|${me}|${real.s.round}`
  const n = real.answers.length
  let g = battlePlans.get(key)
  if (g && (n < g.at || real.answers.slice(0, g.at).join(',') !== g.sig)) { battlePlans.delete(key); g = undefined }
  if (!g) {
    const lines: number[] = []
    for (let l = real.s.line; l < 5; l++) if (real.top(me, l) != null) lines.push(l)
    const list: number[][] = []
    for (let mask = 0; mask < 1 << lines.length; mask++) list.push(lines.filter((_, i) => mask & (1 << i)))
    let pick = 0
    if (list.length > 1) {
      const base = searchGame(real, !e.lean, e.judge ?? 0, e.judgeNet as typeof JUDGE_NET | undefined)
      const fresh = new WeakSet<Match>()
      const round = real.s.round
      const sg: SearchGame<Match> = {
        ...base,
        copy: () => { const m = base.copy(); setGive(m, undefined); fresh.add(m); return m },
        // The first answer on a copy is "give up these lines"; the copy then goes on by habit, which spends nothing on them.
        answer: (m, i) => { if (fresh.has(m)) { fresh.delete(m); setGive(m, { p: me, round, lines: list[i] }); m.answer(habit(m, 'normal', rnd)) } else m.answer(i) },
        options: (m) => (fresh.has(m) ? list.length : m.req!.opts.length),
        skip: undefined,
        doubt: e.battleSearchTrust ? (i) => i !== 0 : undefined,
      }
      pick = searchChoice(sg, list.length, 0, { ...e, sims: e.battleSearch!, ms: e.turnSearchMs ?? 5000, stats: undefined }, rnd)
      battleSearchStats.rounds++
      battleSearchStats.weighed += list.length
      battleSearchStats.gaveUp += list[pick].length
    }
    g = { p: me, round: real.s.round, lines: list[pick], at: n, sig: real.answers.join(',') }
    battlePlans.set(key, g)
    if (battlePlans.size > 64) battlePlans.delete(battlePlans.keys().next().value as string)
  }
  setGive(real, { p: g.p, round: g.round, lines: g.lines })
}

// ---------------------------------------------------------------------------------------------------------------------
// Game styles (Jeff, 2026-12-13). At the start of each of its Summon Phases and of each Battle Phase, Expert chooses how to play the whole phase:
// in the Summon Phase go on as usual, go wide (fill lines with cheap bodies), go big (the most power) or save Ena for the Ena Draw and the battles;
// in the Battle Phase go on as usual, save everything for the Ena Draw and the next round, spend only on the lines that matter most, or break every tie.
// Each style is played out in sample games with both real deck lists (the hidden cards re-dealt), so the choice comes from its own deck, the
// opponent's deck and the board, not from a fixed plan per color. The chosen style then shapes every move of that phase; one-choice thinking
// can still overrule a single move when its sample games show another clearly ahead.
export const STYLES: Record<'summon' | 'battle', { id: string; label: string; w: Partial<Weights> }[]> = {
  summon: [
    { id: 'usual', label: 'as usual', w: {} },
    { id: 'wide', label: 'go wide', w: { body: 4, power: 1, worthIt: 0.35, reserve: 0 } },
    { id: 'big', label: 'go big', w: { body: 0.5, power: 3.5 } },
    { id: 'save', label: 'save Ena', w: { hold: 3 } },
  ],
  battle: [
    { id: 'usual', label: 'as usual', w: {} },
    { id: 'save', label: 'save cards and Ena', w: { battleSave: 1 } },
    { id: 'key', label: 'only the key lines', w: { battleKey: 1 } },
    { id: 'all', label: 'break every tie', w: { tiePass: 0 } },
    { id: 'guard', label: 'guard the won lines', w: { battleGuard: 1 } },
  ],
}
type StyleNow = { p: Side; stamp: number; id: string; w: Partial<Weights> }
/** Which phase a style is for: a player's own Summon Phase, or the round's Battle Phase. -1 outside them. */
function phaseStamp(m: Match, p: Side) {
  if (m.s.phase === 'summon') return m.s.active === p ? m.s.round * 10 + p : -1
  if (m.s.phase === 'battle') return m.s.round * 10 + 5
  return -1
}
const STYLE_KEY = '__style'
function styleOf(m: Match): StyleNow | undefined { return (m as unknown as Record<string, StyleNow | undefined>)[STYLE_KEY] }
function setStyle(m: Match, st: StyleNow | undefined) { (m as unknown as Record<string, StyleNow | undefined>)[STYLE_KEY] = st }
/** The style chosen in a real match, remembered between choices (the site rebuilds the match for every choice). Keyed by deal and player, checked against the answers. */
const chosen = new Map<string, StyleNow & { at: number; sig: string }>()
export const styleStats = { summon: {} as Record<string, number>, battle: {} as Record<string, number> }
const styled = new WeakMap<object, Map<string, Weights>>()
function withStyle(W: Weights, st: StyleNow) {
  let byStyle = styled.get(W)
  if (!byStyle) styled.set(W, (byStyle = new Map()))
  let out = byStyle.get(st.id + st.stamp % 10)
  if (!out) { out = { ...W, ...st.w } as Weights; byStyle.set(st.id + st.stamp % 10, out) }
  return out
}
/** Expert: the style for the phase being played, chosen now by sample games if not chosen yet. */
function pickStyle(real: Match, e: Effort, rnd: () => number) {
  const me = real.req!.p
  const stamp = phaseStamp(real, me)
  if (stamp < 0 || (e.stylePhase && e.stylePhase !== real.s.phase)) return
  const key = `${real.setup.seed}|${me}|${stamp}`
  const was = chosen.get(key)
  if (was && real.answers.length >= was.at && real.answers.slice(0, was.at).join(',') === was.sig) { setStyle(real, was); return }
  const list = real.s.phase === 'summon' ? STYLES.summon : STYLES.battle
  const base = searchGame(real, !e.lean, e.judge ?? 0, e.judgeNet as typeof JUDGE_NET | undefined)
  const fresh = new WeakSet<Match>()
  const sg: SearchGame<Match> = {
    ...base,
    copy: () => { const m = base.copy(); setStyle(m, undefined); fresh.add(m); return m },
    // The first answer on a copy is "play this phase in style i"; the copy then goes on by habit, in that style until the phase ends.
    answer: (m, i) => { if (fresh.has(m)) { fresh.delete(m); setStyle(m, { p: me, stamp, id: list[i].id, w: list[i].w }) } else m.answer(i) },
    options: (m) => (fresh.has(m) ? list.length : m.req!.opts.length),
    skip: undefined,
    doubt: e.styleTrust ? (i) => i !== 0 : undefined,
  }
  const i = searchChoice(sg, list.length, 0, { ...e, sims: e.styleSims ?? 800, stats: undefined }, rnd)
  const st = { p: me, stamp, id: list[i].id, w: list[i].w }
  const bucket = real.s.phase === 'summon' ? styleStats.summon : styleStats.battle
  bucket[st.id] = (bucket[st.id] ?? 0) + 1
  chosen.set(key, { ...st, at: real.answers.length, sig: real.answers.join(',') })
  if (chosen.size > 64) chosen.delete(chosen.keys().next().value as string)
  setStyle(real, st)
}
// ---------------------------------------------------------------------------------------------------------------------
// Playstyles for the whole round (Jeff, 2026-12-15: "analyzing the deck to know which playstyle to play", "I think its also best we make the
// playstyles"). At its first choice of the match (or of each round, in the lab) Expert reads both decks and picks how to play: as usual, go wide, go big
// and fight only the key lines, save Ena and cards for the Ena Draw and the next round, guard the lines it is winning, or break every tie. Each
// style is played out in sample games with both real deck lists (its own cards and the other player's hidden cards re-dealt from their decks), so
// the pick comes from the matchup and the board, not a fixed plan per color. The style then steers the rest of the round: its turn search weighs
// every turn with the round played on in that style, and its battle choices start from that style's habits.
export const GAME_STYLES: Record<string, { id: string; label: string; w: Partial<Weights> }[]> = {
  main: [
    { id: 'usual', label: 'as usual', w: {} },
    { id: 'wide', label: 'go wide', w: { body: 4, power: 1, worthIt: 0.35, reserve: 0 } },
    { id: 'big', label: 'go big, fight the key lines', w: { body: 0.5, power: 3.5, battleKey: 1 } },
    { id: 'save', label: 'save Ena and cards', w: { hold: 3, battleSave: 1 } },
    { id: 'guard', label: 'guard the won lines', w: { battleGuard: 1 } },
    { id: 'ties', label: 'break every tie', w: { tiePass: 0 } },
  ],
  summon: [
    { id: 'usual', label: 'as usual', w: {} },
    { id: 'wide', label: 'go wide', w: { body: 4, power: 1, worthIt: 0.35, reserve: 0 } },
    { id: 'big', label: 'go big', w: { body: 0.5, power: 3.5 } },
    { id: 'save', label: 'save Ena', w: { hold: 3 } },
  ],
  battle: [
    { id: 'usual', label: 'as usual', w: {} },
    { id: 'save', label: 'save cards and Ena', w: { battleSave: 1 } },
    { id: 'key', label: 'only the key lines', w: { battleKey: 1 } },
    { id: 'guard', label: 'guard the won lines', w: { battleGuard: 1 } },
    { id: 'ties', label: 'break every tie', w: { tiePass: 0 } },
  ],
}
/** On the site (WEIGHTS.gameStyle): one style for the whole match, picked at Expert's first choice (the mulligan) with this many sample games
 *  played to the end, and the longest the pick may take (about half a second in the lab). */
export const GAME_STYLE = { sims: 600, ms: 3000, match: true }
type RoundStyle = { p: Side; round: number; id: string; w: Partial<Weights> }
const RSTYLE_KEY = '__rstyle'
function roundStyleOf(m: Match): RoundStyle | undefined { return (m as unknown as Record<string, RoundStyle | undefined>)[RSTYLE_KEY] }
function setRoundStyle(m: Match, st: RoundStyle | undefined) { (m as unknown as Record<string, RoundStyle | undefined>)[RSTYLE_KEY] = st }
const roundChosen = new Map<string, RoundStyle & { at: number; sig: string }>()
/** For the lab: how often each playstyle was picked. */
export const gameStyleStats: Record<string, number> = {}
/** Expert: the playstyle for this round, picked now by sample games if not picked yet. Returns the milliseconds spent. */
function pickGameStyle(real: Match, e: Effort, rnd: () => number): number {
  const t0 = Date.now()
  const me = real.req!.p
  // gameStyleMatch (lab): one style for the whole match, picked at the first choice by sample games played to the end.
  const round = e.gameStyleMatch ? -1 : real.s.round
  const key = `${real.setup.seed}|${me}|${round}`
  const was = roundChosen.get(key)
  if (was && real.answers.length >= was.at && real.answers.slice(0, was.at).join(',') === was.sig) { setRoundStyle(real, was); return 0 }
  const list = GAME_STYLES[e.gameStyleSet ?? 'main'] ?? GAME_STYLES.main
  const base = searchGame(real, !e.lean, e.gameStyleMatch ? 0 : e.judge ?? 0, e.judgeNet as typeof JUDGE_NET | undefined)
  const fresh = new WeakSet<Match>()
  const sg: SearchGame<Match> = {
    ...base,
    copy: () => { const m = base.copy(); setRoundStyle(m, undefined); fresh.add(m); return m },
    // The first answer on a copy is "play this round in style i"; the copy then goes on by habit, in that style until the round ends.
    answer: (m, i) => { if (fresh.has(m)) { fresh.delete(m); setRoundStyle(m, { p: me, round, id: list[i].id, w: list[i].w }) } else m.answer(i) },
    options: (m) => (fresh.has(m) ? list.length : m.req!.opts.length),
    skip: undefined,
    doubt: e.gameStyleTrust ? (i) => i !== 0 : undefined,
  }
  const i = searchChoice(sg, list.length, 0, { ...e, sims: e.gameStyleSims!, ms: e.gameStyleMs ?? GAME_STYLE.ms, stats: undefined }, rnd)
  const st = { p: me, round, id: list[i].id, w: list[i].w }
  gameStyleStats[st.id] = (gameStyleStats[st.id] ?? 0) + 1
  roundChosen.set(key, { ...st, at: real.answers.length, sig: real.answers.join(',') })
  if (roundChosen.size > 64) roundChosen.delete(roundChosen.keys().next().value as string)
  setRoundStyle(real, st)
  return Date.now() - t0
}
/** The playstyle Expert is playing this round in a real match, for the review page and tests. */
export function currentGameStyle(m: Match, p: Side): string | undefined { const st = roundStyleOf(m); return st && st.p === p && (st.round === m.s.round || st.round === -1) ? st.id : undefined }

/** The style Expert is playing this phase in a real match, for the review page and tests. */
export function currentStyle(m: Match): string | undefined { const st = styleOf(m); return st && st.stamp === phaseStamp(m, st.p) ? st.id : undefined }

export function cpuChoice(m: Match, level: Level, rnd: () => number = Math.random, effort?: Effort): number {
  const count = m.req!.opts.length
  if (count <= 1) return 0
  // Beginner plays like Easy, but about a third of the time it just does something legal.
  if (level === 'beginner') return rnd() < 0.35 ? Math.floor(rnd() * count) : habit(m, 'easy', rnd)
  if (level === 'easy' || level === 'normal') return habit(m, level, rnd)
  const e = effort ?? EFFORT[level]!
  // Expert keeps the habits it was measured with: the ones learned from Jeff's choices made Normal and Hard stronger, but not Expert (2026-12-13).
  if (level !== 'expert') return expertChoice(m, level, rnd, e, count, !!effort)
  expertThinking = true
  peek = effort ? !!effort.peek : WEIGHTS.peek > 0
  scoreKeep = effort?.scoreKeep ?? 0
  scoreCharge = effort?.scoreCharge ?? 0
  try { return expertChoice(m, level, rnd, e, count, !!effort) } finally { expertThinking = false; peek = false; scoreKeep = 0; scoreCharge = 0 }
}
/** True while Expert thinks: the habits learned from Jeff (chargeNet, mainNet) are left out of its sample games. */
let expertThinking = false
/** True while an Expert that plays its sample games' battles to the end of the exchange is thinking (Effort.peek). */
let peek = false
function expertChoice(m: Match, level: Level, rnd: () => number, e: Effort, count: number, given: boolean): number {
  // Playstyles (Jeff, 2026-12-15): at its first choice of a round Expert reads both decks and the board and picks how to play the round.
  let spent = 0
  if (level === 'expert' && (given ? !!e.gameStyleSims : WEIGHTS.gameStyle > 0)) spent = pickGameStyle(m, given ? e : { ...e, gameStyleSims: GAME_STYLE.sims, gameStyleMs: GAME_STYLE.ms, gameStyleMatch: GAME_STYLE.match }, rnd)
  // Turn search (Jeff, 2026-12-13): every different way to play the Summon Phase is weighed whole, and the best is played.
  if (level === 'expert' && (given ? !!e.turnSearch : WEIGHTS.turnSearch > 0)) {
    const t = searchTurn(m, given ? e : { ...e, turnSearch: TURN_SEARCH.sims, turnSearchMs: Math.max(3000, TURN_SEARCH.ms - spent) }, rnd)
    if (t != null) return t
  }
  if (level === 'expert' && given && e.battleSearch && m.req!.kind === 'battle') {
    searchBattle(m, e, rnd)
    const g = giveOf(m)
    if (g && g.p === m.req!.p && g.round === m.s.round && g.lines.includes(m.s.line)) { const i = m.req!.opts.findIndex((o) => o.t === 'pass'); if (i >= 0) return i }
  }
  // Whole-turn planning (Expert, Jeff 2026-12-11): its whole Summon Phase (charging and every play) is weighed as one plan (search.ts turnChoice).
  const pe = level === 'expert' ? planEffort(e, given, WEIGHTS.turnPlan > 0) : null
  if (pe) {
    const t = turnChoice(m, turnGame(m, !e.lean, e.judge ?? 0, e.judgeNet as typeof JUDGE_NET | undefined), pe, rnd)
    if (t != null) return t
  }
  // Game styles (Jeff, 2026-12-13): the whole phase is played in one style, chosen by sample games at its first choice.
  if (level === 'expert' && (given ? !!e.styleSims : WEIGHTS.style > 0)) pickStyle(m, e, rnd)
  if (m.req!.kind === 'main' && e.plan) {
    const planned = planTurn(m, e, rnd)
    if (planned != null) return planned
  }
  const fav = habit(m, 'normal', rnd)
  const sg = searchGame(m, !e.lean, e.judge ?? 0, e.judgeNet as typeof JUDGE_NET | undefined)
  // Jeff (2026-12-07): "Hard thinks plus the rules." The rules' own choice stands unless the sample games show another one clearly ahead of it.
  // Expert reads the board (xRead, Jeff 2026-12-08: "always read the cards and situation"): the sample games decide, the rules' move is not favoured.
  // xRead 1: only on the choices where that found more winning plays in the 125 scored games (which card to charge as Ena: 700 to 717 of 1,113; which card to pick: 147 to 153 of 189).
  // On every choice (xRead 2) it found fewer in battles, summons and checks, where the rules are already strong. Hard keeps "thinks plus the rules".
  // Moves the bot was taught are never right stay barred for both.
  // chargeHabit (lab, 2026-12-13): 1 = on charges the habit's card is favoured like elsewhere, 2 = the habit's card is charged without sample games.
  if (e.chargeHabit === 2 && m.req!.kind === 'charge') return fav
  const reads = level === 'expert' && WEIGHTS.xRead > 0 && (WEIGHTS.xRead >= 2 || (m.req!.kind === 'charge' && !e.chargeHabit) || m.req!.kind === 'pick')
  if (WEIGHTS.trustRules && !reads) { const was = sg.doubt; sg.doubt = (c) => c !== fav || !!was?.(c) }
  return searchChoice(sg, count, fav, e, rnd)
}

/**
 * The position judge (Jeff, 2026-12-11: "a smarter board reader should fix the previous habits"). Hard and Expert's sample games are played one more
 * round past the choice and then this reads the board instead of the Normal habits playing on to the end (`judge` in EFFORT, search.ts).
 * It reads, for each side: Hearts, lines won, lost, tied, open and held alone, power, Double Damage and win effects (on won lines too), downed
 * Horobeats, Barrier, how close each contested line is, the hand (Waza and their power, Boosts and theirs, Horobeats, the biggest one playable
 * soon), Ena and deck; then who is First Player and the round. A small network (judge-net.ts) turns that into the chance to win, fitted on
 * 715,000 positions of 60,000 Normal self-play games, then retrained with 68,000 positions of 5,700 Expert self-play games counted 5 times over
 * (tools/bot-lab/judge-data.ts --level=expert:sims=60, judge-fit.py --extra): on held-out Expert positions 62.5% right (the Normal-only judge 62.3%, loss 0.623 to 0.617).
 */
export function judgeFeatures(m: Match, p: Side): number[] {
  const f: number[] = []
  const o = (1 - p) as Side
  const side = (q: Side) => {
    const Q = m.P(q), r = (1 - q) as Side
    let win = 0, lose = 0, tie = 0, only = 0, open = 0, pw = 0, dd = 0, ddWin = 0, fx = 0, fxWin = 0, down = 0, bar = 0, margin = 0, close = 0
    for (let l = 0; l < Q.lines.length; l++) {
      const a = m.top(q, l), b = m.top(r, l)
      if (a != null) {
        const t = m.def(a).effect || ''
        const isDD = /Double Damage/i.test(t), isFx = /wins a battle/i.test(t)
        pw += m.power(q, l); dd += isDD ? 1 : 0; fx += isFx ? 1 : 0; down += m.isDown(q, l) ? 1 : 0
        bar += Number(/(\d+) Barrier/.exec(t)?.[1] ?? 0)
        if (b == null) { only++; ddWin += isDD ? 1 : 0; fxWin += isFx ? 1 : 0 }
        else {
          const d = m.power(q, l) - m.power(r, l)
          margin += Math.max(-2, Math.min(2, d / 5000)); if (Math.abs(d) <= 3000) close++
          if (d > 0) { win++; ddWin += isDD ? 1 : 0; fxWin += isFx ? 1 : 0 } else if (d < 0) lose++; else tie++
        }
      } else if (b != null) open++
    }
    let waza = 0, wazaPw = 0, boost = 0, boostPw = 0, bodies = 0, bigReady = 0
    for (const u of Q.hand) {
      const d = m.def(u)
      if (d.type === 'Waza') { waza++; wazaPw += d.power } else { bodies++; if (d.cost <= Q.ena.length + 1) bigReady = Math.max(bigReady, d.power) }
      if (d.boost > 0) { boost++; boostPw += d.boost }
    }
    const h = Q.hearts.length
    return [h, h === 0 ? 1 : 0, h <= 1 ? 1 : 0, h <= 2 ? 1 : 0, win, lose, tie, only, open, pw / 10000, dd, ddWin, fx, fxWin, down, bar, margin, close,
      Q.hand.length, waza, wazaPw / 10000, boost, boostPw / 10000, bodies, bigReady / 10000, Q.ena.length, Q.deck.length / 10]
  }
  f.push(...side(p), ...side(o), m.s.first === p ? 1 : 0, m.s.round / 10)
  return f
}
export function judge(m: Match, p: Side, J = JUDGE_NET) {
  if (m.s.winner != null) return m.s.winner === p ? 1 : 0
  const f = judgeFeatures(m, p).map((x, i) => (x - J.mean[i]) / J.std[i])
  let z = J.b2
  for (let j = 0; j < J.b1.length; j++) {
    let h = J.b1[j]
    for (let i = 0; i < f.length; i++) h += J.w1[j][i] * f[i]
    z += J.w2[j] * Math.tanh(h)
  }
  return 1 / (1 + Math.exp(-z))
}

/** Everything the player to move cannot see is reshuffled: the other hand, both decks and the Hearts. */
/** How a card is sorted when guessing what the other player holds. */
export function handClass(m: Match, uid: number, unused: number, ena = 99) {
  const d = m.def(uid)
  if (d.type === 'Waza') return d.cost <= unused ? 'wazaReady' : 'wazaLater'
  // A Horobeat that costs more than the player's whole Ena Zone cannot have been played yet.
  if (d.cost > ena) return 'bodyTooBig'
  if (d.boost > 0) return 'boost'
  return d.cost <= unused ? 'bodyReady' : 'bodyLater'
}
/**
 * How much likelier than chance each kind of card is to be in a player's hand, by how much Ena they
 * have left unused. Measured from the lab's own games (tools/bot-lab/read-stats.ts), not guessed.
 * 1 means no lean. Rows: 0, 1, or 2 and more unused Ena.
 */
export const HAND_LEAN: Record<string, number>[] = [
  { bodyTooBig: 1.19, wazaLater: 1.35, boost: 0.71, bodyLater: 0.72 },
  { bodyTooBig: 1.2, wazaLater: 1.49, wazaReady: 1.36, boost: 0.67, bodyLater: 0.68 },
  { bodyTooBig: 1.3, wazaLater: 1.42, wazaReady: 1.45, boost: 0.69, bodyLater: 0.88, bodyReady: 0.61 },
]

export function searchGame(real: Match, flat = true, rounds = 0, net = JUDGE_NET): SearchGame<Match> {
  const me = real.req!.p
  const until = real.s.round + rounds
  const shown = new Set<number>([...(real.req!.show ?? []), ...real.req!.opts.map((x) => x.uid).filter((u): u is number => u != null)])
  return {
    copy: () => imagined(real),
    hide: (m, rnd) => {
      ;(m as unknown as { rand: () => number }).rand = rnd
      for (const side of [0, 1] as Side[]) {
        const P = m.P(side)
        const slots: { get: () => number; set: (u: number) => void }[] = []
        const list = (arr: number[]) => arr.forEach((u, i) => { if (!shown.has(u)) slots.push({ get: () => arr[i], set: (v) => { arr[i] = v } }) })
        list(P.deck)
        P.hearts.forEach((h) => { if (!shown.has(h.uid)) slots.push({ get: () => h.uid, set: (v) => { h.uid = v } }) })
        if (side === me) { shuffleSlots(slots, rnd); continue }
        const rest = slots.splice(0)
        list(P.hand)
        if (flat) { shuffleSlots([...slots, ...rest], rnd); continue }
        const unused = m.unused(side)
        const lean = HAND_LEAN[Math.min(2, unused)]
        const ena = P.ena.length
        dealLeaning(slots, rest, (u) => lean[handClass(m, u, unused, ena)] ?? 1, rnd)
      }
    },
    mine: (x) => !!x.req && x.req.p === me,
    open: (m) => !!m.req,
    options: (m) => m.req!.opts.length,
    answer: (m, i) => m.answer(i),
    habit: (m, rnd) => { playout = true; try { return habit(m, 'normal', rnd) } finally { playout = false } },
    skip: (i) => MISTAKES.some((k) => k.forbid && k.is(real, real.req!.opts[i])),
    doubt: (i) => MISTAKES.some((k) => !k.forbid && k.is(real, real.req!.opts[i])),
    // The position judge: with rounds > 0 a sample game stops at the start of that later round and the board is read instead of played on.
    stop: rounds > 0 ? (m) => m.s.round > until && m.s.winner == null : undefined,
    result: (m) => {
      if (m.s.winner != null) return m.s.winner === me ? 1 : 0
      if (rounds > 0 && net.b1.length) return judge(m, me, net)
      const diff = m.countH(me) - m.countH((1 - me) as Side)
      return 0.5 + Math.max(-0.4, Math.min(0.4, diff * 0.1))
    },
  }
}

/** The Normal player as it was when the tutorial was written. The tutorial's suggested moves stay on it so they never change. */
export const tutorChoice = (m: Match) => (m.req!.opts.length <= 1 ? 0 : habit(m, 'normal', Math.random, true))

/** Which rule decided the habit's last choice (for the review page: "why this move"). The text is the rule's own comment in this file. */
let whyNow = ''
const say = (v: number, why: string) => { whyNow = why; return v }
/** The Normal habit's choice and the rule that decided it. */
export function explainHabit(m: Match): { pick: number; why: string } {
  whyNow = ''
  const pick = m.req!.opts.length <= 1 ? 0 : habit(m, 'normal', () => 0.5)
  return { pick, why: whyNow }
}
/** True while the habits play a sample game on to its end (inside Hard and Expert's thinking, and the swing tools' playouts). */
let playout = false
function habit(m: Match, level: 'easy' | 'normal', rnd: () => number, classic = false): number {
  const req = m.req!
  const p = req.p
  const o = (1 - p) as Side
  const P = m.P(p)
  const opts = req.opts
  const find = (t: string) => opts.findIndex((x) => x.t === t)
  // Easy (and Beginner, which plays like Easy) keeps the first numbers: it is meant to be beatable, and the tutorials' opponent must never change.
  const st = classic || level === 'easy' ? undefined : styleOf(m)
  const W0 = classic || level === 'easy' ? CLASSIC : planFor(m, p, seatWeights[p] ?? WEIGHTS)
  // Playstyle for the round (Expert, 2026-12-15), then the phase style on top if one is chosen.
  const rs = classic || level === 'easy' ? undefined : roundStyleOf(m)
  const W1 = rs && rs.p === p && (rs.round === m.s.round || rs.round === -1) ? withStyle(W0, { p, stamp: p, id: 'r:' + rs.id, w: rs.w }) : W0
  const W = st && st.p === p && st.stamp === phaseStamp(m, p) ? withStyle(W1, st) : W1
  // Battle search (Expert): a line its battle plan gives up gets nothing spent on it.
  if (req.kind === 'battle' && !classic && level !== 'easy') {
    const g = giveOf(m)
    if (g && g.p === p && g.round === m.s.round && g.lines.includes(m.s.line)) { const i = find('pass'); if (i >= 0) return say(i, 'Battle plan: this line is given up, so nothing is spent on it.') }
  }

  if (req.kind === 'mulligan') {
    if (level === 'easy') return say(find('keep'), 'Easy keeps every hand.')
    const early = P.hand.filter((u) => m.def(u).type === 'Horobeat' && m.def(u).cost <= W.mullCost).length
    return say(find(early >= W.mullEarly ? 'keep' : 'mulligan'), 'Keep a hand with enough cheap Horobeats to play early; otherwise redraw.')
  }

  if (req.kind === 'charge') {
    // chargeNet (Jeff, 2026-12-13: train on my recorded games): charge the card Jeff would, by the habit fitted on his charges.
    if (W.chargeNet > 0 && !expertThinking) { whyNow = 'Charge the card Jeff would charge here.'; return learnedCharge(m) }
    const ena = P.ena.length
    const wantsMore = ena < W.chargeTo || (ena < W.chargeMax && P.hand.length >= W.chargeHand && P.hand.some((u) => m.def(u).cost > ena))
    if (!wantsMore) return say(find('skip'), 'Enough Ena for the hand: skip the charge.')
    // A color the hand needs but the Ena Zone lacks is worth charging first.
    const have = new Set(P.ena.map((e) => m.def(e.uid).color))
    whyNow = 'Charge the card least worth keeping in hand; a color the hand needs but the Ena lacks goes first.'
    return best(opts, (x) => {
      if (x.t !== 'charge') return -100
      const d = m.def(x.uid!)
      const opensColor = !have.has(d.color) && P.hand.some((u) => u !== x.uid && m.def(u).color === d.color)
      return -keepValue(m, p, x.uid!, W) + (opensColor ? W.opensColor : 0)
    })
  }

  if (req.kind === 'main') {
    // mainNet: the Summon Phase habit learned from Jeff's recorded choices (learnedMain).
    if (W.mainNet > 0 && !classic && !expertThinking) { whyNow = 'Play what Jeff would play here.'; return learnedMain(m) }
    const free = m.unused(p)
    const hasTrick = P.hand.some((u) => m.def(u).type === 'Waza' || m.def(u).boost > 0)
    const behind = m.countH(p) < m.countH(o)
    const careful = level === 'normal' && !classic
    // A Horobeat already on the board that draws cards when it wins makes saving Ena for the Ena Draw matter less.
    const engine = careful ? drawEngine(m, p) : 0
    const reserve = level === 'normal' && hasTrick && m.s.round >= 2 && !behind && m.countH(p) >= W.reserveBodies ? Math.max(0, W.reserve - (engine >= 2 ? W.engineSave : 0)) : 0
    // The other side has finished summoning this round when this player is not the First Player.
    const sure = m.s.first !== p
    /** What the matchup on this line is worth with `mine` power there instead of `was`. */
    const matchup = (x: Opt, mine: number, was: number | null) => {
      const r = read(m, x.uid!)
      let v = r.dd ? W.dd : 0
      v += r.etbDraw * W.etbDraw
      const across = m.top(o, x.line!)
      if (across == null) return v + (was == null ? (sure ? W.openSure : W.openFirst) : 0) + r.winDraw * W.winDraw
      const theirs = m.power(o, x.line!)
      if (mine > theirs) v += (was == null ? W.beats : was <= theirs ? W.flips : 0) + r.winDraw * W.winDraw
      else if (mine < theirs) v -= W.loses
      return v
    }
    let pick = find('end')
    let top = W.worthIt
    let held = false
    opts.forEach((x, i) => {
      if (x.t !== 'play') return
      const d = m.def(x.uid!)
      let value: number
      let paid: number
      let extra = 0
      if (x.via === 'new') {
        // Shadowing Jeff: with four Horobeats out the fifth line stays empty; the Ena is kept for Waza and Boosts in the battles.
        if (careful && W.fullAt && m.countH(p) >= W.fullAt) { held = true; return }
        paid = d.cost
        value = W.body + (d.power / 1500) * W.power
        // bigNew (Jeff, review of game 503: "hard casting Horobeast Jumbo for 8 was just wrong, it's too much"): a new Horobeat on an empty line is there to
        // hold the line; Ena paid above bigNew is weighed twice, so a small body fills the line and the rest is kept for Boosts.
        if (careful && W.bigNew && d.cost > W.bigNew) extra = (d.cost - W.bigNew) * W.bigNewW
        // stepUp (Jeff, review of game 503: "Level 2 Shinazui, Overbeat to Level 5 Shinazui, then Keukegen on the next line"): a Horobeat whose cost goes up while
        // it is in a line is a step to a bigger one: played now and covered right after, the two cost less than the bigger one alone (needs stackCheap).
        const up = careful && W.stepUp ? Number(/its cost is (\d+) higher/i.exec(d.effect || '')?.[1] ?? 0) : 0
        if (up > 0) {
          for (const c of P.hand) {
            const b = m.def(c)
            if (c === x.uid || b.type !== 'Horobeat' || b.cost <= d.cost + up) continue
            const total = d.cost + (b.cost - d.cost - up)
            if (total > free - reserve || total >= b.cost) continue
            const combo = (W.body + (b.power / 1500) * W.power + W.cover) / (total + 1) * W.stepUp
            if (combo > (value / (paid + 1))) { value = combo * (paid + 1) }
          }
        }
        if (careful) value += matchup(x, d.power, null)
      } else {
        const base = m.top(p, x.line!)!
        paid = Math.max(0, d.cost - m.costInLine(base))
        value = ((d.power - m.def(base).power) / 1500) * W.power + (m.isDown(p, x.line!) ? W.downed : 0) + W.cover
        // Do not cover a Horobeat that came down this very turn unless something gains from the stack.
        if (careful && wasteful(m, x)) return
        if (careful) { const was = m.power(p, x.line!); value += matchup(x, was + d.power - m.def(base).power, was) }
        // overWon (Jeff, review of game 503): covering a line my Horobeat already wins, or one with nobody across, adds nothing this round; the Ena is
        // better kept for Boosts and Waza or spent on an empty line.
        if (careful && W.overWon) { const across = m.top(o, x.line!); if (across == null || m.power(p, x.line!) > m.power(o, x.line!)) value -= W.overWon }
      }
      // With a draw engine standing, cards are coming anyway: fill an empty line rather than save Ena for the Ena Draw.
      const go = W.engineGo > 0 && engine >= W.engineGo && x.via === 'new'
      if (free - paid < reserve && !go) return
      // hold (the "save Ena" style): Ena is kept unused for the Ena Draw and the battles, once a Horobeat is on the board.
      if (careful && W.hold && free - paid < W.hold && m.countH(p) > 0) return
      const v = value / (paid + 1 + extra) + (level === 'easy' ? rnd() * 0.8 : 0) + (go ? 1 : 0)
      if (v > top) { top = v; pick = i }
    })
    if (careful && pick >= 0 && opts[pick].t === 'play') {
      // About to pay for a Horobeat another card in hand would play for free? Play that card first.
      const first = freePlayFirst(m, opts[pick], free - reserve)
      if (first >= 0) return say(first, 'About to pay for a Horobeat another card in hand would play for free? Play that card first.')
    }
    if (careful && pick >= 0 && opts[pick].t === 'play' && opts[pick].via === 'new') {
      // About to play a small Horobeat when the only thing left to do afterwards would be to cover it
      // with a bigger one? Play the bigger one on its own instead: same Ena, same line, one more card kept.
      const a = m.def(opts[pick].uid!)
      const budget = free - reserve
      const news = opts.filter((x) => x.t === 'play' && x.via === 'new' && x.uid !== opts[pick].uid)
      const otherAfter = news.some((x) => m.def(x.uid!).cost <= budget - a.cost)
      if (!otherAfter && !m.sc(opts[pick].uid!).noOverbeatOnto) {
        const bigger = news
          .filter((x) => {
            const b = m.def(x.uid!)
            if (b.cost <= a.cost || b.cost > budget || m.rawScript(x.uid!).noOverbeatFromHand) return false
            return (((b.power - a.power) / 1500) * W.power + W.cover) / (b.cost - a.cost + 1) > W.worthIt
          })
          .sort((x, y) => m.def(y.uid!).power - m.def(x.uid!).power)[0]
        if (bigger) pick = opts.indexOf(bigger)
      }
    }
    return say(pick, opts[pick]?.t === 'end' ? held ? 'Shadowing Jeff: with four Horobeats out the fifth line stays empty; the Ena is kept for Waza and Boosts in the battles.' : 'No Horobeat left is worth its Ena now: end the Summon Phase (Ena kept for Waza and Boosts in the battles).' : 'The Horobeat that gives the most power and board for the Ena it costs (a bigger one alone beats a small one covered the same turn).')
  }

  if (req.kind === 'battle') {
    // battleNet: the battle habit learned from Jeff's recorded choices (learnedBattle).
    if (W.battleNet > 0 && !classic && !expertThinking) { whyNow = 'Play this battle the way Jeff would.'; return learnedBattle(m) }
    const line = m.s.line
    const pass = find('pass')
    if (m.top(o, line) == null) return say(pass, 'Nobody across from my Horobeat: it wins without help.')
    const theirs = m.power(o, line)
    const mine = m.power(p, line)
    // wonFx (daily study 2026-12-08, the win chance of every play in 125 recorded games): on a line already won, a Waza whose effect does something besides power
    // is worth using: the opponent discards or I draw, it deals more damage to the player, it comes back to hand, or it readies Ena when the battle ends.
    // Passing there was the bot's most common losing play (We're Going for the Win...!, Telepathy, The Going Loop, Three Years of Patience).
    if (W.wonFx && mine >= theirs) {
      const fx = opts.map((x, i) => ({ x, i })).filter(({ x }) => x.t === 'waza' && x.uid != null && m.def(x.uid).cost <= m.unused(p) - (W.wonFx >= 2 ? 0 : 1) + (W.wonFx >= 3 ? 1 : 0) && (() => { const sc = m.rawScript(x.uid!); return !!(sc.wazaOnUse || sc.wazaOnWin || sc.wazaExtraDamage || sc.wazaOnBattleEnd) })())
      if (fx.length) return say(fx.sort((a, b) => m.def(a.x.uid!).cost - m.def(b.x.uid!).cost)[0].i, 'On a line already won, a Waza whose effect does something besides power is used: the opponent discards or I draw, more damage to the player, back to hand, or Ena readied.')
    }
    if (mine > theirs) return say(pass, 'This line is already won: no card is spent on it.')
    // Styles (Expert, 2026-12-13): save everything for the Ena Draw and the next round, or spend only on the lines that matter most.
    // Not when the opponent is down to 2 Hearts or fewer: then a won line brings the Finishing Blow near.
    const near = m.P(o).hearts.length <= 2
    if (W.battleSave && !near) return say(pass, 'Saving style: cards and Ena are kept for the Ena Draw and the next round.')
    if (W.battleKey && !near) {
      const t = m.top(p, line)
      const key = line === 0 || (t != null && /Double Damage|wins a battle/i.test(m.def(t).effect || ''))
      if (!key) return say(pass, 'Key-lines style: cards are spent only on line 1 (who goes first next round) and lines with Double Damage or a win effect.')
    }
    // tieRich (Jeff, review of game 503, 2026-12-11: "I dislike how the bot settles for a draw especially when the Horobeat they have is a Double Damage or
    // has effects when winning the battle"): a tie is broken when my Horobeat there deals Double Damage or does something when it wins (Horobeast Jumbo draws 3).
    const rich = W.tieRich > 0 && !(W.tieRichOut && playout) && /Double Damage|wins a battle/i.test(m.def(m.top(p, line) ?? m.top(o, line)!).effect || '')
    if (W.tiePass && !rich && mine === theirs && m.top(p, line) != null && !(m.P(o).hearts.length <= W.tieHearts && !(W.tieOut && playout))) return say(pass, 'Shadowing Jeff: a tied line is left as it is (both Horobeats are damaged, nobody takes damage); a card is not spent to break it. Not when the opponent has 2 Hearts or fewer: then winning the line brings the Finishing Blow near.')
    if (level === 'easy' && rnd() < 0.4) return say(pass, 'Easy sometimes lets a line go.')
    // guard: keep enough Ena unused to answer the opponent on the lines still to come that I am winning.
    let keep = 0
    if (W.battleGuard) for (let l = line + 1; l < 5; l++) { const a = m.top(p, l); if (a != null && (m.top(o, l) == null || m.power(p, l) > m.power(o, l))) keep = Math.min(m.unused(o), m.unused(p)) }
    const plays = powerPlays(m, p, line, opts).filter((x) => x.cost <= m.unused(p) - keep)
    const need = theirs - mine
    // peek (sample games inside Expert's thinking only, where both hands are imagined anyway, 2026-12-13): the battle is played to the end of the
    // exchange. A card is spent on a line only if everything I can afford there beats everything the other player can afford to answer with.
    if (peek && playout) {
      const greedy = (xs: { gain: number; cost: number }[], ena: number) => { let b = ena, t = 0; for (const x of [...xs].sort((a, c) => c.gain / c.cost - a.gain / a.cost)) if (x.cost <= b) { b -= x.cost; t += x.gain } return t }
      const answer = (m as unknown as { battleOpts: (q: Side, l: number) => Opt[] }).battleOpts(o, line)
      const theirMax = greedy(powerPlays(m, o, line, answer), m.unused(o))
      if (greedy(plays, m.unused(p) - keep) <= need + theirMax) return say(pass, 'The other player can answer anything I add here: nothing is spent on this line.')
    }
    const kv = (x: { i: number }) => (W.useCheap ? keepValue(m, p, opts[x.i].uid!, W) : 0)
    const winners = plays.filter((x) => x.gain > need).sort((a, b) => a.cost - b.cost || a.gain - b.gain || kv(a) - kv(b))
    if (winners.length) return say(winners[0].i, 'The cheapest single card that wins this line.')
    // No single card wins it. Start a chain only if everything affordable would be enough.
    let budget = m.unused(p) - keep
    let total = 0
    const chain = [...plays].sort((a, b) => b.gain / b.cost - a.gain / a.cost || kv(a) - kv(b))
    for (const x of chain) if (x.cost <= budget) { budget -= x.cost; total += x.gain }
    return say(total > need && chain.length ? chain[0].i : pass, 'No single card wins it. Start a chain only if everything affordable would be enough.')
  }

  // A Waza an effect lets me use for free is used.
  if (W.freeUse && req.kind === 'pick' && /for free\?$/.test(req.text) && opts.some((x) => x.t === 'card')) return say(best(opts, (x) => (x.t === 'card' ? x.w ?? 0 : -99)), 'A Waza an effect lets me use for free is used.')
  // freeLine (Jeff, review of game 504: "should not have Overbeaten into Hitodama on line 2, should have placed it on line 3 instead since line 2 was going to
  // die for sure"): a Horobeat a trigger plays for free does not go to a line it loses anyway when another line is open to it; there it is only thrown away.
  if (W.freeLine && !(W.freeLineOut && playout) && req.kind === 'check' && opts.some((x) => x.t === 'trig-play')) {
    const lost = (x: Opt) => {
      if (x.t !== 'trig-play' || x.uid == null || x.line == null || m.top(o, x.line) == null) return false
      const base = m.top(p, x.line), now = base == null ? 0 : m.power(p, x.line) - m.def(base).power
      return now + m.def(x.uid).power < m.power(o, x.line)
    }
    if (opts.some((x) => x.t === 'trig-play' && !lost(x)) && opts.some(lost))
      return say(best(opts, (x) => (x.w ?? 0) - (lost(x) ? W.freeLine : 0)), 'A Horobeat a trigger plays for free goes to a line where it is not lost anyway.')
  }
  // Everything else carries a hint from the card that asked: take the best-rated choice.
  return say(best(opts, (x) => x.w ?? 0), 'Everything else carries a hint from the card that asked: take the best-rated choice.')
}

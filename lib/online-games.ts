// Online play for CookieRun: Braverse and MARVEL HERO RUSH (Jeff 2026-12-19: live battles for every game).
//
// These two tables were built around the full match object, so instead of a small picture of the board the
// server sends each player the whole match state with every card they may not see blanked out (an empty card
// id). The player's browser draws that state with the same table it uses against the computer.
//
// Card numbers follow the order the deck list was sent in, so the server shuffles each list before the match
// starts: otherwise a card's number could give away which card a face-down card is.
import { DEFS as CR_DEFS, Match as CR, type State as CRState } from '../src/sim/cr/engine.js'
import { expandDeck as crExpand } from '../src/sim/cr/decks.js'
import { MHR, type State as MState, type View as MView } from '../src/sim/mhr/engine.js'
import { expandDeck as mExpand } from '../src/sim/mhr/decks.js'

type Side = 0 | 1
type Req = { p: Side; kind: string; text: string; show?: number[]; opts: { t: string; uid?: number; target?: number; uids?: number[] }[]; many?: { n: number; min: number; at: number } }
export type Shadow = {
  /** The match state as this player may see it. */
  state: unknown
  /** What happened since the last change this player saw, each step with the board as they may see it. */
  events: unknown[]
  /** Marvel only: the board picture and each character's Lv, worked out on the server. */
  view?: unknown
  lv?: Record<number, number>
  split?: number
}
export type ShadowGame = {
  label: string
  deckRule: string
  cleanDeck(value: unknown): unknown | null
  start(seed: number, decks: [unknown, unknown], names: [string, string]): ShadowEngine
  pack(m: ShadowEngine, side: Side, from: number): Shadow
  /** Whether a choice of several in a row must also keep the same question text (CookieRun). */
  sameText: boolean
}
export type ShadowEngine = {
  answer(i: number): void
  record: boolean
  events: { uid?: number; target?: number; view?: unknown; text?: unknown; [k: string]: unknown }[]
  req: Req | null
  log: { turn: number; text: string }[]
  s: { phase: string; winner: Side | null; reason: string; cards: string[] }
}

const shuffled = <T>(list: T[]) => {
  const out = [...list]
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}
const counts = (ids: string[]) => {
  const c: Record<string, number> = {}
  for (const id of ids) c[id] = (c[id] || 0) + 1
  return c
}
const strings = (v: unknown, max: number): string[] | null => (Array.isArray(v) && v.length <= max && v.every((x) => typeof x === 'string') ? (v as string[]) : null)

/** Cards whose own req lets this player see them: shown cards and the cards named in the choices. */
function reqCards(req: Req | null, side: Side, into: Set<number>) {
  if (!req || req.p !== side) return
  req.show?.forEach((u) => into.add(u))
  for (const o of req.opts) {
    if (o.uid != null) into.add(o.uid)
    if (o.target != null) into.add(o.target)
    o.uids?.forEach((u) => into.add(u))
  }
}
/** Whether a step's own words name this card, so both players were shown it. */
const named = (e: { text?: unknown }, name: string) => !!name && typeof e.text === 'string' && e.text.includes(name)
/** A copy of the card list with every card this player may not see blanked out. */
const blank = (cards: string[], ok: Set<number>) => cards.map((id, u) => (ok.has(u) ? id : ''))

// ---------- CookieRun ----------

/** The cards of a CookieRun board this player may see: everything in play, face-up HP, the trash and break areas, and their own hand and Extra Deck. */
function crSeen(s: CRState, me: Side, into: Set<number>) {
  s.ps.forEach((P, p) => {
    for (const u of [...P.trash, ...P.brk]) into.add(u)
    for (const v of P.support) into.add(v.uid)
    if (P.stage) into.add(P.stage.uid)
    for (const k of P.battle) {
      if (!k) continue
      into.add(k.uid)
      if (k.equip) into.add(k.equip.uid)
      k.under?.forEach((u) => into.add(u))
      for (const h of k.hp) if (h.up) into.add(h.uid)
    }
    if (p === me) for (const u of [...P.hand, ...P.extra]) into.add(u)
  })
}
const cookierun: ShadowGame = {
  label: 'CookieRun: Braverse',
  deckRule: 'That deck is not a legal deck. It needs exactly 60 cards, at most 6 in the Extra Deck, and every card has to work in the simulator.',
  cleanDeck(value) {
    const v = value as { ids?: unknown; extra?: unknown } | null
    const ids = strings(v?.ids, 60)
    const extra = strings(v?.extra ?? [], 6)
    if (!ids || !extra || [...ids, ...extra].some((id) => !CR_DEFS.has(id))) return null
    const x = crExpand(counts([...ids, ...extra]))
    if (x.error) return null
    return { ids: shuffled(x.ids), extra: shuffled(x.extra) }
  },
  start(seed, decks, names) {
    const [a, b] = decks as { ids: string[]; extra: string[] }[]
    return new CR({ seed, decks: [a.ids, b.ids], extras: [a.extra, b.extra], names, manualPay: [true, true], rps: true }) as unknown as ShadowEngine
  },
  pack(m, side, from) {
    const cr = m as unknown as CR
    const ok = new Set<number>()
    const evs = m.events.slice(from)
    for (const e of evs) {
      crSeen(e.view as CRState, side, ok)
      if (e.uid != null && named(e, cr.name(e.uid))) ok.add(e.uid)
      if (e.target != null && named(e, cr.name(e.target))) ok.add(e.target)
    }
    crSeen(m.s as unknown as CRState, side, ok)
    reqCards(m.req, side, ok)
    const hide = (s: CRState): CRState => ({ ...s, cards: blank(s.cards, ok) })
    return {
      state: hide(m.s as unknown as CRState),
      events: evs.map((e) => ({ ...e, view: hide(e.view as CRState) })),
      split: (m as unknown as CR).split,
    }
  },
  sameText: true,
}

// ---------- MARVEL HERO RUSH ----------

/** The cards of a Marvel board this player may see: the Battle Zones, attached cards, RETREAT and VOID, BASE cards set face-up (and their own face-down ones), and their own hand. */
function mSeen(v: { ps: MState['ps']; down: boolean[]; att?: Record<number, number[]> }, me: Side, into: Set<number>) {
  v.ps.forEach((P, p) => {
    for (const u of [...P.retreat, ...P.void]) into.add(u)
    for (const u of Object.values(P.zone)) if (u != null) into.add(u)
    for (const u of P.base) if (p === me || !v.down[u]) into.add(u)
    if (p === me) for (const u of P.hand) into.add(u)
  })
  for (const list of Object.values(v.att ?? {})) for (const u of list) into.add(u)
}
const marvel: ShadowGame = {
  label: 'MARVEL HERO RUSH',
  deckRule: 'That deck is not a legal deck. It needs exactly 50 characters in at most 2 colors, with at most 3 of the same name.',
  cleanDeck(value) {
    const ids = strings(value, 50)
    if (!ids || ids.length !== 50) return null
    const x = mExpand(counts(ids))
    return x.error ? null : shuffled(x.ids)
  },
  start(seed, decks, names) {
    return new MHR({ seed, decks: decks as [string[], string[]], names, rps: true, turnAttacks: true }) as unknown as ShadowEngine
  },
  pack(engine, side, from) {
    const m = engine as unknown as MHR
    const ok = new Set<number>()
    // Marvel keeps a line for every step even when not recording; only the recorded ones (with a picture) are new.
    const evs = m.events.slice(from).filter((e) => e.view)
    for (const e of evs) {
      if (e.view) mSeen(e.view, side, ok)
      // A step names its card only when both players may see it ("A card goes from the deck to the HAND" does not).
      if (e.uid != null && named(e, m.name(e.uid))) ok.add(e.uid)
    }
    const view = m.view()
    mSeen(view, side, ok)
    reqCards(m.req as unknown as Req, side, ok)
    const s = m.s
    const lv: Record<number, number> = {}
    for (const u of ok) if (s.loc[u] && s.loc[u].z !== 'hand' && s.loc[u].z !== 'deck') lv[u] = m.lv(u)
    // Face-down BASE cards of the other player show as Lv 1 with no Power, like the real card backs.
    return {
      state: { ...s, cards: blank(s.cards, ok) },
      events: evs,
      view: view as MView,
      lv,
    }
  },
  sameText: false,
}

export type Step = { t: string; uid?: number }
/**
 * Several answers sent together: cards ticked in a pick of several and then confirmed, or the cards put back in
 * the opening hand. Each step is found among the choices as they stand after the one before, as the table does
 * against the computer. It stops as soon as the question moves on to something else, so a step can never
 * answer a different question.
 */
export function runSteps(G: ShadowGame, m: ShadowEngine, side: Side, steps: Step[]): number[] {
  const r0 = m.req
  if (!r0 || r0.p !== side) return []
  const start = r0.many?.at ?? 0
  const done: number[] = []
  for (let k = 0; k < steps.length; k++) {
    const r = m.req
    if (!r || r.p !== side || r.kind !== r0.kind || (G.sameText && r0.many && r.text !== r0.text)) break
    if (r0.many && (!r.many || r.many.at !== start + k)) break
    const st = steps[k]
    const i = r.opts.findIndex((o) => o.t === st.t && (st.uid == null || o.uid === st.uid))
    if (i < 0) break
    m.answer(i)
    done.push(i)
  }
  return done
}

export const SHADOW_GAMES: Record<string, ShadowGame> = { cookierun, marvel }

/**
 * Adds a finished CookieRun or Marvel online match to the deck stats, once for each player (Jeff 2026-12-19: Matchups for
 * every game). `quit` is the player who left or ran out of time. Matches that ended in the first few choices are skipped.
 */
export async function addShadowOnline(row: { code: string; game: string; seed: number; deck0: unknown; deck1: unknown; answers: number[]; quit: number | null }) {
  const S = SHADOW_GAMES[row.game]
  if (!S || !row.deck1 || row.answers.length < 12) return
  try {
    const [{ addResult }, { colorOf, shadowArchetype }] = await Promise.all([import('./stats.js'), import('./archetype-shadow.js')])
    const m = S.start(row.seed, [row.deck0, row.deck1], ['', ''])
    for (const a of row.answers) m.answer(a)
    const winner = row.quit != null ? 1 - row.quit : m.s.winner
    const first = (m.s as unknown as { first?: number }).first
    if (winner == null || first == null) return
    const list = (d: unknown) => (Array.isArray(d) ? (d as string[]) : [...((d as { ids: string[] }).ids || []), ...((d as { extra?: string[] }).extra || [])])
    const decks = [list(row.deck0), list(row.deck1)]
    const tag = decks.map((d) => colorOf(row.game, d))
    const arch = decks.map((d) => shadowArchetype(row.game, d))
    for (const side of [0, 1]) {
      await addResult({
        key: `o:${row.code}:${side}`, game: row.game, mode: 'online', mine: decks[side], theirs: decks[1 - side],
        won: winner === side, first: first === side,
        named: { tag: tag[side], opp: tag[1 - side], arch: arch[side], oppArch: arch[1 - side] },
      })
    }
  } catch (err) {
    // Stats must never break a match.
    console.error('could not record match result', err instanceof Error ? err.message : err)
  }
}

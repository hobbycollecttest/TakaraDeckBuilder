// The local copy of an online CookieRun or Marvel match (Jeff 2026-12-19). Kept apart from the screens in
// shadow-room.tsx so tests can use it outside the browser.
import type { Payload as BasePayload } from './online'

export type Side = 0 | 1
export type Step = { t: string; uid?: number }
export type ShadowPayload = Omit<BasePayload, 'events' | 'view' | 'req' | 'replay'> & {
  state?: { cards: string[] } & Record<string, unknown>
  events?: ({ view?: { cards?: string[] } & Record<string, unknown> } & Record<string, unknown>)[]
  view?: unknown
  lv?: Record<number, number>
  split?: number
  req?: unknown
  n?: number
  replay?: { game: string; seed: number; decks: [unknown, unknown]; names: [string, string]; answers: number[] }
}
/** The parts of a game's match object the online copy fills in. */
export type ShadowMatch = { s: { cards: string[]; phase: string; winner: Side | null; reason: string }; req: unknown; log: unknown[]; events: unknown[]; answers: number[] }

/** The local copy of an online match. `m` is drawn by the game's own table; it is changed in place. */
export class ShadowRemote<M extends ShadowMatch> {
  code = ''
  rev = -1
  side: Side = 0
  status: BasePayload['status'] = 'waiting'
  names: [string, string] = ['', '']
  turn: Side | null = null
  open = false
  clock: BasePayload['clock'] | null = null
  skew = 0
  emote: BasePayload['emote'] | null = null
  eseq = -1
  replay: ShadowPayload['replay'] | null = null
  /** Ranked: how both ratings moved, once the match is over. */
  ranked: BasePayload['ranked'] | null = null
  req: unknown = null
  /** Every card this player has seen, by card number: a card stays known after it moves somewhere hidden. */
  known: string[] = []
  m: M | null = null
  /** Called after new news from the server has been taken in, so the table can play it out. */
  changed: (() => void) | null = null

  constructor(first: ShadowPayload, private make: (p: ShadowPayload, names: [string, string]) => M, private refresh: (m: M, p: ShadowPayload) => void) { this.apply(first) }

  private fill(cards: string[] | undefined) {
    if (!cards) return
    cards.forEach((id, u) => { if (id) this.known[u] = id; else if (this.known[u]) cards[u] = this.known[u] })
  }
  apply(p: ShadowPayload): boolean {
    if (p.same) return false
    this.code = p.code
    this.side = p.side
    this.names = p.names
    this.status = p.status
    this.open = !!p.open
    if (p.ranked) this.ranked = p.ranked
    if (p.status === 'waiting' || !p.state) return true
    this.rev = p.rev
    for (const e of p.events ?? []) this.fill(e.view?.cards)
    this.fill(p.state.cards)
    if (p.clock) { this.clock = p.clock; this.skew = p.clock.now - Date.now() }
    if (p.emote) { this.emote = p.emote; this.eseq = p.emote.seq }
    if (p.replay) this.replay = p.replay
    this.req = p.req ?? null
    this.turn = p.turn ?? null
    if (!this.m) this.m = this.make(p, p.names)
    const m = this.m
    m.s = p.state as unknown as M['s']
    if (p.phase === 'over' && m.s.phase !== 'over') m.s = { ...m.s, phase: 'over', winner: p.winner ?? null, reason: p.reason || '' }
    else if (p.reason && p.phase === 'over') m.s = { ...m.s, winner: p.winner ?? null, reason: p.reason }
    m.req = p.req ?? null
    m.log = p.log ?? []
    m.events.push(...(p.events ?? []))
    m.answers.length = p.n ?? m.answers.length
    m.answers.fill(0)
    this.refresh(m, p)
    this.changed?.()
    return true
  }
}


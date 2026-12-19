// CookieRun online matches: the local copy of the server's match (src/play/shadow-room.tsx).
import { Match } from '../../sim/cr/engine'
import type { ShadowPayload } from '../shadow-remote'

/** A match object the table can draw, built from the state the server sent. It cannot play on by itself: choices go to the server. */
export function crShadow(p: ShadowPayload, names: [string, string]): Match {
  const m = Object.create(Match.prototype) as Match
  Object.assign(m, {
    setup: { seed: 0, decks: [[], []], names, rps: true, manualPay: [true, true] },
    s: p.state, req: null, log: [], answers: [], record: false, tap: null, events: [], split: p.split ?? 0,
    moving: null, actor: null, src: null, fight: null, offer: null, bottomSeen: [-1, -1], modes: null, rand: Math.random,
  })
  return m
}
export const crRefresh = (m: Match, p: ShadowPayload) => { if (p.split != null) m.split = p.split }

// Marvel online matches: the local copy of the server's match (src/play/shadow-room.tsx).
import { MHR, type View } from '../../sim/mhr/engine'
import type { ShadowPayload } from '../shadow-remote'

/**
 * A match object the table can draw, built from the state the server sent. The board picture and each
 * character's Lv come worked out from the server, since card effects need the whole match to work them out.
 */
export function mhrShadow(p: ShadowPayload, names: [string, string]): MHR {
  const m = Object.create(MHR.prototype) as MHR
  Object.assign(m, { setup: { seed: 0, decks: [[], []], names, rps: true, turnAttacks: true }, s: p.state, req: null, log: [], events: [], answers: [], record: false, lastPaid: 0 })
  mhrRefresh(m, p)
  return m
}
export function mhrRefresh(m: MHR, p: ShadowPayload) {
  const view = p.view as View
  const lv = p.lv ?? {}
  Object.assign(m, { view: () => view, lv: (uid: number) => lv[uid] ?? 1 })
}

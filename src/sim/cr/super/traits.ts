// The super bot's own way of looking at a card: only by what the card DOES, never by its name or number, so a new card that does the same things is
// understood from its first day (Jeff's plan, 2027-01-02: "learn the usage of all of them properly by reading").
// A card becomes a list of small facts ("when played: draws", "attack: 3 damage", "needs a card discarded") with an amount.
import { DEFS, rules, tagOf, type Def } from '../engine.js'
import type { Ability, Compiled, Cond, Cost, Filt, Step } from '../text.js'

/** One number for every different card (all printings of one card share it). */
export const CARD_IX = new Map<string, number>()
export const CARDS: Def[] = []
{
  const byKey = new Map<string, number>()
  for (const d of DEFS.values()) {
    const k = `${d.no}|${d.name}`
    let i = byKey.get(k)
    if (i == null) { i = CARDS.length; byKey.set(k, i); CARDS.push(d) }
    CARD_IX.set(d.id, i)
  }
}

type Put = (k: string, n?: number) => void
const filtFacts = (f: Filt | undefined, at: string, put: Put) => {
  if (!f) return
  if (f.tag) put(`${at}|tag|${f.tag}`)
  if (f.name || f.group) put(`${at}|named`)
  if (f.color) put(`${at}|color`)
  if (f.lv) { put(`${at}|lv${f.lv[0]}${f.lv[1]}`); put(`${at}|lvcap`, f.lv[0] === '<=' ? f.lv[1] / 3 : 1) }
  if (f.hp) put(`${at}|hp${f.hp[0]}`, f.hp[1] / 4)
  if (f.rested != null) put(`${at}|${f.rested ? 'rested' : 'active'}`)
  if (f.flip) put(`${at}|flip`)
  if (f.type) put(`${at}|type|${f.type}`)
}
const condFacts = (c: Cond, at: string, put: Put): void => {
  if (c.k === 'and' || c.k === 'or') { condFacts(c.a, at, put); condFacts(c.b, at, put); return }
  if (c.k === 'not') { put(`${at}|if|not`); condFacts(c.c, at, put); return }
  const x = c as any
  put(`${at}|if`)
  put(['if', c.k, x.who || '', x.zone || '', x.op || ''].join('|'), typeof x.n === 'number' ? x.n / 5 : 1)
  filtFacts(x.f, 'if', put)
}
const costFacts = (cs: Cost[], at: string, put: Put): void => {
  for (const c of cs) {
    if (c.k === 'energy') { put(`${at}|cost|energy`, c.c.length / 3); continue }
    if (c.k === 'both' || c.k === 'either') { costFacts([c.a, c.b], at, put); continue }
    const x = c as any
    const n = typeof x.n === 'number' ? x.n / 2 : 1
    put(`${at}|cost|${c.k}`, n)
    put(`cost|${c.k}`, n)
    filtFacts(x.f, 'cost', put)
  }
}
const stepFacts = (ss: Step[], at: string, put: Put): void => {
  let sel = ''
  for (const s of ss) {
    const x = s as any, n = typeof x.n === 'number' ? x.n / 3 : 1
    if (s.k === 'select') { sel = s.sel.who; put(`${at}|select|${sel}`); filtFacts(s.sel.f, `sel|${sel}`, put); continue }
    if (s.k === 'if') { condFacts(s.c, at, put); stepFacts(s.steps, at, put); continue }
    if (s.k === 'opt') { costFacts(s.costs, `${at}|extra`, put); stepFacts(s.steps, at, put); continue }
    if (s.k === 'branch' || s.k === 'revealBranch') { stepFacts(s.a, at, put); stepFacts(s.b, at, put); continue }
    if (s.k === 'choose') { for (const o of s.options) stepFacts(o, at, put); put(`${at}|choose`); continue }
    const t = x.t === 'that' && sel ? `that-${sel}` : x.t || x.from || x.to || ''
    put(`${at}|${s.k}`, n)
    put(`${s.k}|${t}`, n)
    if (x.per || x.every || x.perBrk || x.byCount) put(`${s.k}|scales`)
    filtFacts(x.f, s.k, put)
    if (s.k === 'atk' || s.k === 'def') put(`${s.k}|${s.dur}|${n > 0 ? 'up' : 'down'}`, n)
    if (x.steps) stepFacts(x.steps, `${at}+`, put)
    if (s.k === 'equip') { const g = s.grant; if (g.atk) put('equip|atk', g.atk / 2); if (g.hp) put('equip|hp', g.hp / 2); if (g.onAttack) stepFacts(g.onAttack, 'equip', put) }
  }
}
const abil = (as: Ability[], at: string, put: Put) => {
  for (const a of as) { put(at); if (a.once) put(`${at}|once`); if (a.from) put(`${at}|from|${a.from}`); costFacts(a.costs, at, put); stepFacts(a.steps, at, put) }
}

/** Everything the card does, as facts with an amount. */
export function facts(id: string): Map<string, number> {
  const out = new Map<string, number>()
  const put: Put = (k, n = 1) => { out.set(k, Math.max(-3, Math.min(4, (out.get(k) || 0) + n))) }
  const d = DEFS.get(id)!, r: Compiled = rules(id)
  put(`type|${d.type}`)
  put(`color|${d.color}`)
  if (tagOf(d)) put(`tag|${tagOf(d)}`)
  if (d.lv) { put(`lv|${d.lv}`); put('hp', d.hp / 4); put(`hp|${Math.min(7, d.hp)}`) }
  let best = 0
  r.attacks.forEach((a, i) => {
    const e = a.costs.reduce((n, c) => n + (c.k === 'energy' ? c.c.length : 0), 0)
    best = Math.max(best, a.dmg)
    put(`hit${i}`, a.dmg / 3)
    put(`hit${i}|cost`, e / 3)
    put(`hit|${e}for${a.dmg}`)
    costFacts(a.costs.filter((c) => c.k !== 'energy'), 'hit', put)
    stepFacts(a.then, 'hit', put)
  })
  put('hit', best / 3)
  abil(r.skills, 'skill', put)
  abil(r.onPlay, 'come', put)
  abil(r.onFaint, 'faint', put)
  abil(r.onTurnEnd, 'end', put)
  abil(r.onTrashed, 'trashed', put)
  abil(r.onAttacked, 'react', put)
  if (r.flip) abil([r.flip], 'flip', put)
  if (r.play) abil([r.play], d.type === 'Trap' ? 'trap' : d.type === 'Stage' ? 'stage' : 'item', put)
  if (r.blocker) { put('blocker'); costFacts(r.blocker, 'blocker', put) }
  for (const k of ['onHurt', 'onBroken', 'onAllyFaint', 'onSupTrashed', 'onAttack', 'onOppTurnEnd'] as const) if (r[k]) { put(k); stepFacts(r[k]!, k, put) }
  for (const s of r.statics) {
    const x = s as any
    put('always')
    put(`always|${s.k}`, typeof x.n === 'number' ? x.n / 2 : 1)
    if (x.c) condFacts(x.c, 'always', put)
    filtFacts(x.f, 'always', put)
  }
  if (r.special) { put('special'); costFacts(r.special, 'special', put) }
  if (r.extra) { put('extra'); costFacts(r.extra.costs, 'extra', put); if (r.extra.c) condFacts(r.extra.c, 'extra', put) }
  if (r.awaken) { put('awaken'); if (r.awaken.from) put(`awaken|${r.awaken.from}`) }
  if (r.brkPlay) { put('brkPlay'); costFacts(r.brkPlay.costs, 'brkPlay', put) }
  if (r.brkSwap) put('brkSwap')
  if (r.playCut) { put('playCut'); condFacts(r.playCut.c, 'playCut', put) }
  return out
}
/** The facts worth a place of their own: those at least `least` different cards have. */
export function vocabulary(least = 5): string[] {
  const n = new Map<string, number>()
  for (const d of CARDS) for (const k of facts(d.id).keys()) n.set(k, (n.get(k) || 0) + 1)
  return [...n].filter(([, c]) => c >= least).map(([k]) => k).sort()
}

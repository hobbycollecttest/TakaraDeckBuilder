// Small helpers the four sandbox adapters share.
import type { SbBoard, SbCard, SbSide } from '../../sim/sandbox'
import type { Adapter, DeckPick } from './Editor'

export const shuffled = (ids: string[]) => {
  const a = [...ids]
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] }
  return a
}
export const cardsOf = (ids: string[]): SbCard[] => ids.map((id) => ({ id }))
/** A normal opening: the deck shuffled, then `take` cards dealt from its top into each named pile. */
export function opening(d: DeckPick, take: [string, number][]): SbSide {
  const deck = shuffled(d.ids)
  const out: SbSide = {}
  for (const [z, n] of take) out[z] = cardsOf(deck.splice(deck.length - n, n).reverse())
  out.deck = cardsOf(deck)
  return out
}
/** One entry per card for the picker; reprints and alternate art that share a number and name are shown once. */
export function cardList<T extends { id: string; no?: string; name: string; alt?: number }>(defs: Iterable<T>, sub: (d: T) => string, extra: (d: T) => string = () => ''): Adapter['cards'] {
  const seen = new Set<string>()
  const out: Adapter['cards'] = []
  for (const d of defs) {
    const k = `${d.no || d.id}|${d.name}`
    if (seen.has(k) || (d.alt && d.alt > 0)) continue
    seen.add(k)
    const s = sub(d)
    out.push({ id: d.id, name: d.name, sub: s, find: `${d.name} ${d.no || ''} ${d.id} ${s} ${extra(d)}`.toLowerCase() })
  }
  return out
}
export const who = (p: unknown) => (Number(p) === 1 ? 'Opponent' : 'You')
/** Every card on one side, for the setup's deck list (the computer and problem reports read it). */
export const flatIds = (b: SbBoard): [string[], string[]] => b.sides.map((s) => Object.values(s).flat().filter((c): c is SbCard => !!c).map((c) => c.id)) as [string[], string[]]

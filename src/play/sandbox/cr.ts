// CookieRun: Braverse in the sandbox. The editor keeps each battle slot as its own zone, with its HP cards and its
// Equip card under it; the engine reads them as the two battle slots.
import { DEFS, isCookie, playable } from '../../sim/cr/engine'
import type { SbBoard, SbSide } from '../../sim/sandbox'
import type { Adapter } from './Editor'
import { cardList, opening, who } from './kit'

const def = (id: string) => DEFS.get(id)
const cookie = (id: string) => { const d = def(id); return !!d && isCookie(d) }
const RESTED = [{ key: 'rested', label: 'Rested' }]

export const crSandbox: Adapter = {
  game: 'cookierun',
  cards: cardList([...DEFS.values()], (d) => `${d.type}${isCookie(d) ? ` LV${d.lv}` : ''} · ${d.color}${playable(d.id) ? '' : ' · partly taught'}`, (d) => d.set),
  zones: [
    { key: 'battle0', label: 'Battle area, left', kind: 'slot', area: 'field', flags: RESTED, fits: cookie, note: 'A Cookie placed here takes its HP cards from the top of the deck.' },
    { key: 'hp0', label: 'HP cards', kind: 'pile', area: 'field', under: 'battle0', flags: [{ key: 'up', label: 'Face-up' }] },
    { key: 'eq0', label: 'Equip, left', kind: 'slot', area: 'field', fits: (id) => def(id)?.type === 'Item' },
    { key: 'battle1', label: 'Battle area, right', kind: 'slot', area: 'field', flags: RESTED, fits: cookie },
    { key: 'hp1', label: 'HP cards', kind: 'pile', area: 'field', under: 'battle1', flags: [{ key: 'up', label: 'Face-up' }] },
    { key: 'eq1', label: 'Equip, right', kind: 'slot', area: 'field', fits: (id) => def(id)?.type === 'Item' },
    { key: 'support', label: 'Support area', kind: 'pile', area: 'field', flags: RESTED },
    { key: 'stage', label: 'Stage', kind: 'slot', area: 'field', flags: RESTED, fits: (id) => def(id)?.type === 'Stage' },
    { key: 'hand', label: 'Hand', kind: 'pile', area: 'hand' },
    { key: 'deck', label: 'Deck', kind: 'pile', area: 'piles', deck: true },
    { key: 'brk', label: 'Break area', kind: 'pile', area: 'piles' },
    { key: 'trash', label: 'Trash', kind: 'pile', area: 'piles' },
    { key: 'extra', label: 'Extra deck', kind: 'pile', area: 'piles', fits: (id) => def(id)?.type === 'Extra' },
  ],
  at: [
    { key: 'active', label: 'Whose turn', kind: 'side' },
    { key: 'turn', label: 'Turn number', kind: 'number', min: 1, max: 60 },
    { key: 'start', label: 'Start at', kind: 'choice', options: [{ v: 'turn', label: 'Start of the turn (draw and support)' }, { v: 'main', label: 'Main Phase' }] },
  ],
  defaultAt: { active: 0, turn: 3, start: 'main' },
  deal: (d) => ({ ...opening({ ...d, ids: d.ids.filter((id) => def(id)?.type !== 'Extra') }, [['hand', 6]]), extra: (d.extra || []).map((id) => ({ id })) }),
  onPlace: (s, zone, c) => {
    // A Cookie entering a battle slot is dealt HP cards from the top of the deck, as many as its HP.
    const m = /^battle([01])$/.exec(zone)
    if (!m || !cookie(c.id) || (s[`hp${m[1]}`] || []).length) return s
    const deck = [...(s.deck || [])]
    const hp = deck.splice(Math.max(0, deck.length - (def(c.id)?.hp || 0))).reverse()
    return { ...s, deck, [`hp${m[1]}`]: hp }
  },
  check: (b) => b.sides.flatMap((s, p) => [0, 1].filter((i) => (s[`battle${i}`] || []).some(Boolean) && !(s[`hp${i}`] || []).length).map(() => `${p ? "The opponent's" : 'Your'} Cookie has no HP cards: it would faint at once.`)),
  summary: (at) => `${who(at.active)}${Number(at.active) === 1 ? "'s" : 'r'} turn ${at.turn}, ${at.start === 'main' ? 'Main Phase' : 'start of the turn'}`,
}

/** The editor's board as the engine reads it: the two battle slots side by side. */
export function crToEngine(b: SbBoard): SbBoard {
  const side = (s: SbSide): SbSide => {
    const { battle0, battle1, ...rest } = s
    return { ...rest, battle: [(battle0 || [])[0] || null, (battle1 || [])[0] || null], stage: [(s.stage || [])[0] || null] }
  }
  return { ...b, sides: [side(b.sides[0]), side(b.sides[1])] }
}
export function crFromEngine(b: SbBoard): SbBoard {
  const side = (s: SbSide): SbSide => {
    const { battle, stage, ...rest } = s
    return { ...rest, battle0: battle?.[0] ? [battle[0]] : [], battle1: battle?.[1] ? [battle[1]] : [], stage: stage?.[0] ? [stage[0]] : [] }
  }
  return { ...b, sides: [side(b.sides[0]), side(b.sides[1])] }
}

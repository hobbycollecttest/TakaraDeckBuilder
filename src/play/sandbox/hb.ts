// HORO-BEAT in the sandbox: five lines of Horobeat (a pile per line, the top card last), Hearts, Ena and the piles.
import { DEFS } from '../../sim/engine'
import type { Adapter } from './Editor'
import { cardList, opening, who } from './kit'

const horobeat = (id: string) => DEFS.get(id)?.type === 'Horobeat'
const line = (i: number) => ({ key: `line${i}`, label: `Line ${i + 1}`, kind: 'pile' as const, area: 'field' as const, fits: horobeat, flags: [{ key: 'down', label: 'Face down' }], note: i === 0 ? 'The last card is the top one. Earlier cards sit under it (Overbeat).' : undefined })

export const hbSandbox: Adapter = {
  game: 'hb',
  cards: cardList([...DEFS.values()], (d) => `${d.type} · ${d.color}${d.type === 'Horobeat' ? ` · cost ${d.cost} · ${d.power}` : ''}`, (d) => `${d.tribe} ${d.type}`),
  zones: [
    line(0), line(1), line(2), line(3), line(4),
    { key: 'hearts', label: 'Hearts', kind: 'pile', area: 'field', count: true, flags: [{ key: 'down', label: 'Face down' }] },
    { key: 'ena', label: 'Ena', kind: 'pile', area: 'field', flags: [{ key: 'used', label: 'Used' }] },
    { key: 'hand', label: 'Hand', kind: 'pile', area: 'hand' },
    { key: 'deck', label: 'Deck', kind: 'pile', area: 'piles', deck: true },
    { key: 'check', label: 'Check zone', kind: 'pile', area: 'piles' },
    { key: 'grave', label: 'Grave', kind: 'pile', area: 'piles' },
  ],
  at: [
    { key: 'first', label: 'First Player', kind: 'side' },
    { key: 'round', label: 'Round', kind: 'number', min: 1, max: 40 },
    { key: 'start', label: 'Start at', kind: 'choice', options: [{ v: 'round', label: 'Start of the round (draw and Ena Charge)' }, { v: 'main', label: 'Summon Phase: playing Horobeat' }] },
  ],
  defaultAt: { first: 0, round: 2, start: 'main' },
  deal: (d) => {
    const s = opening(d, [['hand', 6], ['hearts', 5], ['ena', 1]])
    return s
  },
  check: (b) => b.sides.flatMap((s, p) => ((s.hearts || []).length ? [] : [`${p ? 'The opponent has' : 'You have'} no Hearts left.`])),
  summary: (at) => `Round ${at.round}, ${who(at.first)} first, ${at.start === 'main' ? 'Summon Phase' : 'start of the round'}`,
}

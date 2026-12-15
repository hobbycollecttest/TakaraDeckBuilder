// Marvel Hero Rush in the sandbox: the four BATTLE positions and BASE, each character with the cards attached to it,
// Rush Points, and the piles.
import { DEFS } from '../../sim/mhr/engine'
import type { Adapter } from './Editor'
import { cardList, opening, who } from './kit'

const slot = (key: string, label: string) => ({ key, label, kind: 'slot' as const, area: 'field' as const, attach: true })

export const mhrSandbox: Adapter = {
  game: 'marvel',
  cards: cardList([...DEFS.values()], (d) => `Lv${d.lv} · ${d.color} · ${d.power}`, (d) => `${d.trait} ${d.set}`),
  zones: [
    slot('front', 'FRONT'), slot('wing1', 'WING, left'), slot('wing2', 'WING, right'), slot('back', 'BACK'),
    { key: 'base', label: 'BASE', kind: 'pile', area: 'field', attach: true, max: 12, flags: [{ key: 'down', label: 'Face down' }], note: 'Up to 6 characters. To attach a card, add it after its character and tick Attached.' },
    { key: 'hand', label: 'Hand', kind: 'pile', area: 'hand' },
    { key: 'deck', label: 'Deck', kind: 'pile', area: 'piles', deck: true },
    { key: 'retreat', label: 'RETREAT', kind: 'pile', area: 'piles' },
    { key: 'void', label: 'VOID', kind: 'pile', area: 'piles' },
  ],
  at: [
    { key: 'turn', label: 'Whose turn', kind: 'side' },
    { key: 'turnNo', label: 'Turn number', kind: 'number', min: 1, max: 60 },
    { key: 'start', label: 'Start at', kind: 'choice', options: [{ v: 'turn', label: 'Start of the turn (draw 2)' }, { v: 'action', label: 'Action Phase' }] },
    { key: 'pts0', label: 'Your Rush Points', kind: 'number', min: 0, max: 8 },
    { key: 'pts1', label: "Opponent's Rush Points", kind: 'number', min: 0, max: 8 },
  ],
  defaultAt: { turn: 0, turnNo: 3, start: 'action', pts0: 0, pts1: 0 },
  deal: (d) => opening(d, [['hand', 6]]),
  summary: (at) => `${who(at.turn)}${Number(at.turn) === 1 ? "'s" : 'r'} turn ${at.turnNo}, ${at.start === 'action' ? 'Action Phase' : 'start of the turn'} · Rush ${at.pts0} to ${at.pts1}`,
}

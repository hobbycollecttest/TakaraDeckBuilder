// Haikyu!! VOBACA!! BREAK in the sandbox: the court areas (a pile each, the top card last), Score cards and the piles.
import { DEFS } from '../../sim/hq/engine'
import type { Adapter } from './Editor'
import { cardList, opening, who } from './kit'

const chara = (id: string) => DEFS.get(id)?.type === 'Character'
const area = (key: string, label: string) => ({ key, label, kind: 'pile' as const, area: 'field' as const, fits: chara })
const rally = (at: Record<string, number | string>) => at.start === 'rally'

export const hqSandbox: Adapter = {
  game: 'haikyu',
  cards: cardList([...DEFS.values()], (d) => `${d.type}${d.schools?.length ? ` · ${d.schools[0]}` : ''}${d.pos?.length ? ` · ${d.pos.join('/')}` : ''}`, (d) => `${d.aff} ${(d.schools || []).join(' ')}`),
  zones: [
    area('serve', 'Serve Area'), area('center', 'Block Area, center'), area('sides', 'Block Area, sides'),
    area('receive', 'Receive Area'), area('set', 'Set Area'), area('attack', 'Attack Area'),
    { key: 'event', label: 'Event cards in play', kind: 'pile', area: 'field', fits: (id) => DEFS.get(id)?.type === 'Event' },
    { key: 'score', label: 'Score cards', kind: 'pile', area: 'field', count: true, note: 'Declaring Lost with no Score cards left loses the match.' },
    { key: 'hand', label: 'Hand', kind: 'pile', area: 'hand' },
    { key: 'deck', label: 'Deck', kind: 'pile', area: 'piles', deck: true },
    { key: 'drop', label: 'Drop', kind: 'pile', area: 'piles' },
  ],
  at: [
    { key: 'turn', label: 'Whose turn', kind: 'side' },
    { key: 'start', label: 'Start with', kind: 'choice', options: [{ v: 'serve', label: 'A serve' }, { v: 'rally', label: 'Answering an attack' }] },
    { key: 'kind', label: 'Incoming ball', kind: 'choice', options: [{ v: 'Attack', label: 'Attack' }, { v: 'Serve', label: 'Serve' }, { v: 'Block', label: 'Block' }], when: rally },
    { key: 'off', label: 'Its Offense Point', kind: 'number', min: 0, max: 40, when: rally },
    { key: 'set', label: 'Set number', kind: 'number', min: 1, max: 9 },
    { key: 'sets0', label: 'Sets you have won', kind: 'number', min: 0, max: 9 },
    { key: 'sets1', label: 'Sets the opponent has won', kind: 'number', min: 0, max: 9 },
  ],
  defaultAt: { turn: 0, start: 'serve', kind: 'Attack', off: 6, set: 1, sets0: 0, sets1: 0 },
  deal: (d) => opening(d, [['hand', 6], ['score', 2]]),
  summary: (at) => `Set ${at.set}, ${rally(at) ? `${who(at.turn)} answer${Number(at.turn) === 1 ? 's' : ''} ${String(at.kind).toLowerCase() === 'attack' ? 'an' : 'a'} ${String(at.kind).toLowerCase()} of ${at.off}` : `${who(at.turn)} serve${Number(at.turn) === 1 ? 's' : ''}`}`,
}

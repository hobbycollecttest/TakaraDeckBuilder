// Plays every card of one set on an arranged board, one way of using it at a time, and writes what happened next to the card text.
// For reading card by card whether each card really does what it says (Jeff 2026-12-11: "test all the cards slow per set").
// Run: npx tsx tools/cookierun/set-check.ts BS1 > report.md
import { readFileSync } from 'node:fs'
import { T } from './card-board.js'
import { compile } from '../../src/sim/cr/text.js'
import { Match, type Req } from '../../src/sim/cr/engine.js'
// --force-if: every "if" in card text counts as met, to read what each conditional effect does once its condition is true.
if (process.argv.includes('--force-if')) Match.forceIf = true

type Card = { no: string; alt: number; name: string; type: string; color: string; lv: number | null; hp: number | null; text: string }
const all = (JSON.parse(readFileSync(new URL('../../src/cookierun.json', import.meta.url), 'utf8')) as Card[]).filter((c) => !c.alt)
const set = process.argv[2] || 'BS1'
const only = process.argv[3]?.startsWith('--') ? undefined : process.argv[3]
const cards = all.filter((c) => c.no.split('-')[0] === set && (!only || c.no === only))
const LETTER: Record<string, string> = { Red: 'R', Yellow: 'Y', Green: 'G', Blue: 'B', Purple: 'P', Black: 'K', Pure: 'R' }
const FILL: Record<string, string> = { R: 'BS1-007', Y: 'BS1-032', G: 'BS1-057', B: 'BS2-032', P: 'BS2-053', K: 'BS11-102' }
const PEP = 'ST1-014'

// Questions are answered the way a player trying the card out would: use the effect, take the first choice offered.
const eager = (r: Req) => {
  if (['optional', 'flip'].includes(r.kind)) { const i = r.opts.findIndex((o) => o.t === 'yes'); return i < 0 ? undefined : i }
  if (r.kind === 'trap') { const i = r.opts.findIndex((o) => o.t === 'pass' || o.t === 'none'); return i < 0 ? undefined : i }
  return undefined
}
/** What can be counted on the board, to show what an effect changed even when it writes nothing in the log. */
function snap(t: T): Record<string, string> {
  const o: Record<string, string> = {}
  for (const p of [0, 1] as const) {
    const P = t.m.P(p), w = p ? 'opponent' : 'you'
    o[`${w}: hand`] = String(P.hand.length); o[`${w}: deck`] = String(P.deck.length); o[`${w}: trash`] = String(P.trash.length); o[`${w}: break area`] = `LV.${t.m.breakLv(p)} (${P.brk.length} cards)`
    o[`${w}: support`] = `${P.support.filter((v) => !v.rested).length} active of ${P.support.length}`; o[`${w}: stage`] = P.stage ? `${t.m.name(P.stage.uid)}${P.stage.rested ? ' (rested)' : ''}` : 'none'
    o[`${w}: battle area`] = P.battle.map((k) => (k ? `${t.m.name(k.uid)} ${k.hp.length} HP${k.hp.some((h) => h.up) ? ` (${k.hp.filter((h) => h.up).length} face-up)` : ''}${k.rested ? ' rested' : ''}` : 'empty')).join(', ')
  }
  o['effects this turn'] = t.m.s.mods.map((k) => `${k.k} ${k.n > 0 ? '+' : ''}${k.n} on ${k.on >= 0 ? t.m.name(k.on) : 'all'}`).join(', ') || 'none'
  return o
}
function run(what: string, make: () => T, go: (t: T) => void): string {
  let t: T
  try { t = make() } catch (e) { return `- ${what}: board could not be set up (${(e as Error).message})` }
  const from = t.m.log.length
  const before = snap(t)
  try { go(t) } catch (e) { return `- ${what}: NOT OFFERED or failed: ${(e as Error).message.slice(0, 220)}` }
  const after = snap(t)
  // The draw at the start of a turn is noise; draws made by card effects are kept.
  const all = t.m.log.slice(from).map((l) => l.text)
  const lines = all.filter((x, i) => !/^Turn \d+/.test(x) && !(/^[AB] draws/.test(x) && /^Turn \d+/.test(all[i - 1] ?? '')))
  const diff = Object.keys(after).filter((k) => after[k] !== before[k]).map((k) => `${k}: ${before[k]} -> ${after[k]}`)
  return `- ${what}:\n${lines.slice(0, 16).map((l) => `    - ${l}`).join('\n')}${lines.length > 16 ? `\n    - (${lines.length - 16} more lines)` : ''}\n    - CHANGED: ${diff.join('; ') || 'nothing'}`
}

const out: string[] = [`# ${set}: each card used on a test board (${new Date().toISOString().slice(0, 10)})`, '', 'Board: you have 6 support cards of the card\'s color (all active), 3 plain cards of that color in hand, 6 on top of the deck, 4 in the trash and 2 LV.1 Cookies in the break area. The opponent has Peperoncino Cookie (LV.3, 6 HP) and a LV.1 Cookie (4 HP), 5 support cards and 5 cards in hand. Every effect that asks is used; the first choice is taken.', '']
for (const c of cards) {
  const L = LETTER[c.color] || 'R'
  const F = FILL[L]
  const base = { supA: L.repeat(6), supB: 'RRRRR', handB: [FILL.R, FILL.R, FILL.R, FILL.R, FILL.R], trashA: [F, F, F, F], brkA: [F, F], deckA: [F, F, F, F, F, F] }
  const r = compile(c.type, c.text)
  out.push(`## ${c.no} ${c.name} (${c.type}${c.lv ? `, LV.${c.lv}` : ''}${c.hp ? `, ${c.hp} HP` : ''})`, '', '```', c.text, '```', '')
  if (!r.ok) { out.push(`- NOT READ by the simulator: ${r.why.join(' | ')}`, ''); continue }
  const res: string[] = []
  if (c.type === 'Cookie' || c.type === 'FLIP') {
    if (r.onPlay.length || r.special) res.push(run('played from the hand', () => new T({ ...base, a: [F], b: [PEP, FILL.R], handA: [c.no, F, F, F] }), (t) => t.pick((o) => (o.t === 'play') && t.m.def(o.uid!).no === c.no).till('main', eager)))
    if (/"revive"|"to":"play"|"playShown"/.test(JSON.stringify(r.onPlay))) res.push(run('played from the hand into an empty battle area', () => { const t = new T({ ...base, a: [F], b: [PEP, FILL.R], handA: [c.no, F, F, F] }); const P = t.m.P(0); P.deck.push(P.battle[0]!.uid, ...P.battle[0]!.hp.map((h) => h.uid)); P.battle[0] = null; t.req.opts.splice(0, t.req.opts.length, ...t.m.mainOpts(0)); return t }, (t) => t.pick((o) => (o.t === 'play') && t.m.def(o.uid!).no === c.no).till('main', eager)))
    r.skills.forEach((_, i) => res.push(run(`skill ${i + 1}`, () => new T({ ...base, a: [c.no, F], b: [PEP, FILL.R], handA: [F, F, F] }), (t) => t.pick((o) => o.t === 'skill' && t.m.def(o.uid!).no === c.no && o.a === i).till('main', eager))))
    r.attacks.forEach((_, i) => res.push(run(`attack ${i + 1} on Peperoncino Cookie`, () => new T({ ...base, a: [c.no, F], b: [PEP, FILL.R], handA: [F, F, F] }), (t) => { const a = t.uid(c.no, 0), tg = t.uid(PEP, 1); t.pick((o) => o.t === 'attack' && o.uid === a && o.a === i && o.target === tg).till('main', eager) })))
    if (r.attacks.some((at) => at.then.length)) res.push(run('attack 1 on the LV.1 Cookie (4 HP)', () => new T({ ...base, a: [c.no, F], b: [PEP, FILL.R], handA: [F, F, F] }), (t) => { const a = t.uid(c.no, 0), tg = t.uid(FILL.R, 1); t.pick((o) => o.t === 'attack' && o.uid === a && o.target === tg).till('main', eager) }))
    if (r.onFaint.length) res.push(run('fainting (opponent attacks it with 1 HP left)', () => new T({ ...base, a: [{ no: c.no, hp: 1 }], b: [PEP], supB: 'RRRRRR', turn: 1, handA: [F, F, F] }), (t) => t.attack(PEP, c.no).till('main', eager)))
    if (r.flip) res.push(run('as an HP card turned over by an attack', () => { const t = new T({ ...base, a: [F], b: [PEP], supB: 'RRRRRR', turn: 1, handA: [c.no, F, F, F] }); const P = t.m.P(0); const u = P.hand.splice(P.hand.findIndex((x) => t.m.def(x).no === c.no), 1)[0]; const k = t.ck(F, 0)!; t.m.P(0).deck.push(k.hp.pop()!.uid); k.hp.push({ uid: u, up: false }); return t }, (t) => t.attack(PEP, F).till('main', eager)))
    if (r.blocker) res.push(run('as a Blocker', () => new T({ ...base, a: [F, c.no], b: [PEP], supB: 'RRRRRR', turn: 1, handA: [F, F, F] }), (t) => t.attack(PEP, F).till('main', (q) => (q.kind === 'trap' ? q.opts.findIndex((o) => o.t === 'block') : eager(q)))))
    if (r.onAttacked.length) res.push(run('when the opponent attacks', () => new T({ ...base, a: [c.no], b: [PEP], supB: 'RRRRRR', turn: 1, handA: [F, F, F] }), (t) => t.attack(PEP, c.no).till('main', (q) => (q.kind === 'trap' ? q.opts.findIndex((o) => o.uid != null && t.m.def(o.uid).no === c.no) : eager(q)))))
    if (r.onTurnEnd.length) res.push(run('at the end of your turn (3 of your support cards rested)', () => { const t = new T({ ...base, a: [c.no, F], b: [PEP, FILL.R], handA: [F, F, F] }); t.m.P(0).support.slice(0, 3).forEach((v) => (v.rested = true)); t.req.opts.splice(0, t.req.opts.length, ...t.m.mainOpts(0)); return t }, (t) => t.pick((o) => o.t === 'end').till('main', eager)))
    if (r.onHurt) res.push(run('attacked and still in the battle area', () => new T({ ...base, a: [{ no: c.no, hp: 6 }], b: [PEP], supB: 'RRRRRR', turn: 1, handA: [F, F, F] }), (t) => t.attack(PEP, c.no).till('main', eager)))
    if (r.onTrashed.length) res.push(run('placed in the trash from the battle area (by its own or a card effect)', () => new T({ ...base, a: [c.no, F], b: [PEP, FILL.R], handA: [F, F, F] }), (t) => { const sk = t.has((o) => o.t === 'skill' && t.m.def(o.uid!).no === c.no); if (!sk) throw new Error('no way to trash it on this board'); t.pick((o) => o.t === 'skill' && t.m.def(o.uid!).no === c.no).till('main', eager) }))
  } else if (c.type === 'Item') {
    res.push(run('used from the hand', () => new T({ ...base, a: [F, F], b: [PEP, FILL.R], handA: [c.no, F, F, F] }), (t) => t.pick((o) => o.t === 'item' && t.m.def(o.uid!).no === c.no).till('main', eager)))
  } else if (c.type === 'Trap') {
    res.push(run('used when the opponent attacks (one of your Cookies has 1 HP)', () => new T({ ...base, a: [F, { no: F, hp: 1 }], b: [PEP], supB: 'RRRRRR', turn: 1, handA: [c.no, F, F, F] }), (t) => t.attack(PEP, F).till('main', (q) => (q.kind === 'trap' ? q.opts.findIndex((o) => o.uid != null && t.m.def(o.uid).no === c.no) : eager(q)))))
  } else if (c.type === 'Stage') {
    res.push(run('placed from the hand', () => new T({ ...base, a: [F, F], b: [PEP, FILL.R], handA: [c.no, F, F, F] }), (t) => t.pick((o) => o.t === 'stage' && t.m.def(o.uid!).no === c.no).till('main', eager)))
    r.skills.forEach((_, i) => res.push(run(`its Activate ${i + 1}`, () => new T({ ...base, a: [F, F], b: [PEP, FILL.R], stageA: c.no, handA: [F, F, F] }), (t) => t.pick((o) => o.t === 'skill' && o.a === i).till('main', eager))))
    if (r.onTurnEnd.length) res.push(run('at the end of your turn', () => new T({ ...base, a: [F, F], b: [PEP, FILL.R], stageA: c.no, handA: [F, F, F] }), (t) => t.pick((o) => o.t === 'end').till('main', eager)))
  } else if (c.type === 'Extra') {
    res.push(run('offered from the Extra Deck on this board', () => new T({ ...base, a: [F, F], b: [PEP, FILL.R], extraA: [c.no], handA: [F, F, F] }), (t) => t.pick((o) => (o.t === 'extra' || o.t === 'awaken') && t.m.def(o.uid!).no === c.no).till('main', eager)))
    r.attacks.forEach((_, i) => res.push(run(`attack ${i + 1} on Peperoncino Cookie (already in the battle area)`, () => new T({ ...base, a: [c.no, F], b: [PEP, FILL.R], handA: [F, F, F] }), (t) => { const a = t.uid(c.no, 0), tg = t.uid(PEP, 1); t.pick((o) => o.t === 'attack' && o.uid === a && o.a === i && o.target === tg).till('main', eager) })))
    r.skills.forEach((_, i) => res.push(run(`skill ${i + 1}`, () => new T({ ...base, a: [c.no, F], b: [PEP, FILL.R], handA: [F, F, F] }), (t) => t.pick((o) => o.t === 'skill' && t.m.def(o.uid!).no === c.no && o.a === i).till('main', eager))))
  }
  out.push(...(res.length ? res : ['- Nothing to use on its own (plain attack card covered by the rule tests).']), '')
}
console.log(out.join('\n'))

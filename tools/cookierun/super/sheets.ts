// What the super bot knows about every card, in plain words, for the live page.
//   node sheets.mjs count net.bin seed seconds out.json     plays fast games and counts how each card is used
//   node sheets.mjs write folder round old.json c1.json ..  writes the sheets (folder/sheet-NN.json) and folder/all.json; old.json: the sheets before, to say what changed
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { DEFS, Match, isCookie, rules, tagOf, type Def, type Side } from '../../../src/sim/cr/engine.js'
import { Net, unpack } from '../../../src/sim/cr/super/net.js'
import { CARDS, CARD_IX, facts } from '../../../src/sim/cr/super/traits.js'
import { ECO, KEPT, REAL_LEARN, grow, rng } from './decks.js'

const N = CARDS.length
export const WHEN = ['in the first 4 turns', 'from turn 11 on', 'when you have 3 support cards or fewer', 'when you have 6 support cards or more', 'when your break area is at LV.7 or more', 'when their break area is at LV.7 or more', 'when you have no Cookie out', 'when you already have a Cookie out', 'when you hold 2 cards or fewer', 'when you hold 6 cards or more', 'when they have 2 Cookies out', 'when its condition is met', 'when a Cookie of yours has 2 HP or less'] as const
const Q = WHEN.length
type Count = { games: number; seen: number[]; inHand: number[]; could: number[]; did: number[]; gain: number[]; turn: number[]; supCould: number[]; supDid: number[]; disCould: number[]; disDid: number[]; won: number[]; cond: number[]; condDid: number[]; pair: Record<string, [number, number]>; order: Record<string, number> }
const zero = (n: number) => new Array<number>(n).fill(0)
const mode = process.argv[2]

if (mode === 'count') {
  const [f, seed, sec, out] = process.argv.slice(3)
  const net = new Net(unpack(JSON.parse(readFileSync(f.replace(/[^/]*$/, 'vocab.json'), 'utf8')), new Float32Array(new Uint8Array(readFileSync(f)).buffer)))
  const C: Count = { games: 0, seen: zero(N), inHand: zero(N), could: zero(N), did: zero(N), gain: zero(N), turn: zero(N), supCould: zero(N), supDid: zero(N), disCould: zero(N), disDid: zero(N), won: zero(N), cond: zero(N * Q), condDid: zero(N * Q), pair: {}, order: {} }
  const stop = Date.now() + +sec * 1000, ecoShare = Number(process.env.ECO || 0)
  for (let g = 0; Date.now() < stop; g++) {
    const q = rng(+seed * 1000003 + g), deck = () => { const t = q(); return t < ecoShare ? ECO[Math.floor(q() * ECO.length)] : t < ecoShare + 0.2 ? REAL_LEARN[Math.floor(q() * REAL_LEARN.length)] : grow(Math.floor(q() * 30000)) }
    const x = deck(), y = deck(), m = new (Match as any)({ seed: 900000 + +seed * 5000 + g, decks: [x.ids, y.ids], extras: [x.extra, y.extra], names: ['0', '1'], manualPay: [true, true] }, false) as Match
    const used: [Set<number>, Set<number>] = [new Set(), new Set()]
    let T = -1, could = new Map<number, number>(), did: number[] = [], v0 = 0, me: Side = 0
    const close = (v: number) => {
      const gain = v - v0
      for (const [c, mask] of could) { const yes = did.includes(c); C.could[c]++; if (yes) { C.did[c]++; C.gain[c] += gain; C.turn[c] += T } for (let i = 0; i < Q; i++) if (mask >> i & 1) { C.cond[c * Q + i]++; if (yes) C.condDid[c * Q + i]++ } }
      for (let i = 0; i < did.length; i++) for (let j = i + 1; j < did.length; j++) if (did[i] !== did[j]) { const k = did[i] < did[j] ? `${did[i]},${did[j]}` : `${did[j]},${did[i]}`; const r = (C.pair[k] ||= [0, 0]); r[0]++; r[1] += gain; C.order[`${did[i]},${did[j]}`] = (C.order[`${did[i]},${did[j]}`] || 0) + 1 }
      could = new Map(); did = []
    }
    while (m.req && m.answers.length < 1600) {
      const r = m.req, p = r.p
      if (r.opts.length < 2) { m.answer(0); continue }
      const a = net.pick(m, q, 0.35), id = (u: number) => CARD_IX.get(m.s.cards[u])!
      if (r.kind === 'main') {
        if (m.s.turn !== T) { if (T > 0) close(1 - net.chance()); net.marks(m); T = m.s.turn; me = p; v0 = net.chance() }
        for (const o of r.opts) if ((o.t === 'play' || o.t === 'item' || o.t === 'stage' || o.t === 'extra') && o.uid != null) {
          const c = id(o.uid); if (could.has(c)) continue
          const P = m.P(p), O = (1 - p) as Side, n = m.cookies(p).length
          let mask = 0
          const on = [T <= 4, T >= 11, P.support.length <= 3, P.support.length >= 6, m.breakLv(p) >= 7, m.breakLv(O) >= 7, n === 0, n > 0, P.hand.length <= 2, P.hand.length >= 6, m.cookies(O).length > 1, holds(m, o.uid, p), m.cookies(p).some((k) => k.hp.length <= 2)]
          on.forEach((b, i) => { if (b) mask |= 1 << i })
          could.set(c, mask)
        }
        const o = r.opts[a]
        if ((o.t === 'play' || o.t === 'item' || o.t === 'stage' || o.t === 'extra') && o.uid != null) { did.push(id(o.uid)); used[p].add(id(o.uid)) }
      } else if (r.kind === 'support') { const s = new Set(m.P(p).hand.map(id)); for (const c of s) C.supCould[c]++; const o = r.opts[a]; if (o.t === 'support') C.supDid[id(o.uid!)]++ }
      else if (r.kind === 'discard') { const s = new Set(r.opts.filter((o) => o.uid != null).map((o) => id(o.uid!))); for (const c of s) C.disCould[c]++; const u = r.opts[a].uid; if (u != null) C.disDid[id(u)]++ }
      else if (r.kind === 'trap') {
        const s = new Map<number, boolean>(), deadly = !!m.fight && m.find(m.fight.target) && m.fight.a != null && m.damage(m.fight.att, m.fight.a, m.fight.target) >= m.find(m.fight.target)!.c.hp.length
        for (const o of r.opts) if (o.t === 'trap' && o.uid != null) s.set(id(o.uid), r.opts[a] === o || (r.opts[a].uid != null && id(r.opts[a].uid!) === id(o.uid)))
        for (const [c, y] of s) { C.could[c]++; if (y) { C.did[c]++; C.turn[c] += m.s.turn; used[p].add(c) } const mask = [m.s.turn <= 4, m.s.turn >= 11, false, false, m.breakLv(p) >= 7, m.breakLv((1 - p) as Side) >= 7, false, false, false, false, false, !!deadly, false]; mask.forEach((b, i) => { if (b) { C.cond[c * Q + i]++; if (y) C.condDid[c * Q + i]++ } }) }
      }
      m.answer(a)
    }
    if (m.s.winner == null) continue
    C.games++
    for (const p of [0, 1] as Side[]) { for (const c of new Set((p ? y : x).ids.concat((p ? y : x).extra).map((i) => CARD_IX.get(i)!))) C.seen[c]++; for (const c of used[p]) { C.inHand[c]++; if (m.s.winner === p) C.won[c]++ } }
  }
  writeFileSync(out, JSON.stringify(C)); console.log('games', C.games)
}
function holds(m: Match, u: number, p: Side): boolean {
  const r = m.rl(u), all = [...(r.play ? [r.play] : []), ...r.onPlay].flatMap((a) => a.steps).filter((s: any) => s.k === 'if') as any[]
  if (!all.length) return false
  try { return all.every((s) => m.holds(s.c, { p, self: u, sel: [] } as any)) } catch { return false }
}

/** What the card is for, read from what it does. */
export function jobs(d: Def): string[] {
  const f = facts(d.id), has = (re: RegExp) => [...f.keys()].some((k) => re.test(k)), out: string[] = [], hit = (f.get('hit') || 0) * 3
  if (d.type === 'FLIP') out.push('free effect when flipped')
  if (isCookie(d) || d.type === 'Extra') { if (hit >= 4) out.push('finisher'); else if (hit >= 3) out.push('attacker'); if (d.hp >= 5) out.push('wall') }
  if (has(/^(draw|drawTo|dig|flipToHand)\|/)) out.push('gets cards')
  if (has(/^dmg\|/) || has(/^splitDmg/) || has(/^hpTrash\|/)) out.push('extra damage')
  if (has(/^(faint|trash|bounce|toBreak|toDeckBottom|toDeckTop|toSupport|topOrBottom)\|that-opp/) || has(/^massMove/)) out.push('removal')
  if (has(/^heal\|/)) out.push('heals')
  if (has(/^atk\|.*\|up$/) || has(/^equip\|atk/) || has(/always\|aura/)) out.push('power up')
  if (has(/^def\||^redirect|^blocker|^floor|^ward|always\|(cap|guard|immune|defLv)/) || d.type === 'Trap') out.push('protects')
  if (has(/^(deckToSupport|handToSupport|trashToSupport|selfToSupport|activeSupport)\|/)) out.push('energy')
  if (has(/^(oppDiscard|oppRandomDiscard|handSteal|oppHandToBottom)/)) out.push('hits their hand')
  if (has(/^(oppRestSupport|oppSupport)/)) out.push('hits their support')
  if (has(/^revive\|/)) out.push('brings a Cookie into play')
  if (has(/^recover\|/)) out.push('gets cards back')
  if (has(/^active\|/)) out.push('attacks again')
  if (has(/^(mill|millBoth)\|/)) out.push('fills your trash')
  if (has(/^oppMill|^eitherMill/)) out.push('empties their deck')
  if (has(/^faint$/)) out.push('wants to faint')
  if (has(/^brkToTrash/)) out.push('lowers your break area')
  return out.length ? out : isCookie(d) ? ['plain body'] : ['support piece']
}
const COND: Record<string, (c: any) => string> = {
  breakLv: (c) => `${c.who === 'you' ? 'your' : 'their'} break area at LV.${c.n} or ${c.op === '>=' ? 'more' : 'less'}`, hand: (c) => `${c.n} or ${c.op === '>=' ? 'more' : 'fewer'} cards in ${c.who === 'you' ? 'your' : 'their'} hand`,
  support: (c) => `${c.n} or ${c.op === '>=' ? 'more' : 'fewer'} cards in ${c.who === 'you' ? 'your' : 'their'} support area`, trash: (c) => `${c.n} or ${c.op === '>=' ? 'more' : 'fewer'} cards in ${c.who === 'you' ? 'your' : 'their'} trash`,
  count: (c) => `${c.n} ${kind(c.f)}cards in ${c.who === 'you' ? 'your' : 'their'} ${({ brk: 'break area', support: 'support area' } as any)[c.zone] ?? c.zone}`, has: (c) => `${c.who === 'you' ? 'another of your' : 'one of their'} ${kind(c.f)}Cookies out`, turn: (c) => (c.what === 'oppFainted' ? 'one of their Cookies fainted this turn' : c.what === 'youFainted' ? 'one of your Cookies fainted this turn' : c.what === 'healed' ? 'you healed this turn' : 'an Arena Cookie went to the break area'),
  killed: () => 'its attack makes a Cookie faint', refreshed: () => 'you refreshed your deck', stage: (c) => `the Stage ${c.name}`, second: () => 'you went second', oppCookies: (c) => `they have ${c.n} Cookies out`, heroes: () => 'the Ancient heroes on your side',
}
const kind = (f: any) => (f ? [f.lv ? `LV.${f.lv[1]}${f.lv[0] === '>=' ? '+' : f.lv[0] === '<=' ? ' or lower' : ''}` : '', f.tag ? `[${f.tag}]` : '', f.name || '', f.flip ? 'FLIP' : ''].filter(Boolean).join(' ') + ' ' : '').replace(/^ $/, '')
const COST: Record<string, (c: any) => string> = { discard: (c) => `discard ${c.n}`, trashSupport: (c) => `${c.n} support card${c.n > 1 ? 's' : ''} to the trash`, hpTop: (c) => `${c.n} of its own HP`, ownCookie: () => 'one of your Cookies', mill: (c) => `${c.n} cards from your deck`, restThis: () => 'rest this card', trashThis: () => 'this card goes to the trash', bounceSupport: (c) => `${c.n} support cards back to hand`, hpTopAny: (c) => `${c.n} HP of one of your Cookies`, handToBreak: () => 'a card from hand to your break area' }
export function needs(d: Def): string[] {
  const out = new Set<string>(), r = rules(d.id) as any
  const walk = (x: any) => { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) { x.forEach(walk); return } if (x.k === 'if' && x.c && COND[x.c.k]) out.add(COND[x.c.k](x.c).replace(/\s+/g, ' ')); if (Array.isArray(x.costs)) for (const c of x.costs) if (COST[c.k]) out.add('Pays: ' + COST[c.k](c)); for (const v of Object.values(x)) walk(v) }
  for (const k of Object.keys(r)) if (k !== 'why' && k !== 'attacks') walk(r[k])
  for (const a of r.attacks) walk(a.then)
  return [...out].slice(0, 5)
}
const pct = (x: number) => `${Math.round(x * 100)}%`

if (mode === 'write') {
  const [dir, round, oldF, ...cs] = process.argv.slice(3), all = cs.map((f) => JSON.parse(readFileSync(f, 'utf8')) as Count)
  const sum = (k: keyof Count) => { const a = (all[0]?.[k] as number[])?.slice() ?? []; for (const c of all.slice(1)) (c[k] as number[]).forEach((v, i) => (a[i] += v)); return a }
  const c: any = {}; for (const k of ['seen', 'inHand', 'could', 'did', 'gain', 'turn', 'supCould', 'supDid', 'disCould', 'disDid', 'won', 'cond', 'condDid'] as const) c[k] = sum(k)
  const pair = new Map<string, [number, number]>(), order = new Map<string, number>()
  for (const a of all) { for (const k in a.pair) { const r = pair.get(k) ?? [0, 0]; r[0] += a.pair[k][0]; r[1] += a.pair[k][1]; pair.set(k, r) } for (const k in a.order) order.set(k, (order.get(k) || 0) + a.order[k]) }
  const games = all.reduce((n, a) => n + a.games, 0), old = oldF && existsSync(oldF) ? new Map((JSON.parse(readFileSync(oldF, 'utf8')) as any[]).map((x) => [x.id, x])) : new Map<string, any>()
  const mates: { c: number; s: number; n: number; first: boolean }[][] = CARDS.map(() => [])
  for (const [k, [n, g]] of pair) { if (n < 8) continue; const [a, b] = k.split(',').map(Number), base = ((c.did[a] ? c.gain[a] / c.did[a] : 0) + (c.did[b] ? c.gain[b] / c.did[b] : 0)) / 2, s = (g / n - base) * Math.sqrt(Math.min(n, 200) / 200); const ab = order.get(`${a},${b}`) || 0, ba = order.get(`${b},${a}`) || 0; if (s > 0.004) { mates[a].push({ c: b, s, n, first: ab >= ba }); mates[b].push({ c: a, s, n, first: ba > ab }) } }
  let changed = 0
  const biggest: { id: string; t: string; s: number }[] = []
  const sheets = CARDS.map((d, i) => {
    const s: any = { id: d.no, n: d.name, c: d.color, t: d.type, lv: d.lv, jobs: jobs(d), does: d.text || 'No effect, attacks only.', needs: needs(d), s: c.seen[i] || 0 }
    const could = c.could[i] || 0, did = c.did[i] || 0, rate = could ? did / could : 0
    const rules: string[] = []
    if (could >= 60) {
      s.r = +rate.toFixed(3)
      const turn = did ? c.turn[i] / did : 0
      if (d.type === 'Trap') s.when = `Used ${pct(rate)} of the times it could be, around turn ${turn.toFixed(0)}.`
      else s.when = `Played ${pct(rate)} of the turns it could be, around turn ${turn.toFixed(0)}. ${did >= 30 ? (c.gain[i] / did > 0.015 ? 'Those turns usually go better than expected.' : c.gain[i] / did < -0.015 ? 'Those turns often go worse than expected, so it may be played too freely.' : 'Those turns go about as expected.') : ''}`
      const L: [number, number, number][] = []
      for (let k = 0; k < Q; k++) { const n = c.cond[i * Q + k], n2 = could - n; if (n < 25 || n2 < 25) continue; const a = c.condDid[i * Q + k] / n, b = (did - c.condDid[i * Q + k]) / n2, se = Math.sqrt((a * (1 - a) + 0.02) / n + (b * (1 - b) + 0.02) / n2); if (Math.abs(a - b) > 0.12 && Math.abs(a - b) / se > 3) L.push([k, a, b]) }
      L.sort((x, y) => Math.abs(y[1] - y[2]) - Math.abs(x[1] - x[2]))
      for (const [k, a, b] of L.slice(0, 3)) { const w = d.type === 'Trap' && k === 11 ? 'when the attack would make the Cookie faint' : WHEN[k]; rules.push(a > b ? `Play it more ${w} (${pct(a)}, otherwise ${pct(b)}).` : `Hold it ${w} (${pct(a)}, otherwise ${pct(b)}).`) }
    } else s.when = d.type === 'FLIP' && !isCookie(d) ? '' : KEPT.has(d.id) ? 'Kept out of practice on purpose, to see how the bot plays a card it never met.' : 'Not seen enough yet.'
    if ((c.supCould[i] || 0) >= 60) { const a = c.supDid[i] / c.supCould[i], b = c.disCould[i] >= 30 ? c.disDid[i] / c.disCould[i] : null; s.u2 = +a.toFixed(3); s.hold = `${a > 0.3 ? 'Goes to the support area early' : a > 0.14 ? 'Sometimes goes to the support area' : 'Kept in hand'} (${pct(a)} of the support choices it was in).${b != null ? ` Discarded ${pct(b)} of the times it could be.` : ''}` }
    const M = mates[i].sort((x, y) => y.s - x.s).slice(0, 4)
    if (M.length) s.mates = M.map((x) => `${CARDS[x.c].name}${CARDS[x.c].name === d.name ? ` (${CARDS[x.c].no})` : ''}, ${x.first ? 'this card first' : 'the other card first'}`)
    if (rules.length) s.rules = rules
    s.seen = c.seen[i] ? `${c.seen[i].toLocaleString('en')} practice games${c.inHand[i] >= 30 ? `, won ${pct(c.won[i] / c.inHand[i])} of those it was played in` : ''}` : 'none yet'
    const was = old.get(d.id) ?? old.get(d.no + d.name), ch: string[] = (was?.ch || []).slice(0, 4)
    if (was) { let t = '', z = 0; if (was.r != null && s.r != null && Math.abs(was.r - s.r) >= 0.1) { t = `Round ${round}: played ${pct(s.r)} of the time, was ${pct(was.r)}.`; z = Math.abs(was.r - s.r) } else if (was.u2 != null && s.u2 != null && Math.abs(was.u2 - s.u2) >= 0.1) { t = `Round ${round}: put in support ${pct(s.u2)} of the time, was ${pct(was.u2)}.`; z = Math.abs(was.u2 - s.u2) } else if (was.r == null && s.r != null) { t = `Round ${round}: now seen enough to say when to play it.`; z = 0.05 } if (t) { ch.unshift(t); s.u = Date.now(); s.up = `round ${round}`; changed++; biggest.push({ id: d.name, t, s: z * Math.sqrt(Math.min(2000, c.could[i] || 0)) }) } else { s.u = was.u; s.up = was.up } } else { s.u = Date.now() }
    if (ch.length) s.ch = ch
    s.key = d.no + d.name
    return s
  })
  writeFileSync(`${dir}/all.json`, JSON.stringify(sheets.map((s, i) => ({ ...s, id: CARDS[i].id, no: s.id }))))
  // The combos: two cards in one turn that did better together than each does by itself.
  const combos = mates.flatMap((M, a) => M.filter((x) => x.first && !mates[x.c].some((y) => y.c === a && y.first && x.c < a)).map((x) => ({ a, ...x }))).filter((x) => x.n >= 25 && CARDS[x.a].name !== CARDS[x.c].name).sort((x, y) => y.s * Math.sqrt(y.n) - x.s * Math.sqrt(x.n)).slice(0, 400)
  writeFileSync(`${dir}/combos.json`, JSON.stringify({ round: +round || 0, list: combos.map((x) => ({ a: CARDS[x.a].name, ai: CARDS[x.a].no, b: CARDS[x.c].name, bi: CARDS[x.c].no, c: CARDS[x.a].color, n: x.n, g: +(x.s * 100).toFixed(1), ja: sheets[x.a].jobs.slice(0, 3), jb: sheets[x.c].jobs.slice(0, 3) })) }))
  console.log('combos', combos.length, combos.slice(0, 6).map((x) => `${CARDS[x.a].name} > ${CARDS[x.c].name} +${(x.s * 100).toFixed(1)} (${x.n})`).join('; '))
  const per = 61
  for (let k = 0; k * per < sheets.length; k++) writeFileSync(`${dir}/sheet-${String(k).padStart(2, '0')}.json`, JSON.stringify({ cards: sheets.slice(k * per, k * per + per).map(({ key, r, u2, ...x }) => x) }))
  console.log('sheets', sheets.length, 'docs', Math.ceil(sheets.length / per), 'games', games, 'with enough games', sheets.filter((s) => s.r != null).length, 'changed', changed)
  for (const b of biggest.sort((x, y) => y.s - x.s).slice(0, 8)) console.log(b.id, b.t)
}
void DEFS; void tagOf

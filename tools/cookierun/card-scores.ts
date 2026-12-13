// Card scores for every CookieRun: Braverse card (Jeff, 2026-12-13: "score all the cards relative to its use, level, card type,
// this way it can help us build decks, find synergies and play better").
//
// Run: npx tsx tools/cookierun/card-scores.ts            (writes src/sim/cr/card-scores.json and prints a summary)
//      npx tsx tools/cookierun/card-scores.ts --show 30  (also prints the top 30 of every type)
//
// How a card is scored (0 to 100, every part shown in the JSON so it can be checked):
//  1. Power: what the card's own text does, read from the rules the simulator compiled (not from its name), in "damage points":
//     1 damage is 1 point, drawing a card about 0.8, a heal 0.9, removing an opponent's Cookie 3 to 4.5, and so on (VAL below).
//     Costs come off (each support card 0.7, a discard 0.8, a Cookie of mine 2 ...). Cookies also count their HP and their best attack
//     for what it costs. Then the card is compared with the cards of the SAME TYPE AND LEVEL only (a LV.1 Cookie against LV.1 Cookies,
//     a Trap against Traps), so a LV.3 is not "better" just for being big. That comparison is the power score, 0 to 100.
//  2. Play: how often players run it, from the official usage numbers (tools/cookierun/usage.json), again against its own type.
//     The newest set (BS13) has no usage numbers yet: its cards are scored on power alone.
//  3. Tested: where the card was played in the recorded and judged games (tools/cookierun/swing), the win chance it added at that moment.
//     Only cards seen at least 6 times; it nudges the score, it does not decide it.
//  Score = 60% power + 40% play (power alone when there is no usage data), then up to +-8 from tested.
// Roles say what the card is for (Attacker, Removal, Draw, Trap defense ...), and synergy tags say what it works with
// (its [Arena]-style tag, cards it names, break-area engine, tuck, sacrifice, support-area loop ...). Partners are the cards it names or asks for.
import { DEFS, rules, tagOf, type Def } from '../../src/sim/cr/engine.js'
import type { Compiled, Step, Cost, Filt } from '../../src/sim/cr/text.js'
import usage from './usage.json' with { type: 'json' }
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))
const USE = usage as Record<string, number>

// ---------- 1. Power, read from the compiled card ----------
/** What one step is worth, in damage points, for the player who plays it. `who` is the side the last "select" picked. */
type Ctx = { who: 'opp' | 'you' | 'any'; n: number; f: Filt | null; roles: Set<string> }
const lvCut = (f: Filt | null) => (f?.lv && f.lv[0] === '<=' ? f.lv[1] : f?.lv && f.lv[0] === '=' ? f.lv[1] : 3)
function stepVal(s: Step | any, c: Ctx): number {
  const opp = c.who === 'opp' || s.t === 'allOpp'
  const many = s.t === 'allOpp' || s.t === 'all' ? 2 : Math.max(1, c.n || 1)
  const n = typeof s.n === 'number' ? s.n : 1
  const R = (r: string) => c.roles.add(r)
  switch (s.k) {
    case 'select': c.who = s.sel.who; c.n = s.sel.n; c.f = s.sel.f; return 0
    case 'selectEach': c.who = 'opp'; c.n = 2; c.f = null; return 0
    case 'dmg': if (s.t === 'this' || s.t === 'battle') return 0.8 * n; R('Damage effect'); return 1.2 * n * many
    case 'splitDmg': R('Damage effect'); return 1.2 * n
    case 'hpTrash': R('Damage effect'); return 1.0 * n * many
    case 'hpSteal': R('Damage effect'); return 1.5 * n
    case 'atk': if (n < 0) { R('Trap defense'); return 1.1 * -n } R('Power up'); return 0.9 * n
    case 'defFx': case 'def': R('Trap defense'); return 1.1 * Math.abs(n)
    case 'floor': R('Trap defense'); return 3.0  // "HP cannot reach 0 during this battle": the Cookie lives
    case 'draw': R('Draw'); return 0.8 * n
    case 'drawTo': R('Draw'); return 1.5
    case 'dig': case 'digRest': R('Search'); return 1.0
    case 'scry': case 'reorderTop': case 'topOrBottom': return 0.4
    case 'heal': R('Heal'); return 0.9 * n
    case 'hpUp': R('Heal'); return 1.0 * n
    case 'revive': R('Recursion'); return 2.0
    case 'recover': case 'recycle': case 'flipToHand': case 'hpToHand': R('Recursion'); return 1.0
    case 'trash': case 'faint': case 'toBreak': case 'toDeckBottom': case 'toDeckTop': case 'bounce': case 'hpToDeck': {
      if (opp) { R('Removal'); const l = lvCut(c.f); return (l <= 1 ? 2.5 : l <= 2 ? 3.5 : 4.5) * (s.k === 'bounce' || s.k === 'toDeckTop' ? 0.8 : 1) * many }
      if (s.k === 'toDeckBottom' || s.k === 'bounce') { R('Protect (tuck)'); return 1.5 }
      if (s.k === 'toBreak') { R('Break-area fill'); return 0.5 }
      if (s.k === 'trash') { R('Sacrifice'); return -0.5 }
      return 0
    }
    case 'massMove': R('Removal'); return 4
    case 'playShown': case 'extraPlay': case 'playFrom': R('Free Cookie'); return 2.5  // a Cookie onto the table without paying for it
    case 'toSupport': if (c.who === 'you') { R('Protect (tuck)'); R('Ramp'); return 2.5 } R('Removal'); return 3.0  // my Cookie saved into the support area, or theirs taken off the table
    case 'deckToSupport': case 'handToSupport': case 'trashToSupport': case 'selfToSupport': case 'supportToHp': R('Ramp'); return 1.0 * n
    case 'activeSupport': case 'active': R('Ramp'); return 0.8 * Math.min(n, 3)
    case 'energy': R('Ramp'); return 0.8 * n
    case 'oppDiscard': R('Disrupt'); return 1.2 * n
    case 'oppRandomDiscard': case 'handSteal': R('Disrupt'); return 1.4 * n
    case 'oppMill': R('Disrupt'); return 0.3 * n
    case 'oppSupport': case 'supportOut': case 'oppSupportSelfTrash': case 'bothSupportTrash': if (opp || s.k !== 'supportOut') { R('Disrupt'); return 1.5 } return 0
    case 'oppRestSupport': case 'restSupport': case 'oppSupportFreeze': R('Disrupt'); return 1.0
    case 'freeze': case 'rest': R('Disrupt'); return 1.5
    case 'noAttack': case 'ban': case 'banTurn': case 'noFlip': case 'noHeal': case 'noOnPlay': case 'capAtk': R('Disrupt'); return 1.5
    case 'mill': return 0.1 * n
    case 'handToBreak': case 'selfTrashToBreak': case 'ownTrashToBreak': case 'shownToBreak': R('Break-area fill'); return 0.5
    case 'brkToTrash': R('Break-area trim'); return 1.5
    case 'oppBrkToTrash': return -1
    case 'equip': R('Equip'); return 1.0
    case 'ward': R('Protect (tuck)'); return 1.5
    case 'extraAtkFx': case 'afterBattle': R('Power up'); return 1.5
    case 'win': return 6
    case 'if': return (s.c?.k === 'not' ? 0.9 : 0.65) * steps(s.steps, c)  // "if another X is not ..." is nearly always true
    case 'opt': return Math.max(0, steps(s.steps, c) - 0.8 * costVal(s.costs ?? [], c))
    case 'choose': case 'branch': case 'revealBranch': { const alts = (s.opts ?? s.steps ?? []).map((o: any) => steps(Array.isArray(o) ? o : o.steps ?? [], { ...c })); return alts.length ? Math.max(...alts) : 0.5 }
    case 'revealBottom': case 'reveal': R('Reveal'); return 0.3 + 0.8 * steps(s.steps ?? s.then ?? [], c)
    default: return 0.3
  }
}
function steps(list: Step[] | undefined, c: Ctx): number { let v = 0; for (const s of list ?? []) v += stepVal(s, c); return v }
/** What paying these costs takes away, in the same points. */
function costVal(costs: Cost[] | any[], c?: Ctx): number {
  let v = 0
  for (const x of costs as any[]) {
    switch (x.k) {
      case 'energy': v += 0.7 * String(x.c).length; break
      case 'discard': v += 0.8 * (x.n ?? 1); break
      case 'discardAll': v += 3; break
      // A LV.1 is cheap fuel in the decks that do this.
      case 'ownCookie': v += (x.f?.lv && x.f.lv[1] <= 1 ? 1.2 : 2) * (x.n ?? 1); if (x.to === 'trash') c?.roles.add('Sacrifice'); if (x.to === 'brk') c?.roles.add('Break-area fill'); if (x.to === 'bottom') c?.roles.add('Protect (tuck)'); break
      case 'restThis': v += 0.4; break
      case 'trashThis': case 'faintThis': v += 1.5; break
      case 'trashSupport': v += 1.0 * (x.n ?? 1); break
      case 'bounceSupport': v += 0.3 * (x.n ?? 1); break  // the cards come back to hand
      case 'hpTop': case 'hpTopAny': case 'hpDown': case 'hpDownTo1': v += 1.0 * (x.n ?? 1); break
      case 'handToBreak': v += 0.6; c?.roles.add('Break-area fill'); break
      case 'thisToDeckBottom': v += 0.3; c?.roles.add('Protect (tuck)'); break
      case 'thisToBreak': case 'brkThisToTrash': v += 0.8; break
      case 'mill': v += 0.1 * (x.n ?? 1); break
      case 'either': v += 0.8; break
      default: v += 0.4
    }
  }
  return v
}
const abil = (list: any[] | undefined, mult: number, c: Ctx) => (list ?? []).reduce((a, x) => a + mult * Math.max(0, steps(x.steps, { ...c, who: 'any', n: 1, f: null }) - costVal(x.costs ?? [], c)), 0)

type Read = { power: number; roles: Set<string>; bestAtk: number; atkCost: number; notes: string[] }
function readCard(d: Def, r: Compiled): Read {
  const roles = new Set<string>()
  const c: Ctx = { who: 'any', n: 1, f: null, roles }
  const notes: string[] = []
  let v = 0
  // Attacks: the best one for what it costs (damage plus its "Then" part, less 0.7 a support card), and how big it gets.
  let bestAtk = 0, atkCost = 0, bestNet = -9
  for (const a of r.attacks) {
    const then = steps(a.then, { ...c, who: 'any', n: 1, f: null })
    const cost = a.costs.reduce((s: number, x: any) => s + (x.k === 'energy' ? String(x.c).length : 1), 0)
    const net = a.dmg + then - 0.7 * cost
    if (net > bestNet) { bestNet = net; bestAtk = a.dmg + then; atkCost = cost }
  }
  const isBody = d.type === 'Cookie' || d.type === 'FLIP' || d.type === 'Extra'
  if (isBody) {
    v += 0.9 * d.hp
    if (r.attacks.length) v += 0.8 * bestNet + 0.35 * bestAtk
    if (bestAtk >= 3 || (bestAtk >= 2 && atkCost <= 2)) roles.add('Attacker')
  }
  v += abil(r.skills, 1.3, c)          // Activate skills: usable again and again
  v += abil(r.onPlay, 1.0, c)
  v += abil(r.onFaint, 0.7, c) + abil(r.onTrashed, 0.6, c)
  v += abil(r.onTurnEnd, 1.2, c)
  v += abil(r.onAttacked, 0.8, c)
  for (const k of ['onHurt', 'onBroken', 'onAllyFaint', 'onSupTrashed', 'onAttack', 'onOppTurnEnd'] as const) {
    const st = (r as any)[k] as Step[] | undefined
    if (st?.length) v += (k === 'onAttack' ? 1.0 : 0.7) * Math.max(0, steps(st, { ...c, who: 'any', n: 1, f: null }))
  }
  if (r.onBroken?.length) roles.add('Break-area payoff')
  // A FLIP effect is free when the card is turned over as HP, and a +1 HP there often keeps the Cookie alive through the hit: worth double.
  if (r.flip) { const fc = { ...c, who: 'any' as const, n: 1, f: null }; const fs = steps(r.flip.steps, fc); const heal = /"k":"(heal|hpUp)"/.test(JSON.stringify(r.flip.steps)) ? 1.6 : 1
    const fv = Math.max(0, heal * fs - 0.5 * costVal(r.flip.costs ?? [], c)); v += fv; notes.push(`FLIP worth ${fv.toFixed(1)}`) }
  if (r.blocker) { v += 1.5; roles.add('Blocker') }
  if (r.statics.length) { v += 1.5 * r.statics.length; roles.add('Aura') }
  if ((r as any).play) { // Items and Traps: what playing it does, less what it costs
    const p = (r as any).play
    v += steps(p.steps, { ...c, who: 'any', n: 1, f: null }) - costVal(p.costs ?? [], c)
  }
  if (r.special) { roles.add('Special Play'); v -= 0.3 * costVal(r.special, c) }
  if (r.extra) roles.add('Extra Deck')
  if (r.brkPlay) roles.add('Plays from break area')
  if (r.playCut) v += 0.5
  if (d.type === 'Stage' && !roles.size) roles.add('Stage')
  return { power: v, roles, bestAtk, atkCost, notes }
}

// ---------- 2. Synergy tags and partners ----------
function synergy(d: Def, r: Compiled, roles: Set<string>): { tags: string[]; names: string[]; wantsTag: string[] } {
  const js = JSON.stringify(r)
  const tags = new Set<string>()
  const tag = tagOf(d); if (tag) tags.add(tag)
  const names = new Set<string>(), wantsTag = new Set<string>()
  // Attack names are stored as "name" too: only names of real cards count.
  for (const m of js.matchAll(/"name":"([^"]+)"/g)) if (m[1] !== d.name && NAMES.has(m[1])) names.add(m[1])
  for (const m of js.matchAll(/"tag":"(\w+)"/g)) wantsTag.add(m[1])
  if (/"k":"count","who":"you","zone":"brk"|"per":\{/.test(js)) tags.add('Break-area engine')
  if (roles.has('Break-area fill')) tags.add('Break-area fill')
  if (/"k":"revealBottom"/.test(js)) tags.add('Bottom reveal')
  if (roles.has('Protect (tuck)')) tags.add('Tuck')
  if (roles.has('Sacrifice')) tags.add('Sacrifice')
  if (/"k":"playShown"|"from":"support"/.test(js)) tags.add('Support-area loop')
  if (r.special?.some((x: any) => x.k === 'ownCookie')) tags.add('Special Play')
  if (r.blocker) tags.add('Blocker')
  if (/"type":"FLIP"|"flip":true/.test(js)) tags.add('FLIP synergy')
  if (/"type":"Item"|"k":"item"/.test(js)) tags.add('Item synergy')
  if (/"type":"Trap"/.test(js)) tags.add('Trap synergy')
  if (/"k":"(refreshed|refreshes)"/.test(js)) tags.add('Refresh')
  if (/"k":"hand","who":"you","op":"<="/.test(js)) tags.add('Small hand')
  if (/"zone":"trash"|"k":"trash","who":"you"/.test(js)) tags.add('Trash count')
  if (r.onFaint?.length || r.onTrashed?.length) tags.add('Afterlife')
  for (const t of wantsTag) tags.add(`Wants [${t}]`)
  return { tags: [...tags], names: [...names], wantsTag: [...wantsTag] }
}

// ---------- 3. Tested in games ----------
/** Win chance a card added when played or used, from the judged games (same measure as swing-sum.py section 4), by card name. */
function tested(): Map<string, { v: number; n: number }> {
  const dir = join(HERE, 'swing')
  const by = new Map<string, number[]>()
  for (const f of readdirSync(dir)) for (const l of readFileSync(join(dir, f), 'utf8').split('\n')) {
    if (!l.startsWith('{')) continue
    const e = JSON.parse(l)
    if (!['main', 'replace', 'trap', 'flip', 'optional'].includes(e.kind)) continue
    const bi = e.opts.findIndex((o: string) => ['end', 'none', 'pass', 'no', 'done'].includes(o.split(' ')[0]))
    const base = bi >= 0 ? e.vals[bi] : e.vals.reduce((a: number, b: number) => a + b, 0) / e.vals.length
    e.cards.forEach((c: string | null, i: number) => { if (c && i !== bi) { const a = by.get(c) ?? []; a.push(e.vals[i] - base); by.set(c, a) } })
  }
  const out = new Map<string, { v: number; n: number }>()
  for (const [k, a] of by) if (a.length >= 6) out.set(k, { v: a.reduce((x, y) => x + y, 0) / a.length, n: a.length })
  return out
}

// ---------- Put it together ----------
const BASE = new Map<string, Def>()   // one entry per card (number and name), the first printing
for (const d of DEFS.values()) { const k = `${d.no}|${d.name}`; if (!BASE.has(k)) BASE.set(k, d) }
const NAMES = new Set([...BASE.values()].map((d) => d.name))
const group = (d: Def) => (d.type === 'Cookie' || d.type === 'FLIP' || d.type === 'Extra' ? `${d.type} LV.${d.lv}` : d.type)

type Row = { key: string; id: string; no: string; name: string; type: string; color: string; lv: number; hp: number; set: string; tag: string; pic: string
  power: number; raw: number; play: number | null; used: number; tested: number | null; testedN: number; score: number; rank: number; ofGroup: number; group: string
  roles: string[]; syn: string[]; names: string[]; partners: string[]; text: string }
const rows: Row[] = []
const TEST = tested()
for (const [key, d] of BASE) {
  const r = rules(d.id)
  const rd = readCard(d, r)
  const sy = synergy(d, r, rd.roles)
  const t = TEST.get(d.name)
  rows.push({ key, id: d.id, no: d.no, name: d.name, type: d.type, color: d.color, lv: d.lv, hp: d.hp, set: d.set, tag: tagOf(d), pic: d.pic,
    power: 0, raw: +rd.power.toFixed(2), play: null, used: USE[d.no] ?? 0, tested: t ? Math.round(t.v * 100) : null, testedN: t?.n ?? 0, score: 0, rank: 0, ofGroup: 0, group: group(d),
    roles: [...rd.roles], syn: sy.tags, names: sy.names, partners: [], text: d.text })
}
// Percentile inside a group: 0 for the weakest, 100 for the strongest; ties share the middle.
function pctile(list: Row[], val: (r: Row) => number, put: (r: Row, p: number) => void) {
  const v = list.map(val).sort((a, b) => a - b)
  for (const r of list) {
    const x = val(r); let lo = 0, hi = 0
    for (const y of v) { if (y < x) lo++; else if (y === x) hi++ }
    put(r, list.length > 1 ? Math.round((100 * (lo + (hi - 1) / 2)) / (list.length - 1)) : 50)
  }
}
const groups = new Map<string, Row[]>()
for (const r of rows) { const g = groups.get(r.group) ?? []; g.push(r); groups.set(r.group, g) }
for (const g of groups.values()) pctile(g, (r) => r.raw, (r, p) => (r.power = p))
// Play: log of the usage count against the most used card of the same type (cards of the set with no numbers yet are left out).
const byType = new Map<string, Row[]>()
for (const r of rows) { const k = r.type === 'Extra' ? 'Extra' : r.type; const g = byType.get(k) ?? []; g.push(r); byType.set(k, g) }
for (const g of byType.values()) {
  const max = Math.max(1, ...g.map((r) => r.used))
  for (const r of g) if (!r.no.startsWith('BS13')) r.play = Math.round((100 * Math.log(1 + r.used)) / Math.log(1 + max))
}
// The newest set has no usage numbers yet: until it does, a card is taken to be played as much as the 15 cards of its type closest to it in power.
const estimated = new Set<string>()
for (const g of byType.values()) {
  const known = g.filter((r) => r.play !== null)
  for (const r of g) if (r.play === null && known.length) {
    const near = [...known].sort((a, b) => Math.abs(a.power - r.power) - Math.abs(b.power - r.power)).slice(0, 15)
    r.play = Math.round(near.reduce((a, x) => a + x.play!, 0) / near.length); estimated.add(r.key)
  }
}
for (const r of rows) {
  let s = 0.6 * r.power + 0.4 * r.play!
  if (r.tested !== null) s += Math.max(-8, Math.min(8, r.tested / 2))
  r.score = Math.max(0, Math.min(100, Math.round(s)))
}
for (const g of groups.values()) { g.sort((a, b) => b.score - a.score); g.forEach((r, i) => { r.rank = i + 1; r.ofGroup = g.length }) }
// Partners: the cards it names, then the best cards of a tag it asks for (same color first).
const PAIRS: [string, string][] = [['Bottom reveal', 'Tuck'], ['Tuck', 'Bottom reveal'], ['Break-area engine', 'Break-area fill'], ['Break-area fill', 'Break-area engine'],
  ['Sacrifice', 'Afterlife'], ['Afterlife', 'Sacrifice'], ['Support-area loop', 'Support-area loop'], ['Special Play', 'Afterlife'], ['FLIP synergy', 'FLIP card']]
for (const r of rows) if (r.type === 'FLIP') r.syn.push('FLIP card')
const byName = new Map<string, Row[]>()
for (const r of rows) { const a = byName.get(r.name) ?? []; a.push(r); byName.set(r.name, a) }
for (const r of rows) {
  const p: Row[] = []
  for (const nm of r.names) p.push(...(byName.get(nm) ?? []).slice(0, 1))
  for (const s of r.syn.filter((s) => s.startsWith('Wants ['))) {
    const t = s.slice(7, -1)
    p.push(...rows.filter((x) => x.tag === t && x.key !== r.key && (x.type === 'Cookie' || x.type === 'FLIP' || x.type === 'Extra')).sort((a, b) => (b.color === r.color ? 1 : 0) - (a.color === r.color ? 1 : 0) || b.score - a.score).slice(0, 4))
  }
  // Cards that feed each other's engine: a tucker and a bottom reveal, a break-area filler and a card that counts the break area,
  // a sacrifice outlet and a Cookie that does something when it goes. Same color first, then the best scores.
  for (const [mine, theirs] of PAIRS) if (r.syn.includes(mine)) {
    p.push(...rows.filter((x) => x.key !== r.key && x.syn.includes(theirs) && x.color === r.color && (!r.tag || !x.tag || x.tag === r.tag)).sort((a, b) => b.score - a.score).slice(0, 3))
  }
  r.partners = [...new Set(p.map((x) => x.name))].filter((nm) => nm !== r.name).slice(0, 6)
}
rows.sort((a, b) => a.key.localeCompare(b.key))
const out: Record<string, any> = {}
for (const r of rows) out[r.key] = { s: r.score, p: r.power, r: r.roles, y: r.syn, w: r.partners }
writeFileSync(join(HERE, '../../src/sim/cr/card-scores.json'), JSON.stringify(out))
// The full table for the review page (with text and picture).
writeFileSync(join(HERE, '../../public/cookierun-card-scores.json'), JSON.stringify(rows.map((r) => ({ key: r.key, no: r.no, name: r.name, type: r.type, color: r.color, lv: r.lv, hp: r.hp, set: r.set, tag: r.tag, pic: r.pic,
  score: r.score, power: r.power, play: r.play, playEst: estimated.has(r.key), used: r.used, tested: r.tested, testedN: r.testedN, rank: r.rank, of: r.ofGroup, group: r.group, roles: r.roles, syn: r.syn, partners: r.partners, text: r.text }))))

// ---------- Summary ----------
const show = Number(process.argv[process.argv.indexOf('--show') + 1]) || 0
console.log(`${rows.length} cards scored. Groups: ${[...groups].map(([k, g]) => `${k} ${g.length}`).join(', ')}`)
// Check: does the text-based power agree with what players run? (Spearman, cards with usage numbers, by type)
for (const [k, g] of byType) {
  const h = g.filter((r) => !estimated.has(r.key))
  const rk = (a: number[]) => { const s = a.map((x, i) => [x, i]).sort((p, q) => p[0] - q[0]); const o = new Array(a.length); s.forEach(([, i], j) => (o[i] = j)); return o }
  const a = rk(h.map((r) => r.power)), b = rk(h.map((r) => r.used)); const n = h.length
  const d2 = a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0)
  console.log(`  ${k}: power against usage, rank correlation ${(1 - (6 * d2) / (n * (n * n - 1))).toFixed(2)} over ${n} cards`)
}
if (show) for (const [k, g] of [...groups].sort()) {
  console.log(`\n${k}`)
  for (const r of g.slice(0, show)) console.log(`  ${String(r.score).padStart(3)}  p${String(r.power).padStart(3)} u${String(r.play ?? '-').padStart(3)}${r.tested !== null ? ` t${r.tested}` : ''}  ${r.no} ${r.name} (${r.color}) [${r.roles.join(', ')}]`)
}

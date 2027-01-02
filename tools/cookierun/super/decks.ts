// Decks for the super bot to learn from: put together from every playable card, so that cards that ask for each other end up together.
// Not used: the starter decks (Jeff: do not train on those) and the 19 EcoEco decks (they come after the cards are learned).
import { readFileSync, readdirSync } from 'node:fs'
import { DEFS, isCookie, playable, rules, tagOf, type Def } from '../../../src/sim/cr/engine.js'
import type { Filt } from '../../../src/sim/cr/text.js'
import { CARDS } from '../../../src/sim/cr/super/traits.js'

export type Deck = { name: string; ids: string[]; extra: string[] }
const ROOT = process.env.CR_ROOT || '/home/user/takaradeckbuilder'
const open = (o: Record<string, number> | undefined) => Object.entries(o || {}).flatMap(([k, n]) => Array<string>(n).fill(k))
export const ECO: Deck[] = readdirSync(`${ROOT}/tools/bot-lab/decks/cookierun`).filter((f) => f.endsWith('.json')).sort().map((f) => { const d = JSON.parse(readFileSync(`${ROOT}/tools/bot-lab/decks/cookierun/${f}`, 'utf8')); const all = [...open(d.cards), ...open(d.extra)], ex = (id: string) => DEFS.get(id)?.type === 'Extra'; return { name: f.replace('.json', ''), ids: all.filter((id) => !ex(id)), extra: all.filter(ex) } })
const usage = JSON.parse(readFileSync(`${ROOT}/tools/cookierun/usage.json`, 'utf8')) as Record<string, number>

export const rng = (seed: number) => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }

const POOL = CARDS.filter((d) => playable(d.id))
/** Cards kept out of all learning, to see later how the bot plays cards it never met. */
export const KEPT = new Set<string>()
{ const r = rng(77); for (const d of POOL) if (!usage[d.no] && r() < 0.1) KEPT.add(d.id) }

type Want = { f: Filt }
const wants = new Map<string, Want[]>()
/** What a card asks for by name or kind, anywhere in its text. */
function wantsOf(d: Def): Want[] {
  let w = wants.get(d.id)
  if (w) return w
  w = []
  const walk = (x: any) => { if (!x || typeof x !== 'object') return; if (Array.isArray(x)) { x.forEach(walk); return } if (x.f && typeof x.f === 'object' && (x.f.name || x.f.tag || x.f.group || x.f.flip || x.f.type)) w!.push({ f: x.f }); if (x.k === 'stage' && x.name) w!.push({ f: { name: x.name } }); for (const v of Object.values(x)) walk(v) }
  const r = rules(d.id) as any
  for (const k of Object.keys(r)) if (k !== 'why') walk(r[k])
  if (r.brkSwap) w.push({ f: { name: r.brkSwap.name } })
  wants.set(d.id, w)
  return w
}
const meets = (d: Def, f: Filt) => {
  if (f.name) return d.name === f.name || d.name.replace(/ \d$/, '') === f.name
  if (f.group) return d.name.startsWith(f.group)
  if (f.tag) return tagOf(d) === f.tag && (!f.lv || d.lv === f.lv[1])
  if (f.flip) return d.type === 'FLIP'
  if (f.type) return d.type === f.type
  return false
}
const pairMemo = new Map<string, number>()
/** How much two cards ask for each other. */
export function pull(a: Def, b: Def): number {
  const k = a.id < b.id ? `${a.id} ${b.id}` : `${b.id} ${a.id}`
  let n = pairMemo.get(k)
  if (n != null) return n
  n = 0
  for (const w of wantsOf(a)) if (meets(b, w.f)) n += w.f.name ? 4 : 1
  for (const w of wantsOf(b)) if (meets(a, w.f)) n += w.f.name ? 4 : 1
  n = Math.min(8, n)
  pairMemo.set(k, n)
  return n
}
const COLORS = ['Red', 'Yellow', 'Green', 'Blue', 'Purple', 'Black']
const byColor = new Map(COLORS.map((c) => [c, POOL.filter((d) => d.type !== 'Extra' && !KEPT.has(d.id) && (d.color === c || d.color === 'Pure'))]))
const extraOf = new Map(COLORS.map((c) => [c, POOL.filter((d) => d.type === 'Extra' && !KEPT.has(d.id) && (d.color === c || d.color === 'Pure'))]))

export const RARE_AT = 1e6, TEST_AT = 2e6
/** Cards with too few practice games so far (ids in a file, made from the card sheets). */
const RARE: Def[] = (() => { try { const l = new Set(JSON.parse(readFileSync(process.env.CR_RARE || '/home/user/work/rare.json', 'utf8')) as string[]); return POOL.filter((d) => l.has(d.id) && !KEPT.has(d.id)) } catch { return [] } })()
let un: Def[] | null = null
/** The kept out cards that are in no deck it practises with. */
export const unseen = (): Def[] => un ??= (() => { const met = new Set([...ECO, ...REAL_LEARN].flatMap((d) => [...d.ids, ...d.extra])); return POOL.filter((d) => KEPT.has(d.id) && !met.has(d.id)) })()
/** A deck of one color (sometimes two) grown around one card: every next card is likelier when the deck already asks for it. */
export function grow(seed: number): Deck {
  const r = rng(seed * 7919 + 11)
  // Seeds from RARE_AT on start from a card with too few practice games, from TEST_AT on from a card the bot never practised with.
  const from = seed >= TEST_AT ? unseen() : seed >= RARE_AT ? RARE : [], lead = from.length ? from[Math.floor(r() * from.length)] : null
  const c = lead && lead.color !== 'Pure' ? lead.color : COLORS[Math.floor(r() * (r() < 0.25 ? 6 : 5))], c2 = r() < 0.15 || c === 'Black' ? COLORS[Math.floor(r() * 5)] : c
  const pool = [...new Set([...byColor.get(c)!, ...(c2 !== c ? byColor.get(c2)! : []), ...(lead && lead.type !== 'Extra' ? [lead] : [])])]
  const known = r() < 0.6 ? 1 : 0.15 // often near what people play, often anything
  const base = pool.map((d) => (0.15 + Math.sqrt(usage[d.no] || 0) / 12 * known) * (d.color === c ? 1 : 0.35))
  const ids: string[] = [], picked: Def[] = []
  const have = new Set<string>()
  let flips = 0, cookies = 0, big = 0, rest = 0
  const bonus = new Float64Array(pool.length)
  const add = (i: number) => {
    const d = pool[i]
    have.add(d.no + d.name); picked.push(d)
    const n = Math.min(60 - ids.length, d.type === 'Stage' ? 2 + Math.floor(r() * 3) : d.lv >= 3 ? 2 + Math.floor(r() * 3) : r() < 0.75 ? 4 : 2 + Math.floor(r() * 2), d.type === 'FLIP' ? 16 - flips : 4)
    for (let k = 0; k < n; k++) ids.push(d.id)
    if (d.type === 'FLIP') flips += n
    if (isCookie(d)) { cookies += n; if (d.lv >= 3) big += n } else rest += n
    for (let j = 0; j < pool.length; j++) bonus[j] += pull(d, pool[j])
  }
  // The first card: any card, each as likely, so every card gets its decks.
  const first = lead && pool.includes(lead) ? pool.indexOf(lead) : Math.floor(r() * pool.length)
  add(first)
  for (let guard = 0; ids.length < 60 && guard < 400; guard++) {
    const w = pool.map((d, j) => {
      if (have.has(d.no + d.name)) return 0
      if (d.type === 'FLIP' && flips >= 15) return 0
      if (!isCookie(d) && rest >= 20) return 0
      if (isCookie(d) && d.type !== 'FLIP' && d.lv >= 3 && big >= 12) return 0
      const need = d.type === 'FLIP' ? (flips < 12 ? 2.5 : 1) : isCookie(d) ? (cookies < 34 ? 1.6 : 0.8) : 1
      return base[j] * need * (1 + bonus[j] * 0.9)
    })
    let t = r() * w.reduce((a, b) => a + b, 0), i = 0
    for (; i < w.length - 1; i++) { t -= w[i]; if (t <= 0) break }
    if (w[i]) add(i)
  }
  const ex: string[] = lead && lead.type === 'Extra' ? [lead.id, lead.id] : []
  const xs = extraOf.get(c)!
  if (r() < 0.6) for (let g = 0; g < 30 && ex.length < 6 && xs.length; g++) { const d = xs[Math.floor(r() * xs.length)]; if (ex.filter((x) => x === d.id).length < 2 && r() < 0.2 + Math.min(0.8, picked.reduce((a, b) => a + pull(d, b), 0) / 4)) ex.push(d.id) }
  return { name: `own-${seed}`, ids, extra: ex }
}
/** Real decks from the games people played on the site, without starters and EcoEco decks or close copies of them. */
export const REAL: Deck[] = (() => { try { return JSON.parse(readFileSync(process.env.CR_REAL || '/home/user/work/real-clean.json', 'utf8')) as Deck[] } catch { return [] } })()
/** Two of every seven real decks are kept out of learning. */
export const REAL_LEARN = REAL.filter((_, i) => i % 7 < 5), REAL_KEPT = REAL.filter((_, i) => i % 7 >= 5)
export { DEFS }

const defOf = (id: string): Def => DEFS.get(id)!
for (const d of [...ECO, ...REAL]) if (d.ids.length !== 60 || d.extra.length > 6 || d.ids.some((id) => defOf(id)?.type === 'Extra')) throw new Error(`deck ${d.name}: ${d.ids.length} cards, ${d.extra.length} Extra cards, or an Extra card in the main deck`)
/** A real or EcoEco deck with a few of its cards changed for others that fit it, so a deck is never learned by heart. */
export function changed(seed: number): Deck {
  const r = rng(seed * 6007 + 3), all = [...ECO, ...REAL_LEARN], b = all[Math.floor(r() * all.length)]
  const kinds = [...new Set(b.ids)], cards = kinds.map(defOf), col = new Set(cards.map((d) => d.color))
  const out = new Set(kinds.filter(() => r() < 0.15 + 0.3 * ((seed % 7) / 7))), ids = b.ids.filter((id) => !out.has(id))
  const pool = POOL.filter((d) => d.type !== 'Extra' && !KEPT.has(d.id) && col.has(d.color) && !kinds.includes(d.id))
  const fit = pool.map((d) => 0.15 + Math.sqrt(usage[d.no] || 0) / 12 + cards.reduce((a, c) => a + (out.has(c.id) ? 0 : pull(c, d)), 0) * 0.5)
  for (const id of out) { // the same kind of card comes in, and about the same level
    const o = defOf(id), n = b.ids.filter((x) => x === id).length
    const w = pool.map((d, i) => ids.includes(d.id) || d.type !== o.type || Math.abs((d.lv || 0) - (o.lv || 0)) > 1 ? 0 : fit[i]), sum = w.reduce((a, c) => a + c, 0)
    let t = r() * sum, i = 0
    for (; i < w.length - 1; i++) { t -= w[i]; if (t <= 0) break }
    const id2 = sum > 0 ? pool[i].id : id
    for (let k = 0; k < n; k++) ids.push(id2)
  }
  return { name: `changed-${seed}`, ids, extra: [...b.extra] }
}

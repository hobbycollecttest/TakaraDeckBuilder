// Automatic deck builder for CookieRun: Braverse.
// The player picks a few cards; this works out what the deck is trying to do and fills the rest,
// following Jeff's deck rules (2026-12-11) and what the decks players saved on the site run together.
import raw from '../cookierun.json'
import tagsRaw from '../sim/cr/tags.json'
// How often each card shows up in players' decks, from the official CookieRun: Braverse site (sets up to BS12).
import usageRaw from './cr-usage.json'
import type { Deck } from '../game'
// Card scores (0 to 100 for its type and level) and synergy partners, from tools/cookierun/card-scores.ts.
import { scoreOf } from '../sim/cr/cardscore'
/** Switches for the lab (tools/cookierun/build-test.ts): scores 0 goes back to the builder before card scores. */
export const AUTO = { scores: 2 } // 2 won in tools/cookierun/build-test.ts (see NOTES.md, 2026-12-13 card scores)

type CR = { id: string; no: string; name: string; alt: number; set: string; rarity: string; type: string; color: string; lv: number | null; hp: number | null; text: string }
const ALL = raw as CR[]
const TAG = tagsRaw as Record<string, string>
const BY_ID = new Map(ALL.map((c) => [c.id, c]))
const USAGE = usageRaw as Record<string, number>
const setOf = (no: string) => /^([A-Z]+\d*)/.exec(no)?.[1] || ''
const COVERED = new Set(Object.keys(USAGE).map(setOf))
const TOP = new Map<string, number>()
for (const c of ALL) TOP.set(c.color + c.type, Math.max(TOP.get(c.color + c.type) || 1, USAGE[c.no] || 0))
/** 0 to 1: how much players use the card next to the most used card of its color. Cards newer than the numbers count as middling. */
const used = (c: CR) => (COVERED.has(setOf(c.no)) ? Math.sqrt((USAGE[c.no] || 0) / (TOP.get(c.color + c.type) || 1)) : 0.4)
// One printing per card number for adding: the first, plain one.
const FIRST = new Map<string, CR>()
for (const c of ALL) if (!FIRST.has(c.no) || (FIRST.get(c.no)!.alt && !c.alt)) FIRST.set(c.no, c)

// Jeff's basic rules.
export const RULES = {
  deck: 60,
  copies: 4,
  cookies: [24, 30], // LV.1 to LV.3 Cookies, FLIP cards not counted
  flip: [12, 16], // 12 to 14 when the deck runs Stages
  traps: [10, 12], // 12 unless space is short, never below 10
  items: 8, // at most
  stage: 4, // 0, or 3 to 4 of the same Stage
  extra: 6, // fill all 6
  destiny: 'BS11-091', // Avatar of Destiny takes 1 Extra slot in almost every deck, not in Shadow Milk decks
}

const NOT_NAMES = new Set(['Activate', 'Once Per Turn', 'On Play', 'Your Turn', 'EXTRA', 'Blocker', 'Equip', 'Special Play', 'Awaken', 'Skill', 'mt', 'mou', 'R', 'Y', 'G', 'B', 'P', 'K', 'N'])
const TAGS = new Set(Object.values(TAG))
const names = (c: CR) => [...(c.text || '').matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]).filter((n) => !NOT_NAMES.has(n) && !TAGS.has(n))
const tagsIn = (c: CR) => [...(c.text || '').matchAll(/\[([^\]]+)\]/g)].map((m) => m[1]).filter((n) => TAGS.has(n))
const baseName = (n: string) => n.replace(/ \d$/, '')
// Plain-word themes a card plays into.
const THEMES: [string, RegExp][] = [
  ['playing Cookies from the support area', /played from (your|the) support area|Cookie from your support area/i], ['playing Cookies from the break area', /from your break area/i], ['playing Cookies from the trash', /from (your|the) trash\.?[^.]*play|play[^.]*from your trash/i],
  ['fainting', /faint/i], ['the break area', /break area/i], ['the support area', /support area/i], ['the trash', /trash/i],
  ['hand size', /cards? or (less|more) in your hand|in your opponent's hand/i], ['FLIP cards', /FLIP/], ['Special Play', /Special Play/],
  ['refreshing', /refresh/i], ['Equip', /\[Equip\]/], ['Blockers', /Blocker/], ['face-up HP', /face-up/i], ['healing', /gains \+\d+ HP/i], ['chip damage', /receives? \d+ damage/i],
]
const themesOf = (c: CR) => THEMES.filter(([, re]) => re.test(c.text || '')).map(([t]) => t)
const isCookie = (c: CR) => c.type === 'Cookie'
const group = (c: CR) => (c.type === 'Cookie' ? 'cookie' : c.type === 'FLIP' ? 'flip' : c.type === 'Trap' ? 'trap' : c.type === 'Item' ? 'item' : c.type === 'Stage' ? 'stage' : c.type === 'Extra' ? 'extra' : 'other')

export type Suggestion = { id: string; name: string; no: string; type: string; score: number; why: string; /** How it works with the cards already picked. */ syn: string[] }
export type Plan = { colors: string[]; tag: string | null; themes: string[]; shadowMilk: boolean }
export type FillResult = { deck: Deck; added: Deck; plan: Plan; notes: string[] }

/** What the chosen cards say about the deck. */
export function readPlan(deck: Deck): Plan {
  const color: Record<string, number> = {}, tag: Record<string, number> = {}, theme: Record<string, number> = {}
  let cookies = 0
  let shadowMilk = false
  for (const [id, n] of Object.entries(deck)) {
    const c = BY_ID.get(id)
    if (!c) continue
    if (c.color && c.color !== 'Pure') color[c.color] = (color[c.color] || 0) + n
    if (c.type !== 'Extra' && (isCookie(c) || c.type === 'FLIP')) { cookies += n; if (TAG[c.no]) tag[TAG[c.no]] = (tag[TAG[c.no]] || 0) + n }
    for (const t of tagsIn(c)) tag[t] = (tag[t] || 0) + n / 2
    for (const t of themesOf(c)) theme[t] = (theme[t] || 0) + n
    if (/Shadow Milk/.test(c.name)) shadowMilk = true
  }
  const total = Object.values(color).reduce((a, b) => a + b, 0)
  const colors = Object.entries(color).sort((a, b) => b[1] - a[1]).filter(([, n], i) => i === 0 || n >= total * 0.25).map(([c]) => c).slice(0, 2)
  const bestTag = Object.entries(tag).sort((a, b) => b[1] - a[1])[0]
  return {
    colors,
    tag: bestTag && bestTag[1] >= Math.max(2, cookies * 0.3) ? bestTag[0] : null,
    themes: Object.entries(theme).sort((a, b) => b[1] - a[1]).filter(([t, n], i) => i < 4 || (/^playing/.test(t) && n >= 4)).map(([t]) => t),
    shadowMilk,
  }
}

type Stats = { decks: number; has: Map<string, number>; pair: Map<string, Map<string, number>> }
/** How often card numbers show up together in the saved public decks. */
export function learn(publicDecks: Deck[]): Stats {
  const has = new Map<string, number>(), pair = new Map<string, Map<string, number>>()
  for (const d of publicDecks) {
    const nos = [...new Set(Object.keys(d).map((id) => BY_ID.get(id)?.no).filter(Boolean) as string[])]
    for (const a of nos) {
      has.set(a, (has.get(a) || 0) + 1)
      const m = pair.get(a) || new Map<string, number>()
      for (const b of nos) if (b !== a) m.set(b, (m.get(b) || 0) + 1)
      pair.set(a, m)
    }
  }
  return { decks: publicDecks.length, has, pair }
}

/** Every card the deck could add, best first, with the reason in plain words. */
/** Cards to add, best first. The list for players leaves out cards already in the deck; the filler also tops up the picks. */
export function suggest(deck: Deck, publicDecks: Deck[] = [], plan = readPlan(deck), owned = false): Suggestion[] {
  if (!plan.colors.length) return []
  const st = learn(publicDecks.filter((d) => readPlan(d).colors[0] === plan.colors[0]))
  const chosen = new Map<string, { c: CR; n: number }>()
  for (const [id, n] of Object.entries(deck)) { const c = BY_ID.get(id); if (c) { const o = chosen.get(c.no); chosen.set(c.no, { c, n: (o?.n || 0) + n }) } }
  const chosenNames = new Set([...chosen.values()].map((x) => baseName(x.c.name)))
  const picks = [...chosen.values()].reduce((a, x) => a + x.n, 0)
  const out: Suggestion[] = []
  for (const c of FIRST.values()) {
    const inColor = plan.colors.includes(c.color) || (c.color === 'Pure' && c.type === 'Extra')
    if (!inColor || group(c) === 'other' || (chosen.get(c.no)?.n || 0) >= RULES.copies || (!owned && chosen.has(c.no))) continue
    const syn: string[] = []
    if (c.type === 'Extra' && /Shadow Milk/.test(c.name) && !plan.shadowMilk && c.color !== plan.colors[0]) continue
    let score = 0
    const why: string[] = []
    // What players run together.
    let bestPair = 0, bestWith = ''
    for (const { c: k } of chosen.values()) {
      const n = st.has.get(k.no) || 0
      if (n < 2) continue // one deck is not a pattern
      const share = (st.pair.get(k.no)?.get(c.no) || 0) / n
      score += share * 6 / Math.max(1, chosen.size) * 2
      if (share > bestPair) { bestPair = share; bestWith = k.name }
    }
    if (bestPair >= 0.5) why.push(`in ${Math.round(bestPair * 100)}% of public decks with ${bestWith}`)
    const pop = st.decks >= 3 ? (st.has.get(c.no) || 0) / st.decks : 0
    score += pop * 3
    if (pop >= 0.5 && !why.length) why.push(`in ${st.has.get(c.no)} of ${st.decks} public ${plan.colors[0]} decks`)
    // From the same set as most of the picks: a set's cards are made to work together.
    const sameSet = [...chosen.values()].reduce((a, x) => a + (x.c.set === c.set ? x.n : 0), 0) / Math.max(1, picks)
    score += sameSet * 1.2
    if (sameSet >= 0.5 && !why.length) why.push(`from the same set as your picks`)
    // The card itself: its card score (what its text does for its type and level, and how much players run it).
    const cs = scoreOf(c)
    // Modes (tested in tools/cookierun/build-test.ts): 0 the builder as it was, 1 the card score replaces the plain measure and
    // usage, 2 the old measure and usage stay and the card score adds a small nudge, 3 only the partner links are added,
    // 4 the card's power (its text, without usage) replaces the plain measure and usage stays.
    const M = AUTO.scores
    if (M === 1) score += (cs.s - 50) * 0.07
    if (M === 2) score += (cs.s - 50) * 0.03
    if (M === 4) score += (cs.p - 50) * 0.05
    if (M && M !== 3 && cs.s >= 85 && !why.length) why.push(`one of the strongest ${c.type === 'Cookie' || c.type === 'FLIP' ? `LV.${c.lv} ${c.type === 'FLIP' ? 'FLIP cards' : 'Cookies'}` : `${c.type}s`} (card score ${cs.s})`)
    if (M) {
      // Cards that feed each other's engine (a tucker and a bottom reveal, a break-area filler and a card that counts the break area ...).
      const mate = [...chosen.values()].find((x) => x.c.no !== c.no && (cs.w.includes(x.c.name) || scoreOf(x.c).w.includes(c.name)))
      if (mate) { score += 1.5; syn.push(`Works with ${mate.c.name}`) }
    }
    if (M === 0 || M === 2 || M === 3) {
      // A plain measure of the card itself: HP, damage for the energy paid, and having an effect.
      const atk = /<((?:\[[RYGBPKN]\])+)>[^\n]*?(\d+)\s*(?:\n|$)/.exec(c.text || '')
      if (atk && (c.type === 'Cookie' || c.type === 'FLIP')) score += (Number(atk[2]) - atk[1].length / 3) * 0.35
      if (c.type === 'Cookie') score += (c.hp || 0) * 0.12 + ((c.text || '').split('\n').length > 2 ? 0.4 : 0)
    }
    // A card that powers up the deck's own attackers.
    if (new RegExp(`your \\[(${plan.colors.map((x) => x[0]).join('|')})\\][^\\n]*?Cookies (gain|deal) \\+`).test(c.text || '')) { score += 2; why.push('powers up your attackers'); syn.push(`Powers up your ${plan.colors[0]} attackers`) }
    const u = used(c)
    if (M !== 1) score += (u - 0.4) * 4 // in mode 1 the card score already counts how much players run it
    if (u >= 0.6 && !why.length) why.push('a card players use a lot')
    if (c.type === 'FLIP' && /FLIP: (Draw|<Discard 1 card\.> The Cookie)/.test(c.text || '')) score += 0.5
    // What the card text says.
    const mine = names(c).map(baseName)
    // An Awaken Extra needs its own Cookie in the main deck.
    if (c.type === 'Extra' && /Awaken/.test(c.text || '') && !mine.some((n) => [...chosen.values()].some((x) => x.c.type !== 'Extra' && baseName(x.c.name) === n))) continue
    const hit = mine.find((n) => chosenNames.has(n))
    if (hit) { score += 3; why.push(`works with ${hit}`); syn.push(`Its effect uses ${hit}`) }
    else if (mine.length && !mine.includes(baseName(c.name))) {
      // Its effect names a card the deck does not have.
      if (c.type === 'Extra' && /Awaken/.test(c.text || '')) continue
      score -= 2.5
    }
    const wanted = [...chosen.values()].find((x) => names(x.c).map(baseName).includes(baseName(c.name)))
    if (wanted) { score += 3; why.push(`${wanted.c.name} calls for it`); syn.push(`${wanted.c.name} names it in its effect`) }
    const needs = tagsIn(c)
    if (needs.length && plan.tag && needs.includes(plan.tag)) { score += 1.5; if (!why.length) why.push(`uses [${plan.tag}] Cookies`); syn.push(`Uses your [${plan.tag}] Cookies`) }
    if (needs.length && !needs.some((t) => t === plan.tag)) score -= 2.5 // its effect needs a kind of Cookie the deck does not run
    if (plan.tag && TAG[c.no] === plan.tag) { score += 1.5; if (!why.length) why.push(`an [${plan.tag}] card like your deck`) }
    if (plan.tag && (c.type === 'Cookie' || c.type === 'FLIP') && TAG[c.no] !== plan.tag) score -= 2 // a tribe deck wants its own tribe
    if (!plan.tag && TAG[c.no] === 'Arena' && /\[Arena\]/.test(c.text || '')) score -= 1
    const shared = themesOf(c).filter((t) => plan.themes.includes(t))
    score += shared.reduce((a, t) => a + (/^playing/.test(t) ? 1.5 : 0.6), 0)
    if (shared.length && !why.length) why.push(`plays into ${shared.slice(0, 2).join(' and ')}`)
    // Broad words like "the trash" match too many cards to count as a real link.
    for (const t of shared.filter((x) => x !== 'the trash' && x !== 'the support area').slice(0, 2)) {
      const re = THEMES.find(([n]) => n === t)![1]
      const mate = [...chosen.values()].find((x) => x.c.no !== c.no && re.test(x.c.text || ''))
      if (mate) syn.push(`Plays into ${t}, like ${mate.c.name}`)
    }
    if (isCookie(c) && c.lv === 3 && (c.hp || 0) >= 5) score += 0.4
    if (c.no === RULES.destiny && !plan.shadowMilk) { score += 4; why.unshift('goes in almost every Extra Deck') }
    if (!why.length) why.push(`a ${plan.colors[0]} ${c.type === 'Cookie' ? `LV.${c.lv} Cookie` : c.type}`)
    if (chosen.has(c.no)) why.unshift('more copies of a card you picked')
    out.push({ id: c.id, name: c.name, no: c.no, type: c.type, score, why: why.slice(0, 2).join(', '), syn: syn.slice(0, 2) })
  }
  return out.sort((a, b) => b.score - a.score)
}

/** Fills the deck to 60 cards and a full Extra Deck. The player's own cards are never removed or changed. */
export function fill(deck: Deck, publicDecks: Deck[] = []): FillResult {
  const plan = readPlan(deck)
  const notes: string[] = []
  const out: Deck = { ...deck }
  const added: Deck = {}
  if (!plan.colors.length) return { deck: out, added, plan, notes: ['Pick a few cards first so the builder can tell what the deck is about.'] }
  const copiesOf = (no: string) => Object.entries(out).reduce((a, [id, n]) => a + (BY_ID.get(id)?.no === no ? n : 0), 0)
  const count = (g: string) => Object.entries(out).reduce((a, [id, n]) => a + (group(BY_ID.get(id)!) === g ? n : 0), 0)
  const main = () => Object.entries(out).reduce((a, [id, n]) => a + (BY_ID.get(id)!.type === 'Extra' ? 0 : n), 0)
  const add = (id: string, n: number) => { if (n <= 0) return; out[id] = (out[id] || 0) + n; added[id] = (added[id] || 0) + n }
  const ranked = suggest(deck, publicDecks, plan, true)
  const best = ranked[0]?.score || 1
  // Fewer kinds in more copies: a deck draws its key cards more often that way.
  const want = (s: Suggestion) => (s.score >= best * 0.35 ? 4 : 3)
  const take = (g: string, upTo: number, filter: (c: CR) => boolean = () => true, have: () => number = () => count(g)) => {
    for (const s of ranked) {
      if (have() >= upTo || main() >= RULES.deck) break
      const c = BY_ID.get(s.id)!
      if (group(c) !== g || !filter(c)) continue
      const room = Math.min(RULES.copies - copiesOf(c.no), upTo - have(), RULES.deck - main(), Math.max(0, want(s) - copiesOf(c.no)))
      // A single new copy is rarely drawn: top up a card already in the deck instead.
      if (room === 1 && !copiesOf(c.no)) { const more = ranked.find((x) => { const k = BY_ID.get(x.id)!; return group(k) === g && filter(k) && copiesOf(k.no) && copiesOf(k.no) < RULES.copies }); if (more) add(BY_ID.get(more.id)!.id === more.id && out[more.id] != null ? more.id : Object.keys(out).find((id) => BY_ID.get(id)!.no === more.no)!, 1); continue }
      add(c.id, room)
    }
  }

  // Stage: none, or 4 of one Stage. A Stage the player picked is filled to 4; otherwise one is added only when players clearly run it.
  const pickedStage = Object.keys(deck).map((id) => BY_ID.get(id)!).find((c) => c.type === 'Stage')
  if (pickedStage) add(pickedStage.id, RULES.stage - copiesOf(pickedStage.no))
  else {
    // Only a Stage the picks call for, or one most public decks of this color run.
    const s = ranked.find((x) => x.type === 'Stage')
    if (s && s.score >= Math.max(4, best * 0.5)) { add(s.id, RULES.stage); notes.push(`Added 4 ${s.name}: ${s.why}.`) }
  }
  const hasStage = count('stage') > 0
  // Targets inside Jeff's ranges, then the rest goes to Items (at most 8) and back to Cookies and FLIP cards.
  let cookies = Math.max(26, count('cookie')), flip = Math.max(hasStage ? 13 : 14, count('flip')), traps = Math.max(12, count('trap'))
  let items = RULES.deck - count('stage') - cookies - flip - traps
  const itemFloor = count('item')
  if (items < itemFloor) { const cut = itemFloor - items; const t = Math.min(cut, traps - Math.max(10, count('trap'))); traps -= t; items += t }
  if (items < itemFloor) { const cut = itemFloor - items; const c2 = Math.min(cut, cookies - Math.max(24, count('cookie'))); cookies -= c2; items += c2 }
  if (items < itemFloor) { const cut = itemFloor - items; const f2 = Math.min(cut, flip - Math.max(12, count('flip'))); flip -= f2; items += f2 }
  // Cookies: the best ones first, with enough LV.1 to start a game (8 or more) and no more than 10 LV.3.
  const atLv = (lv: number) => () => Object.entries(out).reduce((a, [id, n]) => { const c = BY_ID.get(id)!; return a + (isCookie(c) && Math.min(c.lv || 1, 3) === lv ? n : 0) }, 0)
  take('cookie', Math.max(atLv(1)(), 8), (c) => (c.lv || 1) === 1 && count('cookie') < cookies, atLv(1))
  take('cookie', cookies, (c) => Math.min(c.lv || 1, 3) < 3 || atLv(3)() < 10)
  take('cookie', cookies)
  take('flip', flip)
  take('trap', traps)
  take('item', Math.min(RULES.items, Math.max(items, count('item'))))
  // Still short: more Cookies, then FLIP cards, then Traps, inside the rules.
  if (main() < RULES.deck) take('cookie', RULES.cookies[1])
  if (main() < RULES.deck) take('flip', RULES.flip[1])
  if (main() < RULES.deck) take('trap', 16)
  if (main() < RULES.deck) for (const s of ranked) { const c = BY_ID.get(s.id)!; if (group(c) === 'stage' || group(c) === 'extra' || (c.type === 'FLIP' && count('flip') >= RULES.flip[1])) continue; add(c.id, Math.min(RULES.copies - copiesOf(c.no), RULES.deck - main())); if (main() >= RULES.deck) break }

  // Extra Deck: all 6 slots. Avatar of Destiny takes one, except in Shadow Milk decks.
  if (!plan.shadowMilk && !copiesOf(RULES.destiny) && count('extra') < RULES.extra) add(FIRST.get(RULES.destiny)!.id, 1)
  for (const s of ranked) {
    if (count('extra') >= RULES.extra) break
    const c = BY_ID.get(s.id)!
    if (c.type !== 'Extra' || c.no === RULES.destiny) continue
    add(c.id, Math.min(RULES.copies - copiesOf(c.no), RULES.extra - count('extra'), s.score >= best * 0.5 ? 3 : 2))
  }
  if (main() > RULES.deck) notes.push(`Your picks already have ${main()} cards, more than 60.`)
  return { deck: out, added, plan, notes }
}

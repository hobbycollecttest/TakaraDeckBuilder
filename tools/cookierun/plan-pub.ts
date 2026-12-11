// FROZEN COPY of src/sim/cr/plan.ts as published 2026-12-11, for the @pub lab player (ai-2026-12-06c.ts).
// The bot reads its deck before the game: what the cards ask for, and the game plan that follows from them.
// Jeff (2026-12-07): "the bot needs to first analyze what deck it is using, and then come up with a gameplan or find which gameplan fits better. Also read the cards."
// Everything here comes from the cards' own text (as the simulator compiles it), not from the deck's name, so a new deck gets a plan too.
import { DEFS, rules, tagOf, isCookie, type Def } from '../../src/sim/cr/engine.js'
const isExtra = (d: Def) => d.type === 'Extra'
import type { Compiled } from '../../src/sim/cr/text.js'

export type DeckPlan = {
  /** The plan's short name, and the plan in plain words (shown in the game to the player, on the review page, and by tools/cookierun/plan.ts). */
  name: string
  lines: string[]
  /** Break-area engine: the number of Cookies of `brkTag` my own break area should hold to switch my cards on (0: no such engine). */
  brkGoal: number
  brkTag: string
  /** How many card copies ask for that number. */
  brkCards: number
  /** Cookies that do something when they are placed in my break area (the ones to place there first). */
  rewards: string[]
  /** Cards that put my own Cookies in my break area as a cost. */
  fillers: string[]
  /** Cards that take a Cookie out of my break area (lower my break level). */
  trims: string[]
  /** Big Cookies and Extra Deck Cookies that end the game. */
  finishers: string[]
  /** Cards that give HP back. */
  sustain: string[]
  /** Cards that play Cookies out of the support area (an Arena Green style loop). */
  fromSupport: string[]
  /** Cards that pay with my own Cookies on the table (they need bodies). */
  bodies: string[]
  blockers: number
  /** Copies that use up my own Cookie from the table into the trash. */
  sacrifice: number
  /** Copies that tuck my own Cookie to the bottom of my deck, and copies that reveal my bottom card. */
  tuck: number
  reveals: number
  traps: number
  color: string
}

type Card = { def: Def; rl: Compiled; n: number }

/** Read a deck given as card ids (main deck and Extra Deck together, one id per copy). */
export function readDeck(ids: string[]): DeckPlan {
  const count = new Map<string, number>()
  for (const id of ids) count.set(id, (count.get(id) || 0) + 1)
  const cards: Card[] = [...count].map(([id, n]) => ({ def: DEFS.get(id)!, rl: rules(id), n }))
  const js = (c: Card) => JSON.stringify(c.rl)
  const names = (f: (c: Card) => boolean) => [...new Set(cards.filter(f).map((c) => c.def.name))]

  // "If there are N [Tag] Cookies or more in your break area": the number most copies ask for is the goal.
  const want = new Map<string, number>()
  for (const c of cards) {
    const seen = new Set<string>()
    for (const mt of js(c).matchAll(/"k":"count","who":"you","zone":"brk","f":(\{[^}]*\}),"op":">=","n":(\d+)/g)) {
      const tag = /"tag":"(\w+)"/.exec(mt[1])?.[1] ?? ''
      const key = `${mt[2]}|${tag}`
      if (!seen.has(key)) { seen.add(key); want.set(key, (want.get(key) || 0) + c.n) }
    }
    // "1 damage for every 4 [Arena] Cookies in your break area" asks for the same thing.
    for (const mt of js(c).matchAll(/"per":(\{[^}]*\}),"every":(\d+)/g)) {
      const key = `${mt[2]}|${/"tag":"(\w+)"/.exec(mt[1])?.[1] ?? ''}`
      if (!seen.has(key)) { seen.add(key); want.set(key, (want.get(key) || 0) + c.n) }
    }
  }
  const top = [...want].sort((a, b) => b[1] - a[1])[0]
  const brkCards = top ? top[1] : 0
  const engine = brkCards >= 8
  const [goalS, brkTag] = engine ? top![0].split('|') : ['0', '']
  const brkGoal = Number(goalS)

  const fillers = names((c) => /"k":"handToBreak"|"k":"ownCookie"[^}]*"to":"brk"/.test(js(c)))
  const rewards = names((c) => isCookie(c.def) && !!c.rl.onBroken?.length)
  const trims = names((c) => /"k":"brkToTrash"/.test(js(c)))
  const finishers = names((c) => (isCookie(c.def) || isExtra(c.def)) && c.def.lv >= 3 && c.def.type !== 'FLIP' && Math.max(0, ...c.rl.attacks.map((a) => a.dmg)) >= 3)
  const sustain = names((c) => /"k":"heal"/.test(js(c)))
  const fromSupport = names((c) => /"k":"playShown"|"from":"support"/.test(js(c)))
  const bodies = names((c) => !!c.rl.special?.some((x) => x.k === 'ownCookie'))
  // Cards that pay with, or use up, my own Cookie from the battle area into the trash (Forbidden Grimoire, Little Star, Starfruit Cookie), and Cookies that do something when they leave that way or faint.
  const sacrifice = cards.filter((c) => /"k":"ownCookie","n":\d+,"f":\{[^}]*\},"to":"trash"|"who":"you","other":true,[^}]*\}+,\{"k":"trash"/.test(js(c))).reduce((a, c) => a + c.n, 0)
  // Cards that put my own Cookie from the battle area on the bottom of my deck ("tuck"), and cards that reveal my bottom card and take it if it is a Cookie they name.
  const tuck = cards.filter((c) => /"k":"ownCookie","n":\d+,"f":\{[^}]*\},"to":"bottom"|"who":"you","other":true,[^}]*\}+,\{"k":"toDeckBottom"|"k":"toDeckBottom","t":"this"/.test(js(c))).reduce((a, c) => a + c.n, 0)
  const reveals = cards.filter((c) => /"k":"revealBottom"/.test(js(c))).reduce((a, c) => a + c.n, 0)
  const tuckers = names((c) => /"k":"ownCookie","n":\d+,"f":\{[^}]*\},"to":"bottom"|"who":"you","other":true,[^}]*\}+,\{"k":"toDeckBottom"|"k":"toDeckBottom","t":"this"/.test(js(c)))
  const revealers = names((c) => /"k":"revealBottom"/.test(js(c)))
  const afterlife = names((c) => isCookie(c.def) && !!(c.rl.onTrashed?.length || c.rl.onFaint?.length))
  const blockers = cards.filter((c) => !!c.rl.blocker).reduce((a, c) => a + c.n, 0)
  const traps = cards.filter((c) => c.def.type === 'Trap').reduce((a, c) => a + c.n, 0)
  const colors = new Map<string, number>()
  for (const c of cards) colors.set(c.def.color, (colors.get(c.def.color) || 0) + c.n)
  const color = [...colors].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
  const lv1 = cards.filter((c) => isCookie(c.def) && c.def.type !== 'FLIP' && c.def.lv === 1 && (!brkTag || tagOf(c.def) === brkTag)).reduce((a, c) => a + c.n, 0)

  const lines: string[] = []
  let name = 'Fair fight'
  if (engine) {
    name = 'Break-area engine'
    lines.push(`${brkCards} cards in the deck get stronger with ${brkGoal} ${brkTag ? `[${brkTag}] ` : ''}Cookies or more in its own break area. So the break area is filled on purpose, early, with LV.1 Cookies: ${brkGoal} of them is only LV.${brkGoal}, far from LV.10.`)
    if (fillers.length) lines.push(`Cards that put its own Cookie there as a cost: ${fillers.join(', ')}. Paid while short of ${brkGoal}, always with a LV.1 (${lv1} LV.1 ${brkTag ? `${brkTag} ` : ''}Cookies in the deck), never a LV.2 or LV.3.`)
    if (rewards.length) lines.push(`The first ones to place there are the ones that do something when they land: ${rewards.join(', ')}.`)
    if (trims.length) lines.push(`${trims.join(', ')} take a LV.1 back out of the break area: that is the deck's sustain, one more faint it can take, so it is used whenever it is offered.`)
    lines.push(`Once the engine is on, the low-level Cookies hit hard; Traps and FLIP cards keep them alive.`)
  } else if (fromSupport.length) {
    name = 'Support-area loop'
    lines.push(`Cookies come out of the support area (${fromSupport.join(', ')}). The support area is a second hand; each turn ends with one Cookie on the table.`)
  } else if (bodies.length && cards.some((c) => c.def.lv >= 3 && !!c.rl.special?.some((x) => x.k === 'ownCookie'))) {
    // A LV.3 boss paid for with my own Cookies (Dark Enchantress Cookie): the bodies are the way to it.
    name = 'Special Play boss'
    const boss = names((c) => c.def.lv >= 3 && !!c.rl.special?.some((x) => x.k === 'ownCookie'))
    lines.push(`Its boss, ${boss.join(', ')}, is paid for with its own Cookies on the table; the smaller Special Play Cookies (${bodies.filter((b) => !boss.includes(b)).join(', ')}) are the bodies that pay for it.`)
  } else if (bodies.length) {
    name = 'Special Play bodies'
    lines.push(`The big Cookies are paid for with its own Cookies on the table (${bodies.join(', ')}), so it wants bodies out, not one Cookie.`)
  } else if (sacrifice >= 8) {
    name = 'Sacrifice engine'
    lines.push(`${sacrifice} cards use up its own small Cookies from the table for their effect${afterlife.length ? `, and ${afterlife.join(', ')} do something when they go` : ''}. So a Cookie on the table is fuel: a fainted one is replaced right away.`)
  } else if (tuck >= 6 && reveals >= 6) {
    name = 'Tuck and reveal'
    lines.push(`${tuck} cards put its own Cookie from the table on the bottom of its deck (${tuckers.join(', ')}), and ${reveals} reveal the bottom card and take it back if it is the right Cookie (${revealers.join(', ')}).`)
    lines.push('Early: a LV.2 with high HP takes the hits, with a Trap to make it last; it is tucked by a fresh Cookie when it is about to faint, and a bottom reveal brings it back.')
    lines.push('Middle: attack and keep energy for a Trap. Mid-late: attack, attack again with a Cookie that tucks the first, keep a Trap. Late: several attacks a turn, and a big body only to finish.')
    lines.push('Only LV.2s should go to the break area; a LV.1 FLIP card on a Refresh.')
  } else if (blockers >= 4) {
    name = 'Blocker wall'
    lines.push(`${blockers} Blockers: two Cookies on the table, one guarding the other.`)
  } else if (color === 'Red') {
    name = 'All-out damage'
    lines.push(`As much damage as possible in one turn, with two Cookies on the table.`)
  } else {
    lines.push(`No engine in the cards: one Cookie on the table, trade well, hold Traps for the big hits.`)
  }
  if (sustain.length) lines.push(`Healing: ${sustain.join(', ')}.`)
  if (finishers.length) lines.push(`Finishers for the end of the game: ${finishers.join(', ')}.`)
  if (traps) lines.push(`${traps} Traps: keep energy for them in the opponent's turn when a big attack is coming.`)
  return { name, lines, brkGoal, brkTag, brkCards, rewards, fillers, trims, finishers, sustain, fromSupport, bodies, blockers, sacrifice, tuck, reveals, traps, color }
}

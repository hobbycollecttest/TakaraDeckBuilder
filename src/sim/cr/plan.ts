// The bot reads its deck before the game: what the cards ask for, and the game plan that follows from them.
// Jeff (2026-12-07): "the bot needs to first analyze what deck it is using, and then come up with a gameplan or find which gameplan fits better. Also read the cards."
// Everything here comes from the cards' own text (as the simulator compiles it), not from the deck's name, so a new deck gets a plan too.
import { DEFS, rules, tagOf, isCookie, type Def } from './engine.js'
const isExtra = (d: Def) => d.type === 'Extra'
import type { Compiled } from './text.js'

export type DeckPlan = {
  /** The plan's short name (its main style), and the plan in plain words (shown in the game to the player, on the review page, and by tools/cookierun/plan.ts). */
  name: string
  /** Every style the deck's cards fit, the main one first (Jeff, 2026-12-11: "be flexible, there will be much more in the future"). A deck can be a break-area
   * engine and a Blocker wall at once. New styles are one more entry in STYLES below; a deck that fits none is a "Fair fight". */
  styles: string[]
  lines: string[]
  /** Good Cookies to start the game with, best first (LV.1 or LV.2, not FLIP cards; the plan decides between them). */
  openers: string[]
  /** The same as card ids (one name can be several cards of different levels): openers best first, and finishers. */
  openerIds: string[]
  finisherIds: string[]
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
  const engine = brkCards >= 8 && Number(top![0].split('|')[0]) >= 2
  const [goalS, brkTag] = engine ? top![0].split('|') : ['0', '']
  const brkGoal = Number(goalS)

  const fillers = names((c) => /"k":"handToBreak"|"k":"ownCookie"[^}]*"to":"brk"/.test(js(c)))
  const rewards = names((c) => isCookie(c.def) && !!c.rl.onBroken?.length)
  const trims = names((c) => /"k":"brkToTrash"/.test(js(c)))
  const isFinisher = (c: Card) => (isCookie(c.def) || isExtra(c.def)) && c.def.lv >= 3 && c.def.type !== 'FLIP' && Math.max(0, ...c.rl.attacks.map((a) => a.dmg)) >= 3
  const finishers = names(isFinisher)
  const finisherIds = cards.filter(isFinisher).map((c) => c.def.id)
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
  // Cake Hounds: 1 HP Cookies whose faint effect works on my own turn, and the cards that make my own Cookie faint on purpose (BS13 Hound Deck).
  const hounds = cards.filter((c) => isCookie(c.def) && c.def.type !== 'FLIP' && c.def.hp <= 1 && !!c.rl.onFaint?.some((q) => q.yourTurn)).reduce((a, c) => a + c.n, 0)
  const fainters = cards.filter((c) => /"k":"ownCookie","n":\d+,"f":\{[^}]*\},"to":"faint"|"who":"you","other":false,[^}]*\}+,\{"k":"faint"/.test(js(c))).reduce((a, c) => a + c.n, 0)
  // Cards that play a Cookie out of my own break area (Burnt Cheese Cookie, Golden Cheese Cookie BS11, Millennial Tree Cookie).
  const fromBrk = cards.filter((c) => /"k":"revive"[^\]]*"from":"brk"|"k":"brkPlay"/.test(js(c)) || !!(c.rl as any).brkPlay).reduce((a, c) => a + c.n, 0)
  const fromBrkNames = names((c) => /"k":"revive"[^\]]*"from":"brk"|"k":"brkPlay"/.test(js(c)) || !!(c.rl as any).brkPlay)
  // Cards that move a FLIP card from the opponent's trash into their support area (BS13 Green: Leek Cookie, Mystical Bamboo Forest, Gim Cookie, Scallion Kimchi Cookie).
  const swappers = cards.filter((c) => /"k":"flipSwap"/.test(js(c))).reduce((a, c) => a + c.n, 0)
  const swapNames = names((c) => /"k":"flipSwap"/.test(js(c)))
  // Extra Cookies that come out once two of my LV.1 Cookies fainted in the opponent's turn (BS13 Red Shadow Milk: Shadow Milk Cookie BS9).
  const swarm = cards.filter((c) => /"k":"prevFainted","n":2,[^}]*"lv":\["=",1\]/.test(JSON.stringify(c.rl.extra ?? null))).reduce((a, c) => a + c.n, 0)
  // Cards that work once HP was added to my Cookie this turn (BS13 ESC: Cream Ferret Cookie, Sugarfly Cookie, Wedding Cake Cookie, Warden of the Heart).
  const onHeal = cards.filter((c) => /"k":"turn","what":"healed"/.test(js(c))).reduce((a, c) => a + c.n, 0)
  // Cards that turn HP cards face-up or spend them (BS13 Yam Time).
  const faceUp = cards.filter((c) => /"k":"(hpUp|faceUp)"/.test(js(c))).reduce((a, c) => a + c.n, 0)
  // Cards that take Cookies back out of my own break area (BS13 Millennial Tree: Millennial Tree Cookie, Elder Faerie Cookie ST7).
  const recycle = cards.filter((c) => /"k":"revive","n":\d+,"f":\{[^}]*\},"from":"brk"|"k":"recover","n":\d+,"f":\{[^}]*\},"from":"brk"|"k":"brkToTrash"|"k":"brkPlay"/.test(js(c))).reduce((a, c) => a + c.n, 0)
  const lv1 = cards.filter((c) => isCookie(c.def) && c.def.type !== 'FLIP' && c.def.lv === 1 && (!brkTag || tagOf(c.def) === brkTag)).reduce((a, c) => a + c.n, 0)

  const t: Traits = { cards, engine, brkGoal, brkTag, brkCards, fillers, rewards, trims, fromSupport, bodies, sacrifice, afterlife, tuck, reveals, tuckers, revealers, blockers, color, lv1, hounds, fainters, fromBrk, fromBrkNames, swappers, swapNames, swarm, onHeal, faceUp, recycle }
  const byCards = STYLES.filter((st) => !st.fallback && st.fits(t))
  const fit = byCards.length ? [...byCards, ...(byCards.some((st) => st.keepFallback) ? STYLES.filter((st) => st.fallback && st.fits(t)).slice(0, 1) : [])] : STYLES.filter((st) => st.fallback && st.fits(t)).slice(0, 1)
  const styles = fit.length ? fit.map((st) => st.name) : ['Fair fight']
  const name = styles[0]
  const lines: string[] = []
  if (fit.length) fit.forEach((st, i) => { if (i) lines.push(`Also a ${st.name.toLowerCase()} deck:`); lines.push(...st.lines(t)) })
  else lines.push(`No engine in the cards: one Cookie on the table, trade well, hold Traps for the big hits.`)
  // Openers: the Cookies to start the game with. The rulebook's start (a LV.1 or LV.2 with high HP, not a FLIP card) and an attack it can pay for early,
  // bent by each style the deck fits (a break-area engine and an all-out damage deck start with a LV.1, a tuck deck with a LV.2 that takes the hits).
  const open = cards.filter((c) => isCookie(c.def) && c.def.type !== 'FLIP' && c.def.lv >= 1 && c.def.lv <= 2).map((c) => {
    const cheap = Math.max(0, ...c.rl.attacks.map((a) => (a.costs.length <= 1 ? a.dmg : 0)))
    let v = c.def.hp * 2 - c.def.lv * 3 + cheap
    for (const st of fit) v += st.opener?.(c, t) ?? 0
    return { name: c.def.name, id: c.def.id, v }
  }).sort((a, b) => b.v - a.v).slice(0, 3)
  const openers = [...new Set(open.map((o) => o.name))]
  const openerIds = open.map((o) => o.id)
  if (sustain.length) lines.push(`Healing: ${sustain.join(', ')}.`)
  if (openers.length) lines.push(`Openers, good Cookies to start with: ${openers.join(', ')}.`)
  if (finishers.length) lines.push(`Finishers, played when the game can end this turn or the next and they will not faint first: ${finishers.join(', ')}.`)
  if (traps) lines.push(`${traps} Traps: keep energy for them in the opponent's turn when a big attack is coming.`)
  return { name, styles, lines, openers, openerIds, finisherIds, brkGoal, brkTag, brkCards, rewards, fillers, trims, finishers, sustain, fromSupport, bodies, blockers, sacrifice, tuck, reveals, traps, color }
}

type Traits = {
  cards: Card[]; engine: boolean; brkGoal: number; brkTag: string; brkCards: number; fillers: string[]; rewards: string[]; trims: string[]; fromSupport: string[]
  bodies: string[]; sacrifice: number; afterlife: string[]; tuck: number; reveals: number; tuckers: string[]; revealers: string[]; blockers: number; color: string; lv1: number; hounds: number; fainters: number; fromBrk: number; fromBrkNames: string[]; swappers: number; swapNames: string[]; swarm: number; onHeal: number; faceUp: number; recycle: number
}
/** A style a deck can fit: when it fits (read from the cards), the plan in plain words, and how it bends the choice of opener. */
export type Style = { name: string; fits: (t: Traits) => boolean; /** Read from the deck's color, not its cards: only when no other style fits. */ fallback?: boolean; /** The deck still plays its color's fallback style too (a Red Cake Hound deck is also an all-out damage deck). */ keepFallback?: boolean; lines: (t: Traits) => string[]; opener?: (c: Card, t: Traits) => number }
const bossOf = (t: Traits) => [...new Set(t.cards.filter((c) => c.def.lv >= 3 && !!c.rl.special?.some((x) => x.k === 'ownCookie')).map((c) => c.def.name))]
/** The styles, in order of priority: the first one a deck fits is its main style. To teach the bot a new kind of deck, add one here
 * (and, if it plays differently, its lines in PLAN_LINES in ai.ts). The habits ask "does my deck fit this style", never "is this my only style". */
export const STYLES: Style[] = [
  // BS13 Cheese and Millennial Tree (2026-12-18, Jeff picked it): the break area is a second hand that big Cookies come back out of.
  { name: 'Play from break area', fits: (t) => t.fromBrk >= 8,
    lines: (t) => [`${t.fromBrk} cards play a Cookie out of its own break area (${t.fromBrkNames.join(', ')}). A big Cookie goes in cheaply and comes back out; the break area is kept clear of 10 on the way.`] },
  { name: 'Break-area recycle', fits: (t) => t.recycle >= 8 && !t.engine && t.fromBrk < 8,
    lines: (t) => [`${t.recycle} cards take Cookies back out of my own break area (play them, return them to hand, or move them to the trash), which keeps the break area low.`] },
  { name: 'Break-area engine', fits: (t) => t.engine,
    lines: (t) => [
      `${t.brkCards} cards in the deck get stronger with ${t.brkGoal} ${t.brkTag ? `[${t.brkTag}] ` : ''}Cookies or more in its own break area. So the break area is filled on purpose, early, with LV.1 Cookies: ${t.brkGoal} of them is only LV.${t.brkGoal}, far from LV.10.`,
      ...(t.fillers.length ? [`Cards that put its own Cookie there as a cost: ${t.fillers.join(', ')}. Paid while short of ${t.brkGoal}, always with a LV.1 (${t.lv1} LV.1 ${t.brkTag ? `${t.brkTag} ` : ''}Cookies in the deck), never a LV.2 or LV.3.`] : []),
      ...(t.rewards.length ? [`The first ones to place there are the ones that do something when they land: ${t.rewards.join(', ')}.`] : []),
      ...(t.trims.length ? [`${t.trims.join(', ')} take a LV.1 back out of the break area: that is the deck's sustain, one more faint it can take, so it is used whenever it is offered.`] : []),
      `Once the engine is on, the low-level Cookies hit hard; Traps and FLIP cards keep them alive.`],
    opener: (c) => (c.def.lv === 1 ? 8 : 0) },
  { name: 'Support-area loop', fits: (t) => t.fromSupport.length > 0,
    lines: (t) => [`Cookies come out of the support area (${t.fromSupport.join(', ')}). The support area is a second hand; each turn ends with one Cookie on the table.`] },
  // A LV.3 boss paid for with my own Cookies (Dark Enchantress Cookie): the bodies are the way to it.
  { name: 'Special Play boss', fits: (t) => t.bodies.length > 0 && bossOf(t).length > 0,
    lines: (t) => [`Its boss, ${bossOf(t).join(', ')}, is paid for with its own Cookies on the table; the smaller Special Play Cookies (${t.bodies.filter((b) => !bossOf(t).includes(b)).join(', ')}) are the bodies that pay for it.`] },
  { name: 'Special Play bodies', fits: (t) => t.bodies.length > 0 && !bossOf(t).length,
    lines: (t) => [`The big Cookies are paid for with its own Cookies on the table (${t.bodies.join(', ')}), so it wants bodies out, not one Cookie.`] },
  { name: 'Sacrifice engine', fits: (t) => t.sacrifice >= 8,
    lines: (t) => [`${t.sacrifice} cards use up its own small Cookies from the table for their effect${t.afterlife.length ? `, and ${t.afterlife.join(', ')} do something when they go` : ''}. So a Cookie on the table is fuel: a fainted one is replaced right away.`] },
  { name: 'Tuck and reveal', fits: (t) => t.tuck >= 6 && t.reveals >= 6,
    lines: (t) => [
      `${t.tuck} cards put its own Cookie from the table on the bottom of its deck (${t.tuckers.join(', ')}), and ${t.reveals} reveal the bottom card and take it back if it is the right Cookie (${t.revealers.join(', ')}).`,
      'Early: a LV.2 with high HP takes the hits, with a Trap to make it last; it is tucked by a fresh Cookie when it is about to faint, and a bottom reveal brings it back.',
      'Middle: attack and keep energy for a Trap. Mid-late: attack, attack again with a Cookie that tucks the first, keep a Trap. Late: several attacks a turn, and a big body only to finish.',
      'Only LV.2s should go to the break area; a LV.1 FLIP card on a Refresh.'],
    opener: (c) => (c.def.lv === 2 ? 4 : 0) },
  // BS13 Hound Deck (2026-12-18, Jeff picked it): the Cake Hounds faint on my own turn, on purpose, for their faint effects, and leave the break area for the trash as they do.
  { name: 'FLIP flood', fits: (t) => t.swappers >= 8,
    lines: (t) => [`${t.swappers} cards move FLIP cards from the opponent's trash into their support area (${t.swapNames.join(', ')}). Each move turns on my cards that count the opponent's FLIP cards (Bamboo Blade Cookie, Herb Cookie, the traps), so it is done before attacking.`] },
  { name: 'Cake Hound sacrifice', keepFallback: true, fits: (t) => t.hounds >= 8 && t.fainters >= 4,
    lines: (t) => [`${t.hounds} Cake Hounds (1 HP, a faint effect on my own turn) and ${t.fainters} cards that make my own Cookie faint. A Cake Hound comes down on my turn when it can be made to faint the same turn, for its effect and to leave the break area for the trash; one left out on 1 HP is a free knockout for the opponent.`] },
  { name: 'Face-up HP', fits: (t) => t.faceUp >= 12,
    lines: (t) => [`${t.faceUp} cards turn my HP cards face-up or spend face-up HP cards. Cards go face-up early (The Halite Monastery, Kaymak Cookie), then Candied Yam Cookie and Halite Gauntlet Cookie spend them for damage.`] },
  { name: 'Heal engine', fits: (t) => t.onHeal >= 8,
    lines: (t) => [`${t.onHeal} cards work once HP was added to my Cookie this turn. HP goes on first (Sugar Paradise), then those skills, then the attack.`] },
  { name: 'LV.1 swarm', fits: (t) => t.swarm >= 2 && t.lv1 >= 16 && t.hounds < 8,
    lines: (t) => [`${t.lv1} LV.1 Cookies and ${t.swarm} extra Cookies that come out after two of them faint in the opponent's turn: two small Cookies on the table, then the extra Cookie and its Stage.`] },
  { name: 'Blocker wall', fits: (t) => t.blockers >= 4,
    lines: (t) => [`${t.blockers} Blockers: two Cookies on the table, one guarding the other.`],
    opener: (c) => (c.rl.blocker ? 2 : 0) },
  // 2026-12-11: as a second style of Flames of Immortality (ST6, a Blocker wall) it lost the mirror 40.2% of 4,000.
  { name: 'All-out damage', fallback: true, fits: (t) => t.color === 'Red',
    lines: () => [`As much damage as possible in one turn, with two Cookies on the table.`],
    opener: (c) => (c.def.lv === 1 ? 8 : 0) },
]

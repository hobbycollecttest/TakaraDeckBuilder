// CookieRun: Braverse tutorial battles. Two scripted games on the real engine: both decks are stacked in a fixed order,
// the player goes first, the CPU's every choice is written down here, and the player is told what to press at each step.
// Every request the engine makes uses up one beat, so the beat for any moment is simply beats[answers.length].
// scripts/cr-tutorial-test.ts plays both scripts through the engine to prove every step is legal and the player wins.
import { DEFS, type Match, type Opt, type Req, type Setup } from './engine.js'
import starters from './starters.json' with { type: 'json' }

/** Which option a beat expects: the option type, the card it is about, the target, or words in its label. */
export type Want = { t?: string | string[]; card?: string; target?: string; label?: RegExp }
/** A short lesson shown before a step, the first time a part of the game comes up. */
export type Lesson = { title: string; text: string }
export type Beat = {
  who: 'you' | 'cpu'
  /** The request the engine must be making at this point (checked by the test). */
  kind: string
  want?: Want
  /** What the coach says while the player decides. */
  say?: string
  /** Lessons shown (one at a time, with a button) before the player acts. */
  learn?: Lesson[]
  /** A CPU move worth pointing out: shown once the move has been played out, until the player taps on. */
  after?: string
}
export type Tutorial = { key: 'fire' | 'moon'; title: string; you: string; cpu: string; blurb: string; setup: Setup; beats: Beat[]; win: string; tips: string[]
  /** The card whose picture stands for the coach (the player's ace), and the CPU's ace. */
  coach: string; foe: string }

const byNo = new Map<string, string>()
for (const d of DEFS.values()) if (!byNo.has(d.no)) byNo.set(d.no, d.id)
const STARTER = starters as Record<string, { name: string; cards: Record<string, number> }>

/**
 * A 60-card starter deck in a fixed order. `top` lists card numbers from the top of the deck down (the first one is drawn first);
 * the rest of the starter follows in card-number order. The engine keeps the top card last.
 */
export function stack(starter: string, top: string[]): string[] {
  const left = { ...STARTER[starter].cards }
  const order: string[] = []
  for (const no of top) {
    if (!left[no]) throw new Error(`${starter}: no more copies of ${no} to stack`)
    left[no]--
    order.push(no)
  }
  for (const [no, n] of Object.entries(left)) for (let i = 0; i < n; i++) order.push(no)
  if (order.length !== 60) throw new Error(`${starter}: ${order.length} cards`)
  return order.map((no) => byNo.get(no)!).reverse()
}

const nm = (m: Match, uid?: number) => (uid == null ? '' : m.name(uid))
/** Does this option match what the beat wants? */
export function fits(m: Match, o: Opt, w: Want = {}): boolean {
  if (w.t && !(Array.isArray(w.t) ? w.t : [w.t]).includes(o.t)) return false
  if (w.card && nm(m, o.uid) !== w.card) return false
  if (w.target && nm(m, o.target) !== w.target) return false
  if (w.label && !w.label.test(o.label)) return false
  return true
}
/** The options of a request that the beat allows, as indexes. */
export function allowed(m: Match, r: Req, b: Beat | undefined): number[] {
  if (!b) return r.opts.map((_, i) => i)
  return r.opts.map((o, i) => ({ o, i })).filter(({ o }) => fits(m, o, b.want)).map(({ i }) => i)
}
/** The beat for the request on the table now. */
export const beatAt = (t: Tutorial, m: Match) => t.beats[m.answers.length]

// ---------------------------------------------------------------------------------------------
// Tutorial 1: Flames of Immortality (you, ST6) against Glorious Moonlight (CPU, ST10).
// ---------------------------------------------------------------------------------------------
const you = (kind: string, want?: Want, say?: string, more: Partial<Beat> = {}): Beat => ({ who: 'you', kind, want, say, ...more })
const cpu = (kind: string, want?: Want, after?: string): Beat => ({ who: 'cpu', kind, want, after })

const FIRE_YOU = [
  // From the top of the deck down: the opening hand, then HP cards and draws in the order the script uses them.
  'ST6-002', 'ST6-002', 'ST6-005', 'ST6-011', 'ST6-014', 'ST6-010',
  'ST6-003', 'ST6-009', 'ST6-012', 'ST6-001', 'ST6-003', 'ST6-008',
  'ST6-003', 'ST6-009', 'ST6-012', 'ST6-001', 'ST6-004', 'ST6-011',
  'ST6-013',
  'ST6-001', 'ST6-012', 'ST6-009', 'ST6-003', 'ST6-001', 'ST6-012',
  'ST6-016', 'ST6-020',
  'ST6-015', 'ST6-004',
]
const FIRE_CPU = [
  // From the top of the deck down: the opening hand, then HP cards and draws in the order the script uses them.
  'ST10-004', 'ST10-010', 'ST10-003', 'ST10-020', 'ST10-019', 'ST10-011',
  'ST10-005', 'ST10-006', 'ST10-011',
  'ST10-012', 'ST10-009', 'ST10-005', 'ST10-006',
  'ST10-010', 'ST10-005', 'ST10-011',
  'ST10-014', 'ST10-016',
  'ST10-006', 'ST10-009', 'ST10-010', 'ST10-011',
  'ST10-002', 'ST10-013',
  'ST10-008', 'ST10-005',
  'ST10-006', 'ST10-009', 'ST10-010', 'ST10-004', 'ST10-004', 'ST10-008',
]
const fireBeats: Beat[] = [
  you('mulligan', { t: 'keep' }, 'Tap Keep to keep this hand.', { learn: [
    { title: 'Welcome to CookieRun: Braverse!', text: "This is a guided battle. You play Flames of Immortality, a red deck that burns the opponent down one hit at a time. The CPU plays Glorious Moonlight. Follow the glowing cards and buttons, and I'll explain each part of the game the first time it comes up." },
    { title: 'Your opening hand', text: 'Each player draws 6 cards and may shuffle them back and redraw once. This hand has two Fire Spirit Cookies, so it is a keeper!' },
  ] }),
  cpu('mulligan', { t: 'keep' }),
  you('start', { card: 'Fire Spirit Cookie' }, 'Choose Fire Spirit Cookie as your first Cookie.', { learn: [
    { title: 'Your first Cookie', text: 'Cookies fight in the battle area, which holds 2 Cookies. Each player starts with 1 Cookie from their hand. When the game begins it turns face up and gets its HP: cards from the top of your deck, placed under it face down. 1 HP card = 1 hit point.' },
  ] }),
  cpu('start', { card: 'Wizard Cookie' }),
  // Turn 1
  you('support', { card: 'Agar Agar Cookie' }, 'Place Agar Agar Cookie in your support area: 1 red energy.', { learn: [
    { title: 'Turn 1: you go first', text: 'Every turn goes Active, Draw, Support, Main, End. The player who goes first skips the first draw and cannot attack on turn 1. Skills still work, though!' },
    { title: 'The support area is your energy', text: 'In the Support Phase you may put any 1 card from your hand into your support area. Each support card pays 1 energy of its color. Spending it rests the card; it is ready again on your next turn.' },
  ] }),
  you('main', { t: 'play', card: 'Fire Spirit Cookie' }, 'Tap your second Fire Spirit Cookie and play it.', { learn: [
    { title: 'Playing Cookies is free', text: 'In the Main Phase you can play a Cookie from your hand into an empty spot in your battle area. It costs no energy at all. Its HP cards come from the top of your deck.' },
  ] }),
  you('main', { t: 'skill', card: 'Fire Spirit Cookie' }, 'Tap a Fire Spirit Cookie and use its skill, Ever-Burning Flames.', { learn: [
    { title: "Fire Spirit's secret weapon", text: "Ever-Burning Flames: once per turn, pay 1 red energy and deal 1 damage to any opposing Cookie. It is a skill, not an attack, so it works on turn 1 and no Blocker can stop it." },
  ] }),
  you('target', { card: 'Wizard Cookie' }, 'Aim at Wizard Cookie. 1 energy for a free hit!', { learn: [
    { title: 'Damage takes HP cards', text: 'Each point of damage turns over the top HP card of a Cookie and puts it in the trash. A Cookie with no HP cards left faints.' },
  ] }),
  you('main', { t: 'end' }, "That's everything for turn 1. Tap End turn."),
  // Turn 2
  cpu('support', { card: 'Cream Unicorn Cookie' }),
  cpu('main', { t: 'play', card: 'Prophet Cookie' }),
  cpu('main', { t: 'attack', card: 'Prophet Cookie' }),
  you('flip', { t: 'yes' }, 'Tap Use FLIP.', { learn: [
    { title: 'FLIP!', text: 'Prophet Cookie hit your Fire Spirit. The HP card it knocked off is Candy Apple Cookie, a FLIP card. When a FLIP card comes off your Cookie, you may use its FLIP effect right away. This one draws you a card.' },
  ] }),
  you('draw', { label: /Draw 1/ }, 'Draw 1 card.'),
  cpu('main', { t: 'end' }),
  // Turn 3
  you('support', { card: 'Peperoncino Cookie' }, 'Place Peperoncino Cookie in your support area. Now you have 2 energy.', { learn: [
    { title: 'Your turn again', text: 'You drew 2 cards in your Draw Phase, and your support card is ready again. Every turn you add one more support card, so you can do a little more each turn.' },
  ] }),
  you('main', { t: 'skill', card: 'Fire Spirit Cookie' }, 'Prophet Cookie has only 2 HP. Use Ever-Burning Flames on it.'),
  you('target', { card: 'Prophet Cookie' }, 'Hit Prophet Cookie.'),
  you('main', { t: 'skill', card: 'Fire Spirit Cookie' }, 'Each Fire Spirit has its own Ever-Burning Flames. Use the other one!'),
  you('target', { card: 'Prophet Cookie' }, 'Finish off Prophet Cookie!'),
  cpu('replace', { card: 'Poison Mushroom Cookie' }, "Prophet Cookie fainted and went to the CPU's break area. The levels of fainted Cookies add up there, and a player whose break area reaches LV.10 loses. The CPU is at LV.1. A player whose Cookie leaves may play a new one right away: here comes Poison Mushroom Cookie."),
  you('main', { t: 'end' }, 'Two Fire Spirits, two hits, one knockout. Tap End turn.'),
  // Turn 4
  cpu('support', { card: 'Space Doughnut' }),
  cpu('main', { t: 'stage', card: 'Wizard Archives' }, 'The CPU placed Wizard Archives in its stage area. A Stage stays in play and gives its owner an extra effect to use. The CPU also left 1 support card ready... a ready support card on your turn can mean a Trap.'),
  cpu('main', { t: 'end' }),
  // Turn 5
  you('support', { card: 'Hot Jellyco Missile' }, 'Place Hot Jellyco Missile in your support area. Any card can be energy, even an Item.'),
  you('main', { t: 'attack', card: 'Fire Spirit Cookie', target: 'Poison Mushroom Cookie' }, 'Tap a Fire Spirit Cookie, choose Wings of Fire, and attack Poison Mushroom Cookie.', { learn: [
    { title: 'Time to attack!', text: "Only the very first turn of the game is attack-free. To attack, rest an active Cookie and pay the energy shown before the attack's name. Wings of Fire costs just 2 red: 1 damage, then you may burn 1 of Fire Spirit's own HP cards to deal 2 more." },
  ] }),
  cpu('trap', { t: 'trap', card: 'Sleeping Moon' }),
  cpu('target', { card: 'Fire Spirit Cookie' }, "Trap! When you attack, the defender may answer with one Trap card from their hand by paying its cost. Sleeping Moon makes Wings of Fire's hit 1 weaker, down to 0."),
  you('optional', { t: 'yes' }, "The Trap only blunted the first hit. Pay 1 of Fire Spirit's HP cards to deal 2 more damage!"),
  you('main', { t: 'skill', card: 'Fire Spirit Cookie' }, "Poison Mushroom Cookie is down to 1 HP. Ever-Burning Flames hasn't been used this turn!"),
  you('target', { card: 'Poison Mushroom Cookie' }, 'Finish it!'),
  cpu('replace', { card: 'Taurus Cookie' }, "Poison Mushroom Cookie was LV.2, so the CPU's break area jumps to LV.3. Knocking out high-level Cookies wins games! The CPU sends in Taurus Cookie, LV.3."),
  you('main', { t: 'end' }, 'Tap End turn.'),
  // Turn 6
  cpu('support', { card: 'Lunar Compendium' }),
  cpu('main', { t: 'attack', card: 'Wizard Cookie', target: 'Fire Spirit Cookie' }),
  cpu('main', { t: 'end' }, 'Wizard Cookie attacked, and the CPU ended its turn with 1 energy still ready. Wizard Cookie is a Blocker: when you attack, it can pay 1 energy to jump in front of the attack and take the hit instead.'),
  // Turn 7
  you('support', { card: 'Mala Sauce Cookie' }, 'Place Mala Sauce Cookie in your support area: 4 energy.', { learn: [
    { title: 'Beating a Blocker', text: 'If you attack Taurus Cookie now, Wizard Cookie will block. But Ever-Burning Flames is not an attack, so a Blocker cannot stop it. Burn the Blocker down first!' },
  ] }),
  you('main', { t: 'skill', card: 'Fire Spirit Cookie' }, 'Use Ever-Burning Flames on Wizard Cookie.'),
  you('target', { card: 'Wizard Cookie' }, 'Hit Wizard Cookie.'),
  you('main', { t: 'skill', card: 'Fire Spirit Cookie' }, 'And again with your other Fire Spirit!'),
  you('target', { card: 'Wizard Cookie' }, 'Knock out the Blocker!'),
  cpu('replace', { t: 'none' }, "No more Blocker! The CPU's break area is at LV.4."),
  you('main', { t: 'attack', card: 'Fire Spirit Cookie', target: 'Taurus Cookie' }, 'Now attack Taurus Cookie with Wings of Fire. Nothing can block it!'),
  you('optional', { t: 'yes' }, 'Pay 1 HP card for 2 more damage.'),
  you('main', { t: 'end' }, 'Taurus Cookie is down to 1 HP. Tap End turn.'),
  // Turn 8
  cpu('support', { card: 'Delicate Glass Flower' }),
  cpu('main', { t: 'play', card: 'Moonlight Cookie' }, "Here comes Moonlight Cookie, the star of the CPU's deck, with 6 HP. Its On Play brings a Cookie back from the trash, but the CPU's battle area is already full."),
  cpu('main', { t: 'attack', card: 'Moonlight Cookie', target: 'Fire Spirit Cookie' }),
  you('replace', { card: 'Habanero Cookie' }, 'Play Habanero Cookie into the empty spot.', { learn: [
    { title: 'Your Fire Spirit fainted', text: "Moonlight Arrow knocked out your first Fire Spirit, so your break area is at LV.3. You are still way ahead! When your Cookie leaves the battle area, you may play a new one from your hand right away, even on your opponent's turn." },
  ] }),
  cpu('main', { t: 'end' }),
  // Turn 9
  you('support', { card: 'Picky Pyro-tiger' }, 'Place Picky Pyro-tiger in your support area: 5 energy for the big finish.', { learn: [
    { title: 'The finishing combo', text: "The CPU's break area is at LV.4. Taurus Cookie (LV.3) has 1 HP and Moonlight Cookie (LV.3) has 6. Knock out both and the CPU reaches LV.10. You have exactly enough fire. Let's go!" },
  ] }),
  you('main', { t: 'item', card: 'Essence of Conflagration' }, 'Play Essence of Conflagration from your hand.', { learn: [
    { title: 'Items', text: 'Items are played from your hand in your Main Phase: pay the cost, use the effect, and the card goes to the trash. Essence of Conflagration costs 2 red and 1 HP card from one of your Cookies. It deals 1 damage to every opposing Cookie and gives a Fire Spirit +1 attack damage this turn.' },
  ] }),
  you('discard', { card: 'Habanero Cookie' }, 'Pay the HP card from Habanero Cookie, so Fire Spirit keeps its HP.'),
  you('order', { card: 'Taurus Cookie' }, 'Choose who takes the damage first: Taurus Cookie.'),
  you('target', { card: 'Fire Spirit Cookie' }, 'Give Fire Spirit Cookie +1 attack damage.'),
  cpu('replace', { t: 'none' }, "Taurus Cookie fainted: LV.7! Moonlight Cookie is down to 5 HP and it's the last Cookie standing."),
  you('main', { t: 'skill', card: 'Fire Spirit Cookie' }, 'Ever-Burning Flames on Moonlight Cookie: 5 HP down to 4.'),
  you('target', { card: 'Moonlight Cookie' }, 'Hit Moonlight Cookie.'),
  you('main', { t: 'attack', card: 'Fire Spirit Cookie', target: 'Moonlight Cookie' }, 'Wings of Fire on Moonlight Cookie: 1 damage +1 from Essence of Conflagration...'),
  you('optional', { t: 'yes' }, '...then burn 1 HP card for the last 2 damage. Finish it!'),
]

// ---------------------------------------------------------------------------------------------
// Tutorial 2: Glorious Moonlight (you, ST10) against Flames of Immortality (CPU, ST6).
// ---------------------------------------------------------------------------------------------
const MOON_YOU = [
  // From the top of the deck down: the opening hand, then HP cards and draws in the order the script uses them.
  'ST10-004', 'ST10-006', 'ST10-014', 'ST10-010', 'ST10-001', 'ST10-012',
  'ST10-011', 'ST10-020', 'ST10-003',
  'ST10-011', 'ST10-010',
  'ST10-019', 'ST10-018',
  'ST10-014',
  'ST10-013', 'ST10-001',
  'ST10-002', 'ST10-020',
  'ST10-010', 'ST10-009', 'ST10-009', 'ST10-004', 'ST10-004', 'ST10-017',
  'ST10-010', 'ST10-009', 'ST10-015', 'ST10-005',
  'ST10-017', 'ST10-016', 'ST10-019', 'ST10-008',
  'ST10-018', 'ST10-015',
  'ST10-011', 'ST10-011', 'ST10-013', 'ST10-005', 'ST10-006', 'ST10-009',
  'ST10-002', 'ST10-005',
]
const MOON_CPU = [
  // From the top of the deck down: the opening hand, then HP cards and draws in the order the script uses them.
  'ST6-011', 'ST6-005', 'ST6-002', 'ST6-008', 'ST6-017', 'ST6-012',
  'ST6-003', 'ST6-013', 'ST6-016',
  'ST6-001', 'ST6-020',
  'ST6-003', 'ST6-009', 'ST6-012', 'ST6-001', 'ST6-003', 'ST6-009',
  'ST6-011', 'ST6-010',
  'ST6-007', 'ST6-012',
  'ST6-011', 'ST6-010', 'ST6-016',
  'ST6-019', 'ST6-015',
  'ST6-009', 'ST6-012', 'ST6-001', 'ST6-003',
  'ST6-020', 'ST6-004',
]
const moonBeats: Beat[] = [
  you('mulligan', { t: 'keep' }, 'Tap Keep to keep this hand.', { learn: [
    { title: 'Welcome to CookieRun: Braverse!', text: "This is a guided battle. You play Glorious Moonlight, a purple deck that sends its own Cookies to the trash on purpose and gets something back every time. The CPU plays Flames of Immortality. Follow the glowing cards and buttons, and I'll explain each part of the game the first time it comes up." },
    { title: 'Your opening hand', text: 'Each player draws 6 cards and may shuffle them back and redraw once. This hand is a keeper: Blueberry Pie Cookie and Lunar Compendium make a nasty little combo.' },
  ] }),
  cpu('mulligan', { t: 'keep' }),
  you('start', { card: 'Wizard Cookie' }, 'Choose Wizard Cookie as your first Cookie.', { learn: [
    { title: 'Your first Cookie', text: 'Cookies fight in the battle area, which holds 2 Cookies. Each player starts with 1 Cookie from their hand. When the game begins it turns face up and gets its HP: cards from the top of your deck, placed under it face down. 1 HP card = 1 hit point.' },
  ] }),
  cpu('start', { card: 'Habanero Cookie' }),
  // Turn 1
  you('support', { card: 'Dreamweaver Cookie' }, 'Place Dreamweaver Cookie in your support area: 1 purple energy.', { learn: [
    { title: 'Turn 1: you go first', text: 'Every turn goes Active, Draw, Support, Main, End. The player who goes first skips the first draw and cannot attack on turn 1. Cards and effects still work, though!' },
    { title: 'The support area is your energy', text: 'In the Support Phase you may put any 1 card from your hand into your support area. Each support card pays 1 energy of its color. Spending it rests the card; it is ready again on your next turn.' },
  ] }),
  you('main', { t: 'play', card: 'Blueberry Pie Cookie' }, 'Tap Blueberry Pie Cookie and play it.', { learn: [
    { title: 'Playing Cookies is free', text: 'In the Main Phase you can play a Cookie from your hand into an empty spot in your battle area. It costs no energy at all. Its HP cards come from the top of your deck.' },
  ] }),
  you('main', { t: 'item', card: 'Lunar Compendium' }, 'Tap Lunar Compendium and use it.', { learn: [
    { title: 'Items', text: 'Items are played from your hand by paying their cost, then go to the trash. Lunar Compendium costs 1 purple and one of your LV.1 purple Cookies, placed from the battle area into the trash. In return it deals 1 damage.' },
    { title: 'Why throw away a Cookie?', text: "Blueberry Pie Cookie's Secret Grimoire: on your turn, when it is placed from your battle area into your trash, it deals 1 damage. Pay for Lunar Compendium with Blueberry Pie and you get two hits for one energy!" },
  ] }),
  you('discard', { card: 'Blueberry Pie Cookie' }, 'Pay with Blueberry Pie Cookie.'),
  you('target', { card: 'Habanero Cookie' }, "Lunar Compendium: hit Habanero Cookie. 1 damage takes 1 HP card off its pile.", { learn: [
    { title: 'Damage takes HP cards', text: 'Each point of damage turns over the top HP card of a Cookie and puts it in the trash. A Cookie with no HP cards left faints.' },
  ] }),
  you('target', { card: 'Habanero Cookie' }, "Secret Grimoire goes off! Hit Habanero Cookie again: it has 1 HP left."),
  you('replace', { card: 'Prophet Cookie' }, 'Your battle area has an empty spot. Play Prophet Cookie into it.', { learn: [
    { title: 'Trash and break area', text: 'Habanero Cookie fainted: it went to the CPU\'s break area. Blueberry Pie went to your trash instead, which does not count against you. Whenever one of your Cookies leaves the battle area, you may play a new one from your hand right away.' },
  ] }),
  cpu('replace', { card: 'Agar Agar Cookie' }, "The levels of fainted Cookies add up in the break area, and a player whose break area reaches LV.10 loses. The CPU is at LV.1 already, on turn 1! It sends in Agar Agar Cookie."),
  you('main', { t: 'end' }, 'Great start. Tap End turn.'),
  // Turn 2
  cpu('support', { card: 'Picky Pyro-tiger' }),
  cpu('main', { t: 'play', card: 'Fire Spirit Cookie' }, "The CPU played Fire Spirit Cookie, the ace of its deck. Its skill Ever-Burning Flames deals 1 damage for 1 energy, every turn. Watch out!"),
  cpu('main', { t: 'skill', card: 'Fire Spirit Cookie' }),
  cpu('target', { card: 'Wizard Cookie' }),
  you('flip', { t: 'yes' }, 'Tap Use FLIP.', { learn: [
    { title: 'FLIP!', text: 'Fire Spirit hit your Wizard Cookie. The HP card it knocked off is Poison Mushroom Cookie, a FLIP card. When a FLIP card comes off your Cookie, you may use its FLIP effect right away. This one draws you a card.' },
  ] }),
  you('draw', { label: /Draw 1/ }, 'Draw 1 card.'),
  cpu('main', { t: 'end' }),
  // Turn 3
  you('support', { card: 'Taurus Cookie' }, 'Place Taurus Cookie in your support area. Now you have 2 energy.', { learn: [
    { title: 'Your turn again', text: 'You drew 2 cards in your Draw Phase, and your support card is ready again. Every turn you add one more support card, so you can do a little more each turn.' },
  ] }),
  you('main', { t: 'attack', card: 'Prophet Cookie', target: 'Agar Agar Cookie' }, 'Tap Prophet Cookie and attack Agar Agar Cookie. It has just 1 HP.', { learn: [
    { title: 'Time to attack!', text: "Only the very first turn of the game is attack-free. To attack, rest an active Cookie and pay the energy shown before the attack's name. Prophet Cookie's Sparkling Prophecy costs 1 energy of any color for 1 damage. Cheap and cheerful!" },
  ] }),
  cpu('replace', { card: 'Mala Sauce Cookie' }, "Agar Agar Cookie fainted: the CPU's break area is at LV.2. In comes Mala Sauce Cookie."),
  you('main', { t: 'end' }, "You still have 1 energy ready. Keep it! Wizard Cookie is a Blocker, and it needs 1 purple energy on the CPU's turn. Tap End turn.", { learn: [
    { title: 'Blockers', text: "Wizard Cookie has Blocker: when an opposing Cookie attacks one of your other Cookies, you may pay 1 purple to make Wizard Cookie take the attack instead. Energy left ready at the end of your turn can be used on your opponent's turn." },
  ] }),
  // Turn 4
  cpu('support', { card: 'Into the Depths' }),
  cpu('main', { t: 'skill', card: 'Fire Spirit Cookie' }),
  cpu('target', { card: 'Prophet Cookie' }),
  cpu('main', { t: 'attack', card: 'Mala Sauce Cookie', target: 'Prophet Cookie' }),
  you('trap', { t: 'block', card: 'Wizard Cookie' }, 'Mala Sauce Cookie is attacking Prophet Cookie, which has only 1 HP. Block with Wizard Cookie!'),
  cpu('main', { t: 'end' }, 'Saved! Wizard Cookie took the hit and Prophet Cookie survived.'),
  // Turn 5
  you('support', { card: 'Dreamweaver Cookie' }, 'Place Dreamweaver Cookie in your support area: 3 energy. This is the big Moonlight turn.', { learn: [
    { title: 'The Moonlight plan', text: 'Moonlight Cookie is in your hand. When it is played, its On Play brings back a purple Cookie of LV.2 or lower from your trash. Cream Unicorn Cookie is waiting there (it was one of Blueberry Pie\'s HP cards). To make room for both, first send your own Cookies to the trash, getting value out of each one.' },
  ] }),
  you('main', { t: 'item', card: 'Little Star' }, 'Use Little Star.', { learn: [
    { title: 'Little Star', text: "Little Star costs 1 purple and one of your LV.1 purple Cookies from the battle area. It places an opposing Cookie of LV.2 or lower into its owner's trash. No damage, no HP, no FLIP: it is simply gone." },
  ] }),
  you('discard', { card: 'Prophet Cookie' }, 'Pay with Prophet Cookie. It did its job!'),
  you('target', { card: 'Mala Sauce Cookie' }, 'Send Mala Sauce Cookie to the trash.'),
  you('replace', { t: 'none' }, "Don't fill the empty spot yet. Tap Do not play a Cookie."),
  cpu('replace', { card: 'Candy Apple Cookie' }, 'The CPU filled its spot with Candy Apple Cookie, LV.2.'),
  you('main', { t: 'item', card: 'Lunar Compendium' }, 'Now use your second Lunar Compendium. It is paid with Wizard Cookie, your last Cookie in the battle area.'),
  you('target', { card: 'Candy Apple Cookie' }, 'Hit Candy Apple Cookie.'),
  you('replace', { card: 'Moonlight Cookie' }, 'Your battle area is empty. Play Moonlight Cookie!'),
  you('take', { card: 'Cream Unicorn Cookie' }, "Glorious Light! Bring Cream Unicorn Cookie back from your trash, with a full 4 HP."),
  you('main', { t: 'stage', card: 'Wizard Archives' }, 'Use your last energy to place Wizard Archives in your stage area.', { learn: [
    { title: 'Stages', text: 'A Stage card goes in your stage area and stays there. Wizard Archives can be rested once per turn to place one of your LV.1 purple Cookies into the trash, for free. Remember that for later.' },
  ] }),
  you('main', { t: 'end' }, 'What a turn. Tap End turn.'),
  // Turn 6
  cpu('support', { card: 'Picky Pyro-tiger' }),
  cpu('main', { t: 'skill', card: 'Fire Spirit Cookie' }),
  cpu('target', { card: 'Moonlight Cookie' }),
  cpu('main', { t: 'end' }, 'Fire Spirit chipped Moonlight Cookie and the CPU ended its turn with 2 energy still ready. A ready support card on your turn can mean a Trap...'),
  // Turn 7
  you('support', { card: 'Inside the Clock Tower' }, 'Place Inside the Clock Tower in your support area: 4 energy.'),
  you('main', { t: 'attack', card: 'Moonlight Cookie', target: 'Candy Apple Cookie' }, 'Attack Candy Apple Cookie with Moonlight Arrow: 3 damage against its 2 HP.'),
  cpu('trap', { t: 'trap', card: 'Restored Power of Fire' }),
  cpu('target', { card: 'Moonlight Cookie' }, "Trap! When you attack, the defender may answer with one Trap card from their hand by paying its cost. Restored Power of Fire cut Moonlight Arrow's damage by 2. Candy Apple Cookie survives with 1 HP... for now."),
  you('optional', { t: 'yes' }, "Moonlight Arrow isn't done: place Cream Unicorn Cookie into your trash to draw 2 cards and discard 1. Tap Pay."),
  you('draw', { label: /Draw 2/ }, 'Draw 2 cards.'),
  you('discard', { card: 'Sleeping Moon' }, 'Discard Sleeping Moon. Your trash grows, and Glorious Moonlight loves a big trash.'),
  you('replace', { t: 'none' }, 'Keep Stardust Cookie in your hand for the finale. Tap Do not play a Cookie.'),
  you('main', { t: 'item', card: 'Delicate Glass Flower' }, 'You have 15 or more cards in your trash, so Delicate Glass Flower deals 1 damage. Use it!'),
  you('target', { card: 'Candy Apple Cookie' }, 'Finish off Candy Apple Cookie!'),
  cpu('replace', { card: 'Chili Pepper Cookie' }, "Candy Apple Cookie was LV.2: the CPU's break area is at LV.4. The Trap only delayed it! The CPU sends in Chili Pepper Cookie, LV.3."),
  you('main', { t: 'end' }, 'Tap End turn.'),
  // Turn 8
  cpu('support', { card: "Fire Spirit Cookie's Staff" }),
  cpu('main', { t: 'stage', card: 'Into the Depths' }),
  cpu('main', { t: 'skill', card: 'Into the Depths' }),
  cpu('discard', { card: 'Chili Pepper Cookie' }),
  cpu('draw', { label: /Draw 1/ }, "The CPU placed its own Stage, Into the Depths, and burned one of Chili Pepper Cookie's HP cards to draw a card. Fire decks spend their own HP for power."),
  cpu('main', { t: 'attack', card: 'Fire Spirit Cookie', target: 'Moonlight Cookie' }),
  cpu('optional', { t: 'yes' }),
  cpu('main', { t: 'end' }, "Ouch! Wings of Fire left Moonlight Cookie with 2 HP. But Fire Spirit burned its own HP to do it: it has 5 left, and Chili Pepper Cookie has 3."),
  // Turn 9
  you('support', { card: 'Reunion of Star and Moon' }, 'Place Reunion of Star and Moon in your support area: 5 energy.', { learn: [
    { title: 'The finishing combo', text: "The CPU's break area is at LV.4. Fire Spirit Cookie (LV.3, 5 HP) and Chili Pepper Cookie (LV.3, 3 HP) are all that stand between you and LV.10. Your trash is full of fuel. Here we go!" },
  ] }),
  you('main', { t: 'item', card: 'Essence of Moonlight' }, 'Use Essence of Moonlight: with Moonlight Cookie in play, every opposing Cookie loses its top HP card.'),
  you('main', { t: 'play', card: 'Stardust Cookie' }, 'Play Stardust Cookie. With 15 or more cards in your trash, its On Play deals 1 damage to every opposing Cookie!'),
  you('order', { card: 'Fire Spirit Cookie' }, 'Choose who takes the damage first: either is fine.'),
  you('main', { t: 'attack', card: 'Moonlight Cookie', target: 'Fire Spirit Cookie' }, 'Fire Spirit Cookie has 3 HP left. Moonlight Arrow it!'),
  you('optional', { t: 'yes' }, 'Place Stardust Cookie into your trash to draw 2 cards. It already did its job!'),
  you('draw', { label: /Draw 2/ }, 'Draw 2 cards.'),
  you('discard', { card: 'Space Doughnut' }, 'Discard Space Doughnut and keep Blueberry Pie Cookie.'),
  you('replace', { card: 'Blueberry Pie Cookie' }, 'Play Blueberry Pie Cookie into the empty spot. You know what comes next...'),
  cpu('replace', { card: 'Pitaya Dragon Cookie' }, "Fire Spirit Cookie fainted: LV.7! Chili Pepper Cookie has 1 HP left. One more hit wins the game."),
  you('main', { t: 'skill', card: 'Wizard Archives' }, 'Rest Wizard Archives to place Blueberry Pie Cookie into your trash.'),
  you('target', { card: 'Blueberry Pie Cookie' }, 'Choose Blueberry Pie Cookie.'),
  you('target', { card: 'Chili Pepper Cookie' }, 'Secret Grimoire! 1 damage to Chili Pepper Cookie for the win!'),
]

export const TUTORIALS: Tutorial[] = [
  {
    key: 'fire', coach: byNo.get('ST6-002')!, foe: byNo.get('ST10-002')!, title: 'Flames of Immortality vs Glorious Moonlight', you: 'Flames of Immortality', cpu: 'Glorious Moonlight',
    blurb: 'Light up Fire Spirit Cookie: 1 energy, 1 damage, every turn.',
    setup: { seed: 1, decks: [stack('ST6', FIRE_YOU), stack('ST10', FIRE_CPU)], names: ['You', 'CPU'], fixed: 0, manualPay: [false, false] },
    beats: fireBeats,
    win: 'Two little Fire Spirits burned the whole Moonlight deck down. Cheap skills that hit every turn add up fast, and a skill is not an attack, so no Blocker can stop it.',
    tips: [
      'Refresh: if your deck runs out, you put a Cookie from your trash into your break area (it counts toward LV.10!), then shuffle the rest of your trash into a new deck. The game goes on.',
      'A ready support card at the end of your turn is a promise: it can pay for a Trap or a Blocker on your opponent\'s turn.',
      'Try the other tutorial to see Glorious Moonlight from the inside.',
    ],
  },
  {
    key: 'moon', coach: byNo.get('ST10-002')!, foe: byNo.get('ST6-002')!, title: 'Glorious Moonlight vs Flames of Immortality', you: 'Glorious Moonlight', cpu: 'Flames of Immortality',
    blurb: 'Bring Cookies back from the trash with Moonlight Cookie.',
    setup: { seed: 1, decks: [stack('ST10', MOON_YOU), stack('ST6', MOON_CPU)], names: ['You', 'CPU'], fixed: 0, manualPay: [false, false] },
    beats: moonBeats,
    win: 'You sent your own Cookies to the trash again and again, and every one of them paid you back. Moonlight brought a friend home, and a full trash powered the finale.',
    tips: [
      'Refresh: if your deck runs out, you put a Cookie from your trash into your break area (it counts toward LV.10!), then shuffle the rest of your trash into a new deck. The game goes on.',
      'Space Doughnut Cookie, the card you discarded at the end, has a trick of its own: when it is placed from your battle area into your trash, you draw a card. Lunar Compendium, Little Star and Wizard Archives all love it.',
      'Try the other tutorial to see Flames of Immortality from the inside.',
    ],
  },
]
export const tutorial = (key: string) => TUTORIALS.find((t) => t.key === key) || null

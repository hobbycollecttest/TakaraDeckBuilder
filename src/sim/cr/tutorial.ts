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
 * the rest of the starter follows in card-number order, FLIP cards at the bottom. The engine keeps the top card last.
 */
export function stack(starter: string, top: string[]): string[] {
  const left = { ...STARTER[starter].cards }
  // '-' marks a card nobody looks at closely (an HP card or a draw that only becomes support): it is filled in after the named
  // cards are set aside, from the plainest cards left (a FLIP card only when nothing else is left), never one of the deck's stars.
  for (const no of top) if (no !== '-') { if (!left[no]) throw new Error(`${starter}: no more copies of ${no} to stack`); left[no]-- }
  const flip = (no: string) => DEFS.get(byNo.get(no)!)?.type === 'FLIP'
  const plain = Object.keys(left).filter((no) => !flip(no) && !FILLER_SKIP.has(DEFS.get(byNo.get(no)!)!.name))
  const order: string[] = top.map((no) => {
    if (no !== '-') return no
    const pick = plain.filter((k) => left[k] > 0).sort((a, b) => left[b] - left[a])[0] ?? Object.keys(left).filter((k) => flip(k) && left[k] > 0)[0]
    if (!pick) throw new Error(`${starter}: no plain cards left to fill in`)
    left[pick]--
    return pick
  })
  // The rest follows in card-number order, FLIP cards last: the tutorials never reach them.
  for (const last of [false, true]) for (const [no, n] of Object.entries(left)) if (flip(no) === last) for (let i = 0; i < n; i++) order.push(no)
  if (order.length !== 60) throw new Error(`${starter}: ${order.length} cards`)
  return order.map((no) => byNo.get(no)!).reverse()
}
const FILLER_SKIP = new Set(['Fire Spirit Cookie', 'Moonlight Cookie', 'Stardust Cookie', 'Blueberry Pie Cookie'])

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
  'ST6-002', 'ST6-011', 'ST6-005', 'ST6-010', 'ST6-012', 'ST6-013', 'ST6-003', 'ST6-009', 'ST6-011', 'ST6-003',
  'ST6-008', 'ST6-001', 'ST6-003', 'ST6-011', 'ST6-016', 'ST6-001', 'ST6-011', 'ST6-014', 'ST6-001', 'ST6-009',
  'ST6-010', 'ST6-009', 'ST6-004', 'ST6-003', 'ST6-012', 'ST6-010', 'ST6-013', 'ST6-001', 'ST6-017', 'ST6-012',
  'ST6-004', 'ST6-010', 'ST6-009', 'ST6-018', 'ST6-019', 'ST6-017', 'ST6-014', 'ST6-020', 'ST6-016', 'ST6-018',
  'ST6-019', 'ST6-002', 'ST6-015',
]
const FIRE_CPU = [
  'ST10-004', 'ST10-006', 'ST10-014', 'ST10-010', 'ST10-001', 'ST10-009', 'ST10-004', 'ST10-005', 'ST10-009', 'ST10-020',
  'ST10-011', 'ST10-010', 'ST10-011', 'ST10-004', 'ST10-005', 'ST10-019', 'ST10-003', 'ST10-009', 'ST10-010', 'ST10-011',
  'ST10-015', 'ST10-019', 'ST10-001', 'ST10-018', 'ST10-004', 'ST10-005', 'ST10-002', 'ST10-007', 'ST10-006', 'ST10-006',
  'ST10-011', 'ST10-013', 'ST10-020', 'ST10-018', 'ST10-008', 'ST10-007', 'ST10-006', 'ST10-013', 'ST10-016', 'ST10-017',
  'ST10-007', 'ST10-001', 'ST10-007', 'ST10-003', 'ST10-002', 'ST10-012', 'ST10-014', 'ST10-010', 'ST10-017', 'ST10-008',
  'ST10-009', 'ST10-005',
]
const fireBeats: Beat[] = [
  you('mulligan', { t: 'keep' }, 'Tap Keep to keep this hand.', { learn: [
    { title: 'Welcome to CookieRun: Braverse!', text: "This is a guided battle. You play Flames of Immortality, a red deck that burns the opponent down one hit at a time. The CPU plays Glorious Moonlight. Follow the glowing cards and buttons, and I'll explain each part of the game the first time it comes up." },
    { title: 'Your opening hand', text: 'Each player draws 6 cards and may shuffle them back and redraw once. This hand has Fire Spirit Cookie, the ace of your deck, so it is a keeper! Your deck holds a second Fire Spirit too. Remember that for later.' },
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
  you('main', { t: 'play', card: 'Habanero Cookie' }, 'Tap Habanero Cookie and play it into your empty spot.', { learn: [
    { title: 'Playing Cookies is free', text: 'In the Main Phase you can play a Cookie from your hand into an empty spot in your battle area. It costs no energy at all. Its HP cards come from the top of your deck.' },
  ] }),
  you('main', { t: 'skill', card: 'Fire Spirit Cookie' }, 'Tap Fire Spirit Cookie and use its skill, Ever-Burning Flames.', { learn: [
    { title: "Fire Spirit's secret weapon", text: 'Ever-Burning Flames: once per turn, pay 1 red energy and deal 1 damage to any opposing Cookie. It is a skill, not an attack, so it works on turn 1 and no Blocker can stop it.' },
  ] }),
  you('target', { card: 'Wizard Cookie' }, 'Aim at Wizard Cookie. 1 energy for a free hit!', { learn: [
    { title: 'Damage takes HP cards', text: 'Each point of damage turns over the top HP card of a Cookie and puts it in the trash. A Cookie with no HP cards left faints.' },
  ] }),
  you('main', { t: 'end' }, "That's everything for turn 1. Tap End turn."),
  // Turn 2
  cpu('support', { card: 'Dreamweaver Cookie' }),
  cpu('main', { t: 'play', card: 'Blueberry Pie Cookie' }),
  cpu('main', { t: 'item', card: 'Lunar Compendium' }),
  cpu('discard', { card: 'Blueberry Pie Cookie' }),
  cpu('target', { card: 'Habanero Cookie' }),
  cpu('target', { card: 'Habanero Cookie' }, "Moonlight trick! The CPU paid for Lunar Compendium by placing its own Blueberry Pie Cookie in the trash, and Blueberry Pie hits back when that happens. Two hits for one energy: your Habanero Cookie fainted."),
  cpu('replace', { t: 'none' }),
  you('replace', { t: 'none' }, 'Tap Do not play. Keep Peperoncino Cookie in your hand for now.', { learn: [
    { title: 'The break area', text: "A fainted Cookie goes to its owner's break area. The levels of the Cookies there add up, and a player whose break area reaches LV.10 loses. Habanero Cookie was LV.1, so you are at LV.1. A Cookie placed in the trash instead (like the CPU's Blueberry Pie) does not count." },
    { title: 'An empty spot can wait', text: "When one of your Cookies leaves the battle area, you may play a new one from your hand right away, even on your opponent's turn. You don't have to! Fire Spirit is still in the battle area, so you can't lose by having no Cookies. A Cookie played now just stands there as a target until your turn: if it faints, that's more levels in your break area. Good players usually wait and play it on their own turn, where it can attack the moment it arrives." },
  ] }),
  cpu('main', { t: 'end' }),
  // Turn 3
  you('support', { card: 'Hot Jellyco Missile' }, 'Place Hot Jellyco Missile in your support area. Now you have 2 energy.', { learn: [
    { title: 'Your turn again', text: 'You drew 2 cards in your Draw Phase, and your support card is ready again. Every turn you add one more support card, so you can do a little more each turn. Any card can be energy: pick the one you need least.' },
  ] }),
  you('main', { t: 'attack', card: 'Fire Spirit Cookie', target: 'Wizard Cookie' }, 'Tap Fire Spirit Cookie, choose Wings of Fire, and attack Wizard Cookie.', { learn: [
    { title: 'Time to attack!', text: "Only the very first turn of the game is attack-free. To attack, rest an active Cookie and pay the energy shown before the attack's name. Wings of Fire costs 2 red: 1 damage, then you may burn 1 of Fire Spirit's own HP cards to deal 2 more." },
  ] }),
  you('optional', { t: 'yes' }, "Wizard Cookie has 1 HP left after the first hit. Pay 1 of Fire Spirit's HP cards for 2 more damage!"),
  cpu('replace', { card: 'Cream Unicorn Cookie' }, "Wizard Cookie fainted: the CPU's break area is at LV.1 too. Its battle area was empty, and a player with no Cookie there must play one, so this time the CPU had no choice. It picked Cream Unicorn Cookie, LV.2, with a 3-damage attack."),
  you('main', { t: 'end' }, "Keep your other Cookies in hand: a Cookie you play now can't attack this turn (your energy is spent), it would only stand there as a target. Tap End turn."),
  // Turn 4
  cpu('support', { card: 'Space Doughnut' }),
  cpu('main', { t: 'play', card: 'Prophet Cookie' }),
  cpu('main', { t: 'attack', card: 'Prophet Cookie', target: 'Fire Spirit Cookie' }, "The CPU played Prophet Cookie on its own turn and attacked with it right away: a Cookie can attack the turn it is played."),
  you('flip', { t: 'yes' }, 'Tap Use FLIP.', { learn: [
    { title: 'FLIP!', text: 'Prophet Cookie hit your Fire Spirit. The HP card it knocked off is Candy Apple Cookie, a FLIP card. When a FLIP card comes off your Cookie as damage, you may use its FLIP effect right away. This one draws you a card. Getting hit can pay you back!' },
  ] }),
  you('draw', { label: /Draw 1/ }, 'Draw 1 card.'),
  cpu('main', { t: 'stage', card: 'Wizard Archives' }, 'The CPU placed Wizard Archives in its stage area. A Stage stays in play and gives its owner an extra effect to use. Watch what it does with it later.'),
  cpu('main', { t: 'end' }),
  // Turn 5
  you('support', { card: 'Mala Sauce Cookie' }, 'Place Mala Sauce Cookie in your support area: 3 energy. You have two of them, so one can be energy.'),
  you('main', { t: 'play', card: 'Picky Pyro-tiger' }, 'Now is the time to play a new Cookie: tap Picky Pyro-tiger and play it into your empty spot.', { learn: [
    { title: 'Play Cookies on your own turn', text: "A Cookie played in your Main Phase can attack the same turn, as long as you have the energy. That is why you waited: Picky Pyro-tiger comes in and strikes right away." },
  ] }),
  you('main', { t: 'attack', card: 'Picky Pyro-tiger', target: 'Prophet Cookie' }, 'Attack Prophet Cookie with Flame Slash: 2 damage is exactly its HP.'),
  cpu('replace', { t: 'none' }, "Prophet Cookie fainted: LV.2 for the CPU. It still has Cream Unicorn Cookie out, so it waits too instead of filling the spot."),
  you('main', { t: 'skill', card: 'Fire Spirit Cookie' }, 'You have 1 energy left. Ever-Burning Flames on Cream Unicorn Cookie.'),
  you('target', { card: 'Cream Unicorn Cookie' }, 'Hit Cream Unicorn Cookie.'),
  cpu('flip', { t: 'yes', card: 'Poison Mushroom Cookie' }),
  cpu('draw', { label: /Draw 1/ }, "That HP card was Poison Mushroom Cookie, a FLIP card of the CPU's: it drew a card."),
  you('main', { t: 'end' }, 'Tap End turn.'),
  // Turn 6
  cpu('support', { card: 'Space Doughnut' }),
  cpu('main', { t: 'attack', card: 'Cream Unicorn Cookie', target: 'Picky Pyro-tiger' }),
  you('replace', { t: 'none' }, "Picky Pyro-tiger fainted (you are at LV.2). Leave the spot empty again: tap Do not play.", { learn: [
    { title: 'Why wait?', text: "Capsaicin Cookie, your big hitter, is not in your hand yet, and none of these Cookies could knock out Cream Unicorn Cookie next turn anyway. Played now, it would only be a fresh target for the CPU. Fire Spirit is still out, so there is no rush." },
  ] }),
  cpu('main', { t: 'play', card: 'Prophet Cookie' }, 'The CPU played Prophet Cookie in its own Main Phase, next to Cream Unicorn Cookie.'),
  cpu('main', { t: 'end' }),
  // Turn 7
  you('support', { card: 'Pitaya Dragon Cookie' }, 'Place Pitaya Dragon Cookie in your support area: 4 energy.'),
  you('main', { t: 'play', card: 'Capsaicin Cookie' }, 'You drew Capsaicin Cookie. Now play it, on your own turn, into the empty spot.'),
  you('main', { t: 'attack', card: 'Capsaicin Cookie', target: 'Cream Unicorn Cookie' }, 'Attack Cream Unicorn Cookie with Boiling Power: 4 damage, more than the 3 HP it has left.'),
  cpu('replace', { t: 'none' }),
  you('main', { t: 'end' }, "Cream Unicorn Cookie was LV.2: the CPU is at LV.4. Tap End turn."),
  // Turn 8
  cpu('support', { card: 'Sugar Glass Cookie' }),
  cpu('main', { t: 'attack', card: 'Prophet Cookie', target: 'Capsaicin Cookie' }),
  cpu('main', { t: 'play', card: 'Moonlight Cookie' }, "Here comes Moonlight Cookie, the star of the CPU's deck (LV.3, 6 HP). It came down on the CPU's own turn, so it can attack right away."),
  cpu('main', { t: 'attack', card: 'Moonlight Cookie', target: 'Capsaicin Cookie' }),
  cpu('optional', { t: 'yes' }),
  cpu('draw', { label: /Draw 2/ }),
  cpu('discard', { card: 'Sugar Glass Cookie' }),
  cpu('replace', { card: 'Stardust Cookie' }),
  cpu('order', { card: 'Fire Spirit Cookie' }, "Moonlight Arrow hit Capsaicin Cookie for 3, and the CPU paid for more cards by placing its own Prophet Cookie in the trash. Then it played Stardust Cookie into that spot at once, and this time it had a reason: with 15 or more cards in its trash, Stardust's On Play hits all your Cookies for 1, and Capsaicin was down to its last HP card."),
  you('replace', { t: 'none' }, "Capsaicin Cookie fainted: it was LV.3, so you jump to LV.5. That's the risk of a big Cookie. Fire Spirit is still out, so leave the spot empty: tap Do not play."),
  cpu('main', { t: 'end' }),
  // Turn 9
  you('support', { card: 'Essence of Conflagration' }, 'Place Essence of Conflagration in your support area: 5 energy.'),
  you('main', { t: 'play', card: 'Peperoncino Cookie' }, "Now bring in a second Cookie on your own turn: play Peperoncino Cookie. It is a Blocker, so it can step in front of an attack."),
  you('main', { t: 'attack', card: 'Fire Spirit Cookie', target: 'Stardust Cookie' }, "The CPU spent all its energy last turn, so it can't answer with a Trap. Attack Stardust Cookie with Wings of Fire."),
  you('optional', { t: 'yes' }, 'Pay 1 HP card for 2 more damage.'),
  you('main', { t: 'skill', card: 'Fire Spirit Cookie' }, 'Stardust Cookie has 1 HP left. Finish it with Ever-Burning Flames: 1 energy instead of 2 for an attack.'),
  you('target', { card: 'Stardust Cookie' }, 'Hit Stardust Cookie.'),
  cpu('replace', { t: 'none' }),
  you('main', { t: 'end' }, "Stardust Cookie fainted: LV.6 for the CPU. You have 2 energy left. Keep it ready for your Trap and tap End turn."),
  // Turn 10
  cpu('support', { card: 'Sugar Glass Cookie' }),
  cpu('main', { t: 'attack', card: 'Moonlight Cookie', target: 'Fire Spirit Cookie' }),
  you('trap', { t: 'trap', card: 'Restored Power of Fire' }, "Moonlight Arrow would knock out Fire Spirit! Use your Trap: Restored Power of Fire.", { learn: [
    { title: 'Your Trap', text: "When the opponent attacks, the defender may answer with one Trap card from their hand by paying its cost. Restored Power of Fire costs 2 red: the attacker deals 2 less damage, and 1 less again if one of your Cookies has exactly 1 HP. Energy you leave ready at the end of your turn pays for it." },
  ] }),
  you('target', { card: 'Moonlight Cookie' }, 'Choose Moonlight Cookie.'),
  cpu('main', { t: 'end' }, "Restored Power of Fire took 2 off Moonlight Arrow: Fire Spirit survives with 1 HP. Notice the CPU kept 2 energy ready too. It has Traps of its own."),
  // Turn 11
  you('support', { card: 'Habanero Cookie' }, 'Place Habanero Cookie in your support area: 6 energy.'),
  you('main', { t: 'attack', card: 'Fire Spirit Cookie', target: 'Moonlight Cookie' }, 'Attack Moonlight Cookie with Wings of Fire.'),
  cpu('trap', { t: 'trap', card: 'Sleeping Moon' }),
  cpu('target', { card: 'Fire Spirit Cookie' }, "The CPU answered with its Trap, Sleeping Moon: Fire Spirit's attack deals 1 less. That's why it kept energy ready."),
  you('optional', { t: 'no' }, "Fire Spirit has only 1 HP card left: paying it would knock out your own Cookie. Tap Skip."),
  you('main', { t: 'item', card: "Dragon's Breath" }, "Use Dragon's Breath: 2 damage. An Item is not an attack, so no Trap can weaken it."),
  you('discard', { card: 'Power Unleashed' }, "Dragon's Breath also costs a card from your hand. Discard Power Unleashed."),
  you('target', { card: 'Moonlight Cookie' }, 'Choose Moonlight Cookie.'),
  you('main', { t: 'skill', card: 'Fire Spirit Cookie' }, 'And Ever-Burning Flames on Moonlight Cookie.'),
  you('target', { card: 'Moonlight Cookie' }, 'Hit Moonlight Cookie.'),
  you('main', { t: 'end' }, 'Moonlight Cookie is down to 3 HP. Tap End turn.'),
  // Turn 12
  cpu('support', { card: 'Sugar Glass Cookie' }),
  cpu('main', { t: 'attack', card: 'Moonlight Cookie', target: 'Fire Spirit Cookie' }),
  you('replace', { t: 'none' }, "Your first Fire Spirit fainted (you are at LV.8), but it did its job: the CPU is at LV.6 and Moonlight Cookie has 3 HP left. Peperoncino Cookie is still out, so tap Do not play.", { learn: [
    { title: 'Careful at LV.8', text: "You can only lose 1 more level. A Cookie played now would just stand in front of the CPU for the rest of its turn. Play it on your turn instead, where it can attack right away." },
  ] }),
  cpu('main', { t: 'end' }),
  // Turn 13
  you('support', { card: 'Essence of Conflagration' }, 'Place Essence of Conflagration in your support area: 7 energy.'),
  you('main', { t: 'play', card: 'Picky Pyro-tiger' }, 'Now play Picky Pyro-tiger, on your own turn.'),
  you('main', { t: 'attack', card: 'Picky Pyro-tiger', target: 'Moonlight Cookie' }, 'Attack Moonlight Cookie with Flame Slash.'),
  cpu('trap', { t: 'trap', card: 'Reunion of Star and Moon' }),
  cpu('target', { card: 'Picky Pyro-tiger' }, 'Another Trap: Reunion of Star and Moon took 2 off Flame Slash.'),
  you('main', { t: 'attack', card: 'Peperoncino Cookie', target: 'Moonlight Cookie' }, "The CPU used up its ready energy on that Trap, so nothing can stop Peperoncino Cookie. Attack Moonlight Cookie with Strong Heart."),
  you('main', { t: 'end' }, 'Moonlight Cookie is down to 2 HP. Keep 2 energy ready for Restored Power of Fire and tap End turn.'),
  // Turn 14
  cpu('support', { card: 'Dreamweaver Cookie' }),
  cpu('main', { t: 'attack', card: 'Moonlight Cookie', target: 'Picky Pyro-tiger' }),
  you('trap', { t: 'trap', card: 'Restored Power of Fire' }, 'Moonlight Arrow would knock out Picky Pyro-tiger, and you can only lose 1 more level. Use Restored Power of Fire.'),
  you('target', { card: 'Moonlight Cookie' }, 'Choose Moonlight Cookie.'),
  cpu('main', { t: 'end' }),
  // Turn 15
  you('support', { card: 'Mala Sauce Cookie' }, 'Place Mala Sauce Cookie in your support area: 8 energy.'),
  you('main', { t: 'attack', card: 'Picky Pyro-tiger', target: 'Moonlight Cookie' }, "The CPU has no Trap left in hand. Attack Moonlight Cookie with Flame Slash: 2 damage, exactly its HP."),
  cpu('replace', { card: 'Moonlight Cookie' }, "Moonlight Cookie fainted: LV.9 for the CPU! Its battle area was empty, so it had to play a Cookie, and it had a second Moonlight Cookie in hand. One more level and you win..."),
  cpu('take', { t: 'none' }),
  you('main', { t: 'attack', card: 'Peperoncino Cookie', target: 'Moonlight Cookie' }, 'Attack the new Moonlight Cookie with Peperoncino Cookie.'),
  you('main', { t: 'end' }, "Tap End turn. Keep your energy ready: you have three Traps in hand."),
  // Turn 16
  cpu('support', { card: 'Delicate Glass Flower' }),
  cpu('main', { t: 'attack', card: 'Moonlight Cookie', target: 'Picky Pyro-tiger' }),
  you('trap', { t: 'none' }, "Picky Pyro-tiger has 1 HP: even a Trap that takes 2 off can't save it. Don't waste the energy: tap Do nothing."),
  cpu('main', { t: 'end' }, "Picky Pyro-tiger fainted: you are at LV.9 too. Whoever knocks out the next Cookie wins!"),
  // Turn 17
  you('support', { card: 'Frozen Flame' }, "You drew your second Fire Spirit Cookie! Place one Frozen Flame in your support area: 9 energy."),
  you('main', { t: 'play', card: 'Fire Spirit Cookie' }, "Here it is: play your second Fire Spirit Cookie into the empty spot. The first one opened the game; this one finishes it, and a Cookie played on your turn can attack right away.", { learn: [
    { title: 'The right moment', text: "You just drew it. Fire Spirit is LV.3: if it fainted, it would hand the CPU 3 levels. Played now, on your own turn, it acts before the CPU can touch it, and this turn it can end the game." },
  ] }),
  you('main', { t: 'skill', card: 'Fire Spirit Cookie' }, 'Ever-Burning Flames on Moonlight Cookie.'),
  you('target', { card: 'Moonlight Cookie' }, 'Hit Moonlight Cookie: 5 HP down to 4.'),
  you('main', { t: 'attack', card: 'Peperoncino Cookie', target: 'Moonlight Cookie' }, 'Attack with Peperoncino Cookie: 4 down to 3.'),
  you('main', { t: 'attack', card: 'Fire Spirit Cookie', target: 'Moonlight Cookie' }, 'And now Wings of Fire on Moonlight Cookie!'),
  you('optional', { t: 'yes' }, 'Pay 1 HP card for 2 more damage. Finish it!'),
]

// ---------------------------------------------------------------------------------------------
// Tutorial 2: Glorious Moonlight (you, ST10) against Flames of Immortality (CPU, ST6).
// ---------------------------------------------------------------------------------------------
const MOON_YOU = [
  'ST10-004', 'ST10-006', 'ST10-014', 'ST10-010', 'ST10-001', 'ST10-012', 'ST10-005', 'ST10-011', 'ST10-003', 'ST10-004',
  'ST10-005', 'ST10-009', 'ST10-010', 'ST10-009', 'ST10-010', 'ST10-011', 'ST10-020', 'ST10-005', 'ST10-011', 'ST10-013',
  'ST10-015', 'ST10-004', 'ST10-005', 'ST10-016', 'ST10-009', 'ST10-019', 'ST10-004', 'ST10-017', 'ST10-010', 'ST10-011',
  'ST10-013', 'ST10-008', 'ST10-016', 'ST10-018', 'ST10-019', 'ST10-015', 'ST10-020', 'ST10-014', 'ST10-006', 'ST10-006',
  'ST10-017', 'ST10-009', 'ST10-002', 'ST10-012', 'ST10-008', 'ST10-018', 'ST10-006', 'ST10-002',
]
const MOON_CPU = [
  'ST6-011', 'ST6-001', 'ST6-002', 'ST6-008', 'ST6-017', 'ST6-012', 'ST6-003', 'ST6-009', 'ST6-010', 'ST6-001',
  'ST6-003', 'ST6-009', 'ST6-010', 'ST6-011', 'ST6-012', 'ST6-020', 'ST6-003', 'ST6-004', 'ST6-009', 'ST6-010',
  'ST6-011', 'ST6-012', 'ST6-013', 'ST6-014', 'ST6-015', 'ST6-003', 'ST6-014', 'ST6-009', 'ST6-010', 'ST6-013',
  'ST6-019', 'ST6-011', 'ST6-004', 'ST6-015', 'ST6-016', 'ST6-001', 'ST6-017', 'ST6-018', 'ST6-020', 'ST6-016',
  'ST6-019', 'ST6-001', 'ST6-018', 'ST6-012', 'ST6-005', 'ST6-005', 'ST6-005', 'ST6-006',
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
  you('target', { card: 'Habanero Cookie' }, 'Lunar Compendium: hit Habanero Cookie. 1 damage takes 1 HP card off its pile.', { learn: [
    { title: 'Damage takes HP cards', text: 'Each point of damage turns over the top HP card of a Cookie and puts it in the trash. A Cookie with no HP cards left faints.' },
  ] }),
  you('target', { card: 'Habanero Cookie' }, 'Secret Grimoire goes off! Hit Habanero Cookie again: it has 1 HP left.'),
  you('replace', { t: 'none' }, 'Your battle area has an empty spot, and the game offers to fill it. Tap Do not play: you will choose your next Cookie yourself in a moment.', { learn: [
    { title: 'Trash and break area', text: "Habanero Cookie fainted: it went to the CPU's break area. The levels of fainted Cookies add up there, and a player whose break area reaches LV.10 loses. Blueberry Pie went to your trash instead, which does not count. Cookies you send to the trash yourself never give your opponent levels!" },
    { title: 'An empty spot can wait', text: "Whenever one of your Cookies leaves the battle area, you may play a new one from your hand right away, even on your opponent's turn. You never have to. While you still have a Cookie out, a Cookie played on your opponent's turn is only one more target. Good players usually wait and play it on their own turn. It's your turn now, so you can play one in your Main Phase whenever you like." },
  ] }),
  cpu('replace', { card: 'Mala Sauce Cookie' }, "The CPU's break area is at LV.1 already, on turn 1! Its battle area was empty, and a player with no Cookie there must play one: it sends in Mala Sauce Cookie."),
  you('main', { t: 'play', card: 'Prophet Cookie' }, "Now play Prophet Cookie from your hand into the empty spot. You can't attack on turn 1, but next turn it will be ready."),
  you('main', { t: 'end' }, 'Great start. Tap End turn.'),
  // Turn 2
  cpu('support', { card: 'Candy Apple Cookie' }),
  cpu('main', { t: 'play', card: 'Fire Spirit Cookie' }, "The CPU played Fire Spirit Cookie, the ace of its deck. Its skill Ever-Burning Flames deals 1 damage for 1 energy, every turn. It is a skill, not an attack, so nothing can block it. Watch out!"),
  cpu('main', { t: 'skill', card: 'Fire Spirit Cookie' }),
  cpu('target', { card: 'Wizard Cookie' }),
  you('flip', { t: 'yes' }, 'Tap Use FLIP.', { learn: [
    { title: 'FLIP!', text: 'Fire Spirit hit your Wizard Cookie. The HP card it knocked off is Poison Mushroom Cookie, a FLIP card. When a FLIP card comes off your Cookie as damage, you may use its FLIP effect right away. This one draws you a card. Getting hit can pay you back!' },
  ] }),
  you('draw', { label: /Draw 1/ }, 'Draw 1 card.'),
  cpu('main', { t: 'end' }),
  // Turn 3
  you('support', { card: 'Taurus Cookie' }, 'Place Taurus Cookie in your support area. Now you have 2 energy.', { learn: [
    { title: 'Your turn again', text: 'You drew 2 cards in your Draw Phase, and your support card is ready again. Every turn you add one more support card, so you can do a little more each turn.' },
  ] }),
  you('main', { t: 'attack', card: 'Prophet Cookie', target: 'Mala Sauce Cookie' }, 'Tap Prophet Cookie and attack Mala Sauce Cookie.', { learn: [
    { title: 'Time to attack!', text: "Only the very first turn of the game is attack-free. To attack, rest an active Cookie and pay the energy shown before the attack's name. Prophet Cookie's Sparkling Prophecy costs 1 energy of any color for 1 damage. Cheap and cheerful!" },
  ] }),
  you('main', { t: 'end' }, "Keep your last energy ready and tap End turn.", { learn: [
    { title: 'Blockers', text: "Wizard Cookie has Blocker: when an opposing Cookie attacks one of your other Cookies, you may pay 1 purple to make Wizard Cookie take the attack instead. Energy left ready at the end of your turn can be used on your opponent's turn." },
  ] }),
  // Turn 4
  cpu('support', { card: 'Capsaicin Cookie' }),
  cpu('main', { t: 'skill', card: 'Fire Spirit Cookie' }),
  cpu('target', { card: 'Prophet Cookie' }),
  cpu('main', { t: 'attack', card: 'Mala Sauce Cookie', target: 'Prophet Cookie' }),
  you('trap', { t: 'block', card: 'Wizard Cookie' }, 'Mala Sauce Cookie is attacking Prophet Cookie, which has only 1 HP. Block with Wizard Cookie!'),
  cpu('main', { t: 'end' }, 'Saved! Wizard Cookie took the hit and Prophet Cookie survived.'),
  // Turn 5
  you('support', { card: 'Prophet Cookie' }, 'Place your other Prophet Cookie in your support area: 3 energy.'),
  you('main', { t: 'stage', card: 'Wizard Archives' }, 'Place Wizard Archives in your stage area for 1 purple.', { learn: [
    { title: 'Stages', text: 'A Stage card goes in your stage area and stays there. Wizard Archives can be rested once per turn to place one of your LV.1 purple Cookies from the battle area into the trash, for free.' },
  ] }),
  you('main', { t: 'skill', card: 'Wizard Archives' }, 'Use Wizard Archives now.'),
  you('target', { card: 'Prophet Cookie' }, "Prophet Cookie has 1 HP and Fire Spirit will finish it soon. Place it in your trash instead: the CPU gets no LV for it."),
  you('replace', { t: 'none' }, 'Tap Do not play. Cream Unicorn Cookie is coming, but you decide when: in your Main Phase.'),
  you('main', { t: 'play', card: 'Cream Unicorn Cookie' }, 'Now play Cream Unicorn Cookie: LV.2, 4 HP, and a 3-damage attack.'),
  you('main', { t: 'attack', card: 'Wizard Cookie', target: 'Mala Sauce Cookie' }, 'Mala Sauce Cookie has 1 HP. Attack it with Wizard Cookie: Chain Lightning, 1 purple plus 1 of any color.'),
  cpu('replace', { t: 'none' }, "Mala Sauce Cookie fainted: LV.2 for the CPU. Fire Spirit Cookie is still out, so the CPU leaves the spot empty for now."),
  you('main', { t: 'end' }, 'Tap End turn.'),
  // Turn 6
  cpu('support', { card: 'Devil Cookie' }),
  cpu('main', { t: 'play', card: 'Peperoncino Cookie' }, "The CPU played Peperoncino Cookie on its own turn, so it can attack this turn."),
  cpu('main', { t: 'skill', card: 'Fire Spirit Cookie' }),
  cpu('target', { card: 'Wizard Cookie' }),
  you('replace', { t: 'none' }, "Fire Spirit knocked out Wizard Cookie (you are at LV.1). It's the CPU's turn and Cream Unicorn Cookie is still out, so leave the spot empty: tap Do not play."),
  cpu('main', { t: 'attack', card: 'Peperoncino Cookie', target: 'Cream Unicorn Cookie' }),
  cpu('main', { t: 'end' }),
  // Turn 7
  you('support', { card: 'Dreamcatcher' }, 'Place one Dreamcatcher in your support area: 4 energy.'),
  you('main', { t: 'play', card: 'Space Doughnut' }, "Play Space Doughnut into the empty spot. It won't stay long..."),
  you('main', { t: 'skill', card: 'Wizard Archives' }, 'Use Wizard Archives.'),
  you('target', { card: 'Space Doughnut' }, 'Choose Space Doughnut.', { learn: [
    { title: 'Space Doughnut', text: 'When Space Doughnut is placed from your battle area into your trash, you draw a card. A free card, and the CPU gets no LV. Glorious Moonlight is full of tricks like this.' },
  ] }),
  you('draw', { label: /Draw 1/ }, 'Draw 1 card.'),
  you('replace', { t: 'none' }, 'You drew Sleeping Moon, a Trap. Space Doughnut left the battle area, so the game offers to fill the spot again. Tap Do not play: Cream Unicorn Cookie is still out.'),
  you('main', { t: 'attack', card: 'Cream Unicorn Cookie', target: 'Peperoncino Cookie' }, 'Attack Peperoncino Cookie with Fantastic Festival: 3 damage against its 3 HP. A Blocker cannot block an attack aimed at itself!'),
  cpu('replace', { t: 'none' }, "Peperoncino Cookie fainted: the CPU is at LV.3. It keeps the spot empty: a Cookie played now would just be your target."),
  you('main', { t: 'end' }, 'Keep your last energy ready for Sleeping Moon and tap End turn.'),
  // Turn 8
  cpu('support', { card: 'Habanero Cookie' }),
  cpu('main', { t: 'play', card: 'Picky Pyro-tiger' }),
  cpu('main', { t: 'skill', card: 'Fire Spirit Cookie' }),
  cpu('target', { card: 'Cream Unicorn Cookie' }),
  cpu('main', { t: 'attack', card: 'Picky Pyro-tiger', target: 'Cream Unicorn Cookie' }),
  you('trap', { t: 'trap', card: 'Sleeping Moon' }, 'Picky Pyro-tiger attacks Cream Unicorn Cookie for 2. Use Sleeping Moon!', { learn: [
    { title: 'Traps', text: "When your opponent attacks, you may answer with one Trap card from your hand by paying its cost. Sleeping Moon costs 1 purple: the attacker deals 1 less damage (2 less once you have 20 or more cards in your trash)." },
  ] }),
  you('target', { card: 'Picky Pyro-tiger' }, 'Choose Picky Pyro-tiger.'),
  cpu('main', { t: 'end' }, 'Cream Unicorn Cookie held on with 1 HP.'),
  // Turn 9
  you('support', { card: 'Delicate Glass Flower' }, 'Place Delicate Glass Flower in your support area: 5 energy.'),
  you('main', { t: 'play', card: 'Wizard Cookie' }, 'Now, on your own turn, play Wizard Cookie into the empty spot.'),
  you('main', { t: 'attack', card: 'Cream Unicorn Cookie', target: 'Picky Pyro-tiger' }, 'Attack Picky Pyro-tiger with Cream Unicorn Cookie.'),
  cpu('replace', { t: 'none' }, "Picky Pyro-tiger fainted: LV.4 for the CPU."),
  you('main', { t: 'end' }, 'Inside the Clock Tower in your hand is another Trap. It costs 2 purple, and you have exactly 2 ready. Tap End turn.'),
  // Turn 10
  cpu('support', { card: 'Essence of Conflagration' }),
  cpu('main', { t: 'play', card: 'Devil Cookie' }),
  cpu('main', { t: 'skill', card: 'Fire Spirit Cookie' }),
  cpu('target', { card: 'Cream Unicorn Cookie' }),
  you('replace', { t: 'none' }, "Fire Spirit finished Cream Unicorn Cookie (you are at LV.3). Wizard Cookie is still out: tap Do not play."),
  cpu('main', { t: 'attack', card: 'Devil Cookie', target: 'Wizard Cookie' }),
  you('trap', { t: 'trap', card: 'Inside the Clock Tower' }, "Devil Cookie came down this turn and attacks Wizard Cookie for 3 at once. Use Inside the Clock Tower!"),
  you('target', { card: 'Devil Cookie' }, 'Choose Devil Cookie: it deals 2 less damage.'),
  you('draw', { label: /Place none/ }, "The Trap may also send up to 3 cards from your deck to your trash. Your deck has to last the whole game, so tap Place none.", { learn: [
    { title: 'Mind your deck', text: 'HP cards, draws and effects like this one all come off your deck. If it runs out you must Refresh: a Cookie from your trash goes to your break area (it counts toward LV.10!) and the rest of your trash becomes your new deck.' },
  ] }),
  cpu('main', { t: 'end' }),
  // Turn 11
  you('support', { card: 'Delicate Glass Flower' }, 'Place your other Delicate Glass Flower in your support area: 6 energy.'),
  you('main', { t: 'play', card: 'Stardust Cookie' }, 'Play Stardust Cookie into the empty spot.', { learn: [
    { title: 'Nebular Barrage', text: "Stardust Cookie's On Play: if you have 15 or more cards in your trash, every opposing Cookie takes 1 damage. All those Cookies you sent to the trash are paying off!" },
  ] }),
  you('order', { card: 'Devil Cookie' }, 'The damage is dealt one Cookie at a time. Start with Devil Cookie.'),
  you('main', { t: 'attack', card: 'Stardust Cookie', target: 'Devil Cookie' }, 'Devil Cookie has 3 HP. Attack it with Lost Meteor! A Cookie can attack on the turn it is played.'),
  cpu('trap', { t: 'none' }),
  you('optional', { t: 'no' }, "Lost Meteor could deal 1 more by placing Wizard Cookie in the trash, but 3 is already enough. Tap Skip."),
  cpu('replace', { t: 'none' }, "Devil Cookie fainted: the CPU is at LV.6! It keeps its last Cookies in hand for its own turn."),
  you('main', { t: 'attack', card: 'Wizard Cookie', target: 'Fire Spirit Cookie' }, 'Chip at Fire Spirit Cookie with Wizard Cookie.'),
  cpu('trap', { t: 'trap', card: 'Power Unleashed' }),
  cpu('target', { card: 'Wizard Cookie' }, 'The CPU kept 1 energy for a Trap: Power Unleashed took the hit away.'),
  you('main', { t: 'end' }, 'Tap End turn.'),
  // Turn 12
  cpu('support', { card: 'Hot Jellyco Missile' }),
  cpu('main', { t: 'play', card: 'Picky Pyro-tiger' }),
  cpu('main', { t: 'skill', card: 'Picky Pyro-tiger' }),
  cpu('target', { card: 'Fire Spirit Cookie' }, "The CPU played Picky Pyro-tiger on its own turn, and its skill gave Fire Spirit Cookie +1 HP."),
  cpu('main', { t: 'skill', card: 'Fire Spirit Cookie' }),
  cpu('target', { card: 'Wizard Cookie' }),
  cpu('main', { t: 'attack', card: 'Picky Pyro-tiger', target: 'Stardust Cookie' }),
  you('trap', { t: 'none' }, 'Picky attacks Stardust Cookie for 2. Wizard Cookie has only 1 HP, so blocking would knock it out. Let Stardust take it: tap Do nothing.'),
  cpu('main', { t: 'end' }),
  // Turn 13
  you('support', { card: 'Dreamcatcher' }, 'Place your other Dreamcatcher in your support area: 7 energy.'),
  you('main', { t: 'item', card: 'Lunar Compendium' }, 'Use Lunar Compendium. It is paid with Wizard Cookie, which would have fainted soon anyway: in the trash it gives the CPU no levels.'),
  you('target', { card: 'Picky Pyro-tiger' }, 'Hit Picky Pyro-tiger.'),
  you('replace', { t: 'none' }, "Tap Do not play. You'll bring in Blueberry Pie Cookie yourself in a moment."),
  you('main', { t: 'play', card: 'Blueberry Pie Cookie' }, 'Play Blueberry Pie Cookie into the empty spot. Played on your turn, it can attack right away.'),
  you('main', { t: 'attack', card: 'Blueberry Pie Cookie', target: 'Picky Pyro-tiger' }, 'Picky Pyro-tiger has 1 HP. Attack it with Ancient Magic.'),
  cpu('trap', { t: 'trap', card: 'Restored Power of Fire' }),
  cpu('target', { card: 'Blueberry Pie Cookie' }, "The CPU has Traps too! Restored Power of Fire took the damage off Ancient Magic. Picky Pyro-tiger is still standing..."),
  you('main', { t: 'attack', card: 'Stardust Cookie', target: 'Picky Pyro-tiger' }, '...but Stardust Cookie is ready. Lost Meteor on Picky Pyro-tiger!'),
  you('optional', { t: 'no' }, 'Tap Skip.'),
  cpu('replace', { t: 'none' }, "Picky Pyro-tiger fainted: the CPU is at LV.7."),
  you('main', { t: 'end' }, 'Tap End turn.'),
  // Turn 14
  cpu('support', { card: 'Restored Power of Fire' }),
  cpu('main', { t: 'play', card: 'Mala Sauce Cookie' }),
  cpu('main', { t: 'skill', card: 'Fire Spirit Cookie' }),
  cpu('target', { card: 'Stardust Cookie' }),
  cpu('main', { t: 'attack', card: 'Mala Sauce Cookie', target: 'Stardust Cookie' }),
  cpu('main', { t: 'end' }, 'Stardust Cookie fainted (you are at LV.5). The Flames are fighting back!'),
  // Turn 15
  you('support', { t: 'none' }, 'You drew Space Doughnut and Moonlight Cookie, and you need both. Tap Place nothing this time.', { learn: [
    { title: 'The Moonlight plan', text: "Moonlight Cookie's On Play, Glorious Light, plays a purple Cookie of LV.2 or lower from your trash, and your trash is full of them. It needs both spots in your battle area free: one for Moonlight, one for the friend it brings back. Hold it for now." },
  ] }),
  you('main', { t: 'play', card: 'Space Doughnut' }, 'Play Space Doughnut into the empty spot.'),
  you('main', { t: 'attack', card: 'Blueberry Pie Cookie', target: 'Mala Sauce Cookie' }, 'Attack Mala Sauce Cookie with Ancient Magic.'),
  cpu('trap', { t: 'trap', card: 'Power Unleashed' }),
  cpu('target', { card: 'Blueberry Pie Cookie' }, 'Another Trap: Power Unleashed. Mala Sauce Cookie survives with 1 HP.'),
  you('main', { t: 'end' }, 'Tap End turn.'),
  // Turn 16
  cpu('support', { card: 'Agar Agar Cookie' }),
  cpu('main', { t: 'attack', card: 'Fire Spirit Cookie', target: 'Blueberry Pie Cookie' }),
  cpu('optional', { t: 'yes' }),
  you('replace', { t: 'none' }, "Fire Spirit burned its own HP to knock out Blueberry Pie Cookie (you are at LV.6). Don't play Moonlight Cookie now: it needs two free spots, and it should arrive on your turn. Tap Do not play a Cookie."),
  cpu('main', { t: 'end' }, "The CPU is at LV.7 with Fire Spirit Cookie (5 HP) and Mala Sauce Cookie (1 HP). Your turn: time for the Moonlight finale!"),
  // Turn 17
  you('support', { card: 'Reunion of Star and Moon' }, 'You drew Stardust Cookie! Place Reunion of Star and Moon in your support area: 8 energy.', { learn: [
    { title: 'The finale', text: "Step 1: clear your battle area. Step 2: Moonlight Cookie brings Blueberry Pie back. Step 3: Blueberry Pie and Moonlight attack. Step 4: Stardust Cookie for the win. Let's go!" },
  ] }),
  you('main', { t: 'skill', card: 'Wizard Archives' }, 'Rest Wizard Archives to place Space Doughnut in your trash.'),
  you('target', { card: 'Space Doughnut' }, 'Choose Space Doughnut.'),
  you('draw', { label: /Draw 0/ }, 'Your deck is down to its last few cards, and Moonlight and Stardust still need HP cards from it. Tap Draw 0.'),
  you('replace', { card: 'Moonlight Cookie' }, "Your battle area is empty, so this time you must play a Cookie, and that was the plan all along: play Moonlight Cookie from your hand!"),
  you('take', { card: 'Blueberry Pie Cookie' }, 'Glorious Light! Bring Blueberry Pie Cookie back from your trash.'),
  you('main', { t: 'attack', card: 'Blueberry Pie Cookie', target: 'Mala Sauce Cookie' }, 'Blueberry Pie Cookie can attack right away. Ancient Magic on Mala Sauce Cookie!'),
  cpu('replace', { t: 'none' }, "Mala Sauce Cookie fainted: LV.8. Only Fire Spirit Cookie is left, with 5 HP."),
  you('main', { t: 'attack', card: 'Moonlight Cookie', target: 'Fire Spirit Cookie' }, 'Moonlight Cookie, Moonlight Arrow on Fire Spirit Cookie: 3 damage!'),
  you('optional', { t: 'yes' }, 'Now pay the extra cost: place Blueberry Pie Cookie in your trash. That frees a spot for Stardust, and you know what Blueberry Pie does on the way out...'),
  you('draw', { label: /Draw 1/ }, 'Draw 1 card. Just 1: Stardust Cookie still needs its HP cards.'),
  you('discard', { card: 'Sugar Glass Cookie' }, 'Discard Sugar Glass Cookie and keep Stardust.'),
  you('target', { card: 'Fire Spirit Cookie' }, 'Secret Grimoire! Fire Spirit Cookie is down to 1 HP.'),
  you('replace', { t: 'none' }, "Blueberry Pie left a spot empty. Tap Do not play: it's your Main Phase, so you'll play Stardust Cookie yourself, right now."),
  you('main', { t: 'play', card: 'Stardust Cookie' }, 'Play Stardust Cookie from your hand. Nebular Barrage for the win!'),
]

export const TUTORIALS: Tutorial[] = [
  {
    key: 'fire', coach: byNo.get('ST6-002')!, foe: byNo.get('ST10-002')!, title: 'Flames of Immortality vs Glorious Moonlight', you: 'Flames of Immortality', cpu: 'Glorious Moonlight',
    blurb: 'Light up Fire Spirit Cookie: 1 energy, 1 damage, every turn.',
    setup: { seed: 1, decks: [stack('ST6', FIRE_YOU), stack('ST10', FIRE_CPU)], names: ['You', 'CPU'], fixed: 0, manualPay: [false, false] },
    beats: fireBeats,
    win: 'Your first Fire Spirit opened the game with a hit every turn, and your second one came down on your own turn to finish it. You left empty spots empty on the CPU\'s turn and brought new Cookies in when they could attack at once, so the CPU had fewer targets to hit. Cheap skills that hit every turn add up fast, and a skill is not an attack, so no Trap can weaken it.',
    tips: [
      'Refresh: if your deck runs out, you put a Cookie from your trash into your break area (it counts toward LV.10!), then shuffle the rest of your trash into a new deck. The game goes on.',
      'A ready support card at the end of your turn is a promise: it can pay for a Trap or a Blocker on your opponent\'s turn.',
      'When one of your Cookies faints and another is still out, you usually leave the spot empty. Replace right away only when you must (no Cookie left) or when the new Cookie does something at once.',
      'Try the other tutorial to see Glorious Moonlight from the inside.',
    ],
  },
  {
    key: 'moon', coach: byNo.get('ST10-002')!, foe: byNo.get('ST6-002')!, title: 'Glorious Moonlight vs Flames of Immortality', you: 'Glorious Moonlight', cpu: 'Flames of Immortality',
    blurb: 'Bring Cookies back from the trash with Moonlight Cookie.',
    setup: { seed: 1, decks: [stack('ST10', MOON_YOU), stack('ST6', MOON_CPU)], names: ['You', 'CPU'], fixed: 0, manualPay: [false, false] },
    beats: moonBeats,
    win: 'You sent your own Cookies to the trash again and again, and every one of them paid you back. You brought new Cookies down on your own turn, where they could act at once, and left empty spots empty on the CPU\'s turn. On the last turn Moonlight brought Blueberry Pie home, Blueberry Pie struck twice, and a full trash powered Stardust for the win.',
    tips: [
      'Refresh: if your deck runs out, you put a Cookie from your trash into your break area (it counts toward LV.10!), then shuffle the rest of your trash into a new deck. The game goes on.',
      'When one of your Cookies leaves and another is still out, you usually leave the spot empty. Replace right away only when you must (no Cookie left) or when the new Cookie does something at once.',
      'Reunion of Star and Moon, which you placed as support on the last turn, is a Trap too: it weakens an attack and returns a LV.3 Cookie like Moonlight from your trash to your hand.',
      'Try the other tutorial to see Flames of Immortality from the inside.',
    ],
  },
]
export const tutorial = (key: string) => TUTORIALS.find((t) => t.key === key) || null

# CookieRun simulator: working notes (so the work can be picked up again at any point)

Branch `claude/cookierun-sim`, PR 34, preview only. Jeff has NOT said publish. Do not merge until he does.
Jeff's instruction (2026-12-06): no animations or extras for now, get every ruling right first, ask when unsure, test everything.

## Where things are
- `src/sim/cr/text.ts` reads card text into steps. A card is only playable when every sentence was understood.
- `src/sim/cr/engine.ts` the rules (Comprehensive Rules 1.8, `rules/rules-1.8.txt`). `ai.ts` the bot. `decks.ts` practice decks.
- `src/sim/cr/tags.json` card tags (Arena, Ancient, Beast, Dragon) from the official card list. `hold.json` cards kept out.
- `tools/cookierun/icons.json` + `icons.py`: On Play / Activate / Once Per Turn / Your Turn / Blocker icons of older cards, read from the official list. `fixes.json`: full corrected texts. Both are applied by `build.py` and were applied to `src/cookierun.json`.
- Tests: `npx tsx tools/cookierun/rules-test.ts` (rule checks), `soak.ts 1200` (random matches), `coverage.ts 60` (what is not taught and why), `ladder.ts normal beginner 60`.
- Rulings: `rules/cookierift-rulings.md` (CookieRift patch notes + judge material digest), `rules/official-faq.md` (181 official Q&A).
- Official data: cookierunbraverse.com is only reachable through the built-in browser on Jeff's Mac. `/data/json/cardList_en.json` (fields card_skill_text, card_attack_text, card_flip, card_keyword, card_is_extra; icons {ap}=On Play {mob}=Activate {t1}=Once Per Turn {mt}=Your Turn {bl}=Blocker {mou}=Equip {da}=damage {sk}=skill name) and `/data/json/faq_en.json`. Output over 50,000 characters is cut, so pull small pieces.

## Rulings from Jeff (2026-12-06)
- +1 HP goes on top of the HP pile. A FLIP +1 HP on the last HP card keeps the Cookie in play.
- A rested Cookie can use Blocker unless the cost says rest this Cookie.
- Refresh: the player chooses the Cookie. Damage to several Cookies: the effect's player chooses the order.
- "During this turn, if X happened" looks back at the turn so far.
- Captain Ice Cookie: the reduction works once per turn.
- Soul Jam: Light of Abundance +2 HP is a one-time gain. Light of Resolution only stops effects that place the Cookie in the trash; it can still faint.
- Tags are printed in the lower left corner of the card.

## Built since the first notes
Extra Deck, Special Play, Equip, end-of-turn effects, played-from-trash/support effects, reactions to attacks, choose-one, either-or costs, reveal and look-at-deck effects. `rules-test.ts` has a helper `eff(what, text, test)` that checks one card text against a quiet board: add a line there for every new effect type.

## Known data problems
The official card list itself has gaps (missing damage numbers, missing FLIP labels, "<Name<"). Read the card picture with the built-in browser (`tab.zoom` on `https://cookierunbraverse.com/data/en_storage/<pic>.webp`) and put the full corrected text in `fixes.json`. Waiting in `hold.json`: P-061 (listed as FLIP but the picture shows no FLIP), P-130 (effect printed under the attack with no "Then"), P-099, P-100, P-024 (need pictures read), BS3-025, BS3-095, BS3-121 (special rules).

## Not built yet
Awaken (4 cards), "when ..." triggers other than the ones above, opponent restrictions ("cannot activate Blocker this turn"), cost reductions, effect-damage bonuses, counting effects ("for each LV.3 Cookie in your break area"), opponent's cards as HP (Shadow Milk), online play, replays, tutorial, animations.

## State on 2026-12-06, late morning
1,147 of 1,698 cards taught (68%); weighted by the official usage numbers (`usage.json`, `todo.ts`) 70.6%. 87 rule checks pass.
Jeff said: "teach all the remaining cards and then publish". Not all cards are taught, so it is NOT published. Work down `npx tsx tools/cookierun/todo.ts 60`.
Big pieces still missing: Awaken (BS8-027, BS8-104, BS9-088, BS11-116), Shadow Milk Cookie (opponent's cards as HP, Extra Deck reveals), abilities used from the break area (Cake Hounds, Golden Cheese), turn records not kept yet (Item activated this turn, Special Play this turn, support cards trashed this turn, fainted during the opponent's previous turn), cost changes (attack cost reduced or increased), protection ("cannot be moved by effects", "unaffected by trap effects", "-N damage from effects").

## Savepoint published 2026-12-06 10:05 (PR 34 merged, live at tcgsimu.vercel.app/cookierun/play) with 1,147 cards.
Work continues on branch `claude/cookierun-sim-2` (not published): 1,183 cards (70%), 75.6% by use, 94 rule checks. Added there: Awaken (BS8-104, BS9-088 taught), Cake Hounds, turn memory (`seen.n` counters: item, special, supTrashed, bottomed, bottomedArena; `faintLog`), generic "A and B" / "A or B" conditions, [Soul Jam] group, "that is not [Name]".
Next by use (`npx tsx /tmp/agg.ts` is gone after a restart; use `todo.ts`): Shadow Milk Cookies, protections (Timekeeper BS6-010, Light of Resolution, Light of Sloth), cost changes, "Reveal 1 card from the bottom of your deck" costs, Golden Cheese break-area plays, "can only attack this Cookie".

## State on 2026-12-06, afternoon (branch `claude/cookierun-sim-2`, PR 35, not published)
1,512 of 1,698 cards taught (89%); 91.9% by use; 166 rule checks pass; soak 1,500 random matches clean.
New tools: `why.ts` (untaught sentences grouped, biggest first), `show.ts <card numbers>` (full text and why), `taught.ts` (list of taught numbers, for a before/after diff).
Lesson: rule checks must be added ABOVE the two lines that print the result and exit. Five batches of checks sat below them and never ran; when moved up they caught two real mistakes.
Lesson: in `eff()` a cost at the very start of an Item text is the price of playing the card and is not paid by the helper. Use `cst()` for costs.
Added in this stretch: bottom-of-deck reveals (failed reveal stops the "Then" part), attack cost changes (mods, statics, Stage auras; a reduction only removes a color that is in the cost), taunt, "not set as active", opponent support choices (the effect's player chooses unless the text says "your opponent rests"), trash recycling, wards ("until the end of your opponent's turn"), play from the break area, look-back conditions as part of `cond()` ("during this turn, ..."), smart "If A, B" splitting (the condition ends at the first comma where both halves read), costs that are two things at once (`both`), reveal costs, delayed "when your turn ends" effects, "When this Cookie attacks", "At the end of your opponent's turn", Item/Trap cost cuts (`playCut`), support cards that skip an Active Phase.
Assumptions made without a ruling (ask Jeff): BS12-016 "set as active by an effect" only counts if the Cookie was rested; BS10-046 needs both a hand of 6 or less and a Cookie that gained HP this turn.
Held for a ruling: BS1-023 (cost "until the Cookie's HP reaches 1"), BS12-006 (cost "set 1 [Arena] Cookie as active" with none rested), BS1-078 ("support area has decreased during this turn"), P-041 (birthday).
Still untaught (186): Shadow Milk Cookies (opponent's cards as HP, Extra Deck), Golden Cheese break area plays, protections ("cannot be moved/selected", Timekeeper, Light of Resolution, Light of Sloth), "On Play becomes ..." effects, either-or targets (Cookie or stage), HP card moves between Cookies, triggers on fainting/trashing by a named effect, awakened cards BS8-027, BS11-116, BS10-024, BS10-073, hold list.
Jeff's rulings 2026-12-06 10:43: BS12-016 already-active does not count (as assumed). BS10-046 needs both (as assumed). BS1-023: pick one Cookie, trash down to 1 HP, at least 1 card must be trashed. BS12-006: cannot pay with no rested [Arena] Cookie. BS1-078: per official FAQ, "decreased" = smaller after an effect fully resolved (`supDown`, checked between Main Phase actions).

## Published 2026-12-06 about 10:55 (PR 35 merged): 1,516 cards live. Work continues on `claude/cookierun-sim-3` (PR 36, not published).
There: 1,528 cards (90%). Added: card ownership (`own(uid)`; every card goes to its owner's trash/hand/deck, 9-5-1), HP cards taken from the opponent (face-up, no FLIP, at the bottom), "cannot be moved from the battle area" (`canMove`, `moving`, MOVES steps and Cookie-moving costs), Stage "when your [X] attacks", play from break area with a set HP, reveal cost remembered (`x.shown`).
Waiting on Jeff: Chess Piece Cookies (does a discard paid as a cost of a Shadow Milk Cookie skill count as "by the effect"?), BS9-030 (which Cookie does a discarded FLIP act on?).
Jeff's rulings 2026-12-06 10:51: Chess Piece Cookies trigger on a discard paid as a cost of a Shadow Milk Cookie skill too (`onDiscardBy`, `thrown`, run in `settle`). BS9-030: the discarded FLIP has no Cookie attached, so "the Cookie with this card attached" parts do nothing (`shownFlip`). Soak now checks every card is in exactly one place and private zones hold only their owner's cards. 1,533 cards, 180+ rule checks.
2026-12-06 about 11:30: 1,577 cards (93%), 94.7% by use, 195 rule checks. Added: HP cards moving between your own Cookies, "one Cookie from each player", "remains in the battle area after receiving damage" (`onHurt`), kill lines tied to every attack, "takes no damage" statics, no play from break/trash/support into an empty battle area (official FAQ), cost-placed Cookie remembered (`x.shown`) for "other" picks.
Assumption: P-056, P-057, P-059 have a "FLIP:" line that only repeats the attack name in our data; left untaught until their pictures are read.
Jeff's rulings 2026-12-06 11:03: BS10-061 "1 less card" means exactly 1 less. P-010 and ST2-015 "the next turn" is the opponent's next turn (`noAttack` mod). 1,580 cards.
2026-12-06 about noon: 1,616 cards (95%), 95.3% by use. Data: every printing of a card number now plays by the FIRST printing's text and type (`BASE` in engine.ts); alt printings in the Hobby Collect data carry reworded text and sometimes a junk "FLIP: <cost> attack name" line. Checked on the official picture (P-056 has no FLIP bar): P-056..P-060, P-064..P-069 and BS4-045, BS4-097, BS5-014, BS5-039, BS5-052, BS5-056, BS5-076 are plain Cookies (`types.json`). P-024 read from its picture (`fixes.json`), BS5-074, BS6-021, BS2-028, P-051 corrected from the official list. Hold list is now BS3-025, BS3-121.
Added: Cookie-or-stage picks (`cos`), mass moves, On Play ban, Hero Cookie guard (`src` = whose damage), Everything Pie (opponent pays 2 Cookies to Refresh, loses if short), refresh count, "HP was reduced" (`watch`), Item tax, stage to deck bottom.

## Published 2026-12-06 about 11:15 (PR 36 merged): 1,620 cards live. Work continues on `claude/cookierun-sim-4`.
There: 1,644 cards (97%), 221 rule checks. Added: Traps that wait for a faint in this battle (`fight.after`, run when the battle ends), Soul Jam equip grants (low-HP bonus, hand guard, no Trap effects, cannot be selected/trashed), "until the end of your next turn" (`Mod.until`), a price to attack on one Cookie, attack costs all [N], HP paid across Cookies (`hpTotal`), support pick remembered as a cost (`pickSupport`, `playShown`), deck reveal split active/rested.
Ask Jeff: BS12-036 "Play up to 1 LV.1 [Arena] Cookie with a different card number than the Cookie placed in your break area": played from where?
2026-12-06 about 11:45: 1,666 cards (98%), 97.3% by use, 231 rule checks (branch `claude/cookierun-sim-4`, PR 37, not published). Jeff's ruling: BS12-036 plays the LV.1 [Arena] Cookie from the break area. The plain "Select N of ..." rule now sits LAST in `act()`; before, it swallowed longer "Select ..." sentences and threw. "Place up to N cards from your deck into the trash" now asks how many (it used to always take the maximum). Added: effect branches by trash size and by revealed card type, "was among the placed cards" / "that card is" (`x.shown`), discard any number, break area picks under a level total, look-and-play, bottom reveal sort, pay-one-or-the-other.
32 cards left. Need Jeff: BS2-011 and BS3-047 "until their total LV. sum reaches LV.3" (exactly 3, or 3 or more?).
2026-12-06 about noon: 1,672 cards (98%). Added queued triggers (`queued`, run in settle): placed in the break area by an [Arena] card (cost counts, as with Chess Pieces), ally faints, support card trashed (Purple Yam), Sea Fairy's reaction, Princess Cookie's attack bonus. 26 cards left.
Jeff's ruling 2026-12-06 11:27: "until their total LV. sum reaches LV.3" means exactly 3 (`sumPick`). 1,681 cards (99%). Also: On Play swaps for a turn, un-equipping a Soul Jam onto HP, Croissant's level-above pick.
2026-12-06 about 12:30: 1,695 of 1,698 cards (99.8%), 99.3% by use, 248 rule checks, soak 2,000 clean. Hold list is empty.
BS10-024 Hollyberry: the official card LIST is wrong for it; text read from the card picture (fixes.json). BS10-073 White Lily: our data was wrong, list and picture agree.
Added: Awaken with a cost or a condition, break area plays (`brkPlay`: Golden Cheese BS3-025 once per game per card with 1 HP; BS11-034 by revealing hand Cookies that add up to exactly 3), break area swap (BS8-027), win-the-game Stage, level change for a turn (`lvOf`), Werewolf's attack-effect mute, Pretzel Snare (`fight.a`), Winged Tree (skill price), Windswept Valley (`actor`), a Stage both players can use (`shared`), Birthday Cake Cookie (condition is never true).
Left: BS9-079, BS11-071 (use another Shadow Milk Cookie's effect from the Extra Deck), BS11-090 (play Avatar of Destiny from the Extra Deck). Need Jeff's rulings.
Jeff's rulings 2026-12-06 11:36: BS9-079 and BS11-071 borrow a Shadow Milk Cookie's effect from the Extra Deck with "this Cookie" = the attacker and the borrowed effect's cost still paid; BS11-090 may play Avatar of Destiny into an empty battle area and it does not use the turn's Extra play. ALL 1,698 cards are taught. 251 rule checks.
Still not done (Jeff said rulings first): animations, online play, replays, tutorial, a hand check of the board with real card pictures and on a phone.

## Published 2026-12-06 about 11:40 (PR 37): all 1,698 cards live.

## Jeff, 11:40: "study and play a game in cookierift, they have a much better UI and flow, use that or make it better. ours just sucks"
Looked at cookierift.com/play as a guest (Practice vs bot), through the toss, mulligan, starting Cookie, Support Phase and the start of Main. What their table does:
- Dark table with a tilted playmat laid out like the official mat, both sides mirrored: Deck, Stage, Support area, Break area, Battle area with an HP pile beside each Cookie, Extra, Trash. Every zone is labelled and has a small counter chip (Deck 54, Break 0/10, Trash 0, Extra 0, Ready 1/1 = active support energy, Hand 5 for the opponent).
- Top centre: turn number, "Your turn", a phase tracker (Active, Draw, Support, Main, End) with the current one lit, and "Your decision" / "Resolving" status. A "Skip" button there skips animations or the optional step.
- One line of instruction right under the tracker ("Select a glowing hand card to place it as support, or choose Skip."). Playable cards glow. The zone a card will go to lights up with its phase name.
- Hand fanned at the bottom, opponent's hand as card backs at the top with a count.
- Click a card: a small menu with numbered actions (1 Place as support / Play to battle, Move left, Move right, Inspect). Number keys work everywhere.
- Big "End main" button bottom right in the Main Phase.
- Dialogs for the toss (go first / second with what each means) and mulligan (all cards large, big preview of the hovered one, Keep / Redraw).
- Game log bottom left with icons and card names as links; collapsible. HP shown as a heart chip "3 /3" next to the HP pile.
- Undo (practice), Auto-pay toggle (choose which support cards rest, or let it pick), Menu.
- Cards slide from hand to zone; starting Cookies go face down then flip.
Not seen yet: attack targeting, Trap Step, FLIP prompt, end of game. Play further before building those.
Admin data fix for hobbycollect.co: 32 rows prepared (scratchpad hc/rows.json, CSV sent to Jeff). The built-in browser is not signed in to the admin; waiting for Jeff to sign in or upload the CSV.
Hobby Collect singles data fixed 2026-12-06 11:52 through the admin import (32 rows, effect text only, 0 added; admin version saved as "Before uploading CookieRun card text fixes 2026-12-06 (32 cards)"). Jeff: redesign the table like CookieRift but NO number keys.
2026-12-06 noon, FLIP audit from official card pictures: BS8-028, BS8-029, BS8-033, BS4-004, BS4-080, BS5-089 have no FLIP bar (now Cookie). BS2-042 FLIP: discard 1, +1 HP. P-047 FLIP: draw up to 1. In the simulator no card is now typed FLIP without a FLIP effect, or the other way round. Site fixed too (16 rows, then Captain Ice's 3 printings): unlabeled FLIP lines labelled, types corrected, BS4-004 On Play label and cost, BS5-089@2 text. P-099 and P-100 were labelled by the same pattern, not from their pictures.

## Jeff, 2026-12-06 12:33: second CookieRift study (menus, payment, popups)
Played a practice match further. What they do, and what our table now copies:
- Clicking a card always opens a small menu beside it (Place as support / Play / Attack (N) with cost / Inspect). Targets and discards are one click on a glowing card while everything else dims.
- Attack: menu, then "Choose a target" with Cancel, then payment.
- Payment with Auto-pay off: "Choose supports to rest" dialog listing active supports with their color, a cost chip, n / N selected, Cancel, Auto-select, Confirm payment. Ours: engine request kind `pay` (only when `setup.manualPay[p]`), every valid set is an option, option 0 is the automatic choice. Cancel replays the match up to the click that started the action.
- FLIP: dialog with the card, its effect in a box, Activate / Decline, View board.
- Trap step: side panel with attacker, defender, incoming damage, your HP, Pass. (Ours still uses the instruction line.)
- "Effect triggered" banner with the card and text after a play. (Not built.)
- Card back: official picture https://cookierunbraverse.com/images/card/card-back.png. Costs drawn as colored dots.
- Class names in table.css must not reuse names from play.css or styles.css (zone, top, mid, side, chip, hand... all collided once).

## 2026-12-06 13:30: side by side playtest, ours (preview) against CookieRift, in the built-in browser
Fixed the same day: stuck card preview after a click, "Main Phase" pop up when only End turn was left, hand cards half off screen, late-loading hand pictures, rested supports too dark, payment box now says what is being paid for.
Still missing compared with CookieRift (ordered by how much it hurts):
1. Nothing shows an attack or damage: no arrow, no hit, no "-1" on the HP chip, the flipped HP card goes to trash unseen. CPU turns go by too fast to follow.
2. "Effect triggered" banner (card + text) when a card or skill resolves, with an option to turn it off.
3. Trap step panel (attacker, defender, incoming damage, your HP, Pass) even when you have no Trap.
4. Menu shows why a card cannot act ("Not enough ready energy. Cost: 2. Ready: none").
5. HP chip as "2 /3" plus ATK +1 / damage badges on the Cookie.
6. Prompts say which effect is asking ("Read X effect" above the instruction, "Paying for X: discarding 0/1").
7. Undo, New game, Concede; table menu with animation speed, card preview size, full screen, sound.
8. Log with icons and card names you can click.
9. The first Cookie goes down face down and flips when both are chosen.
10. Phone layout.

## 2026-12-06 13:45: playback, sound and the rest of the list (branch claude/cookierun-table-fx)
- Table sets `m.record = true`; after each answer the new `m.events` (one per log line, each with a snapshot of the state) are played back one at a time. The board is drawn from the snapshot (`Object.create(m)` with `s` swapped), requests are hidden while it plays. Skip button and click on the mat flush the queue.
- Cards slide between zones: every card element has `data-uid`; a layout effect compares positions with the previous render and animates the difference (Web Animations, id 'move'). New cards come from the deck or the CPU's hand chip.
- Per step: attack arrow + attacker leans in, damaged Cookie shakes with a floating -N, heal +N, turn flag, banner for item/effect/trap/flip/block/stage. Keyframes use `translate`/`scale` so they do not fight the rested rotation.
- sfx.ts: all sounds synthesized with WebAudio, no files.
- Also: Trap step panel, why a card cannot act, HP n/max and ATK badge, Undo (replays to the previous own decision), table menu (animations, sound, pop ups, auto-pay, preview size, full screen, new game, concede), clickable card names in the log, starting Cookies face down.

## 2026-12-06 14:00: round 4
Engine: `beat()` pushes a muted event (shown, not logged): `draw1` per card drawn, `hp` per HP card lost. "Draw 0" label. Table: the attacker flies at the target (WAAPI id 'strike', uses `translate` so it composes with the rested rotation) instead of an arrow; -1 floats per HP card; ATK badge under the Cookie; break area one column; tracker top left, CPU hand top centre; small pop ups (FLIP, yes/no, payment) open at the right side like the Trap step, the mat steps left and the hover preview moves to the left. Sound samples page sent to Jeff (set A current, set B fuller); waiting for his pick.

## 2026-12-06 15:30: testing plan, steps 1 and 2 (Jeff's order: report button, mass play, every card once, then the bot)
- Report a problem: table menu → note + match so far → POST /api/report → table takaradecks_reports (Neon project square-sea-90623507). Read with `SELECT id, note, match FROM takaradecks_reports WHERE NOT done`, save the match column to a file and run `npx tsx tools/cookierun/report.ts file.json`. Mark handled rows `done = true`. Row 1 was my own test.
- Mass play: `tools/cookierun/mass.ts <first> <count> <out.json>`. A game is rebuilt from its number. 203,000 games (random decks from all taught cards, one in six starter against starter, random choices, payment choice on for one side): 1 crash, 0 broken states, 0 stuck. 1,692 of 1,694 card numbers were played at least once, 1,424 had an effect, FLIP, Trap, Item or block fire.
- The crash (game 182983): Nosy Wizard (BS9-096, refresh without placing a Cookie) with an empty deck AND an empty trash drew a card that did not exist. Now the player loses for running out of cards. Jeff asked to confirm.
- Never played in mass play: BS12-036 Clotted Cream Cookie, BS11-116 Dark Enchantress Cookie (Extra cards with conditions random play does not meet). They need a written check in step 3.
- Jeff allowed using the judge test in his Drive as private checks. Do not copy it into the repo.

## Card audit, 2026-12-06 (testing plan step 3)

How the cards were checked this time:
1. Every one of the 129 cards that use a one-of-a-kind or two-of-a-kind effect was read next to its compiled reading.
2. A "dead step" sweep (scratch tool, not in the repo): every effect of every card (2,442 steps on 1,694 card numbers) was carried out on ten different arranged boards, with cards added to fit each cost and each "select" filter, and with conditions forced true on two of the boards. A step that never changed anything on any board was looked at by hand. Costs that could never be paid were looked at the same way.
3. `tools/cookierun/cards-test.ts` (new, 116 checks) plays real cards through the real game flow on an arranged board (`card-board.ts`). Every bug below has a check there, and so do the two cards mass play never reached (BS12-036, BS11-116).

Bugs found and fixed (all were "nothing happens" bugs, which mass play cannot see because nothing crashes):
- "that Cookie" after "if the attacked Cookie is ...": no extra damage was dealt. BS3-087, BS4-009, BS5-008, BS5-012, BS5-024, BS5-098.
- "Play up to 1 Cookie ... Then, that Cookie gains +1 HP": the played Cookie was not remembered. BS3-029, BS7-105, BS8-078, BS9-015, BS11-024.
- "<Place 1 HP card of your Cookie into the trash.> That Cookie gains ...": the paying Cookie was not remembered. BS5-022, BS7-012, BS10-040.
- BS8-043 Fettuccine Cookie: the LV.3 Cookie played from the break area was not found.
- "this Cookie" written on an Item or Stage after a select (BS4-019 Ring of Eternal Flame, BS3-023 second choice) pointed at the Item itself.
- BS4-021 Battle on the Edge: only the selection waited for the faint, the 2 damage was lost.
- BS8-047 Puny Strength: the revealed LV.3 Cookie never went to the break area.
- Stages paid for by "<Place this card in the trash.>" could never be used: BS2-081, BS8-100, BS11-062, BS11-083, ST8-020, and the second half of BS10-115.
- A Cookie that places itself in the support area did nothing: BS7-057 Pudding a la Mode Cookie, P-132 Matcha Cookie.
- BS5-026 DJ Cookie: it stayed in the break area instead of returning to hand.
- BS3-016 Tarte Tatin Cookie: its skill never worked. Now it works used before the attack (it waits) or after it.
- BS11-054 Net Cookie played as a replacement in the opponent's turn now lasts through the opponent's next turn.

Jeff's rulings 2026-12-06 16:43, all applied:
- "If X, do A. Then, do B.": B does not happen when X is false. The compiler now puts every later "Then," part inside the last "If" (31 cards changed, e.g. BS10-107, BS4-031, BS3-113, BS8-114). The same for a cost in the middle: "<cost> Do A. Then, do B." B is part of what was paid for (BS8-032, BS8-078, BS11-052, P-015, ST11-009).
- BS9-096 Nosy Wizard against BS9-111 Everything Pie Cookie: Nosy Wizard wins, no Cookie is placed.
- Being set as active to pay a cost (BS12-006) counts as "set as active by an effect" (BS12-016 and the like).
- P-010 "cannot attack until the start of the next turn" = during the opponent's next turn.
- BS12-071 Ice Pop Cookie alone in the battle area: the revealed Cookie simply comes into play, no rule check in between.

Judge test (private, scratchpad only, never in the repo): 13 scenarios set up on the board. One real difference found and fixed: effects waiting at the end of a battle ("when this Cookie faints") were carried out after "during this battle" effects had been removed. By 7-1-3-2 they come before the End Battle Step, so Divine Light Crystal still protects. Two places where the old test and the current sources disagree, simulator follows the current sources: an Item or Trap is in the trash while its own effect is carried out (2-5-3, 8-3-2, official FAQ on Yew Village Scroll), and the attack's "Then" effect comes before faint effects (9-6-1).

Still not proven by a test: what a "live" step does is only proven for the cards in cards-test.ts and the effect texts in rules-test.ts. The sweep proves that every other step does something, not that it is the right thing.

Complex scenarios, 2026-12-06 17:05 (about 25 set up by hand and read against rules 1.8). Jeff confirmed: an Item or Trap is in the trash while its effect happens, and the attack's "Then" comes before faint effects. One fix: a FLIP card that is already face up as an HP card (Licorice Cookie BS12-109 putting a Special Play Cookie there) can be activated (2-8-1-1); before, face-up HP cards never offered their FLIP. Cards taken from the opponent still do not, pending a ruling. Matched the rules with no change: Awakened Cookie comes in active and leaves only itself in the break area, an Extra Deck Cookie that is returned goes back to the Extra Deck, one Extra play a turn, refresh in the middle of placing HP cards, both battle areas emptied (turn player replaces first), owner chooses the order of their own faint and end-of-turn effects, one action only in the Trap Step, Once Per Turn starts over when a Cookie leaves and comes back.

Jeff's rulings 2026-12-06 17:16, applied: a FLIP card taken from the opponent as HP can be activated, by the player whose Cookie took the damage. Timekeeper Cookie (BS6-010) also stops the opponent from paying costs that move a Cookie, but not a Special Play (the costs of Special Play, Extra Deck plays and Awaken are rule procedures, 6-5-2-2-1, `byRule`). An equipped Soul Jam stays on a Cookie that is Awakened. With both players at LV.9 and damage to every Cookie, the first break area to reach LV.10 loses, no draw. Jeff confirmed 17:21: a rested Cookie can use [Blocker], and the Cookie under an Awakened Cookie goes to the trash when the Awakened Cookie is returned to hand or deck. Nothing is open from this audit.

## Bot training on Jeff's eight decks, 2026-12-06 evening

Decks: Jeff's 8 public CookieRun decks, saved in `tools/bot-lab/decks/cookierun/` (Purple, Black DEC, Black Arena, Purple Arena, Arena Yellow, Arena Green, Red Arena, Arena Blue). The starters are not used for training.

Tools (all in `tools/cookierun/`):
- `lab.ts <A> <B> <games> [seed] [--w=name:value,...]`: one player against another on those decks, every pairing from both seats. A player is `level[@old][:sims]`; `@old` is the frozen bot from before this training (`ai-2026-12-06.ts`).
- `regret.ts`: stops Normal against Normal games at random decisions, plays every option out, and says in which kind of decision the habit loses the most win chance. This is what pointed at each fix below.
- `tune.ts`: tries each habit weight (`W` in `src/sim/cr/ai.ts`) up and down against a fixed opponent. It found the weights flat: no single weight change was worth more than noise. New knowledge mattered, not fine tuning.

What the habits learned (Normal uses them directly, Hard and Expert use them inside every sample game):
- Good math on my own break area: a Cookie is not played or put in as a replacement when it would likely faint and that faint would take my break area to LV.10 (`danger` x `stake`). "Do not play a Cookie" is a real choice now.
- Two attacks on one Cookie: damage my other Cookies can finish this turn counts toward the faint (`focus`).
- Count my own deck: effects, attacks with "Then, draw", played Cookies' HP cards and "draw up to" choices are weighed against the Refresh they would force (`deckRisk`).
- Costs that put my own Cookie in the break area are priced by level, and the lowest level is chosen.
- Traps that take damage off are used for the HP cards they save, not only to stop a faint (energy is free in the opponent's turn).
- FLIPs with a cost are weighed instead of always used.
- Which support cards to rest: in a deck that plays Cookies out of the support area, the Cookies waiting there are rested first; a support card that must be trashed or returned is a rested one. The computer now chooses its own support cards (`manualPay` for both seats).
- All out or hold energy for a Trap (`endHold`) is in the code but switched off: it made no measurable difference.

Measured:
- Normal, new against old: 62.5% of 10,000 games (margin 1 point). Before the changes the same test gave 50 to 52%.
- Hard, new against old, 24 sample games a choice: 176 of 320 games, 55% (margin 5.5 points).
- Regret per decision of the Normal habit: 0.017 to 0.020 before, 0.012 after.
Not measured: Expert against Expert (too slow for a large sample here), and play against a person.
Known weak spot: Arena Green and Black Arena win least when both sides are bots. The habit still does not plan the Arena Green engine (Stadium, Cookies played from the support area) more than one step ahead.
- Hard (24 sample games a choice) against the new Normal: 87 of 120 games, 72.5% (margin 9 points), so the levels still stand in order.

### Arena Green, after Jeff described how he plays it (2026-12-06 18:08)

Jeff: Cookie Games Stadium is the key piece, down on turn 1 or 2. The deck runs either the promo Green Tea Mousse Cookie (P-104) with Moon Rabbit Cookie as a loop, or Choco Drizzle Cookie with any LV.2 [Arena] Cookie, always with the Stage and Traps. Traps stay in hand. Draw as much as possible to find the pieces early.

Kept (always on): the Stage of a deck that plays Cookies out of the support area is never placed as support or discarded and is played first; an effect that brings a Cookie into the battle area is only counted when there is a free place and a Cookie to bring; when one of my own Cookies is moved off the table the bot picks one that has already attacked or is about to faint (the engine now tells a player what a selection is for, `Match.after`).

Tried and switched off (`W.engine`, `W.supFrom`, both 0): keeping a place free for the Stage, putting the "played from the support area" Cookies in the support area first, playing Moon Rabbit Cookie only after an attack. With these on, Arena Green in bot hands went from about 50% to about 35% against the old bot (8,000 games a try, three tries). Reading the games: the deck's attacks cost 3 energy and it gets one support card a turn, so the bot sits with one Cookie and no attack for the first three turns, and it does not use its Traps well enough to live through that. The loop needs energy and Trap play planned together over several turns, which one-move rules of thumb do not do.
Final check of what is kept: Normal new against old 62.5% of 10,000 games, Arena Green 51%.

### First recorded games, 2026-12-06 19:00 (tools/cookierun/records/2026-12-06.json; study.ts and review.ts read them)

Jeff beat Expert 4 times out of 4: one Arena Blue mirror and three Arena Green mirrors (the last two against the trained bot).
What his Arena Green play has in common in all three games:
- Exactly ONE Cookie on the table at the end of nearly every one of his turns (25 of 27 turn ends). The bot ended every one of its turns with two.
- Stadium in the stage area by turn 1 to 3. The bot: turn 16, turn 10, never.
- Green Tea Mousse Cookie is the first card into the support area.
- The loop, once he has 5 or 6 energy: play Moon Rabbit Cookie (its On Play moves the damaged Cookie to the support area, active), attack with Moon Rabbit, use Stadium to bring Green Tea Mousse Cookie out of the support area (its On Play moves Moon Rabbit to the support area), attack with Green Tea Mousse (3, plus 1 by returning Moon Rabbit to hand). Two attacks a turn, and the turn ends with one Cookie at full HP: the damage the opponent did is wiped because a Cookie that goes to the support area and comes back gets fresh HP cards.
- Traps on most of the opponent's attacks, FLIPs always.
- The finisher is Choco Drizzle Cookie brought out of the support area (2 damage on play).
Arena Blue game: Pudding a la Mode Cookie alone for 8 turns, discard an [Arena] card for +2 and attack for 4 every turn; a second Cookie only on a turn when it attacks at once.
Bot faults seen: passes turns with an attack available to hold Trap energy that saves nothing (turn 6 of game 3; the trained Hard bot does the same in that position), fills both places, Stage late or never, uses Traps that do not change the outcome.

### Lessons from the recorded games, made general (2026-12-06 19:40)

Jeff: a skill learned in one deck should carry over to every deck.
- One Cookie unless it has work (`W.solo`): with a Cookie already on the table, another one from hand is played only after the first has attacked, and only if it can attack this turn or its On Play effect is worth its cost. Decks that pay for Special Plays with their own Cookies are left out (holding Cookies back cost Black DEC 22 points before that exception).
- No passing with an attack available (`W.noPass`): for Hard and Expert, "End turn" while a Cookie can still attack is a doubted choice, taken only when the sample games show it clearly ahead.
- Moving my own hurt Cookie to the support area counts as healing it (`W.tuckHeal`), and a Cookie that does something when played from hand is kept there over a plain one (`W.cardFx`).
- A slip while building this, worth remembering: a line added in the middle of `keep()` broke its if/else chain and quietly cost 4 points. Always re-measure with the new flags off against the published bot before trusting a comparison.
Measured against the bot published at 18:33 (`@prev`, frozen as ai-2026-12-06b.ts):
- Normal: 52.4% of 10,000 games (margin 1 point). Biggest gains with Arena Blue, Arena Yellow, Purple Arena.
- Hard, 24 sample games a choice: 169 of 300 games, 56% (margin 5.7 points).
- bot-test.ts: turn 6 of recorded game 3 (the pass with an attack available) is now answered with the attack by Normal and by Hard.
Still weak: Arena Green. The bot does not put Green Tea Mousse Cookie in the support area or run the Moon Rabbit loop; putting those Cookies in support by rule still loses games (`W.supFrom` stays 0).

### Extra Deck Cookies in the support area (2026-12-06 19:55)

Jeff's ruling, found while playing: an Extra Deck Cookie placed in the support area (Moon Rabbit Cookie, Choco Drizzle Cookie moving Apple Faerie Cookie) stays in the support area. It goes back to the Extra Deck only when it would go to a hand or a deck. Before, the engine sent it straight back to the Extra Deck. `home()` now moves any Extra Deck Cookie found in a hand or deck to the Extra Deck, so every return path is covered. Two card checks added (131).

### Recorded games 13 and 14, and two fixes from Jeff (2026-12-06 20:45)

Games 13 and 14: Arena Green mirrors, Jeff beat Expert 10:3 and 11:3 on break level. What the bot does not do: keep a place free for the Stadium (it used the Stadium 2 times in 115 turns of test games, because both places are filled from hand), pay Choco Drizzle Cookie's move to the support area, keep energy for Traps, put Green Tea Mousse and Choco Drizzle in the support area instead of Traps and Items.
Each habit was taught behind a weight and played against the published bot (`@pub`, frozen as ai-2026-12-06c.ts), 4,000 Arena Green mirror games each, margin 1.5: tuckSwap 6 + tuckLoop 4: 47%. engine 40 + enginePlay 1 (+ takeHit 8): 38%. supFrom 3: 34%. soloReplace 30: 29%. All of them lose, so all stay at 0. The loop only pays as a whole cycle with energy left for Traps; one piece at a time costs more than it gives. To be continued with Jeff.
Kept (neutral, 50.0% of 8,000): `tuckSmart` - the bot no longer pays for a move to the support area and then chooses nobody, the small Cookie attacks before the Cookie whose attack can move it, and a Cookie that cannot afford its attack counts as done for the turn.
`doubtBad` (Hard and Expert doubt moves the habits score below 0): not measured yet, off.
Jeff 20:37:
- P-104 Green Tea Mousse Cookie could move itself to the support area. "other than [P-104]" was read as a name; a card number in the brackets now means the cards with that number.
- The bot plays FLIP cards as if they were Cookies. They have less HP for their level. `flipBody` 25: a FLIP card scores that much lower when played from hand, as the first Cookie, or to replace a fainted one, so other Cookies come first and the smallest FLIP cards stay in hand next to a Cookie. A first version that never played a FLIP card next to a Cookie made Hard pass turns again (bot-test: 7 of 20), so it is a weight, not a rule. Against the published bot: 50.2% of 8,000 (margin 1.1), no measurable change in bot against bot; done on Jeff's judgment.
- `doubtBad` measured for Hard: 107 of 200 against the published bot (53.5%, margin 7). Not proven, stays off.
- bot-test.ts now tries the Hard position 20 times (needs 15) and takes --w= weights.

### What Jeff does in Arena Green, counted (2026-12-06 21:20)

Six recorded Arena Green mirrors against Expert (games 5, 6, 7, 13, 14, 15), all won by Jeff. Counted with events.ts + green-stats.py. A record replays only on the engine it was played on: 5-7 on c88b382, 13 on a588349, 14-15 on 9e83a24.
Jeff, more than half of the time:
- One Cookie in the battle area at the end of his turn: 47 of 52 turns (bot: two Cookies, 48 of 48).
- Starts with a LV.2: Green Tea Mousse 3, Strawberry Crepe 2, Truffle 1. Never Choco Drizzle.
- Support area gets Cookies and FLIP cards: 46 of 51 (Green Tea Mousse 15). Traps 1, Items 1. Bot: 9 Traps and Items of 48.
- After moving a Cookie out in his own turn he leaves the place empty: 33 of 38. The bot refills from hand 22 of 24.
- Pays Choco Drizzle Cookie's move to the support area: 10 of 11 (bot: 1 of 18).
- From hand he plays Moon Rabbit Cookie (9 of 15 plays) and always uses its On Play (9 of 9), on the Cookie that has just attacked.
- The Stadium brings Green Tea Mousse Cookie 20 of 26 times, Choco Drizzle 6. P-104 then moves Moon Rabbit to the support area (9), attacks, and its Then takes Moon Rabbit back to hand (17 of 23 yes).
- The full turn, seen 8 times in whole or part: Green Tea Mousse attacks > Moon Rabbit from hand moves it to support > Moon Rabbit attacks > Stadium brings the other Green Tea Mousse > it moves Moon Rabbit to support > it attacks > Moon Rabbit returns to hand.
- Traps: used on 17 of 34 chances.
Not different from the bot: support cards by turn (5.1 against 4.8 in turns 9-12), attacks a turn (1.12 against 1.16), printed damage a turn (3.0 against 2.9). The difference is that damage on Jeff's Cookies is wiped when they go to the support area and come back, while the bot's two hurt Cookies stay and are finished off.
Taught behind weights (all 0 = off): loopHold, loopHand, enginePlay, takeHit, takeSmall, bounceBack, loopTrap, startBig, with tuckSwap/tuckLoop/supFrom. Arena Green mirror against the published bot, 4,000 games each (margin 1.5): everything on 33-34%; loopHand alone 43%; loopTrap alone 44%; bounceBack alone 49%. Not published: in the bot's hands the pieces still do not make the full turn (Moon Rabbit stays in hand; with 3-5 support cards it cannot pay for it), so it only gives up its second attacker.

### Rulebook, first rules in the code (2026-12-06 22:00)

RULEBOOK.md holds Jeff's answers to 50 questions. Normal follows the rules; Hard and Expert may break one when the sample games clearly say so. Switched on (`rules: 1`):
- A Cookie fainted and one is still out: not replaced right away (`soloReplace` 25). In my own turn the place I emptied stays empty too. Not for decks with 4 or more Blockers, decks that pay with their own Cookies, Red decks, Yellow decks in the opponent's turn.
- First Cookie is not a LV.3 (`startBig` 6).
- A support card that must be trashed: a rested FLIP card first.
Measured against the published bot, Normal, mirror games of 2,000 (margin 2.2): Arena Blue 54.4%, Arena Yellow 54.1%, Black Arena 49.6%, Black DEC 49.1%, Purple Arena 49.3%, Purple 48-50%, Red Arena 51.6%. All decks together: 51.6% of 10,000 (margin 1).
Two rules that did NOT go in as given, with the numbers:
- Red Arena wants two Cookies (Jeff). Letting Red fill the table from hand measured 45.8% of 2,000 against holding back, so Red keeps the hold-back rule for plays from hand and only replaces freely.
- One Cookie in Arena Green. With one Cookie and without the whole loop the bot wins 28% of 4,000 mirrors against its two-Cookie self. So decks that play Cookies out of the support area are left out of the one-Cookie replacement rule until the loop is built as one planned turn (end of turn: full-HP Green Tea Mousse out, Moon Rabbit in hand, Traps payable).
Still to build from the rulebook: the planned loop turn, replacing the last Cookie by the opponent's energy left, FLIP cards as Cookies only when tucked the same turn, heal FLIPs kept out of support in Refresh decks, Traps to drain the opponent, not attacking into a Cookie that will be tucked, Truffle as a second Stage, the one-line plans of the other decks.
Hard with these rules, 24 sample games a choice, against the published bot: 95 of 180 (52.8%, margin 7.3). Not worse; published 2026-12-06 22:15. Records studied so far: ids 3, 5, 6, 7, 13, 14, 15 (CookieRun). Not studied: Haikyu 4, 8, 9, 10, 16 and HORO-BEAT 11, 12.
A daily scheduled task ("TCGsimu bot daily study", 7:39 Manila time) studies new records and publishes what passes.

### Game 30: Choco Drizzle Cookie too early (2026-12-06 22:35)

Game 30 (Arena Green mirror, Jeff beat Expert, played a minute before the rulebook rules went live). The bot replaced a fainted Chamomile Cookie with Choco Drizzle Cookie from hand on turn 5 with Green Tea Mousse and Strawberry Crepe in hand, and again on turn 13. It also played Chamomile (FLIP, 1 HP) as a second Cookie on turn 2 and skipped Truffle's skill.
- `bigLate` 1 (on): a LV.3 does not take a fainted Cookie's place while a LV.2 or lower Cookie is in hand and my break area is under LV.6. Against the bot of 22:15 (`@pub`, the frozen copy was replaced): all decks 49.5% of 8,000 (margin 1.1). Mirrors of 2,000 (margin 2.2): Blue 47.5, Green 46.1, Yellow 52.5, Black Arena 49.4, Black DEC 49.1, Purple Arena 46.1, Purple 49.4, Red 54.4. Costs a little in bot against bot (Green most); in on Jeff's rule, since he sees the mistake in real games.
- `flipStrict` (off): a FLIP card next to a Cookie only when it can be tucked the same turn or the opponent is at LV.8 or more. All decks 49.2%; Black DEC 43.8% (it uses FLIP bodies as material). Clear loss there, so it stays the softer `flipBody` weight for now. To do: make it strict except for decks that pay with Cookies.

### New baseline: shadowing Jeff (2026-12-06 22:50)

Jeff: bot against bot is not a good baseline any more, because both bots play badly. Shadow the player instead.
`shadow.ts` + `shadow-sum.py`: at every choice Jeff made in a recorded game, the Normal bot is asked what it would do in that exact position with the same cards. The score is the share of choices where it does the same. 8 games (3 Arena Blue; 5, 6, 7, 13, 14, 15, 30 Arena Green), 714 choices. Records replay only on their own engine: 3, 5-7 on c88b382, 13 on a588349, 14-15 on 9e83a24, 30 on f5e6b39 or later, each with the current ai.ts and search.ts copied in.
- Bot published at 22:35: 365 of 714 = 51.1%. By kind (Green games): replace 16%, support 22%, take 38%, main 39%, optional 43%, discard 60%, trap 62%, flip 71%, target 84%.
- With the loop habits switched on and two new ones: 464 of 714 = 65.0%. Replace 94%, main 57%, optional 67%, take 49%, support 34%. Arena Blue game alone: 59.5% to 64.6%.
New habits found from the differences (`loopWork`): the Stadium (or any effect that brings a Cookie in) is used next to another Cookie only when the Cookie it brings can attack this turn (Jeff ended his turn 17 times where the bot brought one out to stand there); an Extra Deck Cookie comes out next to another only when it can attack and a Cookie whose attack moves it to the support area can still attack too, or the opponent is at LV.7 or more (the bot played Apple Faerie 30 times where Jeff did not). `bounceBack` now counts only a Cookie that tucks (Moon Rabbit) in the support area.
Now on: loopHold 30, loopHand 1, loopWork 1, enginePlay 1, takeSmall 12, takeHit 8, tuckSwap 6, tuckLoop 4, bounceBack 0.2, loopTrap 3, supFrom 3.
Bot against the bot of 22:35, for the record only: all decks 46.0% of 8,000; mirrors of 2,000: Blue 42.3, Green 29.4, Yellow 50.0, Black Arena 48.5, Black DEC 49.4, Purple Arena 47.8, Red 52.6, Purple 49.0. Published anyway on Jeff's call that the player is the baseline.
Biggest differences left: draw FLIP used with a full hand (7), Stadium brings Choco Drizzle where the bot brings Green Tea Mousse (6) and the other way round, Moon Rabbit's On Play skipped (5), Moon Rabbit played where Jeff ends the turn or uses the Stadium first (10), support choice (Green Tea Mousse first: 34% same), Cookie Windmill's extra cost (4), Truffle's skill (3).

### The effect box is finished first (2026-12-06 23:00)

Jeff's ruling: Truffle Cookie alone in the battle area uses its skill (place itself in the trash, draw, play an Arena Cookie from the support area). The engine stopped the play from the support area because the battle area was empty (the official FAQ line "with no Cookie in the battle area a Cookie can only be played from the hand") and asked for a Cookie from hand first. Ruling: an effect is finished as written; the only times it is not are a Refresh and placing Cookies in the break area. So the FAQ line now applies only when the battle area was already empty before the effect began (`Ctx.began`, set in `use()`). The replacement from hand is offered afterwards, as a choice. Card check added (133).

### Two Cookies early (2026-12-06 23:15)

Jeff: the bot keeps putting two Cookies down early when one of them is useless.
- A slip of mine in the Normal habits: with the Stadium ready, a Cookie from hand scored 5 instead of below "End turn", so it was played on turn 1 next to the first Cookie. Now -1.
- Hard and Expert overruled the habits with their sample games. `doubtBad` is now on and also covers the replacement choice: a move the habits reject (a Cookie with nothing to do, a Cookie in a fainted one's place when the habits would leave it empty) is taken only when the sample games show it clearly ahead.
`two-count.ts` (Hard, 24 sample games, Arena Green mirror, its own turns up to turn 8): two Cookies at the end of the turn 23 of 24 before, 7 of 24 now.

### Wasted Stage use, Strawberry Crepe's skill, one command for the shadow score (2026-12-06 23:30)

Jeff: the bot uses the Stage with no free place, and plays Strawberry Crepe early without using its skill. His Arena Green games are the baseline for Arena Green.
- `wasted()`: an effect that only brings a Cookie into the battle area, used with both places full, is strictly dominated. Hard and Expert never take it, whatever the sample games say (the Normal habits already scored it below "End turn").
- `swapSup` 4: a skill that trashes a support card and puts a new one there (Strawberry Crepe Cookie: also draws 1) is a swap, not a loss. Used while the support area has 4 cards or fewer, as Jeff does in the early turns.
- `bash tools/cookierun/shadow-all.sh [--w=...] [full]` runs the shadow test over every record on the right engine (it makes the worktrees itself; new records are added to MAP in the script).
Shadow score now: 483 of 714 = 67.6% (main 69%, replace 93%, target 82%, flip 72%, optional 63%, trap 62%, discard 59%, take 49%, support 33%). Weakest: which card goes to the support area.

### Card data check: the official English text is wrong for some cards (2026-12-06 23:50)

Jeff: Chamomile Cookie (BS12-042) attacked for 3 with a cost of 3 Green. The printed card says <G> Chamomile Breeze 1.
Cause: the official English card list (cookierunbraverse.com /data/json/cardList_en.json), which our card data was taken from, is itself wrong in two places. Checked against the printed card pictures.
- BS12-038 to BS12-044: the attack line of each card was the next card's (Chamomile had Coffee Candy's). Fixed from the pictures: Greenbell <GN> Vento Marcato 2, Melon Soda <NNN> Soda Splash Party 4, Baguette <GGN> Troubleshooting 3, Basil Pesto <N> Ultimate Culinary Treat 1, Chamomile <G> Chamomile Breeze 1, Coffee Candy <GGG> Luggage Carrying 3, Herb Teapot <GG> Sprinkle Water 2.
- BS6: the attack damage of 52 cards was wrong (Crowberry LV.1 hit for 4, Croissant LV.3 for 2). The Korean official list (cardList_ko.json) has the right numbers; six pictures were checked and agree with it. All 52 corrected (64 entries with alternate arts).
How it was found: every card's attack cost, damage, level and HP compared between the English and the Korean official lists (1,146 cards in both: BS1-BS9, ST1-ST10, part of P). `tools/cookierun/sig.ts` prints the same values as the game uses them.
NOT covered by a second source: BS10, BS11, BS12 (apart from 038-044), ST11 and most promos: the Korean list does not have them. BS12 and ST11 carry a Chinese copy of the text inside the English entry; the card names in it line up everywhere except 038-049. Three promos differ in cost colour between the lists and were left as they are (P-015 RRR or RRRR, P-076 NN or RR, P-089 GGNN or GGGG): to check on the printed cards.
Only attack cost, damage, level and HP were compared. Effect texts were not.
Old records keep replaying on their own commit (shadow-all.sh pins game 30 to f5e6b39 now).

### 2026-12-06 23:45: start with a FLIP card before a LV.3; an open item on overcommitting

Jeff, from a game against the Arena Green bot ("getting better but not yet there"):
- The bot started with Mystic Flour Cookie (LV.3) on turn 1. He would start with a FLIP card: less commitment, and it can be tucked later. `startBig` 6 -> 40 (a LV.3 is the last choice to start with), and with no Cookie left the FLIP card with the most HP replaces before a LV.3 early in the game. Shadow score unchanged (483 of 714).
- OPEN, for the next study: the bot overcommitted to a faint and ended with a LV.1 at 1 HP on the table and 7 cards in its deck, so the Refresh plus that faint came to exactly LV.10. It needs to count its own exposure before going all in: my break level + the levels of my Cookies the opponent can faint next turn + the Refresh if the deck runs out. Find that game in the records (played about 23:20, id above 30) and turn the position into a bot-test.
HORO-BEAT table: cards offered from the trash (picking a Waza with a skill) could sit below the edge of the screen. The bottom bar now scrolls itself into view when they appear and the row of cards wraps. Not reproduced in a live game here.

### Daily study, 2026-12-07: game 44 (Arena Green mirror, Jeff beat Expert, LV.11 to LV.3)

New records above id 30: 140, of which one is CookieRun (id 44, played 2026-12-06 23:23 Manila time). The rest are Haikyu (87) and HORO-BEAT (52) and are not studied here. Saved as `records/2026-12-07.json`. Game 44 replays the same on 700348e, 6ce4576 and main; it is pinned to 6ce4576 (live when it was played) in shadow-all.sh. Records studied so far: 3, 5, 6, 7, 13, 14, 15, 30, 44.

Shadow score (Normal habits against Jeff's own choices, 9 games):
- Before: 546 of 808 = 67.6% (the 8 old games 483 of 714 as noted above, game 44 alone 63 of 94). By kind: main 68, target 82, support 30, discard 63, optional 64, replace 94, trap 60, flip 68, take 51.
- After: 593 of 808 = 73.4%. By kind: main 74, target 82, support 42, discard 63, optional 79, replace 94, trap 60, flip 82, take 67. No kind went down.

What was learned (all behind weights in `W`, written for any deck, none tied to a card name):
- `flipIdle`: a FLIP whose condition is not met does nothing and is skipped (Plantain Cookie with more than 5 cards in hand: Jeff skips 12 of 16; the 4 where he pressed Use did nothing either).
- `supOne` (which card goes to the support area): one LV.3 that is played from the support area is enough there (Choco Drizzle Cookie: 7 of 13 with none waiting, 0 of 13 with one waiting) and it is not the first card placed; a smaller one of those (Green Tea Mousse) goes there while none is waiting or with a second copy in hand, otherwise the last copy stays in hand; a spare Stage stays in hand as the card to discard.
- `takeWork`: next to one of my Cookies, a Cookie is brought out of the support area only when it has work this turn: an attack it can pay for, an effect that faints a Cookie, or it relieves a Cookie that has fewer HP than it brings. Otherwise "None" (Jeff 4 of 4). The same test now decides whether the Stage is used at all.
- `takeKill`: the Cookie whose effect faints one of theirs as it comes in is the one to bring (rulebook: Choco Drizzle when its 2 damage finishes a Cookie), unless a smaller Cookie waiting there can make a faint with its own attack this turn (Jeff then brings the small one, 5 of 7). A LV.3 comes out for the faint only late (the faint takes them to LV.6 or more).
- `trashBack`: "a Cookie from the trash into the support area" had no value in the code at all, so Cookie Windmill's extra cost and Mint Choco Cookie's skill were never used. Now worth a support card when a Cookie that does something when played from the support area is in the trash (Jeff pays 4 of 4), and that Cookie is the one taken, biggest first.
- `legStage`: a Cookie whose skill trashes itself to bring one out of the support area (Truffle Cookie, "another Stage" in the rulebook) is a swap, not a loss; it comes down from hand next to a Cookie when the skill can be used at once and a waiting Cookie has work. First version priced every "place this Cookie in the trash" cost low and cost Black Arena 9 points in the lab; now only when the effect brings a Cookie in.
- `saveFirst`: a small Cookie that has lost 2 or more HP and cannot pay for its attack on top of the move is moved to safety instead of attacking (Moon Rabbit Cookie first, Ancient Healer's Gaze, or the Stage bringing out a Cookie that takes its place and attacks: Jeff 6 of 6). A Cookie that moves another to the support area is played for a hurt Cookie only, never for a full-HP one (Jeff 0 of 7).
- `expose` 10 (the open item of 23:45): with 10 or fewer cards in my deck the Refresh is coming, so my break area counts as higher by the smallest Cookie in my trash when the bot weighs putting a Cookie down. bot-test.ts has the position (game 44, turn 16, the bot at LV.8 used the Stage to bring out Plantain Cookie, LV.1 with 1 HP, for 1 damage): Normal now ends the turn. For the record: in the game itself the Refresh did not happen. The bot lost because Choco Drizzle Cookie (LV.3), put down at LV.8, fainted together with Plantain to Mystic Flour Cookie's skill. At LV.8 every Cookie above LV.1 that faints loses the game; that part is still open.

Tried and taken out again:
- Skipping Green Tea Mousse Cookie's "return a card, 1 damage" when a Moon Rabbit Cookie is already in hand: fixed 5 choices, broke 10.
- Bringing out a Cookie early just because it adds a support card as it comes in: broke 8 "End turn" choices.

Safety checks: rules-test, cards-test (133), bot-test (4), tsc, build all pass. Lab, Normal new against the bot on main, 8,000 games: 51.0% (margin 1.1). With each deck (new / the old bot in the same seat): Arena Blue 43 / 43, Arena Green 31 / 21, Arena Yellow 52 / 51, Black Arena 29 / 31, Black DEC 54 / 56, Purple Arena 62 / 63, Purple 52 / 53, Red Arena 84 / 84. Hard (24 sample games) against Normal: 66 of 96, so the levels still stand in order.
`ai-2026-12-06c.ts` (`@pub` in lab.ts) is now the frozen copy of this bot.

Biggest differences left: Stage used where Jeff ends the turn (6), Green Tea Mousse's "return a card" skipped by Jeff (6), Strawberry Crepe's skill before the Stage is placed (4), Mystic Flour Cookie's skill instead of its attack (4), Traps Jeff holds back on a first small hit (7), which FLIP card goes to the support area (he keeps Shine Muscat Cookie in hand), Apple Faerie timing (5). Still open from the rulebook: holding energy for a Trap instead of a 1-damage attack, the last Cookie at LV.8 or more.

### Jeff's answers, and Haikyu and HORO-BEAT studied the same way (2026-12-07, later)

Jeff answered the three questions of the morning study (now in RULEBOOK.md):
- Last Cookie at LV.8 or LV.9: the big body. `lastBig` 1: with no Cookie left and my break area at LV.8 or more, the Cookie with the most HP comes down. No recorded choice was in that spot, so the shadow score does not move.
- Green Tea Mousse's "return a card, 1 damage": skipped when the 1 damage will not faint the Cookie. `chipSkip` 1, as a general rule: an extra cost paid only for damage is skipped when that damage faints nothing. His own records show he still pays 16 of 22 times with Moon Rabbit Cookie in the support area (it comes back to hand for the loop), and the rule as worded cost 10 matching choices there, so the rule does not apply when the cost takes back a Cookie worth playing again.
- Shine Muscat Cookie (3 HP, hits for 3) is a body for dire turns. `flipBig` 3: a FLIP card with 3 HP and an attack of 3 or more is not put in the support area. Applied to discards too it broke 6 choices (he often discards it), so it is for the support choice only.
CookieRun shadow score: 593 to 596 of 808 (73.8%). Lab against the bot of this morning, 8,000 games: 49.3% (margin 1.1), no deck down more than 4 points (Purple Arena 58, Arena Yellow 49).

Jeff then asked to study Haikyu and HORO-BEAT the same way. New: `tools/bot-lab/shadow.ts` (the shadow test for both games) and `tools/bot-lab/records/` (his recorded games, ids 4 to 170: 91 Haikyu, 66 HORO-BEAT; the two online Haikyu games against another player are left out). All of them replay on main with the same winner, so no worktrees are needed yet. Only games he won are scored; HORO-BEAT Ena payments are left out (he picks the cards by hand, the bot pays automatically).
- Haikyu, 59 won games: 2,122 to 2,174 of 3,162 choices (67.1% to 68.8%). Learned: a block that needs 2 or 3 blockers is not made, he receives (21 of 26); a skill that costs a card from hand is used whatever the hand size (39 of 46 with 1 to 3 cards; the bot waited for 4); Events are played in the Receive Phase too; no cards kept back in free steps (`freeKeep` 2 to 0). Normal new against old: 53.2% of 4,000.
- HORO-BEAT, 23 won games: 378 to 400 of 732 choices (51.6% to 54.6%). Learned: pass on a tied line (18 of 22: both Horobeats are damaged and nobody takes damage); keep charging Ena past 6 (`chargeTo`/`chargeMax` 6 and 9 to 12); use a Waza an effect offers for free. Ending the Summon Phase with Ena kept once three Horobeats are out matched him 3 more times but lost 2.7 points of 6,000 Normal games, so it was left out. Normal new against old: 48.1% of 4,000 with that included, about even without it.
- Checks: `npm run bot:check` (no taught mistake came back), tutorials unchanged (they and Easy use the frozen first numbers, where every new habit is 0), Hard still beats Normal (HORO-BEAT 80%, Haikyu 58% at 24 sample games over 60 games).
- Biggest differences left. Haikyu: which cards go back in the mulligan (137 of 193 different), which character receives or attacks (card by card), Guts payment. HORO-BEAT: which card is charged (35% same; he charges singles and big cards, the bot duplicates), which Horobeat is summoned (44%), Waza used on lines already won (20).

### Jeff's levels, "every move matters", and Hard/Expert follow the rules (2026-12-07, evening)

Jeff's levels, for every game: Beginner is simply a beginner. Easy plays defensively and stalls, going on offense only when no defense is available. Normal plays by the rules. Hard thinks plus the rules and still wins most games against the player. Expert beats the player at least 50% of the time.
Jeff: "Every move matters, not just the outcome. Judge by play, not per game. Holding back resources is a valid play." His example: the bot places replacement Cookies almost every time, and plays FLIP cards that do not attack or do anything.
The daily scheduled task now studies all three games with these definitions, and measures Hard and Expert, not only Normal.

What the records showed: in Jeff's CookieRun games the CPU (old Hard/Expert) put a replacement down 30 of 36 times with a Cookie still out. Today's Normal holds all 36, but today's Hard put one down 12 times and Expert 14 times. Their sample games overruled the rules (a rule break was only "doubted"). Shadow score for Hard: 522 of 808 (64.6%), well below Normal (596).
Changes (CookieRun, `W` in src/sim/cr/ai.ts):
- `obey` 1: Hard and Expert do not think about a move the rules reject (a replacement the habits would leave empty, a Cookie or FLIP card from hand with nothing to do, an effect that does nothing).
- `trustRules` 1: the rules' own choice stands unless the sample games show another clearly ahead of it (all games: also `trustRules` in WEIGHTS of src/sim/ai.ts and src/sim/hq/ai.ts).
- `hkSupport`, `hkDiscard`, `hkDraw`, `hkTake`, `hkTarget`, `hkTrap`, `hkOptional`, `hkFlip` 1: those choices are settled by the rules for Hard and Expert; on every one of them the rules matched Jeff as well as or better than the sample games.
- `flipStrict` 1 (was 0): a FLIP card comes down next to a Cookie only when it can be moved to the support area the same turn or the opponent is at LV.8 or more. Decks that pay for Special Plays with their own Cookies (Black DEC) are left out, which was why it was off.
Measured: CookieRun Hard 522 to 597 of 808 (73.9%), Expert 595 (73.6%), Normal 596 (73.8%). At the CPU's 36 replacement spots Normal, Hard and Expert now all hold 36 of 36. bot-test.ts has two of those spots (game 3) for Normal, Hard and Expert.
HORO-BEAT Hard: 404 to 407 of 732. Haikyu Hard (first 20 won games): 601 to 649 of 962 (Normal 671).
Safety: Hard still beats Normal (24 sample games): CookieRun 62 of 96, HORO-BEAT 73%, Haikyu 65% of 60. CookieRun Normal against the frozen copy, 8,000 games: 49.3%. bot:check, rules-test, cards-test, bot-test, tsc, build pass.

Expert against Jeff in all recorded games so far: HORO-BEAT 40 of 60 (67%), Haikyu 24 of 64 (38%), CookieRun 0 of 11. Haikyu and CookieRun Expert are below his 50% target.
Not done yet: Easy as a defensive staller. The tutorials use the Easy bot as the opponent and must not change, so Jeff was asked first whether the tutorials should keep the old Easy.

### Review page: Jeff and the bot go through recorded games together (2026-12-07)

Jeff asked for a sandbox of the recorded games where the bot gives its move with its reasoning, and he answers yes or no with his own move and reason.
- `/review` on the site (review.html, src/review/). Site owner only (the admin account; the API checks it). Pick a game (CookieRun, Haikyu, HORO-BEAT), pick a recorded game, and go through it choice by choice: "My choices" or "CPU's choices", and by default only the choices where the rules pick differently from what was played.
- At each choice: the position with every card open, the options, the bot's move (Expert), the rule that decided it (the rule's own comment in ai.ts: every return in the CookieRun `score()` and the HORO-BEAT and Haikyu `habit()` now reports its rule through `say()`, without changing any choice), Expert's sample games (how often each move won), and every option's score by the rules (CookieRun).
- Jeff's answer (Yes or No, his move, his reason) is saved in takaradecks_reports with a note starting "[review]" and the details in the match column: { record, step, seat, kind, question, options, recorded, bot: { level, pick, rules, rulesWhy, stats }, agree, jeff, reason, mode }. Reading them: `GET /api/report?reviews=<game>` (admin) or SQL on the table.
- Games played on an older engine replay only as far as they still fit (the page says so). The daily study should read the [review] rows first: Jeff's own reasons are the best source for new rules.
- Search can now hand back its numbers (`Effort.stats`), used only by the review page.

### P-104 really fixed, and card pictures on the review page (2026-12-07, night)

Jeff: "the bug for P-104 is still there." It was. Every printing of a card played by the text of the FIRST card with its number, and the official list gives P-104 to two different cards: Buttercup Cookie (p-104) and Green Tea Mousse Cookie (p-104-1, p-104-3). So Green Tea Mousse played by Buttercup's text, "other than [Buttercup Cookie]", and could still move itself; the fix of 2026-12-06 (a card number in brackets) never reached it. The card test checked a hand-made filter instead of the card's text, so it passed anyway.
- engine.ts: a card is now its number AND its name; of its printings, the first whose text the simulator can read is used. The same problem is gone for P-103 (Choco Drizzle, shared with Blossom), P-105 (Pudding a la Mode, shared with Bubbles) and BS12-021 (a Greenbell print carrying Mango's text in the official list; it still reads Mango's text, the list has nothing else for it).
- cards-test: the P-104 check now reads the card's own text and fails without the fix (134 card tests).
- Game 44 (played with the old reading) replays on main only up to choice 114, where "None" moved from third to second option. bot-test maps that one answer; shadow-all.sh already replays game 44 on its own commit.
- Checks: soak 1,200 random matches with no error, lab Normal against the frozen copy 50.0% of 8,000, rules-test, cards-test, bot-test, bot:check, tsc, build.
Review page: the board is drawn with small card pictures (HP, power, used/rested and area badges; full name and stats on hover), option pictures next to each choice, and the layout fits one screen at 1366x860. CookieRun pictures come from cookierunbraverse.com like on the play table; a picture that fails shows the card's name instead.
The daily scheduled task's prompt now tells it to read Jeff's [review] rows first.

### Daily study, 2026-12-07 (run of 07:40, finished about 10:40): games 171 to 178, and Jeff's first answers on the review page

This run started before the three publishes above (#70, #71, #72) and was rebuilt on top of them. Where it had found the same thing as #70 (Hard and Expert overruling the rules), main's way of doing it was kept and only what was new was added. Every number below is measured on main as of #72.

New records above id 170, saved in `tools/cookierun/records/2026-12-07b.json`, `tools/bot-lab/records/haikyu-2026-12-07.json` and `tools/bot-lab/records/horobeat-2026-12-07.json`:
- CookieRun 171 (Jeff beat Expert, LV.12 to LV.9; row 173 is the same game saved twice), 176 (Jeff beat Expert, LV.10 to LV.0) and 178 (Expert beat Jeff, LV.10 to LV.9: its first win against him). All Arena Green mirrors. Engine: 171 on 4a09102, 176 on 146d52d, 178 on 146d62b (pinned in shadow-all.sh; 171 replays on today's engine only up to answer 172 because of the P-104 fix).
- Haikyu 172 (Jeff beat Expert). HORO-BEAT 174, 175 (Normal beat Jeff) and 177 (Jeff beat Normal). They replay on main.
- Records studied so far: CookieRun 3, 5, 6, 7, 13, 14, 15, 30, 44, 171, 176, 178. Haikyu and HORO-BEAT: ids 4 to 177.
- Jeff's [review] rows 179 to 219 (game 178: his own choices up to the end of the game, and the CPU's first choices): read first, as his own reasons. They are in RULEBOOK.md in his words.
- Not studied yet, for the next run: HORO-BEAT records 220 and 221 (Expert beat Jeff twice) and any review row above 219.

Tools added: `--noclock` on both shadow tests and shadow-all.sh (Hard and Expert get their full 300 and 600 sample games with no time limit, so a run repeats and does not depend on how busy the machine is; all Hard and Expert numbers here use it). `tools/cookierun/idle.ts` (`bash tools/cookierun/shadow-all.sh idle`): every Cookie the CPU put next to another one and whether it did anything that turn. `tools/bot-lab/cpu-moves.ts`: the CPU's taught mistakes in the recorded Haikyu and HORO-BEAT games per level, with its win rate. shadow-all.sh leaves out the games Jeff lost (`LOST`) and keeps one output folder per level.

Shadow score, same choice as Jeff in his recorded wins, before (main at #72) and after:

| | Normal | Hard | Expert |
|---|---|---|---|
| CookieRun, 11 games, 979 choices | 720 to 756 (73.5% to 77.2%) | 713 to 756 (72.8% to 77.2%) | 710 to 757 (72.5% to 77.3%) |
| Haikyu, 60 games, 3,211 choices | 2,210 to 2,245 (68.8% to 69.9%) | 2,175 to 2,211 (67.7% to 68.9%) | 2,182 to 2,206 (68.0% to 68.7%) |
| HORO-BEAT, 24 games, 767 choices | 421 to 430 (54.9% to 56.1%) | 422 to 444 (55.0% to 57.9%) | 433 to 453 (56.5% to 59.1%) |

By kind. CookieRun Normal: main 210 to 224, target 88 to 103, support 46 to 49, trap 41 to 43, take 35 to 36, flip 42 to 43, the rest the same. CookieRun Hard: main 202 to 222, target 88 to 103, support 46 to 49, trap 41 to 43, take 35 to 37, flip 42 to 43. Expert: main 200 to 223, target 88 to 103, replace 70 to 71, take 35 to 37. Haikyu Normal: free 285 to 307, start 202 to 215. Hard: enter 783 to 788, start 187 to 215, free 285 to 287, confirm 257 to 259, pick 460 to 459. Expert: start 182 to 215, enter 797 to 791, free 286 to 281, pick 457 to 458 (the two drops are about half a point and one point of their kind). HORO-BEAT Normal: charge 50 to 59. Hard: main 104 to 117, battle 164 to 168, charge 48 to 51, pick 35 to 37. Expert: main 113 to 123, charge 45 to 52, pick 37 to 39.
The new games before any change: CookieRun 171 Normal 68 of 99, Hard 68, Expert 70; 176 Normal 56 of 72, Hard 57, Expert 57. Haikyu 172 Normal 36 of 49, Hard 38, Expert 40. HORO-BEAT 177 Normal 21 of 35, Hard 22, Expert 21.

How the CPU itself played (every move matters):
- CookieRun, the 10 games before #70 (all Expert, all won by Jeff): the CPU put a Cookie next to another one 48 times and 34 of those did nothing that turn (25 of 29 replacements in Jeff's turn, 8 of 14 plays from hand, 1 of 5 replacements in its own turn). The rules already chose something else in all 34; the thinking put them down. Game 171: Sting Durian Cookie played on turn 7 with no attack (fainted next turn); a fainted Cookie replaced at once on turns 8, 14 and 16; on turn 18 the two LV.3 Cookies standing there fainted together to Mystic Flour Cookie's skill, LV.6 to LV.12.
- After #70: game 176, no second Cookie at all (and it lost LV.0 to LV.10); game 178, two second Cookies and both worked (Moon Rabbit Cookie, Apple Faerie Cookie), and Expert won. So the fix of this morning holds in real games: 0 idle Cookies of 2.
- Expert against Jeff so far: CookieRun 1 of 12, Haikyu 24 of 64 (38%), HORO-BEAT 40 of 60 (67%). HORO-BEAT Normal has now beaten him 5 times of 9. Jeff's goal for Expert is 50% or more: Haikyu and CookieRun are below it.
- Haikyu Expert's taught mistakes: received 3 of 26 times when one blocker was enough. HORO-BEAT Expert: 4 in 1,824 choices.

What was learned and switched on. CookieRun (`W`), from Jeff's review answers on game 178 (each in his words in RULEBOOK.md):
- `trapAtt`: a Trap that makes a Cookie deal less attack damage is aimed at the Cookie that attacks ("most of the time you trap the one that attacks"). The biggest single gain: targets 88 to 103 of 108 in his recorded wins.
- `trapWaste`: a Trap is not spent on a 1 damage hit the Cookie lives through, nor when it would take off more than the hit deals ("a waste to -2 a 1 damage attack, I would rather save it for a potential bigger attack"; in his records he does nothing on a 1 damage hit 13 times of 14).
- `weakHit`: an attack that costs 2 or more energy for 1 damage with no Then effect and no faint is the last thing to do, and not done at all when it would leave a Trap in hand unpayable ("usually 2 support for 1 damage with no Then effects is a bad move").
- `mullFlip` 3: redraw with three or more FLIP cards, one Cookie or none, or no opening Cookie (a LV.1 or LV.2 that is not a FLIP card). "Too many FLIPs with 3 in hand and no good starting Cookie."
- `skillPlay`: a Cookie whose skill draws a card and can be used at once comes down next to another one while the support area is still small ("Crepe for draw").
- `drawFirst`: a skill that draws goes before the attacks and before the Stage is placed ("drawing with Crepe first is important, then we can attack if that is the best move after"; in his recorded wins: Crepe's skill before the Stadium 5 of 5).
- `safeFirst`: a Cookie down to its last HP card that can take itself off the table to bring another out does that before the other attacks ("Truffle was at 1 HP and will die next turn for sure, so I tucked it in first").
- `flipNeed`: a FLIP that only heals, for a discard, is not spent on a Cookie that takes itself off the table with its own skill when it lives through the turn without it. The first version skipped that FLIP for any Cookie not in danger and broke 7 of his recorded choices (he uses it 19 times of 22 for his other Cookies), so it is kept to the case he described.
- `extraWork`: an Extra Deck Cookie that cannot pay for its attack this turn is not played, late in the game either ("What will Apple Faerie do? Nothing, just sit there with only 1 support left").
- Support area: `bigHand` 6 (in a deck that plays Cookies out of the support area a LV.3 that does nothing from there stays in hand: "Mystic Flour is one of the best game enders so we keep"; in his records Mystic Flour Cookie and Wind Archer Cookie went to support 2 times of 60, the bot did it 9 times), `dupSup` 0.5 (a card he holds two or more of goes first: "I already have 2 Strawberry Crepe in hand"), `lateTrap` 0.5 (between Traps, the one whose extra effect needs a big support area: "Beautiful Harmony comes into play at 7 support").
- `supRace`: Green Tea Mousse Cookie's "return a card, 1 damage" is skipped when it would leave him with fewer support cards than the opponent ("I do not want to be behind in support"). Skipping it whenever it only leaves him level, as in game 178, broke 4 of his recorded choices, so it stops at "behind"; the two spots of game 178 are still answered with Pay.
bot-test.ts has 11 of those positions. Not matched yet from his answers: those two Pay spots, the extra Divine Light Crystal as support over Strawberry Crepe Cookie, Moon Rabbit Cookie from hand instead of the Stadium ("1 damage for 1 support, and my board stays at 1 Cookie"), Sting Durian Cookie as the last Cookie when the opponent has no active support, Ancient Healer's Gaze as support late, the second printing of Green Tea Mousse as support.
From the records:
- `trapHold`: a second Cookie is brought out for its attack only when a Trap in hand can still be paid for afterwards, or the attack makes a faint (with one Cookie out that has attacked, a Trap in hand and 3 or fewer ready support cards Jeff ends the turn 5 times of 6).
- `legFix`: a bug. The test for "a Cookie whose skill trashes itself to bring one out of the support area" (Truffle Cookie, "another Stage" in the rulebook) looked for the words in the card's data with a pattern that could not cross the Cookie filter in between, so it never matched and the `legStage` rule of this morning was asleep. It matches now.
- Hard and Expert: `ruleTop` 2 (they think only about the two choices the rules rate highest, ties included), and "which Cookie to bring out" is thought about again (`hkTake` 0: 37 of 53 against 36 by the rules alone). Targets stay with the rules (`hkTarget` 1: 103 of 108 since "trap the one that attacks"; with thinking 100).
Haikyu (`WEIGHTS`): `shortRecv` (with no single blocker that stops the ball he receives even with the receive short, 170 of 184), `handAtk` (a skill used from the hand in the Attack Phase, 23 of 27), `ruleStart` (block or receive is settled by the rules for Hard and Expert: even with `trustRules` Hard blocked where he receives). The taught rule `receive-when-must-block` now only counts a block ONE blocker makes: when the certain block needs two or three blockers Jeff receives 16 of 20 times, so it is not a move that is never right. Saved positions refreshed.
HORO-BEAT: `keepWaza` 2.4 to 2 (a Waza is charged before a Horobeat that can be played now: Jeff charges a single Waza 26 times of 139, the bot 7).

Tried and taken out: the harder hitter brought out before a 1-damage attack when the energy does not stretch to both (no choice changed). Haikyu weights atEnter, atW, stAt, rcAt, rcOver, blockCards, svKeep and HORO-BEAT twin, twinWaza, wazaGlut, soonNow, soonNext, soonLate, keepPower, opensColor: nothing gained.

Safety checks (bot against bot, only to see that nothing collapses): rules-test, cards-test (134), bot-test (all positions, with game 171's four and game 178's eleven), `npm run bot:check`, tsc and the build pass. CookieRun lab, Normal new against the frozen copy of main, 8,000 games: 54.8% (margin 1.1); Arena Blue 44, Arena Green 37, Arena Yellow 50, Black Arena 37, Black DEC 59, Purple Arena 67, Purple 57, Red Arena 87. Ladders, Normal new against the old numbers, 4,000 games each: HORO-BEAT 48.5%, Haikyu 50.4%. Hard against Normal: CookieRun (24 sample games) 58 of 96, Haikyu (48) 65.8% of 120, HORO-BEAT (48) 80% of 80.
`ai-2026-12-06c.ts` (`@pub` in lab.ts) is now the frozen copy of this bot.

Looked at and left open (no clean rule yet):
- CookieRun Traps (63%): on a hit of 2 or 3 that does not faint his Cookie Jeff sometimes uses a Trap and sometimes holds it for the next attack. Asked Jeff.
- CookieRun: the Stadium before Moon Rabbit Cookie's or Truffle Cookie's 1-damage attack (6), Mystic Flour Cookie's skill instead of its attack late (4), which card goes to the support area (53%).
- Haikyu: with one blocker enough he blocks 45 of 68 times (asked Jeff); Events held back (106 times the bot plays one where he continues: Spot On is mostly held until Atsumu Miya sets and Osamu Miya attacks; the Miya skills that cost 3 Guts are skipped on the first entry and used after Spot On brings the character back); which attacker enters (Tsutomu Goshiki over Hinata and Hyakuzawa, 19).
- HORO-BEAT: power added to a line already being won is 18 of 20 times on the line that is the Finishing Blow in the last round, and only in 18 of 68 such chances (he empties his hand at the end), so the taught rule stays. Which Horobeat is summoned (44 to 50%) and which card is charged (41%) are still mostly card by card. No review answers for HORO-BEAT or Haikyu yet.
- Easy as a defensive staller is still waiting for Jeff's answer about the tutorials (see above).

### Jeff's review answers on game 178, second pass (2026-12-07, evening)

New tool: `tools/bot-lab/review-score.ts` counts how many of his 35 usable review answers the bot agrees with. The review page now also sets "My move" to the bot's move when he presses Yes, so a Yes can never be saved with a different move by mistake.

Before this pass Normal matched 21 of 35 of his answers (Hard 20). Added on top of the daily study's rules, each kept only because it costs none of his recorded choices (shadow stays 756 of 979, 77.2%):
- `refreshLow`: on a Refresh the Cookie put in the break area is the lowest level ("almost always we just put a LV.1").
- `repKill`: with the opponent out of active support (no Traps, no heal FLIPs), the replacement whose attack faints one of theirs next turn comes down, with damage to spare and a cheap attack (Sting Durian Cookie over Strawberry Crepe Cookie).
- `takeTrap`: with a Trap in hand the Cookie whose effect faints a Cookie as it comes in is brought first, since that faint costs no attack energy (Choco Drizzle Cookie over Green Tea Mousse Cookie).
- `tuckKill`: Moon Rabbit Cookie comes down from hand when its own attack faints a Cookie after its On Play ("1 damage for 1 support to kill Choco Drizzle, keeping my board with just 1 Cookie"); the "comes after the attacks" wait now only counts attacks worth making, and a LV.1 is not tucked just because it is hurt.
- `supLate` 3: late (6 or more support cards) an Item like Ancient Healer's Gaze is a fine support card ("rarely played this late").

Now Normal matches 26 of 35, Hard 24. Tried and left out, because each one broke some of his recorded choices: a bigger push for the second copy in hand as support (`dupSup` 2.5: +1 review, -5 records), skipping any 1-damage attack while a Trap is in hand (-3 records, no review gained), keeping the only copy of a LV.3 in hand (nothing changed).
Open question for Jeff: `supLevel` 1 skips Green Tea Mousse Cookie's extra cost also when paying only leaves him level in support, as he said in game 178 (+2 review answers), but in his older recorded games he pays it in that spot (4 choices lost). It stays at 0 until he says which is right.

Safety checks: rules-test, cards-test (134), bot-test, `npm run bot:check`, tsc. CookieRun lab, Normal new against the frozen copy of main, 800 games: 53.4% (margin 3.5). `ai-2026-12-06c.ts` refreshed.

### The bot reads its deck's game plan, Arena Yellow first (2026-12-07, night)

Jeff: "the bot needs to first analyze what deck it is using, and then come up with a gameplan or find which gameplan fits better. Also read the cards. Let's try an example with Arena Yellow."

New: `src/sim/cr/plan.ts` reads a deck's cards (their compiled text, not the deck's name) before the game and names its plan: break-area engine, support-area loop, Special Play bodies, Blocker wall, all-out damage, or a fair fight. It lists the cards that fill the plan, its finishers, its heals and its Traps, in plain words. `tools/cookierun/plan.ts` prints it for the eight test decks; the review page shows it under each board. Arena Blue still reads as "fair fight": its plan ("tuck the LV.2 and attack several times in one turn") is not read from the cards yet.

Arena Yellow reads as a break-area engine: 28 of its cards get stronger with 4 or more [Arena] Cookies in its own break area. Before, the bot had 1.4 there at turn 6 on average and never used Clotted Cream Cookie's swap (0 of 3,970 chances). New rules, all only for a deck with such an engine:
- `yPick`: the Cookie placed in the break area as a cost is one the plan counts, one that does something when it lands (Espresso Cookie draws, Caramel Choux Cookie heals), otherwise the least useful LV.1.
- `ySwap`: Clotted Cream Cookie's "place a Cookie from hand, take a LV.1 back" is used with a LV.1, to get back Kouign-Amann Cookie (its On Play hits for 2) or to land Espresso or Caramel Choux.
- `yFill`: while short of the number, a LV.1 placed there is a step of the plan, not a loss (no change in win rate, kept because it is the plan).
- `yRefresh`: on a Refresh, a LV.1 the plan counts.
- Tried and left out: keeping the plan's Cookies in the break area instead of trimming them with Sugarfly Cookie (-1 point). Trimming is the sustain, and the plan now says so.
Arena Yellow against all eight decks (Normal against the published Normal, 12,000 games, same seeds): 46.2% to 49.1%. In the lab (16,000 games, all decks) Arena Yellow 44% to 47%, the rest unchanged.

Found while reading the cards: "Then, if X, select up to 1 Cookie. During this turn, that Cookie deals -1" gave the second -1 even without X (Valiant Victor's Salvation took 2 off one attack with fewer than 3 [Arena] Cookies in the break area). The sentence about "that Cookie" now goes inside its If (text.ts). 117 cards compile differently; in all of them the selection is inside the If, so the effect simply follows its own condition now. Card test added.

No recorded games of Jeff's with Arena Yellow exist yet, so this is judged by the card text and bot-against-bot games only. Shadow score unchanged: 756 of 979. Checks: rules-test, cards-test (135), bot-test, `npm run bot:check`, tsc, build. `shadow-all.sh` now copies plan.ts into the pinned worktrees. `ai-2026-12-06c.ts` refreshed.

### Each deck's plan chooses its lines, tested in mirror matches; the site shows the CPU's plan (2026-12-07, night)

Jeff: "First figure out what deck you are playing and what it wants to do. When testing your gameplay don't fight other decks, fight it in a mirror match to see which gameplay/combo/line is ideal. Some decks will be just stronger than your deck, so the best measuring stick is fighting the same deck with different gameplays/combos/lines. This should be a feature on the site: every time someone plays a bot, the bot reads the deck first and chooses the gameplay."

How it works now: when a game starts the CPU reads its deck (plan.ts) and plays with the lines of that plan (`PLAN_LINES` in ai.ts, on top of the general weights; in Hard and Expert's sample games each side plays its own plan's lines). The player can open "CPU plan" next to the game log to read it. It works for any deck, including decks players build, because it reads the card text.

New measuring tools: `mirror.ts` (one deck against itself, a line against another), `mirror-sweep.ts`, `mirror-check.sh`.

Sweep: 16 lines on each of the eight decks, 2,000 mirror games each (a line that changes nothing scores 48 to 51 there, depending on the deck). Confirmed with 6,000:
- Purple: replacing a fainted Cookie right away (`soloReplace` 0): 60.1%. Reading its cards found why: 13 of its cards use up its own small Cookies from the table (Forbidden Grimoire, Little Star, Starfruit Cookie, Stardust Cookie, Moonlight Cookie) and three Cookies do something when they go. New plan: "Sacrifice engine". Holding Cookies back in hand (`solo` 0) still loses (40.5%), so only the replacement changes.
- Purple Arena ("Blocker wall"): a LV.3 may take a fainted Cookie's place early (`bigLate` 0): 55.5%.
- Arena Blue ("Fair fight"): playing Cookies from hand even with a fair chance they faint (`riskPlay` 60): 53.0%.
- Black DEC ("Special Play bodies"): the same, 52.9%; Black Arena 50.1%, so it is kept for the whole plan.
- Arena Yellow ("Break-area engine"): its four rules of earlier tonight, in mirror: 52.1% of 8,000.
- Arena Green, Red Arena: no line beat the general weights. Holding Traps (`trapKeep` lower) and two Cookies on the table (`solo` 0) lose for almost every deck.
Check, each deck with its plan's lines against the same bot without them, 4,000 mirror games: Arena Blue 52.8, Arena Green 49.4, Arena Yellow 50.0 (its rules are not lines, see above), Black Arena 50.4, Black DEC 52.8, Purple Arena 55.9, Purple 60.1, Red Arena 49.6.

Jeff's recorded games are Arena Green mirrors, which have no lines, so the shadow score is unchanged (756 of 979). Review answers 26 of 35. rules-test, cards-test (135), bot-test, `npm run bot:check`, tsc, build pass. `ai-2026-12-06c.ts` refreshed.

### Arena Blue, card by card with Jeff (2026-12-07, late night)

Jeff: "do this a bit slowly, I'll guide you one deck at a time, starting with Arena Blue: analyze each card, tag what they do, then develop the lines, combos and game plan. No need for 4,000 mirror games, 100 is fine against each possible gameplay." His stages and rules are in RULEBOOK.md under Arena Blue.

The plan reader now has a "Tuck and reveal" plan (18 cards tuck one of my own Cookies to the bottom of my deck, 19 reveal the bottom card and take it back). Arena Blue reads as it; the `riskPlay` 60 line moved with it. Two regex fixes in plan.ts: a select with a filter ends in three closing braces, so Mozzarella Cookie, Cream Soda Cookie (tuck) and Starfruit Cookie (sacrifice) were not counted.

Engine: `bottomSeen` remembers the card each player last put on the bottom of their own deck or revealed there (both players saw it), so the bot knows when a bottom reveal is sure to hit.

Stages: late when either break area is LV.6 or more; otherwise early with 3 support cards or fewer, middle with 4 or 5, mid-late with 6 or more.

Lines (`blueLine` in ai.ts, only for a "Tuck and reveal" deck), each tested in Arena Blue mirror matches, 100 games as Jeff asked and 400 to be sure (one line on against off):
- `bTuck` (early and middle: my Cookie about to faint, a fresh LV.2 whose attack tucks it comes down, attacks and tucks it; the tuck after an attack only for a hurt Cookie early, for a hurt one or one that has attacked later; Cream Soda Cookie's skill only on a hurt Cookie): 63 of 100, 61.3% of 400. Kept.
- `bPlace` (Pudding à la Mode puts a LV.2 Arena Cookie on the bottom, a heal FLIP on top when hurt; Peppermint Cookie's FLIP puts a LV.2 Arena Cookie on the bottom): 59 of 100, 53.3% of 400. Kept.
- `bChain` (mid-late and late: after my Cookie has attacked, a second LV.2 attacks and tucks it, keeping a Trap's energy mid-late): 52 of 100; on top of the two above 53.5% of 400, 50.2% of 800. Kept: it is Jeff's line and costs nothing.
- `bBig` 13 (a LV.3 comes down from hand or the Extra Deck only when its attack ends the game, late when it faints anything, or on my last turn; never as a replacement before my break area is LV.8): 49.6% of 800 on top. Kept for the same reason. Putting Dark Choco Cookie in the support area as energy (bit 2) lost (46.4%), left out.
- `bReveal` (Perfect Ending Pose weighed by the chance the bottom card is a LV.2 Arena Cookie, worthless when the bottom is known not to be; a card paid for Cream Soda Cookie's reveal only when it is likely to hit; Stardust Cookie's attack when its reveal is sure): 50.4% of 800. Kept: it stops wasted Traps and discards.
- `bTrapMid` (the cheapest Trap first; Reversed Prophecy loses value when its draw would not work): 51 to 52%. Kept.
- `bTank` (early and middle, no attack that leaves the Trap in hand unpaid): 51 of 100, 47.5% of 400, 46.8% on top. Left out.
All kept lines together against none: 64 of 100, 60.3% of 800.

What changed in 100 Arena Blue mirror games: Dark Choco Cookie played on turn 1 or 2 in 38 games before, none now; LV.3 Cookies in the break area 35 to 5; tucks 134 to 403 (291 of them of a hurt Cookie, against 65 before); three attacks in one turn 7 to 42.

Shadow score 756 to 759 of 979 (game 3 is an Arena Blue mirror). bot-test game 3 turn 6 now accepts the tuck (Earl Grey Cookie comes down, attacks and tucks the 1-HP Raspberry Mousse Cookie), the line Jeff gave. Review answers 26 of 35. Lab against the published bot, 2,000 games: 53.0%, Arena Blue 59%. rules-test, cards-test, bot-test, `npm run bot:check`, tsc, build pass. `ai-2026-12-06c.ts` refreshed.

### Every deck planned by stage; lines tested in 100 mirror games each (2026-12-07, night)

Jeff: plan every deck the way Arena Blue and Arena Green were planned (each stage of the game, and the ideal break area), and test lines only in 100 mirror matches of the same deck. At 100 games one result can be off by about 10 wins, so a line is kept when it wins 54 or more, and kept at about 50 only when it is Jeff's own rule.

Arena Green (`greenLine`, "Support-area loop" plan). Stages by the support area: early under 5 (`gStart`), middle 5 or 6, mid-late 7 or more; late when either break area is LV.6 or more. Tested one by one against none (100 games), and against Jeff's recorded wins (759 of 979 before):
- `gTarget` (the Cookie brought out of support is Green Tea Mousse, P-104 first; Choco Drizzle only when its 2 damage faints a Cookie, or late as the end board): 65, Jeff 761. Kept.
- `gLate` (Mystic Flour's skill when its 2 HP strip faints a Cookie): 53, Jeff 763. Kept.
- `gBuild` (no Cookie out of the support area before 5 support cards unless it faints a Cookie or saves Truffle at 1 HP): 52, Jeff 759. Kept (Jeff's rule).
- `gOpen` (a high-HP LV.2 starts): 52, Jeff 757. Left out.
- `gFaerie` (Apple Faerie first in the turn): 26, Jeff 731. Left out.
- `gBreak` (Moon Rabbit never a replacement / Choco Drizzle replaces late): 53, Jeff 764 / 51, Jeff 758. Left out.
- Loop start at 4 or 6 support cards instead of 5: 51 / 57 of 100, Jeff 766 / 765. Kept at 5, Jeff's number.
The three kept together: 66 of 100, Jeff's moves 765 of 979.

The other decks (`planLine`), plans by Claude in Jeff's format, waiting for his corrections:
- Red Arena ("All-out damage"): `rAgain` (Strawberry Mochi, Limited Edition Record, Bacon Roll set a Cookie that has attacked active, and it attacks again) 55, `rBomb` (Giant Cherry Bomb only when its 3 damage faints) 55, both 54. Kept. `rTwo` (always two Cookies) 42, and only after the early stage 46: left out.
- Black DEC ("Special Play bodies"): `kDEC` (Dark Enchantress out by Special Play as soon as it can) 49, only with 4+ cards in their support 43: left out. `kSpecial` (Special Play whenever possible) 47 here, 54 in Black Arena; the two decks share the plan, so it is left out.
- Purple Arena ("Blocker wall"): `pBonbon` (Chocolate Bonbon trashes my hurt LV.2 or lower Cookie, not a healthy one) 56, `pMoon` (Moonlight Cookie when they have two Cookies out, trashing one) 53, both 55. Kept.
- Purple ("Sacrifice engine"): `uTrade` (Little Star and Starfruit only to trade my LV.1 for their LV.2) 49. Left out.
- Arena Yellow ("Break-area engine"): `yKouign` (Kouign-Amann for its 2 damage once the engine is on) 44. Left out.

Shadow score 759 to 765 of 979; review answers 26 of 35; rules-test, cards-test, bot-test, `npm run bot:check`, tsc, build pass. `ai-2026-12-06c.ts` refreshed.

### Arena Yellow, Red Arena, Black Arena, Black DEC: more stage lines (2026-12-07, night)

Jeff: "do the rest except for both Purples, they are still wrong" (both Purple plans wait for his guidance).

Black DEC now reads as its own plan, "Special Play boss" (a LV.3 paid for with its own Special Play Cookies: Dark Enchantress Cookie), apart from Black Arena's "Special Play bodies"; it keeps the same `riskPlay` 60 line.

100 mirror games per line. The same 100 games with nothing changed give Arena Yellow 44, Red Arena 47, Black Arena 53, Black DEC 47, so a line is judged against that, not against 50:
- `xOpen` (the highest-HP LV.1 or LV.2 starts): 44 / 47 / 53 / 47, exactly the no-change results: the bot already starts that way.
- Arena Yellow: `yExtra` (Clotted Cream from the Extra Deck with the engine on) 46, `yBig` (LV.3s late or to finish) 45; together with `xOpen` 47; on a second set of 100 games 42 against 50 with nothing changed. Left out.
- Red Arena: `rBacon` (Bacon Roll when a Cookie has attacked) 47, `rRuin` (Avatar of Ruin at once) 47: no move changed. Together 47; second set 50 against 49. Left out.
- Black Arena: `kStage` (Stage early) 53, `kMush` (Poison Mushroom at once) 52, `kSpecial` 54; together 55; second set 49 against 52. Left out.
- Black DEC: `kDEC` 49, `kAwaken` 47, `kStage` 46; together 48; second set 46 against 45. Left out.
None of these clearly beats the bot as it is: they mostly write down what it already does. The big gains came where Jeff's own stage guidance changed a habit (Arena Blue: tuck the hurt Cookie early, 63 of 100). These four decks wait for the same kind of guidance.

### Daily study, 2026-12-08: games 220 to 298, and Jeff's two review answers on game 226

New records above the last ones studied (CookieRun 178, Haikyu and HORO-BEAT 177, reviews 219), saved in `tools/cookierun/records/2026-12-08.json`, `tools/bot-lab/records/haikyu-2026-12-08.json`, `tools/bot-lab/records/horobeat-2026-12-08.json` and `tools/bot-lab/records/reviews-2026-12-08.json`:
- CookieRun, 12 games, all against Expert: 224 and 241 (Arena Green mirrors), 225 and 226 (his Arena Green against the CPU's Arena Yellow), 229 (Arena Yellow mirror), 230, 231, 232, 234, 235 (Red Arena mirrors), 236 (Arena Blue mirror), 288 (two decks that are not test decks). Jeff won 10; Expert won 230 and 235, both Red Arena. All 12 replay to the end with the right winner on the engine of #80 (1777186), so they are pinned to that commit in shadow-all.sh (224 to 229 were played a few publishes earlier, the same day).
- Haikyu, 4 games against Expert: 233, 238, 263 (Jeff won) and 297 (Expert won). 282 is an online game against another player, left out. They replay on main.
- HORO-BEAT, 60 games: 220 to 223, 237, 239, 240, 242 to 262, 264 to 281, 283 to 296, 298. 48 against Expert (Expert won 33) and 12 against Normal (Normal won 5). They replay on main.
- Reviews 227 and 228, both on the CPU's Arena Yellow hand in game 226 (below).
- Records studied so far: CookieRun 3, 5, 6, 7, 13, 14, 15, 30, 44, 171, 176, 178, 224, 225, 226, 229, 230, 231, 232, 234, 235, 236, 241, 288. Haikyu and HORO-BEAT: ids 4 to 298. Reviews: 179 to 219, 227, 228.

New tool: `tools/cookierun/differ.ts` (one recorded game next to the bot: at every choice where the rules pick differently, the board with every card open, each option's score and rule, Jeff's move and the bot's).

Shadow score, same choice as Jeff in his recorded wins, before (main at #80) and after. Hard and Expert with `--noclock`.

| | Normal | Hard | Expert |
|---|---|---|---|
| CookieRun, 21 games, 1,741 choices | 1,267 to 1,287 (72.8% to 73.9%) | 1,271 to 1,287 (73.0% to 73.9%) | 1,267 to 1,287 (72.8% to 73.9%) |
| Haikyu, 63 games, 3,420 choices | 2,397 (70.1%), no change made | 2,365 (69.2%), no change made | 2,365 (69.2%), no change made |
| HORO-BEAT, 46 games, 1,426 choices | 783 to 793 (54.9% to 55.6%) | 801 to 821 (56.2% to 57.6%) | 818 to 814 (57.4% to 57.1%) |

By kind. CookieRun Normal: start 17 to 20 of 21, replace 108 to 118 of 138, take 52 to 56 of 77, main 363 to 366 of 517, the rest the same. Hard: start 17 to 20, replace 110 to 117, take 54 to 56, main 363 to 367. Expert: start 17 to 20, replace 109 to 118, take 52 to 56, main 362 to 366. The 11 older games alone: 765 to 768 of 979. The 10 new wins alone: 502 to 519 of 762 (65.9% to 68.1%); the new decks are where the bot is furthest from him: game 229 (Arena Yellow) 39 to 40 of 76, 236 (Arena Blue) 48 of 82, 288 (decks outside the test set) 28 of 70; Red Arena 101 to 116 of 157.
HORO-BEAT Normal: main 186 to 196 of 444. Hard: main 193 to 205, charge 82 to 90, battle 327 to 329, check 133 to 131. Expert: main 203 to 204, charge 83 to 86, battle 332 to 328, check 133 to 129. Expert's own Summon Phase choices did not get worse; the 4 it lost in battles and 4 in checks come from its sample games now being played with the new habit. It is 0.3 of a point, kept because Normal and Hard gain 10 and 20, and written here so the next run watches it.

How the CPU itself played (every move matters):
- CookieRun, the 12 new games: Expert put a Cookie next to another one 53 times and 29 of those did nothing that turn. 23 of the 29 were a fainted Cookie replaced at once in Jeff's turn, almost all with Arena Yellow and Red Arena (game 229: 6 of 7 idle). The older rule let Red and Yellow decks replace at once; Jeff's own Red and Yellow games say otherwise (below). With the new rules the Normal habits make none of those 29 moves.
- Expert against Jeff so far: CookieRun 3 of 24 (12%; 2 of the 3 with Red Arena), Haikyu 25 of 68 (37%), HORO-BEAT 73 of 108 (68%). HORO-BEAT Normal has beaten him 10 times of 21. Jeff's goal for Expert is 50% or more: CookieRun and Haikyu are below it, HORO-BEAT is above.
- HORO-BEAT Expert's taught mistakes in 108 games: at most 1 per kind. Haikyu Expert: received 3 of 28 times when one blocker was enough.

Jeff's reviews, read first:
- 227 (game 226, the CPU's Arena Yellow opening hand: three Traps, Clotted Cream Cookie, Golden Osmanthus Cookie, Sugarfly Cookie; the bot kept it): No, redraw. "Arena Yellow wants to play effective level 1s early." In game 229 he redrew his own Arena Yellow hand that had two LV.1 Cookies. New rule `yMull` 3: a break-area engine redraws a hand with fewer than three LV.1 Cookies that are not FLIP cards.
- 228 (same game, first Cookie; the bot chose Sugarfly Cookie, a LV.2): No, Clotted Cream Cookie. "Level 1 is better in Arena Yellow." He started Clotted Cream Cookie in game 229 too. New rule `yStart`: in a break-area engine a LV.1 that is not a FLIP card starts, first one whose attack places a Cookie in the break area.
Review answers matched: 26 of 35 before, 28 of 37 now (Hard the same).

Learned from the records and switched on (CookieRun `W`):
- `rStart`: in an all-out damage deck (Red Arena) a LV.1 starts too. Rye Cookie 3 times of 3, over Choco Drizzle Cookie and Parfait Cookie.
- `redSolo` and `ySolo`: with a Cookie still out, Red Arena and Arena Yellow leave a fainted Cookie's place empty in the opponent's turn (Jeff: Red 9 of 9, Yellow 2 of 3) and bring the second Cookie down on their own turn, right before it attacks. Yellow still replaces at once when a Cookie in hand has an On Play whose condition holds (Sugarfly Cookie with 4 [Arena] Cookies in the break area: his one replacement).
- `pairFirst`: with one Cookie out whose attack does more "if there is another [Arena] Cookie in your battle area" (Rye Cookie, Parfait Cookie), a Cookie from hand comes down BEFORE that attack, the one that adds the most damage this turn. Read from the card text, so it works for any such card.
- `gEndLv` 8: Arena Green's Choco Drizzle Cookie comes out of the support area "as the end board" only once the opponent's break area is LV.8 or more. Late but before that Jeff keeps bringing Green Tea Mousse Cookie out (15 choices the bot got wrong, now 9).
HORO-BEAT (`WEIGHTS`): `fullAt` 4: with four Horobeats out a new one is not put on the last empty line; the Ena stays for Waza and Boosts. Jeff ended the Summon Phase 14 times of 23 where the bot filled the fifth line. With three out he still plays the fourth more often than not (29 of 47), so the rule starts at four.
Haikyu: nothing changed. Only 3 new wins, and the open questions are the same as yesterday (block or receive with one blocker enough; the Miya skills that cost 3 Guts, which he now skips 11 times of 23).

Tried and left out: `playFirst` (in Yellow and Red a Cookie that can attack comes down before any attack: 1 choice won, 1 lost in game 229: he plays GingerBrave first on turn 4 but attacks first on turn 8). HORO-BEAT: `fullAt` 3 (shadow 798 instead of 793, but against what he does more often than not), `reserve` 3 (+4), `reserveBodies` 3 (+3), and keepWaza, worthIt, chargeHand, wazaGlut, soonNow, body, power, cover, downed moved one step each way: nothing gained. We're Going for the Win...! on a line already won with a Suzaku Horobeat (opponent discards, a card drawn): Jeff uses it 9 times of 18, no clean rule yet.

Mirror checks, Jeff's measuring stick (new rules on against off, same deck both sides): Arena Green `gEndLv` 56 of 100, 48.5% of 400. Arena Yellow, the three rules together 54 of 100, 50.5% of 400 (`yStart` alone 54.5%, `ySolo` 52.5%, `yMull` 51.2% of 400). Red Arena, the three together 45 of 100, 46.5% of 400: `pairFirst` alone 56.0%, `rStart` 51.2%, `redSolo` 45.8% of 400. `redSolo` is kept because it is what Jeff does 9 times of 9 and bot against bot is only a safety check; the likely reason it costs the bot a little is that the bot does not yet refill the table on its own turn the way he does (he plays the second Cookie and attacks with both every turn). That is the next thing to teach Red Arena.

Safety checks: rules-test, cards-test (135), bot-test (with six new positions from games 226, 229 and 231), `npm run bot:check`, tsc and the build pass. CookieRun lab, Normal new against the frozen copy of main, 8,000 games: 49.2% (margin 1.1); Arena Blue 55, Arena Green 41, Arena Yellow 46, Black Arena 23, Black DEC 54, Purple Arena 52, Purple 51, Red Arena 71. HORO-BEAT ladder, Normal new against the old numbers, 4,000 games: 51.4%. Haikyu: no change, no ladder.

Looked at and left open:
- Arena Yellow, game 229 (his first recorded game with the deck, 40 of 76): he attacks with the fresh Cookie instead of the one already there (GingerBrave for its draw, Madeleine Cookie to grow itself to 5 and 6 HP), attacks with Sugarfly Cookie before Madeleine Cookie, and often skips Madeleine Cookie's extra cost. One game is not enough for rules; the plan still waits for his guidance.
- Red Arena: which Cookie comes down second (he picks the one that makes two faints, like Choco Drizzle Cookie's On Play and cheaper Rye attack), and ending the turn with 1 energy for Overhydrated Dough Swamp instead of a 1-damage Rye attack.
- Game 288 was played with two decks outside the test set (28 of 70): the bot's general rules fit them poorly. Worth asking Jeff which decks they were.
- HORO-BEAT: which Horobeat is summoned and on which line (161 differences), and which card is charged (33%), are still card by card.

`ai-2026-12-06c.ts` (`@pub` in lab.ts) refreshed after the publish (#81): Normal against it, 400 games: 46.8% (margin 4.9; the two are now the same bot).

### 2026-12-08: FLIP heals for LV.2 or higher only; "choose how to pay" wording

Jeff:
- The FLIP "If there is a [color] [Arena] Cookie in your battle area, the LV.2 or higher Cookie with this card attached for HP gains +1 HP" also healed a LV.1 Cookie. The text reader dropped "LV.2 or higher". Heal steps now carry `minLv` and the engine skips a Cookie below it. Cards: BS7-002 Red Osmanthus, BS7-025 Golden Osmanthus, BS7-056 Sting Durian, BS7-078 Frostrock, BS7-096 Espresso. Card test: Sting Durian under a LV.1 Cookie does not heal, under a LV.2 it does (the LV.1 test fails without the fix).
- Arena Yellow: Madeleine Cookie (BS12-034) asked "Pay with support cards / Pay the other cost" for a cost paid from the hand or the battle area. Every "choose how to pay" question used those two fixed labels. `payWords()` now names each way. The four cards with such a choice: BS12-034 Madeleine (hand / battle area), BS10-068 A Single Lily (hand / trash), P-082 Sugar Gnome Cake Shop (rest support cards / trash), ST11-013 Corrupted Seal Tree (rest a support card / discard).

### A new judge: the win chance of every play (2026-12-08, afternoon, with Jeff)

Jeff: "Jeff is the baseline, but doesn't mean the best. He is the standard Hard player. So stop comparing to what Jeff would do." "Learn the WINNING PLAYS. WINNING LINES. Study the winners and how can you make the loser win or do better. It's all about reading the available cards and the potential plays with those cards." "Study the winners. Study why the losers lose." "Score each card and then score each play. Don't compare with more than 100 games. 100 should be our max." On Red Arena's second Cookie: "It always depends on the situation and the current cookies on board."

New tools:
- `tools/cookierun/swing.ts` (CookieRun) and `tools/bot-lab/swing.ts` (horobeat, haikyu): at every choice of BOTH players in a recorded game, every option is played out in sample games (hidden cards re-dealt, both sides on the Normal habits, the same re-deal for every option). 40 sample games an option (30 for HORO-BEAT and Haikyu); when the move made or the bot's move is 12 points or more below the best, again with 100. Never more than 100.
- `tools/cookierun/swing-sum.py`: each game's misplays by winner and loser, the losers' biggest misplays, the winners' key plays, the BOT SCORE (in the positions where the choice matters, the best option 12 points or more ahead of the worst: how often the bot picks the winning play, within 5 points of the best, and how much win chance it gives away per position), the CARD SCORES (win chance a card adds when played or used, against doing nothing, per deck plan) and where the bot gives away the most.
- `tools/cookierun/swing-bot.ts`: re-asks the current bot at every scored position (Normal, or `--level=expert --sims=N`), so a change is judged in seconds against the stored win chances.
- The scored plays are kept in `tools/cookierun/swing/` and `tools/bot-lab/swing/` (Haikyu: the first 91 games only, stopped to free the machine); a daily run only needs to score new games.
Caveat: the win chances come from sample games played on with the Normal habits, so a gap under about 10 points can be luck, and Expert's own thinking uses the same method, so its bot score flatters it. That is why Expert was also played against the published Expert (below). The real proof stays Expert's win rate against Jeff.

Scored: CookieRun 16 games (3, 14, 15, 176, 178 and 224 to 288; the 8 older ones need old engines and were left out), 1,075 positions that matter. HORO-BEAT all 125 recorded games, 3,783. Haikyu 91 games (ids 4 to 170), 4,346.

Bot score before and after (positions that matter: the winning play found, win chance given away per position):

| | before | after |
|---|---|---|
| CookieRun Normal | 638 of 1,075 (59.3%), 6.1 | 648 (60.3%), 5.8 |
| CookieRun Expert (120 sample games a move, 15 games) | 545 of 875 (62.3%), 5.3 | 586 (67.0%), 4.4 |
| HORO-BEAT Normal (before = #81) | 2,506 of 3,783 (66.2%), 6.3 | 2,516 (66.5%), 6.2 |
| Haikyu Normal (91 games) | 3,401 of 4,346 (78.3%), 3.6 | 3,417 (78.6%), 3.5 |
The players themselves, for reference (CookieRun): Jeff 362 of 616 of his positions, the CPU (Expert) 301 of 459.

What was learned and changed:
- CookieRun Expert reads the position (`xRead` 1): every kind of choice is thought about in sample games, over the rules' 4 best moves (`xTop`; all moves gave 595 against 598), and the rules' move is no longer favoured (`xTrust` 0). Draws and the Refresh stay with the rules (reading them found fewer winning plays). A Cookie put on the table that does nothing for the turn is still not considered (Jeff, 2026-12-07; bot-test game 171). Expert new against the published Expert, 100 games at 30 sample games a move: 61 of 100 (30 of 50 and 31 of 50).
- CookieRun `gChip`: Arena Green brings Choco Drizzle Cookie out of the support area when its 2 damage as it lands leaves their Cookie in range of my next attack (or they have no energy for a Trap). Which Cookie to bring out: 16 to 26 winning plays of 43. Arena Green mirror, 100 games: 53.
- CookieRun `gEndLv` back to 0: this morning's "Choco Drizzle Cookie only once their break area is LV.8", copied from Jeff, lost win chance.
- HORO-BEAT `fullAt` back to 0: this morning's "fifth line stays empty", copied from Jeff, found fewer winning Summon Phase plays (710 against 720). `wonThink` 1: Hard and Expert may now think about a Waza with an effect besides power on a line already won (more damage to the player, back to hand, Ena readied when the battle ends); before, the taught rule "needless power" barred them as if they were power only. Expert, 60 sample games a move: 984 to 985 of 1,311. Tried and left off: `wonFx` (Normal always uses such a Waza on a won line: battles 550 to 521 of 686; when to spend it depends on the line) and Expert not favouring the rules' move (`trustRules` 0, no gain). 100 games, new against #81: 49.
- Haikyu `shortRecv` and `manyRecv` 0: both copied Jeff (receive instead of a block that needs two or more blockers, or when no single blocker stops the ball). They were the bot's biggest loss in Haikyu: block or receive 262 to 278 winning plays of 317, given away 6.1 to 3.5 per position. 100 games new against old: 54.
- Tried and left off in CookieRun: always playing a second Cookie in Arena Green (main 229 to 190: which Cookie and when depends on the board, which is what Expert's reading is for), and single weights for the Arena Green loop (no change).

What the scored games say (the winners and the losers):
- In CookieRun Jeff gives away most in the Arena Green games (14, 178, 224, 225, 226, 241: 9 to 18 misplays each by win chance), and almost nothing in Red Arena and Arena Blue (231, 234, 236: 0 to 1). Expert's two wins (230, 235) came from Jeff's misplays late in Red Arena: leaving the place empty when a Cookie was needed, paying Choco Drizzle Cookie's extra cost.
- The bot's own biggest losses are spread thin: almost no mistake repeats more than 4 times. The best move depends on the Cookies on the board, as Jeff said; this is why Expert now reads the position.
- Card scores (win chance added at the moment it is played or used): Red Arena's Shining Glitter Cookie from the Extra Deck +33, Cherry Blossom Cookie's FLIP +29, Parfait Cookie's attack +24; Arena Blue's Pudding à la Mode Cookie's attack +15; Arena Green's Moon Rabbit Cookie (yes, tuck) +23 and Peak of Apathy +22. Often played at the wrong moment: Sting Durian Cookie out of support (-9), Mystic Flour Cookie from hand (-7), Arena Yellow's Sugarfly Cookie and Strawberry Stick Cookie early (-12, -11). HORO-BEAT: Nanao Guiding Hinata +23, Horobeast Shinazui +14 (299 times); Gale Kamaichi -25, Giri Mukuro -11. Haikyu: the block Events ("THE STRONGEST DEFENSE AND THE FASTEST ATTACK" +24, "BUNCH READ BLOCK" +17).
- HORO-BEAT, the bot's biggest leaks left: passing on a won line where an effect Waza wins (We're Going for the Win...!, Telepathy, The Going Loop), which line Thousand-Year Tree Spirit Kyodama goes on, and which card is charged. Haikyu: block or receive (still 39 left), Miya skills (confirm yes/no, 21).

Checks: rules-test, cards-test (135), bot-test, `npm run bot:check`, tsc and the build pass. CookieRun lab Normal against the frozen copy, 100 games: 45 (margin 10).
The daily scheduled task should now judge by this instead of the shadow score. Changing its instructions needs Jeff's approval; the new instructions are in the session report.
Since #83 (FLIP heals for LV.2 or higher only), games 226, 229, 230 and 231 replay on main only part of the way (226 to answer 202, 229 to 148, 230 to 48, 231 to 121). Their scored plays above were made on the engine they were played on. For new rule tests, run swing-bot.ts for those four from a worktree of 1777186 with the current bot files copied in, as shadow-all.sh does.

### HORO-BEAT and Haikyu Expert read the board (2026-12-08, evening, Jeff: "bring board reading to HORO-BEAT and Haikyu Expert, then test it in 100-game matches")

Before, Expert in both games was Hard with more sample games: the rules' move stood unless another was clearly ahead (`trustRules`), and Haikyu block or receive was settled by the rules alone (`ruleStart`). Now Expert lets its sample games decide (`xRead` in WEIGHTS of src/sim/ai.ts and src/sim/hq/ai.ts), but only on the choices where that found more winning plays. Hard keeps "thinks plus the rules". Moves the bot was taught are never right stay barred.

Measured on the scored plays (tools/bot-lab/swing), Expert at 60 sample games a move for both versions:
| | Expert before | reads every choice (xRead 2) | reads where it helps (xRead 1, published) |
|---|---|---|---|
| HORO-BEAT, 3,783 positions | 2,843 (75.2%), 3.5 given away | 2,832 (74.9%), 3.7 | 2,866 (75.8%), 3.5 |
| Haikyu, 4,346 positions | 3,571 (82.2%), 2.5 | 3,460 (79.6%), 3.0 | 3,587 (82.5%), 2.3 |
Where reading helps: HORO-BEAT Ena charges (700 to 717 of 1,113) and card picks (147 to 153 of 189); Haikyu block or receive (278 to 294 of 317, given away 3.5 to 1.3). Where it hurt with every choice read: HORO-BEAT battles (732 to 720), summons (965 to 951) and checks; Haikyu which player enters (1,974 to 1,911), picks (284 to 250), serve and the Synchro attack number. The rules there are already strong, and at 60 sample games dropping them lets luck decide close calls.

100-game matches, new Expert against the current Expert, both at 120 sample games a move: HORO-BEAT 50 of 100; Haikyu 50 of 100 (two batches of 50, 25 each). No harm and no clear gain at 100 games; kept because it finds more winning plays.
Checks: `npm run bot:check`, rules-test, bot-test, tsc and the build pass.
Next for these two: read more kinds of choice once Normal (the playouts) is stronger, and test with Expert's full 600 sample games a move.

### 2026-12-08: card-by-card check against the card text

Jeff: "many many cookierun cards dont work properly, double check if the effect matches the text on the card".
- `text-audit.ts`: for every card, the words that change an effect (levels, HP limits, numbers of 2 and more, names and tags in brackets, colours, "other", rested/active, the opponent, zones, how long) must show up in the compiled effect. All 1,689 cards: 74 findings on 63 cards, every one read against the card and the engine: all false alarms or rulings already in the code (DJ Miya's "Then" after a reveal follows the official FAQ; BS12-032/033's Arena and your-turn checks are in `toBrk`).
- `card-show.ts`: the card text next to the compiled effect. Read by hand for the 153 cards in Jeff's 8 decks and the 30 more in players' saved decks (218 CookieRun decks).
- Bug found that way, then searched for in all cards: a sentence about "that Cookie"/"those Cookies" chosen inside an If was put after the If when it did not start with "That Cookie" ("Place that Cookie in the trash.", "Those Cookies gain +1 HP.") or when the selection sat in a paid step inside the If ("If ..., <place this Cookie in your trash.> Select ... That Cookie receives 1 damage."). 25 cards: BS3-099, BS3-117, BS4-018, BS4-026, BS4-089 Moonlight, BS4-106, BS5-013, BS5-056, BS5-101, BS6-068, BS6-080, BS7-037 Crème Brûlée, BS9-023, BS9-078, BS9-097, BS9-116, BS10-111, BS11-031, BS11-036, BS11-078, BS11-097, BS12-008 Shiningberry, BS12-020 Strawberry Stick, BS12-109, P-121 Currant Cream. Mostly it still worked by luck (nothing was selected, so nothing happened), but a selection left over from earlier in the same effect could be hit. A card test now checks this pattern on every card (139 checks).
- Other structural checks run on every card and clean: no "that Cookie" without something chosen before it (9 cards choose in their cost or a special step, handled); no effect part left outside a paid step.
NOT done: the printed pictures of BS10, BS11, BS12 (apart from 038-044) and ST11 against our text. The official English list had wrong attacks before (BS12-038 to 044, 52 BS6 cards), and these sets have no Korean copy to compare with. cookierunbraverse.com is blocked from the workspace and the picture relay through the Vercel connector loses the bytes. Needs cookierunbraverse.com allowed (Settings > Capabilities) or the computer linked for the built-in browser.

### 2026-12-11: BS13 Legend of the Spirit Weapons, missing promos, CookieRift-style previews

Jeff: "run a few games on CookieRift ... they have more prompts and hover ... every card is recorded properly there ... there are new cards to study BS13 cards".
- Cards: `tools/cookierun/official.py` turns the official card list (cookierunbraverse.com cardList_en.json, read in the built-in browser, printed in parts and saved) into our format. Checked against 22 BS11/BS12 cards we already had: identical text, only BS11-116's HP differs (Awaken). Added 146 BS13 printings (111 cards) and 24 promo printings we lacked (23 alt arts of cards we had, copied from our own text, plus P-174 Timekeeper Cookie). The official list now matches ours picture for picture.
- New rules for BS13, all 111 cards read (1,810 of 1,810 cards): face-up HP cards (Yellow: turn face-up as a step or cost, turn face-down as a cost, conditions on this Cookie / all your Cookies / one Cookie / all of that Cookie's HP); the opponent discards (Purple) and "your opponent has discarded by your effect this turn" (counter `oppDisc`); "discarded from your hand by your Cookie's effect" (Blue, counter `discFx`, costs count as for the Chess Pieces); "played by an effect" (Black, `Cookie.fxAt`, set by every effect that plays a Cookie); FLIP cards from the opponent's trash into their support area and a rested card of that color out (Green, step `flipSwap`), FLIP counts in support areas, "a card has been placed in your opponent's support area this turn" (every support placement goes through `supIn`); Red: "fainted from this Cookie's attack or effect" (`faintLog.by`), "opponent's LV.3 Cookie fainted this turn", Stages that also draw, Spoiler Raid's HP cost that keeps "that Cookie" on the opponent's Cookie.
- Choices made, to confirm with Jeff: (1) turning HP cards face-up "of your choice" turns the lowest face-down ones (HP cards are hidden from their owner too, so the choice is only of places; the lowest stay longest); (2) "turn N of your Cookie's HP cards face-down" may take them from several of your Cookies; (3) Green's swap may send back the card it just placed if that is the only rested card of its color (as written).
- Every older card reads exactly as before (compiled effects compared for all 2,287 older printings). cards-test 161, rules-test, bot-test, soak 600 (all cards) and 600 more with BS13-only decks (105 of 111 card numbers played, no stuck game) pass.
- Table: card text laid out like CookieRift (SKILL tag and name, keyword tags, costs boxed, each attack with its energy and a DMG tag) in the hover panel, the dialog preview and the card reader; number keys 1 to 9 press the numbered buttons (card menus, dialogs, Trap step), Esc closes a menu or the card reader.
- CookieRift has and we do not (for Jeff to choose next): solo sandbox (play both sides), replays of a finished game, online play and ranked ladder, a coin toss where the winner picks first or second, the CPU playing any legal deck (ours: starter decks), an Auto-pay switch on the board, icons in the game log, "Resolving" and "Bot is thinking" in the phase bar, a separate "Active effects" list.

### 2026-12-11 (later): Jeff's answers and the CookieRift features he wanted

Jeff: face-up "of your choice" must be handled better; several Cookies for the face-down cost is OK; Green's swap as written is right. Wanted: replays, coin toss, the CPU playing any deck, an Auto-pay switch on the board, icons in the game log, CookieRift's HP hover, more effect pop-ups. Not wanted: solo mode. Online play: next time.
- Face-up choice: `turnUp` asks `hpPick` once per card, places counted from the top ("taken next", "bottom"), "up to" lets the player stop. The bot picks the lowest. The table shows the pile with numbered places (keys 1 to 9).
- Coin toss: `Setup.toss` (new games only, so old saved games replay the same): the winner is asked `toss` (Go first / Go second). The bot goes first.
- Replays: `Match.watch(setup, answers)` plays a game again with every step kept. Table `watch` mode: Start, Turn back, Step back, Play/Pause, Step on, Next turn, a slider, and the CPU's hand shown face-up. The last finished game is kept as `cookierun.last`; the lobby and the end screen open it.
- CPU deck: also "Random public deck", "Random, any deck" and the player's own decks.
- Table: Auto-pay switch on the support area; game log icons and a gold/purple line for you/the CPU; HP hover panel (each HP card from the top, face-up ones shown, a note that face-down ones stay hidden) and a "N face-up" badge; pop-ups for break area level, attack changes, cards drawn, discards, HP turned face-up and the coin toss; "Waiting for the CPU to ..." while it decides; the Trap step warns when the attack would make your Cookie faint.
- Checks: cards-test 168 (HP place choice, "up to" stop, coin toss both ways, old games without toss), rules-test, bot-test, build; screens checked in a test browser (toss, HP picker, HP panel, replay, pop-ups).
### Daily study, 2026-12-09: games 299 to 389 (no new reviews)

New records above the last ones studied (CookieRun 288, Haikyu and HORO-BEAT 298, reviews 228), saved in `tools/cookierun/records/2026-12-09.json`, `tools/bot-lab/records/haikyu-2026-12-09.json` and `tools/bot-lab/records/horobeat-2026-12-09.json`. No online games, no new reviews.
- CookieRun, 22 games, all against Expert: 306, 307, 309 to 317, 320, 321, 328 to 330, 332, 334, 344 to 346, 349. Jeff won 17; Expert won 309, 314, 334, 344 and 349. Many decks outside the eight test decks (plans read as "Fair fight", "Sacrifice engine", "Blocker wall", "Special Play bodies/boss", "All-out damage", "Support-area loop", "Tuck and reveal", "Break-area engine"). Engines: 306 and 307 on 2186c5b (306 stops at answer 78 on main), 309 to 346 on f45177b (#83), 349 on 973c668 (#86); pinned in shadow-all.sh. All but 306 also replay to the end on main.
- Haikyu, 1 game: 381 (Jeff won, Expert). Replays on main.
- HORO-BEAT, 68 games: 299 to 305, 308, 318, 319, 322 to 327, 331, 333, 335 to 343, 347, 348, 350 to 380, 382 to 389. Expert 38 (Expert won 24), Hard 12 (Hard won 5), Normal 18 (Normal won 5). Replay on main.
- Records studied so far: CookieRun 3, 5, 6, 7, 13, 14, 15, 30, 44, 171, 176, 178, 224 to 236 (as listed), 241, 288, 306 to 349 (as listed). Haikyu and HORO-BEAT: ids 4 to 389. Reviews: 179 to 219, 227, 228.

Scored (every play of both players, at most 100 sample games an option): `tools/cookierun/swing/swing_306.jsonl` (on 2186c5b) and `swing_307_349.jsonl` (1,408 positions that matter), `tools/bot-lab/swing/horobeat_2026-12-09.jsonl` (1,868), `haikyu_2026-12-09.jsonl` (28). Haikyu ids 171 to 298 are still not scored.
For the bot score on all CookieRun files, records 226, 229, 230, 231 run from a worktree of 1777186 and 306 from 2186c5b, with the current bot files copied in (as shadow-all.sh does).

Bot score (positions that matter: the winning play found, win chance given away per position). Expert and Hard at 60 sample games a move (HORO-BEAT Expert also at 100).

| | before | after |
|---|---|---|
| CookieRun Normal, all 2,483 positions | 1,489 (60.0%), 6.3 | 1,491 (60.0%), 6.2; main 539 to 541 of 1,007, given away 7.8 to 7.6 |
| CookieRun Normal, the 22 new games, 1,408 | 841 (59.7%), 6.6 | 843 |
| CookieRun Expert, all 2,483 | 1,622 (65.3%), 4.8 | 1,620 (65.2%), 4.8 (main 601 to 599: the same within luck) |
| HORO-BEAT Normal, all 5,651 positions | 3,768 (66.7%), 6.4 | 3,784 (67.0%), 6.1; battle 1,004 to 1,020 of 1,264, given away 5.5 to 4.4 |
| HORO-BEAT Hard, new games, 1,868 | 1,440 (77.1%), 3.2 | 1,437 (76.9%), 3.2 |
| HORO-BEAT Expert, new games, 1,868 (100 sample games) | 1,494 (80.0%), 2.7 | 1,494, unchanged (tieOut) |
| Haikyu Normal / Expert, game 381, 28 | 20 (71.4%) / 20 | no change made |
By kind, CookieRun Normal (all): main 541 of 1,007, support 230 of 438, replace 111 of 221 (gives away 8.5 a position, the most), discard 80 of 147, trap 60 of 86, optional 76 of 97, take 61 of 103, target 167 of 193. HORO-BEAT Normal (all): main 1,264 of 1,935, charge 899 of 1,679 (7.3 a position, the most), battle 1,020 of 1,264, check 422 of 501, pick 176 of 269. The players themselves on the new CookieRun games: Jeff 493 of 794 of his positions, Expert 446 of 614; HORO-BEAT: Jeff 672 of 992, the CPU 711 of 876.

What the winners did and why the losers lost:
- CookieRun, Jeff's winning plays: big Extra Deck Cookies at the right moment (Spectral Warmaster +49 when played, its attack +45; Shadow Milk Cookie from the Extra Deck +37 in Sacrifice engine, its "yes" +29 in Fair fight; Poison Mushroom Cookie +47; Caramel Pudding Cake Hound's attack +68), and ending the turn instead of a swap that does nothing (game 316, turns 14 and 16: 96 and 97 to end the turn).
- The CPU's biggest misplays (Expert, the games it lost): game 329 turn 17 (Arena Green, its break area LV.3, Jeff's LV.7) left the place empty instead of Truffle Cookie (15 against 99); game 306 turn 16 rested Perfect Stage for support instead of Skelecake Bomber (9 against 89); game 316 turn 15 Parfait Cookie attacked Black Lemonade Cookie instead of Werewolf Cookie (8 against 87). Each is a one-off: none of them repeats in the other games.
- Jeff's losses: game 334 (Blocker wall mirror, 14 misplays: Rockstar Cookie instead of Chocolate Bonbon Cookie, turn 20, 19 against 74; ending turn 18 where Black Lemonade Cookie from the Extra Deck was best, 51 against 88), 349 (Dragon's Breath instead of Chili Pepper Cookie, turn 9), 309 (Prickly Cactus Bat Trap that saved nothing, turn 12), 314, 344.
- Card scores that stand out (new games): Blocker wall's Devil Cookie attack +38 (18 times), Capsaicin Cookie +39; Sacrifice engine's Black Lemonade Cookie attack +26 (23), Black Sapphire Cookie +18; Arena Green's Mystic Flour Cookie from hand -10 (36 times) and Strawberry Crepe Cookie's skill -16 (25); Arena Blue's Ice Mint Cookie and Sorbet Shark Cookie from hand -17 and -14; Arena Yellow's Madeleine Cookie extra cost "yes" -13 (8).
- CookieRun, the CPU's idle Cookies (idle.ts, the 21 games on main): 106 Cookies put down, 37 did nothing that turn (27 replacements, 22 of them in Jeff's turn, mostly Blocker wall and the decks outside the test set); the Normal habits now choose differently in 11 of the 37.
- HORO-BEAT: the CPU (mostly Expert) gave away little (often under 0.5 a game). Jeff's losses come from summoning onto a line when ending the Summon Phase won (games 336, 367, 386: 77 to 96 against 0 to 27), from passing a battle that Telepathy or Beat Burst wins (367, 372), and from charges (350). His biggest misplays were all in games he lost. Card scores: Thunder and Wind Raging Surge +28, Horobeast Shinazui +19 (58 times), Blaze Overbeat Shinazuisho +15 (55); Enra & Enra's Wedded Waltz -5 (231 times), Enra Monsieur -15.
- Haikyu 381: Arata Tsuchiyu entering +10; nothing repeats.

Learned and switched on:
- HORO-BEAT `tieHearts` 2 (with `tiePass`, the rule copied from Jeff: a tied line is left alone). Of 368 tied lines in 193 games, breaking the tie gained 13 to 14 points on average when the opponent had 2 Hearts or fewer (winning the line brings the Finishing Blow near), 3 points with more. Game 367, turn 6: passing on a tie 7, any card 91. Normal: 3,768 to 3,784; tried 1 (3,780) and 3 (3,774). `tieOut` 1: the sample games inside Hard and Expert's thinking keep the old habit, because with it there Expert found fewer winning plays on the stored win chances (1,494 to 1,459; they were measured with the old habit) and 100 Expert games new against old came out 50 of 100. Normal new against old, 100 games: 51 of 100.
- CookieRun `exSwap` 1: an Extra Deck Cookie whose cost takes one of my Cookies off the battle area (Black Lemonade Cookie, BS12-092) is a swap, not one more body; when it cannot pay its own attack this turn it waits. Read from the card text (an `ownCookie` cost), so it works for any such card. Normal 1,489 to 1,491, main given away 7.8 to 7.6 (2 tried: same plays, more given away). `exOut` 1, for the same reason as `tieOut`: Expert 1,622 with it in the sample games 1,596, without 1,620. Mirrors, 100 games new against old: Purple Arena 52, Purple 52, Black Arena 52, Black DEC 47. Lab, Normal against the frozen copy of main, 100 games: 43 to 51 over four seeds, and the frozen copy against itself gives 43 on the first seed, so it is luck. bot-test: game 316, choices 138 and 162. Where it is wrong: game 334, turn 18, the same swap won 88 against 51 for ending the turn; the rule now ends the turn there. It still nets more winning plays than it loses; what made 334 different (Jeff's break area LV.7, the swap keeps a body that can block next turn) is the next thing to read.

Tried and left off:
- CookieRun: Arena Green `loopHold` (keep the second place for a Cookie out of the support area) at 0, 12 or 20: 1,488 to 1,491, nothing gained; leaving it off only once either break area is 6, 7 or 8 (late game, as in game 329): 1,490 to 1,491. The replacements it loses depend on which Cookie comes down, not only when.
- HORO-BEAT: `tiePass` 0 alone (always break a tie): 3,760, fewer winning plays found.
- HORO-BEAT leaks left: passing a won line where an effect Waza wins (We're Going for the Win...!, 12 times, -25 each; `wonFx` stays off, it lost more elsewhere), which card is charged (Beat Burst: Thunder Cherry Blossom Lightning charged where Evening Stroll Nanaocchi was best, 13 times), and which line Thousand-Year Tree Spirit Kyodama goes on (5 times, -53 each).

A thing to remember about the judge: the stored win chances come from sample games played with the habits as they were. A change to the habits used inside those sample games therefore lowers Expert's score against them even when it may be right, because Expert then disagrees with the measurement. That is why both of today's changes stay out of the sample games (`tieOut`, `exOut`) until 100 games show they help there.

Expert against Jeff so far: CookieRun 8 of 46 (17%; 5 of 22 today), Haikyu 25 of 69 (36%), HORO-BEAT 97 of 146 (66%; 24 of 38 today). HORO-BEAT Hard beat him 5 of 12 and Normal 5 of 18 today.
Checks: rules-test, cards-test (139), bot-test, `npm run bot:check`, tsc and the build pass. `ai-2026-12-06c.ts` refreshed in the same pull request. Shadow score not re-run today (reference only).

### 2026-12-09, afternoon: the decks outside the test set, studied (Jeff: "study them yourself, that's your role to study everything and get better and find bugs")

Which decks they were (each deck in the records matched card by card against the 8 test decks, the starter decks in src/sim/cr/starters.json and the saved decks in the takaradecks_decks table):
- Official starter decks, which the CPU picks at random on the site (and Jeff played two): ST1 Starter Deck Red (CPU 307, 317), ST4 Starter Deck Blue (CPU 345), ST6 Flames of Immortality (both seats 346 and 349), ST7 Tree of Life (CPU 311), ST9 Seas of Fate (CPU 344, its win), ST10 Glorious Moonlight (CPU 313), ST11 Timeline of Fate (Jeff 313, 317, 344).
- "Trash", a public deck by another player (Jeff 314, lost).
- Jeff's own variants of the test decks: Red without the Arena cards (Timekeeper Cookie, Basil Pesto Cookie, Cilantro Cobra Swordsman: 307, 309, 310; 11 cards in common with Red Arena), Purple (311, 43 of 60), Black Arena (312, 315, 49 of 60), Purple Arena with Starfruit Cookie, Little Star, Pudding Cookie and Werewolf Cookie (316, 320, 39 and 40 of 60).

Cards read by hand: the 247 cards in these decks that were not in the 8 test decks (138 with more than an attack; read in four parallel batches against engine.ts). One real bug:
- "place the remaining cards at/on the bottom of your deck in any order" (Ash Salt Cookie ST11-009, Captain Caviar Cookie ST4-013, every `digRest` to the bottom): the cards went under the deck as they were seen; the player was never asked the order. Now asked, the same way as for the top. Card test added (it fails without the fix). Record 313 (ST11) no longer replays on main: its scored plays are now `swing/swing_313.jsonl`, scored on f45177b like the others pinned in shadow-all.sh.
Open points that need a ruling, not a code change: Windcatcher (ST8-012) "Then, <can be used as [G]>" sits inside the Item condition; Windswept Valley (ST5-022) fires only when the opponent trashes their own Cookie (literal reading); the "Then ... deals N damage" of Fire Spirit Cookie and Wind Archer Cookie is effect damage; Dark Cacao Cookie's "+2 HP if played from your trash" is a heal (blocked by "cannot add HP").

Bot score by deck (Normal, all 2,483 scored positions, before the change below): the worst are ST1 Starter Deck Red 4 of 10, Jeff's Purple Arena variant 34 of 81 (12.4 given away a position, the most), Jeff's Black Arena variant 45 of 84, ST9 Seas of Fate 6 of 11, Trash 16 of 29, ST7 4 of 7, ST6 67 of 117; the test decks 62 to 73%.
- Jeff's Purple Arena variant is read as "Sacrifice engine" (12 cards that use up its own Cookies) though it has 23 Blockers. Reading it as "Blocker wall" (the bigger count wins) was tried: 31 of 81 instead of 34. Left as it is.
- Found: the value of an effect counted trashing MY OWN selected Cookie as +10, as if it were theirs (Chocolate Bonbon Cookie P-120's "place up to 1 [P] LV.2 or lower Cookie from your battle area into your trash" looked worth 10). Correcting it (0 when "up to", a small price otherwise) cost Starfruit Cookie's trade (my small Cookie for theirs, which the win chances like): 1,491 to 1,487. Left as it is and written here; the fix needs the trade valued as a whole.
- Switched on, `idleBig` 2: in a deck that wants two Cookies (Blockers or a sacrifice engine), a LV.2 or higher Cookie that cannot attack this turn and whose On Play is worth little waits in hand. Normal 1,491 to 1,496 (main 541 to 546, given away 7.6 to 7.5); LV.3 only: 1,490; with Special Play decks too: 1,493 (Black DEC lost 4). Kept out of Hard and Expert's sample games (`exOut`): Expert 1,620 to 1,621 (with it in the sample games 1,611). Mirrors, 100 games new against old: Flames of Immortality 48, Purple Arena 48, Purple 52, Timeline of Fate 58 (then 55, 51), Starter Deck Red 48, Glorious Moonlight 41 (then 54, 50), Black DEC 47. Lab against the frozen copy: 43, 48, 50 on three seeds (43 is the first seed's luck, as this morning).
- `mirror.ts` now also takes the starter decks by name (for example "Flames of Immortality").
Checks: rules-test, cards-test (140), bot-test, `npm run bot:check`, tsc and the build pass. `ai-2026-12-06c.ts` refreshed.

Jeff's rulings on the two open points (2026-12-09):
- Windcatcher (ST8-012): "yes, it's part of the text": the "Then, <can be used as [G]>" heal on Wind Archer Cookie also needs an Item played this turn. The game already did that; no change.
- Windswept Valley (ST5-022): "opponent also works": it also triggers when its owner's effect places the opponent's Cookie in the trash, not only the opponent's own effects and costs. Changed in engine.ts (trashCookie); card test added (Starfruit Cookie trashes their LV.1: Windswept Valley offers its draw once; it fails without the change). The recorded games replay as before (none used Windswept Valley).


### Daily study, 2026-12-10: games 390 to 441 (no new reviews)

New records above the last ones studied (CookieRun 349, Haikyu and HORO-BEAT 389, reviews 228), saved in `tools/cookierun/records/2026-12-10.json`, `tools/bot-lab/records/haikyu-2026-12-10.json` and `tools/bot-lab/records/horobeat-2026-12-10.json`. The workspace cannot reach the database host, so the rows were copied from the Neon connector's answers and checked against it with an md5 of every record's answers and decks (all 49 match). 396 to 398 are online HORO-BEAT games between other players, left out. No new reviews.
- CookieRun, 9 games. Against Expert: 390 (Jeff's Arena Yellow against the CPU's ST8 Guardian Winds), 391 and 426 (Jeff's own deck "EmTeeSee" against Arena Blue), 399 and 427 (EmTeeSee against Arena Green). Jeff won all 5. Against Beginner: 402 and 403 (ST1 Starter Deck Red against ST2 Starter Deck Yellow), 404 and 405 (ST6 Flames of Immortality against ST8 Guardian Winds); Beginner won 402 and 404. Engines: 390 on 973c668 (#86), the others on 2ff7c34 (#89); pinned in shadow-all.sh. All 9 also replay to the end with the right winner on main.
- EmTeeSee is Jeff's private deck (takaradecks_decks, saved 2026-12-09): a yellow FLIP deck around Cream Ferret Cookie P-097, Mala Sauce, Yoga, Pistachio, Leek, Stormbringer, Mozzarella, Millennial Tree and Eternal Sugar Cookies; the bot reads it as "Fair fight". Not changed, not copied anywhere.
- Haikyu, 15 games: 400 (Normal, Jeff won) and 14 against Expert: 401, 406, 407, 408, 410, 422 to 425, 428 to 430, 434, 437 (Expert won 10). Replay on main.
- HORO-BEAT, 25 games: Normal 392 to 395 and 414 to 416 (Normal won 392 and 394), Expert 409, 411 to 413, 417 to 421, 431 to 433, 435, 436, 438 to 441 (Expert won 15 of 18). Replay on main.
- Records studied so far: CookieRun as before plus 390, 391, 399, 402 to 405, 426, 427. Haikyu and HORO-BEAT: ids 4 to 441. Reviews: 179 to 219, 227, 228.

Cards read (the 21 cards of EmTeeSee never in a studied deck, and all of ST2 and ST8, 61 cards, card-show.ts against the card text). One real bug:
- Mala Sauce Cookie BS9-025, FLIP: "The Cookie with this card attached for HP gains +1 HP. If activated during your turn, you can select another of your Cookies." The game healed the Cookie it was attached to and then selected another Cookie that got nothing. Now: in the opponent's turn the attached Cookie gains the HP; in its owner's turn they choose which of their Cookies gains it (the attached one or another). Only card with this wording. Card test added (143). The recorded games replay as before.
- The rest compile to their text (ST8-012 Windcatcher and ST5-022 as ruled on 2026-12-09).

Scored (every play of both players, at most 100 sample games an option): `tools/cookierun/swing/swing_390_427.jsonl` (694 positions that matter), `tools/bot-lab/swing/horobeat_2026-12-10.jsonl` (609), `haikyu_2026-12-10.jsonl` (777), and the Haikyu backlog `haikyu_2026-12-10_ids172-297.jsonl` (172, 233, 238, 263, 297: the only Haikyu games of 171 to 298; Haikyu is now scored for every recorded game).

Bot score (positions that matter: the winning play found, win chance given away per position). Hard and Expert at 60 sample games a move (HORO-BEAT Expert 100).

| | before | after |
|---|---|---|
| CookieRun Normal, all 3,177 positions | 1,906 (60.0%), 6.4 | 1,915 (60.3%), 6.3 |
| CookieRun Normal, the 9 new games, 694 | 410 (59.1%), 7.2 | 420 (60.5%), 6.8 |
| CookieRun Hard, new games | 425 (61.2%), 6.6 | 439 (63.3%), 5.9 |
| CookieRun Expert, new games | 476 (68.6%), 4.6 | 476, unchanged |
| Haikyu Normal, all 5,466 | 4,280 (78.3%), 3.4 | 4,288 (78.4%), 3.4 |
| Haikyu Hard / Expert, new games and backlog, 1,092 | 884 / 889 | 886 / 891 |
| HORO-BEAT Normal, all 6,260 (no change today) | 4,187 (66.9%), 6.1 | same |
| HORO-BEAT Normal / Hard / Expert, new games, 609 | 403 / 455 / 484 | same |
By kind, CookieRun Normal (all), before and after: optional 94 to 102 of 127 (given away 7.8 to 5.2 a position), trap 79 to 80 of 121; main 703, support 294, replace 144, discard 101, take 74, target 209 unchanged. The winners' key plays in the new games: 46 to 54 of 63 found. Haikyu Normal: free step 951 to 959 of 1,148, nothing else moves. HORO-BEAT Normal by kind: main 1,396 of 2,134, charge 1,003 of 1,885 (7.3 given away a position, the most), battle 1,128 of 1,401, check 456 of 541, pick 201 of 296.
The players themselves on the new games: CookieRun Jeff 200 of 370 of his positions, the CPU 218 of 324; Haikyu Jeff 304 of 398, the CPU 331 of 379; HORO-BEAT Jeff 190 of 301, the CPU 246 of 308.

What the winners did and why the losers lost:
- CookieRun (EmTeeSee against Expert, 4 wins): Jeff's key plays were Leek Cookie going back to hand with 1 HP left after its attack (games 391, 399, 426, 427: 57 to 100 against 0 to 40 for staying), Stormbringer Cookie's On Play sending their LV.2 Cookie to their break area and its paid 2 damage (+34 a use), Mozzarella Cookie and Eternal Sugar Cookie attacks (+29), Millennial Tree Cookie picked to come back. Card scores (Fair fight): Stormbringer Cookie attack +34 (19 times), Mozzarella Cookie attack +29, Eternal Sugar Cookie skill +29 (18), Millennial Tree Cookie attack +27; worst picks Yoga Cookie -31 and Stormbringer Cookie -12 (as a discard). Jeff gave away the most in his own wins (EmTeeSee 4 to 7.5 a game, 9 to 18 misplays), mostly by ending the turn or leaving the place empty where a Cookie from hand was best (426 turn 15: ending the turn 72 points under Mozzarella Cookie; 391 turn 13 and 426 turn 13: ending the turn where Leek Cookie came down again, 55 and 56; 399 turn 20 and 390 turn 12: no replacement), and by which card went to the support area (399 turn 17, Millennial Tree Cookie where Leek Cookie was best, 65). Expert never punished these.
- The CPU's biggest misplays (Expert, games it lost): game 391 turn 18 played DJ Miya where Dark Choco Cookie won (0 against 76) and left the place empty after (0 against 73); 427 turn 8 Truffle Cookie attacked where Mint Choco Cookie from hand was best (32 against 60); 399 turn 14 ended the turn instead of using Cookie Games Stadium (37 against 63). None repeats.
- Beginner games: the ST8 Guardian Winds side's best plays were Blue Slushy Cookie's attack (+58) and Piercing Arrow of Purity; Jeff's losses (402, 404) came from Fire Spirit Cookie's Staff instead of Capsaicin Cookie's attack (404 turn 13, 14 against 54) and the wrong replacement Cookie.
- Haikyu: Expert won 10 of 14. Jeff's losses: 401 (receive where a block was certain, turn 0), 429 and 430 (4 to 7 misplays each, mostly which player enters). Card scores: "I TOLD YOU, YOU WANNA PUT 'EM FORWARD... MR. JUSTIN KLUBB." +13, Morisuke Yaku entering +12 (172 times). The bot's biggest leak: "—WE ARE THE BLOOD" ([Draw][Receive]) played in the Draw Phase (6 times, -14 each; waiting for the Receive Phase was better), and block or receive at the start (4 times, -29).
- HORO-BEAT: Expert won 15 of 18 and gave away almost nothing (0 to 0.6 a game). Jeff's losses come from which line Rai Beat Leojin goes on (games 418, 420, 421, turn 4: line 0 won 57 to 90, the line he chose 12 to 38) and passing battles that Beat Burst: Strike of the Living Body or The Going Loop won (433, 436). Card scores: Lively Student Akana +25, Harmony and Cheer +23, Lightning Strike +22, Jin and Leo Thundering Together +21; Enra Monsieur -39 (4 times). The Normal CPU's misplays (414, 415): Clunker Car played where Lonesome Old Man's House was best (2 times, -33) and the charge choice.

Learned and switched on (W in src/sim/cr/ai.ts, WEIGHTS in src/sim/hq/ai.ts; all read from the card text, none by card name):
- CookieRun `ifSel` 1 (a bug in how the bot values effects): "If ..., select ... That Cookie receives 2 damage." When the If held and its first step was a select, the steps after the select were worth nothing, so the bot never paid for such effects (Stormbringer Cookie's On Play and its paid damage, and every card written the same way). Now they count.
- CookieRun `saveSelf` 8: an effect that returns my own Cookie to my hand is worth taking when that Cookie would most likely faint before my next turn (it keeps the card and keeps it out of my break area). Leek Cookie said no 5 times, -46 each.
- CookieRun `trapIdle` 1: a Trap whose work is taking damage off, and whose condition is not met right now (Winding Key Shield needs my break area at LV.5), saves nothing even when the Cookie would faint: weighed like any Trap that does not save. Not for Traps that save another way or reveal a card first (Perfect Ending Pose: counting it cost Arena Blue 45 and 39 of 100).
- All three are kept out of Hard and Expert's sample games (`exOut`), as on 2026-12-09: `trapIdle` inside the sample games dropped Expert from 476 to 457 on the stored win chances; outside them Expert is unchanged and Hard gains 14.
- 100-game checks, new against old (Normal): mirrors Starter Deck Yellow 55, Guardian Winds 45 and 50 (seed 2), Arena Yellow 60, Arena Blue 55 and 45 (seed 2); lab against the frozen copy of main 42 and 49 on two seeds (the copy against itself gives 43 on the first seed). `mirror.ts` now takes `--seed=N` for a second batch.
- Haikyu `evLater` 1: in a free step, an Event that its own text also allows in a later phase of this turn waits for that phase unless the point is short now (read from the card's timings). Normal 4,280 to 4,288, Hard 884 to 886, Expert 889 to 891; 100 games new against old: 50.
- bot-test: 4 new positions (games 391, 399, 402); each fails without its rule.

Tried and left as is:
- HORO-BEAT: no change today. The leaks left are one-offs (which line Rai Beat Leojin goes on, passing a battle an effect Waza wins, which card is charged).
- CookieRun: game 391 turn 15, paying Stormbringer Cookie's 2 damage when the attack just fainted their last Cookie wins in the sample games (93 against 76) because the engine resolves the damage after their new Cookie comes in. The bot sees no target and skips. Whether that order is right is a ruling question (asked in the report).

Expert against Jeff so far: CookieRun 8 of 51 (16%; 0 of 5 today), Haikyu 35 of 83 (42%; 10 of 14 today), HORO-BEAT 112 of 164 (68%; 15 of 18 today). Beginner beat him 2 of 4 in CookieRun, HORO-BEAT Normal 2 of 7.
Checks: rules-test, cards-test (143), bot-test, `npm run bot:check`, tsc and the build pass. `ai-2026-12-06c.ts` refreshed. Shadow score not re-run (reference only).

Jeff's rulings on the two questions of the 2026-12-10 report:
- Mala Sauce Cookie (BS9-025): "yes": in its owner's turn the FLIP's +1 HP can go to any of their Cookies, the one it was attached to included. That is what the game does since this morning's fix; no change.
- An attack's "Then ... select 1 of your opponent's Cookies ... 2 damage" after the attack fainted their last Cookie: it hits nothing; it does not wait for the Cookie they put down next. Checked by replaying game 391 turn 15 and paying Stormbringer Cookie's extra cost: no damage is dealt, then the CPU plays Dark Choco Cookie. The engine already resolves the attack's "Then" before the replacement (7-1-3-2-2, then settle), so no change. The report's guess that the game waited for the new Cookie was wrong: the 93 against 76 in the sample games there was luck (paying 1 energy for nothing), and the bot skipping it is right.

### Daily study, 2026-12-11: games 442 to 502 (no new reviews)

New records above the last ones studied (CookieRun 427, Haikyu and HORO-BEAT 441, reviews 228), saved in `tools/cookierun/records/2026-12-11.json`, `tools/bot-lab/records/haikyu-2026-12-11.json` and `tools/bot-lab/records/horobeat-2026-12-11.json`. The workspace still cannot reach the database host: the rows were copied from the Neon connector's answers (each distinct deck once, by its md5) and every record was checked against an md5 of its whole match column (all 61 match). No online games, no new reviews.
- All 61 were played on 2026-12-10 between 00:32 and 23:18 UTC, after #91 (25ea2b6) went live, and all replay to the end with the right winner on main (25ea2b6). No old engine needed.
- CookieRun, 2 games against Expert, Jeff won both: 443 (his EmTeeSee, an edited copy, against a purple Moonlight deck: Moonlight, Silent Salt, Salt Cellar, Stardust and Starfruit Cookies, read as "Sacrifice engine") and 461 (EmTeeSee mirror). Every card in both decks was already read in earlier studies.
- Haikyu, 3 games: 456 (Expert won), 457 (Jeff won, Expert), 493 (Normal won).
- HORO-BEAT, 56 games: Expert 18 (442, 458 to 460, 470, 481, 482, 485, 492, 494 to 502; Expert won 9), Normal 38 (444 to 455, 462 to 469, 471 to 480, 483, 484, 486 to 491; Normal won 11). Many new decks of Jeff's against Normal, and five recorded decks with Thousand-Year Tree Spirit Kyodama.
- Records studied so far: CookieRun as before plus 443, 461. Haikyu and HORO-BEAT: ids 4 to 502. Reviews: 179 to 219, 227, 228.

Scored (every play of both players, at most 100 sample games an option): `tools/cookierun/swing/swing_443_461.jsonl` (175 positions that matter), `tools/bot-lab/swing/horobeat_2026-12-11.jsonl` (1,555), `haikyu_2026-12-11.jsonl` (170).

Bot score (positions that matter: the winning play found, win chance given away per position). Hard and Expert at 60 sample games a move.

| | before | after |
|---|---|---|
| CookieRun Normal, all 3,352 positions | 2,014 (60.1%), 6.3 | 2,017 (60.2%), 6.3; replace 147 to 150 of 310 (given away 9.6 to 9.4) |
| CookieRun Normal, the 2 new games, 175 | 99 (56.6%), 6.0 | 102 (58.3%), 5.9 |
| CookieRun Hard / Expert, new games | 102 / 110 | 104 / 111 |
| HORO-BEAT Normal, all 7,815 (no change published) | 5,181 (66.3%), 6.3 | same |
| HORO-BEAT Normal / Hard / Expert, new games, 1,555 | 994 / 1,164 / 1,162 | same |
| Haikyu Normal, all 5,636 (no change) | 4,428 (78.6%), 3.4 | same |
| Haikyu Normal / Hard / Expert, new games, 170 | 140 / 143 / 144 | same |
By kind, HORO-BEAT Normal (all): main 1,741 of 2,712, charge 1,282 of 2,384 (7.3 given away a position, the most), battle 1,379 of 1,726, check 541 of 636, pick 232 of 349. Haikyu new games: enter 80 of 99, free 34 of 38, pick 10 of 15, start 10 of 11. CookieRun new games: main 40 of 71, replace 3 to 6 of 17, support 13 of 31.
The players themselves on the new games: CookieRun Jeff 75 of 118 of his positions, the CPU 40 of 57; Haikyu Jeff 77 of 95, the CPU 68 of 75; HORO-BEAT Jeff 538 of 803, the CPU 537 of 752.

What the winners did and why the losers lost:
- CookieRun: Jeff's key plays were Millennial Tree Cookie's On Play bringing a Cookie back from his break area (+14, "yes" 82 to 100), Eternal Sugar Cookie taken back (80 against 42) and its attack (+29), Mozzarella Cookie's attack (+44 a use), and leaving the place empty in game 443 turn 18 (70 against 35). Expert's misplays in 443 (it lost): turn 2 ended the turn instead of playing Salt Cellar Cookie (38 against 56), and it put Black Sapphire Cookie in support and discarded Blueberry Pie Cookie where Stardust Cookie was better. In 461 Expert gave away almost nothing (0.9 over the game): Jeff simply played better lines with the same deck.
- Haikyu: Jeff's two losses came from declaring Lost where Hajime Iwaizumi could still enter at receive (493, 19 against 66) and receiving at the start where a block won (456, 24 against 67). Card scores: Morisuke Yaku entering +10 (57 times), Lev Haiba +8; "—WE ARE THE BLOOD" -4 again.
- HORO-BEAT: Jeff's losses against Expert came from charging the wrong card and summoning where ending the Summon Phase won (488 turn 6: Raiju Leo charged, 9 against 76 for Ippon-Datara; Great Kappa Gatara played, 12 against 78 for ending), and from 458 turn 5 (ending the Summon Phase where Stray Inugami won, 19 against 63). His winning plays: ending the Summon Phase in 492 and 500 (63 and 90, the rules would have played a Horobeat), Illusion Healer Nanao's Boost in 451 (+87). The Normal CPU lost mostly by where Thousand-Year Tree Spirit Kyodama went (472 turn 5: line 1, 24 against 96 on line 0) and by keeping Kyodama in hand: charging it was best 20 times (23 to 35 points each). Expert's one big misplay: 500 turn 6, passing where "Is It 1?! Is It 2?! Which Is It?!" won the line (35 and 45 against 100). Card scores: Horobeast Leo's Boost +25, Snoozing Jumbo and Keukegen Boosts +18, Raijin Overbeat Leojin +18, Faceless Rider +16, Horobeast Shinazui +16 (131 times); Ippon-Datara -7 (58), Raiju Mom's Boost -10, Thunder and Wind Raging Surge -10.

Learned and switched on (CookieRun W):
- `bigBack` 3: the rule "a LV.3 is not the Cookie that takes a fainted one's place" does not hold for a LV.3 whose On Play takes one of my Cookies back out of my break area (plays it, or returns it to hand) when one there fits: it gives those levels back and brings another card. Read from the card text (a revive or recover step from the break area), not by name; today's cards: Millennial Tree Cookie BS4-038 and BS11-035. Normal 2,014 to 2,017 (replace 147 to 150); 0.01 to 6 the same, 10 and more 2,015. Kept out of Hard and Expert's sample games (`exOut`): inside them Hard 102 to 101 and Expert 110 to 108, outside 104 and 111. Mirror of Jeff's EmTeeSee (scratch only, the deck is not copied into the repo), 100 games new against old: 57, and 59 on a second seed. The lab test decks have no such card (lab against the frozen copy: 41 with or without it, seed luck as on 2026-12-09). bot-test: games 461 turn 14 and 443 turn 6 (both fail without the rule).

Tried and left off:
- HORO-BEAT `farGap` (with `farPlain`, `farKeep`, `farOut`, `farOver`): a Horobeat with no text besides its Power that costs 5 or more Ena beyond the Ena charged is charged first (Kyodama). The win chances like it: Normal 5,181 to 5,217 (charges 1,282 to 1,318, nothing else down), Expert 1,162 to 1,180 on the new games, Hard 1,164 to 1,169. But Normal against Normal on the five recorded Kyodama decks, 100 games each: 45, 46, 43 (gap 6 and 7 the same; counting what an Overbeat saves: 45, 42), and Expert against Expert 48 of 100. The games and the judge disagree, so it stays off; the likely reason is that against the bot a late Kyodama Overbeat wins lines, which the positions from Jeff's games do not show. Lowering `soonLate` for every far card was worse (4,993).
- HORO-BEAT battles: passing where an effect or power Waza wins is still the biggest leak after charges (89 positions in all files, spread over 25 Waza, no single rule); left for a later study.
- Haikyu: nothing repeats (each leak once or twice).

Expert against Jeff so far: CookieRun 8 of 53 (15%; 0 of 2 today), Haikyu 36 of 85 (42%; 1 of 2 today), HORO-BEAT 121 of 182 (66%; 9 of 18 today). HORO-BEAT Normal beat him 11 of 38 today, Haikyu Normal 1 of 1.
Checks: rules-test, cards-test (143), bot-test, `npm run bot:check`, tsc and the build pass. `ai-2026-12-06c.ts` refreshed. Shadow score not re-run (reference only).

### Per-set card check (Jeff 2026-12-11: "test all the cards slow per set")

`npx tsx tools/cookierun/set-check.ts BS1 [BS1-013]` plays every card of a set on a test board, one way of using it at a time (played from hand, each skill, each attack on a LV.3 and on a LV.1, as a FLIP HP card, as a Blocker, fainting, when attacked, at the end of the turn, Item, Trap with one of your Cookies on 1 HP, Stage placed and used, Extra Deck), and writes the log plus what changed on the board (hands, decks, trash, break area, support, HP, effects). Each card is then read by hand against its text.
| Set | Cards | Result |
|---|---|---|
| BS1 | 78 | All correct. Log improvements: a discard step and HP paid as a cost now show in the log; an attack cut that lasts into the opponent's next turn now says so. |
| BS2 | 81 | One bug fixed: Mango Cookie (BS2-025) drew but never discarded ("If you did" was not set by a draw; it is the only card with that wording). Question for Jeff: Blackberry Cookie (BS2-011) can be used when the break area cannot reach the LV.3 total; it then does nothing (cost paid). Jeff: correct, paying for a skill is always allowed even when the skill then does nothing. |
| BS3 | 121 | One bug fixed: Golden Cheese Colosseum (BS3-046) did not save a player whose last Cookie fainted: the game ended before the Trap's "during this battle" effect, and the official FAQ line about an empty battle area stopped the play from the break area. Now the loss waits for that effect, and the effect is finished as written because the battle area had a Cookie when the Trap was used (same as Jeff's Truffle ruling). Log lines added: Blocker banned for the turn; a Cookie put on the top or bottom of a deck. Cards checked again on boards that let them work: Cheesepad Tablet (LV.2 in hand), Age of Heroes and Kingdoms (five colors), Smoked Cheese and Bittersweet Incense (free battle slot), Golden Cheese from the break area, Stardust on a 1 HP Cookie, Kumiho with 5 [P] in the trash. |
| BS4 | 111 | No rule bugs. Log lines added: a Cookie paid to the bottom of a deck (Sea Fairy, Black Pearl, Sorbet Shark), a whole hand discarded (Peppermint), cards returned from the trash to the deck (Wizard). Checked again on fitting boards: Chili Pepper (knock-out draw and discard), Kumiho (only target with a [Y] LV.3 beside it), Rye on a 1 HP Cookie, Scovillia Training Grounds, Tide Shards, Lilybell with a free slot. Question for Jeff: Essence of Rejuvenation (BS4-040) with your only Cookie as the cost: today the LV.3 is not played from the break area (official FAQ line, Items do not use the Truffle ruling) and you lose if you have no Cookie in hand. Jeff: "The effect plays out and the LV.3 comes into play": Items and Traps now use the Truffle ruling too (`began` set when they are played). Jeff also restated that break LV.10 ends the game at once at any point; tested with Colosseum waiting (still ends). Reading "Then" as part of the "If" (Rain Deity BS4-031, Moonlight Shards BS4-107) kept as before. |
| BS5 | 111 | No rule bugs. Log lines added for every cost that moved cards silently (support card to trash or hand, top of deck to trash, hand card to the bottom of the deck, card into the support area, this Cookie into the break area, trash back to deck) and for support cards set active (Croissant, Longan Dragon). Checked again on fitting boards: Croissant and Longan Dragon at the end of the turn, Squid Ink with 4 cards to discard, Yogurt Cream put in the trash by Milky Way's cost. Question for Jeff: Pirate Cookie (BS5-085) "if your opponent's Cookie faints ..., this Cookie gains +1 HP. Draw up to 1 card": today the draw happens every attack (only the HP needs the faint). Jeff: yes, the draw also needs the faint. Fixed with a text rewrite (only card worded this way; all other cards read the same as before). |
| BS6 | 107 | No rule bugs. Log lines added: cards milled from a deck are named (every mill effect), a Cookie taken out of the opponent's break area (Croissant BS6-039), Cookies returned from the break area to the hand, a Cookie returned to hand as a cost (Maple Taffy, Schneeball). Checked again on fitting boards: every "when played from the trash" Cookie (Peeled Carrot, Schneeball, String Gummy, Toothpaste, Currant Cream, Crowberry) through Wild Strawberry, TBD Machine Room after a trash play, Timecraft Garage at the end of the turn, Croissant BS6-039 with a Cookie in the opponent's break area. |
| BS7 | 108 | Two rule bugs fixed. (1) "A Cookie that does not have [Skill]" was read but never checked (Milk BS5-036, Bellflower BS5-048, Cream Puff BS5-076, Creme Knights Preceptor BS7-036, Cream Jelly Worm BS11-097): now a Cookie with any printed ability other than its attacks (a FLIP card's FLIP effect aside) does not qualify. (2) Official FAQ (Twizzly Gummy Cookie): when the only Cookie in the battle area faints, its "when this Cookie faints" effect can still play a Cookie from the trash or break area, then the replacement from hand follows (`began` is set for faint and trashed effects). Log lines added: a Cookie placed in the support area (Choco Drizzle and other moves from battle, deck, hand, trash or HP), cards picked from a look at the deck and the rest trashed. Checked on Arena boards: Raspberry (Blocker ban), Chili Pepper (+1 effect damage), Pudding a la Mode, Strawberry Crepe, Mint Choco, Temple of the Sun, Lemon after an Arena Cookie went to the break area, a Cookie played from the support area by Cookie Games Stadium (Licorice rests 2). |
| BS8 | 123 | No rule bugs. Log lines added: a Cookie kept rested through the next Active Phase (Frost Queen, Icicle Yeti, Snowflake), a support card frozen (Adventurer BS8-042), "discard any number" (Snowfall Lantern Tree) and the discard-or-HP choice. Checked on fitting boards: the four "[Your Turn] when this Cookie faints" Cake Hounds and Wolf through Cake Hound's Crown, Adventurer played from the break area (the frozen card stays rested), The Ivory Pagoda (+1 attack cost at 6 support cards), Dark Cacao Cookie played from the trash by Crunchy Chip, the Extra Cookies' play conditions (Will of Nature, Peak of Apathy). Known small gap: with the opponent's Timekeeper Cookie (BS6-010) in play, Smoked Cheese Cookie's (BS8-034) skill is still offered, but it does nothing (its cost cannot be paid), same end result as the FAQ. |
| BS9 | 118 | No rule bugs. Log lines added for the remaining silent moves: support cards returned or trashed by an effect (Carameleon, Cream Ferret), the opponent trashing a support card (Clover), a Cookie or hand card put on the top of the deck (Ice Juggler, Black Raisin, Towerkeeper, Captain Caviar), effect damage cuts (Icicle Yeti), damage caps, the HP-adding ban (Truthless Recluse), a card added from hand to HP (Vampire), the opponent's chosen discard, whole hand shuffled into the deck. Checked on fitting boards: Shadow Milk Cookie BS9-102 discarding a Chess Piece (its own effect fires, the opponent discards), Knight Cookie BS9-012 at the end of the opponent's turn, Nosy Wizard's refresh with no Cookie placed. |
| BS10 | 123 | No rule bugs. Log line added: a support card added to a Cookie's HP (Freedom Blooms Again). Checked on fitting boards: Hollyberry BS10-021 cannot attack at 3 HP or less, Licorice BS10-109 mills 3 when Seaweed's cost puts it in the trash, "if you refreshed during this game" after a refresh (White Ghost draws 2 and the opponent discards, Truffle gets +1). |
| BS11 | 116 | No rule bugs. Log lines added: both trashes shuffled back (Dream Traveler's Hourglass, which goes to the trash first per rule 2-5-3 and is shuffled in too), a Cookie's LV set for the turn (Licorice BS11-092). Checked on fitting boards: Dark Cacao BS11-087 gets +2 HP when Crunchy Chip plays it from the trash, Espresso BS11-079 alone plays a Cookie from the trash. |
| BS12 | 112 | No rule bugs. Checked on fitting boards: Strawberry Crepe BS12-014 stays rested without another [Arena] Cookie. Note: BS12-021 has two cards on the official list (Mango Cookie and an alternate printing named Greenbell Cookie); the simulator already treats number + name as the card, as decided 2026-12-07. |
| BS13 | 111 | No rule bugs. Added this session with tests for every new wording; the per-set run shows the face-up HP choices, discards and FLIP support counts working. |
| P | 157 | One bug fixed: "if this Cookie's HP was reduced during this turn" (White Peach Cookie P-093) missed HP paid as a cost when nothing had looked at the HP before; HP counts are now noted before every cost is paid. Every other promo skill that did nothing on the test board had its condition unmet (checked one by one), and Caramel Choux P-175 works after Bacon Roll P-163 sets it active. |
| ST1 to ST11 | 224 | No rule bugs. The only skills that did nothing had unmet conditions or an optional draw the test declined (Sour Belt ST4-007 draws when asked). |
All sets checked (2026-12-11).

Second pass (2026-12-11, Jeff: "are you sure every card plays out by its card text?"):

- `set-check.ts --force-if` runs every card with each "if" forced true, so the part behind the condition always shows; the forced and normal reports were compared for all 25 sets and each new line read against the card text.
- About 75 cards changed nothing when forced (the condition needs a board the checker does not build). Each got its own board with the condition really true (scratch scenarios) and passed.
- Every "N or more / N or less" phrase in the card texts was matched against the compiled condition (all 35 odd ones use another condition kind on purpose), and the main condition kinds were tested on both sides of the boundary.
- The always-on abilities (52 cards) were tested true against false: attack bonuses, cost cuts on Traps, attack-cost changes, move locks, "can only attack this Cookie", end-of-turn damage.
- Fixed: Marzipan Cookie 2, 3 and 4 (P-025 to P-027) did not count as [Marzipan Cookie], so their double attack never happened. Names the site numbers ("Marzipan Cookie 2") now match the printed name.
- Fixed in the log only: a Cookie played with a set HP showed its printed HP (Golden Cheese Cookie BS3-025 said 3 HP, had 1); support cards trashed by Beet Cookie / Collapsing Floor; the Soul Jam put onto HP by Heart Stained With Lies; Winged Tree's skill tax; face-up cards put on HP (Licorice Cookie BS12-109).
- Fettuccine Cookie (BS8-043) checks at the moment it is used whether a LV.3 Cookie came out of the break area this turn ("has been played").
- 20 cards read "If X, do A. Then, do B." and the game does B only when X is true. Jeff confirmed (2026-12-11): yes.
- Fettuccine Cookie: Jeff confirmed it does not work if the LV.3 Cookie comes out after Fettuccine is used.
- Smoked Cheese Cookie (BS8-034) under the opponent's Timekeeper Cookie: Jeff's ruling, the skill is not offered at all (`moveLocked`).

### 2026-12-11, later: Jeff's review of HORO-BEAT games 503 to 505 (Expert, green Shinazui deck both sides)

Records 503 to 505 (played after #93, replay on main) saved in `tools/bot-lab/records/horobeat-2026-12-11b.json`, scored in `tools/bot-lab/swing/horobeat_2026-12-11b.jsonl` (57 positions that matter). Expert won 503, Jeff 504 and 505. The judge says Expert gave away little (0.1 to 0.5 a game), but Jeff pointed at plays it cannot see well: many come late with more than 14 options (swing.ts skips those) or in positions already won or lost (every option near 100 or 0).

Jeff's points, and what was done:
- Settling for a tie with a Horobeat that has Double Damage or a win effect (503 round 4: Horobeast Jumbo at 19,000 all with Boosts left; 504 round 2 and 505 round 2: Strike First! Shinazui & Sho, whose win makes them discard; 504 round 6: Blaze Overbeat Shinazuisho, "even if you are sure to lose this round, still win that line"). `tieRich` 1: switched on; Normal battles 1,388 to 1,396 of 1,738. All levels now break those ties.
- Hitodama Morun's Over Trigger put on a line that dies for sure (504 round 5). `freeLine` 5: switched on; checks given away 3.7 to 3.4.
- Ending the Summon Phase as First Player with Ena and cheap Horobeats in hand (503 round 4, 504 and 505 round 3: "should have played Keukegen on line 2 at least"). Normal already plays a Horobeat there; Hard and Expert end because their sample games rate ending higher (503 round 4: 87 against 68 for Keukegen, 100 sample games). Not changed: the judge disagrees. Open question for the next study (the sample games' own habits may be the blind spot).
- Overbeating a line already won and hard-casting Horobeast Jumbo for 8 (503 rounds 7 and 8); Shinazui-sama then Horobeast Shinazui plus Keukegen (503 round 5). Tried as `overWon`, `bigNew`, `stepUp`/`stackCheap`: the win chances and 100-game checks did not show a gain (details in WEIGHTS), left off.

Bot score, HORO-BEAT Normal, all 7,872 positions: 5,220 to 5,227 (66.4%), given away 6.3 to 6.2. Hard / Expert on the 2026-12-11 games (1,612 positions, 60 sample games): 1,210 / 1,207 before, 1,208 / 1,214 after. Normal against old Normal, 100 games: 51, 52, 50; Expert against old Expert: 46, 52. bot:check, tsc, build pass.

### 2026-12-11, evening: HORO-BEAT position judge (experiment, off)

Jeff: "if the bot can't see two-card or multi-card plays, change that in all our games"; HORO-BEAT first.
- Whole-turn planning (branch `claude/horobeat-turn-plans`, off): plans picked by a quick board reading. Expert with it against Expert without, 100 games at 60 sample games: 47 and 53. On Jeff's game 503 positions it picks the same plays, because the sample games (played with the Normal habits) rate them highest.
- A position judge (this branch, off): `judgeFeatures`/`judge` in src/sim/ai.ts, a logistic model of the board at the start of a round (Hearts, lines won/lost/open, power, Double Damage, hand, Ena, deck, First Player), fitted on 375,000 positions of 30,000 Normal self-play games (`tools/bot-lab/judge-data.ts`, `judge-fit.py`): 64% right on held-out games. Expert's sample games stop `judge` rounds after the choice and the judge reads the board (`expert:judge=N` in the lab).
  100 games against Expert without it: judge=1 (one more round played) 54 and 54 at 60 sample games a move; judge=2 55 and 54; but at 200 sample games 47 and 53 (even), and judging right after the current round 30 and 31 (much worse). On Jeff's positions it still picks the same plays.
  Learned: a judge this simple does not beat playing the game out once Expert has enough sample games. Next: a richer judge (line by line margins, Waza and Boosts in hand, Ena left), trained on stronger games; and the summon habits themselves, since Hard and Expert keep the Normal habit's choice in the Summon Phase unless the sample games clearly beat it.

### 2026-12-11, night: the smarter board reader, switched on for HORO-BEAT Hard and Expert

Jeff: "A smarter board reader should fix the previous habits." The judge now reads, for each side: Hearts, lines won, lost, tied, open and held alone, power, Double Damage and win effects (also on won lines), downed Horobeats, Barrier, how close each contested line is, the hand (Waza and their power, Boosts, Horobeats, the biggest one playable soon), Ena, deck, First Player and round; a small network (32 units, `src/sim/judge-net.ts`) instead of a straight sum. Fitted on 715,000 positions of 60,000 Normal self-play games on the 14 test decks and the 50 decks in the recorded games: 66.6% right on held-out positions (straight sum on the same features 65.3%; the first judge 64.5%).
Hard and Expert's sample games now stop one round after the choice and the judge reads the board (`judge: 1` in EFFORT, search.ts).
- Bot score, Expert at 60 sample games, all 7,872 HORO-BEAT positions: 5,982 (76.0%, 3.4 given away) to 6,211 (78.9%, 3.0); every kind up: charge 1,549 to 1,641, main 2,023 to 2,123, battle 1,519 to 1,540, pick 295 to 304, check 590 to 596. Hard on the 1,612 positions of 2026-12-11: 1,208 to 1,288.
- 100-game checks against the same level without it: Expert (200 sample games a move) 62, 55, 53 on the recorded green decks, 50 and 48 on the test decks; Hard (150) 55 and 47. judge 2 (two rounds): 51. Not worse anywhere, better on the recorded decks.
- Jeff's game 503: in round 4 Expert now puts Strike First! Shinazui & Sho on the empty line 2 instead of ending the Summon Phase, and in round 5 starts with Shinazui-sama (his "Shinazui-sama, then Overbeat to Horobeast Shinazui"). Still the same: hard-casting Horobeast Jumbo in round 8, and ending the Summon Phase in round 3 of games 504 and 505.
- Thinking time: Expert typically 142 ms a decision, slowest 427 ms (the limit is 900).
- Caveat: the held-out positions were split by position, not by game, so 66.6% flatters the judge a little. The judge learned from Normal games; training it on Expert's own games is the next step, then Haikyu and CookieRun.

### 2026-12-11, night: the HORO-BEAT judge retrained on Expert's own games (Jeff: "retrain on expert")

5,700 Expert self-play games (60 sample games a move, the judge on; test decks and the 50 recorded decks), 68,000 positions, added to the Normal data and counted 5 times over (`judge-data.ts --level=expert:sims=60`, `judge-fit.py --extra=...:5`). On held-out Expert positions: loss 0.623 to 0.617, right 62.3% to 62.5% (Expert games are closer, so harder to call than Normal ones).
- Expert with the new judge against Expert with the Normal-only judge, 100 games at 200 sample games: 53 (recorded green decks) and 56 (test decks).
- Bot score, Expert at 60 sample games, all 7,872 positions: 6,211 to 6,213 (main 2,123 to 2,134, battle 1,540 to 1,533). Hard on the 1,612 of 2026-12-11: 1,288 to 1,284. The same within luck.
- Jeff's game 503: round 4 goes back to ending the Summon Phase (the Normal-only judge put Strike First! on line 2); round 5 now plays Hitodama Morun on line 2; Horobeast Jumbo in round 8 and the round 3 endings of 504 and 505 unchanged.
- `expert:net=<file.json>` in the lab plays with another set of judge weights, for comparisons like this one.
Published because it wins more games at the same bot score; the round 4 case is open.

### 2026-12-11, night: the CookieRun position judge (Jeff: "do it for CookieRun first")

The same idea as HORO-BEAT's board reader. `judgeFeatures`/`judge` in src/sim/cr/ai.ts read, at the start of a turn and for each side: break area level (and flags for 6, 8, 9 and more), the Cookies in the battle area (how many, HP left, levels, the biggest attack, how many of the other side's Cookies it could faint, how many are active), support area cards and how many are active, the Stage, the hand (Cookies, FLIP cards, others), deck, trash, Extra Deck left; then whose turn it is and the turn. A 32-unit network (src/sim/cr/judge-net.ts) fitted on 1,251,000 positions of 40,000 Normal self-play games on the 8 test decks and the official starter decks (`tools/cookierun/judge-data.ts`, `tools/bot-lab/judge-fit.py --out=src/sim/cr/judge-net.ts`): 81.0% right on held-out positions (straight sum: 78.0%). CookieRun boards say much more about who wins than HORO-BEAT's.
Hard and Expert's sample games now stop two turns after the choice (the other player's turn and back) and the judge reads the board (`turns: 2` in EFFORT; `expert:48:j2` in lab.ts, `--turns=N` in swing-bot.ts).
- Expert against Expert without it, lab, 48 sample games a move: 32 of 50 and 30 of 50 (62 of 100). Three turns: 29 of 50.
- Bot score, all 3,352 CookieRun positions at 60 sample games: Expert 2,206 (65.8%, 4.8 given away) to 2,227 (66.4%, 4.6): main 823 to 851, target 220 to 228, flip 66 to 69; support 339 to 331, replace 180 to 176, trap 104 to 101, optional 120 to 117. Hard 2,081 to 2,098 (main 793 to 802, take 81 to 86, nothing down).
- Hard against Hard without it, 24 sample games: 24 and 23 of 50 (even; Hard keeps the rules' move unless clearly beaten).
- rules-test, cards-test (210), bot-test, bot:check, tsc, build pass. `ai-2026-12-06c.ts` refreshed.
Next: train it on Expert's own games, as for HORO-BEAT; then Haikyu.

## Meta decks to build, one set per color (Jeff, 2026-12-11)

Jeff wants a meta-worthy CookieRun deck for each of these. Follow his deck rules: 24 to 30 Cookies, 12 to 16 FLIP (12 to 14 with Stages), Stages 0 or 3 to 4 of one Stage, 10 to 12 Traps (12 when there is room), Items at most 8, a full 6-card Extra Deck with 1 Avatar of Destiny (not in Shadow Milk decks).

- Red: New Standard Red with BS13, Hollyberry, Burning Spice with the Cake Hounds, Fire Spirit with the LV.1s, Arena Red
- Yellow: Millennial Tree, Arena Yellow, Golden Cheese, BS13 Yellow, Eternal Sugar
- Green: Mystic Flour / Shadow Milk, Arena Green, Wind Archer, BS13 Green, Longan Dragon
- Blue: BS13 Blue, Arena Blue, Pure Vanilla, Shadow Milk, Sea Fairy
- Purple: Moonlight, Dark Cacao, Arena Purple, BS13 Purple, Silent Salt
- Black: Dark Enchantress, Arena Black, BS13 Black

Started: BS13 Red (Jeff's list tested 61% against the 8 test decks; the existing Red Arena deck 73%).

### 2026-12-11, late night: the CookieRun judge reads Jeff's questions, retrained on Expert's games

Jeff's questions for reading a CookieRun turn: enough damage to kill, or save some for Traps; who to kill first; can the opponent tuck it if it survives; what Traps to be wary of; force the opponent to spend Traps and support when no big damage is possible; heal FLIPs; is this a good end board; push damage from a risky board; will the opponent remove my Cookies or make me discard as his win condition; how many support cards he has next turn and how much damage he can do. "CookieRun is different from HORO-BEAT: a lot of reasoning and prediction, and being familiar with the opponent's deck is key."
Added to the judge's reading (judgeFeatures in src/sim/cr/ai.ts), for each side: the biggest attack it can pay next turn with all its support cards active and how many of the other side's Cookies that faints; Traps, heal FLIP cards, tuck cards, Cookie-removal cards and hand-discard cards of its deck list not yet used up (in hand, deck or face-down HP); and its deck's game plan. The search itself (sample games two turns deep) answers the rest.
- Normal data again (1,251,000 positions): held-out 81.0% to 82.5% right (loss 0.404 to 0.369).
- Expert data: 4,150 Expert self-play games (24 sample games a move, the judge on), 130,000 positions, counted 5 times over. On held-out Expert positions: 79.4% to 81.1% right (loss 0.403 to 0.370).
- Expert with it against the published Expert, lab, 48 sample games: 22 of 50 and 34 of 50 (56 of 100).
- Bot score, Expert, all 3,352 positions: 2,227 to 2,229; Traps 101 to 104, optional 117 to 123, discard 116 to 122, flip 69 to 70; main 851 to 848, replace 176 to 172, target 228 to 224, support 331 to 328.
- The frozen lab copy now has its own frozen judge weights (tools/cookierun/judge-net-pub.ts).

### 2026-12-11, latest: deck styles, openers, finishers, threat, and an imagined opponent that thinks (Jeff)

Jeff: "Deck plan: we should be flexible, there will be much more in the future, we can't lock ourselves to these options only. Also take note of openers (good Cookies to start with) and finishers (Cookies you would usually play when the game ends this turn or the next, making sure they don't die). In the habits, add to the target choice the threat level of the card. The imagined opponent should also play like Expert."
- **Styles instead of one plan** (plan.ts `STYLES`, ai.ts `fits`): a deck now fits every style its cards ask for, the main one first (Black Arena: Special Play bodies + Sacrifice engine; Black DEC: Special Play boss + Sacrifice engine; Glorious Moonlight ST10: Sacrifice engine + Blocker wall). A new kind of deck is one more entry in STYLES. A style read from the deck's color and not its cards (All-out damage, from Red) is a fallback, only when no other style fits: as a second style of Flames of Immortality (ST6, a Blocker wall) it lost the mirror 40.2% of 4,000. Mirrors, 4,000 games each, all styles against the main style only: Glorious Moonlight 52.4% and 53.5% (two seeds), Black Arena 49.8%, Black DEC 49.8%. Normal against the published Normal: 50.6%. On (`multiStyle` 1). The judge still reads the main style only (it was trained that way).
- **Openers** (plan.ts `openers`/`openerIds`, shown in each plan): the LV.1 and LV.2 Cookies with the most HP and a cheap attack, bent by the styles (a break-area engine and an all-out damage deck start with a LV.1, a tuck deck with a LV.2). Using them for the first Cookie (`opener` 3 or 10) or redrawing a hand without one (`mullOpen`): 50.0% to 50.1% of 4,000 games against the published Normal, start positions in the recorded games 6 of 9 either way (given away 4.2 to 5.1). No measurable difference: shown, but off.
- **Finishers** (`finisherCall`): a finisher next to a Cookie of mine comes down (`finGo` 70) when the game can end this turn or the next (one faint of theirs is LV.10, or I am at LV.8 or more), it can attack this turn, and it ends the game now or is unlikely to faint first. Holding them back until then (`finHold`) lost: 48.5% of 4,000 (Dark Enchantress Cookie is a finisher, and the boss deck wants her as soon as she can be paid for). With `finGo` against without: +0.2 and +0.4 points on the same 4,000 games (seeds 1 and 2): no measurable difference, kept on because it never measured worse. It must be able to attack this turn (bot-test, game 316: Black Lemonade Cookie swapped in unable to attack).
- **Threat** (`threat`): how much one of their Cookies can do to mine next turn (its best attack paid with all its side's support cards; a faint counts by what it costs me, up to the game) plus 1 for one of its deck's finishers. Added to the attack's target (`atkThreat` 3) and to Trap and effect targets (`tgtThreat` 2). Normal against the published Normal: 52.5% (seed 1), 51.5% (seed 2), 52.5% (seed 3) for atkThreat alone against 50.0%, 49.3% and about 50.6% without; with tgtThreat too 51.9% and 52.8%. Recorded games, Normal: 290 to 293 winning plays of 492 (main 104 to 107). On.
- All together, Normal against the published Normal: 52.6% (seed 1) and 51.9% (seed 2) of 4,000.
- Hard against the published Hard (lab, 24 sample games): 52, 56, 48, 53 of 100 (209 of 400, 52.3%, margin about 5).
- Expert against the published Expert (48 sample games): 46 and 56 of 100 (before the finisher must-attack fix), then 45, 48, 50, 46 of 100: 291 of 600 (48.5%, margin about 4). Looking for the cause, the new Expert against itself with one change off, 100 games each (tools/cookierun/ab.ts): finGo off 47, threat off 48, threat kept out of the sample games only (`thrOut` 1) 49, multiStyle off 52. No single cause; even, or 1 to 3 points weaker, not settled.
- **The imagined opponent that thinks** (`oppThink`, off): in a sample game the other player's first choice of its own turn is not left to habit; each of its rules' 3 best moves (`oppTop`) is played out in the same imagined game (dealt again from a remembered seed, checked to rebuild exactly) to the judge's horizon, and it takes the best for itself. Expert with it against Expert without, 40 games: at the same 48 sample games 24 of 40 (60%, margin about 15), but thinking 3.2 times as long; at about the same time (16 sample games against 48) 14 of 40 (35%). Off: more sample games beat a smarter imagined opponent at this budget, the same lesson as `:sharp` in HORO-BEAT. Worth another look once sample games are cheaper.

### 2026-12-12: whole-turn planning for Expert, in every game (Jeff: "decide the whole turn/combo, not one move at a time, for all games; Expert may take up to 5 seconds to plan the turn")

- **The planner** (`turnChoice` in each game's own search.ts; shared by all three games until 2026-12-13, when each game got its own copy): at its first choice of a turn Expert writes whole turns as plans (the rules' own turn, then the same turn with one choice done differently, then two; at most 16), in an imagined deal so it never uses hidden cards. Each plan is played out in sample games (the same imagined deals for every plan) to the judge's horizon, the best is kept and followed choice by choice; when the game goes where the plan did not expect, it plans again with the turn's time left. A plan step names what it does and with which card, not its place in the list. A turn: CookieRun the player's turn; Haikyu one turn of the rally; HORO-BEAT the player's Summon Phase (charging and every play; the Battle Phase goes back and forth by line and stays one choice at a time).
- On the site: up to 5 seconds a turn (`TURN_PLAN`, the first plan up to 3.5), switched on per game (`turnPlan`). Expert now thinks in a background worker (src/sim/cpu-worker.ts, cpu-async.ts), so the page does not freeze; the other levels answer on the page as before. Browser check: 40 CookieRun Expert choices in 5.1 s through the worker, the page's timer ticked 102 of about 103 times.
- Two bugs found by the first tests (HORO-BEAT 36.5%, Haikyu 10%): a plan was remembered by the game's seed, and the lab plays each seed twice with seats swapped, so the second game followed the first one's plan (now a plan is followed only in the game and position it was made in); and Haikyu's options often read the same ("Play into the Receive Area") with only the card differing (plan steps now name the card).
- Expert with planning against Expert without, after the fixes (lab, 60 sample games a choice, 500 a turn for the plans):
  - Haikyu: 53.0% of 200 and 55.5% of 200 (217 of 400, 54.3%, margin about 5). Typical turn 1.7 s, slowest 4.1 s on the build machine. **On** (`turnPlan` 1 in hq/ai.ts).
  - HORO-BEAT: 52.0% of 200 and 49.3% of 300 (50.8% of 500). No measurable gain. Off.
  - CookieRun (48 sample games a choice): one plan at 400 sample games 42 of 100; with a plan other than the rules' turn only when clearly ahead (`planTrust`) 40; at 1,200 sample games 52; planning again at every choice (`planEvery`, 150) 51. Even at best, with about 3 times the thinking. Off. Its one-choice-at-a-time Expert already reads every choice (xRead); the next try is to let the plans guide that thinking rather than replace it.
- Lab: `--ta=N [--trust] [--every]` in tools/cookierun/ab.ts, `expert:turn=N[:trust][:every]` in tools/bot-lab (ladder prints the planner's counts).

### 2026-12-13: CookieRun whole-turn planning, round two (Jeff: "planning the whole turn is the way for CookieRun Expert"; "the expert should come up with its own turn plans"; up to 7.5 s a turn)

All lab results are `tools/cookierun/ab.ts expert N`, A against B, every deck pairing, both seats. Lab sample games a choice: 48 unless said (the site uses 600).
- Quick look at the old planner (16 games each): it left its normal turn for another plan in 2 of 3 turns, on about 28 sample games a plan (mostly luck), and a plan broke mid-turn in 1 turn of 4 (draws, FLIPs).
- The plan as a guide (`planGuide`, `--guide`): thinking stays one choice at a time, the sample games play the rest of the turn by the plan. Plans written by the Normal habits: 51.0% of 200 (twice the time); at about equal time 45.0% of 200.
- **Expert writes its own plans** (`planThink`, `--think=N`): each step of a plan is the move that wins most in N sample games from that step of the imagined deal, over the rules' 4 best; other plans branch on its 2nd and 3rd best. think 24: 58.0% and 57.5% of 200 (seeds 11, 12); as a guide 58.0% and 55.0%. But about 4.5 times the thinking, and Expert at 200 sample games a choice (about 3.5 times) also wins 56.5% of 200. Planner against Expert 200: 51.0% of 200; think 12 at about equal time: 50.0% of 200.
- Not better: the imagined opponent picks its best of 3 replies in plan sample games (`oppThink:1`) 48.5% of 200 at 3 times the time; only Expert's own best turn (planMax 1) 26.5% (a sixth of the time); 4 plans 44.0% and, with one change each, 43.5% (half the time).
- Site timing (`--site`: Expert 600 sample games and 0.9 s a choice; A plans with up to `--tms` ms a turn, think 150, 4,000 sample games for the plans):
  - 5 s: 31 of 60 and 27 of 60 (48.3% of 120). It ran out of time in 262 of 480 turns: writing and weighing each had their own share and the thinking after a broken plan came on top.
  - Fixed: the whole turn keeps within its time (writing up to 45% of what is left, weighing up to 85% in all, thinking after the plan within what is left; `turnLeft`, `turnSpend`).
  - 7.5 s: 19, 21, 20 and 19 of 40 (79 of 160, 49.4%, margin about 8), with 1.7 times Expert's thinking time. Half its turns under 5 s, 95% under 7.3 s, slowest 8.2 s (4 tests at once on 4 cores).
- Conclusion so far: at site strength the planner, written by Expert, plays as well as one-choice-at-a-time Expert but not better, even with more time. More time helps at lab strength (48 to 200 sample games: 56.5%) but not at the site's 600. What limits Expert now is how the sample games are played (Normal habits) and how the board is judged, not how the turn is searched. Planning stays off on the site (`turnPlan` 0).
- Speed: a sample game from turn 7 to the judge takes about 2 ms (replaying the match to the choice about 20% of it); no single hot spot in the engine.
- **Switched on for the site** (Jeff, 2026-12-13: "turn on turn planner already and publish"): CookieRun Expert plans its whole turn, Expert writing its own plans (`turnPlan` 1, `CR_PLAN` = up to 7.5 s a turn, each plan step by 150 sample games). Measured even with the one-choice-at-a-time Expert at site timing (49.4% of 160). Site-path check: one game's Expert turns took 1.6 to 6.4 s. Haikyu keeps 5 s.

### 2026-12-13: Haikyu study of Jeff's newest games (Jeff: "study the winning plays of the player or what the expert bot could have done better")

- **Records**: 67 Haikyu games saved since the last study (ids 530 to 731), in tools/bot-lab/records/haikyu-2026-12-13.json. All 67 replay to the end with the recorded winner. Expert: Jeff 36, CPU 15 (71%). Normal 6 to 6, Hard 2 to 1, Easy 1 to 0.
- **Scored positions**: 6,951 in tools/bot-lab/swing/haikyu_2026-12-13.jsonl (Normal-habit playouts, 30 a choice, 100 to confirm).
- **Expert chooses about as well as Jeff**: at Jeff's own 1,923 positions Expert (one choice, 60 sample games, no plans) picks a winning play 1,606 times, Jeff 1,520. Over all 3,492 bot positions Expert 2,947 (84.4%, 2.0 given away a choice), Normal 2,772 (79.4%, 3.8).
- **Jeff's decks explain most of his wins.** He picks the CPU's deck on the play page. Same pilot (Normal), 400 games a pairing, margin about 2.5: his 21248982 against 3cae5ab4 79.5% (he won 8 of 8), 4e5fc47e against 31445cee 79.8%, 9f02d809 against 31445cee 80.5%, b02629f4 against 68a7c937 87.0%. With equal pilots he would have won about 31.7 of the 51 Expert games; he won 36 (about +8 points, margin about 7: not clearly better play).
- **Jeff's winning habit the bot lacks: Declare Lost.** He declares Lost often (171 of his choices that offered it) and wins with it, for example keeping cards so the CPU decks out (game 682). By the judge it beats the bot's play in about 1% of positions (Normal 97 of 9,899, mostly when the opponent has no Score card left).
  - `hopeLost` (Normal: declare Lost when the receive or block cannot reach the Offense Point and nothing in hand helps), judged over 9,128 positions: off 78.9% winning plays, on 78.5%, on but not with an enter skill 78.8%. No gain. Not kept.
  - `lostPlan` (Expert's whole-turn plans may give up the set now, needing a clear win): Expert with it against Expert without, 60 sample games a choice and 500 a turn, 4 seeds of 60: 30, 26, 30, 22 of 60 (108 of 240, 45.0%, margin about 3). Worse. Not kept.
- Smaller Expert leaks seen (60 sample games, no plans): starting with a block where a receive wins (13 positions, 20 points given away), Event cards in the Free Step (BUNCH READ BLOCK not played 5 times; MONOPOLY, FIRST TEMPO played where Continue was better). Not fixed: too few positions to tune on, and the site's Expert thinks longer and plans whole turns.
- No bot change this time.

### 2026-12-13, later: the Haikyu practice decks rebuilt (Jeff: "rebuild the decks to its best form")

The computer plays the practice decks (src/sim/hq/decks.ts `HQ_PRACTICE`), which were built by a formula. Rules allow any number of copies; 40 cards, at most 8 Events.
- Field: Jeff's strongest decks from his games (4e5fc47e Nekoma, 9f02d809 Inarizaki/Nohebi, 21248982 Youth, b02629f4 Aoba Johsai, a55d3940 Karasuno, 300fa3e8 Karasuno/Nohebi).
- Start: the strongest known deck of each school against that field (51 decks, hard:sims=12, 120 games each): Karasuno player-5, Fukurodani Jeff's 0b2b77e0, the others the ecoeco standards.
- Improved by one- and two-card swaps with the Normal pilot (60 candidates a round on shared seeds, the top 4 re-checked on fresh seeds, kept only when 0.6 points better), cards of the school only (Date Tech keeps one other card from its start).
- Check, hard:sims=12, 300 games each, fresh seeds (margin about 5.5):

| School | Old, Jeff's decks | Start, Jeff's decks | New, Jeff's decks | Old, test decks | New, test decks |
|---|---|---|---|---|---|
| Karasuno | 27.3% | 68.7% | 77.7% | 27.3% | 78.0% |
| Nekoma | 51.0% | 52.7% | 77.3% | 51.7% | 73.3% |
| Aoba Johsai | 48.3% | 69.3% | 73.3% | 48.0% | 68.3% |
| Inarizaki | 41.7% | 56.0% | 75.0% | 42.3% | 72.3% |
| Shiratorizawa | 38.3% | 53.3% | 67.3% | 41.7% | 73.7% |
| Fukurodani | 17.0% | 53.7% | 71.0% | 23.0% | 73.0% |
| Date Tech | 44.7% | 55.0% | 71.0% | 51.0% | 80.7% |

- Lesson: decks improved with the Normal pilot held up with Hard this time because each change had to win again on fresh seeds; the climb script is not in the repository (one-off).

### 2026-12-14: Haikyu Expert plan search (Jeff: "but plan whole turn is better")

The daily study (2026-12-14, games 742 to 899) found Expert finding fewer winning plays with the whole-turn planner than thinking one choice at a time (1,644 against 1,732 of 1,977 key spots) and proposed switching planning off. Jeff kept planning: fix the planner instead.
- Why the planner missed plays: its plans (writePlans) branch only on the first two other options at each choice, and those come in the order of the options list, not by strength. A receiver or attacker further down the list was never weighed, while one-choice thinking weighs them all. (The key-spot score itself plays every option on by the Normal habits, which is how one-choice thinking judges too, so it leans its way; games decide.)
- **Plan search** (`climbPlans` in hq/search.ts, `planClimb`): the rules' whole turn, plus every turn that makes one of its choices differently (every option of block or receive, every card for every area, the Events of the free steps, an effect's yes or no), the rest by the rules. All weighed together in sample games, then every way to change the best two turns again, weighed again (2 rounds, up to 48 turns a round, the same 4,000 sample games and 5 seconds a turn). Cards to put back are left to the rules.
- Plan search against today's planner, 4,000 sample games a turn: 25, 22, 23, 18 of 40 and 23, 28 of 50: 139 of 260 (53.5%, margin about 3).
- Against Expert thinking one choice at a time (600 a choice): 27 and 25 of 50 (2 rounds); 3 rounds keeping the best 3: 20 and 20 of 40; 6,000 a turn: 20 of 40. In all 112 of 220 (50.9%): even. More rounds or more time did not help, so what holds Expert back now is how the sample games are played (Normal habits on both sides), not which turns it weighs.
- Site check (2 games, no lab clock): turns typically 0.9 s, slowest 3.1 s on the build machine, inside the 5-second cap.
- **On** for the site (`TURN_PLAN.planClimb` 2). Lab: `expert:turn=4000:climb=2` (`keep=`, `pcap=`).

### 2026-12-15: HORO-BEAT study of games 741 to 1003 (the daily study could not save them)

The daily study ran on 2026-12-14 and 2026-12-15 but could not push or reach the games, so a task thread did the full study.
- **Saved:** `tools/bot-lab/records/horobeat-2026-12-15.json`, 160 games (157 against Expert, 2 Hard, 1 Normal; online games left out), ids 741 to 1003. Every game replays to its recorded winner on the current engine. No new HORO-BEAT review answers.
- **Scored:** `tools/bot-lab/swing/horobeat_2026-12-15.jsonl`, 8,799 plays.
- **Expert against Jeff:** Expert before turn search (to game 755, with the 2026-12-11 to 13 games) won 47 of 131; Expert with turn search (games 768 to 1003) won 55 of 144. Jeff changed decks between the two, so this is not a clean comparison. In mirror matches the older Expert won 14 of 20 and the new one 5 of 21.
- **The live Expert's own moves, judged one move at a time** (positions where the choice matters, best within 5 points): before turn search 86% (main 86, charge 73, battle 96); with turn search 77% (main 75, charge 60, battle 89, check 94). The judge plays on with the Normal habits, the same way one-choice thinking does, so it leans toward the old Expert; games decide.
- **Live Expert (`expert:ts=6000:peek`) against Expert thinking one choice at a time, on Jeff's own recorded decks**, 100 games each: red mirror a78b6b 49, red mirror c30ede 64, red Leojin 6c792e against green Shinazui 498e96 (both seats) 51, green cde664 against red c30ede 53: 217 of 400 (54.3%, margin about 2.5). The live Expert is not weaker; its losses to Jeff are not explained by the turn search.
- **Tried:** turn search that keeps the rules' own turn unless another is clearly ahead (`tstrust`) against the live Expert, same decks, 100 each: 56, 51, 50, 51 = 208 of 400 (52.0%). Not clear, not kept. Expert unchanged.
- **Normal rules bot score:** 2,757 of 4,320 positions (63.8%), 7.1 given away. Biggest gaps: when to use the Waza Telepathy in battle (22 times too early, 19 times not at all), and which card to charge as Ena (Zoom, Here We Go, Jan! or Telepathy charged where a Horobeat was better).
- **Why the daily study failed:** (1) the git proxy only gives a session the repositories attached to that session, and the routine has none attached (adding the repository to the channel does not reach a routine); (2) it asked Neon for the connection string, which is a password, and the safety check blocks that. The connection string is not needed: the Neon query tool can return every record (`string_agg` into one cell; a big answer is saved to a file the shell can read), checked with `md5(match::text)`.

### 2026-12-16: HORO-BEAT study of games 1039 to 1158 (the daily study could not save them)

The daily study ran on 2026-12-16 and read the games, but GitHub refused its push (the routine has no repository attached), so it paused itself and a task thread did the full study.
- **Saved:** `tools/bot-lab/records/horobeat-2026-12-16.json`, 44 games (29 against Expert, 15 against Normal; no online games, no ids 1004 to 1038), ids 1039 to 1158. Every record matches its `md5(match::text)` and replays to its recorded winner on the current engine. No new HORO-BEAT review answers.
- **Scored:** `tools/bot-lab/swing/horobeat_2026-12-16.jsonl`, 2,911 plays.
- **Expert against Jeff:** 15 of 29. It won 11 of the first 13 after playstyles went live (Jeff on blue Tofu Kozo: lost to the CPU's green Balloon Jump 61a7db 7 of 10 and red Leo & Jin 5e43e6 3 of 3). Jeff then moved to red Leomaru/Raiju Leo (a3e5d7, 6e9085) and won 13 of the next 14 (blue Tofu Kozo e17798 5 of 5, green Shinazui 498e96 2 of 2), until Expert took the last three red mirrors (6c792e: CPU 4 of 6 in the mirror). Normal won 6 of 15. As before, the deck matchup decides most games: red Leomaru beats blue Tofu Kozo.
- **The live Expert's own moves, judged one move at a time** (choice matters, best within 5 points): 78% (main 94 of 120, charge 58 of 108, battle 108 of 115, check 37 of 40). Charge is still the weakest; most misses were the green Balloon Jump deck charging Long Distance, Buried! / Thousand-Year Tree Spirit Kyodama / Balloon Jump where Clunker Car scored higher. The judge plays on with Normal habits; games decide.
- **Winners' key plays:** 195; the Normal rules find 169. Jeff's best plays again: ending the Summon Phase instead of filling a line (1108, 1109), passing in battle to keep cards (1109, 1112, 1051). Expert's wins came from Waza at the deciding line (Thunder and Wind Raging Surge, Beat Burst: Thunder Cherry Blossom Lightning, Is It 1?! Is It 2?!) and passing on lost lines (1102, 1106, 1155).
- **Tried against the live Expert (`expert:ts=6000:peek:gs=600:gmatch`) on 4 of today's deck pairs (a3e5d7/6c792e, a3e5d7/e17798, 7f30eb/61a7db, 81f8f9/5e43e6), 50 games each, both seats, seed 3:**
  - battle search on top (`bs=2000`, which lines to fight for and which to give up): 23, 25, 22, 28 = 98 of 200 (49%). Not kept.
  - more sample games for the whole-match playstyle pick (`gs=1500`): 22, 25, 22, 25 = 94 of 200 (47%). Not kept.
  - `tscap=24`: not run; turns list about 22 plans, so the cap of 40 rarely binds.
- **Expert unchanged.** Nothing on a preview.
- **Routine repo access:** the routine (trig_014mHhePUzmKBUnXeSDh8aqs) lists no repository in its own settings, and the routine tools can set only name, schedule, prompt and on/off, not repositories. Reading games with run_sql works.

### 2026-12-16: Haikyu study of games 742 to 1172 (the daily study could not save them)

The daily studies of 2026-12-14, 15 and 16 read the games but GitHub refused their pushes (the routine has no repository attached), so a task thread saved the records and did the study (Jeff: study the new games here, show any fix before it goes live).
- **Saved:** `tools/bot-lab/records/haikyu-2026-12-14.json` (35 games, ids 742 to 899), `haikyu-2026-12-15.json` (65, ids 900 to 1031), `haikyu-2026-12-16.json` (77, ids 1032 to 1172). Online games left out. All 177 match their `md5(match::text)` and replay to the recorded winner on the current engine. Rock paper scissors at the start (new since 2026-12-15) is pure luck for the CPU and left out of every score.
- **Scored:** `tools/bot-lab/swing/haikyu_2026-12-16.jsonl`, 8,909 plays (games 1032 to 1172).
- **Expert against Jeff (1032 to 1172):** 34 of 50 (68%). Normal 8 to 10, Hard 6 to 1, Easy and Beginner 1 game each to Jeff. In Expert's 16 losses its own big mistakes (12+ points) were 5, Jeff's 54: the losses were mostly Jeff playing well with good decks.
- **Moves judged one at a time** (choice matters): Normal rules 3,002 of 3,979 (75.4%, 4.3 given away); Expert thinking one choice at a time 3,425 of 3,862 (88.7%, 1.3). The live Expert's own moves 1,197 of 1,357 (one choice at a time on the same spots 1,230). Winners' key plays 647, the Normal rules find 592.
- **Normal habit sweep** (101 weight changes judged by every play): nothing moved but `blockCards` 0 (+24 of 945 at the start of a rally), which older self-play contradicts. Not kept.
- **Found:** Expert plans its whole turn at its first choice, the block or receive before the Draw Phase, then follows the plan and never looks at the card it draws. Game 1164: it entered Kotaro Bokuto (0% win chance) when the card just drawn, Yamato Sarukui, won 86%. Game 1082: Reon Ohira over the just-drawn Hayato Yamagata.
- **Fix, `planFresh`** (search.ts, `seen` in ai.ts's turnGame, lab flags `fresh` / `nofresh`, also `ms=` and `tms=`): when a card the plan did not know about reaches Expert's hand, it plans the rest of the turn again with the full budget. In 1164 and 1082 it now picks Sarukui and Yamagata.
- **Against the live Expert at site strength** (`expert:turn=4000:climb=2:ms=900:tms=5000`, test decks): seeds 1 to 4, 76 games each: 38, 44, 43, 40 = 165 of 304 (54.3%, margin about 2.9). Confirmation, seeds 5 to 8, 50 each: 26, 24, 23, 26 = 99 of 200 (49.5%). In all 264 of 504 (52.4%, margin about 2.2): not a clear win.
- **Built, left off** (`TURN_PLAN` unchanged). Expert unchanged, nothing on a preview. The fix stays in the code behind the lab flag `fresh` for a later look (for example with longer turns, or only on a newly drawn card that can be played this turn).
- **Routine repo access:** same cause as HORO-BEAT: the Haikyu routine (trig_0196kqD4ePQqY6qLyaUVZaao) lists no repository in its own settings, so the git proxy refuses its push. Reading games with run_sql works.
- `npm run bot:check`: separate.ts fails on main too (cr, hq and mhr engines import `../sandbox` and `../rps`); the known-mistakes check (check.ts) passes.

### 2026-12-17: Haikyu study of games 1182 to 1275 (the daily study could not save them)

The daily study of 2026-12-17 read the games but GitHub refused its push again, so a task thread saved the records and did the study. New rule from Jeff the same morning: tell him each proposed change in plain words before coding it; no preview.
- **Saved:** `tools/bot-lab/records/haikyu-2026-12-17.json`, 38 games, ids 1182 to 1275 (1275 came in after the count of 37). Online games 1173 and 1176 left out. All 38 match their `md5(match::text)`.
- **Scored:** `tools/bot-lab/swing/haikyu_2026-12-17.jsonl`, 4,108 plays (all 38 games). Rock paper scissors left out.
- **Expert against Jeff:** 15 of 27. Normal won 8 of 10, Hard lost its 1 game.
- **The live Expert's own moves** (choice matters, best within 5 points): 826 of 932 (88.6%, 1.3 given away a choice; Jeff 748 of 1,031, 3.7). Enter 467 of 541, pick 64 of 73, confirm 48 of 56, start 75 of 79, free 159 of 168. Big misplays (12+ points) only 5 (games 1207, 1208, 1212, 1216 twice).
- **Normal rules:** 1,514 of 1,980 (76.5%); winners' key plays 337, the rules find 301. `dearUse` checked on the swing files of 12-13, 12-16 and 12-17: on 7,293 of 9,451, off 7,269 (confirm 417 against 393 of 459). Kept.
- **Found:** the whole-turn planner (`turnGame` rank in ai.ts) leaves out every Declare Lost option, so Expert gives up a point to keep its cards only when the Normal rules pick it. Jeff declared Lost 196 times in the scored games (best 149); in about 107 CPU spots Lost was best by 5+ points (10 by 12+). Game 1207: Expert served Kageyama (46%) where Declare Lost won 74%.
- **Fix, `planLost`** (search.ts Effort flag, `lost` argument to turnGame, lab flags `lost` / `nolost`): the planner also weighs Declare Lost. In 1207 it now declares Lost.
- **Against the live Expert at site strength** (`expert:turn=4000:climb=2:ms=900:tms=5000`, test decks), seeds 1 to 4, 76 games each: 40, 43, 36, 40 = 159 of 304 (52.3%, margin about 2.9). Not a clear win.
- **Jeff's answer (2026-12-17):** "1 yes, 2 yes": make the change, and save the games and notes to main. The change (`planLost: true` in `TURN_PLAN`) goes on a preview first and live only after he says so.

### 2026-12-19: Haikyu daily study, games from 2026-12-17 00:00 to 2026-12-18 23:53 UTC (first run from the standing study thread)

The 7:51 AM schedule now wakes a standing task thread that has the repository, so this study saved itself (the routine sessions could not push).
- **Source changed:** the separate recorded games were removed on 2026-12-18 (#148); finished matches are read from `takaradecks_replays` (see tools/cookierun/REPLAYS.md). New since last time goes by `created_at`: everything after record 1275 (2026-12-16 23:58:24 UTC). **Last studied `created_at`: 2026-12-18T23:53:21.286Z** (replay 2BXDKaL3M); the next study starts after it.
- **Saved:** `tools/bot-lab/records/haikyu-2026-12-19.json`, 134 games keyed by replay id (`record` holds the old record number for the 56 that also had one, 1281 to 1456). 44 were given up (`conceded`, never recorded before) and are kept but not scored. Online left out. Every setup matches its `md5(setup::text)`, and all 90 finished games replay to their saved winner on main (Declare Lost change included).
- **Scored:** `tools/bot-lab/swing/haikyu_2026-12-19.jsonl`, 10,150 plays (90 finished games; `g` is the replay id). Swing ran on numeric ids (record number, or 900000 + order) because swing.ts seeds from a number. Rock paper scissors left out of every score.
- **Results:** Expert won 30 of 52 finished games (58%), and the player gave up 26 more against Expert. Normal 17 of 30, Hard 4 of 7, Beginner 0 of 1 (+18 more given up below Expert).
- **The live Expert's own moves** (choice matters, best within 5 points): 1,579 of 1,822 (86.7%), 22 big misplays (12+). Enter 972 of 1,135, pick 81 of 108 (weakest again), confirm 76 of 91, start 171 of 184, free 247 of 264. Players 2,287 of 3,255 (70.3%). Normal rules 73% at its own seats.
- **Decks:** Expert's Karasuno (Yu Nishinoya in Receive, Tobio Kageyama in Set, SLIDE ATTACK) won 10 of 13; Expert's Fukurodani 2 of 7. Players won with Shiratorizawa (Reon Ohira, Wakatoshi Ushijima) 7 of 9, Youth (Korai Hoshiumi) 6 of 9 and Aoba Johsai (Hajime Iwaizumi, Toru Oikawa) 5 of 6. Players' most common losing play: Atsumu Miya into Set at the wrong time (7).
- **Found:** Toru Oikawa HV-P04-016 (pay 2 Guts: play a Hajime Iwaizumi from Guts into the Attack Area, its Attack fixed at 4). The pick of which Iwaizumi is left to the Normal rules, which take the highest printed Attack (D04-004, P02-057, P03-059, 3 Attack), though the effect sets it to 4 anyway. Summit Iwaizumi P04-020 has its own [Enter][Attack Area] +4 Attack (pay 3 Guts), which wins on the spot. Replay YADEZk7vX: summit 100%, the pick 6% (lost). Replay gEqbPc2UG: summit 100%, the pick 23% (lost). Both games Expert lost.
- **Proposed (not coded, Jeff's rule):** when an effect plays a card into an area (`Choose a card to play into your ... Area`), Expert plays out each card in its sample games instead of the Normal pick. Narrower than `planPick` (all picks), which tied on 2026-12-15.
- Not touched: bot code, decks, preview.

### 2026-12-15: card effects played properly (Jeff: "teach the bot how to play the cards' triggers/effects/cost properly"), branch claude/cr-effects-preview

Measuring stick: made-up cards. A plain 60-card Red field deck; 8 copies of one test Cookie (LV.1 2/2/2, LV.2 4/3/3, LV.3 6/3/3) carry one effect line; Normal against Normal, both seats, 2,000 games per test and level. Points = win % minus the same test with an empty effect. 117 tests (draws, damage, shields, costs, triggers). Scripts: `/mnt/project-files/cookierun-scores/effect-tests/` and the task notes.
- **Cause 1, `soloLv` 6:** a big Cookie came down next to my Cookie just for a small On Play (LV.3 to draw 2: worth 8, the bar was 6) and handed over its 3 levels when it fainted. The bar is now soloFx + 6 per level above 1. LV.3: Draw 2 -19 to +3, Shield once -16 to +8, Damage all -33 to -4.
- **Cause 2, `supDeck` 4:** one card that plays a Cookie from the support area turned a plain deck into a "support loop" deck (Arena Green habits: second place kept empty, no Cookies from hand next to another). It lost 34 to 53 points. Now the deck also needs 4+ cards that put Cookies into the support area. Play from support: +8 to +12. Arena Green (18 play, 28 put) is unchanged; no other test deck is a support deck.
- **Cause 3, `costFirst`:** "the attack cost of this Cookie is reduced" skills were used after the attack (like any non-boost). Now before it. +2 to +3 at LV.1 and 2 (margin about 3).
- **Cause 4, `drawCap` 7:** Draw 3 and Draw 4 were valued 4 per card however full the hand, so a LV.2 came down after the attack just to draw 4 and was focused down. Cards past 7 in hand now count 1. Draw 4 at LV.2 -10 to +8.
- **Checked, left as is:** paying support cards for 1 damage (`supPay`, price per card): 12 is right; 6 or 3 made it 10 to 20 points worse. `hitTgt` (a new Cookie can only hit with a target out): no change.
- **Real decks:** all four on against all off, Normal, 8 test decks, 16,000 games: 50.0% (margin 0.8): no change, as expected (few of these effects are in the test decks). Shadow score 2,342 against 2,339 of 3,688.
- `shadow-all.sh` now also copies `src/sim/cr/search.ts`, `judge-net.ts` and `src/sim/shared.ts` into the pinned worktrees (the bot moved them; the old worktrees could not load it).
- Hard check, all four on against all off, 100 games: 53 (margin about 10). Tutorials (cr-tutorial-test) play the same.

### 2026-12-15: card fixes from player reports and a check of every card (Jeff), branch claude/cr-card-fixes-preview

- **Jeff's ruling:** an effect that hits several Cookies ("all of your opponent's Cookies") selects each one, so Soul Jam: Light of Resolution (BS3-115) protects its Cookie from it. Bell Pepper's extra damage to the Cookie it attacks still lands (FAQ); Heart Stained With Lies can still choose the Soul Jam itself (FAQ).
- **Jeff:** Supreme Whipped Cream (ST3-019) is a Trap (types.json).
- **Dark Cacao (BS11-087):** "cannot activate [On Play]" (Wildberry BS11-015, Pom-pom Dough BS11-112) no longer stops "if this Cookie was played from your trash, +2 HP"; that line is not an [On Play]. Open for Jeff: whether "cannot add HP" (Truthless Recluse) stops it.
- **From the official FAQ:** the most recent On Play swap wins (BS11-047, BS11-064, BS11-083); White Choco and the other "if one of your opponent's Cookies is LV.1" attacks check the attacked Cookie (BS2-004, 010, 017, 044, 075); Dragon's Breath (BS2-078) can take either player's Cookie; Truthless Recluse also stops Stolen Light of Truth and HP moved between Cookies; Hollyberry's shield covers only the Cookies there when it is used; "discard your entire hand" needs a card in hand (Peppermint BS4-074); Cookies of Legend does nothing more when nothing moved; milling past the end of the deck refreshes with the milled cards in the trash first (Moonlight BS4-089).
- **From the card text:** Miniature Dragon Boat (BS3-020) asks how many HP cards go back; Light of Apathy's Equip is a choice; an attack's "Then" finishes when the attacker places itself in the break area alone (Buttercream Choco BS5-030, Wind Deity BS4-029); Herb Cookie (BS12-055) checks that this Cookie was played from the support area; "up to" HP cards from your own Cookie into the trash asks how many.
- **Checked clean:** BS1, BS6, BS7, BS13, P and ST sets. Text typos noted but harmless (they compile right): BS3-014/082 backslashes, BS7-017, BS12-031, BS9-078.
- Jeff's answers 2026-12-15: Truthless Recluse's "cannot add HP" does stop Dark Cacao's +2 from the trash (kept). Blackberry BS2-011 can count itself in its level sum (sumPick no longer leaves out the card using it). Light of Silence BS10-119 damages and equips only if you refreshed at any point this game (the refreshed flag lasts the whole game; kept, with tests).

## Plum Blossom Palace and the effect audit, 2026-12-15 (Jeff: "playing the stage didnt draw a card")
Bug: placing a Stage never ran its placing effect ("Place in your stage area and draw 1 card"), since the first playable version. Three Stages have one, all draw 1: Plum Blossom Palace BS13-015, BS13-034, Mystical Bamboo Forest BS13-053. Fixed in engine.ts (the 'stage' option: pay, place, then run the play steps); cards-test.ts checks all three and replacing one Stage with another.
Why the card audit of 2026-12-15 missed it: it compared each card's text with the compiled steps, and the steps were right; the engine just never ran them. A text check cannot see that.
New: `tools/cookierun/effect-audit.ts` plays all 1,801 cards in every way they can be used (from hand, Extra Deck, played by another effect, skills, attacks, fainting, FLIP, Blocker, Traps, Items, Stage placing/Activate/turn end, and engine events such as placed in the trash or break area) and watches each step: did it run, and did it change what it should (a draw adds cards to hand, damage takes HP, and so on, and a plain number moves exactly that many). It retries on a late-game board (1 HP Cookies, opponent rested) so steps that pick such Cookies have something to pick. `npx tsx tools/cookierun/effect-audit.ts [set or card no] > out.md`.
What it flags is a card whose board it cannot make by itself (a Soul Jam to unequip, FLIP cards in the opponent's trash, an Extra Deck condition, and so on). Each of those is set up by hand in `tools/cookierun/cards-play-test.ts` (101 checks) and works; the audit lists them apart. Also there: every Extra Deck play condition that had no test, offered when met and not offered when not. Nothing else was wrong.

### 2026-12-16: Jeff's list in every Expert turn, game 1189, and replay DPNUmdiZV (Jeff: "fix and put to live")
- **Jeff's list (`planStyles`):** "that list is a list of options what the bot should do in its turn". Besides the rules' own plan and its variations, each Expert turn writes one whole-turn plan per kind of turn (focus, spread, tuck, no tuck, keep for Traps, one Cookie, two Cookies; `styleBias` in ai.ts) and the sample games weigh them all against the other player's answer turn. Plans picked: rules 45, variations 27, styles 8 of 80. Against the planner without styles, expert 80 games per seed, 7 seeds: 278 of 560 (49.6%, margin about 4): even.
- **Game 1189 (`lastBody`):** with two Cookie bodies left in hand, the support area takes another card.
- **Replay DPNUmdiZV (Expert lost at break LV.11):**
  - Turn 14, Burning Spice Cookie's skill ("make 1 of your [R] Cookies faint") fainted Burning Spice Cookie itself (break 6 to 8) instead of Choco Cake Hound, which leaves the break area for the trash. Fix `ownPay`: the engine now says where Cookies chosen to pay go (`Req.to`); a Cake Hound that leaves the break area counts as LV.0, others cost their level, and reaching LV.10 is never paid. The rules settle this choice (sample games gave Burning Spice away).
  - Turn 14, Avatar of Ruin's attack (1 to all other Cookies) fainted Choco Cake Hound before it attacked. Fix `splashLast`: such an attack waits while a 1 HP Cookie of mine can still attack with the energy for both.
  - Turn 10, Gnaw 1 on Cake Hound, then Red Velvet Cookie's 3 on the same Cake Hound. Fix `overkill`: between knockouts, the one that wastes less damage (2 per point wasted).
  - Turn 4, Cherry Cola Cookie could knock out the 2 HP Cake Hound (Jeff had no energy); Expert ended its turn to keep [R][R] for Eternal Vow. Sample games kept choosing that even when made to win clearly, so `passKill` 2 leaves out plans that end the turn with a knockout open (or one spent on a chip with nothing fainted) whenever a plan takes it.
  - Turn 8 (Choco Cake Hound idle) and turn 10 (idle Cake Monster Army) no longer happen with the list planning.
  - Spot checks as on the site, 4 seeds each: turn 4 knockout 4 of 4, turn 14 pays with a Cake Hound 4 of 4, turn 10 spreads 3 of 4. Three bot-test positions added (record in records/2026-12-16.json, id DPNUmdiZV).
- No-weaker check, all four replay fixes on against off: Expert (planner, 200 ms think) 246 of 480 (51.3%, 6 seeds, margin about 4.5); Hard 123 of 240 (51.3%, 2 seeds, margin about 6.5). Not weaker; all kept. Tests, tutorials (fire T17 LV.12, moon T17 LV.11) and build pass.

### 2026-12-16: review of the recorded games, batch 1 (Jeff: "after this one publishes please do")
- 23 recent Expert games read turn by turn (1037 to 1225); the CPU's own turns replayed with live Expert to see what it does now. Three kinds of misplay left:
  - **No knockout when one was there** (`passEnd`): game 1184 turn 5, Timekeeper Cookie chipped Fire Spirit Cookie (5 HP) and the turn ended with Snapdragon Cookie (2 HP) in reach; game 1060 turn 7 and 1043 turn 6 the same. A plan whose last step is a forced End turn now counts as passing a knockout, and a Cookie in hand that could knock one out counts as an open knockout. Live time per choice: game 1184 turn 5 knocks out 5 of 6 tries (1 of 6 without), game 1060 turn 7 4 of 4 (3 of 4 without). With only 200 ms per plan the sample games still favour the chip, so the bot-test positions use the site's time.
  - **Smaller knockout over a bigger one** (`bigKill`): game 1043 turn 8, Xitang Cookie knocked out Mala Longxia (LV.1) instead of the 2 HP Fire Spirit Cookie (LV.3). A turn where an attacker goes for a lower-level knockout (or a chip) while the same attacker can knock out a bigger Cookie is now doubted: the planner keeps it only when it comes out clearly ahead. Sample games still often keep Mala there (Jeff had 2 energy left, so Fire Spirit could not Flame Dash next turn); not a rule.
  - **Wasted chip** (`chipSpare`): game 1060 turns 11 and 15, Mint Wafer Cookie's 1 damage went on the Cookie that Clotted Cream or Madeleine Cookie then knocked out alone. Such a chip now scores below a chip elsewhere.
- Not misplays after a closer look: 1177 turn 6 (General Jujube's "Then deal 1" finished Xitang), 1157 turn 10 (one target), 1187 turn 13 (Raspberry Mousse FLIP finished Red Velvet), Snapdragon as a 2nd Cookie (attack boost).
- No-weaker check, Expert planner 200 ms, 80 games a seed: all three on against all off 226 of 480 (47.1%, margin about 4.5); each alone against all off: passEnd 153 of 320 (47.8%), bigKill 83 of 160 (51.9%), chipSpare 87 of 160 (54.4%); all three against the two without passEnd 156 of 320 (48.8%). Hard, all three against off: 121 of 240 (50.4%, margin about 6.5). None of it is outside the margin; passEnd leans a little low in self-play.
- bot-test: three positions from records/review-b1.json (games 1060 and 1184). Tests, tutorials and build pass.

## 2026-12-17: misplay review batch 2 and Jeff's replays FcihEK7zE and eHN8JdUvB

Jeff sent two replays ("watch both games and tell me the misplays"), then chose to fix them together with batch 2 on one preview.
- pairKill: an open knockout also counts when two of my Cookies together knock it out (game 330 turn 16: 3 of 3 tries now, 2 of 4 before).
- idlePay (veto): no "make 1 of your Cookies faint" cost paid only for damage that knocks out nothing (FcihEK7zE turn 5, break 0 to 2 for 1 damage).
- drawFaint (veto): no healthy LV.2/LV.3 without a faint effect made to faint only to draw (Burning Spice Cookie's Tyrant's Mettle, seen when rechecking FcihEK7zE turn 5).
- recoverPool + emptyRecover (veto): a card that only brings Cookies back counts what is really in the zone, and is not played with nothing to bring back (eHN8JdUvB turn 1, Cake Hound's Crown).
- hitAim: on my own turn, damage goes where it knocks out or sets up a knockout this turn, or on my own Cookie whose faint effect works on my turn; houndFaint (veto) keeps it from going on nobody or on a useless chip when such a Cookie of mine is there (eHN8JdUvB turns 7 and 11).
- repHold: on my own turn the empty place after a faint stays empty under Jeff's hold rule (eHN8JdUvB turns 7 and 9: Nutmeg Tiger L1 and a 1 HP Cake Wolf put out and knocked out).
- endBody (veto): no Cookie played that takes my break to 10 or more when knocked out while my board Cookies don't (eHN8JdUvB turn 13: Avatar of Ruin at break 7).
- Vetoes run after the whole-turn plan (unveto in cpuChoice) because the plan, not the rules, made most of these picks.
- Not fully fixed: in the eHN8JdUvB turn runs the plan still sometimes plays a 1 HP Cake Hound as an attacker that knocks out Red Velvet and stays on the board.
- Not checked yet: games 390 and 426 turn 10, and the CPU-win games 1090, 1091, 1179, 1180, 1197, 1198, 1202. Questions to Jeff: game 1012 turn 7 (Fire Spirit vs Snapdragon), game 310 turn 12 (Timekeeper vs Cilantro).
- No-weaker check, all new keys on against all off: Expert (200 ms plan) 166 of 320 (51.9%, margin about 5.5); Hard 230 of 480 (47.9%, margin about 4.5). Hard with one key off at a time (120 games each): endBody 56, hitAim 56, pairKill 57, repHold 58; no single key stands out.
- bot-test: records/review-b2.json (game 330 and both replays), 8 positions. Tests, tutorials and build pass.

## 2026-12-17: misplay review batch 3

Jeff said yes to both questions from batch 2 (game 1012 turn 7: knock out Fire Spirit Cookie, not Snapdragon; game 310 turn 12: knock out Timekeeper Cookie, not Cilantro).
- bigVeto (veto): on my own turn, no knockout of a smaller Cookie when the same attacker can knock out a bigger one instead and my other attacks could not finish that bigger one, unless the smaller knockout ends the game (break below 10 after it). In 1012 and 310 the rules already preferred the bigger knockout; the whole-turn plan overrode them. Also fixes game 1180 turn 5 (Timekeeper attacked Snapdragon with Fire Spirit open).
- passVeto (veto): no End turn while a knockout is open and my deck has more than 5 cards (game 390 turn 10: ended with Madeleine on 1 HP and Red Panna Cotta ready; same kind as replay DPNUmdiZV turn 4).
- Lethal guard: when the pick comes from a line that wins this turn, no veto overrides it (game 1180 turn 13: Hollyberry Cookie at break 8 won the game, which endBody would have blocked).
- Game 426 turn 10 looked fine. CPU-win games 1090, 1091, 1179, 1180, 1197, 1198, 1202 replay exactly; a scan of all recorded CPU moves against the vetoes flagged 332, 461, 566, 720, 759, 1008, 1009, 1012, 1180, and the current bot handles each of those turns well (wins, double attacks, two knockouts, no break-7 Cookie).
- Not fixed: the plan still sometimes attacks with a 1 HP Cake Hound and leaves it on the board.
- No-weaker check, both keys on against both off: Expert (200 ms plan) 128 of 240 (53.3%, margin about 6.5, seeds 91 to 93); Hard 118 of 240 (49.2%, margin about 6.5, seeds 94 and 95).
- bot-test: records/review-b3.json (games 1012, 310, 390, 1180), 4 positions. Tests, tutorials and build pass.

## 2026-12-17: Jeff's replay c3cpijfkF

Jeff won on turn 14 (CPU break 10). He picked all 3 fixes, the first in his words: "Crown and similar costs: never faint a healthy LV.2 or LV.3 to pay. Use a 1 HP Hound, or a faint that wins."
- payFaint (veto): no card or skill whose cost makes one of my Cookies faint is used while only healthy LV.2/LV.3 Cookies (2 HP or more) could pay; when choosing who pays, a healthy LV.2/LV.3 is never picked over another. Turn 13 (Cake Hound's Crown paid by Cake Monster Army, LV.2 on 5 HP, break 5 to 7): live bot did it in 2 of 4 tries, now 0 of 4. A line that wins this turn is never vetoed.
- endTen (veto): all my board Cookies count together; no Cookie is played that makes my break plus all their levels exactly 10 (turn 13: Cake Wolf LV.1 then Cake Monster Army LV.2 at break 7), unless the new Cookie knocks out a Cookie this turn (keeps game 310 turn 12: Silent Salt next to Moonlight at break 4 knocks out Timekeeper, Jeff's yes).
- houndSkill (veto): the turn does not end with a skill unused that brings back a 1 HP Cookie whose faint draws on my turn (Cake Monster Army + Pomegranate Cake Hound), deck over 5. Turn 11: now 2 of 2 (was 2 of 3, and the recorded game skipped it).
- No-weaker check, all three on against all three off: Expert (200 ms plan) 131 of 240 (54.6%, margin about 6.5, seeds 101 to 103); Hard 64 of 120 (53.3%, margin about 9, seed 104).
- bot-test: records/replay-c3cpijfkF.json, 3 positions. Tests, tutorials and build pass.

## 2026-12-18: 1 HP Cake Hound (Jeff's changes 1, 3 and 4)

Jeff said yes to fixing the 1 HP Cake Hound and picked changes 1, 3 and 4 of four (not 2, "a Hound comes out only to knock out").
- houndLeft (change 1, planner): a whole-turn plan that ends with a 1 HP Cookie whose faint effect works only on my turn (the Cake Hounds) next to another Cookie is marked as giving the opponent a free knockout. Such a plan has to win clearly against one that does not. When every plan that takes an open knockout leaves a Hound out, the plans that let the knockout go without leaving one stay in and are weighed against them (passDrop no longer drops them). When every plan leaves one, each other choice at each step of the best plan is tried, so there is a clean plan to compare.
- houndFirst (change 3, veto): no End turn while such a Hound is out next to another Cookie and a card or skill could still make it faint on my turn (a "make 1 of your Cookies faint" cost that it can pay, or damage I can aim at my own Cookie).
- reviveTen (change 4, veto): no skill or card that brings a Cookie back from the trash when every Cookie it could bring back makes my break plus all my board levels exactly 10, unless the one brought back can knock out a Cookie this turn.
- Replays: c3cpijfkF turn 13 now keeps the Hound off the board in 3 of 3 tries (3 of 3 left it before; the recorded game too). eHN8JdUvB turn 11 fixed. eHN8JdUvB turn 13 still brings a Hound out to knock out Red Velvet Cookie (LV.2) in 3 of 4: the plan that lets the knockout go is now weighed and loses in the sample games. Change 2, which Jeff did not pick, is what would forbid that.
- DPNUmdiZV turn 10 fixed (2 of 4 before). The early turns with a Hound next to another LV.1 Cookie and nothing that can make it faint play as before.
- No-weaker check, all three on against all three off: Expert (200 ms plan) 191 of 400 (47.8%, margin about 5, seeds 111, 112, 113, 115, 116); Hard 61 of 120 (50.8%, margin about 9, seed 114). houndLeft alone against off: Expert 117 of 240 (48.8%, margin about 6.5, seeds 121 to 123). No measurable difference either way.
- bot-test: 3 positions from records/replay-c3cpijfkF.json (answers 118 and 150, turn 13). Tests, tutorials and build pass.

## 2026-12-18: Expert sees every card, the study reads replays, matchup lines (Jeff's three changes)

Jeff: "The bot should no longer guess, instead the bot now knows all the hidden cards." "It should study all the replays not just the recorded games ... we can already remove that feature." "dont we have gameplans for each deck? and each opponent deck?" Answers: deck order too, Expert only, remove recorded games from all games, yes to matchup plans.
- **seeAll** (ai.ts, Expert only, set in cpuChoice): Expert's sample games, plan writing and plan weighing start from the real match: the other hand, both decks in their real order, every face-down HP card, and the match's own dice. Nothing is dealt again (`searchGameHide` and `searchGame.hide` do nothing while `sighted`). Hard and Normal still guess. With nothing dealt again the Normal habits would play the same sample game every time, so inside those sample games they wobble a little (`seeNoise` 4, `rollNoise` in habitRaw).
  - One choice at a time (lab, 48 sample games a choice, 50 games each, seed 7): seeNoise 0 30, 2 30, 4 32, 8 28: 120 of 200 (60%, margin about 7) against the guessing Expert.
  - With the whole-turn planner (`--ta=800 --tb=800`, seeds 21 to 26, 20 games each): 10, 9, 10, 11, 9, 11 = 60 of 120 (50%). No gain measured with the planner yet; why is open.
  - Expert seeing every card thinking one move at a time, against the guessing Expert WITH the planner (`--ta=0 --tb=800`, seeds 31 to 34, 20 games each): 8, 13, 11, 13 = 45 of 80 (56%), in less than half the thinking time. Open question for Jeff: switch the planner off when Expert sees every card.
  - bot-test: the positions from Jeff's reviews test the rules for a player who cannot see, so they run with seeAll 0. With it on, Expert rightly plays some of them differently: game 1012 turn 7, all three of Fire Spirit Cookie's face-down HP cards are heal FLIPs (Carrot, Raspberry Mousse, Agar Agar), so the knockout cannot work; 1180 turn 5 (Rose, Agar Agar) and 310 turn 12 (Candy Apple) the same kind. New check: with seeAll, Expert takes a sure knockout in 1012 turn 7.
- **Recorded games removed, all games**: the game pages no longer send `[record]` rows (CookieRun, HORO-BEAT, Haikyu, Marvel); every finished match is already a replay (`takaradecks_replays`). /api/report: `?records=` (the review page) now lists replays (online ones left out), a review's `record` may be a replay id, and an old page that still sends a record is answered and dropped. Old `[record]` rows stay in the table. swing.ts and study.ts take replay ids (or `all`). How to read replays for a study: tools/cookierun/REPLAYS.md. The daily studies' prompts must read replays once this is live.
- **Matchup lines** (`oppKinds`, `OPP_LINES`, `oppLines` in ai.ts; tools/cookierun/matchup.ts): the opponent's deck is sorted into kinds: wipe (tucks, support-area loop, heals 6+: Arena Blue, Arena Green, Arena Yellow, BS13 Cheese, BS13 ESC), rush (Red, LV.1 swarm, Cake Hounds), wall (4+ Blockers), slow (break-area engines, Special Play, sacrifice). Each kind can carry its own lines, on top of my own plan's lines. Tried: 31 weight changes against each kind (focus, tgtHp, tgtLv, lvKill, dmg, atkCost, trapSave, trapKeep, endHold, takeKill, riskPlay, soloReplace, chipSkip, expose, atkThreat, supPay, trapDies, each up or down), Normal, 100 games each, seed 1: mean 48.7%, best 55% (wipe expose 30, wall trapKeep 8). The top six again on seeds 2 and 3: 53/50, 48/46, 52/49, 51/52, 53/51, 51/43. None kept: no line is clearly better, so `OPP_LINES` is empty and the bot plays as before. With seeAll, Expert's sample games are played against the opponent's real deck and hand, which is where matchup knowledge shows today.
- Checks: rules-test, cards-test (249), cards-play-test (101), bot-test, tutorials (fire T17 LV.12, moon T17 LV.11), tsc, build pass. `npm run bot:check` fails on main too (separate.ts: cr/hq/mhr engines import ../sandbox and ../rps); tools/bot-lab/check.ts alone passes.

## 2026-12-18: Jeff's skills, weighed on every whole-turn plan

Jeff's list (focus, spread, save for Traps, their counter attack, next turn, both gameplans, habits, tuck-aware targets, draining) first went in as seven
separate changes (oppThink, exposeTwo, tuckRisk, holdWeigh, endOpen, a 100-input judge). Each one marked or cut whole plans, like a rule. Jeff: "I think you
are trying to teach absolute moves ... each skill (turn gameplan) gets considered while choosing what to do ... only 1 move is ideal." They stay in the code, off.
- Lab results for the seven (Expert 48 sample games, plan 800 ms, seeds 41 to 44, 26 games each): oppThink 50, exposeTwo 43, tuckRisk 44, holdWeigh 49, endOpen 42 of 104.
  The new judge (86.0% right on held-out positions against 74.3% for the old one on the same positions) won 43 of 104 against the old one; saved in the project files, not used.
- **The test itself**: the same bot on both sides won 17, 7, 10, 10 of 26 on seeds 41 to 44 (44 of 104) and 9, 9, 14, 13 on seeds 45 to 48 (45 of 104).
  ab.ts results must be compared with that baseline on the same seeds, not with 50%. Most of the "worse" above was the deal.
- **skills** (W.skills, ai.ts SKILLS, skillRead, skillScore; search.ts TurnGame.skills and SearchGame.prior): every plan Expert writes is played from the real
  position (Expert sees every card) to the end of the turn and read for 14 skills: break LV taken (koLv), most damage on one Cookie (focus), Cookies hit (spread),
  a Trap in hand with energy to pay (trapReady), my Cookies they can knock out next turn (counter), theirs I can (nextKo), damage into a deck that takes it away
  (dmgWipe), counter against a rush deck (counterRush), a knockout passed (pass), a smaller knockout taken (weak), turn ended with a Cookie play open (endOpen),
  a 1 HP Cake Hound left out (leave), damage on a Cookie they can tuck (tuckWaste), their Traps and heal FLIPs used up (drain). The weighted sum is added to
  each of the plan's sample games, so no skill decides alone.
- **Weights** (src/sim/cr/skill-weights.ts): learned from 931 turns Jeff played in the 120 EcoEco games (tools/cookierun/skill-data.ts, skill-fit.py): at each
  turn, Jeff's real turn against the plans Expert would weigh there. Jeff: "each learning is its own ... it applies to all but mostly the deck and deck archetype
  it was seen in": one weight everywhere plus one per deck (colour|archetype), per archetype and per opponent archetype, held near 0 unless that deck's turns
  show otherwise. Held-out turns: Jeff's turn picked first 29.2% (judge alone 24.2%). Jeff's turn was one of Expert's own plans only 85 of 931 times.
- Strength (W.skills) against skills off, seeds 41 to 44: 0.05 46, 0.15 51, 0.4 40 of 104 (baseline 44). 0.15 on seeds 45 to 48: 47 of 104 (baseline 45).
  Together 98 of 208 (47.1%) against 89 of 208 (42.8%) for the same bot: a small gain, inside the margin (about 7). Lab strength, not the site's 10 s turns.
- Checks: rules-test, cards-test (249), cards-play-test (101), bot-test, tutorials, tsc, build pass.

## 2026-12-19: Deck skills, one set per EcoEco deck

Jeff: "each deck gameplan now has its own set of skills but some skills will have effect on other decks just for general learning and overall growth, but it will mostly affect the deck it is for."
- **Deck recognition** (deck-skills.ts `ecoDeck`): the 19 EcoEco decks as saved on the site, matched by card numbers (60% or more). BS13 Flour and BS13 Green Shadow Milk added to tools/bot-lab/decks/cookierun.
  The old study had tagged Flour and Green Shadow Milk games as Bamboo; the study now tags by exact list.
- **29 skills** (tools/cookierun/DECK-SKILLS.md): from Jeff's game plans and the replays (Jeff's good plays, Expert's misplays with the same deck). Each one gives an option
  a few win-chance points (0.02 to 0.08). Full for the player's own deck, `W.skillSpill` (0.25) for a skill learned on another deck, full for '*' skills.
- **Where they count** (Expert, seeing every card): added to each sample game of a one-choice search (`SearchGame.prior` in choose), summed over a whole-turn plan's choices
  (skillRead's new 'deck' reading, skillScore), and `W.skillRank` (400) points per win chance in the plan writer's order, so plans that use a skill get written.
- **Fill the gap on my own turn** ('*', Jeff 2026-12-19, also RULEBOOK): on the other player's turn, with a Cookie still out, a new Cookie with no On Play that works now is -0.06.
  In the replays Jeff said no to that prompt 285 of 506 times; Expert said yes 235 of 494, 134 of them with no On Play.
- Lab (ab.ts expert, 48 sample games, plan 24, seeds 41 to 48, 30 games each, all 19 decks): deckSkills 1 against 0 won 112 of 240; the same bot against itself on the same seeds 111 of 240.
  No harm, no clear gain in bot-against-bot (the skills copy Jeff's play; the lab cannot show that). Kept on (Jeff's rules win unless testing shows a clear loss).
- Checks: rules-test, cards-test (249), cards-play-test (101), tsc pass. bot-test: replay c3cpijfkF turn 13 (Cake Hound left out) fails 1 of 3 here and 0 of 3 on main: not new.

## 2026-12-19: Cheese starts with Golden Cheese; LV.3 Eternal Sugar waits

Jeff: "The Golden Cheese gameplan is wrong, we aim to always start with golden cheese so it goes out early, dont play the Level 1s and 2s." Burnt or Smoked Cheese may come
down only to use its skill (or into an empty battle area on the other player's turn, to tuck it on my turn); "the Level 1 and 2 should never be on your board when you pass your turn."
Redraw a hand with no Golden Cheese; start with any Golden Cheese but BS3. And for every Yellow deck: "dont play Level 3 Eternal Sugar too early when it doesnt have much effects yet."
- `deckRule` (deck-skills.ts, W.deckRules, every level): BS13 Cheese mulligan keeps only a hand with a Golden Cheese Cookie that is not BS3-025; the first Cookie is such a Golden Cheese (most HP).
- Skills: cheeseNoSmallLeft (end of turn with a LV.1/2 out -0.12; playing a LV.1/2 that cannot use Burnt/Smoked Cheese's skill at once -0.08), cheeseGoldEarly (+0.04 to turn 6),
  sugarLv3Late ('*': BS10-049 played below break LV.5 -0.06).
- Check (BS13 Cheese against the other 18 decks, Expert 24 sample games, 10 games, same seeds): live version started with Golden Cheese 0 of 10, ended 39 of 64 turns
  with a LV.1/2 out, won 3; this change 10 of 10, 3 of 77, won 7.

## 2026-12-19: Broken Signpost (W.signpost 15)

Jeff: "it redirects hits, so mostly you save your best Cookie and redirect damage to a lesser Cookie, or a 3 damage attack onto a Cookie with 1 HP so the attack is wasted." Before, Broken Signpost was used whenever the attacked Cookie would faint (flat Trap score), and the redirect target used the general "help" rule, which favours the highest level Cookie. Now (ai.ts hitLoss/isRedirect): the Trap is weighed like a Blocker, by what the attacked Cookie loses against the cheapest other Cookie (threshold W.signpost), and the hit goes to the Cookie that loses the least. Jeff on Cheese (Golden Cheese wants to faint early): case by case, so no special rule.
Check (tools/cookierun/signpost-check.ts, Hard 12 sims, 120 games, Signpost decks vs EcoEco decks): off: used 55, hit moved to lower LV 9, higher LV 11, wasted damage 5, won 64/120. On: used 38, lower LV 14, higher LV 4 (each saved a faint: the higher Cookie lived), wasted 7, won 64/120.

## 2026-12-19: study of 8 new Expert replays, new Cheese and Yam Time skills

Replays s3fsqcnQY kEBoqHauf y9mcxcaGH dFWvfg9Vn 9tACj6BzB LvSiybacQ MP4MuwAzh Kk2XPMrD7 scored with swing.ts K=12 (project files cookierun-study/swing-new2-2026-12-19.jsonl). After PR 152 the CPU's Cheese started with Golden Cheese, kept LV.1/2 off the board and paid Smoked Cheese with junk. Jeff's answers turned into skills: cheeseShadowMilkLate now also allows Shadow Milk before break LV.6 when the opponent's break area is LV.6+ (closing out); cheeseShadowFirst (Shadow Milk before any attack; 9tACj6BzB turn 14, 66% vs 3%); cheeseSmokedFirst (Jeff: use Smoked Cheese's skill first, then attack with Golden Cheese); yamStageKept (Halite Monastery kept in hand with no Stage out, Signpost to support); yamManggaeLate (light: Manggae's +1 HP FLIP costs a card when cards are short; Jeff "depends on the situation"). Left out until Jeff sees the game moments: Yam passing early turns with Candied Yam/Kaymak in hand, Yam paying Candied Yam to support.
Check: Cheese and Yam Time vs EcoEco decks, Expert 24 sims, 30 games: live 7/15 and 7/15, new 7/15 and 7/15.

## 2026-12-19: Jeff's Red notes (replay UVHxduRbC, Standard Red mirror)

Five skills in deck-skills.ts, all '*' (weighed, not rules): refillOnPlayNow (forced refill on the other player's turn: a Cookie whose On Play hits now, Mala Longxia on a LV.1, not Timekeeper), skillBeforeAttack (a free damaging skill like Xitang's 1 damage to a 4+ HP Cookie goes before attacks), keepTrapPay (spending the support a Trap in hand needs on a move that makes nothing faint is weighed down; Jeff: "the opponent can severely punish you"), redFlipToSupport (Red: a FLIP card to support before a Trap, "in red you barely refresh your deck"), snapdragonLast (Snapdragon BS3-006's +1 is static, so the bigger Cookie attacks first). Each checked to fire on the exact moments of the replay.
Check (Expert 24 sims, Red decks vs EcoEco decks, 40 games): live 20/40, new 23/40 (Standard Red 5/8 -> 8/8).
Jeff, same day: "only use the skill when it's able to actually do something ... skills to consider, not hard rules." Added noIdleUse ('*', -0.08): a skill or Item whose first choice of Cookies has nothing to choose, or whose every step waits on an unmet condition, is weighed down; skillBeforeAttack now needs the free skill to have a target. Re-check 40 games: Red decks 19/40 (live 20/40, inside the noise).

## 2026-12-20: Standard Red keeps its Stage (redStageKept)

Jeff (replay eWLJL4fDF): FLIP cards in support are fine for most red decks, but in Standard Red Plum Blossom Palace matters; the CPU put it into support on turns 5 and 11 with no Stage out and ran out of hand cards. redStageKept: with no Stage out, Palace to support -0.05, placing it +0.03. Check (Expert 24 sims, Standard Red vs EcoEco decks, 24 games): live 19/24, new 18/24 (even).

## 2026-12-20: damage skills on turn 1 (damageSkillUse)

Jeff (replay ox7nca8pv): the CPU skipped Fire Spirit's 1 damage skill on its turn 1 (site-effort Expert skipped it 8 of 56 tries: the sample games score it about even with ending the turn). Jeff: case by case; going first, "almost nothing can be done on the first turn" and the opponent has no support for a Trap, so the skill is very good; going second, holding the support for a Trap like Overhydrated Dough Swamp is also fair. damageSkillUse ('*'): a damage skill with a target +0.06 on turn 1, +0.02 later, 0 when it would leave a Trap in hand unpaid. Same position: skill 24 of 24. Red decks vs EcoEco decks, 30 games: 14/30.
## 2026-12-20: Sikhye Cookie skill loop (paid skills)

Jeff's screenshot: the CPU used Sikhye Cookie's skill (BS13-025) over and over. The skill reads "If 3 [Y] cards in support, <place this Cookie in your trash.> ...": the whole effect sits behind the cost, which the engine asked as a separate Pay or Skip. Every bot level chose the skill, then Skip; nothing happened and the skill was offered again, without end.
- Jeff's ruling: starting such a skill means paying the cost. `Match.paidSkill` finds these skills (an If chain ending in one paid step). They are offered only when every If holds and the cost can be paid, and the cost is paid with no question (Ctx.prepaid). 14 cards: BS12-008, BS12-055, BS12-110, BS13-009, BS13-025, BS7-037, BS7-076, BS8-052, BS8-078, BS9-063, BS9-080, BS9-098, P-115, P-121. Checked on Sandbox boards by tools/cookierun/paid-skills-test.ts (offered when it can work, no Pay question, the card leaves, not offered again, no bot level loops).
- Safety net for every card: a skill used that left the table unchanged is recorded in `Match.idleUse`; `vetoed` and Normal's score never use it again that turn.
- Old records asked Pay or Skip and offered these skills when idle, so their answer lists shift. `OLD.askPaid = true` replays them the old way (bot-test.ts); the c3cpijfkF turn 13 check plays on today's rules.

## 2026-12-20: Eternal Sugar LV.2 target and Millennial Tree (replay isCrP3buz)

Jeff, Millennial Tree mirror: "Eternal Sugar Level 2 skill usage is a bit wrong, why would you target something that you will kill with the skill?" and
"you should be healing your break area especially Elder Faerie; you usually play [Millennial Tree] on your opponent's turn when you are forced to play a
Cookie since you have 0 on board. Cost 1." Also: "use free skills before attacking" doesn't apply to everything, case by case.

- `taxSurvivor` ('*'): the raised attack cost (BS11-036) goes on a Cookie my attacks this turn can't knock out; with every one of theirs about to fall,
  the skill waits until after the attacks. Turn 4 of the replay: Expert now picks Eternal Sugar 4/4 (Cream Ferret 4/4 without deck skills).
- `mtRefill`, `mtOnPlayYes`, `mtFaerieBack`, `mtKeepOne` ('*'): Millennial Tree BS4-038 as the forced refill on the opponent's turn with its 1 paid; its On
  Play used when a LV.2 can come back (Elder Faerie first); 1 support kept on my turn when holding it and my Cookies are low.
- ai.ts `W.mtBack`: the rules' own answer to BS4-038's On Play is yes when a Yellow LV.2 or lower is in the break area, unless that support is needed for a knockout
  (optional prompts are answered by the rules, so the deck skill alone could not move it).
- 12 Millennial Tree games (Expert, 24 sims): On Play used 10 of 13 (live 3 of 12), wins 6/12 (live 5/12).

## 2026-12-20: Standard Red starter, Cookies played into a counter attack, heal FLIPs (replay cAR5DdNSA)

Jeff (Standard Red mirror, he won): (1) the CPU started Snapdragon Cookie with Xiaolongbao in hand. Cause: rStart (a LV.1 starts in every "All-out damage" deck, learned from Red Arena) also covered Standard Red. Jeff's order: Fire Spirit best; Xiaolongbao, Xitang and Mala Longxia are good; Timekeeper and Snapdragon are the worst. Now a deck rule (deckRule, redStart; General Jujube, not named, after the good ones; FLIP cards last). (2) Turn 2: Xitang came down only for its free 1 damage skill on a 6 HP Fire Spirit; Fire Spirit hit it to 1 HP and finished it next turn. exposeForChip ('*'): a LV.2+ Cookie played next to mine, which can knock nothing out this turn, while the opponent's board (all their support plus one card next turn, each Cookie's best attack plus damage skills) can knock it out (-0.1) or leave it at 1 HP (-0.07). Not with an empty battle area or an On Play that works now. (3) Agar Agar's heal FLIP skipped twice (4 and 5 cards in hand; once on Xitang at 1 HP): the rules said use, the sample games said skip. healFlipSpare ('*'): a heal FLIP that costs a discard +0.06 with 4+ cards, +0.02 with 3, +0.04 more when the Cookie hit is at 1 or 2 HP. In all studied games the CPU used such FLIPs 84% of the time with 4+ cards, Jeff 87%.
Same positions (Expert, 24 sims): start Xiaolongbao 1 of 1; turn 2 Xitang 6 of 6 before, 4 of 8 now; FLIPs 2 of 6 and 0 of 6 before, 6 of 6 and 6 of 6 now.
Check (Expert 24 sims, 24 plan sims): Standard Red vs EcoEco decks, both bots playing both sides, 144 games: live 98, new 98. New against live head to head on all 19 decks, 304 games: 155, live against itself on the same deals 163 (inside the noise).

## 2026-12-20: Yam Time starter, Stage and Kaymak (Jeff, replay MXwpp8rMt)
- Jeff: "Braised Pork is there a better starter option since its level 1 and can attack sooner" and the CPU placed The Halite Monastery on turn 4 without using it; Kaymak Cookie's skill is almost always worth it and the free face-up card helps.
- Found: no Yam Time starter list, so the generic start rule (hp*2 - lv*3) picked Kaymak every time. Turn 4 the rules scored the Stage use 88 but the turn plan ended the turn; turn 6 Kaymak's skill went before the Stage, so it saw 2 face-up cards and missed +1 HP.
- Also found: hpPick scored "Turn none" -1, tied with the second card from the bottom and above every card higher up, so Kaymak's skill could turn nothing up. Now -100 (W.hpNone).
- Jeff's answers: starters Eternal Sugar, then Lotus Root / Braised Pork, then Sikhye; Stage target case by case, flip a card still deep in the damage line (bottom first, already the rule).
- Code: deckRule yamStart; skills yamStageUse, yamStageBeforeKaymak (deck-skills.ts, switches in DSW for the lab).
- Lab (Yam Time with vs without, same deals and opponents, Expert sims 48 plan 24, seeds 7-13 over all 19 decks both seats): 168 of 266 against 150 of 266 (only-new wins 58, only-old 40).
## 2026-12-21: Millennial Tree combo still missing (replay eujHiDfN4)

Jeff (Millennial Tree mirror, played after PR 165, he won 10 to 6): "the millennial tree gameplan bot is just so bad". The CPU did the Millennial Tree + Elder Faerie combo 0 times, Jeff twice (break 5 to 2, 8 to 6).
Found: turn 6 Eternal Sugar LV.2 skill used, then "None" (5 of 6 reruns); turn 8 all support spent on a kill (Elder Faerie taxed to 4); turn 9 Millennial Tree came down as a refill next to Elder Faerie with no support,
so its On Play could not be paid and had no free spot anyway; it fainted turn 15 (+3). Jeff: "you keep forcing to have 2 cookies at all times"; "for millennial tree decks it's best to do the millennial - elder gameplan really".
Jeff said yes to 1, 3, 4 (not 2: the cheaper attacker for the same kill).
- taxSurvivor: a target that survives +0.06 (was +0.01); "None" -0.12 when one of theirs will still stand. Turn 6 now: a target 10 of 10.
- ai.ts `W.mtPay` (bigBack): a LV.3 whose On Play takes a Cookie back counts only when the On Play can be paid and, for one played back, a spot is still free. Turn 9 now: no refill 6 of 6.
- mtKeepOne: fires when any of my Cookies could be knocked out by the opponent's best attack next turn (was: all at 3 HP or less).
- mtOneOut (BS13 Millennial Tree only): one Cookie stays out; no refill next to it on the opponent's turn unless its On Play works now. `MT1.main` (own turn, no second Cookie unless it knocks one out) is 0: it lost in the lab.
Lab (tools in project files cookierun-study/_mtlab.ts: Millennial Tree new vs live, opponents live, 19 decks x 2 seats x seeds 7-9 = 114 games, Expert 24 sims):
live 56-57; 1+3+4 = 61; 1+3+4+mtOneOut full (-0.15) = 50, (-0.08 MT in hand only) = 50; refills only (shipped) = 60. Combo uses 76 vs live 65.
## 2026-12-21: Eternal Sugar's free skill never skipped (replay JWBCZtNoc, taxEnd)

Jeff (Millennial Tree mirror, Expert, he won): "Bot still misses the Eternal Sugar Cookie Effect." Turns 4 and 8 ended with Eternal Sugar Cookie BS11-036's skill unused while his Cookie was out. The Normal rules wanted it (85); Expert's whole-turn plan sometimes ended the turn instead (turn 4: 1 of 4 reruns; one more rerun used it on "None").
- `W.taxEnd` veto (ai.ts vetoed): ending my turn while that free skill can still be used and one of theirs is out, and "None" as its target, are out. Strictly dominated (free, only hurts them), so a veto, not a weight. taxSurvivor still picks when and on whom.
- Replay now: turn 4 12 of 12 on a Cookie, turn 8 6 of 6. bot-test has three new checks (records/replay-JWBCZtNoc.json).
- Lab (Eternal Sugar decks ESC, Millennial Tree, Yam Time against all 19 decks, both seats, seeds 1-2, Expert 24 sims, plan 24, 228 games): turns ended with the skill unused 32 before, 0 after; wins 135 before, 134 after (margin about 6 points): no measurable change in bot-against-bot.
- Jeff's turn 20 (Shadow Milk with 4 FLIPs for 3 attacks instead of Millennial Tree): no change. Both lines win about 0 to 2% of 100 sample games; with every card seen, his Broken Signpost and Millennial Jade Deer stopped the Shadow Milk line in every rerun (it did get 3 attacks once). Case by case, as he said.
## 2026-12-21: Bamboo start, swaps and skipped attacks (Jeff, replay r2ucqWhWJ)

Jeff (Bamboo mirror, he won): "Scallion Kimchi would have been a better starter over Gim", "there are times you missed played the stage effect", "there are times you did not attack but you could have and still have enough support for protection".
Found: Gim and Scallion Kimchi tie in the generic start rule (LV.1, 2 HP). Turn 11 Mystical Bamboo Forest was paid for, then "None" (only FLIP-for-FLIP was possible). Turn 17 Leek's skill and the Stage traded FLIP cards for FLIP cards (no gain). Turn 19 Bamboo Blade Cookie attacked with no card placed in Jeff's support area first, so "all of your opponent's Cookies receive 1 damage" never fired. Turns 15 and 17: Leek could hit for 3 with 6 and 7 support and only 1-cost Traps in hand; the CPU ended the turn.
Cause of the skipped attacks: the learned skill weight for endOpen came out at +1.4 (x0.15 = about +0.21 win chance), and endOpen is true on any plan that ends the turn while a Cookie play still scores above 0, which before attacking is always ("First let the Cookies already there attack" = 8). So passing before attacking got a bonus.
Jeff's answers: starters Scallion Kimchi, Gim, then Herb or Bellflower, FLIP cards last; the safe-attack skill for all decks; "code all 3".
- deckRule bambooStart (deck-skills.ts).
- Skills bambooSwapUse (swap only when the FLIP count rises or Bamboo Blade Cookie attacks after it, -0.05 when it costs support and does nothing), bambooSwapFirst (Bamboo Blade Cookie's attack waits for a swap; any FLIP card is taken then). ai.ts fSwap and its take rule also fire for the Bamboo Blade Cookie sweep (sweepSoon). swapGain moved to deck-skills.ts.
- '*' skill safeChip: an attack that deals damage and still leaves the support the cheapest Trap in hand needs, +0.04.
- `W.endOpenPos` 0: the endOpen skill weight may only count against a plan (min 0).
Replay now: start Scallion Kimchi; turn 11 no Stage paid for nothing; turn 17 Leek attacks 4 of 4; turn 19 Stage swap then Bamboo Blade Cookie attacks, stands back up and attacks again. Turn 15 still passes: there every sample game (Expert sees every card, so they all play the same) has Jeff win more after the attack (0.11 against 0.26); left to the sample games.
Lab (tools: new vs live behaviour in one process, switches DSW + W.endOpenPos, Expert sims 48 plan 24, each deck against the next both seats plus Bamboo against all 18, seeds 1-3, 222 games): new 96, live 92 (only-new wins 42, only-old 38). Bamboo games 41 against 43, other decks 55 against 49: inside the noise.
bot-test: 4 new checks (records/replay-r2ucqWhWJ.json, seeAll on). The c3cpijfkF Cake Hound check fails 1 of 3 on main too (timing).

## 2026-12-21: sure knockouts and spare damage in Standard Red (Jeff, replay ZBkTqjgCr)
Standard Red mirror, Jeff won 10 to 7. He said yes to 8 changes (skills in deck-skills.ts, switches in DSW):
- sureKo: adds up free skills, paid skills, Items, On Plays, attacks and one Cookie from hand against the Traps the opponent really holds and can pay for, and the heal FLIPs in that Cookie's HP. The turn planner always writes a plan from that line (styles sureKo: their highest Cookie, freeKo: the cheapest knockout). Turn 8: Xitang's skill, Blooming Dancheong Jewel, Xitang's attack.
- hitSomebody: paid damage is never aimed at nobody (turn 6). attackThenHit: a sure attack first, then the paid damage skill on the Cookie that is left.
- breakMath: a second Cookie that makes break LV.10 reachable next to a nearly gone one is weighed down (turn 12). keepPaidTrap: the only Trap the support can pay for is not the card discarded (turn 3).
- trapIdle: support is not kept for a Trap when no attack of 2 or more can come next turn (their Cookies out, hand and next two draws, support plus one). spareHit veto (ai.ts): the turn does not end, and no attack that hits no harder takes the support, while such a damage skill is open (not one that turns over a FLIP card without a knockout). Turn 2.
- snapHand: Snapdragon waits also when the bigger Cookie is still in hand.
Tried and dropped: a veto on attacks that jump ahead of the sure line, and a stricter endTen. With both in, all 8 won 133 against 143 of 228.
Lab without them, fresh seeds 7-9, same deals, new vs live behaviour: 134 against 136 of 228 (only-new 32, only-old 34); Standard Red 83 against 81 of 120. Inside the noise.
Turn 12 still does not play Mala Longxia Cookie on the 1 HP Snapdragon: it goes for Fire Spirit Cookie (LV.3).

## 2026-12-22: study of all 182 replays, per deck; three changes and new deck skills

Jeff: "study all the replays and tell me what you learned", then "study each deck and how each gameplay bot can be improved". Write-up per deck: https://claude.ai/artifact/1oAWY1jgf3vaSu7oMCkhJg. He said yes to the three changes, to the empty spot adjustment and to new skills for the five weakest decks (Hound, Cheese, Purple, Bamboo, Yam Time).
Found (165 full Expert games): Expert won 44. It filled the empty spot on the other player's turn 163 of 457 times with a Cookie still out, people 29 of 332. 57 of 57 attacks on a LV.1 into Forbidden Grimoire did nothing. The judge is what overrates Expert: its "90%" at a turn's start was really 38%, "50%" was 22%, already on turn 4 (0.56 against 0.22 won).
- emptyFirm (veto): on the opponent's turn, with a Cookie of mine out, no Cookie comes down unless its On Play works. Weighed as before once either break area is LV.6+ and always for Purple Arena. The same choices in the replays, today's code: live fills 81 of 108, now 0.
- grimoire (veto, only while Expert sees the hand): no attack on a Cookie a ready Trap would trash to pay for itself, while another can be attacked. Live 44 of 64, now 0.
- `W.oppThink` 1, `W.oppTop` 2, Expert only: in each sample game the opponent's first choice of its own turn is weighed out of its rules' best 2 instead of played by habit.
- Skills houndMilkOut, houndCycle, cheeseAwakenFirst, cheeseGoldAttacks, purpleSaltBack, bambooBladeOut, bambooScallionFirst, yamRoles, yamKaymakEarly; deck rule purpleStart (Salt Cellar first).
Lab (Expert 24 sims, plan 24, same deals, one seat new against live): everything on, 19 decks, seeds 27-28, 79 against 80 of 152; the five decks, seeds 31-33, 55 against 52 of 120 (Bamboo 11/9, Cheese 9/10, Hound 8/5, Yam 15/12, Purple 12/16 of 24 each). Even overall. Purple's two changes alone, seeds 41-43: purpleSaltBack 30 against 26 of 48, purpleStart 24 against 26. oppThink alone, seeds 21-26: 141 against 130 of 258.
Tried and dropped: reading the judge by what it was really worth (74 against 74 of 139), an imagined opponent with no wobble (75 against 73 of 138), the deck skills inside the sample games (no better at 87 checked positions), longer sample games (worse there), a firm empty spot late too (79 against 78 of 154).
Checked positions: 211 old misplays, today's Expert repeated 173; of 144 checked again with Hard play on both sides, 55 held up, 57 made no difference, 32 went the other way. One yardstick is not enough.

## 2026-12-22: new skills for the other decks (Jeff: "publish and continue")

From the same per deck write-up, for 11 more decks. All are leanings in deck-skills.ts with a switch in DSW, no hard rules:
redFireSpiritLeads (Standard Red), hollyFirst and hollyPalaceFirst (Hollyberry), rsmJewelLater (Red Shadow Milk), mtTwoLate (Millennial Tree), escTimekeeperAttacks (Eternal Sugar), ayAttackers (Arena Yellow), agMousseFirst and agWindmill (Arena Green), flourBodies (Flour), abMousseLate (Arena Blue), paBonbonSupport (Purple Arena), baLicoriceFirst (Black Arena). Red Arena, Green Shadow Milk and Black DEC get none: too little held up.
- lateFill (ai.ts): once either break area is LV.6+, Expert plays out filling the empty spot on the other player's turn too; its habits used to rule that out before it was weighed.
Replay spots, live against new: Arena Green turn 14 Piercing Arrow 6 of 6 tries to 0; Black Arena turn 12 Licorice first 1 of 6 to 5; Standard Red turn 16 Fire Spirit 0 of 6 to 4; Hollyberry before Nutmeg Tiger, the old pick 4 to 0, 3 to 1 and 5 to 2.
Still not fixed: Arena Blue 2VEbGZJqr turn 14 ends the turn, Red Shadow Milk xvW99XqCH turn 6 spends the Jewel first, Standard Red KAteLaBTG and Hollyberry DfvddXchj turn 15 leave the spot empty. Millennial Tree's late refill is taken in only some tries.
Lab (Expert 24 sims, plan 24, same deals, one seat new against live, 11 decks, seeds 51-54, stopped at 246): all of it 132 against 130 (only-new 22, only-live 20); the 13 skills without lateFill 128 against 130 of 248. Arena Green 14/9, Hollyberry 14/12, Standard Red 11/10 of 16, Arena Blue 12/11, Black Arena 13/12, Eternal Sugar 11/11, Millennial Tree 18/18, Purple Arena 9/9 of 16, Red Shadow Milk 12/14 of 22, Flour 9/12, Arena Yellow 9/12 of 24. Arena Yellow again on 72 new deals: 39 against 40. Even overall, no deck clearly better or worse.
bot-test: the 2 new checks pass (4 of 4 tries each); only c3cpijfkF turn 13 Cake Hound fails, 1 of 3 tries, as on main.

## 2026-12-22: five fixes from Jeff's red games (Jeff: "Yes, code all 5")

From his games bqcmXXVCA, yW6zBvq4a (Red Arena) and goM8eAKB2 (Standard Red). Each has a switch in DSW:
- glitterSecond (skill, Red Arena): going second, Shining Glitter Cookie BS12-018 comes out of the Extra Deck when the support pays for its attack. Expert in Jeff's seat did it 0 of 9 times, now 9 of 9.
- lateDraw (ai.ts 'draw', drawLoses): with 8 cards or fewer left and a Refresh that would lose the game, no card is drawn that can be turned down.
- handHit (skill, plan style 'handHit', keepStyle in search.ts): with one Cookie out, a plan that first plays a Cookie from hand with free damage (Xitang, Mala Longxia) is always weighed, even when a Trap stops its knockout. goM8eAKB2 turn 10 from its start: 3 of 4 with the site's thinking time, 0 of 6 with the lab's short thinking; 4 of 4 once the support card is down.
- trapSomebody, goneTarget (vetoed): a paid Trap that lowers attack damage goes on the attacker; nothing but a Cookie of one's own is paid for more battle damage once the attacked Cookie is gone.
- timekeeperLast (skill): Red Timekeeper Cookie BS6-010 is the last choice unless the opponent's deck moves its own or the other player's Cookies out of the battle area (movesCookies). True for the 5 Arena decks other than Red, Purple, Black DEC, Cheese, Bamboo, Flour, Green Shadow Milk and Yam. Jeff: "Decks that tuck mean the opponent playing the deck".
Lab (Expert 24 sims, plan 24, same deals, one seat new against live): Red Arena, Standard Red, Red Shadow Milk and Hound, seeds 601-612: 116 against 106 of 192 (only-new 18, only-live 8); Red Arena 34/27, Standard Red 35/31, Red Shadow Milk 28/28, Hound 19/20 of 48 each. The other 15 decks, seeds 611-612: 56 against 52 of 120. The red run used the first version of movesCookies, without the self-tucking costs (Cheese, Yam); its mirrors are the same.
Not changed: Fire Spirit Cookie's early skill (p9gGoBt3n turn 4: passing 9 of 24, the skill 3 of 24).

## 2026-12-26: wins by an empty board, and Red Arena's second Cookie (Jeff: "just publish it")

Studied by deck: the 7 replays from 2026-12-22 08:02 to 2026-12-25 05:23 UTC (last: png7vyUSi). The next study starts after that.
- emptyBoard (W, ai.ts lethalChoice): the winning-turn finder only looked when break LV.10 was in reach. It now also looks when the other player could be left with no Cookie in the battle area and none in hand (Expert: at most one Cookie in the hand it sees; Hard: no cards in hand). HtddEP4w3 turn 14 (Hollyberry): live 0 of 3, now 3 of 3. ZaAEEuRqe (Hound) turn 8: 0 of 3, now 3 of 3; turn 10: 0 of 3, now 2 of 3.
- raSecondOut (skill, Red Arena): from turn 3, both break areas under LV.5, one Cookie out: a second Arena Cookie comes down instead of passing. fTctohtVs turn 3, practice finishes with Hard on both sides: Bacon Roll 24 of 24, Cherry 23 of 24, passing 8 of 24. Turn 7, once its attack is done: a second Cookie 14 of 20, passing 2 of 20; live Expert passed 4 of 4 and 6 of 6 times; now, thinking fresh as on the site, it plays the second Cookie 8 of 8 times on both turns. (Tries inside one process are not independent: the turn planner remembers its plan by the match's seed.)
Lab (Expert 24 sims, plan 24, same deals, one seat new against live): Red Arena, seeds 701-712, raSecondOut alone: 25 against 25 of 48. All 19 decks, seeds 721-722, both (raSecondOut at 0.08, now 0.15): 82 against 83 of 152 (only-new 4, only-live 5). Even: the fixes are for rare turns.
Nothing clear found for Red Shadow Milk (vzgrXk2aF) or Purple Arena (zcrLUVvoG).

## 2026-12-30: six fixes from the games of December 27 to 29 (Jeff's yes to each)

Studied by deck: 8 new replays, up to 2026-12-29 16:41 UTC (last: 7Z3yQtYUm). The next study starts after that. Each bot change has a switch in DSW.
- tuckTarget (ai.ts 'target' and a skill): an effect that puts an opposing Cookie in the trash (Starfruit Cookie, Little Star) used to like the lowest HP best and could choose nobody. Jeff: "case to case basis: when the opponent is already low HP why would you trash it, but if its high HP its good to trash." With a Cookie of 3 HP or more there, one is chosen, the highest HP first; with only lower ones the sample games decide. WYRmm4diX turn 4: Xitang Cookie (4 HP) 67 of 300 practice finishes, nobody 24.
- tuckOwn (skill): Jeff the same day: "it tucks your cookie following the tuck rules, but it trashes your opponents high HP cookies." Which own Cookie Little Star tucks already matched people in recorded games (Yogurt Cream Cookie, or the hurt one that has attacked). One gap: with nobody of theirs to trash, Starfruit Cookie still trashed a fresh Cookie of its own (2MBXqDT7Y turn 10, live 4 of 4; now 0 of 8). A hurt, rested or trash-effect Cookie may still go.
- lateSmall (skill): own break area at LV.6 or more, a 1 HP Cookie does not join the one already out unless it knocks something out or its On Play works. WYRmm4diX turn 10: ending the turn 139 of 300, Skater Cookie 56.
- jujubeKeepCookie (skill): General Jujube Cookie's discard is not one of the last two Cookies in hand while something else can go. q3yR3o6aP turn 11: 47 against 23 of 300. keepPaidTrap steps aside there.
- flourIdle (veto): LV.2 Mystic Flour Cookie BS11-053 does not pay for its skill when no Cookie of theirs has 5 HP. No effect on results measured; Jeff: "stop it".
- mtSugarFirst (skill, Millennial Tree): on an empty battle area Eternal Sugar Cookie BS11-036 comes down before Mozzarella Cookie BS3-028, unless Millennial Tree Cookie BS4-038 can pay its On Play. hZF4kACZt turn 9: 95 against 63 of 300.
- src/play/fresh.ts, all four games: "Start match" compares the page's script names with the ones on the server and reloads once when they differ, then opens the match with the same choices. A tab left open since before 2026-12-20 played pbCAMjLVb with the old bot (inferred from its choices). No answer in 1.5 seconds, or offline: the match just starts.
Practice finishes re-deal the hidden cards for each sample. The older way kept the real cards, so its samples were nearly one game (12 of 12 against 0 of 12 where 300 deals gave 4 against 3): do not trust those counts.
bot-test: 7 new checks pass (3 of 3 tries each). Two c3cpijfkF checks (turns 11 and 13) come and go, on main too.

## 2026-12-30: two fixes from Jeff's Red Shadow Milk mirror (Jeff: "code", "and publish")

Replay M2iAC7Sdp, played on the version with the six fixes above; Jeff won on turn 17. Each change has a switch in DSW.
- boardRethink (search.ts turnChoice, all decks): a whole-turn plan is made again when the other player put a new Cookie out since it was made. On turn 6 "End turn" still matched the old plan, so Blooming Dancheong Jewel was not used on the fresh 3 HP Affogato Cookie: 103 against 32 of 300 practice finishes. Old plan kept 0 of 5, now 4 of 4.
- parfaitCombo (skill, Red Shadow Milk): when Parfait Cookie faints on the other player's turn, it brings in a LV.1 that faints too (1 HP, or Basil Pesto or Mala Sauce Cookie with its On Play), so Shadow Milk Cookie BS9-010 comes out next turn. Turn 11: 138 against 75 of 700; live skipped it 6 of 8, now 0 of 10. Only with no Shadow Milk Cookie out: on Jeff's turn 12, with one out, bringing in nothing did better (237 against 185 of 300).
- Tried and left out: Blooming Dancheong Jewel before an attack that would leave its target under 3 HP (turn 8, 131 against 88 of 597 with the hidden cards dealt again). Expert sees the Overhydrated Dough Swamp Jeff held; with it, both orders end on the same board, and Expert kept attacking first. 12 against 11 of 23 lab pairs.
Lab (Expert 24 sims, plan 24, same deals, one seat new against live): Red Shadow Milk mirror and one other deck, seeds from 801: boardRethink 13 against 13 of 25, parfaitCombo 11 against 11 of 23, everything (with the Jewel change) 41 against 42 of 65. All decks' mirrors, seeds from 901, boardRethink: 23 against 21 of 48. Even: these are rare turns.
Practice finishes that deal the hidden cards again overrate choices that depend on a card Expert can see.
bot-test: the 4 new checks pass (3 of 3 tries each). Two others failed in the full run: c3cpijfkF turn 13, which comes and goes on main too, and rhL7ar9eY turn 8, 1 of 3 tries; alone it was right 35 of 36 times, live 36 of 36, and the code it runs did not change.

## 2026-12-30: Blooming Dancheong Jewel usually before attacking

Jeff, on the Jewel change left out above: "but usually jewel is better before attacking anyway case to case basis still". Added as a leaning (switch jewelFirst); it replaces the Jewel half of rsmJewelLater (2026-12-22), which said the opposite.
- jewelFirst (skill, all decks): with the Jewel in hand, a Cookie of theirs at 3 HP or more and support for the Jewel and an attack, an attack that does not knock out by itself loses 0.03.
- Two plan styles, jewelFirst and jewelFirstOne (ends with one Cookie out), so a turn that uses the Jewel first is always weighed. They are not doubted for a knockout still open at the end (fairStyles): the Trap in the other player's hand stopped it in any order, and that used to throw every Jewel-first plan out.
Recorded games, turns where the Jewel could go first and both or only the Jewel was used: people Jewel first 30, attack then Jewel 3; Expert 9 and 18. Today's Expert at 48 such recorded turns: Jewel first 16 without the leaning, 21 with it. M2iAC7Sdp turn 8: 0 of 5 before, 5 of 5 now.
Lab (Expert 24 sims, plan 24, same deals, one seat new against live, mirrors of the 4 decks with the Jewel, seeds from 1001): 46 against 43 of 107 (only-new 9, only-live 6). Red Shadow Milk 9/11 of 26, Standard Red 11/10 of 26, Hound 15/12 of 27, Hollyberry 11/10 of 28. Even.
bot-test: 106 of 108, with the new turn 8 check. Two fail, as on older code: c3cpijfkF turn 13, and rhL7ar9eY turn 8, where the second of its three seeds is close to a coin flip on 1484851 (before both of today's changes), on main and here alike.

## 2026-12-30: Shadow Milk trade and Knight Cookie (Jeff: "go ahead", with a find of his own)

Replay roYSJ8745, Red Shadow Milk mirror, Jeff won on turn 17. Both changes have a switch in DSW.
- milkTrade (in findSureKo): a LV.1 knockout that cannot fail is no longer pushed when it leaves less support than Shadow Milk Cookie BS9-010 needs to hit their Shadow Milk Cookie and take 1 HP. Turn 6: that attack 213 against 118 of 300 practice finishes with both hands and all HP cards as they were (178 against 92 dealt again; Hard on both sides 35 against 17 of 43). Live 0 of 10, now 10 of 10. A knockout that wins the game is still pushed.
- selfFaint (skill, all decks, and findSureKo): Knight Cookie BS9-012 next to a second Cookie takes 3 damage at the end of the other player's turn, so hits are not spent on it. Jeff: "it killed knight cookie even if knight cookie was going to die by its own effect anyway". The Jewel on Shadow Milk Cookie instead: 528 against 457 of 900 with the real cards, 496 against 383 of 900 dealt again; Hard 10 against 9 of 21, too few to tell. A weight of -0.1 and -0.2 did not change the choice, -0.35 does.
- Tried and left out: never fainting their second LV.1 of a turn (30 spots, about even); Mala Longxia Cookie as the turn 5 refill (124 against 83 of 300 dealt again, 114 against 112 with the real cards).
Lab (Expert 24 sims, same deals, one seat new against live), Red Shadow Milk mirror and one other deck, seeds from 9101: new 79, live 76 of 121 pairs; 3 differ, all for new. Rare turns, so close to even.
bot-test: the 2 new checks pass (3 of 3 tries each). c3cpijfkF turn 13 and rhL7ar9eY turn 8 failed 1 of 3 tries, as in the last full run; the two new switches change no score at any choice of those two games.
When the support cannot pay the steal as well, the plain hit on their Shadow Milk Cookie counts the same way (milkTrade). Published without Jewel-first, on Jeff's word ("2 new first"): together with it the bot found the turn 6 attack 7 of 12 times from the start of the turn. The branch with both is claude/cr-shadow-milk-knight.
On the published version: turn 6 right 11 of 12 from the start of the turn, both new switches off 6 of 12; bot-test 107 of 109, the same two fail.

### Jewel-first, tuned on top of those two (Jeff: "2 new first", then he sees this one)

- Cause of the roYSJ8745 turn 6 mistake: 3 support, and Shadow Milk Cookie's hit (2) with its steal (1) needs all of it; the Jewel (1) took the steal's support. Now `milkFirst` switches the leaning and its two plan styles off for the turn when the Jewel would leave too little for that hit and steal, also while Shadow Milk Cookie is still in the Extra Deck. It replaces jewelFirst's own exemption for that attack.
- roYSJ8745 turn 6 from the start of the turn (_turnd.ts, 39 12): Shadow Milk Cookie attacks Shadow Milk Cookie 11 of 12, as on the live version (PR 179); 7 of 12 before this tuning. M2iAC7Sdp turn 8: Jewel first 3 of 3.
- The other branch's extra 0.16 for that attack (milkTrade as a skill, and its line in weakerKill) is not needed with this and is left out: with jewelFirst at 0 the bot is exactly the live one.
- The 48 recorded turns: Jewel first 21 with the leaning, 16 without; 7 turns differ. Those 7 played out 3 times each way, then 100 practice finishes each (scripts/_jval.ts), leaning on against off, of 300: 285/283, 53/13, 3/0, 299/273, 102/95, 24/18, 289/231. Practice finishes use Normal habits, so the size of the gaps is a guide only.
- Lab (same settings, seeds from 1101, one seat with it, one without): 55 against 55 of 104 (only-new 4, only-live 4). Red Shadow Milk 13/14 of 26; the other three decks 42/41 of 78. Even. The other three were run just before the 0.16 was taken out, which only counts with a Shadow Milk Cookie BS9-010 on both sides.
- bot-test: 110 of 111, with a new check for roYSJ8745 turn 6 from its start; c3cpijfkF turn 13 fails as before.

## 2026-12-30: Eternal Sugar mirror (Jeff: "case to case for time keeper", "yes i would", "code all")

Replay XfKChiRso, BS13 ESC mirror, Jeff won on turn 20. Each change has a switch in DSW.
- tkCase (escTimekeeper): Timekeeper Cookie BS1-037 no longer gets a plus for coming down on its own turn or as the refill. Turn 11: Sugarfly Cookie instead 227 against 146 of 300 practice finishes with the real cards, 219 against 187 dealt again, Hard on both sides 49 against 38 of 67. Live played Timekeeper Cookie 4 of 9 times, now 2 of 10.
- LV.3 Eternal Sugar Cookie BS10-049 did better still on turn 11 (Hard 37 against 23 of 46), at break LV.4. Jeff keeps his rule: not before LV.5 ("No Eternal Sugar still").
- flipFinish (skill, all decks, and the quick score): with "discard a FLIP Cookie, activate its FLIP" on offer (Shadow Milk Cookie BS9-030), a FLIP whose damage knocks one of theirs out is paid, and the damage goes on that Cookie. Before, the target rule did not look for a knockout during an attack and could pick Wedding Cake Cookie on 6 HP. The practice finishes did not agree on turn 15 (263 against 227 from one point, 143 against 261 from an earlier one); it is in on Jeff's word. Weighed: paid 5 of the 7 times that spot came up.
- trapTwo (skill, all decks): the attacks still coming this turn would knock out a LV.3 Cookie together, and a Trap would keep it in play: +0.05 for the Trap, on the first attack and on the last alike. Jeff: "case to case basis sometimes i trap on the 2nd attack for them to waste their support". Turn 16, first attack: a Trap 8 of 12 before, 12 of 12 now. There, Passion Meets Sloth against no Trap: 54 against 4 of 300 (real cards), 53 against 31 (dealt again), Hard 23 against 10 of 120.
Late in a game, with small decks, practice finishes with the real cards are close to one single game: test from two starting points.
Lab (Expert 24 sims, plan 24, same deals, one seat new against live): BS13 ESC, seeds 2001-2009, 14 against 15 of 36; Arena Yellow, Cheese, Millennial Tree and Yam Time mirrors, seeds 2101-2103, 10 against 9 of 24. Together 24 against 24 of 60. Even.
bot-test: 111 of 112, with the new turn 15 check (3 of 3). c3cpijfkF turn 13 fails, as on older code.

## 2026-12-30: Hound Deck, the practice games made Red Velvet Cookie faint (replay jfAjWch7Q; Jeff: "code all")

Hound Deck mirror, Jeff won on turn 16 with one Red Velvet Cookie out from turn 5. Each change has a switch in DSW.
- ownFaint (ai.ts, 'target'): "make up to 1 of your Cookies faint" goes on a Cookie whose faint effect works on my turn (a Cake Hound), else on nobody. The practice player picked Red Velvet Cookie itself in 8 of the 16 recorded spots (people and Expert: 0 of 16), now 0. So practice finishes of Hound games were wrong: turn 9 read 293 of 300 for the bot, 80 with Red Velvet Cookie played properly. The older Hound positions of 2026-12-22 (pos.json) finished again: Shadow Milk Cookie out of the Extra Deck and no Burning Spice Cookie cost are still best; playing Red Velvet Cookie, which read far too low, is not bad.
- velvetTurn (houndStep, a whole-turn plan style; a support skill; houndBodies): Jeff's turn, a Cake Hound or Pomegranate Cake Shaman down, Desert Oasis, the attack, the Hound faints, Red Velvet Cookie's skill. Turn 6 in his seat: 0 of 5 before, 5 of 5 now. The only Red Velvet Cookie no longer goes to support with none out (10 of 10 before at turns 6 and 12 in his seat, now 0 of 10).
- stageFirst (skill, all decks): Desert Oasis placed and used before the first attack, weight 0.12, counted once a turn and the same for passing, or the bot passes to avoid it. Turns 7, 9, 11: used first 3, 4 and 4 of 6. Weights 0.03 and 0.06 did little.
- ownHit (vetoed): damage from my own card on my turn never goes on a Cookie of mine that lives through it (Cake Monster Army hit itself on turn 13; eHN8JdUvB turn 11).
Lab (Expert 24 sims, same deals, one seat new against live, Hound Deck in that seat): 27 against 24 of 105 before the Oasis tuning and ownHit; the final version, with the three XfKChiRso changes on too, 29 against 22 of 76 (only-new 17, only-live 10). Leans better, not proven. BS13 ESC with everything on: 3 against 4 of 12.
bot-test, split over 4 cores: c3cpijfkF turn 11 fails with the hidden cards hidden (seeAll 0, how that check runs), 2 of 2 with seeAll on, as on the site.

## 2026-12-30: Blooming Dancheong Cookie comes out of the Extra Deck (replay qg7iUQg3Y; Jeff: "1. case to case 2. yes 3. case to case but its a good play")

Standard Red mirror, Jeff went first and won on turn 15. Each change has a switch in DSW.
- Cause: the rule from Jeff's review of game 178 (an Extra Deck Cookie next to another Cookie "would just sit there") gave Blooming Dancheong Cookie BS13-018 a minus, although its On Play draws 2. In recorded games the bot skipped it on 13 of the 19 turns it could come out, and the live version skipped it 26 of 26 times at those 13.
- extraDraws (ai.ts, score 'extra'): that rule no longer covers an Extra Deck Cookie whose On Play draws now, unless its own level could take the break area to 10 or drawing loses the game. The 13 spots: played 26 of 26.
- malaBack (score and skill): Mala Longxia Cookie returns to hand after its knockout when an Extra Deck Cookie that draws can then come out, and the spot is kept for it. A plus for returning it just to play it again for its On Play was tried and taken out: it lost 5 Red Shadow Milk lab games that live won and won none back; without it those 5 are won again. That use is weighed as before.
- dancheongTurn (dancheongStep, a plan style): the sure knockout on their LV.3, Mala Longxia Cookie back, Blooming Dancheong Cookie, its draw, its attack; always among the plans weighed when their LV.3 is out.
Practice finishes of 300 (real cards / dealt again; Hard on both sides): turn 8, that line against passing 212 to 67 / 194 to 73; 18 to 7 of 23, 13 to 4 of 21. Turn 6: 168 to 56 / 162 to 91; 17 to 8 of 27, 10 to 8 of 16. From the start of the turn: turn 6 0 of 6 before, 6 of 6 now; turn 8 0 of 6 before, 6 of 6 now (counted with the first malaBack; the bot-test checks run on the final version).
Lab (Expert 24 sims, plan 24, same deals, one seat new against live): Standard Red (its mirror and one other deck, seeds 3001-3020) 52 to 47 of 80, Hollyberry mirror 16 to 13 of 20, Red Shadow Milk mirror 24 to 24 of 44. Together 92 to 84 of 144 (only-new 16, only-live 8): leans better, not proven, and the malaBack change was made after seeing part of these games. Hound Deck and Arena Blue mirrors, first version: no game differed in 40.
bot-test, split over 4 cores: 116 of 118, with 2 new checks. c3cpijfkF turns 11 and 13 fail the same way on main (cf55e21).

## 2026-12-30: Hollyberry mirror, two copies of one Cookie (replay NfvBkoR55; Jeff: yes to all three, the discard "case by case")

BS13 Hollyberry mirror, Jeff won on turn 18. Each change has a switch in DSW.
- twinKey (planKey, ai.ts, all decks): a plan step named the card only, so with two copies of a Cookie in the battle area every plan that picked one hit the first. The later copies now carry their place. Turn 9: Fire Spirit Cookie's skill on the 1 HP Hollyberry Cookie, not the 4 HP copy: 134 against 69 of 300 practice finishes, 120 against 64 with the real cards, Hard on both sides 11 against 2 of 22.
- koRethink (stale in search.ts, all decks): the plan expected that Cookie to be gone, but a Trap and a heal FLIP kept it on 1 HP, and the skill still went to the other one. When the damage being aimed would knock out one of theirs and the plan's target would not faint, the rest of the turn is planned again. Turn 9 with Jeff's real answers: the knockout 0 of 6 before, 0 of 6 with twinKey alone, 6 of 6 with both.
- lastLifeHp (skill, all decks, -0.2): when my attacker's faint would lose the game, paying its HP for damage that cannot become a knockout this turn is weighed down. Turn 15 at that question: paid 6 of 6 before, 0 of 10 now. Real cards 193 against 0 of 200 for not paying. Not a rule: with a knockout in reach nothing changes (BHKwrK8hF turn 15 and p9gGoBt3n turn 13, where paying was right).
- awakenTimekeeper (skill, Hollyberry, +0.03): Timekeeper Cookie leans to being the discard for an Awaken when a LV.3 Hollyberry Cookie is the other choice, not against decks that move Cookies. Turn 13: 2 of 10 with the first weights, 0 of 6 before.
212 saved games: 15 questions of this kind for the bot, 12 hit the first copy, 1 knockout missed (this one). So it is rare, and the lab shows no gain.
Lab (Expert 24 sims, same deals, one seat new against live): Hollyberry, seeds 3001-3040, 36 against 37 of 80; Standard Red, Hound, Purple, Yam Time, Arena Green and Cheese mirrors 43 against 43 of 83. Together 79 against 80 of 163. Even.
With the qg7iUQg3Y changes (PR 181) in both, seeds 3201 on: Hollyberry 14 against 11 of 22, Standard Red 10 against 10 of 22.
bot-test, in 6 parts, with PR 181 in: 118 of 120, with two new checks (turn 9: 2 of 3 tries); c3cpijfkF turns 11 and 13 fail, as on main. Studied and left alone: the heal FLIP skipped on turn 14 (Hard: no difference).

## 2026-12-30: Hound Deck, one Cookie on his turn, and no empty Cake Monster Army skill (replay JGhdjdrJo; Jeff: "too keen on playing 2 cookies all the time at the opponents turn", "code")

Hound Deck mirror, Jeff won on turn 16. In the 9 recorded Hound games the human player ended 45 of 45 turns with one Cookie, the bot 26 of 65 with two; with two it lost at least one on the next turn 20 of 26 times, with one 13 of 39. Each change has a switch in DSW.
- houndRefill: with a Cookie still out the Hound Deck never fills the empty place on the other player's turn, late in the game too (emptyFirm was only firm below break LV.6), and houndBodies no longer gives a Cake Hound a plus there. A Cookie whose On Play does something then is still allowed. Turn 14: empty 91 against 41 of 200 practice finishes (dealt again), 0 to 0 with the real cards; turn 12 about even (129 to 122).
- reviveIdle (vetoed): a skill that costs only support and whose whole effect hangs on playing a Cookie from the trash is not used with no such Cookie there or no free place. In the 19 decks that is Cake Monster Army Cookie. Turn 5, attacking for 2 instead: 159 against 108 of 200 (174 to 116 with the real cards). Turn 13: no gain seen. The bot did both 5 of 5 times before, now 0 of 3.
- Tried and left out: doubting every Hound turn that ends with two Cookies one of which can be knocked out next turn: 57 against live's 71 of 149. The same only on turns without a knockout: 68 against 71. The second Cookie on its own turn was right on turn 15, and on turn 9 with the real cards (150 to 30; 151 to 158 dealt again).
Lab (Expert 24 sims, same deals, one seat new against live, Hound Deck in that seat): 70 against 71 of 149 before PR 181, 43 against 42 of 105 on top of it. Even.
bot-test, split over 4 cores, with 2 new checks: only c3cpijfkF turns 11 and 13 fail, as with both switches off.

## 2026-12-30: Expert's clock, 10 seconds a turn at most, every game (Jeff: "all expert bots can think longer maximum is 10 seconds"; asked which games: "all")

Each game has its own copy of the clock (`onClock` in its search.ts): everything Expert thinks in one turn on the site counts, for its own turn and for its choices on the other player's turn each. No sample game starts after 9.75 s. The lab passes its own effort and has no clock.
Before (slowest turn in the test games below): CookieRun already had 10 s for its plan since 2026-12-18, but the look for a winning line (up to 2 s) came on top, 12.6 s; HORO-BEAT 8.1 s a round; Haikyu 7.2 s; Marvel 16.5 s (0.9 s for every choice, no limit for the turn).
- CookieRun: same sample games, the winning-line look and every choice after the plan are now inside the 10 s.
- HORO-BEAT: turn search 6,000 to 15,000 sample games and up to 75% of the clock; one choice 600 to 1,500 sample games, up to 2 s.
- Haikyu: plan search 4,000 to 10,000 sample games and 5 to 10 s; one choice as HORO-BEAT.
- Marvel: one choice 500 to 1,200 sample games, up to 1.8 s early in the turn and 0.9 s after that. One choice never uses more than half of what is left.
Site timing, new against the version live before (0c41b2f), 4 games at once on 4 cores (games won, thinking time against live, slowest turn new and live):
- CookieRun 10 of 16, 9.9 s, live 12.6 s and past 10 s in 8 turns.
- HORO-BEAT 41 of 80, 1.8 times the thinking, 9.7 s, live 8.1 s.
- Haikyu 34 of 60, 2.0 times, 9.6 s, live 7.2 s.
- Marvel 40 of 80, 1.2 times, 9.9 s, live 16.5 s.
So more time is not a clear gain anywhere; Haikyu leans better. Tried and dropped for Marvel: each choice a fifth of what is left (31 of 80, later choices starved).
Checks: bot-test 119 of 122; c3cpijfkF turns 11 and 13 and, now and then, rhL7ar9eY turn 8 fail, on live too (turn 8: 1 of 2 runs on both, 0 of 30 single tries on both). bot-lab check.ts passes; separate.ts fails on live too (rps.ts and sandbox.ts are shared).
In tests, the same position asked again shares its clock: call `forgetClocks` (or `forgetPlans`) first, as bot-test.ts now does.

## 2026-12-30: Standard Red, a FLIP Cookie for the knockout, a late Jewel, the last small Cookie (replays 7kFRvChEA, Lnpf9hZCu, QPknagXp8, etgbtsvrn; Jeff: "1 yes, 2 yes, 3 case to case")

Four Standard Red mirrors against the live version of PR 183. Each change has a switch in DSW.
- flipKo (all decks): Agar Agar Cookie (1 HP, FLIP) came down next to another Cookie to finish Fire Spirit Cookie, and lost the exchange. Three things pushed it: the sureKo skill's plus, the learned plus for a knockout, and passDrop, which threw away every plan without that knockout as "passing" it. A sure knockout that needs a FLIP Cookie from hand gets no plus from sureKo and -0.08 on that Cookie, and a turn without it stays among the plans; also when the attack was stopped by their Trap. A knockout that ends the game is as before. Not a rule: over 261 such spots in the saved games it is even (5034 against 5035 of 10440 finishes). Turn 9, Hard on both sides, with it against without: 2 to 26 of 33 (QPknagXp8), 9 to 27 of 36 (etgbtsvrn). The bot did it every time before; from the start of the turn now 0 of 8 and 0 of 9 (once in 3 in bot-test for etgbtsvrn).
- lateItem (all decks): supLate (Jeff on Ancient Healer's Gaze: "rarely played this late") put every Item in support late in the game. It no longer covers an Item that deals damage, and lastBody no longer skips the thinking on that choice from break LV.8 with such an Item in hand. Lnpf9hZCu turn 13, Blooming Dancheong Jewel: to support 5 of 5 before, 0 of 6 now. That game was mostly lost by then with the real cards.
- lastSmall (all decks, +0.05): the area is empty on their turn at break LV.8 or more, the big body's faint would end the game and their remaining damage reaches it, a smaller Cookie's faint would not, and both are in hand: the smaller one leans ahead, and the "biggest body" rule (2026-12-07) does not decide it. QPknagXp8 turn 10: Yeot Cookie 5 of 5, Timekeeper Cookie before.
Lab (Expert 24 sims, plan 24, same deals, one seat new against live): Standard Red, seeds 700-709, 24 against 18 of 40 (only-new 6, only-live 0); all 19 decks, seed 720, 39 against 37 of 76; Arena Green and Green Shadow Milk again on fresh deals, seeds 730-737, because each lost 2 there: 31 against 29 of 64. Together 94 against 84 of 180 (only-new 18, only-live 8).
bot-test, split over 4 cores, with 3 new checks: only c3cpijfkF turn 11 fails, as on main.

## 2026-12-30: Spoiler Raid's extra is not paid against an attack already at 0 (replay fpetcMoQ6; Jeff: "yes, code it")

Jeff: "one silly play i noticed is using the additional skill of spoiler raid on fire spirit who just deals 1 since the additional 2 damage is not affected by traps". Switch trapExtra in DSW.
- A Trap's extra cost that only takes more attack damage off (Spoiler Raid, Tower of Frozen Waves) is not paid when the attack is already at 0, at any level and in the practice games. In the 10 such spots of the saved games the rules and Hard paid every time, Expert 13 of 60 tries; the people never did. Now none, except where the exception below applies.
- Exception, left to be weighed as before: Shadow Milk Cookie (BS9-010) waits in the Extra Deck for a second LV.1 faint and one of the bot's LV.1 Cookies can lose the HP.
- Tried and left out: also refusing to pay 1 HP for the last 1 damage unless it saves a Cookie. Lab, Hound Deck, Red Shadow Milk and Standard Red, seeds 860-883: 63 against live's 76 of 143 (only-new 9, only-live 22), worst in Red Shadow Milk, which wants its own LV.1 Cookies to faint.
Lab of what was kept (Expert 24 sims, plan 24, same deals, one seat new against live), the same three decks, seeds 884-899: 60 against 57 of 96 (only-new 3, only-live 0). Without the exception, seeds 868-883: 48 against 52 of 94 (only-new 5, only-live 9).

## 2026-12-31: the board test, how a fix is tested from now on, and the faster way to run it (Jeff: "Boards plus some full games", then "it takes too long to test out new bot fixes ... without sacrificing accuracy", "Steps 1 to 3 only")

`tools/cookierun/board.ts` (how to run it is at its top). From the same saved spot, with the same cards, the old and the new Expert each play one turn, on both sides of the table. Where they differ, the old Expert plays on for both sides and the board is scored after the reply and after the next turn. The scorer is `judge-net-grader.ts` (the 100-input judge of 2026-12-18), not the judge Expert plays by.
Why boards: over 31 misplays Jeff agreed to fix, the right move left the better board 18 times at the end of the bot's own turn, 23 after the reply and 23 after its next turn with this scorer; with the judge Expert plays by 12, 17 and 20. The scorer picks the winner of a saved game 67% of the time, 59% up to turn 4, and boards do not show slow plans such as running out of deck.
The order for a fix:
1. One board test with the whole fix and each piece on its own (`--new=` once for each), 400 spots, a new seed. The old Expert's part is played once for all of them.
2. One batch of full games, 160, of the version to publish. It only raises an alarm when the new bot is clearly worse. Do not run more because the count leans one way.
A run that is stopped goes on where it was with the same command, and gives no verdict before the planned number is done.
Faster by: checkpoints at the start of each turn instead of replaying the match from the first card (`board-core.ts`, in the test's own copy of the engine, not on the site); the old Expert's games and boards played once and kept; no thinking for the other player while the new version still plays the same as the old.
`--slow` leaves out the checkpoints and the skipping: 76 turns and 24 full games came out exactly the same both ways, also against a version with another engine.
Time on 4 cores: 3 versions on 1,516 turns each 6.9 minutes (before, about 8 minutes for one version on 1,572); 160 full games 5.3 minutes.
Check of the test: Normal and Hard playing Expert's turn are both caught (z -4.6 and -4.2 over 520 turns, 3.5 minutes for the two).

## 2026-12-30: the double check, General Jujube Cookie's double attack, support kept for a Trap (replay xsYwSGyjx; Jeff: "code", "case to case basis that the bot should think about")

Jeff on turn 3: "It played Xitang for no reason, since it should have used Xitang skill first before fire spirit skill. the bot still has a habbit of making silly plays like this". Turns 3, 5 and 9 share one cause: the better turn was in none of the whole-turn plans. All three changes only add plans to weigh. Switches in DSW.
- mendPlan (all decks): each plan written also gives corrected versions: a free damage skill before the other step, their Cookie instead of nobody, no second Cookie when the rules' next choices do not have that already. At most 4; with the list full, each takes the place of the variation written last.
- jujubeTurn: with 4 or 5 support, General Jujube Cookie BS13-016 comes down, attacks, its skill readies 2 support and the other Cookie attacks too. Over 15 such spots in saved games better in 2, worse in about 5: never a plus.
- holdTurn (all decks): the damage skills that leave support for a Trap in hand, then end of turn.
- Tried and left out: a plan more for an attack's extra damage paid or not, and corrections on top of a full list. With both: 84 against 92 of 183 full games (won only by new 12, only by old 20).
Replay turns 3, 5 and 9: 4 of 4 right each (live: 1 of 6, 0 of 5, 0 of 5).
Kept version against live: full games, seed 3, 81 against 80 of 160 (7 to 6); board test, seed 2, 1264 turns, 67 differ, better 28, worse 24, z -0.1. Even: it fixes these plays, it does not make Expert measurably stronger overall.
bot-test: 127 of 129. c3cpijfkF turn 11 fails as on main; NfvBkoR55 turn 9 missed 2 of 3 there, and over 8 tries on its own 6 right against live's 7, so it wobbles on both.

## 2026-12-31: a planned skill that no longer does anything, and knocking out the smaller Cookie (replay xBXmRJRwN; Jeff: "do all")

Standard Red mirror, Jeff won on turn 13. Switches in DSW, both for all decks.
- planIdle (turn 6): the plan had General Jujube Cookie's knockout, Spoiler Raid stopped it, and its skill still discarded a card for nothing (live: 3 of 9 tries). A planned skill that does nothing any more is dropped and the rest of the turn planned again. Now 0 of 8.
- smallKo (turn 8): both attacks went on Fire Spirit Cookie and his 1 HP Snapdragon Cookie stayed out (+1 for his Jujube, which then knocked out Timekeeper Cookie). The sureKo skill took 0.08 from every attack outside its line, also one that knocks out another Cookie by itself. That minus is gone; no plus is added. Practice finishes: Snapdragon first 102, the bot's turn 17 of 200; Hard 15 and 1 of 32. Now it is knocked out 4 of 4 (live 1 of 6).
- Not a rule to hit Snapdragon Cookie first: over the other saved spots better about as often as worse.
Against live: board test, seed 31, 1552 turns, 36 differ, better 17, worse 10, z 1.6 (35 of the 36 come from smallKo); 160 full games 81 against 80 (4 to 3). No clear difference overall.
bot-test (run in parts): c3cpijfkF turn 11 fails as on main; NfvBkoR55 turn 9 missed 2 of 3 once, over 20 more tries 18 right against live's 17.

## 2026-12-31: a skill's damage plus an attack knock out a Cookie together (replay c3cpijfkF turn 11; Jeff: "lets fix that hound one it keeps getting it wrong", "do all")

The turn 11 check of 2026-12-17 asked for the wrong turn. 400 Normal finishes, real hands, deck order dealt again: Cake Monster Army's skill for a Pomegranate Cake Hound draw (the check) 137, Pomegranate Cake Hound attacks and pays Cake Hound's Crown 172, the skill brings back Raspberry Mousse Cookie, does 1 to Red Velvet Cookie (3 HP) and Raspberry Mousse Cookie attacks for 2: 218. Expert played that in 0 of 12 tries. Switch skillKo in DSW, every deck:
- skillKoStep (plan style): a damage skill now, then an attack, knock out a higher Cookie than any attack alone does. Tried out on a copy of the game, at most 60 tries a step. A plan to weigh, never forced; written only when that knockout is there (`quiet` in search.ts), because a turn by habit in its place thinned out the sample games (board test 3 better, 10 worse).
- takeForKo: "bring back a Cake Hound, not a FLIP card" (faintTake, Jeff 2026-12-16) answered before the plan was read, so even a chosen plan went off course. It stands aside only when another Cookie completes such a knockout.
Turn 11: 11 of 12 before the `quiet` part, 7 of 8 after. The bot-test check now asks for this knockout, with every card seen (3 of 3).
Against live: board test, seed 12, 1524 turns, 9 differ, better 4, worse 3, z 1.2; full games, seed 12, 81 against 80 of 160 (156 the same). Rare, so no measurable strength gain.
bot-test: 128 of 129; rhL7ar9eY turn 8 fails the same way on live (3 of 3 runs each).
- houndBack (Jeff, same day: "Cakehound on a ckaehound dekc is still better yes", "score it lower"): in the Hound Deck a Cookie brought back that is not a Cake Hound scores 0.02 lower when a Cake Hound could be. Weighed, not banned. Turn 11's knockout over 12 tries: 9 at 0.02, 6 at 0.04; over 8 tries 7 at 0, 2 at 0.08, 0 at 0.15. Hard finishes with the real hands: the knockout 193, the bot's Cake Hound turn 129 of 368.
With PR 188 in, against live (5c912e1): board test, seed 13, 1548 turns, 7 differ, better 2, worse 1, z 1.4; full games, seed 13, 78 against 80 of 160 (157 the same, only-old 2). The turn 11 check now asks for 3 of 6 tries (5 of 6). bot-test: 131 of 131.

## 2026-12-31: the support card in Red, heals that save nothing, attack and effect damage, the cheaper knockout (replay aQkPeAYWD; Jeff: "code all")

Standard Red mirror, Jeff won on turn 12. Switches in DSW.
- redSupport (Red decks): the only General Jujube Cookie, Spoiler Raid and Eternal Vow went to support with Peppercorn Cookie in hand, and Overhydrated Dough Swamp on turn 3 ("still the best trap for red"). In 49 saved Standard Red games the person put a FLIP card there 87 of 100 times with one in hand, Dough Swamp 0 of 73. The plans now start from a FLIP card, and other cards get -0.04. Practice games hardly tell the cards apart (113 to 120 of 250), so this is Jeff's rule, not a measured gain.
- healWaste (all decks, Expert): no discard for a heal on a Cookie that faints in the same hit anyway, played out on the real cards ("it should have known if the top deck is another heal or not"). 7 of 62 paid heals in the games of Dec 30-31.
- fullHit (all decks): "there is damage it can trap as attack damage and damage it cannot trap as effect damage read properly still". The effect damage of an attack's Then counts for the faint; a Trap is credited only with the attack damage it takes off. The rules read the card's steps (hitFalls); when the faint would end the game Expert plays each answer out with the engine (trapHolds). Against the engine on 1018 attacks in saved games: 1006 the same; in 82 of them the attack damage alone would not have shown the faint.
- cheapKo (all decks, -0.12 on the dearer attack): turn 9, Timekeeper Cookie's attack for 3 support where Blooming Dancheong Cookie knocks out the same Snapdragon Cookie for 2 and leaves 1 for a Trap: 440 against 228 of 1159 practice finishes. Expert now plays Plum Blossom Palace, Timekeeper Cookie on Fire Spirit Cookie and Blooming Dancheong Cookie (477 of 1159), with 1 support left, 8 of 8.
Against live (4e99dc7), seed 21: board test, 1556 turns, 256 differ, better 99, worse 88, z 1.8; without redSupport 172 differ, 70 to 54, z 2.5. 160 full games 77 against 80 (21 to 24). No clear difference overall.
bot-test: the check eHN8JdUvB turn 7 failed 1 of 2 tries; over 40 tries it is right 35 times, live 34, so it is now asked 10 times and wants 7.
Open: turn 5, Xitang Cookie with General Jujube Cookie instead of a second Xitang Cookie (Jeff): 305 against 203 of 400, Hard 45 against 22 of 54, and in none of Expert's plans.

## 2026-12-31: Xitang Cookie with General Jujube Cookie, and the play-off (replay aQkPeAYWD turn 5; Jeff: "code the number 2", "always a case to case basis")
- jujubeTrap: the jujubeTurn plan is also written with 3 support, when the 2 support its skill readies pay for a Trap in hand. With 3 support it is weighed by the play-off alone (`only`), so the other plans are chosen as if it were not there.
- jujubeDuel (search.ts playOff): a jujubeTurn plan that was not picked plays 120 pairs of sample games to the end of the match against the plan that was, and is taken only when it is ahead by 1.65 standard errors (at least 30 pairs, at most a quarter of the turn's time; about 1 s). The decks are shuffled for each pair: with the real deck order alone Normal finishes hardly tell the two turns apart (+0.06), Hard finishes do (190 against 151 of 190).
- The play-off against Hard finishes, 33 spots of saved games: it changed the choice in 4 (Hard +1.00, +0.46, +0.04, 0.00) and in none where Hard says the turn is worse.
- Turn 5: General Jujube Cookie in 15 of 20 tries (live 0 of 8).
Against live (181545e), seed 41: board test, 1544 turns, 3 differ, better 2, worse 1. 160 full games 81 against 80, 159 played the same. bot-test 139 of 139.

## 2026-12-31: Expert finds its own turns, and plays the best few to the end of the match (Jeff: "ok go", then "Publish it")

Jeff was disappointed that the bot learned slowly and still misplayed. Fixing one replay at a time left full games even, so the search itself was changed. Switches in W.
- Faster copies (engine.ts Match.copier, copy, fork): a match keeps a mark at the start of each turn, and a copy starts there instead of from the first card. 11 times faster; 300 of 300 copies identical to a full replay. Expert's thinking as a whole is about twice as fast.
- findTurns, findShare, findLines (search.ts findTurns): many whole turns played with loose picks, the best varied again, judged from the board they leave. The best 3 join the written plans. Alone it was about even on 366 boards.
- finals, finalGames, finalShare (search.ts finals): the best 6 turns are also played to the end of the match, up to 150 times, decks shuffled; that score and the short games' score count the same. On 51 contested boards with 6 turns each, finished by stronger players, the short games agreed 0.34, the finishes 0.35, both together 0.41 (small sample).
- The General Jujube Cookie play-off still runs, after the finals.
Against live (df0bba4), site clock: 140 of 240 full games at 5 s a turn, 91 of 160 at 10 s; together 231 of 400 (58%, z 3.1). Played before the Jujube play-off was put back after the finals. On a busy computer the other steps used up the 10 seconds and the play-off got no time (replay aQkPeAYWD turn 5 right 1 of 6), so a turn that may end in a play-off keeps a quarter of its time for it; every other turn is as in those games. Now 12 of 16 (live before this: 15 of 20).
Testing: the labs and board.ts think with 24 sample games a turn, the site with about 1,500. For a change to the search, play full games with the site's clock (scripts and raw results: project files, cookierun-study/own-turns-2026-12-31/).
board-core.ts knows both kinds of engine now (before and after the built-in marks); fast and --slow gave the same rows on 64 turns.
bot-test: the check of bqcmXXVCA turn 8 asked again without forgetting the plan of the try before; it forgets it now. eHN8JdUvB turn 13 can miss 1 of 2 with the hidden cards not seen; seeing them, as on the site, 0 of 6 wrong.

## 2026-12-31: The support card is weighed with the whole turn when Expert is low on Cookies (scan of all saved games; Jeff: "Yes, code it")

All 261 saved games were scanned against the live bot (8bc5294) on the site's clock: 1,783 turns, 245 suspects, 24 confirmed misplays. The other turn was finished by thinking players, with the other player's best answers. Finishes by Normal's habits mislead (they said +0.27 where thinking players said 0).
- lastBody off (all decks): with 2 or fewer Cookies in hand it answered with a Trap, Item or Stage before the turn was planned. It fired on 131 of 1,219 turns and was behind 8 of the 24 misplays (replays UoLefheZB, m7r4AmGQj, rhL7ar9eY, LYPNCWWwq, sANdXZigM, VpahmFDne, pvNRMbk5B, 3appB4edB). Those 8: 0.375 to 0.557 (se of the gain 0.088). The other 123: +0.013 (se 0.015).
- LYPNCWWwq turn 7: Peppercorn Cookie to support in 18 of 20 tries, Overhydrated Dough Swamp in 0. m7r4AmGQj turn 8: Peppercorn Cookie 15 of 20, Spoiler Raid 0. Game 1189 turn 11, the game the rule was made for: both Cookies stay in hand in 12 of 12 tries at the site's setting without the rule.
- Checked and not the cause of the rest: more thinking time, a fresh start after a Trap, smaller skill points, another split of the 10 seconds. The other 16 share no cause.
Against live (8bc5294), site clock: 92 of 160 full games at 10 s (57.5%, pairs won both 21, lost both 9). Leans better, not proven on its own. Scripts and raw results: project files, cookierun-study/misplay-scan-2026-12-31/.
bot-test: game 1180 turn 5 (Fire Spirit Cookie knocked out, hidden cards not seen) is right 26 of 30 tries, live 30 of 30, so it is asked 10 times and wants 7. Seeing them, as on the site, both versions knock out Snapdragon Cookie 30 of 30.

## 2027-01-01: Expert solves winning turns on the real cards, and a new board judge (Jeff: "go do them ... i want the bot to be very smart")

- solve.ts `solveWin`: can the player to move win this turn whatever the other player answers, on the real cards. It proves 168 of the 209 game-ending turns of the 261 saved games, half of them in under 10 ms. Used three ways (switches in W): sureWin (its own winning turn, before anything else), sureLoss (whole turns after which the other player has a sure win are left out, with a longer look at the best few), sureDodge (its answers on the other player's turn).
- On 91 turns of lost games where not every turn lost for sure, Expert now walks into a sure loss 43 times, live 59.
- expertNet: the board judge learned from games of the smart practice player (two rounds, 94,000 games in the second). On 1,548 turns of saved games it tells who won better than the live one.
- engine.ts: `Match.snap()` copies in the middle of a turn, `exec` is split into parts (one huge generator kept V8 compiling again). 42,275 saved answers and 60 practice games are the same as before.
- The check of its answers (dodge) counts on the 10 second clock.
- Rules: 19 rules switched off in two groups (strategy, wasted cards) on 1,544 turns: no clear difference either way, so they all stay.
- Tried and left out: the solver inside the practice games, practice on more cores, and checking the other player's other answers in Expert's own turn (which Cookie they bring in) for a sure loss.
- The 10 seconds: the checks for sure losses had taken the time of the last comparing (finals), which got no practice games at all on 11 of 24 hard turns. Writing plans now takes 28% (16 plans still fit), finding turns 17%, the checks 16%, finals 25%, and the first plan leaves a little time to plan again. Before, every plan got 1 to 3 short games, now 5 or more.
- aQkPeAYWD turn 9 (support left for a Trap) failed 15 of 24 tries before that, now right 16 of 16.
- Against live (3fdf576), site clock, 10 s: 232 of 400 full games (58.0%, se 2.5, pairs won both 57, lost both 25). The longest turn 9.9 s.
- The 24 confirmed misplays: 0.422 from there, live 0.352 (se of the gain 0.047), the best turn known 0.625.
- bot-test: 138 of 139; r2ucqWhWJ turn 19 is right 9 of 12 tries, live 7 of 12, so it is asked 8 times and wants 4.
Scripts and raw results: project files, cookierun-study/expert-plan-2027-01-01/.

## 2027-01-01: General Jujube Cookie gets the credit when a FLIP turns up (replay TkNojYReN turn 16; Jeff: "code and publish")

His extra 1 damage knocked out Mala Longxia Cookie, the last HP card was Yeot Cookie and its FLIP was used. The faint was credited to the FLIP card, so his skill readied nothing. `hurt` now remembers who deals the damage before any FLIP. He is the only card that reads that credit ("attack or effect"); the 15 other knockout cards look at their own attack and were played with the FLIP used, skipped and absent: all right. 0 of his 37 skill uses in 220 older saved games had this, so only TkNojYReN plays back differently, from that skill on.

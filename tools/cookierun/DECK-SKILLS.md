# CookieRun deck skills

Each EcoEco deck has its own skills (Jeff, 2026-12-19). A skill counts in full for its own deck and a quarter for other decks; '*' skills count everywhere.
Code: src/sim/cr/deck-skills.ts. A skill adds win-chance points to an option and to any whole-turn plan that makes that choice; the sample games still decide.
Deck rules (not weights): Purple starts with Salt Cellar, then Yogurt Cream, Starfruit or Blueberry Pie (2026-12-22). BS13 Cheese redraws a hand with no Golden Cheese Cookie (other than BS3-025) and starts with one (deckRule). BS13 Standard Red starts with Fire Spirit, then Xiaolongbao, Xitang, Mala Longxia, General Jujube, and Timekeeper or Snapdragon last (Jeff, 2026-12-20). BS13 Yam Time starts Eternal Sugar Cookie, else Lotus Root Phantom or Braised Pork Cookie, else Sikhye Cookie (Jeff, 2026-12-20). BS13 Bamboo starts Scallion Kimchi Cookie, then Gim Cookie, then Herb or Bellflower Cookie, FLIP cards last (Jeff, 2026-12-21).

Sources: Jeff's own game plans (project notes), and 126 recorded games against Expert sorted by exact deck list (Jeff's good plays, Expert's misplays, scored by sample games).


## Every deck
- **fillOnMyTurn**: A Cookie fainted on the other player's turn and one of mine is still out: the gap is filled on my own turn, not now, unless the new Cookie's On Play does something right away (Jeff, 2026-12-19; RULEBOOK "almost never replace it right away"). In the replays Jeff said no 285 times of 506, Expert said yes 235 times, 134 of them with no On Play.
- **refillOnPlayNow**: Jeff, 2026-12-19 (replay UVHxduRbC, his turn 5): when the battle area is empty on the other player's turn and a Cookie must come down, it is one whose On Play hits right away (Mala Longxia Cookie on his LV.1), not one that does nothing (Timekeeper Cookie).
- **skillBeforeAttack**: Jeff, 2026-12-19 (replay UVHxduRbC, turn 10): a free skill that deals damage (Xitang Cookie: 1 damage to a Cookie with 4 or more HP) is used before attacking, while its target still qualifies.
- **noIdleUse**: Jeff, 2026-12-19: "only use the skill when it is able to actually do something, not just use it blindly; you use a lot of skills or cards that don't do anything." A skill or Item whose choice has nothing to choose, or whose condition is not met, is weighed down (a consideration, not a ban).
- **damageSkillUse**: Jeff, 2026-12-20 (replay ox7nca8pv: Fire Spirit's 1 damage skill skipped on the CPU's turn 1): a skill that deals damage and has a target is worth using, most of all on the first player's turn 1 ("almost nothing can be done on the first turn", and the opponent has no support for a Trap yet). Going second, holding the support for a Trap like Overhydrated Dough Swamp is also fair, so there is no plus when the skill would leave a Trap in hand unpaid. Case by case.
- **healFlipSpare**: Jeff, 2026-12-20 (replay cAR5DdNSA turns 3 and 7: the CPU skipped Agar Agar Cookie's FLIP twice with 4 and 5 cards in hand, once on Xitang Cookie left at 1 HP, which Fire Spirit's 1 damage skill then finished): "you missed a couple of heal flips you could have taken because you had enough cards to discard." A heal FLIP that costs a discard is worth it with cards to spare, more so when the Cookie is low enough for a small hit to finish it.
- **exposeForChip**: Jeff, 2026-12-20 (replay cAR5DdNSA turn 2: Xitang Cookie came down only to use its free 1 damage skill on a Fire Spirit Cookie with 6 HP; Fire Spirit hit it down to 1 HP and finished it next turn): "you were very vulnerable to the counter attack of Fire Spirit." A LV.2 or bigger Cookie that comes down next to my Cookie when it can knock nothing out this turn, and the opponent's board can knock it out or leave it at 1 HP next turn, is weighed down. Not when my battle area is empty or its On Play does something now.
- **safeChip**: Jeff, 2026-12-21 (replay r2ucqWhWJ turns 15 and 17: Leek Cookie could hit Bamboo Blade Cookie for 3 with 6 and 7 support out and only 1-cost Traps in hand, and the CPU ended the turn): "there are times you did not attack but you could have and still have enough support for protection." An attack that deals damage and still leaves the support the Traps in hand need gets a plus. The other side of keepTrapPay.
- **sureKo**: Jeff, 2026-12-21 (replay ZBkTqjgCr): turn 8, Xitang Cookie's free skill, Blooming Dancheong Jewel and Xitang's attack knocked out his Xitang Cookie whatever he answered, and the CPU split its damage instead; turn 12, Mala Longxia Cookie's On Play would have finished a 1 HP LV.1 for free. A knockout that cannot fail this turn, adding up every source of damage against the Traps they can pay for, gets a plus on its next step; spending the support it needs elsewhere, or ending the turn, gets a minus.
- **flipKo**: Jeff's yes, 2026-12-30 (replays QPknagXp8 and etgbtsvrn turn 9: Agar Agar Cookie, 1 HP, came down next to another Cookie to finish Fire Spirit Cookie, and he won the exchange). A knockout that needs a FLIP Cookie from hand came out even over 261 such spots in the saved games, so the usual plus for a knockout is taken back on that Cookie. It is weighed case by case, and one that ends the game keeps its plus.
- **lastSmall**: Jeff, 2026-12-30: "case to case" (replay QPknagXp8 turn 10: at break LV.8 Timekeeper Cookie, LV.2, came down over Yeot Cookie, LV.1, with four support cards still active on his side, and its faint was the last one). When the big body's faint would end the game this turn and a smaller Cookie's would not, with another Cookie in hand to follow it, the smaller one leans ahead. Weighed, not a rule.
- **selfFaint**: Jeff, 2026-12-30 (replay roYSJ8745 turn 6: Blooming Dancheong Jewel finished Knight Cookie): "it killed Knight Cookie even if Knight Cookie was going to die by its own effect anyway". Next to a second Cookie, Knight Cookie faints by itself at the end of the turn, so damage goes on the other Cookie. Weighed, not a hard rule: a knockout that wins the game counts as before.
- **hitSomebody**: Jeff, 2026-12-21 (replay ZBkTqjgCr turn 6: Fire Spirit Cookie's skill was paid for, then aimed at nobody): damage that is already paid for always goes on one of their Cookies, best of all one it finishes or that can still be knocked out this turn.
- **attackThenHit**: Jeff, 2026-12-21 (replay ZBkTqjgCr turn 6): "wasted 1 damage from Fire Spirit by doing the effect first before attacking." When an attack is sure to knock its target out alone, against the Traps they hold and can pay for, a damage skill that costs support comes after it and goes on the Cookie that is left.
- **breakMath**: Jeff, 2026-12-21 (replay ZBkTqjgCr turn 12: at break LV.7 the CPU put Timekeeper Cookie, LV.2, next to a 1 HP Snapdragon Cookie, LV.1, exactly LV.10, and lost both next turn): a Cookie that makes my two Cookies out worth the last levels of my break area, while the one already out is nearly gone, is weighed down. A lower level that keeps the total under LV.10 is fine. Weighed, not a rule.
- **keepPaidTrap**: Jeff, 2026-12-21 (replay ZBkTqjgCr turn 3: a heal FLIP was paid with Overhydrated Dough Swamp, the only Trap 1 support could pay for, with two General Jujube Cookies in hand): the only Trap my support can pay for is not the card discarded; an extra copy of a Cookie goes first.
- **keepTrapPay**: Jeff, 2026-12-19 (replay UVHxduRbC, turns 8 and 10): "you used all your support, you should have saved for a Trap since the opponent can severely punish you; you didn't even get any advantage since you didn't kill any Cookie." Spending the support a Trap in hand needs, on a move that makes no Cookie faint, is weighed down.
- **redFlipToSupport**: Jeff, 2026-12-19 (replay UVHxduRbC, turn 8): in Red a FLIP card goes to the support area before a Trap ("in red you barely refresh your deck"); the Trap stays in hand.
- **redSupport**: Jeff, 2026-12-31 (replay aQkPeAYWD: the only General Jujube Cookie, then two Traps went to support with Peppercorn Cookie in hand, and Overhydrated Dough Swamp on turn 3): "still the best trap for red". In Red a FLIP card is the support card, and Dough Swamp stays in hand; another card only when it is clearly better.
- **cheapKo**: Jeff, 2026-12-31 (replay aQkPeAYWD turn 9: Timekeeper Cookie knocked out Snapdragon Cookie for 3 support, and nothing was left for a Trap): "attacking bloomign would have been better cheaper and stronger while having enough for a trap". The dearer attack on a Cookie that a cheaper one also knocks out, when only the cheaper one leaves support for a Trap.
- **jujubeTrap** (a plan, no points): Jeff, 2026-12-31 (replay aQkPeAYWD turn 5): "jujube could have killed a cookie and activate its skill to activate 2 support and pass the turn now the bot would have had enough for trap, this is always a case to case basis". Played off against Expert's first choice; taken only when clearly ahead.
- **snapdragonLast**: Jeff, 2026-12-19 (replay UVHxduRbC, turn 8): Snapdragon Cookie (BS3-006) gives my LV.2+ Red Cookies +1 just by being out, so the bigger Cookie attacks first, and Snapdragon's own 1 damage attack comes last or not at all. 2026-12-21 (replay ZBkTqjgCr turns 8, 10 and 12): also when the bigger Cookie is still in hand and can come down and attack this turn.
- **sugarLv3Late**: Jeff, 2026-12-19, every Yellow deck: the LV.3 Eternal Sugar Cookie (BS10-049) waits until my break area is LV.5 or higher, where its effect works.
- **taxSurvivor**: Jeff, 2026-12-20 (replay isCrP3buz turn 4: Eternal Sugar Cookie raised the attack cost of his Cream Ferret Cookie, then the CPU knocked out that same Cookie): "why would you target something that you will kill with the skill?" A raised attack cost goes on a Cookie that will still be there on the opponent's turn; if every one of them is about to be knocked out, attack first. Case by case: "use free skills before attacking" does not apply here. 2026-12-21 (replay eujHiDfN4 turn 6): never used and then aimed at nobody while a Cookie of theirs will still be standing.
- **mtRefill**: Jeff, 2026-12-20 (replay isCrP3buz turns 5 and 15): Millennial Tree Cookie (BS4-038) is usually played on the opponent's turn, when my battle area is empty and a Cookie must come down: pay its 1 and bring a LV.2 back from the break area (Elder Faerie Cookie most of all). That heals the break area and fills two spots.
- **mtOnPlayYes**: Jeff, 2026-12-20 (replay isCrP3buz turn 6: the CPU skipped the On Play to attack): Millennial Tree Cookie (BS4-038) heals the break area, so its On Play is used when a Cookie can come back, unless that 1 support is the one a knockout this turn needs.
- **mtFaerieBack**: Jeff, 2026-12-20: the Cookie Millennial Tree brings back from the break area is Elder Faerie Cookie most of all (its On Play then trashes a LV.1 from the break area), then Eternal Sugar Cookie.
- **mtKeepOne**: Jeff, 2026-12-20: holding Millennial Tree Cookie (BS4-038) with a LV.2 to bring back, 1 support is kept unused on my turn when one of my Cookies could be knocked out next turn, so it can come down and pay on the opponent's turn. Not for a move that knocks a Cookie out. (2026-12-21, replay eujHiDfN4: was only when every Cookie of mine was at 3 HP or less.)
- **timekeeperLast**: Jeff, 2026-12-22: "misplays by playing Timekeeper over Xitang and alike. Timekeeper is only good [against] decks that tuck" (the opponent's deck). Red Timekeeper Cookie BS6-010 is the last choice while the opponent's deck does not move its Cookies and another Cookie can come down. FLIP cards and Snapdragon do not count as another Cookie: Jeff himself picked Timekeeper over those.
- **handHit**: Jeff's yes, 2026-12-22 (replay goM8eAKB2 turn 10): with one Cookie out and a free spot, a Cookie in hand that deals damage for free when it comes down (Xitang, Mala Longxia) and can still attack this turn comes down before the turn attacks or ends. Weighed, not a rule.
- **tuckTarget**: Jeff, 2026-12-30 (replay WYRmm4diX turn 4: Starfruit Cookie trashed its own Cookie, then chose nobody with Xitang Cookie on 4 HP there): tucking with Starfruit Cookie and Little Star is good, but the target is case by case: "when the opponent is already low HP why would you trash it, but if its high HP its good to trash." A Cookie with 3 HP or more is taken, the one with the most HP first; when all of them are lower, it is left to the sample games.
- **tuckOwn**: Jeff, 2026-12-30: Starfruit Cookie "tucks your cookie following the tuck rules, but it trashes your opponents high HP cookies." Its own Cookie to tuck is one that is hurt, has already attacked, or does something on its way to the trash (Yogurt Cream Cookie). With nobody of theirs to trash (LV.3 only), a Cookie at full HP that has not attacked stays out (replay 2MBXqDT7Y turn 10: a fresh Starfruit Cookie went to the trash for nothing).
- **jujubeKeepCookie**: Jeff's yes, 2026-12-30 (replay q3yR3o6aP turn 11: General Jujube Cookie's skill was paid with one of the last two Cookies in hand, Overhydrated Dough Swamp was kept, and next turn there was no Cookie left to play): with two Cookies or fewer in hand, that discard is a Trap or another card, not a Cookie.
- **lateSmall**: Jeff's yes, 2026-12-30 (replay WYRmm4diX turn 10: at break LV.6 with 4 cards left in the deck, Skater Cookie, 1 HP, came down next to Dark Cacao Cookie just to attack for 1; ending the turn won 139 of 300 practice finishes, playing it 56): once my break area is LV.6 or higher, a 1 HP Cookie does not join the one already out unless it can knock something out this turn or its On Play works.
- **flipFinish**: Jeff, 2026-12-30 (replay XfKChiRso turn 15, asked if Shadow Milk Cookie should throw Pistachio Cookie away to finish a 1 HP Cookie): "yes i would". Paying it when the FLIP's damage knocks one out gets a plus.
- **malaBack**: Jeff's yes, 2026-12-30 (replay qg7iUQg3Y turn 8): Mala Longxia Cookie returns to hand after its knockout when that makes room for an Extra Deck Cookie that draws. The spot is then kept for that Extra Deck Cookie.
- **trapTwo**: Jeff, 2026-12-30 (replay XfKChiRso turn 16: two attacks for 3 knocked out Shadow Milk Cookie, 6 HP, and no Trap was used): "case to case basis sometimes i trap on the 2nd attack for them to waste their support". A Trap that keeps a LV.3 Cookie from fainting to the attacks of this turn gets a small plus on either attack.
- **lastLifeHp**: Jeff's yes 2026-12-30 (replay NfvBkoR55 turn 15): when losing the attacking Cookie would lose the game, paying its HP for damage that cannot become a knockout this turn is weighed down (Fire Spirit Cookie). Weighed, not a rule: with a knockout in reach nothing changes (replays BHKwrK8hF turn 15 and p9gGoBt3n turn 13, where paying was right).
- **jewelFirst**: Jeff, 2026-12-30: "usually jewel is better before attacking anyway, case to case basis still". Blooming Dancheong Jewel needs a Cookie with 3 HP or more, so an attack that does not knock out by itself is weighed down a little while the Jewel could go first. Replaces the Jewel half of rsmJewelLater (2026-12-22).
- **stageFirst**: Jeff's yes 2026-12-30 (replay jfAjWch7Q turns 7, 9 and 13: Desert Oasis was placed or used for its +1 attack damage after the only attack): Desert Oasis usually goes before the attack, placed first too when the support pays for both. Weighed case by case. People used it before an attack 18 times and never after the last one.

## BS13 Cheese
- **cheeseTakeBack**: Smoked Cheese / Burnt Cheese: say yes, and take Golden Cheese Cookie back out of the break area (Expert said no in 4 of Jeff's 7 games).
- **cheesePayJunk**: Paying Smoked/Burnt Cheese from hand: a junk card when a Golden Cheese Cookie is already in the break area, so the Golden Cheese in hand is kept.
- **cheeseSetUpFirst**: Before attacking: City of Eternal Gold on the Golden Cheese just played from the break area, then Awaken it, then attack (Jeff's order in every Cheese game).
- **cheeseGodOfRiches**: Golden Cheese Cookie BS9: yes to the extra 1 damage (an HP card back to hand), then Golden Shield to heal it back.
- **cheeseShadowMilkLate**: Yellow Shadow Milk Cookie from the Extra Deck when the break area is LV.6 or higher (Jeff), or earlier when it helps close out a game (the opponent's break area at LV.6 or higher; Jeff, 2026-12-19).
- **cheeseShadowFirst**: Jeff, 2026-12-19 (replay 9tACj6BzB turn 14: 66% against 3%): when Yellow Shadow Milk Cookie is coming out this turn, it comes out before any attack.
- **cheeseSmokedFirst**: Jeff, 2026-12-19: "smoked cheese attacking and then using the effect to bring back golden cheese from break: should have used the skill first and attacked with Golden Cheese for more damage."
- **cheeseNoSmallLeft**: Jeff, 2026-12-19: a LV.1 or LV.2 Cookie is never left on the board when my turn ends. Burnt or Smoked Cheese may come down only to use its skill at once (or when the battle area is empty on the other player's turn, to tuck it on my turn and bring Golden Cheese back).
- **cheeseGoldEarly**: Jeff, 2026-12-19: Golden Cheese Cookie goes out early (not the 1 HP BS3 one from hand).
- **cheeseAwakenFirst**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): Golden Cheese Cookie is Awakened before any attack (replay 6dErmBRqo turn 8).
- **cheeseGoldAttacks**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): Golden Cheese Cookie attacks 4.4 times a game for Expert and 6.6 for people. The turn does not end with that attack open, and a Golden Cheese that can be played from hand comes before Burnt Cheese Cookie's skill (replay C5fcbmiba turn 10).

## BS13 Hound Deck
- **houndBodies**: The Cookie that comes down is a Cake Hound (its faint effect is the plan), not a second Red Velvet Cookie. With none out Red Velvet Cookie comes down (Jeff's yes 2026-12-30, replay jfAjWch7Q: his one Red Velvet Cookie won the game).
- **houndNotVelvet**: My own Cookie made to faint is a Cake Hound, never Red Velvet Cookie (Jeff left the target empty 3 times rather than pick it).
- **houndSpiceIdle**: Burning Spice Cookie's "make a Cookie faint" only when a Cake Hound is the one to faint (Expert said yes twice where no was better).
- **houndMilkOut**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): Red Shadow Milk Cookie comes out of the Extra Deck when it can (missed in replays jPG2E4ZhB turn 11 and nXAxvXgF7 turn 13, the clearest misses of this deck).
- **houndCycle**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): people play about 4 Cake Hounds and Shamans a game, Expert fewer than 1. The free spot goes to one of them on my own turn, most of all when something out or in hand can make it faint this turn, so its effect works; Pomegranate Cake Shaman counts too.
- **velvetTurn**: Jeff's yes 2026-12-30 (replay jfAjWch7Q turn 7: Red Velvet Cookie went to support with none out): with no Red Velvet Cookie out, the last one in hand does not go to support while another card can. The turn itself (Cake Hound first, attack, the Cake Hound faints, then its skill) is a whole-turn plan of its own (houndStep).

## BS13 Standard Red
- **redStageKept**: Jeff, 2026-12-20 (replay eWLJL4fDF: Plum Blossom Palace went to support on turns 5 and 11 with no Stage out, and the CPU ran out of cards): in Standard Red the Stage matters, so with no Stage out it stays in hand and is placed; it draws a card when it comes down and more after knockouts.
- **redKeepPressure**: Early pressure (Jeff): the turn does not end while a Cookie or the Blooming Dancheong Extra can still come down (Expert's biggest leak with this deck).
- **redFireSpiritLeads**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): Fire Spirit Cookie is the main attacker: people attack with it 2.7 times a game, Expert 1.3. The turn does not end with that attack open, and with an empty board late in the game Fire Spirit is the last stand, not Mala Longxia Cookie (replay fmKjeZAAo turn 16).

## BS13 Hollyberry
- **hollyPair**: Two Hollyberry Cookies together: the one that comes down is a Hollyberry when another is out.
- **hollyJamFirst**: Soul Jam: Light of Passion before the attacks, not after.
- **hollyTigerLess**: Nutmeg Tiger Cookie attacks less: Hollyberry or Fire Spirit usually did more (Expert's misplays).
- **hollyFirst**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): Hollyberry Cookie comes down before Nutmeg Tiger Cookie (replay rABspYLsC turn 3).
- **hollyPalaceFirst**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): a knockout already made this turn means Plum Blossom Palace draws a card, so it is used before the next attack (replay 3in2Qr3L4 turn 5).
- **awakenTimekeeper**: Jeff, 2026-12-30 (replay NfvBkoR55 turn 13, asked if Timekeeper Cookie goes before a LV.3 Hollyberry Cookie as the discard to Awaken): "case by case". A light lean only, and none against a deck that moves Cookies.

## BS13 Red Shadow Milk
- **rsmLv1Bodies**: Red LV.1 Cookies come down (they feed Red Shadow Milk when they faint on the other player's turn), not Timekeeper Cookie.
- **rsmShadowMilk**: Red Shadow Milk Cookie comes out of the Extra Deck as soon as it can (Jeff's plan).
- **rsmJewelLater**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): an attack that is open goes before Blooming Dancheong Jewel is spent (replay xvW99XqCH turn 6), and Shadow Milk Cookie comes out as soon as it can: people 2 times a game, Expert once in 2 games.
- **parfaitCombo**: Jeff's yes 2026-12-30 (his replay M2iAC7Sdp turn 6; the bot missed it on turn 11, 138 of 700 practice finishes against 75): when Parfait Cookie faints on the other player's turn, the LV.1 it brings in faints too (a 1 HP Cookie, or Basil Pesto or Mala Sauce Cookie with its On Play), so Shadow Milk Cookie comes out next turn. Weighed only with no Shadow Milk Cookie out: with one out it did worse (turn 12, 185 against 237 of 300).

## BS13 Bamboo
- **flourSkillFirst**: Mystic Flour Cookie uses its skill before it attacks.
- **bambooOneFlour**: Elder Faerie, Gim or Herb Cookie before a second Mystic Flour Cookie.
- **bambooHoldBlade**: Bamboo Blade is kept for a turn where it matters (Jeff ended turns holding it).
- **bambooSwapUse**: Jeff, 2026-12-21 (replay r2ucqWhWJ: turn 11 the CPU paid for Mystical Bamboo Forest and placed nothing; turn 17 Leek Cookie and the Stage only traded a FLIP card for another FLIP card): "you missed played the stage effect." A swap is used when it does something: the opponent's FLIP count goes up, or my Bamboo Blade Cookie attacks after it this turn (its +1 to every Cookie). Otherwise it is weighed down, more when it costs support.
- **bambooSwapFirst**: Jeff, 2026-12-21 (replay r2ucqWhWJ turn 19: Bamboo Blade Cookie attacked with the Stage unused, so its "all of your opponent's Cookies receive 1 damage" never happened): a swap goes before Bamboo Blade Cookie's attack, and the swap places a card even when it trades a FLIP card for a FLIP card.
- **bambooBladeOut**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): Bamboo Blade Cookie needs 8 FLIP cards in both support areas and no LV.3 Cookie of mine out. Expert got it out in 2 games of 6, people in 5 of 9. My FLIP cards go to support until then, no LV.3 blocks it when it is close, and it comes out and attacks when it can.
- **bambooScallionFirst**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): Scallion Kimchi Cookie comes down before Elder Faerie Cookie's skill is used (replay i2wDjhCRE turn 8).

## BS13 Flour
- **flourEarly**: Peach Blossom and Oyster Cookie early; Awakening Ancient Forest goes in the support area; the skills are used before the turn ends.
- **flourBodies**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): Mystic Flour, Peach Blossom and Oyster Cookie come down every game (Jeff won 3 of 3 that way). None goes to support while another card can.

## BS13 Green Shadow Milk
- **gsmWindArcher**: Yes to Wind Archer Cookie's effect, every time; Roguefort Cookie comes down and uses its skill.

## Arena Yellow
- **ayEarlyBodies**: Madeleine and Sour Belt Cookie early, the Clotted Cream Extra when it can come out, Sugarfly Cookie around break LV.5 (Jeff).
- **ayMadeleineLate**: Late in the game (break LV.6+) Madeleine Cookie's cost of a Cookie into the break area is skipped (Jeff, twice).
- **ayAttackers**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): Madeleine Cookie attacks (Jeff 5 times a game, Expert never), Clotted Cream Cookie comes out of the Extra Deck by the middle of the game, and late on Shadow Milk Cookie comes before Financier Cookie (replay 7nocyfDY9 turn 12).

## BS13 Yam Time
- **yamCandied**: Candied Yam Cookie out early with the Halite Monastery; Halite Gauntlet is kept for when it matters.
- **yamStageKept**: Jeff, 2026-12-19 (replay kEBoqHauf turn 3, 68% against 52%): with no Stage out yet, The Halite Monastery is kept in hand and Broken Signpost goes to the support area instead.
- **yamManggaeLate**: Jeff, 2026-12-19 ("questionable depending on the situation"): Manggae Rice Cake Cookie's +1 HP FLIP costs a card, so it is weighed down a little when cards are short (deck empty or two cards or fewer in hand).
- **yamStageUse**: Jeff, 2026-12-20 (replay MXwpp8rMt turn 4: the CPU placed The Halite Monastery and ended the turn without using it): the Stage is free, so it is used every turn while an HP card can still turn face-up.
- **yamStageBeforeKaymak**: Jeff, 2026-12-20 (replay MXwpp8rMt turn 6: Kaymak Cookie's skill went before the Stage, so it saw only 2 face-up HP cards and missed its +1 HP): The Halite Monastery goes first, then Kaymak Cookie's skill, so the skill reaches 3 face-up cards. Kaymak's discard for +1 HP is almost always paid.
- **yamRoles**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): Sikhye Cookie is support, not a body: Expert filled the empty spot 22 of 41 times, often with it. Candied Yam and Kaymak Cookie come down and attack (replays vJoFwCmcC turn 6, boQJsDtJa turn 4).
- **yamKaymakEarly**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): with room for it, Kaymak Cookie comes down before The Halite Monastery is placed (replay 4VgWcBGvc turn 3; missed 10 times).

## BS13 Millennial Tree
- **mtCombo**: Millennial Tree Cookie brings a Cookie back out of the break area; Elder Faerie Cookie then trashes a LV.1 there (Jeff's combo).
- **mtOneOut**: Jeff, 2026-12-21 (replay eujHiDfN4: "you keep forcing to have 2 cookies at all times, that's why Millennial Tree can't come down with its On Play"; "for Millennial Tree decks it's best to do the Millennial - Elder gameplan really"): one Cookie stays out, so when it faints Millennial Tree comes down, pays 1 and plays Elder Faerie back from the break area. A second Cookie comes down only to knock one out that turn, or for an On Play that does something right away. Tested (114 games each): the refill part helped (60 wins against live 57); also holding back a second Cookie on my own turn lost (50 against 56), so that part is off (MT1.main 0) until Jeff decides.
- **mtTwoLate**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): one Cookie out early, but with both break areas at LV.6 or more the empty spot is filled (replays JWBCZtNoc turn 19 and Dk88LqxS3 turn 20).
- **mtSugarFirst**: Jeff, 2026-12-30 (replay hZF4kACZt turn 9: with the battle area empty after a faint, the CPU brought out Mozzarella Cookie BS3-028): "Eternal Sugar would be better." Eternal Sugar Cookie LV.2 (BS11-036) comes down before Mozzarella Cookie, unless Millennial Tree Cookie BS4-038 can come down and pay its On Play.

## BS13 ESC
- **escTimekeeper**: Timekeeper Cookie on my turn or as the refill on theirs is case by case (Jeff, 2026-12-30), so it gets no plus; Eternal Sugar's skill is used; yes to Wedding Cake Cookie's heal.
- **escTimekeeperAttacks**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): Timekeeper Cookie is the everyday attacker too: people attack with it 7 times a game, Expert 2.7.

## Red Arena
- **raActiveAgain**: Red Arena synergy: Strawberry Mochi, Bacon Roll and Limited Edition Record set an Arena Cookie active again for another attack.
- **glitterSecond**: Jeff's yes, 2026-12-22 (replays yW6zBvq4a and bqcmXXVCA: he brought Shining Glitter out of the Extra Deck all 3 times he could, going second both games; from his turns 8 and 12 it won 17 and 16 of 24 practice finishes, Expert's own turn none). Going second its attack hits a second Cookie for 1. Only when the support pays for that attack; going first it was worse than passing.
- **raSecondOut**: Jeff's yes 2026-12-26 (replay fTctohtVs turns 3 and 7: it passed with one Cookie out and Arena Cookies in hand, and lost): Red Arena works in pairs, so early, with one Cookie out on my turn, a second one from hand comes down instead of passing. Weighed, not a rule: once either break area is LV.5+ it no longer counts (replay bqcmXXVCA turn 13, where passing was right).

## Arena Blue
- **abPeppermint**: Yes to Peppermint Cookie's FLIP (Jeff, 3 times; Expert skipped it).
- **abMousseLate**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): late in the game Raspberry Mousse Cookie comes down instead of ending the turn (replay 2VEbGZJqr turn 14).

## Purple
- **purpleSilentSalt**: Silent Salt Cookie is the big play when it can come down.
- **purpleSaltBack**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): early on, Salt Cellar Cookie is the one taken back or brought down, not Silent Salt Cookie (replay h62vgzH5T turn 9), and Starfruit Cookie before Stardust Cookie (replay aFxwHvZtp turn 2).

## Black Arena
- **baSupport**: Blueberry Cake Hound and Licorice Cookie go in the support area; the Poison Mushroom Extra comes out.
- **baLicoriceFirst**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): Licorice Cookie attacks before Skelecake Bomber (replay eMbm4MbMr turn 12).

## Arena Green
- **agGreenTea**: Green Tea Mousse Cookie comes down (Expert passed on it where it was best).
- **agMousseFirst**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): Green Tea Mousse Cookie comes down before Strawberry Crepe Cookie attacks (replay 53XiBLVH2 turn 15).
- **agWindmill**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): with both in hand, Cookie Windmill is used and not Piercing Arrow of Purity (replay 53XiBLVH2 turn 14).

## Purple Arena
- **paBonbonSupport**: Jeff's yes 2026-12-22 (deck by deck study of 165 games): Chocolate Bonbon Cookie goes to support before the Trap Coming To An Understanding (replay 78ZCNNfj7 turn 12).

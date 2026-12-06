# Rulings and timing fixes learned from CookieRift's patch notes (read 2026-12-06)

These are the interactions another simulator got wrong first and then fixed. Each one is a test our
engine has to pass before the card involved is allowed into the simulator. Source: cookierift.com/changelog.
The official Comprehensive Rules 1.8 (rules-1.8.txt) stay the authority.

General timing
- An attack ends with no damage and no attack effect if the attacking or the attacked Cookie leaves the battle area first (rules 7-1-1-3, 7-1-2-2).
- When a FLIP revealed during an attack removes a Cookie, that Cookie's own effects wait until the attack has finished.
- A redirect (Blocker, Broken Signpost) does not switch off the attack's own effect (Werewolf Cookie case).
- If a Cookie leaves during an end-of-turn effect, the replacement Cookie and its On Play resolve before the next end-of-turn effect. A Cookie played during the end of turn uses its own end-of-turn effect.
- "Then" effects that depend on a cost or an earlier move only happen if that move really happened (Olive Cookie: draw only if another Yellow Cookie actually went to the break area; Ice Pop Cookie: rest of effect only if the trash cost was paid).
- A cost that cannot be paid means the effect cannot be used at all (8-2-1-2); a protected Cookie cannot be moved to pay a cost (Warped Timeline protects Shadow Milk Cookie from your own effects too).
- Counting "support area got smaller" is checked after an effect has fully resolved; a swap inside one effect is not a decrease (Awakening Ancient Forest).
- Freeze effects (Frost Queen Cookie, Adventurer Cookie) keep the target rested through its controller's next Active Phase, even when applied on that player's own turn.
- When a damage limit and a damage reduction both apply, the Cookie's controller chooses how the damage resolves.
- Damage that was prevented is still "dealt" for undo purposes; Cookies whose HP cannot reach 0 (Divine Light Crystal) exist.
- Cards discarded to pay a cost do not trigger their "when discarded" effects (Chess Piece Cookies, Wave Drop); they do when discarded by an effect.
- Random hand-to-trash effects: the opponent picks from the shuffled face-down hand.
- A FLIP only exists on FLIP cards: a non-FLIP card flipped from HP offers nothing (Sorbet Shark Cookie BS5-074).
- A Refresh in the middle of an effect can shuffle away a card the effect was about to use; then that part does not happen and its cost is not charged (Soul Jam equip).
- Opening hand: Special Play Cookies do not count as starting Cookies; a hand with no starting Cookie must be redrawn.
- Nosy Wizard's refresh exemption starts only after all its starting HP is placed.
- "Cookies without a Skill": FLIP-only Cookies have no Skill; Blocker-only Cookies do.

Card specific
- Sorbet Shark Cookie (P-123): after attacking, draw 1 if 5 or fewer cards in hand.
- Dark Spirit Helmet: with 15+ cards in trash, Dark Choco Cookie gains +1 attack damage while the Helmet is in the battle area.
- Kingdom of Eternal Abundance: plays a LV.3 Cookie from the break area only when the Cookies put in add up to exactly LV.3.
- Blue Chili Pepper Cookie (BS7-077): Activate, discard 1; a rested opposing Cookie takes 1 damage if you have 5 or fewer cards in hand.
- White Pearl Cookie: attack effect costs only the extra Blue rest, no discard.
- Fire Spirit Cookie: can pay both HP costs of its Skill alone; its damage still resolves even if it faints.
- Light of Destruction / Light of Silence: no equip cost without Burning Spice Cookie / Silent Salt Cookie in the battle area.
- Stormbringer Cookie promo counts toward a one-copy limit; Wind Archer and Cream Puff promos count toward the four-copy limit.

# Rulings confirmed from Devsisters judge material and the community FAQ in the Hobby Collect Drive (read 2026-12-06)

The source documents are not stored in this repository. Each line is a behaviour the engine must keep.

- Older cards (up to BS4) show On Play, Activate, Once Per Turn, Your Turn and Blocker as icons. The icons are restored from the official card list (tools/cookierun/icons.json). A cost with no label is never guessed.
- On Play effects do not happen for the Cookie turned up at the start of the game, and a FLIP card used as the starting Cookie does nothing.
- On Play works on the opponent's turn too (a replacement Cookie). Activate works only in your own Main Phase. "Your Turn" effects are off on the opponent's turn.
- An On Play cost may be paid even when the effect then finds no target.
- The Trap Step allows one thing: a Trap or a Blocker, not both.
- A Trap's "-N attack damage" lowers the attack's own damage (never below 0). Extra damage from the attack's "Then" effect is separate and is not lowered.
- A mandatory "Then" effect must be carried out as far as possible ("up to" may choose 0; "discard 1" with an empty hand does nothing and the attack still stands).
- Order after an attack: damage, then the attacker's "Then" effect, then "when this Cookie faints" effects, then replacements (turn player first).
- A break area reaching LV.10 ends the game at once, before any "faints" effect.
- A Cookie placed in a break area by an effect has not fainted, so its "faints" effect does not happen.
- HP cards sent to the trash by a cost or an effect never use their FLIP. FLIP is only for HP cards turned up by damage. A Cookie whose last HP card is removed that way faints (and its "faints" effect happens).
- "+1 HP" from a FLIP goes on top of the HP pile, so the next point of the same damage turns that new card up.
- When several Cookies take damage from one effect, the player whose effect it is chooses the order. The owner of several fainted Cookies chooses the order of their "faints" effects.
- An effect that would put a third Cookie in the battle area does nothing.
- A Cookie that leaves the battle area and comes back is a new Cookie: effects on it are gone.
- An effect already applied stays even if the card that made it leaves.
- A card that is used goes to the trash before its effect happens, so the effect can choose that card.
- If the deck runs out in the middle of damage or an effect, the Refresh happens right there and the cards already in the trash are shuffled in.
- Refresh: the player chooses a LV.1 or higher Cookie from the trash for the break area.

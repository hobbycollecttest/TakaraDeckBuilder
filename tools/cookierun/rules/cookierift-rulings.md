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

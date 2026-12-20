# Bot lab

The workshop for the TCGsimu computer players and for deck testing. It is not part of the website:
nothing here is shipped to visitors, and running it costs nothing on Vercel or Neon.

It exists so that the bots are a standing project that keeps getting taught, measured and upgraded,
for every game on the site, instead of being rebuilt from scratch each time.

Run everything from the repo root.

## The tools

| Command | What it answers |
|---|---|
| `npm run bot:check` | Did any mistake the bot was already taught come back? Run before every bot change is published. |
| `npm run bot:audit -- horobeat hard 60` | The scoreboard: how often does a player make each known mistake? |
| `npm run bot:ladder -- haikyu hard normal 200` | Does player A beat player B, and by how much? |
| `npm run bot:league -- horobeat hard 8 --out=results/hb.json` | Every test deck against every other. |
| `npm run bot:report -- results/hb.json > results/hb.md` | Ranking, first/second split and matchup table from league results. |
| `npm run bot:swaps -- horobeat hard:sims=12 400 base.json idea.json` | Is this deck change better than the original? |
| `npx tsx tools/bot-lab/hunt.ts hard 60` | HORO-BEAT only: finds Summon Phases where the same board was reachable for less Ena or fewer cards. |
| `npx tsx tools/bot-lab/card-stats.ts ...` | HORO-BEAT only: win rate per card when it is in the opening hand. |
| `npx tsx tools/bot-lab/timing.ts horobeat hard 6` | How long one decision takes. |
| `npx tsx tools/bot-lab/tune.ts haikyu --minutes=35 --games=6000` | Tunes the numbers behind the Normal habits by self-play. |
| `npx tsx tools/bot-lab/read-stats.ts horobeat normal 1500` | What kinds of card players tend to hold, compared with chance. |
| `npx tsx tools/bot-lab/shadow.ts haikyu tools/bot-lab/records/haikyu-2026-12-06.json all` | The shadow score: how often Normal makes the same choice as Jeff in his recorded wins (sum it with `python3 tools/cookierun/shadow-sum.py`). Since 2026-12-07 this is the score that decides; bot against bot is a safety check. |
| `npx tsx tools/bot-lab/shadow.ts haikyu <records.json> all --level=hard --noclock` | The same score for Hard or Expert (`--level=expert`). `--noclock` gives the level its full number of sample games with no time limit, so a run repeats and does not depend on how busy the machine is. |
| `npx tsx tools/cookierun/plan.ts [deck]` | The game plan the CookieRun bot reads from each test deck's cards before a game (src/sim/cr/plan.ts). The review page shows it too, under each player's board. |
| `npx tsx tools/cookierun/mirror.ts purple 6000 --a=soloReplace:0 --b=` | Jeff's measuring stick (2026-12-07): one deck against itself, side A playing one line (weights) and side B another. Some decks are simply stronger than others, so lines are compared in mirror matches, not against other decks. `mirror-sweep.ts` tries many lines on many decks; `bash tools/cookierun/mirror-check.sh 4000` plays each deck with its plan's lines against the same bot without them. |
| `npx tsx tools/cookierun/deck-probe.ts yellow 12000 [--w=k:v]` | How the bot plays one deck against all eight (Normal against the published Normal, same seeds every run): win rate, its break area at turn 6, which break-area costs it pays. |
| `npx tsx tools/bot-lab/review-score.ts [--level=hard] [-v]` | How many of Jeff's answers on the review page the bot now agrees with (a Yes counts as the bot's move; a No that left "My move" on the bot's own move is left out). Save his answers first as `tools/bot-lab/records/reviews-<date>.json` (the `[review]` rows of the reports table). `-v` lists each one with his reason. |
| `npx tsx tools/cookierun/swing.ts <records.json> <ids> [K]` and `npx tsx tools/bot-lab/swing.ts <horobeat\|haikyu> <records.json> <ids\|all> [K]` | Since 2026-12-08 the judge (Jeff: "learn the winning plays", "study the winners, study why the losers lose", "100 games max"): every play of both players in a recorded game gets a win chance from sample games (at most 100 an option). `python3 tools/cookierun/swing-sum.py <files>` gives the misplays, the winners' key plays, the bot score, the card scores and where the bot gives away the most. `npx tsx tools/cookierun/swing-bot.ts <game> <out dir> <files> [--w=k:v] [--level=expert --sims=N]` re-asks the current bot at every scored position. Scored plays are kept in tools/cookierun/swing and tools/bot-lab/swing. |
| `npx tsx tools/bot-lab/judge-data.ts 30000 [deck files] > data.csv` then `python3 tools/bot-lab/judge-fit.py data.csv` | HORO-BEAT's position judge (2026-12-11): self-play positions at the start of each round and who won, then the small network that reads them, written to src/sim/judge-net.ts. Hard and Expert's sample games stop one round after a choice and use it (`judge` in EFFORT; `expert:judge=0` in the lab switches it off). |
| `npx tsx tools/cookierun/differ.ts tools/cookierun/records/2026-12-08.json 231 [kind] [--all] [--cpu]` | One recorded CookieRun game next to the bot: at every choice where the rules pick differently from what was played, the board with every card open, each option's score and rule, Jeff's move and the bot's. |
| `npx tsx tools/bot-lab/cpu-moves.ts horobeat tools/bot-lab/records/horobeat-2026-12-06.json tools/bot-lab/records/horobeat-2026-12-07.json` | How the CPU itself played in the recorded games: the mistakes it was taught, counted per level, and its win rate against the player. (CookieRun: `bash tools/cookierun/shadow-all.sh idle`.) |

A player is written as a level with optional settings: `normal`, `hard`, `expert`, `hard:sims=150`, `expert:turn=500` (whole-turn planning, 500 sample games a turn; add `:trust` or `:every`; Haikyu `:climb=2` for plan search, every option at every choice),
`hard:plain` (the first, simpler thinking method, kept for comparisons), `hard:plan` and `hard:lean`
(two experiments that are switched off, see below). In the lab, thinking is never
cut off by the clock, so a run gives the same result every time.

Game names: `horobeat` (or `hb`), `haikyu` (or `hq`).

## How the bots are built

- `src/sim/ai.ts` and `src/sim/hq/ai.ts`: the habits (rules of thumb) for Beginner, Easy and Normal.
- `WEIGHTS` in each `ai.ts`: the numbers behind the Normal habits, tuned by self-play. `CLASSIC` holds the
  first, hand-picked values. Easy, Beginner and the tutorials stay on `CLASSIC` on purpose: Easy should be
  beatable and the tutorials (whose opponent is the Easy bot) must never change.
- Each game has its own brain (Jeff, 2026-12-13: "each game requires its own brain"). Thinking ahead for Hard and Expert is in
  each game's own `search.ts`: `src/sim/search.ts` (HORO-BEAT), `src/sim/hq/search.ts` (Haikyu), `src/sim/cr/search.ts` (CookieRun), `src/sim/mhr/search.ts` (MARVEL HERO RUSH),
  each with its own `EFFORT` (sample games and time for Hard and Expert). They started as identical copies; change one game's copy only.
  It imagines the hidden cards, plays sample games with the Normal habits for each choice, and picks the choice that wins most.
  Each game also has its own background worker on the site (`src/sim/cpu-worker-hb.ts`, `-hq.ts`, `-cr.ts`, `-mhr.ts`).
  The only shared files are plumbing with no game knowledge: `src/sim/shared.ts` (level names, seeded random numbers) and
  `src/sim/cpu-serve.ts` / `cpu-async.ts` (passing messages to the workers). `npm run bot:check` starts with `tools/bot-lab/separate.ts`,
  which fails if one game's bot code uses another game's files. In the lab, `seat(spec, game)` starts from that game's own `EFFORT`.
- `MISTAKES` in each `ai.ts`: what the bot has been taught. Normal avoids these by habit. There are two kinds:
  - `forbid: true`: a move that can never be right (adding power to a line already won). Hard and Expert never consider it.
  - `forbid: false`: usually wrong, sometimes right (passing with an empty board to save Ena for the Ena Draw).
    Hard and Expert weigh it like any other move. If it comes out on top it is played off against the best
    ordinary move for longer, and chosen only when clearly ahead. A close call goes to the ordinary move.
  Prefer `forbid: false` unless the move is strictly dominated. The goal is to win the match, not one battle.
- The tutorials use `tutorChoice`, a frozen copy of the original Normal habits, so lessons never change.

## Teaching the bot something new

When someone reports "the bot does X and it is a waste":

1. **Write X as a test on one choice** and add it to `MISTAKES` (id, date, plain description).
   If it is only usually wrong, mark it as a habit (`forbid: false`) so Hard and Expert may still do it.
2. **Measure it.** `npm run bot:audit -- <game> hard 60` shows how often it happens. If it almost never
   happens, the report was about something else: ask for the cards involved.
3. **Fix the habit** in `ai.ts` if Normal does it too.
4. **Prove it did not make the bot weaker.** `npm run bot:ladder -- <game> hard normal 200` before and
   after, or new against old. A habit change needs about 1,500 Normal games to trust a 3 point difference.
5. **Save positions.** `npm run bot:audit -- <game> normal 80 --save` rewrites `mistakes/<game>.json`.
6. `npm run bot:check` must pass, and the tutorial check must still play the same.
7. Add the lesson to the list below.

## What the bots have been taught

| Date | Game | Lesson | Measured |
|---|---|---|---|
| 2026-11-22 | HORO-BEAT | Do not play a Horobeat and cover it the same turn unless a card gains from the stack; play the bigger one alone | 1,630 to 36 in 3,000 games; win rate unchanged |
| 2026-11-22 | HORO-BEAT | On a free play, prefer the empty line unless covering wins the line (a default, not a ban) | 2 of 22 to 0 of 22 |
| 2026-11-22 | HORO-BEAT | No Boost or power-only Waza on a line already being won | 50 to 7 uses in 60 games (the 7 are effect Waza) |
| 2026-11-22 | HORO-BEAT | Passing with an empty board is a last resort, chosen only when clearly better (saving Ena for the Ena Draw can be right) | Hard passed 28 times in 60 games, mostly wrongly; now about 5 in 123 chances, 3 of them confirmed better |
| 2026-11-22 | HORO-BEAT | No Boost or power-only Waza on a line that stays lost even with everything affordable | Hard: 0 of 161 chances after the fix |
| 2026-11-23 | HORO-BEAT | Always play a Horobeat on turn 1 when one is affordable (a firm rule, asked for by Jeff: it sets up better) | Hard skipped 12 of 217 chances; blanket skipping scored 48.8 to 49.7% at Normal over 8,000 games, so the rule costs nothing measurable. In 27% of turn 1s there is simply nothing affordable |
| 2026-11-29 | HORO-BEAT | Play Gather, Brethren! Leo & Jin first and take the level 2 free, instead of paying for the level 2 (a default, not a ban); never pay for a card just turned down for free; never turn down a free card (Waza back from the Graveyard, reveal to draw, Waza from the top 5) unless the deck is nearly empty | Found by the new `hunt.ts`: Hard 4 wasteful turns in 120 games, Normal 3 in 60. After: Normal 0 in 60, Hard 0 in 60 on the first batch |
| 2026-12-07 | HORO-BEAT | Shadowing Jeff: pass on a tied line (`tiePass`), use a Waza an effect offers for free (`freeUse`), keep charging Ena past 6 (`chargeTo`/`chargeMax` 12) | Same choice as Jeff 378 to 400 of 732 (51.6% to 54.6%); 4,000 Normal games new against old about even |
| 2026-12-07 | Haikyu | Shadowing Jeff: receive instead of a block that needs 2 or 3 blockers (`manyRecv`), use skills whose cost is a card from hand (`dearUse`), play Events in the Receive Phase (`recvEvent`), keep no cards back in free steps (`freeKeep` 0) | Same choice as Jeff 2,122 to 2,174 of 3,162 (67.1% to 68.8%); new beats old 53.2% of 4,000 Normal games |
| 2026-12-07 | Haikyu | Daily study: receive, do not block, when no single blocker stops the ball, even with the receive short (`shortRecv`, Jeff 170 of 184); use a skill from the hand in the Attack Phase (`handAtk`, 23 of 27); block or receive is settled by the rules for Hard and Expert too (`ruleStart`). The taught rule "never receive when a block is certain" now only covers a block one blocker makes (Jeff receives 16 of 20 times otherwise) | Normal 2,210 to 2,245 of 3,211 (68.8% to 69.9%); Hard and Expert in tools/cookierun/NOTES.md; new against old 50.4% of 4,000 Normal games |
| 2026-12-07 | HORO-BEAT | Daily study: a Waza is charged before a Horobeat that can be played now (`keepWaza` 2.4 to 2) | Normal 421 to 430 of 767 (54.9% to 56.1%), Hard 422 to 444, Expert 433 to 453; new wins 48.5% of 4,000 Normal games against old |
| 2026-12-08 | HORO-BEAT | Daily study: with four Horobeats out the fifth line stays empty and the Ena is kept for Waza and Boosts (`fullAt` 4; Jeff ends the Summon Phase 14 times of 23 there) | Normal 783 to 793 of 1,426 (54.9% to 55.6%), Hard 801 to 821, Expert 818 to 814; new wins 51.4% of 4,000 Normal games against old |
| 2026-12-08 | HORO-BEAT | Judged by the win chance of every play: `fullAt` back off (fewer winning Summon Phase plays), Hard and Expert may think about an effect Waza on a won line (`wonThink`) | Normal 2,506 to 2,516 of 3,783 winning plays; 100 games new against old 49 |
| 2026-12-08 | Haikyu | Judged by the win chance of every play: `shortRecv` and `manyRecv` off (receiving where blocking wins was the biggest loss) | block or receive 262 to 278 of 317 winning plays; 100 games new against old 54 |
| 2026-12-08 | HORO-BEAT, Haikyu | Expert reads the board (`xRead` 1): its sample games decide, the rules' move is not favoured, on the choices where that finds more winning plays (HORO-BEAT charges and picks, Haikyu block or receive) | Expert 2,843 to 2,866 of 3,783 (HORO-BEAT), 3,571 to 3,587 of 4,346 (Haikyu); 100 games new against old 50 and 50 |
| 2026-12-12 | Haikyu | Expert plans whole turns (all of a turn's choices weighed together, up to 5 s a turn, in a background worker on the site). Built for all three games; on for Haikyu only | Haikyu 54.3% of 400 games against Expert without it; HORO-BEAT 50.8% of 500 and CookieRun at best 52% of 100: off there (tools/cookierun/NOTES.md) |
| 2026-12-13 | Haikyu | Studied 67 new games: Expert chooses as well as Jeff (1,606 to 1,520 winning plays at his positions); his wins come mostly from stronger decks. Declaring Lost on purpose (his habit) tried twice, not kept | `hopeLost` 78.9% to 78.5% winning plays; `lostPlan` 45.0% of 240 games against Expert without it |
| 2026-12-13 | Haikyu | Practice decks (what the computer plays) rebuilt from the best known deck of each school, card by card against Jeff's strongest decks | Hard pilot, 300 games each: against Jeff's decks 17-51% to 67-78%; against the test decks 23-52% to 68-81% |
| 2026-12-13 | HORO-BEAT | Study of 118 recorded games against Expert (Dec 11 to 13, `records/horobeat-2026-12-13.json`, scored in `swing/`): Jeff won 76, mostly by deck matchup (red Leomaru against the CPU's blue Tofu Kozo 17 of 18, green against green Balloon Jump 11 of 12; mirrors CPU 13 of 18). Expert's single moves were rarely wrong (best play: battle 96%, summon 86%, Ena charge 73%); Jeff's winning plays were mostly letting a line go and keeping Ena and cards for later lines | 7,666 positions scored |
| 2026-12-13 | HORO-BEAT | Game styles for a whole phase (`style`, lab `expert:style=800`): Expert first picks by sample games how to play this Summon Phase (usual, wide, big, save Ena) or Battle Phase (usual, save Ena for the Ena Draw, only key lines, break every tie, guard won lines), then plays it out in that style. Built, left off | against Expert without it: 52.3% of 600 (seeds 1 to 6; first 200 said 55.5%, next 400 50.8%), with a style trusted only when clearly ahead 55% of 200, 2,000 sample games 50% of 200, summon styles only 50% of 200 |
| 2026-12-13 | HORO-BEAT | Boost with the card least worth keeping first (`useCheap`) | Normal against Normal 50.1% and 50.4% of 4,000: no difference, off |
| 2026-12-13 | HORO-BEAT | Habits learned from Jeff's own choices (`chargeNet`, `mainNet`; `tools/bot-lab/learn`): for each charge and each Summon Phase choice a score per option, fitted on 2,489 charges and 3,770 summon choices in 415 recorded games. Expert's thinking leaves them out (`expertThinking`). Built for Normal and Hard but switched off until Jeff decides (on hold since 2026-12-13) | same choice as Jeff on held-out games: charge 39% (rules 30%), summon 48% (44%); Normal with both beats Normal 58.4% of 2,000 and 58.0% of 4,000; Hard with both beats Hard 53.4% of 650 |
| 2026-12-13 | HORO-BEAT | The same learned habits inside Expert (and whole-turn planning with them) | Expert with them 49.5% of 200, charging Jeff's card without thinking 50.5% of 200, whole-turn planning 48.5% of 200, all of Expert's habits switched 48.5% of 400: no gain, kept out of Expert |
| 2026-12-13 | HORO-BEAT | Battle habit learned from Jeff (`battleNet`, 4,212 choices) | same choice as Jeff 75% (rules 69%), but Normal with it wins 43.5% of 2,000: off |
| 2026-12-13 | HORO-BEAT | Turn search for Expert (`expert:ts=N`, `searchTurn` in ai.ts, `WEIGHTS.turnSearch`): every different way to play its Summon Phase (each card to charge or none, every set of plays and lines, deduped by the board, hand and Ena they leave; about 23 a turn) weighed whole in sample games and followed step by step. Battle search (`expert:bs=N`): which of its lines to fight for and which to give up, every set weighed at its first battle choice of a round | Turn search picks another turn than the rules in 65% of turns. ts=4000 beats Expert 51.1% of 800 (margin about 1.8), ts=12000 52.3% of 400 (2.5), with `tstrust` 52.5% of 200; with the battle search too 52.0% of 200. Not proven stronger, not weaker: off |
| 2026-12-13 | All | Each game's bot got its own brain: its own copy of the thinking engine and budgets, and its own worker on the site. Nothing a bot decides is shared | Same every choice: 16 Haikyu, 16 HORO-BEAT and 8 CookieRun matches (Hard and Expert, whole-turn planning, turn and battle search) played with fixed luck before and after made the very same 4,111 choices |
| 2026-12-13 | HORO-BEAT | Smarter sample games for Expert (`expert:peek`): in its sample games, where both hands are imagined anyway, a card is spent on a line only if everything that side can afford there beats everything the other side can afford to answer with. Turn search judged at the start of the next round (`tsj=0.5`) | peek alone 53.0% of 200; turn search ts=6000 with peek 51.9% of 800 (margin about 1.8); tsj=0.5 48.0% of 200. Every turn-search version together: 51.75% of 2,400 (margin about 1.0), so probably 1 to 2 points better, not proven. Jeff: "Publish": on for Expert on the site (turn search 6,000 sample games, up to 7.5 s a turn, with peek). The lab's plain `expert` is still the old Expert; the new one is `expert:ts=6000:peek` |
| 2026-12-13 | MARVEL HERO RUSH | Added (Jeff: "give it its own brain"): engine `src/sim/mhr/engine.ts`, habits and `MISTAKES` in `src/sim/mhr/ai.ts`, its own `search.ts`, six practice decks (`decks/marvel/`). First hand-picked habits: take every reachable empty Battle Zone (a Rush Point), attack only what it beats, fill the Front first, pay big calls with face-down set cards first | Normal beat Easy 28 of 40 and Beginner 37 of 40; Hard beat Normal 16 of 20 (small samples, about 15 points either way) |
| 2026-12-15 | HORO-BEAT | Study of games 741 to 1003 (`records/horobeat-2026-12-15.json`, 157 against Expert, scored in `swing/`): the live Expert with turn search checked against Expert thinking one choice at a time on Jeff's own recorded decks; a turn search that keeps the rules' turn unless another is clearly ahead (`tstrust`) tried and not kept. Expert unchanged | live Expert beats one-choice Expert 217 of 400 (54.3%) on Jeff's decks; `tstrust` against live 208 of 400 (52.0%), no clear gain |
| 2026-12-15 | HORO-BEAT | Playstyles for Expert (Jeff: "analyzing the deck to know which playstyle to play"; `GAME_STYLES` in ai.ts: as usual, go wide, go big and fight the key lines, save Ena and cards, guard the won lines, break every tie). Each style is played out in sample games with both real deck lists. One style for the whole match picked at the first choice with 600 sample games to the end (`expert:ts=6000:peek:gs=600:gmatch`); a new pick every round (`gs=1200`, also `gstrust`); per-phase battle styles on top of turn search (`style=800:bonly`). Also fixed: turn search no longer repeats a step it gave on another game path (after an Undo), which could send an illegal choice | Against live Expert on 8 of Jeff's recorded deck pairs: whole match 319 of 600 (53.2%, margin about 2, every 50-game set 50% or better); every round 202 of 399 (50.6%), with `gstrust` 101 of 200; battle styles 97.5 of 199 (49%). Picks: as usual about half, break every tie a third, go big a sixth. Whole-match style on for site Expert (`WEIGHTS.gameStyle` 1) pending Jeff's yes |
| 2026-12-16 | HORO-BEAT | Study of games 1039 to 1158 (`records/horobeat-2026-12-16.json`, 29 against Expert, 15 against Normal, scored in `swing/`): Expert won 15 of 29, mostly by deck matchup; battle search on top of the live Expert (`bs=2000`) and a bigger playstyle pick (`gs=1500`) tried. Expert unchanged | against live Expert on 4 of today's deck pairs, 200 games each: `bs=2000` 98 (49%), `gs=1500` 94 (47%) |
| 2026-12-16 | Haikyu | Study of games 742 to 1172 (`records/haikyu-2026-12-14.json`, `-15`, `-16`; games 1032 to 1172 scored in `swing/`): Expert won 34 of 50 against Jeff, its losses mostly his good play. Found: Expert plans its turn before the Draw Phase and never weighs the card it draws (game 1164: Kotaro Bokuto in, the drawn Yamato Sarukui left). Fix `planFresh` (lab `fresh`): plan again when a new card reaches the hand. Built, left off; Expert unchanged | against live Expert at site strength: 264 of 504 (52.4%, margin about 2.2; 165 of 304, then 99 of 200) |
| 2026-12-17 | Haikyu | Study of games 1182 to 1275 (`records/haikyu-2026-12-17.json`, scored in `swing/`): Expert won 15 of 27 against Jeff, with only 5 big misplays of its own. Found: the whole-turn planner never weighs Declare Lost (giving up the point to keep cards). Fix `planLost` (the planner also weighs Declare Lost); Jeff said yes, on a preview before it goes live | against live Expert at site strength: 159 of 304 (52.3%, margin about 2.9) |
| 2026-12-19 | Haikyu | Daily study of 134 replays from 2026-12-17 and 18 (`records/haikyu-2026-12-19.json`, 90 finished scored in `swing/`; games now come from the replays): Expert won 30 of 52 finished. Found: the pick of which Hajime Iwaizumi Toru Oikawa (P04-016) plays from Guts uses the Normal rules (highest printed Attack) and misses summit Iwaizumi P04-020, which wins on the spot (replays YADEZk7vX, gEqbPc2UG). Proposed, not coded | none run (daily study: no code) |
| 2026-12-20 | Haikyu | Daily study of 104 replays from 2026-12-19 (`records/haikyu-2026-12-20.json`, 79 finished scored in `swing/`): Expert won 14 of 36, mostly to strong player decks (Shiratorizawa 8 of 8, Aoba Johsai Hanamaki and Kyotani 7 of 8); its own play rate barely moved (84.7%). The CPU Fukurodani deck lost all 9. Proposed: rebuild that practice deck. Not coded | none run (daily study: no code) |
| 2026-12-15 | CookieRun | Card effects played properly, found with made-up card tests (a plain Red deck with 8 copies of one test card, Normal against Normal, 2,000 games per test and level): `soloLv` 6 (a Cookie next to another needs an On Play worth 6 more per level), `supDeck` 4 (the support-loop habits only with 4+ cards that put Cookies into the support area), `costFirst` (a skill that makes this Cookie's attack cheaper goes before the attack), `drawCap` 7 (cards drawn past 7 in hand are worth little) | Made-up tests: LV.3 Draw 2 -19 to +3, Play from support -34..-53 to +8..+12, Draw 4 at LV.2 -10 to +8; real test decks 50.0% of 16,000 Normal games (no change); shadow 2,342 against 2,339 of 3,688 |
| 2026-11-22 | Haikyu | Block when the block is certain and the hand cannot finish a rally | +3.4 points |
| 2026-11-22 | Haikyu | Block when one blocker is enough | +3.4 points; new beats old 58% over 1,600 Normal games |

## What we know about thinking budgets (2026-11-22)

- The current way of sharing out sample games (drop choices that are clearly behind, spend on close calls,
  stop early) beats the first method about 58% of the time at the same budget, in both games.
- Hard: 48 to 150 sample games per choice was worth 63% (HORO-BEAT) and 57% (Haikyu). 300 beat 150 57% of the time.
- Expert: going from 320 to 1,000 samples did not help in HORO-BEAT (45% over 40 games). More samples has run out;
  the next gains need better judgement in the sample games (whole-turn planning, tuned habits, a position judge).
- Expert beats Hard 57.5% in HORO-BEAT but only about 54% in Haikyu (not proven). Haikyu Expert needs work.
- One decision on the build machine: Hard about 45 to 80 ms, Expert about 200 to 300 ms. Phones are several
  times slower; the time caps (0.3 s Hard, 0.9 s Expert) are what protect them. `timing.ts` measures this.

## Tuning the habits by self-play (2026-11-22)

`tune.ts` nudges one or two numbers, plays 6,000 Normal games new against old, and keeps the change only if
it wins clearly on that batch and again on 12,000 fresh games. A Normal game takes under 3 ms, so 35 minutes
tries several hundred candidates. Results are saved as `tuned-<game>-<date>.json`.

- HORO-BEAT: 9 changes kept of 726. Tuned Normal beats the hand-picked Normal 66.4% over 20,000 games, and
  Hard with tuned habits beats Hard with the old ones 57.5% over 200.
- Haikyu: 2 changes kept of 482. Tuned Normal wins 55.2% over 20,000; Hard with tuned habits 59.1% over 110.
- After tuning, always re-run the tutorial check. Changing `WEIGHTS` once changed the tutorials through the
  Easy bot; that is why Easy is pinned to `CLASSIC`.
- The tuner was still finding HORO-BEAT gains when it stopped. Run it again from the current values.
- To confirm a tuned set at Hard level: `npm run bot:ladder -- <game> hard hard 200 --weights=<file>`.

Level ladder after tuning: Normal beats Easy 72% (HORO-BEAT) and 70% (Haikyu) over 2,000 games; Hard beats
Normal 88% over 120 and 84% over 80; Expert beats Hard 54% over 70 and 52.5% over 40 (not proven either way).
Expert is the level that needs work next.

## Experiments that did not win (code kept, switched off)

- **Whole-turn planning** (`:plan`). Hard compares complete turns instead of one choice at a time. First try
  (up to 12 to 14 plans): 45.4% in HORO-BEAT over 240 games, 48.3% in Haikyu over 120. Second try (5 to 6
  plans, tuned habits): 50.0% and 49.2%. No gain. Likely cause: the same sample budget spread over more
  choices that mostly overlap. Worth retrying only with a much better way to pick a few distinct plans, or
  once sample games are cheaper (a position judge).
- **Leaning the guess about the other player's hand** (`:lean`). With tuned habits, players hold Waza 35 to
  50% more often than chance and playable Horobeat about 40% less (`read-stats.ts`). Leaning the guesses that
  way scored 44.1% in HORO-BEAT over 220 games and 50.9% in Haikyu over 110. No gain, possibly harmful.
  The pattern is real but describes the bots, and the sample games already play out both hands.
- **Reading the other board, card effects, and a plan per deck** (2026-11-23). Asked for: the bot should play
  to each deck's own plan (Green goes big, and need not save Ena once Horobeast Jumbo is out) and read the
  opponent's board. All of it was built into the Normal habits behind numbers that start at 0 (off):
  - Line matchups when summoning (`openFirst`, `openSure`, `beats`, `loses`, `flips`), card text (`dd`,
    `etbDraw`, `winDraw`), and less Ena held back with a draw engine standing (`engineSave`): the tuner tried
    515 settings over 22 minutes and kept none.
  - A plan read from the deck list (`deckTraits`: how big, how many Waza, how much draw, bending eight habit
    numbers through `big_power` and the like): 368 settings over 20 minutes, none kept.
  - Ordering summons so the right Horobeat faces the right line: changed a move in about 1 game in 6 and
    scored 50.0% over 8,000 games, twice. Removed.
  - Always filling an empty line while a draw-on-win Horobeat is standing (`engineGo`): the bot does end its
    Summon Phase with 2 or more Ena unused in about 17% (Normal) to 26% (Hard, 34 chances) of those spots,
    so the report was accurate. But forcing the play made every Green test deck 1.3 to 3.1 points worse
    over 3,000 paired games each (margin about 1.3). In the bot's hands, saving Ena there wins more.
  What this says: Hard and Expert already weigh both boards and every effect, because each choice is played
  out to the end of the match with the real rules. Small additions to the Normal habits no longer move the
  result. The next real gain is a position judge, or exact positions from real games where the bot chose wrong.
- **Assuming a sharp opponent** (`:sharp=1`, 2026-11-23). In each sample game the other player's next reply is
  not left to habit: every reply is tried and the worst one for the bot is taken. It costs about five times
  the thinking per sample, so it was tested at equal time: 60 samples with sharp replies against 300 plain
  scored 32.5% over 80 HORO-BEAT games, and 40 samples with two-sample replies scored 31.3% over 80.
  In Haikyu the same test scored 40.0% over 40 games (margin about 8). A clear loss in HORO-BEAT, a likely
  one in Haikyu. More samples beat a smarter imagined opponent at this budget. Worth another look only once
  samples are much cheaper.
- Hard now uses 300 sample games per choice (was 150) and may take 0.4 s (was 0.3).

## Lessons about testing (learned the hard way)

- A first batch flatters changes. Confirm on a second batch with a different seed before believing it.
- At 300 games the margin of error is about 3 points; at 1,000 about 1.6.
- Opening-hand card statistics are ideas, not verdicts. They said to cut Telepathy from Raiga Swarm;
  cutting it cost 11 to 13 points.
- Deck scores are only as good as the pilot. Combo decks (blue Waza chains) are probably underrated.
- Greedy "biggest card first" planning made the HORO-BEAT bot worse. (The tuner later found the opposite
  lesson holds inside the habits: power was undervalued and bodies overvalued. Measure, do not assume.)
- A cleverer method is not automatically stronger. Planning and hand reading both sounded right and both
  failed to beat the simple version. Ship only what wins a head-to-head.
- Decks tuned with the Normal bot did not hold up under the Hard bot. Tune with at least `hard:sims=12`.

## Adding a game

A new game needs four things, then every tool here works for it:

1. **A rules engine** in `src/sim/<game>/engine.ts` with the same shape as the others: a class with
   `req` (the question waiting, with `p`, `kind`, `text`, `opts`), `answer(i)`, `answers`,
   `s.winner`, and `static replay(setup, answers)`. Everything random comes from the setup's seed.
2. **Habits** in `src/sim/<game>/ai.ts`: `cpuChoice(match, level, rnd, effort)` and a `MISTAKES` list.
   Start with Easy and Normal habits only. Hard and Expert come free from `searchChoice` once you write
   the small `searchGame` adapter (copy the match, hide what the player cannot see, score the result).
3. **One line in `GAMES`** in `tools/bot-lab/lab.ts`.
4. **Test decks** in `tools/bot-lab/decks/<game>/` as `{ "name": "...", "deck": { "<card id>": copies } }`.

Then: check the ladder climbs (Easy beats Beginner, Normal beats Easy, Hard beats Normal, Expert beats
Hard), and start collecting mistakes.

## Test decks

`decks/<game>/` is a snapshot of the public decks plus lab candidates. Refresh it from
`/api/public-decks?game=horobeat` or `?game=haikyu` (through a browser: the cloud container cannot
reach the site directly). Names ending in `[player]` belong to other players and `[lab]` are candidates
that have not been published.

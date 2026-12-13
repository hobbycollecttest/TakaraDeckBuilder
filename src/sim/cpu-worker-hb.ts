// HORO-BEAT's computer thinking, off the page's main thread (Expert may think a whole turn for several seconds; the page must not freeze meanwhile).
// Each game has its own worker with only its own brain in it (Jeff, 2026-12-13: "each game requires its own brain").
// The page sends the setup and the answers so far; the worker rebuilds the same position and answers with the computer's choice.
// Whole-turn plans are remembered here between choices, so every Expert choice of a game goes through this one worker.
import { Match } from './engine'
import { cpuChoice } from './ai'
import { serve } from './cpu-serve'

serve((setup, answers, level) => cpuChoice(Match.replay(setup as never, answers), level))

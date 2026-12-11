// The computer's thinking, off the page's main thread (2026-12-11: Expert may plan a whole turn for up to 5 seconds, and the page must not freeze meanwhile).
// The page sends the game, its setup and the answers so far; the worker rebuilds the same position and answers with the computer's choice.
// Whole-turn plans are remembered here between choices, so every Expert choice of a game goes through this one worker.
import { Match as HB } from './engine'
import { cpuChoice as hbChoice } from './ai'
import { HQ } from './hq/engine'
import { cpuChoice as hqChoice } from './hq/ai'
import { Match as CR } from './cr/engine'
import { cpuChoice as crChoice } from './cr/ai'
import type { Level } from './search'

export type Ask = { id: number; game: 'hb' | 'hq' | 'cr'; setup: unknown; answers: number[]; level: Level }
self.onmessage = (ev: MessageEvent<Ask>) => {
  const { id, game, setup, answers, level } = ev.data
  try {
    let choice: number
    if (game === 'hb') choice = hbChoice(HB.replay(setup as never, answers), level)
    else if (game === 'hq') choice = hqChoice(HQ.replay(setup as never, answers), level)
    else choice = crChoice(CR.replay(setup as never, answers), level)
    ;(self as unknown as Worker).postMessage({ id, choice })
  } catch (err) {
    ;(self as unknown as Worker).postMessage({ id, error: String(err) })
  }
}

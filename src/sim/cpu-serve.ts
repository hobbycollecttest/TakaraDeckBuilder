// The message passing between a game page and that game's worker (cpu-worker-hb/hq/cr.ts). Plain plumbing: no game knowledge.
import type { Level } from './shared'

export type Ask = { id: number; setup: unknown; answers: number[]; level: Level }
export function serve(choose: (setup: unknown, answers: number[], level: Level) => number | Promise<number>) {
  self.onmessage = async (ev: MessageEvent<Ask>) => {
    const { id, setup, answers, level } = ev.data
    try {
      ;(self as unknown as Worker).postMessage({ id, choice: await choose(setup, answers, level) })
    } catch (err) {
      ;(self as unknown as Worker).postMessage({ id, error: String(err) })
    }
  }
}

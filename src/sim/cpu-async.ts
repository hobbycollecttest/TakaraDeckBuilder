// Ask the computer for its choice without freezing the page. Expert thinks in a background worker, because it may plan a whole
// turn, 10 seconds at most (onClock in each game's search.ts); the other levels answer at once on the page as before. If the worker cannot run, the page thinks itself.
// Each game has its own worker with only its own brain in it (cpu-worker-hb/hq/cr/mhr.ts; Jeff, 2026-12-13: "each game requires its own brain").
import type { Level } from './shared'
import type { Ask } from './cpu-serve'

export type GameId = 'hb' | 'hq' | 'cr' | 'mhr'

const workers: Partial<Record<GameId, Worker>> = {}
const broken: Partial<Record<GameId, boolean>> = {}
let next = 1
const waiting = new Map<number, { ok: (n: number) => void; fail: (e: unknown) => void }>()
// Each URL is written out in full so the build makes a separate worker for each game.
function start(game: GameId): Worker {
  if (game === 'hb') return new Worker(new URL('./cpu-worker-hb.ts', import.meta.url), { type: 'module' })
  if (game === 'hq') return new Worker(new URL('./cpu-worker-hq.ts', import.meta.url), { type: 'module' })
  if (game === 'mhr') return new Worker(new URL('./cpu-worker-mhr.ts', import.meta.url), { type: 'module' })
  return new Worker(new URL('./cpu-worker-cr.ts', import.meta.url), { type: 'module' })
}
function getWorker(game: GameId): Worker | null {
  if (broken[game] || typeof Worker === 'undefined') return null
  let worker = workers[game]
  if (!worker) {
    try {
      worker = workers[game] = start(game)
      worker.onmessage = (ev: MessageEvent<{ id: number; choice?: number; error?: string }>) => {
        const w = waiting.get(ev.data.id)
        if (!w) return
        waiting.delete(ev.data.id)
        if (ev.data.error != null || ev.data.choice == null) w.fail(new Error(ev.data.error))
        else w.ok(ev.data.choice)
      }
      worker.onerror = () => { broken[game] = true; for (const w of waiting.values()) w.fail(new Error('worker failed')); waiting.clear(); delete workers[game] }
    } catch { broken[game] = true; return null }
  }
  return worker
}

type Game = { setup: unknown; answers: number[] }
/** The computer's choice. `here` answers on the page (the level's own cpuChoice), used for every level but Expert and whenever the worker fails. */
export function cpuAsync(game: GameId, m: Game, level: Level, here: () => number): Promise<number> {
  const w = level === 'expert' ? getWorker(game) : null
  if (!w) return Promise.resolve().then(here)
  const id = next++
  return new Promise<number>((ok, fail) => {
    waiting.set(id, { ok, fail })
    w.postMessage({ id, setup: m.setup, answers: [...m.answers], level } satisfies Ask)
  }).catch(() => here())
}

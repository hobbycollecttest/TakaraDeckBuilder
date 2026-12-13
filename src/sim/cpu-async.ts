// Ask the computer for its choice without freezing the page. Expert thinks in a background worker (cpu-worker.ts), because it may plan a whole
// turn for up to 7.5 seconds; the other levels answer at once on the page as before. If the worker cannot run, the page thinks itself.
import type { Level } from './search'
import type { Ask } from './cpu-worker'

let worker: Worker | null = null
let broken = false
let next = 1
const waiting = new Map<number, { ok: (n: number) => void; fail: (e: unknown) => void }>()
function getWorker(): Worker | null {
  if (broken || typeof Worker === 'undefined') return null
  if (!worker) {
    try {
      worker = new Worker(new URL('./cpu-worker.ts', import.meta.url), { type: 'module' })
      worker.onmessage = (ev: MessageEvent<{ id: number; choice?: number; error?: string }>) => {
        const w = waiting.get(ev.data.id)
        if (!w) return
        waiting.delete(ev.data.id)
        if (ev.data.error != null || ev.data.choice == null) w.fail(new Error(ev.data.error))
        else w.ok(ev.data.choice)
      }
      worker.onerror = () => { broken = true; for (const w of waiting.values()) w.fail(new Error('worker failed')); waiting.clear(); worker = null }
    } catch { broken = true; return null }
  }
  return worker
}

type Game = { setup: unknown; answers: number[] }
/** The computer's choice. `here` answers on the page (the level's own cpuChoice), used for every level but Expert and whenever the worker fails. */
export function cpuAsync(game: Ask['game'], m: Game, level: Level, here: () => number): Promise<number> {
  const w = level === 'expert' ? getWorker() : null
  if (!w) return Promise.resolve().then(here)
  const id = next++
  return new Promise<number>((ok, fail) => {
    waiting.set(id, { ok, fail })
    w.postMessage({ id, game, setup: m.setup, answers: [...m.answers], level } satisfies Ask)
  }).catch(() => here())
}

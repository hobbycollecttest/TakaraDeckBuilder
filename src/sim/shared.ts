// The only thing the three games' computer players share: the names of the levels and a seeded random number maker.
// Plain plumbing with no game knowledge in it. Each game's thinking lives in its own files (Jeff, 2026-12-13: "each game requires its own brain"):
//   HORO-BEAT  src/sim/ai.ts, src/sim/search.ts, src/sim/judge-net.ts
//   Haikyu     src/sim/hq/ai.ts, src/sim/hq/search.ts
//   CookieRun  src/sim/cr/ai.ts, src/sim/cr/search.ts, src/sim/cr/plan.ts, src/sim/cr/judge-net.ts
//   MARVEL HERO RUSH  src/sim/mhr/ai.ts, src/sim/mhr/search.ts
// Never put anything here that changes how a bot chooses. tools/bot-lab/separate.ts checks that no game reaches into another's files.
export type Level = 'beginner' | 'easy' | 'normal' | 'hard' | 'expert'
export const LEVELS: { id: Level; label: string }[] = [
  { id: 'beginner', label: 'Beginner' }, { id: 'easy', label: 'Easy' }, { id: 'normal', label: 'Normal' },
  { id: 'hard', label: 'Hard' }, { id: 'expert', label: 'Expert' },
]

export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

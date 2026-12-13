// Mirror test (Jeff 2026-12-07: "some decks will be just stronger than your deck, so the best measuring stick is fighting the same deck with different gameplays/combos/lines"):
// one deck against itself, both sides the current bot, side A playing one line (its weights) and side B another. Both seats, same seeds every run.
// Run: npx tsx tools/cookierun/mirror.ts <deck name part> <games> [--a=k:v,...] [--b=k:v,...] [--level=normal] [--seed=N]
import { Match } from '../../src/sim/cr/engine.js'
import { cpuChoice, W } from '../../src/sim/cr/ai.js'
import { DECKS as TEST } from './lab.js'
import { STARTERS } from '../../src/sim/cr/decks.js'
// The eight test decks, then the official starter decks (2026-12-09: the CPU plays them at random on the site, so the bot is checked on them too).
const DECKS = [...TEST, ...STARTERS.filter((s) => !s.error).map((s) => ({ name: s.name, ids: s.ids, extra: s.extra }))]
import { rng, type Level } from '../../src/sim/cr/search.js'

const parse = (s?: string) => Object.fromEntries((s ?? '').split(',').filter(Boolean).map((kv) => { const [k, v] = kv.split(':'); if (!(k in W)) throw new Error(`no weight ${k}`); return [k, Number(v)] }))
export function mirror(deck: number, games: number, a: Record<string, number>, b: Record<string, number>, level: Level = 'normal', seed0 = 1) {
  const base = { ...W }
  const wa = { ...base, ...a }, wb = { ...base, ...b }
  let wins = 0, done = 0
  const d = DECKS[deck]
  for (let g = 0; done < games; g++) {
    for (const swap of [false, true]) {
      const seatA = swap ? 1 : 0
      const m = new Match({ seed: seed0 * 100000 + g, decks: [d.ids, d.ids], extras: [d.extra, d.extra], names: ['0', '1'], manualPay: [true, true] })
      const rnd = rng(seed0 * 7919 + g * 31 + (swap ? 7 : 0))
      let steps = 0
      while (m.req && steps++ < 4000) { Object.assign(W, m.req.p === seatA ? wa : wb); m.answer(cpuChoice(m, level, rnd)) }
      if (m.s.winner == null) continue
      done++; if (m.s.winner === seatA) wins++
    }
  }
  Object.assign(W, base)
  return { wins, games: done, pct: (wins / done) * 100, margin: 196 * Math.sqrt(0.25 / done) }
}
if (process.argv[1]?.endsWith('mirror.ts')) {
  const want = process.argv[2].toLowerCase(), N = Number(process.argv[3] || 2000)
  const exact = DECKS.findIndex((x) => x.name.toLowerCase() === want)
  const deck = exact >= 0 ? exact : DECKS.findIndex((x) => x.name.toLowerCase().includes(want))
  const a = parse(process.argv.find((x) => x.startsWith('--a='))?.slice(4)), b = parse(process.argv.find((x) => x.startsWith('--b='))?.slice(4))
  const level = (process.argv.find((x) => x.startsWith('--level='))?.slice(8) ?? 'normal') as Level
  // --seed=N: another batch of games (a first batch flatters; confirm on a second one, README "Lessons about testing").
  const seed = Number(process.argv.find((x) => x.startsWith('--seed='))?.slice(7) ?? 1)
  const r = mirror(deck, N, a, b, level, seed)
  console.log(`${DECKS[deck].name} mirror${seed !== 1 ? ` (seed ${seed})` : ''}: line A ${JSON.stringify(a)} beat line B ${JSON.stringify(b)} in ${r.wins} of ${r.games}: ${r.pct.toFixed(1)}% (margin about ${r.margin.toFixed(1)})`)
}

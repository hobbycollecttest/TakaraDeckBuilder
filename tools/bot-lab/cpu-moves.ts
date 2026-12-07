// How the CPU itself played in recorded games of HORO-BEAT and Haikyu: at each of its choices, was it one of the mistakes it has been taught (MISTAKES in each ai.ts)?
// Jeff, 2026-12-07: every move matters, not just who wins. Counted per level, with the CPU's win rate against the player.
// Run: npx tsx tools/bot-lab/cpu-moves.ts <horobeat|haikyu> <records.json> [more records.json ...]
import { readFileSync } from 'node:fs'
import { Match } from '../../src/sim/engine.js'
import { HQ } from '../../src/sim/hq/engine.js'
import { MISTAKES as HBM } from '../../src/sim/ai.js'
import { MISTAKES as HQM } from '../../src/sim/hq/ai.js'
const game = process.argv[2]
const mistakes: { id: string; what: string; is: (m: any, x: any) => boolean }[] = game === 'haikyu' ? HQM : HBM
const by: Record<string, { games: number; cpuWins: number; choices: number; tally: Record<string, [number, number]> }> = {}
for (const file of process.argv.slice(3)) for (const r of JSON.parse(readFileSync(file, 'utf8'))) {
  const me = r.match.me ?? 0
  const L = (by[r.match.level ?? '?'] ??= { games: 0, cpuWins: 0, choices: 0, tally: {} })
  const m: any = game === 'haikyu' ? new HQ(r.match.setup) : new Match(r.match.setup)
  L.games++
  if (r.match.winner !== me) L.cpuWins++
  for (const a of r.match.answers) {
    const q = m.req
    if (!q) break
    if (q.p !== me && q.opts.length > 1 && a >= 0 && a < q.opts.length) {
      L.choices++
      for (const k of mistakes) {
        let flags: boolean[]
        try { flags = q.opts.map((o: any) => k.is(m, o)) } catch { continue }
        if (!flags.some(Boolean) || flags.every(Boolean)) continue
        const t = (L.tally[k.id] ??= [0, 0])
        t[1]++
        if (flags[a]) t[0]++
      }
    }
    try { m.answer(a) } catch { break }
  }
}
for (const [level, L] of Object.entries(by)) {
  console.log(`${game}, CPU on ${level}: ${L.games} games, CPU won ${L.cpuWins} (${Math.round((100 * L.cpuWins) / L.games)}%), ${L.choices} CPU choices`)
  for (const k of mistakes) { const t = L.tally[k.id]; if (t) console.log(`  ${String(t[0]).padStart(4)} of ${String(t[1]).padStart(4)} chances  ${k.what}`) }
}

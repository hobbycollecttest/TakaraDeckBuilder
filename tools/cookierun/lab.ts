// CookieRun bot lab: one kind of player against another, on the test decks in tools/bot-lab/decks/cookierun.
// Run: npx tsx tools/cookierun/lab.ts <A> <B> <games> [seed] [--decks=name,name]
// A player is level[@old|@prev][:sims][:jN] (jN: the position judge reads the board N turns after each choice), for example  normal  normal@old  hard:24  expert@prev:60  (@old: before any training, @prev: the bot published 2026-12-06 18:33, @pub: the bot on main at the last publish, ai-2026-12-06c.ts; refresh that file after each publish)
// Every pairing of decks is played from both seats, so decks and going first cancel out.
import { readdirSync, readFileSync } from 'node:fs'
import { Match } from '../../src/sim/cr/engine.js'
import { cpuChoice, W } from '../../src/sim/cr/ai.js'
for (const kv of process.argv.find((a) => a.startsWith('--w='))?.slice(4).split(',') ?? []) { const [k, v] = kv.split(':'); W[k] = Number(v) }
import { cpuChoice as oldChoice } from './ai-2026-12-06.js'
import { cpuChoice as prevChoice } from './ai-2026-12-06b.js'
import { cpuChoice as pubChoice } from './ai-2026-12-06c.js'
import { expandDeck } from '../../src/sim/cr/decks.js'
import { rng, type Level } from '../../src/sim/cr/search.js'
// CR_DECKS=<folder>: another deck set (for example the decks from Jeff's recorded games).
const DIR = process.env.CR_DECKS ? new URL(`file://${process.env.CR_DECKS.replace(/\/?$/, '/')}`) : new URL('../bot-lab/decks/cookierun/', import.meta.url)
const pickDecks = process.argv.find((a) => a.startsWith('--decks='))?.slice(8).split(',')
export const DECKS = readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => { const j = JSON.parse(readFileSync(new URL(f, DIR), 'utf8')); const e = expandDeck(j.cards); if (e.error) throw new Error(`${j.name}: ${e.error}`); return { name: j.name as string, ids: e.ids, extra: e.extra } }).filter((d) => !pickDecks || pickDecks.some((p) => d.name.toLowerCase().includes(p.toLowerCase())))
type Who = { level: Level; old: boolean; prev?: boolean; pub?: boolean; sims: number; judge?: number }
const who = (s: string): Who => { const [a, sims, j] = s.split(':'); const [level, old] = a.split('@'); return { level: level as Level, old: old === 'old', prev: old === 'prev', pub: old === 'pub', sims: Number(sims || (level === 'expert' ? 48 : 24)), judge: j ? Number(j.replace('j', '')) : 0 } }
export function play(A: Who, B: Who, d1: number, d2: number, seed: number, swap: boolean) {
  const a = DECKS[d1], b = DECKS[d2]
  // The new player chooses its own support cards to rest; the old one never did.
  const seatA = swap ? 1 : 0
  const manual: [boolean, boolean] = [false, false]
  manual[seatA] = !A.old; manual[1 - seatA] = !B.old
  const m = new Match({ seed, decks: swap ? [b.ids, a.ids] : [a.ids, b.ids], extras: swap ? [b.extra, a.extra] : [a.extra, b.extra], names: ['0', '1'], manualPay: manual })
  const rnd = rng(seed * 31 + (swap ? 7 : 0))
  let steps = 0
  while (m.req && steps++ < 4000) {
    const w = (m.req.p === seatA) ? A : B
    const think = w.level === 'hard' || w.level === 'expert' ? { sims: w.sims, ms: 1e9, maxSteps: 400, turns: w.judge } : undefined
    m.answer((w.old ? oldChoice : w.prev ? prevChoice : w.pub ? pubChoice : cpuChoice)(m, w.level, rnd, think))
  }
  return { win: m.s.winner == null ? null : m.s.winner === seatA, turns: m.s.turn, reason: m.s.reason }
}
if (process.argv[1]?.endsWith('lab.ts')) {
  const [A, B] = [who(process.argv[2]), who(process.argv[3])]
  const N = Number(process.argv[4] || 100), seed0 = Number(process.argv[5] && !process.argv[5].startsWith('--') ? process.argv[5] : 1)
  let wins = 0, done = 0, turns = 0, cut = 0
  const by: Record<string, [number, number]> = {}
  const t0 = Date.now()
  for (let g = 0; done + cut < N; g++) {
    const d1 = g % DECKS.length, d2 = (Math.floor(g / DECKS.length) + g * 3 + 1) % DECKS.length
    for (const swap of [false, true]) {
      const r = play(A, B, d1, d2, seed0 * 100000 + g, swap)
      if (r.win == null) { cut++; continue }
      done++; turns += r.turns; if (r.win) wins++
      const k = DECKS[d1].name; by[k] ||= [0, 0]; by[k][1]++; if (r.win) by[k][0]++
    }
  }
  const pct = (wins / done) * 100
  console.log(`${process.argv[2]} beat ${process.argv[3]} in ${wins} of ${done} games: ${pct.toFixed(1)}% (margin about ${(196 * Math.sqrt(0.25 / done)).toFixed(1)} points), ${(turns / done).toFixed(1)} turns a game, ${cut} cut off, ${((Date.now() - t0) / 1000).toFixed(0)}s`)
  if (!process.argv.includes('-q')) console.log('   with each deck: ' + Object.entries(by).map(([k, [w, n]]) => `${k} ${Math.round((w / n) * 100)}%`).join(', '))
}

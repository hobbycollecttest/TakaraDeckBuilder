// The current bot against itself with different settings on each side, over every pairing of the test decks, both seats (decks and going first cancel out).
// Run: npx tsx tools/cookierun/ab.ts <level> <games> [--a=k:v,...] [--b=k:v,...] [--sa=N] [--sb=N] [--ta=N] [--tb=N] [--seed=N]
//   --think=N: Expert writes its own plans (each step by N sample games, planThink).
//   --guide: the plan guides A's one-choice-at-a-time thinking (planGuide). --pmax/--pdev: plans at most, choices that may differ from the rules in one plan.
//   --neta=file: side A reads boards with the judge weights in that file (a retrained judge).
//   --sa/--sb: sample games a move for side A and B (Hard and Expert), so a slower idea can be tested at equal thinking time.
// Example (2026-12-11, the imagined opponent that thinks): npx tsx tools/cookierun/ab.ts expert 60 --a=oppThink:1 --sa=12 --sb=48
import { Match } from '../../src/sim/cr/engine.js'
import { cpuChoice, W } from '../../src/sim/cr/ai.js'
import { DECKS } from './lab.js'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { rng, planStats, type Level } from '../../src/sim/search.js'

const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3)
const parse = (s?: string) => Object.fromEntries((s ?? '').split(',').filter(Boolean).map((kv) => { const [k, v] = kv.split(':'); if (!(k in W)) throw new Error(`no weight ${k}`); return [k, Number(v)] }))
const level = process.argv[2] as Level
const games = Number(process.argv[3] || 60)
const base = { ...W }
const wa = { ...base, ...parse(arg('a')) }, wb = { ...base, ...parse(arg('b')) }
const sa = Number(arg('sa') ?? (level === 'expert' ? 48 : 24)), sb = Number(arg('sb') ?? (level === 'expert' ? 48 : 24))
const seed0 = Number(arg('seed') ?? 1)
// --ta/--tb: whole-turn planning, sample games for one turn's plans (0: off), for side A and B.
const ta = Number(arg('ta') ?? 0), tb = Number(arg('tb') ?? 0)
const trust = process.argv.includes('--trust'), every = process.argv.includes('--every'), guide = process.argv.includes('--guide')
// --site: both sides think as on the site (Expert: 600 sample games and 0.9 s a choice; with --ta, A plans with up to 5 s a turn).
const site = process.argv.includes('--site')
// --tms=N: the most milliseconds A's planning may use in one turn with --site (Jeff, 2026-12-13: Expert may take up to 7.5 s a turn).
const tms = Number(arg('tms') ?? 5000)
const think = arg('think') ? Number(arg('think')) : undefined
// --neta=file: side A's board judge weights from that file (a judge-net.ts written by judge-fit.py), to test a retrained judge.
const netA = arg('neta') ? (await import(pathToFileURL(resolve(arg('neta')!)).href)).JUDGE_NET : undefined
const pmax = arg('pmax') ? Number(arg('pmax')) : undefined, pdev = arg('pdev') ? Number(arg('pdev')) : undefined
const t0 = Date.now()
let wins = 0, done = 0
let lastTurn = ''
const time = [0, 0]
// A's thinking time in each of its own turns (ms), to check the turn limit.
const turnTimes: number[] = []
for (let g = 0; done < games; g++) {
  const d1 = g % DECKS.length, d2 = (Math.floor(g / DECKS.length) + g * 3 + 1) % DECKS.length
  for (const swap of [false, true]) {
    const a = DECKS[d1], b = DECKS[d2]
    const seatA = swap ? 1 : 0
    const m = new Match({ seed: seed0 * 100000 + g, decks: swap ? [b.ids, a.ids] : [a.ids, b.ids], extras: swap ? [b.extra, a.extra] : [a.extra, b.extra], names: ['0', '1'], manualPay: [true, true] })
    const rnd = rng(seed0 * 31 + g * 7 + (swap ? 3 : 0))
    let steps = 0
    while (m.req && steps++ < 4000) {
      const isA = m.req.p === seatA
      Object.assign(W, isA ? wa : wb)
      const t = Date.now()
      m.answer(cpuChoice(m, level, rnd, level === 'hard' || level === 'expert' ? { sims: site ? 600 : isA ? sa : sb, ms: site ? 900 : 1e9, maxSteps: 400, turns: 2, turnSims: isA ? ta : tb, turnMs: site ? tms : 1e9, planTrust: trust, planEvery: every, planGuide: isA && guide, planMax: pmax, planDev: pdev, planThink: isA ? think : undefined, judgeNet: isA ? netA : undefined } : undefined))
      const dt = Date.now() - t
      time[isA ? 0 : 1] += dt
      if (isA && m.s.active === seatA) { const key = `${g}|${swap}|${m.s.turn}`; if (key !== lastTurn) { turnTimes.push(0); lastTurn = key } turnTimes[turnTimes.length - 1] += dt }
    }
    if (m.s.winner == null) continue
    done++
    if (m.s.winner === seatA) wins++
  }
}
Object.assign(W, base)
if (ta || tb) console.log('planning:', JSON.stringify(planStats))
if (turnTimes.length) { const st = [...turnTimes].sort((x, y) => x - y); const q = (f: number) => (st[Math.min(st.length - 1, Math.floor(st.length * f))] / 1000).toFixed(1); console.log(`A's turns: half under ${q(0.5)}s, 95% under ${q(0.95)}s, slowest ${q(1)}s (${st.length} turns)`) }
console.log(`${site ? '[site timing] ' : ''}A ${arg('a') ?? '(as is)'} ${level}:${sa}${ta ? ` plan:${ta}${trust ? ' trust' : ''}${every ? ' every' : ''}${guide ? ' guide' : ''}${think ? ` think${think}` : ''}${pmax ? ` max${pmax}` : ''}${pdev ? ` dev${pdev}` : ''}` : ''} ${netA ? ` net:${arg('neta')!.split('/').pop()}` : ''} beat B ${arg('b') ?? '(as is)'} ${level}:${sb}${tb ? ` plan:${tb}` : ''} in ${wins} of ${done} games: ${((wins / done) * 100).toFixed(1)}% (margin about ${(196 * Math.sqrt(0.25 / done)).toFixed(0)} points). Thinking time A ${(time[0] / 1000).toFixed(0)}s, B ${(time[1] / 1000).toFixed(0)}s; ${((Date.now() - t0) / 1000).toFixed(0)}s in all`)

// Asks the CookieRun bot (Expert, as the CPU plays it in CRPlay) what it would choose at every scripted decision of both tutorials,
// for both seats, and prints where the script disagrees. Only real decisions count (requests with more than one option).
// Run with: npx tsx scripts/cr-tutorial-bot.ts [fire|moon] [-q]
// Bot picks that would put a FLIP card into the battle area are out of bounds for the tutorials (owner rule), so they are
// tallied apart: "flip" counts them, and "legal" is the agreement over the other decisions.
// "close" counts the disagreements where the script's move is still in the top 2 of the bot's rules ranking.
// The time limit is lifted so the Expert search always runs its full number of sample games: with a fixed seed the answers repeat.
import { Match } from '../src/sim/cr/engine'
import { cpuChoice, explainChoice, EFFORT } from '../src/sim/cr/ai'
import { rng } from '../src/sim/cr/search'
import { TUTORIALS, allowed } from '../src/sim/cr/tutorial'

const only = process.argv.slice(2).find((a) => !a.startsWith('-'))
const quiet = process.argv.includes('-q')
const effort = { ...EFFORT.expert!, ms: 60000 }
for (const t of TUTORIALS) {
  if (only && t.key !== only) continue
  const m = new Match(t.setup)
  const tally = { you: [0, 0, 0, 0], cpu: [0, 0, 0, 0] }
  const off: string[] = []
  while (m.req) {
    const r = m.req
    const b = t.beats[m.answers.length]
    if (!b) break
    const ok = allowed(m, r, b)
    if (!ok.length) break
    if (r.opts.length > 1) {
      const who = r.p === 0 ? 'you' : 'cpu'
      const bot = cpuChoice(m, 'expert', rng(1000 + m.answers.length), effort)
      const agree = ok.includes(bot)
      const o = r.opts[bot]
      const flip = !agree && (o.t === 'pick' || o.t === 'play') && o.uid != null && m.def(o.uid).type === 'FLIP'
      tally[who][0] += agree ? 1 : 0
      tally[who][1]++
      tally[who][2] += flip ? 1 : 0
      if (!agree) {
        const ranks = explainChoice(m)
        const rank = ranks.findIndex((x) => ok.includes(x.i)) + 1
        if (!flip && rank > 0 && rank <= 2) tally[who][3]++
        off.push(`  #${m.answers.length} T${m.s.turn} ${who} ${r.kind}: script "${r.opts[ok[0]].label}" (rules rank ${rank}/${ranks.length}), bot "${o.label}"${flip ? ' [FLIP into battle: not allowed]' : ''}`)
      }
    }
    m.answer(ok[0])
  }
  const pct = (a: number, n: number) => `${a}/${n} (${n ? Math.round((100 * a) / n) : 100}%)`
  const line = (x: number[]) => `${pct(x[0], x[1])}, legal ${pct(x[0], x[1] - x[2])} with ${x[2]} FLIP plays left out, ${x[3]} more close (rules top 2)`
  console.log(`${t.key}: you agree ${line(tally.you)}; cpu agree ${line(tally.cpu)}`)
  if (!quiet) for (const l of off) console.log(l)
}

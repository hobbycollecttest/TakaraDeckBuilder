// Asks the CookieRun bot (Expert, as the CPU plays it in CRPlay) what it would choose at every scripted decision of both tutorials,
// for both seats, and prints where the script disagrees. Only real decisions count (requests with more than one option).
// Run with: npx tsx scripts/cr-tutorial-bot.ts [fire|moon] [-q]
// The time limit is lifted so the Expert search always runs its full number of sample games: with a fixed seed the answers repeat.
import { Match } from '../src/sim/cr/engine'
import { cpuChoice, explainChoice, EFFORT } from '../src/sim/cr/ai'
import { rng } from '../src/sim/search'
import { TUTORIALS, allowed } from '../src/sim/cr/tutorial'

const only = process.argv.slice(2).find((a) => !a.startsWith('-'))
const quiet = process.argv.includes('-q')
const effort = { ...EFFORT.expert!, ms: 60000 }
for (const t of TUTORIALS) {
  if (only && t.key !== only) continue
  const m = new Match(t.setup)
  const tally = { you: [0, 0], cpu: [0, 0] }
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
      tally[who][0] += agree ? 1 : 0
      tally[who][1]++
      if (!agree) {
        const ranks = explainChoice(m)
        const rank = ranks.findIndex((x) => ok.includes(x.i)) + 1
        off.push(`  #${m.answers.length} T${m.s.turn} ${who} ${r.kind}: script "${r.opts[ok[0]].label}" (rules rank ${rank}/${ranks.length}), bot "${r.opts[bot].label}"`)
      }
    }
    m.answer(ok[0])
  }
  const pct = (a: number[]) => `${a[0]}/${a[1]} (${a[1] ? Math.round((100 * a[0]) / a[1]) : 100}%)`
  console.log(`${t.key}: you agree ${pct(tally.you)}, cpu agree ${pct(tally.cpu)}`)
  if (!quiet) for (const l of off) console.log(l)
}

// Reads one recorded game next to the bot: at every choice where the Normal rules pick differently from what was played, the board with every card open,
// each option with its score and the rule behind it, Jeff's move and the bot's. Made for the daily study (2026-12-08), to find the reason behind a difference.
// Run: npx tsx tools/cookierun/differ.ts <records.json> <game id> [kind: main|replace|start|...] [--all: every choice, not only the differences] [--cpu: the CPU's choices] [--w=k:v,...]
// A record only replays on the engine it was played on (see shadow-all.sh).
import { readFileSync } from 'node:fs'
import { Match } from '../../src/sim/cr/engine.js'
import { habit, explainChoice, W } from '../../src/sim/cr/ai.js'
import { rng } from '../../src/sim/cr/search.js'
for (const kv of process.argv.find((a) => a.startsWith('--w='))?.slice(4).split(',') ?? []) { const [k, v] = kv.split(':'); W[k] = Number(v) }
const rows = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const r = rows.find((x: any) => x.id === Number(process.argv[3]))
const kf = process.argv[4] && !process.argv[4].startsWith('--') ? process.argv[4] : null
const all = process.argv.includes('--all'), cpu = process.argv.includes('--cpu')
const me = cpu ? 1 - (r.match.me ?? 0) : (r.match.me ?? 0)
const m: any = new Match(r.match.setup)
const nm = (o: any) => `${o.t}${o.uid != null ? ' ' + m.def(o.uid).name + (o.a != null ? '#' + o.a : '') : ' ' + (o.label ?? '')}`
const side = (p: number) => `brk${m.breakLv(p)} sup ${m.active(p).length}/${m.P(p).support.length} deck${m.P(p).deck.length} | table: ${m.cookies(p).map((c: any) => `${m.def(c.uid).name} L${m.def(c.uid).lv} hp${c.hp.length}${c.rested ? ' rested' : ''}`).join(', ')} | hand: ${m.P(p).hand.map((u: number) => { const d = m.def(u); return d.name + (d.type === 'Cookie' ? ' L' + d.lv : d.type === 'FLIP' ? ' F' + d.lv : ' ' + d.type) }).join(', ')} | supCards: ${m.P(p).support.map((s: any) => m.def(s.uid).name).join(', ')}${m.P(p).stage ? ' | stage' : ''}`
let step = 0
for (const a of r.match.answers) {
  const q = m.req; if (!q) break
  if (q.p === me && q.opts.length > 1 && q.kind !== 'pay' && (!kf || q.kind === kf)) {
    let b = -1; try { b = habit(m, 'normal', rng(7)) } catch (e) { b = -1 }
    const same = b === a || (b >= 0 && nm(q.opts[b]) === nm(q.opts[a]))
    if (all || !same) {
      console.log(`\n#${step} turn ${m.s.turn} ${m.s.active === me ? 'MY turn' : 'THEIR turn'} [${q.kind}] ${(q.text || '').slice(0, 110)}`)
      console.log('  ME   ' + side(me)); console.log('  THEM ' + side(1 - me))
      let ex: any[] = []; try { ex = explainChoice(m) } catch {}
      q.opts.forEach((o: any, i: number) => { const e = ex.find((y) => y.i === i); console.log(`   ${i === a ? 'JEFF' : '    '} ${i === b ? 'BOT' : '   '} ${nm(o)}  ${e ? e.score.toFixed(1) + '  ' + e.why.slice(0, 150) : ''}`) })
    }
  }
  m.answer(a); step++
}

// scratch: replay a tutorial, then let the Expert bot play the CPU until the player must act. Prints CPU beat lines.
import { Match, type Side } from '../src/sim/cr/engine'
import { TUTORIALS, allowed } from '../src/sim/cr/tutorial'
import { cpuChoice, explainChoice, EFFORT } from '../src/sim/cr/ai'
import { rng } from '../src/sim/search'
const key = process.argv[2]
const pick: Record<number, number> = {}
let youN = 0
for (const a of process.argv.slice(3)) if (a.startsWith('you')) youN = +a.slice(3); else if (a.includes('=')) { const [k, v] = a.split('='); pick[+k] = +v }
const t = TUTORIALS.find((x) => x.key === key)!
const m = new Match(t.setup)
let printed = 0
while (m.req) { const b = t.beats[m.answers.length]; if (!b) break; const ok = allowed(m, m.req, b); if (!ok.length) { console.log('NO MATCH at', m.answers.length); process.exit(1) } m.answer(ok[0]) }
printed = m.log.length
const q = (s: string) => `'${s.replace(/'/g, "\\'")}'`
const want = (o: any) => {
  const w: string[] = []
  if (['draw'].includes(m.req!.kind)) return `{ label: /${o.label.replace(/[()]/g, '.')}/ }`
  if (o.t && !['pick', 'target', 'discard', 'order', 'take'].includes(o.t) || !o.uid && o.target == null) w.push(`t: ${q(o.t)}`)
  if (o.uid != null) w.push(`card: ${q(m.name(o.uid))}`)
  if (o.target != null) w.push(`target: ${q(m.name(o.target))}`)
  return `{ ${w.join(', ')} }`
}
const out: string[] = []
for (let i = 0; i < 200 && m.req; i++) {
  const r = m.req
  if (r.p === 0 && youN-- <= 0) break
  const who = r.p === 0 ? 'you' : 'cpu'
  const n = m.answers.length
  const c = pick[n] ?? (r.opts.length > 1 ? cpuChoice(m, 'expert', rng(1000 + n), { ...EFFORT.expert!, ms: 60000 }) : 0)
  out.push(`  ${who}(${q(r.kind)}, ${want(r.opts[c])}),  // #${n} T${m.s.turn} ${r.opts[c].label}${r.opts.length > 1 ? ' | opts: ' + r.opts.map((o, i) => i + ':' + o.label).join('; ') : ''}`)
  m.answer(c)
}
for (const l of m.log.slice(printed)) console.log(`    [T${l.turn}] ${l.text}`)
console.log(out.join('\n'))
if (m.req) {
  const r = m.req
  console.log(`NEXT #${m.answers.length} T${m.s.turn} ${r.p === 0 ? 'you' : 'cpu'} ${r.kind}: ${r.text}`)
  r.opts.forEach((o, i) => console.log(`    ${i}: [${o.t}] ${o.label}   want ${want(o)}`))
  if (r.opts.length > 1) {
    const ranks = explainChoice(m).slice(0, 5).map((x) => `${x.i}(${Math.round(x.score)} ${(x.why ?? '').slice(0, 50)})`).join(' ')
    console.log(`  bot: Expert picks ${cpuChoice(m, 'expert', rng(1000 + m.answers.length), { ...EFFORT.expert!, ms: 60000 })}; rules ${ranks}`)
  }
  for (const p of [0, 1] as Side[]) {
    const P = m.P(p)
    console.log(`  ${m.nm(p)}: hand [${P.hand.map((u) => m.name(u)).join(', ')}]`)
    console.log(`    battle ${P.battle.map((c) => (c ? `${m.name(c.uid)}(${c.hp.length}hp${c.rested ? ',rested' : ''}; HP: ${[...c.hp].reverse().map((h) => m.name(h.uid)).join(', ')})` : '-')).join(' | ')}`)
    console.log(`    support ${P.support.map((s) => `${m.name(s.uid)}${s.rested ? '*' : ''}`).join(', ')} | stage ${P.stage ? m.name(P.stage.uid) : '-'} | break LV${m.breakLv(p)} | trash ${P.trash.length} | deck ${P.deck.length} top: ${[...P.deck].reverse().slice(0, 10).map((u) => m.name(u)).join(', ')}`)
  }
} else console.log('GAME OVER winner', m.s.winner)

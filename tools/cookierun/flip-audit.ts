// How often the bot plays a FLIP card from hand into the battle area (Jeff, 2026-12-15: "Stop playing pointless flips. Some flips are okay because they
// can be tucked immediately, but the bot likes to play flips just to deal additional damage"). Counts every FLIP card played from hand, whether another
// Cookie was already in the battle area, whether it was moved to the support area before the turn ended, whether it attacked, and whether it fainted
// in the opponent's next turn (handing over its level).
// Run: npx tsx tools/cookierun/flip-audit.ts <games> <normal|hard|expert> [--sims=N] [--seed=N]
import { Match } from '../../src/sim/cr/engine.js'
import { cpuChoice } from '../../src/sim/cr/ai.js'
import { rng, type Level } from '../../src/sim/cr/search.js'
import { DECKS } from './lab.js'
const arg = (k: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3)
const games = Number(process.argv[2] || 100)
const level = (process.argv[3] || 'normal') as Level
const sims = Number(arg('sims') ?? 48)
const seed0 = Number(arg('seed') ?? 1)
const c = { plays: 0, alone: 0, beside: 0, tucked: 0, attacked: 0, stayed: 0, fainted: 0, stayedNoAtk: 0, faintedLv: 0, games: 0, bStayed: 0, bNoAtk: 0, bFainted: 0 }
const whys = new Map<string, number>()
type Watch = { uid: number; p: 0 | 1; turn: number; beside: boolean; attacked: boolean }
for (let g = 0; g < games; g++) {
  const d1 = g % DECKS.length, d2 = (Math.floor(g / DECKS.length) + g * 3 + 1) % DECKS.length
  const m = new Match({ seed: seed0 * 100000 + g, decks: [DECKS[d1].ids, DECKS[d2].ids], extras: [DECKS[d1].extra, DECKS[d2].extra], names: ['0', '1'], manualPay: [true, true] })
  const rnd = rng(seed0 * 31 + g * 7)
  const watch: Watch[] = []
  let steps = 0
  while (m.req && steps++ < 4000) {
    const p = m.req.p
    const before = new Set(m.P(p).hand)
    const inBattle = m.cookies(p).length
    const turn = m.s.turn
    const q = m.req
    const pick = cpuChoice(m, level, rnd, level === 'normal' ? undefined : { sims, ms: 1e9, maxSteps: 400, turns: 2, turnSims: level === 'expert' ? sims * 8 : 0, turnMs: 1e9 })
    m.answer(pick)
    for (const k of m.cookies(p)) {
      if (before.has(k.uid) && m.def(k.uid).type === 'FLIP' && !watch.some((w) => w.uid === k.uid && w.turn === turn)) {
        c.plays++
        if (inBattle) c.beside++; else c.alone++
        watch.push({ uid: k.uid, p, turn, beside: inBattle > 0, attacked: false })
        if (inBattle) { const why = `${q.kind}/${q.opts[pick]?.t} ${DECKS[p ? d2 : d1].name} ${m.def(k.uid).name}`; whys.set(why, (whys.get(why) ?? 0) + 1) }
      }
    }
    // An attack by a watched FLIP card this step (it is rested now and was played this turn).
    for (const w of watch) if (w.turn === turn && !w.attacked) { const k = m.cookies(w.p).find((x) => x.uid === w.uid); if (k?.rested) w.attacked = true }
  }
  if (m.s.winner == null) continue
  c.games++
  // Where each watched FLIP card ended its own turn and the opponent's next turn is read again by replaying.
  for (const w of watch) {
    if (w.attacked) c.attacked++
    const r = Match.replay(m.setup, [])
    let i = 0
    // Play to the end of the FLIP card's turn.
    while (r.req && r.s.turn <= w.turn && i < m.answers.length) r.answer(m.answers[i++])
    const out = r.cookies(w.p).some((k) => k.uid === w.uid)
    if (!out) { c.tucked++; continue }
    c.stayed++
    if (!w.attacked) c.stayedNoAtk++
    if (w.beside) { c.bStayed++; if (!w.attacked) c.bNoAtk++ }
    while (r.req && r.s.turn <= w.turn + 1 && i < m.answers.length) r.answer(m.answers[i++])
    if (r.P(w.p).brk.includes(w.uid)) { c.fainted++; c.faintedLv += r.def(w.uid).lv ?? 1; if (w.beside) c.bFainted++ }
  }
}
console.log(`${level}${level === 'normal' ? '' : `:${sims}`} ${c.games} games: ${c.plays} FLIP cards played from hand (${(c.plays / c.games).toFixed(2)} a game); ${c.alone} with no other Cookie, ${c.beside} beside one.`)
console.log(`  Off the table (support area or elsewhere) by the end of that turn: ${c.tucked}. Still in the battle area: ${c.stayed} (${c.stayedNoAtk} of them never attacked). Attacked: ${c.attacked}.`)
console.log(`  Fainted in the opponent's next turn: ${c.fainted} (${c.faintedLv} levels handed over).`)
console.log(`  Beside another Cookie and still out at the end of the turn: ${c.bStayed} (${c.bNoAtk} never attacked), ${c.bFainted} of them fainted next turn.`)
console.log('  Beside another Cookie, by question and deck:', [...whys].sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k}: ${n}`).join('; '))

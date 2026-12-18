// Jeff's skills (2026-12-18): for every turn Jeff played in the EcoEco replays, the whole-turn plans Expert would weigh there (seeing every card) and the
// turn Jeff really played, each read for every skill (skillRead in src/sim/cr/ai.ts). skill-fit.py then learns how much each skill counts.
// Run: npx tsx tools/cookierun/skill-data.ts games.json out.jsonl [worker] [workers]
import { readFileSync, appendFileSync, writeFileSync } from 'node:fs'
import { Match } from '../../src/sim/cr/engine.js'
import { turnGame, skillRead, asExpert, deckPlan, deckKey, W } from '../../src/sim/cr/ai.js'
import { planList, EFFORT } from '../../src/sim/cr/search.js'
import { rng } from '../../src/sim/shared.js'
const [file, out, wk = '0', wn = '1'] = process.argv.slice(2)
const games = JSON.parse(readFileSync(file, 'utf8')) as { id: string; match: { setup: any; answers: number[]; me?: number; winner?: number }; eco?: { best: string; sc: number }[] }[]
writeFileSync(out, '')
let turns = 0, matched = 0
games.forEach((g, gi) => {
  if (gi % Number(wn) !== Number(wk)) return
  const me = g.match.me ?? 0
  const A = g.match.answers
  let m: Match
  try { m = new Match(g.match.setup) } catch { return }
  const done = new Set<number>()
  for (let k = 0; k < A.length; k++) {
    const r = m.req
    if (!r) break
    if (r.p === me && m.s.active === me && r.opts.length > 1 && !done.has(m.s.turn) && !['mulligan', 'start', 'toss', 'rps'].includes(r.kind)) {
      done.add(m.s.turn)
      try {
        const S = Match.replay(g.match.setup, A.slice(0, k))
        const T = S.s.turn
        // Jeff's real turn: his answers (and anything asked of the other player meanwhile) until the turn is over.
        const c = Match.replay(g.match.setup, A.slice(0, k))
        const act: number[] = []
        for (let j = k; j < A.length && c.req && c.s.winner == null && c.s.active === me && c.s.turn === T; j++) { act.push(A[j]); c.answer(A[j]) }
        const plans = asExpert(() => planList(turnGame(S, W.xRead > 0, 2), { ...EFFORT.expert!, turnSims: 1, turnMs: 1200, planThink: 0 }, rng(gi * 1000 + T)))
        const sig = (p: number[]) => p.join(',')
        const cands = plans.map((p) => p.path)
        let ai = cands.findIndex((p) => sig(p) === sig(act) || sig(p.slice(0, act.length)) === sig(act))
        if (ai >= 0) matched++
        else { cands.push(act); ai = cands.length - 1 }
        const feats = cands.map((p) => skillRead(S, p))
        appendFileSync(out, JSON.stringify({ g: g.id, t: T, deck: g.eco && g.eco[me].sc >= 80 ? g.eco[me].best : 'other', style: deckPlan(S, me as 0 | 1).name, deckKey: deckKey(S, me as 0 | 1), oppDeck: g.eco && g.eco[1 - me].sc >= 80 ? g.eco[1 - me].best : 'other', oppStyle: deckPlan(S, (1 - me) as 0 | 1).name, won: g.match.winner === me, act: ai, rules: 0, f: feats }) + '\n')
        turns++
      } catch (e) { /* a turn that could not be read again */ }
    }
    try { m.answer(A[k]) } catch { break }
  }
})
console.log(`worker ${wk}: ${turns} turns, Jeff's turn was one of Expert's plans in ${matched}`)

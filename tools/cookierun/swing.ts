// Winning plays and losing plays (Jeff, 2026-12-08): "Study the winners. Study why the losers lose. Learn from the winners' plays and chain of events,
// and from the losers' misplays, and don't do them again. Score each card and then score each play. Don't compare with more than 100 games."
// Jeff is the baseline (a standard Hard player), not the goal: the judge here is the win chance of each play, not whether it matches him.
//
// For every choice in a recorded game, by BOTH players (the winner and the loser), every option is played out in sample games: the hidden cards
// are re-dealt and both sides play on with the Normal habits. The same re-deal is used for every option (a fair comparison).
// A choice is first measured with K sample games per option (default 40); when the move made and the best one differ by 12 points or more,
// it is measured again with 100 new sample games per option. 100 is the most ever used for one comparison.
// Each line of output: the position, every option with its win chance, the move made, the Normal rules' move, and the card each option uses.
// Run: npx tsx tools/cookierun/swing.ts <replays.json> <ids,comma | all> [K]  > swing_<ids>.jsonl      then: python3 tools/cookierun/swing-sum.py swing_*.jsonl
// A record only replays on the engine it was played on (see shadow-all.sh).
import { readFileSync } from 'node:fs'
import { Match, type Side } from '../../src/sim/cr/engine.js'
import { habit, searchGame, deckPlan } from '../../src/sim/cr/ai.js'
import { rng } from '../../src/sim/cr/search.js'

const rows = JSON.parse(readFileSync(process.argv[2], 'utf8'))
// Ids: the replay link ids (Jeff 2026-12-18: the study reads the saved replays), or the old numbered records. "all": every game in the file.
const ids: (string | number)[] = process.argv[3] === 'all' ? rows.map((r: { id: string | number }) => r.id) : process.argv[3].split(',').map((x) => (/^\d+$/.test(x) ? Number(x) : x))
/** A number for the sample games' dice from a game's id (a replay id is letters and digits). */
const idNum = (id: string | number) => (typeof id === 'number' ? id : [...id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 1000003, 7))
const K = Math.min(100, Number(process.argv[4] || 40))
const CONFIRM = 100, GAP = 0.12

/** Win chance of every option for the player to choose, from `k` sample games each, all options on the same re-deals. */
function values(m: Match, k: number, seed: number): number[] {
  const n = m.req!.opts.length
  const game = searchGame(m)
  const sum = new Array<number>(n).fill(0)
  for (let j = 0; j < k; j++) {
    for (let c = 0; c < n; c++) {
      try {
        const x = game.copy()
        game.hide(x, rng(seed + j * 7919))
        const luck = rng(seed + j * 104729 + 7)
        game.answer(x, c)
        for (let s = 0; game.open(x) && s < 600; s++) game.answer(x, game.habit(x, luck))
        sum[c] += game.result(x)
      } catch { sum[c] += 0.5 }
    }
  }
  return sum.map((v) => v / k)
}

for (const r of rows) {
  if (!ids.includes(r.id)) continue
  const winner = r.match.winner as Side | undefined
  const me = (r.match.me ?? 0) as Side
  const m = new Match(r.match.setup)
  for (const a of r.match.answers as number[]) {
    const q = m.req
    if (!q) break
    const n = q.opts.length
    if (n > 1 && n <= 14 && q.kind !== 'pay' && a >= 0 && a < n) {
      const label = (o: any) => (o.t === 'attack' ? `attack with ${m.def(o.uid).name}${o.target != null ? ` on ${m.def(o.target).name}` : ''}` : o.uid != null ? `${o.t} ${m.def(o.uid).name}` : `${o.t} ${o.label ?? ''}`.trim())
      let bot = -1
      try { bot = habit(m, 'normal', rng(7)) } catch { bot = -1 }
      const seed = idNum(r.id) * 1000003 + m.answers.length * 131
      let vals = values(m, K, seed)
      let k = K
      const best = vals.indexOf(Math.max(...vals))
      if (vals[best] - vals[a] >= GAP || (bot >= 0 && vals[best] - vals[bot] >= GAP)) { vals = values(m, CONFIRM, seed + 77); k = CONFIRM }
      const p = q.p as Side
      console.log(JSON.stringify({
        g: r.id, seat: p, who: p === me ? 'jeff' : 'cpu', level: r.match.level, won: winner == null ? null : p === winner,
        plan: deckPlan(m, p).name, turn: m.s.turn, own: m.s.active === p, kind: q.kind, text: (q.text || '').slice(0, 90), k,
        opts: q.opts.map(label), cards: q.opts.map((o: any) => (o.uid != null ? m.def(o.uid).name : null)),
        vals: vals.map((v) => Math.round(v * 1000) / 1000), did: a, bot,
      }))
    }
    m.answer(a)
  }
}

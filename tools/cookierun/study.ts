// Reads recorded games and shows what the WINNER did, with every card open (a record holds the setup and every choice, so the whole game replays).
// Run: npx tsx tools/cookierun/study.ts <replays.json> [game id]   (replays.json: a list of { id, note, match } rows; since 2026-12-18 made from the takaradecks_replays table,
// see tools/cookierun/REPLAYS.md for the query)
import { readFileSync } from 'node:fs'
import { Match, type Setup, type Side } from '../../src/sim/cr/engine.js'
type Row = { id: number | string; note: string; match: { setup: Setup; answers: number[]; level?: string; winner?: Side; me?: Side } }
const rows = JSON.parse(readFileSync(process.argv[2], 'utf8')) as Row[]
const only = process.argv[3] ? (/^\d+$/.test(process.argv[3]) ? Number(process.argv[3]) : process.argv[3]) : null
const names = (m: Match, l: number[]) => l.map((u) => m.def(u).name).join(', ') || 'nothing'
for (const r of rows) {
  if (only != null && r.id !== only) continue
  const full = Match.replay(r.match.setup, r.match.answers)
  const w = full.s.winner
  console.log(`\n=== game ${r.id}: ${r.note}`)
  if (w == null) { console.log('   not finished'); continue }
  if (only == null) continue
  // Replay step by step and print the winner's side at each of its choices.
  const m = new Match(r.match.setup)
  let turn = -1
  for (const a of r.match.answers) {
    const q = m.req
    if (!q) break
    if (m.s.turn !== turn) { turn = m.s.turn; const P = m.P(w), O = m.P((1 - w) as Side); console.log(`\n-- turn ${turn} (${m.s.active === w ? 'WINNER' : 'loser'}'s turn) break ${m.breakLv(w)}:${m.breakLv((1 - w) as Side)} | winner hand: ${names(m, P.hand)} | support: ${P.support.map((v) => m.def(v.uid).name + (v.rested ? '*' : '')).join(', ') || 'none'} | stage: ${P.stage ? m.def(P.stage.uid).name : 'none'} | battle: ${m.cookies(w).map((c) => `${m.def(c.uid).name} ${c.hp.length}hp${c.rested ? '*' : ''}`).join(', ')} || loser hand: ${names(m, O.hand)} | battle: ${m.cookies((1 - w) as Side).map((c) => `${m.def(c.uid).name} ${c.hp.length}hp`).join(', ')}`) }
    if (q.p === w && q.opts.length > 1) console.log(`   [${q.kind}] ${q.opts[a].label}${q.opts.length <= 6 ? `   (of: ${q.opts.map((o) => o.label).join(' / ')})` : `   (${q.opts.length} choices)`}`)
    m.answer(a)
  }
}

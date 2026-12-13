// How the CPU itself played in recorded games: every Cookie it put on the table that then did nothing for the turn (no attack, no skill, no On Play effect).
// Jeff, 2026-12-07: every move matters, not just who wins. A replacement Cookie that does nothing, or a FLIP card played that does not attack, is a mistake even in a won game.
// A Cookie that replaces the LAST Cookie is not counted (the place cannot stay empty). Each line also says what the Normal habits would do in that spot now.
// A record only replays on the engine it was played on:  bash tools/cookierun/shadow-all.sh idle     (or: npx tsx tools/cookierun/idle.ts <records.json> <ids,comma>)
import { readFileSync } from 'node:fs'
import { Match } from '../../src/sim/cr/engine.js'
import { habit } from '../../src/sim/cr/ai.js'
import { rng } from '../../src/sim/cr/search.js'
const rows = JSON.parse(readFileSync(process.argv[2], 'utf8'))
const ids = process.argv[3].split(',').map(Number)
for (const r of rows) {
  if (!ids.includes(r.id)) continue
  const me = r.match.me ?? r.match.winner ?? 0
  const cpu = 1 - me
  const m: any = new Match(r.match.setup)
  type Put = { uid: number; name: string; turn: number; how: string; own: boolean; from: number; habit: string; lv: number; flip: boolean; brk: number }
  let open: Put[] = []
  let plays = 0
  const close = (upTo: number) => {
    for (const p of open) {
      const lines = m.log.slice(p.from, upTo).map((l: any) => l.text)
      const did = lines.some((t: string) => t.startsWith(`${p.name} attacks`) || t.includes(`uses ${p.name}'s skill`) || t.includes(`On Play effect of ${p.name}`))
      console.log(JSON.stringify({ g: r.id, level: r.match.level, turn: p.turn, how: p.how, own: p.own, card: p.name, lv: p.lv, flip: p.flip, brk: p.brk, idle: !did, habit: p.habit }))
    }
    open = []
  }
  let turn = m.s.turn
  for (const a of r.match.answers) {
    const q = m.req
    if (!q) break
    if (m.s.turn !== turn) { close(m.log.length); turn = m.s.turn }
    const o = q.opts[a]
    if (q.p === cpu && m.s.turn > 0 && (q.kind === 'main' || q.kind === 'replace') && (o?.t === 'play' || o?.t === 'extra' || (q.kind === 'replace' && o?.t === 'pick')) && o.uid != null && m.cookies(cpu).length > 0) {
      let h = -1
      try { h = habit(m, 'normal', rng(7)) } catch { h = -1 }
      const d = m.def(o.uid)
      open.push({ uid: o.uid, name: d.name, turn: m.s.turn, how: q.kind === 'replace' ? 'replace' : 'play', own: m.s.active === cpu, from: m.log.length, habit: h < 0 ? 'error' : h === a ? 'same' : q.opts[h].label, lv: d.lv, flip: d.type === 'FLIP', brk: m.breakLv(cpu) })
      plays++
    }
    m.answer(a)
  }
  close(m.log.length)
  console.log(JSON.stringify({ g: r.id, level: r.match.level, total: plays, cpuWon: m.s.winner === cpu }))
}

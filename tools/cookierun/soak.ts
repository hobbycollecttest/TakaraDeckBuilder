// Plays many CookieRun matches with random choices to shake out crashes and rule breaks.
// Run: npx tsx tools/cookierun/soak.ts [games]
import { DEFS, Match, isCookie, playable, type Side } from '../../src/sim/cr/engine.js'
import { PRACTICE } from '../../src/sim/cr/decks.js'
const games = Number(process.argv[2] || 200)
let seed = 12345
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
const stats = { done: 0, stuck: 0, turns: 0, steps: 0, wins: [0, 0], reasons: new Map<string, number>(), kinds: new Map<string, number>() }
// Besides the practice decks: random 60-card piles from every card the simulator knows, so every taught card gets played.
const pool = [...DEFS.values()].filter((d) => playable(d.id))
const used = new Set<string>()
function randomDeck(): string[] {
  const colors = [...new Set(pool.map((d) => d.color))]
  const col = colors[Math.floor(rnd() * colors.length)]
  const mine = pool.filter((d) => d.type !== 'Extra' && (d.color === col || rnd() < 0.08))
  const ids: string[] = []
  let flips = 0
  while (ids.length < 60) {
    const d = mine[Math.floor(rnd() * mine.length)]
    if (d.type === 'FLIP' && flips >= 16) continue
    if (ids.length < 24 && !isCookie(d)) continue
    if (d.type === 'FLIP') flips++
    ids.push(d.id); used.add(d.no)
  }
  return ids
}
const extras = pool.filter((d) => d.type === 'Extra')
const randomExtra = () => Array.from({ length: Math.min(6, extras.length) }, () => extras[Math.floor(rnd() * extras.length)].id)
for (let g = 0; g < games; g++) {
  const wild = g % 4 !== 0
  const m = new Match({ seed: g + 1, decks: wild ? [randomDeck(), randomDeck()] : [PRACTICE[g % 5].ids, PRACTICE[(g * 3 + 1) % 5].ids], extras: wild ? [randomExtra(), randomExtra()] : undefined, names: ['A', 'B'] })
  let steps = 0
  while (m.req && steps < 5000) {
    const kind = m.req.kind
    stats.kinds.set(kind, (stats.kinds.get(kind) || 0) + 1)
    // Random, but not ending the turn at once every time.
    let i = Math.floor(rnd() * m.req.opts.length)
    if (kind === 'main' && m.req.opts[i].t === 'end' && m.req.opts.length > 1 && rnd() < 0.7) i = Math.floor(rnd() * (m.req.opts.length - 1))
    const t = m.req.opts[i].t
    if (t === 'extra' || (t === 'play' && m.req.opts[i].label.startsWith('Special'))) stats.kinds.set(t === 'extra' ? 'EXTRA PLAYED' : 'SPECIAL PLAYED', (stats.kinds.get(t === 'extra' ? 'EXTRA PLAYED' : 'SPECIAL PLAYED') || 0) + 1)
    m.answer(i)
    steps++
    // Every card is in exactly one place, and private zones only hold their owner's cards (9-5-1). Checked between actions.
    if (m.req?.kind === 'main') {
      const seen = new Map<number, number>()
      const put = (u: number) => seen.set(u, (seen.get(u) || 0) + 1)
      for (const p of [0, 1] as Side[]) {
        const P = m.P(p)
        for (const u of [...P.extra, ...P.deck, ...P.hand, ...P.trash]) { put(u); if (m.own(u) !== p) throw new Error(`game ${g}: card ${u} is in the other player's deck, hand or trash after "${m.log[m.log.length - 1]?.text}"`) }
        for (const u of P.brk) put(u)
        for (const v of P.support) put(v.uid)
        if (P.stage) put(P.stage.uid)
        for (const c of P.battle) if (c) { put(c.uid); c.hp.forEach((h) => put(h.uid)); c.under?.forEach(put); if (c.equip) put(c.equip.uid) }
      }
      const total = m.s.cards.length
      if (seen.size !== total || [...seen.values()].some((n) => n !== 1)) throw new Error(`game ${g}: ${seen.size} of ${total} cards accounted for after "${m.log[m.log.length - 1]?.text}"`)
    }
  }
  stats.steps += steps
  stats.turns += m.s.turn
  if (m.s.winner == null) stats.stuck++
  else { stats.done++; stats.wins[m.s.winner === m.s.first ? 0 : 1]++; const r = m.s.reason.replace(/^\w+('s)? /, '').replace(/\d+/g, 'N'); stats.reasons.set(r, (stats.reasons.get(r) || 0) + 1) }
  // A replay from the answers must end the same way.
  const r = Match.replay(m.setup, m.answers)
  if (r.s.winner !== m.s.winner || r.log.length !== m.log.length) throw new Error(`game ${g}: replay differs`)
}
console.log(`${stats.done} finished, ${stats.stuck} cut off, ${(stats.turns / games).toFixed(1)} turns and ${(stats.steps / games).toFixed(0)} choices a game`)
console.log(used.size, 'different card numbers were played in random decks, of', new Set(pool.map((d) => d.no)).size, 'taught')
console.log('first player wins', stats.wins[0], 'second', stats.wins[1])
console.log([...stats.reasons], [...stats.kinds])

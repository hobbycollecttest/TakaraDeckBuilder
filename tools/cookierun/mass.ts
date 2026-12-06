// Mass play: many CookieRun matches with random decks from every taught card and random choices.
// Unlike soak.ts it never stops at a problem: it writes every problem down with the game number so it can be replayed.
// Run: npx tsx tools/cookierun/mass.ts <first game> <how many> <out.json> [seconds]
// A game is rebuilt from its number alone: npx tsx tools/cookierun/mass.ts <game> 1 out.json prints the same match again.
import { writeFileSync } from 'node:fs'
import { DEFS, Match, isCookie, playable, type Side } from '../../src/sim/cr/engine.js'
import { STARTERS } from '../../src/sim/cr/decks.js'

const first = Number(process.argv[2] || 0), many = Number(process.argv[3] || 200), out = process.argv[4] || 'mass.json', budget = Number(process.argv[5] || 0) * 1000
const pool = [...DEFS.values()].filter((d) => playable(d.id))
const extras = pool.filter((d) => d.type === 'Extra')
const colors = [...new Set(pool.map((d) => d.color))]
const began = Date.now()
type Problem = { game: number; what: string; at: string; turn: number; answers: number }
const problems: Problem[] = []
const inDeck = new Map<string, number>(), played = new Map<string, number>(), fired = new Map<string, number>()
const bump = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) || 0) + 1)
const kinds = new Map<string, number>()
let done = 0, cut = 0, turns = 0, steps = 0, ran = 0

for (let g = first; g < first + many; g++) {
  if (budget && Date.now() - began > budget) break
  ran++
  let seed = (g * 2654435761 + 97) >>> 0
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296 }
  const randomDeck = (): string[] => {
    const col = colors[Math.floor(rnd() * colors.length)]
    const mine = pool.filter((d) => d.type !== 'Extra' && (d.color === col || rnd() < 0.08))
    const ids: string[] = []
    let flips = 0, guard = 0
    while (ids.length < 60 && guard++ < 5000) {
      const d = mine[Math.floor(rnd() * mine.length)]
      if (d.type === 'FLIP' && flips >= 16) continue
      if (ids.length < 24 && !isCookie(d)) continue
      if (ids.filter((x) => x === d.id).length >= 4) continue
      if (d.type === 'FLIP') flips++
      ids.push(d.id)
    }
    return ids
  }
  const randomExtra = () => Array.from({ length: Math.floor(rnd() * 7) }, () => extras[Math.floor(rnd() * extras.length)].id)
  // One game in six uses two starter decks, the rest random piles so every card gets its turn.
  const st = g % 6 === 0
  const A = st ? STARTERS[g % STARTERS.length] : null, B = st ? STARTERS[(g * 7 + 3) % STARTERS.length] : null
  const decks: [string[], string[]] = st ? [A!.ids, B!.ids] : [randomDeck(), randomDeck()]
  const ex: [string[], string[]] = st ? [A!.extra, B!.extra] : [randomExtra(), randomExtra()]
  for (const id of new Set([...decks[0], ...decks[1], ...ex[0], ...ex[1]])) bump(inDeck, DEFS.get(id)!.no)
  let m: Match | null = null
  const note = (what: string) => problems.push({ game: g, what, at: m?.log[m.log.length - 1]?.text || '', turn: m?.s.turn ?? 0, answers: m?.answers.length ?? 0 })
  try {
    m = new Match({ seed: g + 1, decks, extras: ex, names: ['A', 'B'], manualPay: [g % 2 === 0, false] })
    const mm = m
    mm.tap = (t, uid) => {
      if (uid == null) return
      const no = DEFS.get(mm.s.cards[uid])?.no
      if (!no) return
      if (['play', 'item', 'stage', 'support', 'trap', 'equip'].includes(t)) bump(played, no)
      if (['effect', 'flip', 'trap', 'item', 'block'].includes(t)) bump(fired, no)
    }
    let n = 0
    while (m.req && n < 6000) {
      const r = m.req
      bump(kinds, r.kind)
      if (!r.opts.length) { note(`a ${r.kind} question with no choices: "${r.text}"`); break }
      let i = Math.floor(rnd() * r.opts.length)
      // Random, but do not end the turn at once every time, and say yes to effects more often than not.
      if (r.kind === 'main' && r.opts[i].t === 'end' && r.opts.length > 1 && rnd() < 0.75) i = Math.floor(rnd() * (r.opts.length - 1))
      if ((r.kind === 'optional' || r.kind === 'flip') && rnd() < 0.5) i = 0
      m.answer(i)
      n++
      // Every card is in exactly one place, and private zones only hold their owner's cards (9-5-1).
      // Not checked once the match is over: the winning hit stops the game in the middle of moving cards.
      if (m.req?.kind === 'main') {
        const seen = new Map<number, number>()
        const put = (u: number) => seen.set(u, (seen.get(u) || 0) + 1)
        let bad = ''
        for (const p of [0, 1] as Side[]) {
          const P = m.P(p)
          for (const u of [...P.extra, ...P.deck, ...P.hand, ...P.trash]) { put(u); if (m.own(u) !== p) bad = `card ${DEFS.get(m.s.cards[u])?.no} is in the other player's deck, hand, trash or Extra Deck` }
          for (const u of P.brk) put(u)
          for (const v of P.support) put(v.uid)
          if (P.stage) put(P.stage.uid)
          for (const c of P.battle) if (c) {
            put(c.uid); c.hp.forEach((h) => put(h.uid)); c.under?.forEach(put); if (c.equip) put(c.equip.uid)
            if (!c.hp.length) bad = `${DEFS.get(m.s.cards[c.uid])?.no} is in battle with 0 HP`
          }
          if (m.s.phase !== 'over' && m.breakLv(p) >= 10) bad = `break area at LV.${m.breakLv(p)} but the match goes on`
        }
        if (!bad && (seen.size !== m.s.cards.length || [...seen.values()].some((k) => k !== 1))) bad = `${seen.size} of ${m.s.cards.length} cards accounted for`
        if (bad) { note(bad); break }
      }
    }
    steps += n
    turns += m.s.turn
    if (m.s.winner == null) { cut++; if (!problems.some((p) => p.game === g)) note(n >= 6000 ? 'the match never ended (6000 choices)' : 'the match stopped without a winner') } else done++
    if (m.s.winner != null) {
      const r = Match.replay(m.setup, m.answers)
      if (r.s.winner !== m.s.winner || r.log.length !== m.log.length) note('a replay of the same choices ends differently')
    }
  } catch (e) {
    note(`crash: ${(e as Error).message.slice(0, 200)}`)
    if (many === 1) console.log((e as Error).stack, m?.log.slice(-6).map((l) => l.text))
  }
}
const taught = [...new Set(pool.map((d) => d.no))]
writeFileSync(out, JSON.stringify({ first, ran, done, cut, turns, steps, seconds: Math.round((Date.now() - began) / 1000), problems, taught: taught.length, inDeck: Object.fromEntries(inDeck), played: Object.fromEntries(played), fired: Object.fromEntries(fired), kinds: Object.fromEntries(kinds) }))
console.log(`${ran} games from ${first}: ${done} finished, ${cut} cut off, ${problems.length} problems, ${Math.round((Date.now() - began) / 1000)}s`)

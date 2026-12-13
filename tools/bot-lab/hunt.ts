// Misplay hunter (HORO-BEAT): finds Summon Phases where the bot could have ended up with the exact same
// board and at least as much in hand, but spent less Ena (or kept more cards). Those turns are strictly
// wasteful: nothing about the board is different, the bot just paid more than it had to. Example: paying
// for a level 2 and then playing a level 3 whose entry would have played that level 2 for free.
//   npx tsx tools/bot-lab/hunt.ts hard 60
//   npx tsx tools/bot-lab/hunt.ts normal 200 --show=5
// It explores every order of plays from the start of each turn (with the real deck, so draws match),
// up to a node limit per turn, and reports what kinds of waste it found.
import path from 'node:path'
import { Match } from '../../src/sim/engine'
import { decksFor, game, playMatch, seat, type AnyMatch } from './lab'
const args = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const showN = +(process.argv.find((a) => a.startsWith('--show='))?.slice(7) ?? 3)
const seedBase = +(process.argv.find((a) => a.startsWith('--seed='))?.slice(7) ?? 9100)
const [who = 'hard', gamesS = '40'] = args
const g = game('horobeat')
const decks = decksFor('horobeat')
const S = seat(who, 'horobeat')
const NODES = 4000

type End = { lines: string; hand: string[]; ena: number; path: number[] }
const cardOf = (m: AnyMatch, u: number) => m.s.cards[u] as string
function snapshot(m: AnyMatch, p: 0 | 1): Omit<End, 'path'> {
  const P = m.P(p)
  const lines = P.lines.map((st: AnyMatch) => (st ? st.cards.map((u: number) => cardOf(m, u)).join('+') + (st.down ? 'd' : '') : '-')).join('|')
  return { lines, hand: P.hand.map((u: number) => cardOf(m, u)).sort(), ena: m.unused(p) }
}
/** a has every card b has (as a multiset). */
function covers(a: string[], b: string[]) {
  const left = new Map<string, number>()
  for (const x of a) left.set(x, (left.get(x) || 0) + 1)
  for (const x of b) { const n = left.get(x) || 0; if (!n) return false; left.set(x, n - 1) }
  return true
}
/** Every way this Summon Phase could have ended, starting from the given answers. */
function ends(setup: AnyMatch, start: number[], p: 0 | 1): End[] {
  const stamp = g.replay(setup, start).turnStamp()
  const out: End[] = []
  let nodes = 0
  const seen = new Set<string>()
  const add = (snap: Omit<End, 'path'>, path: number[]) => {
    const key = snap.lines + '#' + snap.hand.join(',') + '#' + snap.ena
    if (seen.has(key)) return false
    seen.add(key)
    out.push({ ...snap, path })
    return true
  }
  const walk = (path: number[]) => {
    if (nodes++ > NODES) return
    // Rebuild the match, noting the board the moment the Battle Phase begins.
    const m = new Match(setup)
    let atBattle: Omit<End, 'path'> | null = null
    m.onSummonDone = (x: AnyMatch, q: 0 | 1) => { if (!atBattle && q === p && x.turnStamp() === stamp) atBattle = snapshot(x, p) }
    for (const a of [...start, ...path]) m.answer(a)
    if (atBattle) { add(atBattle, path); return }
    if (!m.req || m.turnStamp() !== stamp || m.req.p !== p) return
    if (m.req.kind === 'main') {
      if (!add(snapshot(m, p), path)) return
      m.req.opts.forEach((o: AnyMatch, i: number) => { if (o.t === 'play') walk([...path, i]) })
      return
    }
    // A question raised by a play (targets, a free play, "use this?"): try every answer.
    m.req.opts.forEach((_o: AnyMatch, i: number) => walk([...path, i]))
  }
  walk([])
  return out
}

type Find = { seed: number; decks: string; round: number; actual: Omit<End, 'path'>; better: End; played: string[]; exact: boolean; did: string[]; could: string[] }
const finds: Find[] = []
let turns = 0
for (let i = 0; i < +gamesS; i++) {
  const d1 = decks[i % decks.length]
  const d2 = decks[(i * 3 + 1) % decks.length]
  const seed = seedBase + i * 71
  const setup = { seed, decks: [d1.ids, d2.ids] as [string[], string[]], names: ['A', 'B'] as [string, string] }
  let start: number[] | null = null
  let stamp = -1
  let who: 0 | 1 = 0
  const played: string[] = []
  let hooked = false
  playMatch(g, setup, [S, S], (m, choice, p) => {
    if (!hooked) {
      hooked = true
      m.onSummonDone = (x: AnyMatch, q: 0 | 1) => {
        if (!start || q !== who || x.turnStamp() !== stamp) return
        turns++
        const actual = snapshot(x, who)
        const alts = ends(setup, start, who)
        const sorted = (l: string) => l.split('|').sort().join('|')
        const gain = (a: End) => covers(a.hand, actual.hand) && a.ena >= actual.ena && (a.ena > actual.ena || a.hand.length > actual.hand.length)
        const exact = alts.filter((a) => a.lines === actual.lines && gain(a))
        const moved = exact.length ? [] : alts.filter((a) => sorted(a.lines) === sorted(actual.lines) && gain(a))
        const better = exact.length ? exact : moved
        if (better.length) {
          better.sort((a, b) => b.ena - a.ena || b.hand.length - a.hand.length)
          const said = (answers: number[]) => {
            const m = g.replay(setup, start!)
            return answers.map((a) => { const t = `${m.req.text.slice(0, 60)} -> ${m.req.opts[a].label}`; m.answer(a); return t })
          }
          const did = said(x.answers.slice(start.length))
          const could = said(better[0].path)
          finds.push({ did, could, seed, decks: `${path.basename(d1.file)} vs ${path.basename(d2.file)}`, round: x.s.round, actual, better: better[0], played: [...played], exact: exact.length > 0 })
        }
        start = null
      }
    }
    if (m.req.kind === 'main' && m.turnStamp() !== stamp) { stamp = m.turnStamp(); who = p; start = [...m.answers]; played.length = 0 }
    if (m.req.kind !== 'main' || !start || m.turnStamp() !== stamp) return
    const o = m.req.opts[choice]
    if (o.t === 'play') played.push(`${m.name(o.uid)} (cost ${m.def(o.uid).cost}${o.via === 'over' ? ', Overbeat' : ''})`)
  })
}
console.log(`HORO-BEAT, ${S.label}, ${gamesS} games, ${turns} Summon Phases checked`)
console.log(`  ${finds.filter((f) => f.exact).length} wasteful turns with the very same board, ${finds.filter((f) => !f.exact).length} more with the same cards on other lines (less Ena or fewer cards used)`)
const kinds = new Map<string, number>()
for (const f of finds) {
  const k = f.played.join(' then ')
  kinds.set(k, (kinds.get(k) || 0) + 1)
}
for (const [k, n] of [...kinds].sort((a, b) => b[1] - a[1]).slice(0, 20)) console.log(`  ${String(n).padStart(4)}  played ${k}`)
for (const f of finds.slice(0, showN)) {
  console.log(`\nseed ${f.seed} (${f.decks}), round ${f.round}${f.exact ? '' : ', lines in another order'}`)
  console.log(`  played: ${f.played.join(' then ')}`)
  console.log(`  board: ${f.actual.lines}`)
  console.log(`  did:\n    ${f.did.join('\n    ')}`)
  console.log(`  could have:\n    ${f.could.join('\n    ')}`)
  console.log(`  Ena left ${f.actual.ena}, could have had ${f.better.ena}; hand ${f.actual.hand.length}, could have had ${f.better.hand.length}`)
}

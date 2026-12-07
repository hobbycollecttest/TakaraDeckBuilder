// The review page's view of each game: replay a recorded game, describe a position with every card open,
// and ask the bot for its move and its reasons (the rule that decided it, and what Expert's sample games found).
import { Match as CRMatch } from '../sim/cr/engine'
import { cpuChoice as crChoice, explainChoice as crExplain, habit as crHabit } from '../sim/cr/ai'
import { Match as HBMatch } from '../sim/engine'
import { cpuChoice as hbChoice, explainHabit as hbExplain } from '../sim/ai'
import { HQ } from '../sim/hq/engine'
import { cpuChoice as hqChoice, explainHabit as hqExplain } from '../sim/hq/ai'
import { EFFORT, rng, type Level } from '../sim/search'

export type GameId = 'cookierun' | 'haikyu' | 'horobeat'
export const GAME_NAMES: Record<GameId, string> = { cookierun: 'CookieRun: Braverse', haikyu: 'Haikyu!! VOBACA!! BREAK', horobeat: 'HORO-BEAT' }
export type Section = { title: string; lines: string[] }
export type Rules = { pick: number; why: string; scores?: { i: number; score: number; why: string }[] }
export type Thinking = { pick: number; stats: { i: number; win: number; games: number }[] }
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Any = any

export type Adapter = {
  make: (setup: Any) => Any
  describe: (m: Any, me: number) => Section[]
  turn: (m: Any) => string
  rules: (m: Any) => Rules
  think: (m: Any, level: Level) => Thinking
}

const label = (m: Any, i: number) => {
  const o = m.req!.opts[i]
  if (!o) return '?'
  const name = o.uid != null ? (m.name ? m.name(o.uid) : m.def(o.uid).name) : ''
  let t = name && !String(o.label).includes(name) ? `${o.label}: ${name}` : String(o.label)
  if (o.line != null) t += ` (line ${o.line + 1})`
  if (o.area && !t.toLowerCase().includes(String(o.area))) t += ` (${o.area})`
  return t
}
export const optionLabel = label

function thinkWith(choose: Any, m: Any, level: Level): Thinking {
  const stats = { total: [] as number[], runs: [] as number[] }
  const pick = choose(m, level, rng(1), { ...EFFORT[level]!, ms: Math.max(EFFORT[level]!.ms, 1500), stats })
  const out = stats.runs.map((n, i) => ({ i, win: n ? stats.total[i] / n : 0, games: n })).filter((x) => x.games > 0).sort((a, b) => b.win - a.win)
  return { pick, stats: out }
}

const who = (me: number, p: number) => (p === me ? 'You' : 'CPU')

export const ADAPTERS: Record<GameId, Adapter> = {
  cookierun: {
    make: (setup) => new CRMatch(setup),
    turn: (m) => `Turn ${m.s.turn}, ${m.s.active === 0 ? 'first' : 'second'} player's turn`,
    describe: (m, me) => [me, 1 - me].map((p) => {
      const P = m.P(p)
      const n = (u: number) => m.def(u).name
      const cookie = (c: Any) => { const d = m.def(c.uid); return `${d.name} (LV.${d.lv}${d.type === 'FLIP' ? ' FLIP' : ''}) ${c.hp.length}/${d.hp} HP${c.rested ? ', rested' : ''}` }
      return {
        title: `${who(me, p)}: break area LV.${m.breakLv(p)}, ${P.deck.length} cards in deck, ${m.active(p).length} active support`,
        lines: [
          `Battle area: ${m.cookies(p).map(cookie).join(' | ') || 'empty'}`,
          `Support (${P.support.length}): ${P.support.map((s: Any) => n(s.uid) + (s.rested ? ' (rested)' : '')).join(', ') || 'none'}`,
          `Stage: ${P.stage ? n(P.stage.uid) + (P.stage.rested ? ' (rested)' : '') : 'none'}`,
          `Hand (${P.hand.length}): ${P.hand.map(n).join(', ') || 'none'}`,
          `Break area: ${P.brk.map(n).join(', ') || 'none'} | Trash: ${P.trash.length} cards`,
        ],
      }
    }),
    // The same draw of the tiny tie-breaking noise as Expert's own call below, so the rules' move shown is the one the bot plays.
    rules: (m) => { const s = crExplain(m); const pick = crHabit(m, 'normal', rng(1)); return { pick, why: s.find((x) => x.i === pick)?.why ?? s[0].why, scores: s } },
    think: (m, level) => thinkWith(crChoice, m, level),
  },
  horobeat: {
    make: (setup) => new HBMatch(setup),
    turn: (m) => `Round ${m.s.round}, ${m.s.phase} phase${m.s.line >= 0 ? `, line ${m.s.line + 1}` : ''}`,
    describe: (m, me) => [me, 1 - me].map((p) => {
      const P = m.P(p)
      const n = (u: number) => m.name(u)
      const lines = [0, 1, 2, 3, 4].map((l) => { const t = m.top(p, l); return t == null ? `${l + 1}: empty` : `${l + 1}: ${n(t)} ${m.power(p, l)}${m.isDown(p, l) ? ' (down)' : ''}` })
      return {
        title: `${who(me, p)}: ${P.hearts.length} Hearts, Ena ${m.unused(p)} unused of ${P.ena.length}, ${P.deck.length} cards in deck`,
        lines: [`Lines: ${lines.join(' | ')}`, `Hand (${P.hand.length}): ${P.hand.map(n).join(', ') || 'none'}`, `Ena: ${P.ena.map((e: Any) => n(e.uid) + (e.used ? ' (used)' : '')).join(', ') || 'none'}`, `Graveyard: ${P.grave.length} cards`],
      }
    }),
    rules: (m) => hbExplain(m),
    think: (m, level) => thinkWith(hbChoice, m, level),
  },
  haikyu: {
    make: (setup) => new HQ(setup),
    turn: (m) => `Set ${m.s.setNo ?? ''}, sets ${m.s.sets.join(':')}, ${m.s.phase} phase${m.s.mode ? ` (${m.s.mode})` : ''}`,
    describe: (m, me) => [me, 1 - me].map((p) => {
      const P = m.P(p)
      const ch = (u: number) => { const d = m.def(u); return m.isChar(u) ? `${m.name(u)} (S${d.sv ?? '-'} B${d.bl ?? '-'} R${d.rc ?? '-'} St${d.st ?? '-'} A${d.at ?? '-'})` : `${m.name(u)} (Event)` }
      // The last card of an area is the one on top; the ones under it are shown as a count.
      const area = (a: string) => { const l = P[a] as number[]; return l.length ? m.name(l[l.length - 1]) + (l.length > 1 ? ` (+${l.length - 1} under)` : '') : '-' }
      return {
        title: `${who(me, p)}: ${P.score.length} Score cards, ${P.deck.length} cards in deck, Offense Point ${m.s.off[p] ?? '-'}`,
        lines: [`Court: serve ${area('serve')} | block ${area('center')} ${area('sides')} | receive ${area('receive')} | set ${area('set')} | attack ${area('attack')}`, `Hand (${P.hand.length}): ${P.hand.map(ch).join(', ') || 'none'}`, `Event area: ${(P.event as number[]).map((u) => m.name(u)).join(', ') || 'none'} | Drop: ${P.drop.length} cards`],
      }
    }),
    rules: (m) => hqExplain(m),
    think: (m, level) => thinkWith(hqChoice, m, level),
  },
}

/** Every choice in a recorded game, with the position's question and the rules' quick pick, found in one replay. */
export type Step = { i: number; p: number; kind: string; text: string; opts: string[]; answer: number; rules: number }
export function steps(game: GameId, rec: { match: Any }): { list: Step[]; stoppedAt: number | null } {
  const A = ADAPTERS[game]
  const m = A.make(rec.match.setup)
  const list: Step[] = []
  const answers: number[] = rec.match.answers
  for (let i = 0; i < answers.length; i++) {
    const q = m.req
    if (!q || answers[i] < 0 || answers[i] >= q.opts.length) return { list, stoppedAt: i }
    if (q.opts.length > 1 && q.kind !== 'pay') {
      let r = -1
      try { r = A.rules(m).pick } catch { r = -1 }
      list.push({ i, p: q.p, kind: q.kind, text: q.text, opts: q.opts.map((_: Any, j: number) => label(m, j)), answer: answers[i], rules: r })
    }
    try { m.answer(answers[i]) } catch { return { list, stoppedAt: i } }
  }
  return { list, stoppedAt: null }
}
/** The position just before choice number `i`. */
export function positionAt(game: GameId, rec: { match: Any }, i: number) {
  const m = ADAPTERS[game].make(rec.match.setup)
  for (const a of rec.match.answers.slice(0, i)) m.answer(a)
  return m
}

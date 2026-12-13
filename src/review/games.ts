// The review page's view of each game: replay a recorded game, describe a position with every card open,
// and ask the bot for its move and its reasons (the rule that decided it, and what Expert's sample games found).
import { Match as CRMatch } from '../sim/cr/engine'
import { cpuChoice as crChoice, explainChoice as crExplain, habit as crHabit, deckPlan as crPlan } from '../sim/cr/ai'
import { Match as HBMatch } from '../sim/engine'
import { cpuChoice as hbChoice, explainHabit as hbExplain } from '../sim/ai'
import { HQ } from '../sim/hq/engine'
import { cpuChoice as hqChoice, explainHabit as hqExplain } from '../sim/hq/ai'
import { EFFORT as HBE, type Effort } from '../sim/search'
import { EFFORT as HQE } from '../sim/hq/search'
import { EFFORT as CRE } from '../sim/cr/search'
import { rng, type Level } from '../sim/shared'

export type GameId = 'cookierun' | 'haikyu' | 'horobeat'
export const GAME_NAMES: Record<GameId, string> = { cookierun: 'CookieRun: Braverse', haikyu: 'Haikyu!! VOBACA!! BREAK', horobeat: 'HORO-BEAT' }
/** One card drawn on the review board: its picture, its name (shown on hover) and a short badge (HP, power, rested). */
export type CardPic = { src: string; name: string; badge?: string; dim?: boolean }
/** A zone of the board: a label and its cards, or just a line of text. */
export type Zone = { label: string; cards?: CardPic[]; text?: string; big?: boolean }
export type Section = { title: string; zones: Zone[] }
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

/** Each game thinks with its own budgets (its own search.ts). */
function thinkWith(choose: Any, m: Any, level: Level, EFFORT: Partial<Record<Level, Effort>>): Thinking {
  const stats = { total: [] as number[], runs: [] as number[] }
  const pick = choose(m, level, rng(1), { ...EFFORT[level]!, ms: Math.max(EFFORT[level]!.ms, 1500), stats })
  const out = stats.runs.map((n, i) => ({ i, win: n ? stats.total[i] / n : 0, games: n })).filter((x) => x.games > 0).sort((a, b) => b.win - a.win)
  return { pick, stats: out }
}

const who = (me: number, p: number) => (p === me ? 'You' : 'CPU')
const crPic = (m: Any, uid: number) => `https://cookierunbraverse.com/data/en_storage/${m.def(uid).pic}.webp`
const hbPic = (m: Any, uid: number) => { const d = m.def(uid); return `/cards/horobeat/en/${m.s.cards[uid]}.webp${d?.v ? `?v=${d.v}` : ''}` }
const hqPic = (m: Any, uid: number) => { const d = m.def(uid); return `/cards/haikyu/${d?.en ? 'en' : 'jp'}/${m.s.cards[uid]}.webp${d?.v ? `?v=${d.v}` : ''}` }
/** The picture of an option's card, if it has one. */
export function optionPic(game: GameId, m: Any, i: number): string | null {
  const o = m.req?.opts[i]
  if (!o || o.uid == null) return null
  return game === 'cookierun' ? crPic(m, o.uid) : game === 'horobeat' ? hbPic(m, o.uid) : hqPic(m, o.uid)
}

export const ADAPTERS: Record<GameId, Adapter> = {
  cookierun: {
    make: (setup) => new CRMatch(setup),
    turn: (m) => `Turn ${m.s.turn}, ${m.s.active === 0 ? 'first' : 'second'} player's turn`,
    describe: (m, me) => [me, 1 - me].map((p) => {
      const P = m.P(p)
      const c = (u: number, badge?: string, dim?: boolean): CardPic => ({ src: crPic(m, u), name: m.def(u).name, badge, dim })
      return {
        title: `${who(me, p)}: break area LV.${m.breakLv(p)}, deck ${P.deck.length}, trash ${P.trash.length}, ${m.active(p).length} active support`,
        zones: [
          { label: 'Battle', big: true, cards: m.cookies(p).map((k: Any) => c(k.uid, `${k.hp.length}/${m.def(k.uid).hp} HP${k.rested ? ' rested' : ''}`, k.rested)) },
          { label: `Support ${P.support.length}`, cards: [...(P.stage ? [c(P.stage.uid, `stage${P.stage.rested ? ' rested' : ''}`, P.stage.rested)] : []), ...P.support.map((x: Any) => c(x.uid, x.rested ? 'rested' : undefined, x.rested))] },
          { label: `Hand ${P.hand.length}`, cards: P.hand.map((u: number) => c(u)) },
          ...(P.brk.length ? [{ label: `Break LV.${m.breakLv(p)}`, cards: P.brk.map((u: number) => c(u)) }] : []),
        ],
      }
    }),
    rules: (m) => { const s = crExplain(m); const pick = crHabit(m, 'normal', rng(1)); return { pick, why: s.find((x) => x.i === pick)?.why ?? s[0].why, scores: s } },
    think: (m, level) => thinkWith(crChoice, m, level, CRE),
  },
  horobeat: {
    make: (setup) => new HBMatch(setup),
    turn: (m) => `Round ${m.s.round}, ${m.s.phase} phase${m.s.line >= 0 ? `, line ${m.s.line + 1}` : ''}`,
    describe: (m, me) => [me, 1 - me].map((p) => {
      const P = m.P(p)
      const c = (u: number, badge?: string, dim?: boolean): CardPic => ({ src: hbPic(m, u), name: m.name(u), badge, dim })
      const lines = [0, 1, 2, 3, 4].map((l) => { const t = m.top(p, l); return t == null ? null : c(t, `L${l + 1} ${m.power(p, l) / 1000}k${m.isDown(p, l) ? ' down' : ''}`, m.isDown(p, l)) }).filter(Boolean) as CardPic[]
      return {
        title: `${who(me, p)}: ${P.hearts.length} Hearts, Ena ${m.unused(p)} unused of ${P.ena.length}, deck ${P.deck.length}, graveyard ${P.grave.length}`,
        zones: [
          { label: 'Lines', big: true, cards: lines },
          { label: `Hand ${P.hand.length}`, cards: P.hand.map((u: number) => c(u)) },
          { label: `Ena ${P.ena.length}`, cards: P.ena.map((e: Any) => c(e.uid, e.used ? 'used' : undefined, e.used)) },
        ],
      }
    }),
    rules: (m) => hbExplain(m),
    think: (m, level) => thinkWith(hbChoice, m, level, HBE),
  },
  haikyu: {
    make: (setup) => new HQ(setup),
    turn: (m) => `Set ${m.s.setNo ?? ''}, sets ${m.s.sets.join(':')}, ${m.s.phase} phase${m.s.mode ? ` (${m.s.mode})` : ''}`,
    describe: (m, me) => [me, 1 - me].map((p) => {
      const P = m.P(p)
      const c = (u: number, badge?: string): CardPic => { const d = m.def(u); return { src: hqPic(m, u), name: m.isChar(u) ? `${m.name(u)} (Serve ${d.sv ?? '-'}, Block ${d.bl ?? '-'}, Receive ${d.rc ?? '-'}, Set ${d.st ?? '-'}, Attack ${d.at ?? '-'})` : `${m.name(u)} (Event)`, badge } }
      // The last card of an area is the one on top; the ones under it are shown as a count.
      const court = (['serve', 'center', 'sides', 'receive', 'set', 'attack'] as const).flatMap((a) => { const l = P[a] as number[]; return l.length ? [c(l[l.length - 1], `${a}${l.length > 1 ? ` +${l.length - 1}` : ''}`)] : [] })
      return {
        title: `${who(me, p)}: ${P.score.length} Score cards, deck ${P.deck.length}, drop ${P.drop.length}, Offense Point ${m.s.off[p] ?? '-'}`,
        zones: [
          { label: 'Court', big: true, cards: court },
          { label: `Hand ${P.hand.length}`, cards: P.hand.map((u: number) => c(u, m.isChar(u) ? `R${m.def(u).rc ?? '-'} A${m.def(u).at ?? '-'}` : 'Event')) },
          { label: `Events ${P.event.length}`, cards: (P.event as number[]).map((u) => c(u)) },
        ],
      }
    }),
    rules: (m) => hqExplain(m),
    think: (m, level) => thinkWith(hqChoice, m, level, HQE),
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

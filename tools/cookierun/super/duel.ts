// Games between two thinking players, both seats of every matchup.
//   node duel.mjs part parts from to A B set out.jsonl
// A and B: live (the bot on the site, 10 s a turn), fast:net.bin (the fast player), or net.bin;walks=800 / net.bin;sec=10 (the super bot), with any knob of think.ts too (wide=1.4).
import { appendFileSync, existsSync, readFileSync } from 'node:fs'
import { Match, type Side } from '../../../src/sim/cr/engine.js'
import { Net, unpack } from '../../../src/sim/cr/super/net.js'
import { KNOBS, Thinker } from '../../../src/sim/cr/super/think.js'
import { Player } from '../../../src/sim/cr/super/player.js'
import { ECO, REAL_KEPT, REAL_LEARN, grow, rng, TEST_AT } from './decks.js'

const [part, parts, from, to] = process.argv.slice(2, 6).map(Number), [A, B, set, out] = process.argv.slice(6)
const LIVE = process.env.LIVE || '/home/user/work/w/live.mjs'
const live = A === 'live' || B === 'live' ? await import(LIVE) : null
type Seat = (m: Match, rnd: () => number) => number
const nets = new Map<string, Net>()
const net = (f: string) => { let n = nets.get(f); if (!n) { const vocab = JSON.parse(readFileSync(f.replace(/[^/]*$/, 'vocab.json'), 'utf8')); n = new Net(unpack(vocab, new Float32Array(new Uint8Array(readFileSync(f)).buffer))); nets.set(f, n) } return n }
const seat = (w: string): Seat => {
  if (w === 'live') return (m, r) => live.cpuChoice(m, 'expert', r)
  if (w.startsWith('fast:')) { const n = net(w.slice(5)); return (m, r) => n.pick(m, r, 0.3) }
  const [f, ...kv] = w.split(';'), o: any = { ...KNOBS }
  let walks = 0, sec = 0
  for (const x of kv) { const [k, v] = x.split('='); if (k === 'walks') walks = +v; else if (k === 'sec') sec = +v; else o[k] = +v }
  if (walks) { const t = new Thinker(net(f), o); return (m) => t.think(m, 1e9, walks) }
  const pl = new Player(net(f), sec * 1000, o)
  return (m) => pl.choose(m)
}
const P = [seat(A), seat(B)]
const done = new Set(out && existsSync(out) ? readFileSync(out, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).s) : [])
const L = set === 'eco' ? ECO : set === 'kept' ? REAL_KEPT : set === 'real' ? REAL_LEARN : null
/** Decks it never practised with: a real one, or one grown around a card it never met. */
const other = (g: number) => g % 5 < 2 ? REAL_KEPT[Math.floor(rng(g * 31 + 5)() * REAL_KEPT.length)] : grow(TEST_AT + g)
let w = 0, n = 0
const T0 = performance.now(), LIMIT = Number(process.env.SECS || 1e9) * 1000
for (let s = from; s < to; s++) {
  if (s % parts !== part || done.has(s)) continue
  if (performance.now() - T0 > LIMIT) break
  const g = s >> 1, me = (s & 1) as Side
  const q = rng(g * 977 + 13), x = set === 'other' ? other(g) : L ? L[g % L.length] : grow(Math.floor(q() * 3000)), y = set === 'other' ? other(g + 7001) : L ? L[(g * 3 + 1 + Math.floor(g / L.length)) % L.length] : grow(Math.floor(q() * 3000))
  const m = new (Match as any)({ seed: 53000 + g, decks: [x.ids, y.ids], extras: [x.extra, y.extra], names: ['0', '1'], manualPay: [true, true] }) as Match
  const r = [rng(s), rng(s + 1)], T = new Map<string, number>()
  while (m.req && m.answers.length < 3000) {
    const who = m.req.p === me ? 0 : 1, t = performance.now(), i = P[who](m, r[who]), k = `${m.s.turn}|${who}`
    T.set(k, (T.get(k) || 0) + performance.now() - t)
    m.answer(i)
  }
  const sp = (v: number) => { const a = [...T].filter(([k]) => k.endsWith(`|${v}`)).map(([, t]) => Math.round(t)).sort((a, b) => a - b); return [a[a.length >> 1], a[a.length - 1]] }
  const win = m.s.winner == null ? 0.5 : m.s.winner === me ? 1 : 0
  w += win; n++
  if (out) appendFileSync(out, JSON.stringify({ s, w: win, a: x.name, b: y.name, mine: me ? y.name : x.name, turns: m.s.turn, ta: sp(0), tb: sp(1), setup: m.setup, answers: m.answers, me }) + '\n')
}
console.log(JSON.stringify({ w, n, sec: Math.round((performance.now() - T0) / 1000) }))

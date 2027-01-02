// Plays the super bot's practice games and writes down every choice for learn.py. Stays open and takes one order a line:
//   {"do":"play","w":net,"foe":[nets],"games":n,"seed":s,"out":file,"heat":1,"eco":0.1,"real":0.3}
//   {"do":"arena","a":net|"habit","b":net|"habit","games":n,"seed":s,"set":"eco"|"own"|"real"|"kept","heat":0.3}
import { createInterface } from 'node:readline'
import { readFileSync, writeFileSync } from 'node:fs'
import { Match, type Side } from '../../../src/sim/cr/engine.js'
import * as AI from '../../../src/sim/cr/ai.js'
import { Net, draw, unpack, SCALARS } from '../../../src/sim/cr/super/net.js'
import { KNOBS, Thinker } from '../../../src/sim/cr/super/think.js'
import { ECO, REAL_KEPT, REAL_LEARN, grow, rng, type Deck, RARE_AT, changed } from './decks.js'

const nets = new Map<string, Net>()
const load = (f: string) => {
  let n = nets.get(f)
  if (!n) { const b = readFileSync(f), vocab = JSON.parse(readFileSync(f.replace(/[^/]*$/, 'vocab.json'), 'utf8')); n = new Net(unpack(vocab, new Float32Array(new Uint8Array(b).buffer))); nets.set(f, n); if (nets.size > 12) nets.delete(nets.keys().next().value!) }
  return n
}
const grown = new Map<number, Deck>()
const own = (k: number) => { let d = grown.get(k); if (!d) { d = grow(k); grown.set(k, d); if (grown.size > 4000) grown.delete(grown.keys().next().value!) } return d }
const start = (seed: number, x: Deck, y: Deck) => new (Match as any)({ seed, decks: [x.ids, y.ids], extras: [x.extra, y.extra], names: ['0', '1'], manualPay: [true, true] }, false) as Match

class Grow<T extends Float32Array | Int32Array> {
  n = 0
  constructor(public a: T) {}
  room(k: number) { if (this.n + k > this.a.length) { const b = new (this.a.constructor as any)(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b } }
  push(v: number) { this.room(1); this.a[this.n++] = v }
  all(src: T, k: number) { this.room(k); this.a.set(src.subarray(0, k) as any, this.n); this.n += k }
}
type Row = { v: number; lp: number; p: Side; at: number }

function play(o: any) {
  const me = load(o.w), rnd = rng(o.seed)
  const F = () => new Grow(new Float32Array(1 << 16)), I = () => new Grow(new Int32Array(1 << 16))
  const z = I(), zw = F(), zn = I(), sc = F(), on = I(), rn = I(), ri = I(), rw = F(), cn = I(), cr = I(), cc = I(), pick = I(), lp = F(), adv = F(), ret = F(), val = F()
  let games = 0, wins = 0, foeGames = 0, turns = 0, lost = 0
  for (let g = 0; g < o.games; g++) {
    const q = rng(o.seed * 100003 + g)
    const deck = (): Deck => { const t = q(); return t < o.eco ? ECO[Math.floor(q() * ECO.length)] : t < o.eco + o.real && REAL_LEARN.length ? REAL_LEARN[Math.floor(q() * REAL_LEARN.length)] : q() < 0.3 ? changed(Math.floor(q() * 3000)) : own(q() < 0.2 ? RARE_AT + Math.floor(q() * 600) : Math.floor(q() * (o.pool || 3000))) }
    const foe = o.foe?.length && q() < 0.25 ? load(o.foe[Math.floor(q() * o.foe.length)]) : null, seat = (q() < 0.5 ? 0 : 1) as Side
    const keep = { z: z.n, zn: zn.n, sc: sc.n, on: on.n, rn: rn.n, ri: ri.n, cn: cn.n, cr: cr.n }
    const rows: Row[] = []
    try {
      const m = start(Math.floor(q() * 2 ** 31), deck(), deck())
      while (m.req && m.answers.length < 900) {
        const r = m.req
        if (r.opts.length < 2) { m.answer(0); continue }
        const net = foe && r.p !== seat ? foe : me
        const L = net.marks(m), a = draw(L, q, 1)
        if (net === me) {
          let top = -1e9, sum = 0
          for (const x of L) if (x > top) top = x
          for (const x of L) sum += Math.exp(x - top)
          const B = me.board
          z.all(B.z, B.n); zw.all(B.w, B.n); zn.push(B.n); sc.all(B.s, SCALARS); on.push(L.length)
          for (let i = 0; i < L.length; i++) { const C = me.choices[i]; rn.push(C.n); ri.all(C.r, C.n); rw.all(C.w, C.n); cn.push(C.k); cr.all(C.role, C.k); cc.all(C.card, C.k) }
          rows.push({ v: me.chance(), lp: L[a] - top - Math.log(sum), p: r.p, at: a })
        }
        m.answer(a)
      }
      // Going round and round with a free skill is no way to play: whoever's turn it is when a game gets that long has lost it.
      const won = m.s.winner ?? ((1 - m.s.active) as Side)
      if (m.s.winner == null) lost++
      games++; turns += m.s.turn
      if (foe) { foeGames++; if (won === seat) wins++ }
      // How much better than expected each choice turned out: part the next readings, part the end of the game.
      const A = new Float32Array(rows.length), last: [number, number] = [-1, -1], run: [number, number] = [0, 0]
      for (let i = rows.length - 1; i >= 0; i--) {
        const x = rows[i], p = x.p, nv = last[p] < 0 ? (won === p ? 1 : 0) : rows[last[p]].v
        run[p] = nv - x.v + (last[p] < 0 ? 0 : 0.95 * run[p]); A[i] = run[p]; last[p] = i
      }
      rows.forEach((x, i) => { pick.push(x.at); lp.push(x.lp); adv.push(A[i]); ret.push(x.v + A[i]); val.push(won === x.p ? 1 : 0) })
    } catch (e) {
      lost++
      if (lost < 3 && (e as Error).message !== 'long') console.error((e as Error).stack?.slice(0, 400))
      z.n = zw.n = keep.z; zn.n = keep.zn; sc.n = keep.sc; on.n = keep.on; rn.n = keep.rn; ri.n = rw.n = keep.ri; cn.n = keep.cn; cr.n = cc.n = keep.cr
    }
  }
  const parts: [string, Grow<any>][] = [['z', z], ['zw', zw], ['zn', zn], ['sc', sc], ['on', on], ['rn', rn], ['ri', ri], ['rw', rw], ['cn', cn], ['cr', cr], ['cc', cc], ['pick', pick], ['lp', lp], ['adv', adv], ['ret', ret], ['win', val]]
  writeFileSync(o.out, Buffer.concat(parts.map(([, x]) => Buffer.from(x.a.buffer, 0, x.n * 4))))
  return { games, wins, foeGames, turns, lost, parts: parts.map(([k, x]) => [k, x.n, x.a instanceof Float32Array ? 'f' : 'i']) }
}

/** Games in which every choice is thought through first (think.ts). What is written down is how often each choice was looked at: that is what the fast player should have thought of by itself.
 * {"do":"deep","w":net,"secs":60,"walks":160,"full":640,"share":0.3,"seed":s,"out":file,"eco":0,"real":0.3,"from":[{setup,answers}]} `from`: also study the choices of these games. */
function deep(o: any) {
  const net = load(o.w), t = new Thinker(net, { ...KNOBS, ...(o.knobs || {}) }), F = () => new Grow(new Float32Array(1 << 16)), I = () => new Grow(new Int32Array(1 << 16))
  const z = I(), zw = F(), zn = I(), sc = F(), on = I(), rn = I(), ri = I(), rw = F(), cn = I(), cr = I(), cc = I(), pi = F(), q = F(), val = F()
  const stop = Date.now() + o.secs * 1000
  let games = 0, n = 0, moved = 0, i0 = o.at || 0
  const note = (m: Match, rows: { p: Side }[]) => {
    const r = t.root!, L = net.marks(m), B = net.board
    z.all(B.z, B.n); zw.all(B.w, B.n); zn.push(B.n); sc.all(B.s, SCALARS); on.push(L.length)
    for (let i = 0; i < L.length; i++) { const C = net.choices[i]; rn.push(C.n); ri.all(C.r, C.n); rw.all(C.w, C.n); cn.push(C.k); cr.all(C.role, C.k); cc.all(C.card, C.k) }
    const b = t.best()
    if (r.sure >= 0) for (let i = 0; i < L.length; i++) pi.push(i === b ? 1 : 0)
    else { let s = 0; for (const v of r.N) s += v; for (const v of r.N) pi.push(v / s) }
    let top = 0; for (let i = 1; i < L.length; i++) if (L[i] > L[top]) top = i
    if (top !== b) moved++
    q.push(t.hope()); rows.push({ p: r.p }); n++
  }
  const shake = (rnd: () => number) => { // a little chance for every choice, so new ideas are tried too
    const r = t.root!, k = r.P.length, e = Array.from({ length: k }, () => Math.pow(rnd(), k / 4) + 1e-9), s = e.reduce((a, b) => a + b, 0)
    for (let i = 0; i < k; i++) r.P[i] = 0.8 * r.P[i] + 0.2 * (e[i] / s)
  }
  for (let g = 0; Date.now() < stop; g++) {
    const rnd = rng(o.seed * 100003 + g), rows: { p: Side }[] = []
    const study = o.from?.length ? o.from[(i0 + g) % o.from.length] : null
    if (o.from?.length && g >= o.from.length) break
    const deck = (): Deck => { const t = rnd(); return t < o.eco ? ECO[Math.floor(rnd() * ECO.length)] : t < o.eco + o.real && REAL_LEARN.length ? REAL_LEARN[Math.floor(rnd() * REAL_LEARN.length)] : rnd() < 0.3 ? changed(Math.floor(rnd() * 30000)) : own(rnd() < 0.2 ? RARE_AT + Math.floor(rnd() * 600) : Math.floor(rnd() * 30000)) }
    const m = study ? (new (Match as any)(study.setup, false) as Match) : start(Math.floor(rnd() * 2 ** 31), deck(), deck())
    while (m.req && m.answers.length < 1600) {
      if (m.req.opts.length < 2) { m.answer(0); continue }
      const big = !!study || rnd() < o.share
      t.seat(m)
      if (big && !study) shake(rnd)
      const a = t.think(m, 1e9, big ? o.full : o.walks)
      if (big) note(m, rows)
      if (study) { m.answer(study.answers[m.answers.length]); continue }
      // Early choices are varied, so the games do not all go the same way.
      const N = [...t.root!.N]; let c = a
      if (t.root!.sure < 0 && rnd() < (m.s.turn < 8 ? 0.5 : 0.15)) { let x = rnd() * N.reduce((p, v) => p + v, 0); for (c = 0; c < N.length - 1; c++) { x -= N[c]; if (x <= 0) break } }
      m.answer(c)
    }
    games++
    for (const r of rows) val.push(m.s.winner === r.p ? 1 : m.s.winner == null ? 0.5 : 0)
  }
  const parts: [string, Grow<any>][] = [['z', z], ['zw', zw], ['zn', zn], ['sc', sc], ['on', on], ['rn', rn], ['ri', ri], ['rw', rw], ['cn', cn], ['cr', cr], ['cc', cc], ['pi', pi], ['q', q], ['win', val]]
  writeFileSync(o.out, Buffer.concat(parts.map(([, x]) => Buffer.from(x.a.buffer, 0, x.n * 4))))
  return { games, n, moved, walks: t.walks, parts: parts.map(([k, x]) => [k, x.n, x.a instanceof Float32Array ? 'f' : 'i']) }
}

function arena(o: any) {
  const side = (w: string) => (w === 'habit' ? null : load(w)), N = [side(o.a), side(o.b)]
  let w = 0, n = 0, turns = 0
  for (let g = o.seed; g < o.seed + o.games; g++) {
    const q0 = rng(g * 31 + 5), L = o.set === 'eco' ? ECO : o.set === 'kept' ? REAL_KEPT : o.set === 'real' ? REAL_LEARN : null
    const d = () => (L ? L[Math.floor(q0() * L.length)] : own(Math.floor(q0() * 3000))), x = d(), y = d()
    for (const s of [0, 1]) {
      const q = rng(g * 2 + s), m = start(700000 + g, x, y)
      while (m.req && m.answers.length < 1600) { const P = N[m.req.p === s ? 0 : 1]; m.answer(m.req.opts.length < 2 ? 0 : P ? P.pick(m, q, o.heat ?? 0.3) : AI.habit(m as any, 'normal', q)) }
      if (m.s.winner != null) { n++; turns += m.s.turn; if (m.s.winner === s) w++ }
    }
  }
  return { w, n, turns }
}
const rl = createInterface({ input: process.stdin })
rl.on('line', (line) => {
  const o = JSON.parse(line), t = performance.now()
  let r: any
  try { r = o.do === 'play' ? play(o) : o.do === 'deep' ? deep(o) : arena(o) } catch (e) { r = { error: String((e as Error).stack) } }
  process.stdout.write(JSON.stringify({ ...r, ms: Math.round(performance.now() - t) }) + '\n')
})
rl.on('close', () => process.exit(0))

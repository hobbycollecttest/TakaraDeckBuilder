// Online play check for CookieRun and Marvel (Jeff 2026-12-19). Plays whole matches the way the server runs them,
// with both players choosing at random, and after each choice builds what each player is sent. It checks that
//   - no hidden card is ever sent (the other hand, both decks, face-down HP and face-down BASE cards),
//   - the copy in the player's browser can answer everything the table asks of it.
// Run: npx tsx scripts/online-test.ts [matches per game]
import { SHADOW_GAMES, runSteps, type ShadowEngine } from '../lib/online-games'
import { STARTERS } from '../src/sim/cr/decks'
import { PRACTICE } from '../src/sim/mhr/decks'
import { ShadowRemote, type ShadowPayload } from '../src/play/shadow-remote'
import { crRefresh, crShadow } from '../src/play/cr/online'
import { mhrRefresh, mhrShadow } from '../src/play/mhr/online'
import type { Match as CR, State as CRState } from '../src/sim/cr/engine'
import type { MHR, State as MState } from '../src/sim/mhr/engine'

type Side = 0 | 1
import { DEFS as CR_DEFS } from '../src/sim/cr/engine'
import { DEFS as M_DEFS } from '../src/sim/mhr/engine'
const nameOf = (game: string, id: string) => (game === 'cookierun' ? CR_DEFS.get(id)?.name : M_DEFS.get(id)?.name) || '???'
const N = Number(process.argv[2] || 6)
let problems = 0
const fail = (msg: string) => { problems++; if (problems < 40) console.log('  PROBLEM', msg) }

function payload(game: string, answers: number[], seed: number, decks: [unknown, unknown], side: Side, from: number): ShadowPayload {
  const G = SHADOW_GAMES[game]
  const names: [string, string] = ['Ann', 'Ben']
  const m = G.start(seed, decks, names)
  for (let i = 0; i < from; i++) m.answer(answers[i])
  m.record = true
  for (let i = from; i < answers.length; i++) m.answer(answers[i])
  const pack = G.pack(m, side, 0)
  const phase = m.s.phase
  return {
    rev: answers.length, status: phase === 'over' ? 'over' : 'playing', code: 'TEST1', game, side, names, n: answers.length,
    ...pack, req: m.req && m.req.p === side ? m.req : null, turn: m.req ? m.req.p : null, log: m.log, phase, winner: m.s.winner, reason: m.s.reason,
  } as unknown as ShadowPayload
}

/** Cards the player must not be sent, from the full match. */
function hiddenCR(s: CRState, me: Side, shown: Set<number>) {
  const out: number[] = []
  s.ps.forEach((P, p) => {
    out.push(...P.deck)
    if (p !== me) out.push(...P.hand, ...P.extra)
    for (const k of P.battle) if (k) for (const h of k.hp) if (!h.up) out.push(h.uid)
  })
  return out.filter((u) => !shown.has(u))
}
function hiddenM(s: MState, me: Side, shown: Set<number>) {
  const out: number[] = []
  s.ps.forEach((P, p) => {
    out.push(...P.deck)
    if (p !== me) { out.push(...P.hand); for (const u of P.base) if (s.cs[u].down) out.push(u) }
  })
  return out.filter((u) => !shown.has(u))
}
const shownBy = (req: ShadowEngine['req'], me: Side) => {
  const out = new Set<number>()
  if (req && req.p === me) { req.show?.forEach((u) => out.add(u)); for (const o of req.opts) { if (o.uid != null) out.add(o.uid); if (o.target != null) out.add(o.target); o.uids?.forEach((u) => out.add(u)) } }
  return out
}

function probeCR(m: CR, me: Side) {
  const foe = (1 - me) as Side
  m.P(0); m.P(1); m.active(me); m.breakLv(me); m.breakLv(foe)
  for (const p of [0, 1] as Side[]) {
    const P = m.P(p)
    for (const k of P.battle) {
      if (!k) continue
      m.find(k.uid); m.rl(k.uid); m.lvOf(k.uid)
      const atks = (m.rl(k.uid) as { attacks?: unknown[] }).attacks ?? []
      for (let a = 0; a < atks.length; a++) m.atkCosts(p, k.uid, a)
    }
    for (const v of P.support) m.letter(v.uid)
  }
  for (const u of m.P(me).hand) m.costWords(me, u)
  for (const o of m.req?.opts ?? []) if (o.t === 'attack' && o.uid != null && o.target != null) m.damage(o.uid, o.a!, o.target)
}
function probeM(m: MHR, me: Side) {
  m.view(); m.P(0); m.P(1); m.nm(0)
  for (const p of [0, 1] as Side[]) for (const u of [...m.P(p).base, ...Object.values(m.P(p).zone)]) if (u != null) { m.lv(u); m.own(u) }
  void me
}

function decksFor(game: string): [unknown, unknown][] {
  if (game === 'cookierun') {
    const ok = STARTERS.filter((s) => !s.error)
    return ok.map((a, i) => [{ ids: a.ids, extra: a.extra }, { ids: ok[(i + 3) % ok.length].ids, extra: ok[(i + 3) % ok.length].extra }])
  }
  return PRACTICE.map((a, i) => [a.ids, PRACTICE[(i + 2) % PRACTICE.length].ids])
}

for (const game of ['cookierun', 'marvel']) {
  const G = SHADOW_GAMES[game]
  const pairs = decksFor(game)
  let finished = 0
  let moves = 0
  const t0 = Date.now()
  for (let k = 0; k < N; k++) {
    const [a, b] = pairs[k % pairs.length]
    const decks: [unknown, unknown] = [G.cleanDeck(a), G.cleanDeck(b)]
    if (!decks[0] || !decks[1]) { fail(`${game}: a starter deck was refused`); continue }
    const seed = 1000 + k
    const answers: number[] = []
    const full = G.start(seed, decks, ['Ann', 'Ben'])
    const remotes: ShadowRemote<CR | MHR>[] = []
    const seen: [number, number] = [0, 0]
    for (const side of [0, 1] as Side[]) {
      const first = payload(game, answers, seed, decks, side, 0)
      remotes[side] = game === 'cookierun'
        ? new ShadowRemote<CR>(first, crShadow, crRefresh) as unknown as ShadowRemote<CR | MHR>
        : new ShadowRemote<MHR>(first, mhrShadow, mhrRefresh) as unknown as ShadowRemote<CR | MHR>
    }
    let guard = 0
    while (full.req && full.s.phase !== 'over' && guard++ < 3000) {
      const r = full.req
      // Now and then a pick of several is sent as steps, as the tables do.
      if (r.many && Math.random() < 0.5) {
        const pickT = game === 'cookierun' ? 'pick' : 'card'
        const uids = r.opts.filter((o) => o.t === pickT && o.uid != null).map((o) => o.uid!).slice(0, Math.max(r.many.min, 1))
        const done = runSteps(G, full, r.p, [...uids.map((uid) => ({ t: pickT, uid })), { t: game === 'cookierun' ? 'none' : 'no' }])
        if (!done.length) fail(`${game}: steps did nothing at ${r.kind}`)
        answers.push(...done)
      } else {
        const i = Math.floor(Math.random() * r.opts.length)
        full.answer(i)
        answers.push(i)
      }
      // Each player checks in now and then, like a real browser.
      for (const side of [0, 1] as Side[]) {
        if (Math.random() < 0.6 && full.s.phase !== 'over') continue
        const p = payload(game, answers, seed, decks, side, seen[side])
        const state = p.state as unknown as { cards: string[] }
        const shown = shownBy(full.req, side)
        const leak = game === 'cookierun' ? hiddenCR(full.s as unknown as CRState, side, shown) : hiddenM(full.s as unknown as MState, side, shown)
        // A card a step names out loud was shown to both players ("Ben reveals Sif from their HAND").
        const named = new Set(((p.events ?? []) as { uid?: number; target?: number; text?: string }[]).flatMap((e) => [e.uid, e.target].filter((u): u is number => u != null && !!e.text && e.text.includes(nameOf(game, full.s.cards[u])))))
        for (const u of leak) if (state.cards[u] && !named.has(u)) { const loc = game === 'marvel' ? JSON.stringify((full.s as unknown as MState).loc[u]) + ' down=' + (full.s as unknown as MState).cs[u].down + ' att=' + JSON.stringify((full.s as unknown as MState).cs[u].att) + ' host=' + (full.s as unknown as MState).cs[u].host : ''; const evHit = ((p.events ?? []) as { uid?: number; t: string; text: string }[]).filter((e) => e.uid === u).map((e) => e.t + ':' + e.text).join(' | '); fail(`${game} side ${side}: hidden card ${u} (${full.s.cards[u]}) was sent ${loc} ev=${evHit} from=${seen[side]}`); break }
        seen[side] = answers.length
        const rm = remotes[side]
        rm.apply(p)
        try { if (game === 'cookierun') probeCR(rm.m as CR, side); else probeM(rm.m as MHR, side) } catch (err) { fail(`${game} side ${side}: the browser copy broke: ${(err as Error).message}`) }
      }
    }
    moves += answers.length
    if (full.s.phase === 'over') finished++
    else fail(`${game}: match ${k} did not finish`)
  }
  console.log(`${game}: ${finished} of ${N} matches finished, ${moves} choices, ${((Date.now() - t0) / 1000).toFixed(1)}s`)
}
console.log(problems ? `${problems} problem(s) found.` : 'No problems found.')
process.exit(problems ? 1 : 0)

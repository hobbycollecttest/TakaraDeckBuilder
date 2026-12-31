// The board test (Jeff, 2026-12-30: practice games should not be whole games, "which boardstate at the end would be better", because one change drowns in everything else
// that happens in a game; he chose "boards plus some full games"). How a fix to the CookieRun bot is tested.
//
// From the same saved spot, with the same cards, the old Expert and the new Expert each play one turn (both seats: the turn itself, and the answers given on the other
// player's turn). Where they play the same there is nothing to compare. Where they differ, the old Expert plays on for both sides and the board is scored after the
// reply and after the next turn. The scorer is judge-net-grader.ts, NOT the judge Expert plays by: a bot must not mark its own work.
//
// Run: npx tsx tools/cookierun/board.ts --spots=800 --file=<replays.json> --live=<folder of the published version> [--new=<switches>]... [--seed=1] [--deals=2]
//      npx tsx tools/cookierun/board.ts --games=80 --live=... [--new=...]...       the small batch of full games, one seat new or old on the same deals
// Several --new are tested in one run on the same spots, and the old Expert's part is played only once. The whole fix and each piece of it alone, for example:
//      --new= --new=pieceB:0 --new=pieceA:0
// --live: a checkout of the published version (git worktree). Without it, old is this version with the switches of --old. Switches are names in W or DSW.
// --new=player:normal (or hard, blunder): a player known to be weaker, to check the test itself.
// --file: a JSON list of { id, old?, match: { setup, answers } } (all saved games: /mnt/project-files/cookierun-study/board-judge-2026-12-30/spots.json).
// Everything finished is kept in --cache (default: a folder in the system's temp folder). A run stops after --sec (default 540); the same command goes on where it stopped,
// and a verdict comes only when the planned number is done. So choose the length first. Use a new --seed for each new fix: a fix must not be fitted to the same spots.
// --slow: without the faster replay (board-core.ts) and without skipping what is the same as in the old Expert's game. Same results, for checking the test.
import { appendFileSync, existsSync, mkdirSync, readFileSync, readdirSync } from 'node:fs'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { JUDGE_NET as GRADER } from './judge-net-grader.js'
import { buildCore } from './board-core.js'
type Any = any // eslint-disable-line
const flags = (k: string) => process.argv.filter((a) => a.startsWith(`--${k}=`)).map((a) => a.slice(k.length + 3))
const flag = (k: string) => flags(k)[0]
const SLOW = process.argv.includes('--slow'), SEED = Number(flag('seed') ?? 1), DEALS = Number(flag('deals') ?? 2)
const EFFORT = { sims: 24, ms: 1e9, maxSteps: 400, turns: 2, turnSims: 24, turnMs: 1e9 }
const hash = (s: string) => createHash('sha1').update(s).digest('hex').slice(0, 12)
type Core = { E: Any; A: Any; S: Any; K: Any; expandDeck: Any }
type Player = (m: Any, g: () => number) => number
const parse = (s?: string) => (s ?? '').split(',').filter(Boolean).map((x) => x.split(':')) as [string, string][]
/** An Expert of one version with some switches set, put back after every choice. */
function player(t: Core, sw: [string, string][]): Player {
  const kind = sw.find(([k]) => k === 'player')?.[1], set = sw.filter(([k]) => k !== 'player')
  for (const [k] of set) if (!(k in t.A.W) && !(k in t.K.DSW)) throw new Error(`no switch called ${k}`)
  return (m, g) => {
    const was = set.map(([k, v]) => { const o = k in t.K.DSW ? t.K.DSW : t.A.W, w = o[k]; o[k] = Number(v); return () => { o[k] = w } })
    try {
      if (kind === 'normal') return t.A.habit(m, 'normal', g)
      if (kind === 'hard') return t.A.cpuChoice(m, 'hard', g, { sims: 8, ms: 1e9, maxSteps: 300, turns: 2 })
      if (kind === 'blunder' && m.req.opts.length > 1 && !['pay', 'draw'].includes(m.req.kind) && g() < 0.1) return Math.floor(g() * m.req.opts.length)
      return t.A.cpuChoice(m, 'expert', g, EFFORT)
    } finally { was.forEach((f) => f()) }
  }
}
/** The kept results: one file for the old Expert's part and one for each new version. */
const keep = (dir: string, key: string) => {
  const f = join(dir, `${key}.jsonl`)
  return existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter((l) => l.endsWith('}')).map((l) => JSON.parse(l) as Any) : []
}

async function worker(part: number, jobs: number) {
  const here: Core = await import(pathToFileURL(flag('core')!).href), old: Core = await import(pathToFileURL(flag('oldcore')!).href)
  const { rng } = here.S, trees = old === here ? [here] : [here, old]
  const OLD = player(old, parse(flag('old'))), NEW = flags('new').map((s) => player(here, parse(s)))
  const dir = flag('cache')!, baseKey = flag('basekey')!, keys = flags('key'), end = Date.now() + Number(flag('sec')) * 1000
  // Without the faster replay the bot's look ahead has to deal the same cards again itself.
  if (SLOW) for (const { E: { Match } } of trees) {
    const orig = Match.replay.bind(Match)
    const copier = Match.copier?.bind(Match)
    if (copier) Match.copier = (st: Any, a: number[], from: Any) => (st.__deal ? () => Match.replay(st, a) : copier(st, a, from))
    Match.replay = (st: Any, a: number[]) => { const x = st.__deal; if (!x || a.length < x.k) return orig(st, a); const m = orig(st, a.slice(0, x.k)); x.deal(m); for (const y of a.slice(x.k)) m.answer(y); return m }
  }
  const forget = () => trees.forEach((t) => t.S.forgetPlans())
  const say = (key: string, o: object) => console.log(JSON.stringify({ key, ...o }))
  const has = keys.map((k) => new Set(keep(dir, k).map((r) => r.n))), base = new Map(keep(dir, baseKey).map((r) => [r.b as string, r]))
  /** Each choice has its own dice, from the place in the match: what is skipped does not change the dice of what follows. */
  const dice = (s: number, m: Any) => rng(s + m.req.p * 13 + m.answers.length * 7919)
  /** Before the old Expert takes over in the middle of a turn, it thinks again through its choices of this turn so far, so it holds the plan it held in the full game. */
  const warm = (from: Any, seat: number, s: number) => {
    const T = from.s.turn, m = again(from, turnStart(from))
    here.E.Match.lend?.(from.answers, m.answers)
    while (m.answers.length < from.answers.length) { if (m.req.p === seat && m.s.turn === T) OLD(m, dice(s, m)); m.answer(from.answers[m.answers.length]) }
  }
  const starts = new WeakMap<object, number[]>()
  /** Number of answers given when the turn being played began (kept by `go`). */
  const turnStart = (m: Any) => starts.get(m)!.at(-1)!
  const go = (m: Any, a: number) => { const t = m.s.turn; m.answer(a); if (m.s.turn !== t) starts.get(m)!.push(m.answers.length) }
  const again = (m: Any, n: number) => here.E.Match.replay(m.setup, m.answers.slice(0, n))
  /** `P` in one seat along the old Expert's game. Until its first different choice, nobody else has to think. */
  const along = (m: Any, seat: number, P: Player, path: number[], s: number, done: (m: Any) => boolean) => {
    let split = -1, warmed = false
    while (!done(m)) {
      const n = m.answers.length
      let x: number
      if (m.req.p === seat) x = P(m, dice(s, m))
      else if (split < 0 && !SLOW) x = path[n]
      else { if (!SLOW && !warmed) { warmed = true; if (turnStart(m) <= split) warm(m, m.req.p, s) } x = OLD(m, dice(s, m)) }
      if (split < 0 && x !== path[n]) split = n
      go(m, x)
    }
    return split
  }

  if (flag('games')) {
    const D = new URL('../bot-lab/decks/cookierun/', import.meta.url)
    const DECKS = readdirSync(D).filter((f) => f.endsWith('.json')).map((f) => { const e = here.expandDeck(JSON.parse(readFileSync(new URL(f, D), 'utf8')).cards); if (e.error) throw new Error(`${f}: ${e.error}`); return e })
    for (let i = 0; i < Number(flag('games')) / 2; i++) {
      if (i % jobs !== part) continue
      const n = SEED * 1000 + i, a = DECKS[i % DECKS.length], b = DECKS[(i * 3 + SEED) % DECKS.length], done = (m: Any) => !m.req || m.answers.length >= 4000
      const begin = () => { forget(); const m = new here.E.Match({ seed: n, decks: [a.ids, b.ids], extras: [a.extra, b.extra], names: ['0', '1'], manualPay: [true, true] }); starts.set(m, [0]); return m }
      let row = base.get(`g${i}`)
      for (let v = 0; v < NEW.length; v++) for (const seat of [0, 1]) {
        if (has[v].has(i * 2 + seat)) continue
        if (Date.now() > end) return
        if (!row) { const m = begin(); while (!done(m)) go(m, OLD(m, dice(n, m))); row = { b: `g${i}`, a: m.answers, w: m.s.winner }; say(baseKey, row) }
        const m = begin(), split = along(m, seat, NEW[v], row.a, n, done)
        say(keys[v], { n: i * 2 + seat, old: row.w === seat ? 1 : 0, new: m.s.winner === seat ? 1 : 0, split })
      }
    }
    return
  }

  const lib = JSON.parse(readFileSync(flag('file')!, 'utf8')) as Any[], N = Number(flag('spots')), g0 = rng(SEED * 7717 + 1)
  const shuffle = (a: number[], g: () => number) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(g() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } }
  for (let i = 0; i < N; i++) {
    const r = lib[Math.floor(g0() * lib.length)], u = g0()
    if (i % jobs !== part || has.every((h) => h.has(i))) continue
    if (Date.now() > end) return
    const rows: Any[][] = NEW.map(() => [])
    try {
      for (const t of trees) t.E.OLD.askPaid = !!r.old
      const m0 = new here.E.Match({ ...r.match.setup }), begins: number[] = []
      let t = 0
      r.match.answers.forEach((a: number, k: number) => { if (!m0.req) return; if (m0.s.turn !== t && m0.s.turn >= 2) { t = m0.s.turn; begins.push(k) } m0.answer(a) })
      if (begins.length < 3) { keys.forEach((k, v) => { if (!has[v].has(i)) say(k, { n: i, id: r.id, rows: [] }) }); continue }
      const k = begins[Math.floor(u * (begins.length - 1))], prefix = r.match.answers.slice(0, k)
      const engines = trees.filter((x, j) => !j || SLOW || x.E.Match.id !== here.E.Match.id)
      const marks = SLOW ? [] : engines.map((x) => { const m = new x.E.Match({ ...r.match.setup }); for (const a of prefix) m.answer(a); return x.E.Match.mark(m.answers) })
      for (let d = 0; d < DEALS; d++) {
        const z = SEED * 1000 + d + 1, s = i * 104729 + d * 31 + 3
        const seeded = here.E.Match.seeded ?? rng
        const deal = (m: Any) => { const g = rng(z * 7919 + 5); shuffle(m.P(0).deck, g); shuffle(m.P(1).deck, g); m.rand = seeded(z * 31 + 17) }
        const begin = () => {
          forget()
          const st = { ...r.match.setup }
          if (SLOW) st.__deal = { k, deal }
          else engines.forEach((x, j) => x.E.Match.deal(st, marks[j], k, deal))
          const m = here.E.Match.replay(st, prefix)
          m.marks = true; starts.set(m, [k])
          return m
        }
        const b = begin(), T = b.s.turn, active = b.s.active, over = (m: Any) => !m.req || m.s.turn !== T || m.answers.length > k + 400
        let path = base.get(`${i}.${d}`)?.a as number[] | undefined
        if (!path) { while (!over(b)) go(b, OLD(b, dice(s, b))); path = b.answers.slice(k) as number[]; say(baseKey, { b: `${i}.${d}`, a: path }) }
        const oldTurn = [...prefix, ...path]
        /** The board after the reply and after the next turn, for both players, from a turn played by these answers. */
        const read = (answers: number[]) => {
          const id = `${i}.${d}|${answers.slice(k).join()}`
          let row = base.get(id)
          if (!row) {
            const m = begin(), out: number[][] = [[], []]
            for (const a of answers.slice(k)) go(m, a)
            for (let st = 0, t = m.s.turn; m.req && out[0].length < 2 && st < 900; st++) { go(m, OLD(m, dice(s + 77, m))); if (m.s.turn !== t) { t = m.s.turn; for (const p of [0, 1]) out[p].push(here.A.judge(m, p, GRADER)) } }
            for (const p of [0, 1]) while (out[p].length < 2) out[p].push(m.s.winner === p ? 1 : m.s.winner == null ? 0.5 : 0)
            row = { b: id, v: out }; base.set(id, row); say(baseKey, row)
          }
          return row.v as number[][]
        }
        for (let v = 0; v < NEW.length; v++) for (const defend of has[v].has(i) ? [] : [0, 1]) {
          const me = defend ? 1 - active : active, m = begin(), split = along(m, me, NEW[v], oldTurn, s, over)
          if (split < 0) { rows[v].push({ same: 1 }); continue }
          const said = (answers: number[]) => { const c = begin(), out: string[] = []; for (const y of answers.slice(k)) { if (!c.req || out.length >= 3) break; if (c.answers.length >= split && c.req.p === me && c.req.opts.length > 1 && c.req.kind !== 'pay') out.push(c.req.opts[y].label); c.answer(y) } return out.join(' > ') }
          const now = [...m.answers], ra = read(oldTurn)[me], rb = read(now)[me]
          rows[v].push({ k, turn: T, defend, reply: rb[0] - ra[0], next: rb[1] - ra[1], old: said(oldTurn), new: said(now) })
        }
      }
      keys.forEach((key, v) => { if (!has[v].has(i)) say(key, { n: i, id: r.id, rows: rows[v] }) })
    } catch (e) { keys.forEach((key, v) => { if (!has[v].has(i)) say(key, { n: i, id: r.id, err: String((e as Error).message).slice(0, 90), rows: [] }) }) }
  }
}

/** Average with its error, counting every spot (the same ones as 0) and treating the spots of one saved game as one. */
function mean(rows: Any[], f: (r: Any) => number) {
  const by = new Map<string, number[]>()
  for (const r of rows) by.set(r.id, [...(by.get(r.id) ?? []), r.same ? 0 : f(r)])
  const n = rows.length, avg = rows.reduce((s, r) => s + (r.same ? 0 : f(r)), 0) / n, G = by.size
  const se = Math.sqrt([...by.values()].reduce((s, v) => s + v.reduce((x, y) => x + y - avg, 0) ** 2, 0) * G / Math.max(1, G - 1)) / n
  return { avg, se, z: se ? avg / se : 0 }
}
function report(name: string, done: Any[]) {
  const bad = done.filter((r) => r.err), good = done.flatMap((r) => r.rows.map((x: Any) => ({ id: r.id, ...x }))), diff = good.filter((r) => !r.same)
  console.log(`\n${name}: ${good.length} turns looked at from ${new Set(good.map((r) => r.id)).size} saved games, ${diff.length} played differently${bad.length ? `, ${bad.length} spots could not be read (${bad[0].err})` : ''}`)
  if (!diff.length) return
  const p = (x: number) => `${x >= 0 ? '+' : ''}${(x * 100).toFixed(2)}`, both = (r: Any) => (r.reply + r.next) / 2
  for (const [n, f] of [['after the reply', (r: Any) => r.reply], ['after the next turn', (r: Any) => r.next], ['both together', both]] as const) {
    const all = mean(good, f), d = mean(diff, f)
    console.log(`${n.padEnd(20)} new is ${p(d.avg)} points on the turns that differ, ${p(all.avg)} on all (error ${(all.se * 100).toFixed(2)}, z ${all.z.toFixed(1)}), better ${diff.filter((r) => f(r) > 0.01).length}, worse ${diff.filter((r) => f(r) < -0.01).length}`)
  }
  const z = mean(good, both).z, games = new Set(diff.map((r) => r.id)).size
  console.log(games < 15 ? 'Verdict: too few saved games where it matters. Look at the turns below one by one.' : z >= 2.5 ? 'Verdict: the new bot leaves better boards.' : z <= -2.5 ? 'Verdict: the new bot leaves WORSE boards.' : 'Verdict: no clear difference.')
  const s = [...diff].sort((a, b) => both(a) - both(b)), show = (r: Any) => console.log(`  ${r.id} #${r.k} turn ${r.turn}${r.defend ? ' (answering)' : ''} ${p(both(r))}: old ${r.old || '(nothing more)'} | new ${r.new || '(nothing more)'}`)
  console.log('Worst for the new bot:'); s.slice(0, 5).forEach(show)
  console.log('Best for the new bot:'); s.slice(-5).reverse().forEach(show)
}

async function main() {
  const jobs = Number(flag('jobs') ?? 4), games = Number(flag('games') ?? 0), spots = Number(flag('spots') ?? 0), root = fileURLToPath(new URL('../../', import.meta.url))
  if (!games && !(spots && flag('file'))) throw new Error('--spots=<number> with --file=<replays.json>, or --games=<number>, is needed')
  const news = flags('new').length ? flags('new') : ['']
  if (!flag('live') && !flag('old') && news.includes('')) throw new Error('old and new are the same: give --live, --old or --new')
  const core = await buildCore(root, SLOW), old = flag('live') ? await buildCore(flag('live')!, SLOW) : core
  const dir = flag('cache') ?? join(tmpdir(), 'cr-board', 'kept')
  mkdirSync(dir, { recursive: true })
  // Everything that can change a result is in the name of the file it is kept in.
  const what = [hash(['board.ts', 'judge-net-grader.ts'].map((f) => readFileSync(new URL(f, import.meta.url), 'utf8')).join('')), old.name, flag('old') ?? '', SEED, games ? 'games' : `${hash(readFileSync(flag('file')!, 'utf8'))} ${DEALS}`, SLOW].join('|')
  const baseKey = hash(what), keys = news.map((s) => hash(`${what}|${core.name}|${s}`))
  const kept = new Set([baseKey, ...keys])
  await Promise.all(Array.from({ length: jobs }, (_, p) => new Promise<void>((ok, no) => {
    const pass = process.argv.slice(2).filter((a) => !/^--(new|jobs|cache|sec)=/.test(a))
    const c = spawn('npx', ['tsx', fileURLToPath(import.meta.url), ...pass, ...news.map((s) => `--new=${s}`), ...keys.map((k) => `--key=${k}`), `--basekey=${baseKey}`, `--core=${core.file}`, `--oldcore=${old.file}`, `--cache=${dir}`, `--sec=${flag('sec') ?? 540}`, `--part=${p}`, `--jobs=${jobs}`], { stdio: ['ignore', 'pipe', 'inherit'] })
    let buf = ''
    c.stdout.on('data', (x) => { buf += x; const l = buf.split('\n'); buf = l.pop()!; for (const y of l) if (y.startsWith('{"key"')) { const { key, ...o } = JSON.parse(y); if (kept.has(key)) appendFileSync(join(dir, `${key}.jsonl`), JSON.stringify(o) + '\n') } })
    c.on('close', (code) => (code ? no(new Error(`part ${p} stopped with ${code}`)) : ok()))
  })))
  const plan = games ? Math.ceil(games / 2) * 2 : spots
  let short = false
  news.forEach((s, v) => {
    const name = s || 'the new version', rows = [...new Map(keep(dir, keys[v]).filter((r) => r.n < plan).map((r) => [r.n, r])).values()]
    if (rows.length < plan) { short = true; console.log(`${name}: ${rows.length} of ${plan} done. No verdict before all are done.`); return }
    if (!games) return report(name, rows)
    const on = rows.filter((r) => r.new > r.old).length, oo = rows.filter((r) => r.old > r.new).length, z = on + oo ? (on - oo) / Math.sqrt(on + oo) : 0
    console.log(`${name}, full games: new ${rows.reduce((t, r) => t + r.new, 0)}, old ${rows.reduce((t, r) => t + r.old, 0)} of ${rows.length} on the same deals (won only by new ${on}, only by old ${oo}, ${rows.filter((r) => r.split < 0).length} played the same)`)
    console.log(z <= -2 ? 'ALARM: the new bot loses clearly more games. Do not publish.' : 'No alarm. (Full games only catch a fix that is clearly worse; a small gain or loss does not show in this many.)')
  })
  if (short) console.log('Run the same command again to go on.')
}
if (flag('part') != null) await worker(Number(flag('part')), Number(flag('jobs') ?? 1))
else await main()

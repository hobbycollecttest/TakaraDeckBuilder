// Builds one version of the CookieRun bot into a single file for the board test (board.ts), with a faster replay put into its copy of the engine.
// The bot looks ahead by playing the match again from the first card before every sample game, more than half of all the computing. In the test's copy a match keeps a
// checkpoint at the start of every turn, and a replay starts from the last one. The choices are the same (board.ts --slow runs without it, to compare).
// Only the test's copy is changed: src/ and the site are not touched, so the published bot does not think faster or differently.
import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

/** Since 2026-12-31 the engine makes its own marks at the start of a turn (Match.copier), and the bot copies from them. Only the test's own parts are added there: marks on the real
 * match, and the cards dealt again at one point. */
const EDITS2: [string, string][] = [
  ['export class Match {\n', `const G: any = globalThis
const CK: WeakMap<object, any> = (G['ck' + ENGINE_ID] ??= new WeakMap()), DEALS: WeakMap<object, any> = (G['deals' + ENGINE_ID] ??= new WeakMap())
export class Match {
  static id = ENGINE_ID
  static seeded = mulberry32
  static mark(answers: number[]) { return CK.get(answers) }
  static lend(from: number[], to: number[]) { const c = CK.get(from); if (c && c.n <= to.length) CK.set(to, c) }
  static deal(setup: object, ck: any, k: number, fn: (m: Match) => void) { DEALS.set(setup, { ck, k, fn }) }
`],
  ['rec = false, from?: Mark, marks = false) {', 'rec = false, from?: Mark, marks = from === undefined) {'],
  ['    const m = new Match(setup)\n    for (const a of answers) m.answer(a)\n    return m\n  }\n', `    const c = CK.get(answers), d = DEALS.get(setup)
    if (c && c.setup === setup && c.n <= answers.length) { const m = new Match(setup, false, c, false); for (let i = c.n; i < answers.length; i++) m.answer(answers[i]); return m }
    if (d && answers.length >= d.k) { const m = new Match(setup, false, d.ck, false); for (let i = d.ck.n; i < d.k; i++) m.answer(answers[i]); d.fn(m); for (let i = d.k; i < answers.length; i++) m.answer(answers[i]); return m }
    const m = new Match(setup, false, undefined, false)
    for (const a of answers) m.answer(a)
    return m
  }
`],
  ['    const first = new Match(setup, false, from ?? undefined, true)\n', `    const d = DEALS.get(setup)
    if (d && answers.length >= d.k && !(from && from.n > d.k)) {
      const m = new Match(setup, false, d.ck, false)
      for (let i = d.ck.n; i < d.k; i++) m.answer(answers[i])
      d.fn(m); m.marks = true
      for (let i = d.k; i < answers.length; i++) m.answer(answers[i])
      if (!m.mark) return () => Match.replay(setup, answers)
      from = m.mark
    }
    const first = new Match(setup, false, from ?? undefined, true)
`],
  ['.at(), f }\n', '.at(), f }\n        CK.set(this.answers, { ...this.mark, setup })\n'.replace('setup }', 'setup: this.setup }')],
]
/** For versions from before that. */
const EDITS: [string, string][] = [
  ['  let a = seed >>> 0\n  return () => {', '  let a = seed >>> 0\n  const f: any = () => {'],
  ['    return ((t ^ (t >>> 14)) >>> 0) / 4294967296\n  }\n}', '    return ((t ^ (t >>> 14)) >>> 0) / 4294967296\n  }\n  f.at = () => a\n  return f as () => number\n}'],
  ['export class Match {\n', `const G: any = globalThis
const CK: WeakMap<object, any> = (G['ck' + ENGINE_ID] ??= new WeakMap()), DEALS: WeakMap<object, any> = (G['deals' + ENGINE_ID] ??= new WeakMap())
export class Match {
  static id = ENGINE_ID
  static seeded = mulberry32
  static mark(answers: number[]) { return CK.get(answers) }
  /** The same match in another copy, at the start of its turn: it may use the checkpoint too. */
  static lend(from: number[], to: number[]) { const c = CK.get(from); if (c && c.n <= to.length) CK.set(to, c) }
  /** Every replay of this setup past answer k is dealt again there by fn, starting from the checkpoint ck. */
  static deal(setup: object, ck: any, k: number, fn: (m: Match) => void) { DEALS.set(setup, { ck, k, fn }) }
  marks = false
`],
  ['  constructor(public setup: Setup, rec = false) {\n    this.record = rec\n', `  constructor(public setup: Setup, rec = false, from?: any) {
    this.record = rec
    if (from) {
      this.rand = mulberry32(from.rand)
      Object.assign(this, structuredClone(from.f)); this.marks = false
      this.gen = this.loop()
      this.step()
      return
    }
    this.marks = from === undefined
`],
  ['    const m = new Match(setup)\n    for (const a of answers) m.answer(a)\n    return m\n  }\n  /** A finished', `    const c = CK.get(answers)
    if (c && c.setup === setup && c.n <= answers.length) { const m = new Match(setup, false, c); for (let i = c.n; i < answers.length; i++) m.answer(answers[i]); return m }
    const d = DEALS.get(setup)
    if (d && answers.length >= d.k) { const m = new Match(setup, false, d.ck); for (let i = d.ck.n; i < d.k; i++) m.answer(answers[i]); d.fn(m); for (let i = d.k; i < answers.length; i++) m.answer(answers[i]); return m }
    const m = new Match(setup, false, null)
    for (const a of answers) m.answer(a)
    return m
  }
  /** A finished`],
  [`    s.active = s.first
    for (;;) {
      s.turn++
      yield* this.turn(s.active)
      s.active = other(s.active)
    }
  }`, `    s.active = s.first
    yield* this.loop()
  }
  private *loop(): Gen {
    const s = this.s
    for (;;) {
      if (this.marks && (this.rand as any).at) { const { gen, rand, req, setup, tap, events, ...f } = this as any; CK.set(this.answers, { setup, n: this.answers.length, rand: rand.at(), f: structuredClone(f) }) }
      s.turn++
      yield* this.turn(s.active)
      s.active = other(s.active)
    }
  }`],
]
const hash = (s: string) => createHash('sha1').update(s).digest('hex').slice(0, 12)

/** Returns the built file and a name for this exact version (the same code gives the same name). */
export async function buildCore(root: string, slow: boolean) {
  const cr = resolve(root, 'src/sim/cr')
  const entry = `export * as E from '${cr}/engine.ts'; export * as A from '${cr}/ai.ts'; export * as S from '${cr}/search.ts'; export * as K from '${cr}/deck-skills.ts'; export { expandDeck } from '${cr}/decks.ts'`
  const make = (fast: boolean) => build({
    stdin: { contents: entry, resolveDir: process.cwd(), loader: 'ts' }, bundle: true, format: 'esm', platform: 'node', write: false, logLevel: 'error',
    plugins: fast ? [{ name: 'checkpoints', setup(b) {
      b.onLoad({ filter: /src\/sim\/cr\/engine\.ts$/ }, () => {
        let src = readFileSync(join(cr, 'engine.ts'), 'utf8')
        const id = JSON.stringify(hash(src))
        // Since 2027-01-01 the mark is made in a function of its own (Match.still).
        const set = !src.includes('static copier(') ? EDITS : !src.includes('this.mark = this.still()') ? EDITS2 : [...EDITS2.slice(0, -1), ['this.mark = this.still()\n', 'this.mark = this.still()\n        CK.set(this.answers, { ...this.mark, setup: this.setup })\n'] as [string, string]]
        for (const [from, to] of set) {
          if (src.split(from).length !== 2) throw new Error(`engine.ts has changed where the board test speeds it up. Bring EDITS in board-core.ts up to date, or run with --slow. Not found once: ${from.slice(0, 60)}`)
          src = src.replace(from, () => to.replaceAll('ENGINE_ID', id))
        }
        return { contents: src, loader: 'ts' }
      })
    } }] : [],
  })
  // The name comes from the untouched code, so fast and slow runs of one version carry the same one.
  const name = hash((await make(false)).outputFiles[0].text.replace(/^\s*\/\/.*$/gm, ''))
  const dir = join(tmpdir(), 'cr-board'), out = (await make(!slow)).outputFiles[0].text, file = join(dir, `${hash(out)}.mjs`)
  mkdirSync(dir, { recursive: true })
  if (!existsSync(file)) writeFileSync(file, out)
  return { file, name }
}

// Plays both CookieRun tutorial scripts through the real engine: every beat must match the request the engine makes,
// the option it names must be legal, and the game must end in a win for the player on the last beat.
// Run with: npx tsx scripts/cr-tutorial-test.ts [fire|moon] [-v]
import { DEFS, Match, type Side } from '../src/sim/cr/engine'
import { TUTORIALS, allowed } from '../src/sim/cr/tutorial'
import { cpuChoice, explainChoice, EFFORT } from '../src/sim/cr/ai'
import { rng } from '../src/sim/cr/search'

const verbose = process.argv.includes('-v')
const only = process.argv.slice(2).find((a) => !a.startsWith('-'))
let failed = 0
for (const t of TUTORIALS) {
  if (only && t.key !== only) continue
  const m = new Match(t.setup)
  let printed = 0
  const flush = () => { if (verbose) for (const l of m.log.slice(printed)) console.log(`    [T${l.turn}] ${l.text}`); printed = m.log.length }
  const board = () => {
    for (const p of [0, 1] as Side[]) {
      const P = m.P(p)
      console.log(`  ${m.nm(p)}: hand [${P.hand.map((u) => m.name(u)).join(', ')}]`)
      console.log(`    battle ${P.battle.map((c) => (c ? `${m.name(c.uid)}(${c.hp.length}hp${c.rested ? ',rested' : ''}; HP top-first: ${[...c.hp].reverse().map((h) => m.name(h.uid)).join(', ')})` : '-')).join(' | ')}`)
      console.log(`    support ${P.support.map((s) => `${m.name(s.uid)}${s.rested ? '*' : ''}`).join(', ')} | stage ${P.stage ? m.name(P.stage.uid) : '-'} | break LV${m.breakLv(p)} [${P.brk.map((u) => m.name(u)).join(', ')}] | trash ${P.trash.length} | deck top: ${[...P.deck].reverse().slice(0, 8).map((u) => m.name(u)).join(', ')}`)
    }
  }
  let error = ''
  let twoSpirits = false
  let flipOut = ''
  for (let i = 0; i < 2000 && m.req; i++) {
    if (m.P(0).battle.filter((c) => c && m.name(c.uid) === 'Fire Spirit Cookie').length > 1) twoSpirits = true
    for (const p of [0, 1] as Side[]) for (const c of m.P(p).battle) if (c && DEFS.get(m.s.cards[c.uid])?.type === 'FLIP') flipOut ||= `${m.nm(p)} has ${m.name(c.uid)}, a FLIP card, in the battle area`
    flush()
    const r = m.req
    const b = t.beats[m.answers.length]
    const who = r.p === 0 ? 'you' : 'cpu'
    if (!b) { error = `script ran out at beat ${m.answers.length}`; break }
    if (b.who !== who || b.kind !== r.kind) { error = `beat ${m.answers.length}: expected ${b.who} ${b.kind}, engine asks ${who} ${r.kind}`; break }
    const ok = allowed(m, r, b)
    if (!ok.length) { error = `beat ${m.answers.length}: no legal option matches ${JSON.stringify(b.want, (_, v) => (v instanceof RegExp ? String(v) : v))}`; break }
    if (verbose) console.log(`  #${m.answers.length} ${who} ${r.kind}: ${r.opts[ok[0]].label}`)
    m.answer(ok[0])
  }
  flush()
  if (!error && m.req) error = 'too many steps'
  if (!error && m.s.winner !== 0) error = `the game did not end in a win for the player (${m.s.phase})`
  if (!error && m.answers.length !== t.beats.length) error = `the game ended at beat ${m.answers.length} of ${t.beats.length}`
  // The owner's rules for the tutorials: no FLIP card is ever played as a Cookie (support and FLIP triggers from HP are fine),
  // both players end with at least 8 support cards, and the player never has two Fire Spirit Cookies out at once.
  if (!error && flipOut) error = flipOut
  for (const p of [0, 1] as Side[]) if (!error && m.P(p).support.length < 8) error = `${m.nm(p)} ends with ${m.P(p).support.length} support cards`
  if (!error && twoSpirits) error = 'two Fire Spirit Cookies were in your battle area at once'
  if (error) {
    failed++
    console.log(`FAIL ${t.key}: ${error}`)
    if (m.req) {
      console.log(`  asks ${m.req.p === 0 ? 'you' : 'cpu'} ${m.req.kind}: ${m.req.text}`)
      m.req.opts.forEach((o, i) => console.log(`    ${i}: [${o.t}] ${o.label}`))
      // -a: what the bot would do here (Expert, as scripts/cr-tutorial-bot.ts asks it), to write the next beat with.
      if (process.argv.includes('-a') && m.req.opts.length > 1) {
        const ranks = explainChoice(m).slice(0, 4).map((x) => `${x.i}(${Math.round(x.score)})`).join(' ')
        console.log(`  bot: Expert picks ${cpuChoice(m, 'expert', rng(1000 + m.answers.length), { ...EFFORT.expert!, ms: 60000 })}; rules ${ranks}`)
      }
    }
    board()
  } else console.log(`ok   ${t.key}: ${t.beats.length} beats, won on turn ${m.s.turn}. ${m.s.reason} (CPU break LV${m.breakLv(1)}, yours LV${m.breakLv(0)}; support ${m.P(0).support.length} and ${m.P(1).support.length}; cards taken from the decks ${60 - m.P(0).deck.length} and ${60 - m.P(1).deck.length})`)
  if (error && process.argv.includes('-b')) board()
}
if (failed) process.exit(1)

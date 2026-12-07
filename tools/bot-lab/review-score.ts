// How many of Jeff's review answers (the /review page) the bot now agrees with: at each reviewed choice, does it pick his move?
// Run: npx tsx tools/bot-lab/review-score.ts [--level=hard|expert] [--w=k:v,...] [-v]     (reads tools/bot-lab/records/reviews-*.json and the saved records)
import { readFileSync, readdirSync } from 'node:fs'
import { ADAPTERS, positionAt, type GameId } from '../../src/review/games.js'
import { W } from '../../src/sim/cr/ai.js'
import { WEIGHTS as HBW } from '../../src/sim/ai.js'
import { WEIGHTS as HQW } from '../../src/sim/hq/ai.js'
import type { Level } from '../../src/sim/search.js'
const level = (process.argv.find((a) => a.startsWith('--level='))?.slice(8) ?? 'normal') as Level
for (const kv of process.argv.find((a) => a.startsWith('--w='))?.slice(4).split(',') ?? []) { const [k, v] = kv.split(':'); for (const w of [W, HBW, HQW] as Record<string, number>[]) if (k in w) w[k] = Number(v) }
const dir = new URL('./records/', import.meta.url)
const crDir = new URL('../cookierun/records/', import.meta.url)
const records = new Map<number, { match: unknown }>()
for (const d of [dir, crDir]) for (const f of readdirSync(d)) if (f.endsWith('.json') && !f.startsWith('reviews')) for (const r of JSON.parse(readFileSync(new URL(f, d), 'utf8'))) records.set(r.id, r)
// The latest answer for each choice counts (Jeff sometimes saved one twice).
const latest = new Map<string, { id: number; game: GameId; review: any }>()
for (const f of readdirSync(dir)) if (f.startsWith('reviews')) for (const r of JSON.parse(readFileSync(new URL(f, dir), 'utf8'))) latest.set(`${r.review.record}:${r.review.step}`, r)
let same = 0, n = 0
const byKind: Record<string, [number, number]> = {}
for (const r of [...latest.values()].sort((a, b) => a.id - b.id)) {
  const rec = records.get(r.review.record) as any
  if (!rec || r.review.jeff == null) continue
  // A Yes means the bot's move was right. A No that left "My move" on the bot's own move says nothing about the right move: left out.
  const want = r.review.agree === true ? r.review.bot.pick : r.review.jeff
  if (r.review.agree === false && r.review.jeff === r.review.bot.pick) continue
  let pick = -1
  try {
    const m: any = positionAt(r.game, rec, r.review.step)
    const A = ADAPTERS[r.game]
    pick = level === 'normal' ? A.rules(m).pick : A.think(m, level).pick
  } catch { pick = -1 }
  const ok = pick === want || (pick >= 0 && r.review.options[pick] === r.review.options[want])
  n++; if (ok) same++
  const k = byKind[r.review.kind] ||= [0, 0]; k[1]++; if (ok) k[0]++
  if (process.argv.includes('-v')) console.log(`${ok ? 'same' : 'DIFF'} review ${r.id} game ${r.review.record} step ${r.review.step} [${r.review.kind}] Jeff: ${r.review.options[want]} | bot: ${pick >= 0 ? r.review.options[pick] : 'error'}${ok ? '' : `\n     Jeff's reason: ${r.review.reason || '-'}`}`)
}
console.log(`Same move as Jeff's review answer: ${same} of ${n} (${level})  ` + Object.entries(byKind).map(([k, [a, b]]) => `${k} ${a}/${b}`).join(', '))

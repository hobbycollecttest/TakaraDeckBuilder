// Each game's bot has its own brain (Jeff, 2026-12-13: "I want each bot to be seperate from each other, since each game requires its own brain").
// This check fails if any game's computer-player code reaches into another game's files. The only thing the games may share is
// src/sim/shared.ts (level names and a seeded random number maker) and src/sim/cpu-serve.ts (message passing), which hold no game knowledge.
// Run: npx tsx tools/bot-lab/separate.ts (part of npm run bot:check).
import fs from 'node:fs'
import path from 'node:path'

const SIM = path.join(path.dirname(new URL(import.meta.url).pathname), '../../src/sim')
const PLUMBING = new Set(['shared', 'cpu-serve', 'cpu-async'])
// Which game a file under src/sim belongs to: hq/ is Haikyu, cr/ is CookieRun, mhr/ is MARVEL HERO RUSH, the rest (but the plumbing) is HORO-BEAT.
function owner(abs: string): string | null {
  const rel = path.relative(SIM, abs).replace(/\\/g, '/')
  if (rel.startsWith('..')) return 'data'
  const base = rel.replace(/\.(ts|js|json)$/, '')
  if (PLUMBING.has(base)) return null
  if (base.startsWith('hq/')) return 'haikyu'
  if (base.startsWith('cr/')) return 'cookierun'
  if (base.startsWith('mhr/')) return 'marvel'
  if (base.startsWith('cpu-worker-')) return { hb: 'horobeat', hq: 'haikyu', cr: 'cookierun', mhr: 'marvel' }[base.slice(11)] ?? 'unknown'
  return 'horobeat'
}
const DATA: Record<string, string> = { horobeat: 'horobeat.json', haikyu: 'haikyu.json', cookierun: 'cookierun.json', marvel: 'marvel.json' }
const problems: string[] = []
function walk(dir: string) {
  for (const f of fs.readdirSync(dir)) {
    const p = path.join(dir, f)
    if (fs.statSync(p).isDirectory()) { walk(p); continue }
    if (!/\.tsx?$/.test(f)) continue
    const me = owner(p)
    const src = fs.readFileSync(p, 'utf8')
    for (const [, spec] of src.matchAll(/(?:^|\n)\s*(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]/g)) {
      if (!spec.startsWith('.')) continue
      const target = path.resolve(path.dirname(p), spec)
      const them = owner(target)
      if (them === null || them === me) continue
      if (me === null) { if (path.basename(p) !== 'cpu-async.ts') problems.push(`${path.relative(SIM, p)} is plumbing but uses ${spec}`); continue }
      if (them === 'data' && path.basename(target) === DATA[me]) continue
      problems.push(`${path.relative(SIM, p)} (${me}) uses ${spec} (${them})`)
    }
  }
}
walk(SIM)
if (problems.length) {
  console.error('The bots are not separate. Each game must keep to its own files:')
  for (const x of problems) console.error('  ' + x)
  process.exit(1)
}
console.log('Each game keeps to its own brain: HORO-BEAT (src/sim), Haikyu (src/sim/hq), CookieRun (src/sim/cr), MARVEL HERO RUSH (src/sim/mhr).')

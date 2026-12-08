// Card text audit: for every card, the words that change what an effect does (levels, HP limits, numbers, names, tags, colours,
// "other", rested/active, the opponent, zones, how long) must each show up in what the game compiled from the text.
// A word that is in the text but nowhere in the compiled effect is a likely silent misread (like "LV.2 or higher" on the
// Osmanthus-type FLIP cards, 2026-12-08). Run: npx tsx tools/cookierun/text-audit.ts [check] [--all]
import { readFileSync } from 'node:fs'
import { compile } from '../../src/sim/cr/text.js'
type Card = { no: string; alt: number; name: string; type: string; text: string }
const cards = (JSON.parse(readFileSync(new URL('../../src/cookierun.json', import.meta.url), 'utf8')) as Card[]).filter((c) => !c.alt)
const KEYWORDS = new Set(['Activate', 'On Play', 'Once Per Turn', 'Blocker', 'Your Turn', 'EXTRA', 'Special Play', 'Equip', 'Awaken', 'Skill', 'mou', 'mt', 'R', 'Y', 'G', 'B', 'P', 'K', 'N'])
const only = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : null
const found: Record<string, string[]> = {}
const flag = (check: string, c: Card, what: string) => { (found[check] ||= []).push(`${c.no} ${c.name}: ${what}`) }
for (const c of cards) {
  const r = compile(c.type, c.text || '')
  const js = JSON.stringify({ ...r, ok: undefined, why: undefined })
  // The effect text without attack headers ("<[G][G]> Name 3") and without costs in angle brackets of energy.
  const body = (c.text || '').split('\n').map((l) => l.replace(/^<(?:\[[A-Z]\])+>\s*[^<>]*?\d+\s*$/, '').replace(/^<(?:\[[A-Z]\])+>\s*(Deals \d+ damage\.)?/, '')).join('\n')
  const nums = new Set<number>(); js.replace(/:(-?\d+)(?=[,}\]])|\[\"[<>=]+\",(\d+)\]/g, (_, a, b) => { nums.add(Number(a ?? b)); return '' })
  // A. Cookie levels: "LV.2 or higher", "LV.1 or lower", "LV.3 Cookie"
  for (const m of body.matchAll(/(break area (?:is |reaches |are )?(?:at )?)?LV\.(\d+)( or (higher|lower|more|less))?/gi)) {
    const n = Number(m[2]), op = m[4] ? (/higher|more/i.test(m[4]) ? '>=' : '<=') : '='
    if (m[1] || /break area[^.]{0,30}$/i.test(body.slice(0, m.index))) { if (!new RegExp(`"k":"(breakLv|brkHigher)"[^}]*"n":${n}`).test(js) && !js.includes(`"brk":${n}`) && !nums.has(n)) flag('A-break-level', c, m[0]); continue }
    const ok = js.includes(`"lv":["${op}",${n}]`) || (op === '>=' && js.includes(`"minLv":${n}`)) || (op === '<=' && js.includes(`"maxLv":${n}`)) || new RegExp(`"k":"battleLv","n":${n}`).test(js) || (op === '=' && js.includes(`"lv":["=",${n}]`))
    if (!ok) flag('A-cookie-level', c, m[0])
  }
  // B. HP limits: "with 2 HP or less", "remaining HP of 1", "3 or more HP"
  for (const m of body.matchAll(/(\d+) (?:or (?:more|less|fewer) )?(?:remaining )?HP(?: or (?:more|less))?|HP (?:of |is )?(\d+) or (?:more|less)|remaining HP (?:is )?(\d+)/gi)) {
    const n = Number(m[1] ?? m[2] ?? m[3]); if (/gains? \+|\+\d+ HP|-\d+ HP|loses? \d+ HP/i.test(body.slice(Math.max(0, m.index! - 8), m.index! + m[0].length + 2))) continue
    if (!nums.has(n)) flag('B-hp-limit', c, m[0])
  }
  // C. Card names and tags in brackets
  for (const m of body.matchAll(/\[([^\]]+)\]/g)) { const x = m[1]; if (KEYWORDS.has(x)) continue; if (!js.includes(x.replace(/"/g, '\\"'))) flag('C-name-or-tag', c, `[${x}]`) }
  // D. Colours in a filter ("a [G] Cookie", "[R] cards"), not in costs
  for (const m of body.matchAll(/(?<![<\]])\[([RYGBPK])\](?! ?\[[RYGBPKN]\]>)(?=\s*(?:\[[^\]]+\]\s*)?(?:Cookie|card|LV|Trap|Item|Stage|FLIP))/g)) if (!js.includes(`"color":"${m[1]}"`) && !js.includes(`"${m[1]}"`)) flag('D-colour', c, `[${m[1]}]`)
  // E. "other"
  if (/\bother\b/i.test(body) && !/"other":true|"allOther"|"notSelf"|"other"|"notThis"|"exceptThis"/.test(js)) flag('E-other', c, (/[^.]*\bother\b[^.]*/i.exec(body) || [''])[0].trim().slice(0, 90))
  // F. rested / active as a state
  if (/\b(as )?rested\b/i.test(body) && !/rest/i.test(js)) flag('F-rested', c, (/[^.]*\brested\b[^.]*/i.exec(body) || [''])[0].trim().slice(0, 90))
  if (/\bactive\b/i.test(body) && !/active/i.test(js)) flag('F-active', c, (/[^.]*\bactive\b[^.]*/i.exec(body) || [''])[0].trim().slice(0, 90))
  // G. numbers 2 and up in effect text that appear nowhere in the compiled effect
  for (const m of body.matchAll(/(?<![\w.-])(\d+)(?![\w-])/g)) { const n = Number(m[1]); if (n < 2 || n > 60) continue; if (/LV\.$/.test(body.slice(0, m.index))) continue; if (!nums.has(n) && !js.includes(String(n))) flag('G-number', c, `${n} in "${body.slice(Math.max(0, m.index! - 40), m.index! + 25).replace(/\n/g, ' ')}"`) }
  // H. how long: during this turn / opponent's next turn / this battle
  if (/opponent's next turn|until the end of (your )?opponent's/i.test(body) && !/oppTurn|next/i.test(js)) flag('H-duration', c, 'opponent\'s next turn')
  if (/during this battle/i.test(body) && !/battle/i.test(js)) flag('H-duration', c, 'during this battle')
  // I. "opponent" acts on the opponent
  if (/\bopponent/i.test(body) && !/opp|Opp|"who":"any"|enemy|foe/.test(js)) flag('I-opponent', c, (/[^.]*opponent[^.]*/i.exec(body) || [''])[0].trim().slice(0, 90))
  // J. zones named in the text
  const Z: [RegExp, RegExp][] = [[/\bbreak area\b/i, /brk|break|Break/], [/\btrash\b/i, /trash|Trash|mill|discard|recycle/], [/\bsupport area\b/i, /upport|energy|rest/], [/\bdeck\b/i, /deck|Deck|mill|draw|top|bottom|Bottom|dig|Top|refresh|reveal|shuffle/], [/\bhand\b/i, /hand|Hand|discard|draw|bounce|recover|show/], [/\bstage area\b|\bStage\b/, /tage/]]
  for (const [w, j] of Z) if (w.test(body) && !j.test(js)) flag('J-zone', c, `${w.source.replace(/\\b/g, '')}: ${(new RegExp(`[^.]*${w.source}[^.]*`, 'i').exec(body) || [''])[0].trim().slice(0, 80)}`)
}
const all = process.argv.includes('--all')
let total = 0
for (const [k, v] of Object.entries(found).sort()) { if (only && !k.startsWith(only)) continue; total += v.length; console.log(`\n== ${k}: ${v.length}`); for (const x of all || only ? v : v.slice(0, 8)) console.log('  ' + x) }
console.log(`\n${total} findings on ${new Set(Object.values(found).flat().map((x) => x.split(' ')[0])).size} cards`)

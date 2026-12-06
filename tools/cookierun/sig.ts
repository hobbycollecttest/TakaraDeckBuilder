// Prints, for every card, its attack cost and damage, level and HP as the game uses them, one "no:costDmg:lv:hp" per card,
// to compare against a second official source (the Korean card list) and catch wrong card data. See NOTES.md, "Card data check".
import { readFileSync } from 'node:fs'
import { compile } from '../../src/sim/cr/text.js'
const cards = JSON.parse(readFileSync(new URL('../../src/cookierun.json', import.meta.url), 'utf8')) as { no: string; alt: number; type: string; text: string; lv: number | null; hp: number | null }[]
const out: string[] = []
for (const c of cards) {
  if (c.alt) continue
  const r = compile(c.type, c.text || '')
  const at = r.attacks[0]
  const cost = at ? at.costs.map((x) => (x.k === 'energy' ? x.c : '')).join('') : ''
  out.push(`${c.no}:${at ? cost + at.dmg : '-'}:${c.lv ?? ''}:${c.hp ?? ''}`)
}
console.log(out.join(';'))

// Archetypes and main colors for CookieRun and Marvel decks (Jeff 2026-12-19: Matchups for every game).
// Kept apart from lib/archetype.ts so these big card lists load only for these two games.
// Named the way players name decks: color and star card.
// - CookieRun: main color, then the tag on most of its Cookies (Arena, Ancient, Beast, Dragon) when a third of them
//   have it, otherwise its star Cookie: the most copies among its highest levels ("Red Pitaya Dragon").
// - Marvel: its colors (5 cards or more), then its star character the same way ("Red/Blue Iron Man").
import { DEFS as CR_DEFS, tagOf, isCookie } from '../src/sim/cr/engine.js'
import { DEFS as M_DEFS } from '../src/sim/mhr/engine.js'

const most = (n: Map<string, number>) => [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
const bump = (n: Map<string, number>, k: string) => { if (k) n.set(k, (n.get(k) || 0) + 1) }

export function colorOf(game: string, ids: string[]) {
  const n = new Map<string, number>()
  for (const id of ids) bump(n, (game === 'cookierun' ? CR_DEFS.get(id)?.color : M_DEFS.get(id)?.color) ?? '')
  return most(n)[0]?.[0] ?? ''
}

/** The deck's star: the name with the most copies among its biggest cards (ties: the higher level, then the name). */
function starOf(cards: { name: string; lv: number }[]) {
  const by = new Map<string, { n: number; lv: number }>()
  for (const c of cards) {
    const name = c.name.replace(/「[^」]*」/g, '').replace(/ Cookie\b/, '').trim()
    const x = by.get(name) || { n: 0, lv: 0 }
    x.n++
    x.lv = Math.max(x.lv, c.lv)
    by.set(name, x)
  }
  const top = Math.max(0, ...[...by.values()].map((x) => x.lv))
  return [...by.entries()].filter(([, x]) => x.lv >= top - 1).sort((a, b) => b[1].n - a[1].n || b[1].lv - a[1].lv || a[0].localeCompare(b[0]))[0]?.[0] ?? ''
}

export function shadowArchetype(game: string, ids: string[]): string {
  if (game === 'cookierun') {
    const color = colorOf(game, ids)
    const tags = new Map<string, number>()
    const cookies: { name: string; lv: number }[] = []
    for (const id of ids) {
      const d = CR_DEFS.get(id)
      if (!d || !isCookie(d)) continue
      cookies.push({ name: d.name, lv: d.lv })
      bump(tags, tagOf(d))
    }
    const [t] = most(tags)
    if (t && t[1] * 3 >= cookies.length) return `${color} ${t[0]}`
    const star = starOf(cookies)
    return star ? `${color} ${star}` : color
  }
  if (game === 'marvel') {
    const colors = new Map<string, number>()
    const cards: { name: string; lv: number }[] = []
    for (const id of ids) {
      const d = M_DEFS.get(id)
      if (!d) continue
      bump(colors, d.color)
      cards.push({ name: d.name, lv: d.lv })
    }
    const cs = most(colors).filter(([, k]) => k >= 5).map(([c]) => c).slice(0, 2).sort().join('/')
    const star = starOf(cards)
    return star ? `${cs} ${star}` : cs
  }
  return ''
}

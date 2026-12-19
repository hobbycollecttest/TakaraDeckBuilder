// A deck's archetype, for the Matchups table (Jeff 2026-12-19: "Archetypes", not just colors).
// Read from the cards, so any deck gets one, built or not:
// - HORO-BEAT: the tribe most of its Horobeat belong to ("Raiga Family"). Nagaremono (wanderers found in every color)
//   don't count. When no tribe has half, the deck is a "<color> Mix".
// - Haikyu: the school most of its Characters belong to ("Karasuno"). When no school has 60%, the top two ("Karasuno/Nekoma").
import { DEFS } from '../src/sim/engine.js'
import { DEFS as HQ_DEFS } from '../src/sim/hq/engine.js'

const top = (ids: string[], tagsOf: (id: string) => string[]) => {
  const n = new Map<string, number>()
  let all = 0
  for (const id of ids) {
    const tags = tagsOf(id)
    if (tags.length) all++
    for (const t of tags) n.set(t, (n.get(t) || 0) + 1)
  }
  return { all, ranked: [...n.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])) }
}

export function archetypeOf(game: string, ids: string[]): string {
  if (game === 'horobeat') {
    const colors = top(ids, (id) => (DEFS.get(id)?.color ? [DEFS.get(id)!.color] : []))
    const tribes = top(ids, (id) => {
      const d = DEFS.get(id)
      return d && d.type === 'Horobeat' && d.tribe && d.tribe !== 'Nagaremono' ? [d.tribe] : []
    })
    const [t] = tribes.ranked
    if (t && t[1] * 2 >= tribes.all) return t[0]
    return colors.ranked[0] ? `${colors.ranked[0][0]} Mix` : ''
  }
  if (game === 'haikyu') {
    const schools = top(ids, (id) => (HQ_DEFS.get(id)?.type === 'Character' ? HQ_DEFS.get(id)!.schools : []))
    const [a, b] = schools.ranked
    if (!a) return ''
    if (a[1] >= schools.all * 0.6 || !b) return a[0]
    return [a[0], b[0]].sort().join('/')
  }
  return ''
}

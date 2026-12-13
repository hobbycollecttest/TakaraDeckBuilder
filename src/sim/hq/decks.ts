// Ready-made practice decks for Haikyu, one per school, played by the computer.
// Rebuilt 2026-12-13 (Jeff: "rebuild the decks to its best form"): each started from the strongest known
// deck of its school and was improved card by card against Jeff's strongest decks, then checked with the
// Hard bot (tools/cookierun/NOTES.md, 2026-12-13). Date Tech keeps one non-Date Tech card from its starting deck.
import { DEFS } from './engine.js'

export type DeckList = { name: string; team: string; ids: string[] }

const PRACTICE: { team: string; deck: Record<string, number> }[] = [
  { team: 'Karasuno', deck: { 'hv-d01-001-d': 1, 'hv-d01-002-d': 1, 'hv-d01-005-d': 4, 'hv-d01-012-d': 6, 'hv-p01-002-summit': 1, 'hv-p01-004-r': 5, 'hv-p01-006-summit': 3, 'hv-p01-007-r': 5, 'hv-p01-011-r': 6, 'hv-p01-013-n': 1, 'hv-p01-077-n': 2, 'hv-p02-014-n': 5 } },
  { team: 'Nekoma', deck: { 'hv-d02-001-d': 3, 'hv-d02-005-d': 3, 'hv-d02-006-d': 1, 'hv-p01-017-secret': 1, 'hv-p01-018-summit': 3, 'hv-p01-020-secret': 4, 'hv-p01-022-s': 1, 'hv-p01-024-n': 4, 'hv-p01-025-s': 3, 'hv-p01-026-n': 3, 'hv-p01-029-r': 2, 'hv-p01-031-n': 4, 'hv-p01-080-n': 1, 'hv-p03-035-r': 4, 'hv-p03-037-n': 1, 'hv-pr-075-p': 1, 'hv-pr-082-p': 1 } },
  { team: 'Aoba Johsai', deck: { 'hv-d04-001-d': 1, 'hv-d04-004-d': 3, 'hv-d04-007-d': 1, 'hv-d04-008-d': 2, 'hv-d04-012-d': 3, 'hv-p01-033-summit': 6, 'hv-p01-042-r': 1, 'hv-p01-088-n': 2, 'hv-p04-016-summit': 4, 'hv-p04-020-summit': 4, 'hv-p04-027-r': 6, 'hv-p04-029-r': 5, 'hv-p04-088-s': 2 } },
  { team: 'Inarizaki', deck: { 'hv-d03-008-d': 2, 'hv-d03-009-d': 3, 'hv-d03-011-d': 3, 'hv-d03-012-d': 1, 'hv-p01-063-n': 1, 'hv-p01-064-n': 2, 'hv-p02-016-summit': 4, 'hv-p02-022-n': 1, 'hv-p02-023-secret': 1, 'hv-p02-030-n': 1, 'hv-p02-031-n': 1, 'hv-p02-032-n': 2, 'hv-p02-033-n': 2, 'hv-p02-034-n': 4, 'hv-p02-035-n': 3, 'hv-p02-084-n': 1, 'hv-p03-021-summit': 1, 'hv-p03-042-n': 1, 'hv-p03-043-r': 1, 'hv-p04-071-r': 4, 'hv-pr-059-p': 1 } },
  { team: 'Shiratorizawa', deck: { 'hv-p02-047-r': 5, 'hv-p02-052-n': 5, 'hv-p02-053-n': 6, 'hv-p02-054-n': 1, 'hv-p02-055-n': 1, 'hv-p02-096-r': 1, 'hv-p03-012-r': 2, 'hv-p03-068-r': 2, 'hv-p03-069-s': 6, 'hv-p03-071-n': 2, 'hv-p04-074-s': 1, 'hv-pr-018-p': 6, 'hv-pr-028-p': 2 } },
  { team: 'Fukurodani', deck: { 'hv-p01-043-summit': 1, 'hv-p01-045-s': 6, 'hv-p01-046-r': 2, 'hv-p01-048-n': 2, 'hv-p01-050-n': 6, 'hv-p01-051-n': 1, 'hv-p01-090-r': 4, 'hv-p01-091-n': 2, 'hv-p02-065-n': 4, 'hv-p03-062-n': 4, 'hv-p04-066-n': 2, 'hv-p04-067-n': 1, 'hv-pr-013-p': 1, 'hv-pr-026-p': 1, 'hv-pr-031-p': 2, 'hv-pr-077-p': 1 } },
  { team: 'Date Tech', deck: { 'hv-p01-093-r': 1, 'hv-p02-038-summit': 1, 'hv-p02-039-s': 3, 'hv-p02-040-r': 2, 'hv-p02-042-n': 3, 'hv-p02-043-n': 3, 'hv-p02-044-n': 4, 'hv-p02-045-n': 4, 'hv-p03-010-n': 4, 'hv-p03-063-r': 4, 'hv-p03-065-n': 4, 'hv-p04-057-n': 1, 'hv-p04-059-n': 4, 'hv-pr-027-p': 1, 'hv-pr-060-p': 1 } },
]
const expand = (deck: Record<string, number>) => Object.entries(deck).flatMap(([id, n]) => {
  if (!DEFS.has(id)) throw new Error(`Missing practice card ${id}`)
  return Array(n).fill(id) as string[]
})
export const HQ_PRACTICE: DeckList[] = PRACTICE.map((p) => ({ name: `${p.team} practice deck`, team: p.team, ids: expand(p.deck) }))

// The two official Starter Decks, used by the tutorial. Takara Tomy lists the 12 cards in
// each box but not how many copies of each, so these counts are our own split of the 40.
const starter = (set: string, counts: number[]) => counts.flatMap((n, i) => {
  const id = `${set}-${String(i + 1).padStart(3, '0')}-d`
  if (!DEFS.has(id)) throw new Error(`Missing starter card ${id}`)
  return Array(n).fill(id) as string[]
})
export const HQ_STARTERS: DeckList[] = [
  { name: 'Karasuno Starter Deck', team: 'Karasuno', ids: starter('hv-d01', [4, 4, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4]) },
  { name: 'Nekoma Starter Deck', team: 'Nekoma', ids: starter('hv-d02', [4, 4, 3, 3, 3, 3, 3, 3, 3, 3, 4, 4]) },
]

/** Turn a saved deck (card id and copies) into a list of 40 card ids, or say why not. */
export function expandHQ(deck: Record<string, number>): { ids: string[]; error: string } {
  const ids: string[] = []
  let events = 0
  for (const [id, n] of Object.entries(deck)) {
    const d = DEFS.get(id)
    if (!d || !(n > 0)) continue
    if (d.type === 'Event') events += n
    for (let i = 0; i < n; i++) ids.push(id)
  }
  if (ids.length !== 40) return { ids, error: `This deck has ${ids.length} cards. A deck needs exactly 40.` }
  if (events > 8) return { ids, error: 'This deck has more than 8 Event cards.' }
  return { ids, error: '' }
}

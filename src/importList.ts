// Reads a deck list pasted as text: "3 BS13-001 Yeot Cookie", "3x Yeot Cookie", "BS13-001 x3", with or without
// section lines like "Main Deck:". Works for every game, by card number first and by card name when there is no number.
import type { Card, Deck, Game } from './game'

export type Imported = { deck: Deck; title: string; cards: number; notFound: string[]; trimmed: string[] }

const norm = (s: string) => s.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim()

export function importList(text: string, game: Game): Imported {
  const byNo = new Map<string, Card[]>()
  const byId = new Map<string, Card>()
  const byName = new Map<string, Card[]>()
  for (const c of game.cards) {
    byId.set(c.id.toLowerCase(), c)
    const k = c.no.toUpperCase()
    byNo.set(k, [...(byNo.get(k) || []), c])
    for (const n of [c.name, c.jp].filter(Boolean)) byName.set(norm(n), [...(byName.get(norm(n)) || []), c])
  }
  // A plain printing when there is one (no alternate art), the first listed otherwise.
  const plain = (list: Card[]) => list.find((c) => !(c as Card & { alt?: number }).alt) || list[0]

  const deck: Deck = {}
  const notFound: string[] = []
  const trimmed: string[] = []
  let title = ''
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  lines.forEach((line, i) => {
    if (/:$/.test(line) || /^(main|extra|side)\s*(deck)?$/i.test(line) || /^\d+\s*\/\s*\d+\s*cards?/i.test(line) || /^(total|cards?)\b/i.test(line)) return
    let m = /^(\d{1,2})\s*[x×]?\s+(.+)$/i.exec(line)
    let n = 0, rest = ''
    if (m) { n = Number(m[1]); rest = m[2] }
    else if ((m = /^(.+?)\s+[x×]?\s*(\d{1,2})$/i.exec(line))) { n = Number(m[2]); rest = m[1] }
    else {
      // The first line of a copied list is the deck name.
      if (i === 0) { title = line.slice(0, 60); return }
      notFound.push(line)
      return
    }
    if (!n) return
    rest = rest.replace(/^[x×]\s*/i, '').trim()
    let card: Card | undefined
    const tokens = rest.split(/\s+/)
    const numTok = tokens.find((t) => byNo.has(t.toUpperCase()) || byId.has(t.toLowerCase()))
    if (numTok) {
      const named = norm(tokens.filter((t) => t !== numTok).join(' '))
      if (byId.has(numTok.toLowerCase()) && !byNo.has(numTok.toUpperCase())) card = byId.get(numTok.toLowerCase())
      else {
        const list = byNo.get(numTok.toUpperCase())!
        // Two cards can share a number on the site (Mango and Greenbell): the name picks the right one.
        card = (named && list.filter((c) => norm(c.name) === named || norm(c.jp || '') === named).length ? plain(list.filter((c) => norm(c.name) === named || norm(c.jp || '') === named)) : plain(list))
      }
    } else {
      const named = norm(rest)
      const exact = byName.get(named)
      if (exact) card = plain(exact)
    }
    if (!card) { notFound.push(line); return }
    deck[card.id] = (deck[card.id] || 0) + n
  })

  // Keep inside the copy and type limits.
  const per = new Map<string, number>(), perType = new Map<string, number>()
  for (const [id, n0] of Object.entries(deck)) {
    const c = byId.get(id)!
    const k = game.copyKey(c)
    let n = Math.min(n0, game.maxCopies - (per.get(k) || 0))
    const lim = game.typeLimits[c.type]
    if (lim != null) n = Math.min(n, lim - (perType.get(c.type) || 0))
    if (n < n0) trimmed.push(`${c.name} (${n0} to ${Math.max(0, n)})`)
    if (n <= 0) { delete deck[id]; continue }
    deck[id] = n
    per.set(k, (per.get(k) || 0) + n)
    perType.set(c.type, (perType.get(c.type) || 0) + n)
  }
  const cards = Object.entries(deck).reduce((a, [id, n]) => a + (game.outside?.includes(byId.get(id)!.type) ? 0 : n), 0)
  return { deck, title, cards, notFound, trimmed }
}

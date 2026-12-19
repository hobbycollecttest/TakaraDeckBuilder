import type { VercelRequest, VercelResponse } from '@vercel/node'
import { gameOf, signedIn, sql } from '../lib/server.js'
import { addWin } from '../lib/unlocks.js'
import { addResult, fillArchetypes, playBack, withResults, type Setup } from '../lib/stats.js'
import { seasonsOf, withRanked } from '../lib/ranked.js'
import type { DeckStats, MatchupStats } from '../src/deckKey.js'

const one = (v: unknown) => (Array.isArray(v) ? v[0] : v)
const isKey = (v: string) => /^[0-9a-f]{16}$/.test(v)
const isIds = (v: unknown): v is string[] => Array.isArray(v) && v.length >= 30 && v.length <= 60 && v.every((x) => typeof x === 'string' && /^[A-Za-z0-9_-]{3,24}$/.test(x))

// Deck stats. Reading is open to everyone. A finished match against the Expert computer is reported by the
// player's browser; the server plays it back from its choices to check it really finished and who won.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!sql) return res.status(503).json({ error: 'Stats are not set up yet.' })
  try {
    if (req.method === 'POST') {
      res.setHeader('Cache-Control', 'no-store')
      const body = (req.body || {}) as Record<string, unknown>
      const game = gameOf(body.game)
      const s = body.setup as Setup | undefined
      const answers = body.answers
      if (!game || body.level !== 'expert' || !s || typeof s.seed !== 'number' || !Array.isArray(s.decks) || !isIds(s.decks[0]) || !isIds(s.decks[1])) return res.status(400).json({ error: 'Not a match that counts.' })
      if (!Array.isArray(answers) || answers.length < 12 || answers.length > 20000 || !answers.every((a) => Number.isInteger(a))) return res.status(400).json({ error: 'Not a match that counts.' })
      if (game === 'cookierun' || game === 'marvel') {
        const extras = (s as { extras?: unknown }).extras as string[][] | undefined
        if (game === 'cookierun' && !(Array.isArray(extras) && extras.length === 2 && extras.every((e) => Array.isArray(e) && e.length <= 6 && e.every((x) => typeof x === 'string')))) return res.status(400).json({ error: 'Not a match that counts.' })
        let won: boolean, first: boolean
        try {
          const m = game === 'cookierun'
            ? (await import('../src/sim/cr/engine.js')).Match.replay({ seed: s.seed, decks: [s.decks[0], s.decks[1]], extras: extras as [string[], string[]], names: ['You', 'CPU'], manualPay: [true, true], rps: true }, answers as number[])
            : (await import('../src/sim/mhr/engine.js')).MHR.replay({ seed: s.seed, decks: [s.decks[0], s.decks[1]], names: ['You', 'CPU'], rps: true, turnAttacks: true }, answers as number[])
          if (m.s.phase !== 'over' || m.s.winner == null) return res.status(400).json({ error: 'That match is not finished.' })
          won = m.s.winner === 0
          first = m.s.first === 0
        } catch { return res.status(400).json({ error: 'That match could not be played back.' }) }
        const { colorOf, shadowArchetype } = await import('../lib/archetype-shadow.js')
        const decks = [[...s.decks[0], ...(extras?.[0] ?? [])], [...s.decks[1], ...(extras?.[1] ?? [])]]
        const key = `x:${game}:${s.seed}:${answers.length}:${(answers as number[]).reduce((h, a) => (Math.imul(h, 31) + a + 7) >>> 0, 0)}`
        const fresh = await addResult({ key, game, mode: 'expert', mine: decks[0], theirs: decks[1], won, first,
          named: { tag: colorOf(game, decks[0]), opp: colorOf(game, decks[1]), arch: shadowArchetype(game, decks[0]), oppArch: shadowArchetype(game, decks[1]) } })
        if (fresh && won) await addWin((await signedIn(req.headers.authorization))?.id, game)
        return res.status(200).json({ ok: true })
      }
      const setup: Setup = { seed: s.seed, decks: [s.decks[0], s.decks[1]], names: ['You', 'CPU'], manualPay: game === 'horobeat' ? [!!s.manualPay?.[0], false] : undefined, rps: s.rps === true ? true : undefined }
      let played
      try { played = playBack(game, setup, answers as number[]) } catch { return res.status(400).json({ error: 'That match could not be played back.' }) }
      if (!played.over || played.winner == null || played.first == null) return res.status(400).json({ error: 'That match is not finished.' })
      // The same match sent twice (a reload on the result screen) counts once.
      const key = `x:${game}:${s.seed}:${answers.length}:${(answers as number[]).reduce((h, a) => (Math.imul(h, 31) + a + 7) >>> 0, 0)}`
      const fresh = await addResult({ key, game, mode: 'expert', mine: setup.decks[0], theirs: setup.decks[1], won: played.winner === 0, first: played.first === 0 })
      // A signed-in player's win counts toward Art Tickets (src/unlocks.ts).
      if (fresh && played.winner === 0) await addWin((await signedIn(req.headers.authorization))?.id, game)
      return res.status(200).json({ ok: true })
    }
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET, POST')
      return res.status(405).json({ error: 'Method not allowed' })
    }
    const game = gameOf(one(req.query.game)) || 'horobeat'

    // Matchups: how each deck archetype (lib/archetype.ts) does against each other one, this ranked season.
    // Only online games (player against player) and games against the Expert computer are ever recorded.
    if (one(req.query.matchups) || one(req.query.week)) {
      await fillArchetypes(game)
      const seasons = await seasonsOf(game)
      const now = seasons[seasons.length - 1]
      const start = now.season > 1
        ? (await withRanked(() => sql!`SELECT started_at FROM takaradecks_seasons WHERE game = ${game} AND season = ${now.season}`))[0]?.started_at ?? null
        : null
      const rows = await withResults(() => sql!`
        SELECT arch AS tag, opp_arch AS opp, count(*)::int AS g, sum(won::int)::int AS w, sum(CASE WHEN mode = 'online' THEN 1 ELSE 2 END)::int AS h FROM takaradecks_results
        WHERE game = ${game} AND arch <> '' AND opp_arch <> '' AND (${start}::timestamptz IS NULL OR created_at >= ${start}::timestamptz) GROUP BY arch, opp_arch`)
      // An online game has a row for each player, an Expert game one row: h counts half-games so the total is real games.
      const out: MatchupStats = {
        pairs: rows.map((r) => ({ tag: r.tag, opp: r.opp, g: r.g, w: r.w })),
        total: Math.round(rows.reduce((n, r) => n + (r.h as number), 0) / 2),
        season: now.name,
      }
      res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=86400')
      return res.status(200).json(out)
    }

    // All-time numbers for a list of decks, by key.
    const keys = String(one(req.query.keys) || '').split(',').filter(isKey).slice(0, 200)
    const stats: Record<string, DeckStats> = {}
    if (keys.length) {
      const rows = await withResults(() => sql!`
        SELECT deck, went_first, opp_tag, mode, count(*)::int AS g, sum(won::int)::int AS w FROM takaradecks_results
        WHERE game = ${game} AND deck = ANY(${keys}) GROUP BY deck, went_first, opp_tag, mode`)
      for (const r of rows) {
        const d = (stats[r.deck] ??= { g: 0, w: 0, first: { g: 0, w: 0 }, second: { g: 0, w: 0 }, vs: {}, online: 0 })
        d.g += r.g
        d.w += r.w
        const order = r.went_first ? d.first : d.second
        order.g += r.g
        order.w += r.w
        if (r.opp_tag) {
          const v = (d.vs[r.opp_tag] ??= { g: 0, w: 0 })
          v.g += r.g
          v.w += r.w
        }
        if (r.mode === 'online') d.online += r.g
      }
    }
    res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=3600')
    return res.status(200).json({ stats })
  } catch (err) {
    console.error('stats api failed', err instanceof Error ? err.message : err)
    res.setHeader('Cache-Control', 'no-store')
    return res.status(500).json({ error: 'Stats could not be loaded. Please try again.' })
  }
}

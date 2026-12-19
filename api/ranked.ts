import type { VercelRequest, VercelResponse } from '@vercel/node'
import { gameOf, isAdmin, signedIn, sql } from '../lib/server.js'
import { leaderboard, pastSeasons, ratingOf, seasonOf, startSeason } from '../lib/ranked.js'

// Ranked ladders (Jeff 2026-12-19). GET ?game=x: this season's top players, and the signed-in player's own rating
// and earlier seasons. POST { op: 'season', game }: the site owner starts a new season when a new main booster
// comes out, and every rating for that game starts again from Egg.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store')
  if (!sql) return res.status(503).json({ error: 'Ranked play is not set up yet.' })
  try {
    const user = await signedIn(req.headers.authorization)
    if (req.method === 'GET') {
      const game = gameOf(Array.isArray(req.query.game) ? req.query.game[0] : req.query.game)
      if (!game) return res.status(400).json({ error: 'Unknown game.' })
      const season = await seasonOf(game)
      const [top, me, past] = await Promise.all([
        leaderboard(game, season, 100),
        user ? ratingOf(user.id, game, season) : null,
        user ? pastSeasons(user.id, game, season) : [],
      ])
      return res.status(200).json({ game, season, top, me, past, admin: isAdmin(user) })
    }
    if (req.method === 'POST') {
      const body = (req.body || {}) as { op?: string; game?: string }
      const game = gameOf(body.game)
      if (body.op !== 'season' || !game) return res.status(400).json({ error: 'Unknown request.' })
      if (!isAdmin(user)) return res.status(403).json({ error: 'Only the site owner can start a new season.' })
      return res.status(200).json({ season: await startSeason(game) })
    }
    res.setHeader('Allow', 'GET, POST')
    return res.status(405).json({ error: 'Method not allowed' })
  } catch (err) {
    console.error('ranked api failed', err instanceof Error ? err.message : err)
    return res.status(500).json({ error: 'Something went wrong. Please try again.' })
  }
}

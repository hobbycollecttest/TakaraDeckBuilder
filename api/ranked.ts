import type { VercelRequest, VercelResponse } from '@vercel/node'
import { gameOf, isAdmin, signedIn, sql } from '../lib/server.js'
import { leaderboard, pastSeasons, ratingOf, seasonsOf, startSeason } from '../lib/ranked.js'

// Ranked ladders (Jeff 2026-12-19). GET ?game=x: this season's top players, and the signed-in player's own rating
// and earlier seasons. GET ?game=x&me=1: only the player's own rank, for the badge on the Play page (one small query).
// POST { op: 'season', game, name }: the site owner starts a new season, named after the new main booster, and every
// rating for that game starts again from Egg.
export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store')
  if (!sql) return res.status(503).json({ error: 'Ranked play is not set up yet.' })
  try {
    const user = await signedIn(req.headers.authorization)
    if (req.method === 'GET') {
      const game = gameOf(Array.isArray(req.query.game) ? req.query.game[0] : req.query.game)
      if (!game) return res.status(400).json({ error: 'Unknown game.' })
      const seasons = await seasonsOf(game)
      const { season, name } = seasons[seasons.length - 1]
      const names = Object.fromEntries(seasons.map((x) => [x.season, x.name]))
      if (req.query.me) return res.status(200).json({ game, season, name, me: user ? await ratingOf(user.id, game, season) : null })
      const [top, me, past] = await Promise.all([
        leaderboard(game, season, 100),
        user ? ratingOf(user.id, game, season) : null,
        user ? pastSeasons(user.id, game, season) : [],
      ])
      return res.status(200).json({ game, season, name, top, me, past: past.map((p) => ({ ...p, name: names[p.season] || `Season ${p.season}` })), admin: isAdmin(user) })
    }
    if (req.method === 'POST') {
      const body = (req.body || {}) as { op?: string; game?: string; name?: string }
      const game = gameOf(body.game)
      const name = typeof body.name === 'string' ? body.name.replace(/\s+/g, ' ').trim().slice(0, 80) : ''
      if (body.op !== 'season' || !game) return res.status(400).json({ error: 'Unknown request.' })
      if (!isAdmin(user)) return res.status(403).json({ error: 'Only the site owner can start a new season.' })
      if (!name) return res.status(400).json({ error: 'Type the name of the new booster.' })
      return res.status(200).json({ season: await startSeason(game, name) })
    }
    res.setHeader('Allow', 'GET, POST')
    return res.status(405).json({ error: 'Method not allowed' })
  } catch (err) {
    console.error('ranked api failed', err instanceof Error ? err.message : err)
    return res.status(500).json({ error: 'Something went wrong. Please try again.' })
  }
}

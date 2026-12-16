import type { VercelRequest, VercelResponse } from '@vercel/node'
import { randomBytes } from 'node:crypto'
import { cleanLabel, gameOf, signedIn, sql, withTable } from '../lib/server.js'

// Replays with their own link (Jeff 2026-12-16). A finished match is saved once and gets a short id, so
// tcgsimu.vercel.app/replay/<id> opens it on any device, signed in or not. Signed-in players also get their
// own list back, so Recent matches follows them from phone to computer.
// Only the match itself is shared: the decks, the shuffle seed, the names shown at the table and every choice.
// Who saved it (their account) is kept to build their own list and is never sent to anyone.
const MAX_BYTES = 60_000
const PAGE: Record<string, string> = { horobeat: '/play', haikyu: '/haikyu/play', cookierun: '/cookierun/play', marvel: '/marvel/play' }
const ABC = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const newId = () => [...randomBytes(9)].map((b) => ABC[b % ABC.length]).join('')
const goodId = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9]{6,16}$/.test(v)

/** What a list shows for one match: no decks or choices, those load when it is opened. */
const brief = (r: Record<string, unknown>) => {
  const d = (r.data || {}) as Record<string, unknown>
  return { id: r.id as string, game: r.game as string, winner: d.winner ?? null, vs: d.vs || '', level: d.level || '', me: d.me ?? 0, ended: d.ended || '', seed: (d.setup as { seed?: number } | undefined)?.seed, steps: Array.isArray(d.answers) ? d.answers.length : 0, when: new Date(r.created_at as string).getTime() }
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (!sql) return res.status(503).json({ error: 'Replays are not set up yet.' })

  if (req.method === 'GET') {
    // /replay/<id> lands here: send the visitor to the right game's page, which opens the replay.
    if (typeof req.query.go === 'string') {
      const id = req.query.go
      res.setHeader('Cache-Control', 'no-store')
      if (!goodId(id)) return res.redirect(302, '/')
      try {
        const rows = await withTable(() => sql!`SELECT game FROM takaradecks_replays WHERE id = ${id}`)
        const page = rows.length ? PAGE[rows[0].game as string] : ''
        return res.redirect(302, page ? `${page}?replay=${id}` : '/?replay=missing')
      } catch (err) {
        console.error(err)
        return res.redirect(302, '/')
      }
    }
    // One replay, for anyone with its link.
    if (typeof req.query.id === 'string') {
      const id = req.query.id
      if (!goodId(id)) return res.status(404).json({ error: 'This replay link is not right.' })
      try {
        const rows = await withTable(() => sql!`SELECT id, game, data, created_at FROM takaradecks_replays WHERE id = ${id}`)
        if (!rows.length) return res.status(404).json({ error: 'This replay could not be found.' })
        const d = rows[0].data as Record<string, unknown>
        // A replay never changes, so browsers and Vercel may keep it.
        res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=31536000, immutable')
        return res.status(200).json({ ...brief(rows[0]), setup: d.setup, answers: d.answers })
      } catch (err) {
        console.error(err)
        return res.status(500).json({ error: 'The replay could not be loaded. Please try again.' })
      }
    }
    // Your own matches, newest first, on any device you sign in on.
    res.setHeader('Cache-Control', 'no-store')
    const game = gameOf(req.query.game)
    if (!game) return res.status(400).json({ error: 'Unknown game.' })
    const user = await signedIn(req.headers.authorization)
    if (!user) return res.status(200).json({ replays: [] })
    try {
      const rows = await withTable(() => sql!`SELECT id, game, data, created_at FROM takaradecks_replays WHERE user_id = ${user.id} AND game = ${game} ORDER BY created_at DESC LIMIT 30`)
      return res.status(200).json({ replays: rows.map(brief) })
    } catch (err) {
      console.error(err)
      return res.status(500).json({ error: 'Your matches could not be loaded. Please try again.' })
    }
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }
  res.setHeader('Cache-Control', 'no-store')
  const body = (req.body || {}) as Record<string, unknown>
  const game = gameOf(body.game)
  const setup = body.setup
  const answers = body.answers
  if (!game || !setup || typeof setup !== 'object' || Array.isArray(setup) || !Array.isArray(answers) || !answers.every((a) => Number.isInteger(a))) return res.status(400).json({ error: 'The replay is not complete.' })
  const winner = body.winner === 0 || body.winner === 1 ? body.winner : null
  const data = { setup, answers, winner, vs: cleanLabel(body.vs, 60), level: cleanLabel(body.level, 20), me: body.me === 1 ? 1 : 0, ended: body.ended === 'conceded' ? 'conceded' : '' }
  const json = JSON.stringify(data)
  if (json.length > MAX_BYTES) return res.status(413).json({ error: 'This match is too long to save.' })
  const user = await signedIn(req.headers.authorization)
  try {
    for (let tries = 0; tries < 3; tries++) {
      const id = newId()
      const rows = await withTable(() => sql!`INSERT INTO takaradecks_replays (id, game, data, user_id) VALUES (${id}, ${game}, ${json}::jsonb, ${user?.id ?? null}) ON CONFLICT (id) DO NOTHING RETURNING id`)
      if (rows.length) return res.status(200).json({ id })
    }
    return res.status(500).json({ error: 'The replay could not be saved. Please try again.' })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ error: 'The replay could not be saved. Please try again.' })
  }
}

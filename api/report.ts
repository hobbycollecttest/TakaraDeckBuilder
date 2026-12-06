import type { VercelRequest, VercelResponse } from '@vercel/node'
import { cleanLabel, gameOf, isAdmin, signedIn, sql, withTable } from '../lib/server.js'

// A player reports a problem from the simulator. The report carries what they wrote and the match so far
// (the setup and the list of choices), which is enough to replay it step by step. No account is needed.
const MAX_BYTES = 60_000
const MAX_OPEN = 3000
const MAX_RECORDS = 4000

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store')
  if (!sql) return res.status(503).json({ error: 'Reports are not set up yet.' })
  // Reading reports and marking them handled is for the site owner only. Everyone else is simply told they are not an admin.
  if (req.method === 'GET' || req.method === 'PATCH') {
    const user = await signedIn(req.headers.authorization)
    if (!isAdmin(user)) return res.status(200).json({ admin: false })
    try {
      if (req.method === 'PATCH') {
        const b = (req.body || {}) as Record<string, unknown>
        if (!Number.isInteger(b.id) || typeof b.done !== 'boolean') return res.status(400).json({ error: 'Unknown report.' })
        await withTable(() => sql!`UPDATE takaradecks_reports SET done = ${b.done as boolean} WHERE id = ${b.id as number}`)
        return res.status(200).json({ admin: true, ok: true })
      }
      // Recorded games (see below) are kept out of the list of problem reports.
      const rows = await withTable(() => sql!`SELECT id, game, note, match, created_at, done FROM takaradecks_reports WHERE note NOT LIKE '[record]%' ORDER BY done, id DESC LIMIT 200`)
      return res.status(200).json({ admin: true, reports: rows.map((r) => ({ id: Number(r.id), game: r.game, note: r.note, match: r.match, createdAt: r.created_at, done: r.done })) })
    } catch (err) {
      console.error(err)
      return res.status(500).json({ error: 'The reports could not be loaded. Please try again.' })
    }
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST, PATCH')
    return res.status(405).json({ error: 'Method not allowed' })
  }
  const body = (req.body || {}) as Record<string, unknown>
  const game = gameOf(body.game)
  const note = typeof body.note === 'string' ? body.note.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, 1500) : ''
  const match = body.match as { setup?: unknown; answers?: unknown } | undefined
  if (!game || !note || !match || typeof match.setup !== 'object' || !Array.isArray(match.answers) || !match.answers.every((a) => Number.isInteger(a))) return res.status(400).json({ error: 'The report is not complete.' })
  const json = JSON.stringify(match)
  if (json.length > MAX_BYTES) return res.status(413).json({ error: 'This match is too long to send.' })
  // A finished game recorded for study, from any player. It holds the setup and every choice, so the whole game can be replayed with all cards open.
  // Saved as already handled so it never shows up as a problem, and the oldest records make room once there are MAX_RECORDS of them.
  if (body.record === true) {
    try {
      const rows = await withTable(() => sql!`INSERT INTO takaradecks_reports (game, note, match, build, done) VALUES (${game}, ${'[record] ' + note.replace(/^\[record\]\s*/, '')}, ${json}::jsonb, ${cleanLabel(body.build, 40)}, true) RETURNING id`)
      const id = Number(rows[0].id)
      if (id % 50 === 0) await sql!`DELETE FROM takaradecks_reports WHERE note LIKE '[record]%' AND id NOT IN (SELECT id FROM takaradecks_reports WHERE note LIKE '[record]%' ORDER BY id DESC LIMIT ${MAX_RECORDS})`
      return res.status(200).json({ recorded: true, id })
    } catch (err) {
      console.error(err)
      return res.status(500).json({ error: 'The game could not be recorded.' })
    }
  }
  try {
    // A ceiling on unread reports keeps the table small if someone sends rubbish.
    const open = await withTable(() => sql!`SELECT count(*)::int AS n FROM takaradecks_reports WHERE NOT done`)
    if ((open[0].n as number) >= MAX_OPEN) return res.status(429).json({ error: 'Too many reports are waiting. Please try again later.' })
    const rows = await sql!`INSERT INTO takaradecks_reports (game, note, match, build) VALUES (${game}, ${note}, ${json}::jsonb, ${cleanLabel(body.build, 40)}) RETURNING id`
    return res.status(200).json({ id: Number(rows[0].id) })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ error: 'The report could not be saved. Please try again.' })
  }
}

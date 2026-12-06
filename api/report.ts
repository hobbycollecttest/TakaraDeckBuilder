import type { VercelRequest, VercelResponse } from '@vercel/node'
import { cleanLabel, gameOf, sql, withTable } from '../lib/server.js'

// A player reports a problem from the simulator. The report carries what they wrote and the match so far
// (the setup and the list of choices), which is enough to replay it step by step. No account is needed.
const MAX_BYTES = 60_000
const MAX_OPEN = 3000

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ error: 'Method not allowed' })
  }
  if (!sql) return res.status(503).json({ error: 'Reports are not set up yet.' })
  const body = (req.body || {}) as Record<string, unknown>
  const game = gameOf(body.game)
  const note = typeof body.note === 'string' ? body.note.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, 1500) : ''
  const match = body.match as { setup?: unknown; answers?: unknown } | undefined
  if (!game || !note || !match || typeof match.setup !== 'object' || !Array.isArray(match.answers) || !match.answers.every((a) => Number.isInteger(a))) return res.status(400).json({ error: 'The report is not complete.' })
  const json = JSON.stringify(match)
  if (json.length > MAX_BYTES) return res.status(413).json({ error: 'This match is too long to send.' })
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

import type { VercelRequest, VercelResponse } from '@vercel/node'
import { cleanLabel, gameOf, isAdmin, signedIn, sql, withTable } from '../lib/server.js'

// A player reports a problem from the simulator. The report carries what they wrote and the match so far
// (the setup and the list of choices), which is enough to replay it step by step. No account is needed.
const MAX_BYTES = 60_000
const MAX_OPEN = 3000

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store')
  if (!sql) return res.status(503).json({ error: 'Reports are not set up yet.' })
  // Reading reports and marking them handled is for the site owner only. Everyone else is simply told they are not an admin.
  if (req.method === 'GET' || req.method === 'PATCH') {
    const user = await signedIn(req.headers.authorization)
    if (!isAdmin(user)) return res.status(200).json({ admin: false })
    try {
      // The review page: the finished matches of one game, read from the saved replays (Jeff 2026-12-18: the separate recorded games are gone,
      // the replays already hold every finished match). Online matches are left out. The id is the replay's link id.
      if (req.method === 'GET' && typeof req.query.records === 'string') {
        const g = gameOf(req.query.records)
        if (!g) return res.status(400).json({ error: 'Unknown game.' })
        const rows = await withTable(() => sql!`SELECT id, data, created_at FROM takaradecks_replays WHERE game = ${g} AND coalesce(data->>'level', '') <> 'online' ORDER BY created_at DESC LIMIT 300`)
        return res.status(200).json({ admin: true, records: rows.map((r) => {
          const d = (r.data || {}) as { setup?: unknown; answers?: number[]; winner?: number | null; me?: number; level?: string; ended?: string }
          const me = d.me === 1 ? 1 : 0
          const who = d.winner == null ? 'none' : d.winner === me ? 'player' : 'cpu'
          const note = `winner=${who} level=${d.level || ''}${d.ended ? ` ${d.ended}` : ''}`
          return { id: r.id, note, match: { setup: d.setup, answers: d.answers || [], me, level: d.level || '', winner: d.winner ?? null }, createdAt: r.created_at }
        }) })
      }
      if (req.method === 'GET' && typeof req.query.reviews === 'string') {
        const g = gameOf(req.query.reviews)
        if (!g) return res.status(400).json({ error: 'Unknown game.' })
        const rows = await withTable(() => sql!`SELECT id, match, created_at FROM takaradecks_reports WHERE game = ${g} AND note LIKE '[review]%' ORDER BY id DESC LIMIT 3000`)
        return res.status(200).json({ admin: true, reviews: rows.map((r) => ({ id: Number(r.id), review: r.match, createdAt: r.created_at })) })
      }
      if (req.method === 'PATCH') {
        const b = (req.body || {}) as Record<string, unknown>
        if (!Number.isInteger(b.id) || typeof b.done !== 'boolean') return res.status(400).json({ error: 'Unknown report.' })
        await withTable(() => sql!`UPDATE takaradecks_reports SET done = ${b.done as boolean} WHERE id = ${b.id as number}`)
        return res.status(200).json({ admin: true, ok: true })
      }
      // Recorded games (see below) are kept out of the list of problem reports.
      const rows = await withTable(() => sql!`SELECT id, game, note, match, created_at, done FROM takaradecks_reports WHERE note NOT LIKE '[record]%' AND note NOT LIKE '[review]%' ORDER BY done, id DESC LIMIT 200`)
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
  // The site owner's answer on the review page: at one choice of a recorded game, does the bot's move agree with theirs, and why.
  // Kept with the records, as already handled, so the daily bot study can read it.
  if (body.review && typeof body.review === 'object') {
    const user = await signedIn(req.headers.authorization)
    if (!isAdmin(user)) return res.status(403).json({ error: 'Only the site owner can save reviews.' })
    const r = body.review as Record<string, unknown>
    if (!game || !(Number.isInteger(r.record) || (typeof r.record === 'string' && /^[A-Za-z0-9]{6,16}$/.test(r.record))) || !Number.isInteger(r.step)) return res.status(400).json({ error: 'The review is not complete.' })
    const json = JSON.stringify(r)
    if (json.length > 20_000) return res.status(413).json({ error: 'This review is too long.' })
    try {
      const rows = await withTable(() => sql!`INSERT INTO takaradecks_reports (game, note, match, build, done) VALUES (${game}, ${`[review] game ${r.record} step ${r.step} ${r.agree === true ? 'agree' : r.agree === false ? 'disagree' : ''}`.trim()}, ${json}::jsonb, ${cleanLabel(body.build, 40)}, true) RETURNING id`)
      return res.status(200).json({ saved: true, id: Number(rows[0].id) })
    } catch (err) {
      console.error(err)
      return res.status(500).json({ error: 'The review could not be saved. Please try again.' })
    }
  }
  const note = typeof body.note === 'string' ? body.note.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').trim().slice(0, 1500) : ''
  const match = body.match as { setup?: unknown; answers?: unknown } | undefined
  if (!game || !note || !match || typeof match.setup !== 'object' || !Array.isArray(match.answers) || !match.answers.every((a) => Number.isInteger(a))) return res.status(400).json({ error: 'The report is not complete.' })
  const json = JSON.stringify(match)
  if (json.length > MAX_BYTES) return res.status(413).json({ error: 'This match is too long to send.' })
  // Recorded games are gone (Jeff 2026-12-18): finished matches are read from the replays. A page still open from before may send one; it is dropped, not kept as a problem report.
  if (body.record === true) return res.status(200).json({ recorded: false })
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

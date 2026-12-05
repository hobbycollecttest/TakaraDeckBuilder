import type { VercelRequest, VercelResponse } from '@vercel/node'

// CookieRun card pictures live on the official site, which a browser will show but will not let a page
// draw into a picture of its own. The deck picture asks for them through here instead. Each picture is
// kept by Vercel's network after the first request, so it is fetched from the official site once.
const HOST = 'https://cookierunbraverse.com/data/en_storage/'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const id = Array.isArray(req.query.id) ? req.query.id[0] : req.query.id
  if (req.method !== 'GET' || !id || !/^[A-Za-z0-9_-]{8,48}$/.test(id)) return res.status(404).end()
  try {
    const got = await fetch(`${HOST}${id}.webp`)
    const type = got.headers.get('content-type') || ''
    if (!got.ok || !type.startsWith('image/')) return res.status(404).end()
    const body = Buffer.from(await got.arrayBuffer())
    if (body.length > 2_000_000) return res.status(404).end()
    res.setHeader('Content-Type', type)
    res.setHeader('Cache-Control', 'public, max-age=31536000, s-maxage=31536000, immutable')
    return res.status(200).send(body)
  } catch {
    return res.status(502).end()
  }
}

import type { VercelRequest, VercelResponse } from '@vercel/node'

// CookieRun card pictures live on the official site, which a browser will show but will not let a page
// draw into a picture of its own. The deck picture asks for them through here instead. Each picture is
// kept by Vercel's network after the first request, so it is fetched from the official site once.
const HOST = 'https://cookierunbraverse.com/data/en_storage/'
// Marvel Hero Rush pictures are kept on Hobby Collect's picture store, named by a hex key.
const MARVEL = 'https://fgwemz4ljwcf6j6h.public.blob.vercel-storage.com/images/'

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const id = Array.isArray(req.query.id) ? req.query.id[0] : req.query.id
  const marvel = (Array.isArray(req.query.g) ? req.query.g[0] : req.query.g) === 'marvel'
  if (req.method !== 'GET' || !id || !(marvel ? /^[0-9a-f]{20,64}$/ : /^[A-Za-z0-9_-]{8,48}$/).test(id)) return res.status(404).end()
  try {
    const got = await fetch(`${marvel ? MARVEL : HOST}${id}.webp`)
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

import { neon } from '@neondatabase/serverless'
import { createRemoteJWKSet, jwtVerify } from 'jose'

export const MAX_DECKS = 50
// Deck size and the most copies of one card, for each game.
// `extra` is how many more cards may sit beside the deck (CookieRun's Extra Deck).
export const GAMES: Record<string, { size: number; copies: number; extra?: number }> = { horobeat: { size: 50, copies: 4 }, haikyu: { size: 40, copies: 40 }, cookierun: { size: 60, copies: 4, extra: 6 }, marvel: { size: 50, copies: 3 } }
export const gameOf = (v: unknown) => (typeof v === 'string' && Object.prototype.hasOwnProperty.call(GAMES, v) ? v : null)
const MAX_ENTRIES = 120

const authBase = process.env.NEON_AUTH_BASE_URL || ''
const jwks = authBase ? createRemoteJWKSet(new URL(`${authBase}/.well-known/jwks.json`)) : null
const origin = authBase ? new URL(authBase).origin : ''
export const sql = process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null
export const configured = Boolean(sql && jwks)

// Creates the table, or adds the columns newer versions need. Only runs when a query finds something missing.
async function setup() {
  await sql!`
    CREATE TABLE IF NOT EXISTS takaradecks_decks (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id text NOT NULL,
      game text NOT NULL,
      name text NOT NULL,
      cards jsonb NOT NULL,
      updated_at timestamptz NOT NULL DEFAULT now()
    )`
  await sql!`ALTER TABLE takaradecks_decks ADD COLUMN IF NOT EXISTS is_public boolean NOT NULL DEFAULT false`
  await sql!`ALTER TABLE takaradecks_decks ADD COLUMN IF NOT EXISTS author text NOT NULL DEFAULT ''`
  // The card the player features on the deck (its card id), shown on public decks.
  await sql!`ALTER TABLE takaradecks_decks ADD COLUMN IF NOT EXISTS cover text NOT NULL DEFAULT ''`
  await sql!`CREATE TABLE IF NOT EXISTS takaradecks_users (user_id text PRIMARY KEY, username text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())`
  // Usernames are unique whatever the capitals: "Leo" and "leo" are the same name.
  await sql!`CREATE UNIQUE INDEX IF NOT EXISTS takaradecks_users_name ON takaradecks_users (lower(username))`
  // One row per player per deck they liked.
  await sql!`CREATE TABLE IF NOT EXISTS takaradecks_likes (deck_id uuid NOT NULL, user_id text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY (deck_id, user_id))`
  await sql!`CREATE INDEX IF NOT EXISTS takaradecks_likes_user ON takaradecks_likes (user_id)`
  await sql!`CREATE INDEX IF NOT EXISTS takaradecks_decks_user ON takaradecks_decks (user_id, updated_at DESC)`
  await sql!`CREATE INDEX IF NOT EXISTS takaradecks_decks_public ON takaradecks_decks (game, updated_at DESC) WHERE is_public`
  // Problem reports from the simulators: what the player wrote and the match up to that point, so it can be replayed.
  await sql!`CREATE TABLE IF NOT EXISTS takaradecks_reports (id bigserial PRIMARY KEY, game text NOT NULL, note text NOT NULL, match jsonb NOT NULL, build text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(), done boolean NOT NULL DEFAULT false)`
  // Replays with their own link (Jeff 2026-12-16): one row per finished match, opened by its short id.
  // user_id is the player who saved it, when signed in, so their list follows them to any device. It is never sent back to anyone.
  await sql!`CREATE TABLE IF NOT EXISTS takaradecks_replays (id text PRIMARY KEY, game text NOT NULL, data jsonb NOT NULL, user_id text, created_at timestamptz NOT NULL DEFAULT now())`
  await sql!`CREATE INDEX IF NOT EXISTS takaradecks_replays_user ON takaradecks_replays (user_id, game, created_at DESC) WHERE user_id IS NOT NULL`
}

const missing = (err: unknown) => {
  const e = err as { code?: string; message?: string }
  return e?.code === '42P01' || e?.code === '42703' || /does not exist/i.test(e?.message || '')
}
export async function withTable<T>(run: () => Promise<T>): Promise<T> {
  try {
    return await run()
  } catch (err) {
    if (!missing(err)) throw err
    await setup()
    return run()
  }
}

// Signed-in players send the token Neon Auth issued them; it is checked against Neon's public keys.
export async function signedIn(authorization: string | undefined) {
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : ''
  if (!token || !jwks) return null
  try {
    const { payload } = await jwtVerify(token, jwks, { algorithms: ['EdDSA'], issuer: origin, audience: origin })
    if (typeof payload.sub !== 'string' || !payload.sub) return null
    return { id: payload.sub, name: typeof payload.name === 'string' ? payload.name : '' }
  } catch {
    return null
  }
}

export function cleanCards(value: unknown, maxCopies: number) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null
  const entries = Object.entries(value as Record<string, unknown>)
  if (!entries.length || entries.length > MAX_ENTRIES) return null
  const cards: Record<string, number> = {}
  // Card ids can hold capitals and an alt-art suffix (MARVEL HERO RUSH: BP01-001_1).
  for (const [id, n] of entries) {
    if (!/^[A-Za-z0-9_-]{3,24}$/.test(id) || !Number.isInteger(n) || (n as number) < 1 || (n as number) > maxCopies) return null
    cards[id] = n as number
  }
  return cards
}

// eslint-disable-next-line no-control-regex
export const cleanLabel = (value: unknown, max: number) => (typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max) : '')
export const USERNAME = /^[A-Za-z0-9_.-]{3,20}$/
export async function usernameOf(userId: string) {
  const rows = await withTable(() => sql!`SELECT username FROM takaradecks_users WHERE user_id = ${userId}`)
  return rows.length ? (rows[0].username as string) : ''
}
// Who may read problem reports: the site owner's account (EcoEco). More ids can be added with ADMIN_USER_IDS, comma separated.
const ADMINS = new Set(['4eed4a2b-da3c-4917-9f44-0ea1e41d2265', ...(process.env.ADMIN_USER_IDS || '').split(',').map((x) => x.trim()).filter(Boolean)])
export const isAdmin = (user: { id: string } | null) => !!user && ADMINS.has(user.id)
export const isUuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)

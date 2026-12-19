import { accessToken } from './auth'
import type { Unlocks } from './unlocks'

export type CloudDeck = { id: string; name: string; cards: Record<string, number>; isPublic: boolean; cover?: string; updatedAt: string }
export type PublicDeck = { id: string; name: string; author: string; cards: Record<string, number>; cover?: string; updatedAt: string; likes: number }

export class ApiError extends Error {
  needsUsername = false
}

async function call<T>(method: string, body?: unknown, query = '', path = '/api/decks'): Promise<T> {
  const token = await accessToken()
  if (!token) throw new Error('Please sign in again')
  const res = await fetch(`${path}${query}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = (await res.json().catch(() => ({}))) as { error?: string; needsUsername?: boolean }
  if (!res.ok) {
    const err = new ApiError(data.error || 'Something went wrong. Please try again.')
    err.needsUsername = data.needsUsername === true
    throw err
  }
  return data as T
}

export const listDecks = (game: string) => call<{ decks: CloudDeck[]; username?: string }>('GET', undefined, `?game=${game}`).then((r) => ({ decks: r.decks, username: r.username || '' }))
export const saveUsername = (username: string) => call<{ username: string }>('PUT', { username }, '', '/api/profile').then((r) => r.username)
export const saveDeck = (deck: { game: string; id?: string; name: string; cards: Record<string, number>; isPublic: boolean; cover?: string }) =>
  call<{ deck: CloudDeck }>('PUT', deck).then((r) => r.deck)
export const deleteDeck = (id: string) => call<{ ok: true }>('DELETE', undefined, `?id=${encodeURIComponent(id)}`)

// Anyone can browse public decks, signed in or not.
export async function listPublicDecks(game: string): Promise<PublicDeck[]> {
  const res = await fetch(`/api/public-decks?game=${game}`)
  const data = (await res.json().catch(() => ({}))) as { decks?: PublicDeck[]; error?: string }
  if (!res.ok || !data.decks) throw new Error(data.error || 'Public decks could not be loaded. Please try again.')
  return data.decks.map((d) => ({ ...d, likes: d.likes || 0 }))
}

// The decks you liked, each with its up-to-date number of likes.
export const listLiked = (game: string) => call<{ liked: Record<string, number> }>('GET', undefined, `?game=${game}&me=1`, '/api/public-decks').then((r) => r.liked || {})
export const likeDeck = (id: string, like: boolean) => call<{ likes: number; liked: boolean }>('POST', { id, like }, '', '/api/public-decks')

// Problem reports from the simulators. Only the site owner gets the list; everyone else gets admin: false.
export type Report = { id: number; game: string; note: string; match: { setup: unknown; answers: number[]; level?: string; turn?: number; waiting?: { kind: string; text: string } | null; lastLog?: string[] }; createdAt: string; done: boolean }
export const listReports = () => call<{ admin: boolean; reports?: Report[] }>('GET', undefined, '', '/api/report')
/** Saves a finished game for study: the setup and every choice, which replays the whole game with all cards open. No account is needed. */
export const markReport = (id: number, done: boolean) => call<{ ok?: boolean }>('PATCH', { id, done }, '', '/api/report')

// Art Tickets and unlocked alternate art (src/unlocks.ts).
export const getUnlocks = (game: string) => call<Unlocks>('GET', undefined, `?game=${game}`, '/api/profile')
export const unlockCard = (game: string, id: string) => call<Unlocks>('POST', { game, id }, '', '/api/profile')

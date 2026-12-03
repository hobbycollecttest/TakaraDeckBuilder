// Match replays. A match is fully described by its setup (decks, shuffle seed, names) and the list of
// choices made, so a replay is just those two things played back. They are kept in this browser for the
// last few matches, and can be shared as a link that holds the whole match, squeezed small.
import { type Side } from '../sim/engine'
import { store } from '../game'

/** Works for both games: HORO-BEAT adds how each player pays Ena, Haikyu has nothing extra. */
export type Setup = { seed: number; decks: [string[], string[]]; names: [string, string]; manualPay?: [boolean, boolean] }
export type Replay = { setup: Setup; answers: number[]; when: number; winner: Side | null; vs: string }
type Game = 'horobeat' | 'haikyu'
const KEY: Record<Game, string> = { horobeat: 'hb.replays', haikyu: 'haikyu.replays' }
const PAGE: Record<Game, string> = { horobeat: '/play', haikyu: '/haikyu/play' }
const KEEP = 10

export function recentReplays(game: Game = 'horobeat'): Replay[] {
  const list = store.get<Replay[]>(KEY[game], [])
  return Array.isArray(list) ? list.filter((r) => r && r.setup && Array.isArray(r.answers)) : []
}

/** Keep a finished match. The same match saved twice (a reload on the result screen) is kept once. */
export function keepReplay(r: Replay, game: Game = 'horobeat') {
  const same = (a: Replay) => a.setup.seed === r.setup.seed && a.answers.length === r.answers.length && a.setup.names.join() === r.setup.names.join()
  const list = [r, ...recentReplays(game).filter((a) => !same(a))].slice(0, KEEP)
  store.set(KEY[game], list)
}

const b64url = (bytes: Uint8Array) => {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
const unb64url = (s: string) => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(bin, (c) => c.charCodeAt(0))
}
async function squeeze(text: string, how: 'compress' | 'decompress', bytes?: Uint8Array) {
  const stream = how === 'compress'
    ? new Blob([text]).stream().pipeThrough(new CompressionStream('deflate-raw'))
    : new Blob([bytes!.slice().buffer as ArrayBuffer]).stream().pipeThrough(new DecompressionStream('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** A link that opens this match as a replay on any device. */
export async function replayLink(r: Pick<Replay, 'setup' | 'answers'>, game: Game = 'horobeat') {
  const body = JSON.stringify({ v: 1, s: r.setup, a: r.answers })
  const packed = typeof CompressionStream === 'function' ? 'z' + b64url(await squeeze(body, 'compress')) : 'j' + b64url(new TextEncoder().encode(body))
  return `${location.origin}${PAGE[game]}#replay=${packed}`
}

/** Read a replay from a link. Null when the link is broken or not a replay. */
export async function readReplayLink(hash: string): Promise<Pick<Replay, 'setup' | 'answers'> | null> {
  const raw = new URLSearchParams(hash.replace(/^#/, '')).get('replay')
  if (!raw) return null
  try {
    const bytes = unb64url(raw.slice(1))
    const text = raw[0] === 'z' ? new TextDecoder().decode(await squeeze('', 'decompress', bytes)) : new TextDecoder().decode(bytes)
    const data = JSON.parse(text) as { v: number; s: Setup; a: number[] }
    if (!data || !data.s || !Array.isArray(data.s.decks) || !Array.isArray(data.a)) return null
    return { setup: data.s, answers: data.a.filter((n) => Number.isInteger(n)) }
  } catch {
    return null
  }
}

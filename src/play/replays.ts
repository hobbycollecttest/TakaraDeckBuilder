// Recent matches and replay links, the same for every game (Jeff 2026-12-16).
// A finished match is saved on the site and gets a short link, tcgsimu.vercel.app/replay/<id>, that opens it on
// any device, signed in or not. This browser keeps a list of your last matches; when you are signed in, the
// matches saved from your other devices are added to it.
import { store } from '../game'
import { accessToken } from '../auth'

export type GameKey = 'horobeat' | 'haikyu' | 'cookierun' | 'marvel'
/** One match in the list. `winner` is the seat that won, `me` the seat the player sat in. */
export type Recent = { id?: string; game: GameKey; when: number; winner: 0 | 1 | null; me: 0 | 1; vs: string; level?: string; ended?: string; setup?: unknown; answers?: number[]; /** The shuffle seed and number of choices, to spot the same match twice. */ seed?: number; steps?: number }
/** A match ready to be watched: the setup and every choice. */
export type Loaded = Recent & { setup: unknown; answers: number[] }

const KEEP = 30
const key = (g: GameKey) => `replays.${g}`
// Lists kept before replays had links: HORO-BEAT and Haikyu kept 10, CookieRun and Marvel only the last match.
const OLD_LIST: Partial<Record<GameKey, string>> = { horobeat: 'hb.replays', haikyu: 'haikyu.replays' }
const OLD_LAST: Partial<Record<GameKey, string>> = { cookierun: 'cookierun.last', marvel: 'marvel.last' }

type OldReplay = { setup: unknown; answers: number[]; when: number; winner: 0 | 1 | null; vs: string }
type OldSave = { setup: unknown; answers: number[]; level?: string }

/** This browser's list, newest first, with the matches kept before links existed. */
export function localRecent(game: GameKey): Recent[] {
  const list = store.get<Recent[]>(key(game), [])
  const mine = Array.isArray(list) ? list.filter((r) => r && (r.id || (r.setup && Array.isArray(r.answers)))) : []
  const old: Recent[] = []
  const ol = OLD_LIST[game] ? store.get<OldReplay[]>(OLD_LIST[game]!, []) : []
  if (Array.isArray(ol)) for (const r of ol) if (r && r.setup && Array.isArray(r.answers)) old.push({ game, when: r.when || 0, winner: r.winner ?? null, me: 0, vs: r.vs || '', setup: r.setup, answers: r.answers })
  const last = OLD_LAST[game] ? store.get<OldSave | null>(OLD_LAST[game]!, null) : null
  if (last && last.setup && Array.isArray(last.answers)) old.push({ game, when: 0, winner: null, me: 0, vs: last.level ? `CPU (${last.level})` : 'CPU', level: last.level, setup: last.setup, answers: last.answers })
  // A match already in the new list is not shown twice.
  const fresh = old.filter((o) => !mine.some((r) => same(r, o)))
  return [...mine, ...fresh].sort((a, b) => b.when - a.when).slice(0, KEEP)
}

const seedOf = (s: unknown) => (s && typeof s === 'object' ? (s as { seed?: number }).seed : undefined)
/** A match with its seed and length written down, so it can be recognised once its setup is no longer kept. */
const sig = (r: Recent): Recent => ({ ...r, seed: r.seed ?? seedOf(r.setup), steps: r.steps ?? r.answers?.length })
const same = (a: Recent, b: Recent) => {
  if (a.id && b.id) return a.id === b.id
  const x = sig(a), y = sig(b)
  return x.seed != null && x.seed === y.seed && x.steps === y.steps
}

function remember(r: Recent) {
  const list = store.get<Recent[]>(key(r.game), [])
  const rest = (Array.isArray(list) ? list : []).filter((a) => a && !same(a, r))
  // Matches with a link keep only their id here; the rest keep the whole match until it can be saved.
  const e = sig(r)
  store.set(key(r.game), [e.id ? { ...e, setup: undefined, answers: undefined } : e, ...rest].slice(0, KEEP))
}

async function auth(): Promise<Record<string, string>> {
  try {
    const t = await accessToken()
    return t ? { Authorization: `Bearer ${t}` } : {}
  } catch {
    return {}
  }
}

// Saves still on their way, so a match asked for its link while it is being saved is not saved twice.
const pending = new Map<string, Promise<string | null>>()
const tag = (r: Recent) => { const x = sig(r); return `${r.game}:${x.seed}:${x.steps}` }

/** Save a finished match: kept in this browser at once, then on the site to get its link. Gives the link's id, or null when offline. */
export function saveMatch(r: Loaded): Promise<string | null> {
  const t = tag(r)
  const was = pending.get(t)
  if (was) return was
  const p = send(r)
  pending.set(t, p)
  void p.then((id) => { if (!id) pending.delete(t) })
  return p
}
async function send(r: Loaded): Promise<string | null> {
  const entry: Recent = { ...r, when: r.when || Date.now() }
  remember(entry)
  try {
    const res = await fetch('/api/replay', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await auth()) }, body: JSON.stringify({ game: r.game, setup: r.setup, answers: r.answers, winner: r.winner, vs: r.vs, level: r.level, me: r.me, ended: r.ended }) })
    const data = (await res.json().catch(() => ({}))) as { id?: string }
    if (!res.ok || !data.id) return null
    remember({ ...entry, id: data.id })
    return data.id
  } catch {
    return null
  }
}

/** Fewer choices than this and the match had barely begun (rock paper scissors, keeping a hand): not kept. */
const MIN_LEFT = 6
/** A match given up before its end is kept too, marked Left (Jeff 2026-12-16): Concede and leave, a new match started
 *  over one that was still going, or an online room left. The other side counts as the winner. */
export function keepLeft(r: { game: GameKey; setup: unknown; answers: number[]; me?: 0 | 1; vs: string; level?: string }) {
  if (!Array.isArray(r.answers) || r.answers.length < MIN_LEFT) return
  const me = r.me ?? 0
  void saveMatch({ ...r, me, answers: [...r.answers], when: Date.now(), winner: (1 - me) as 0 | 1, ended: 'conceded' })
}

/** Your list: this browser's matches, plus the ones saved from your other devices when you are signed in. */
export async function recentMatches(game: GameKey): Promise<Recent[]> {
  const here = localRecent(game)
  const h = await auth()
  if (!h.Authorization) return here
  try {
    const res = await fetch(`/api/replay?game=${game}`, { headers: h })
    const data = (await res.json().catch(() => ({}))) as { replays?: Recent[] }
    const there = (data.replays || []).filter((r) => !here.some((x) => same(x, r) || x.id === r.id))
    return [...here, ...there].sort((a, b) => b.when - a.when).slice(0, KEEP)
  } catch {
    return here
  }
}

/** A match ready to watch: from the list (when this browser still has it) or from the site by its id. */
export async function loadMatch(r: Recent | string): Promise<Loaded | null> {
  if (typeof r !== 'string' && r.setup && Array.isArray(r.answers)) return r as Loaded
  const id = typeof r === 'string' ? r : r.id
  if (!id) return null
  try {
    const res = await fetch(`/api/replay?id=${encodeURIComponent(id)}`)
    if (!res.ok) return null
    const data = (await res.json()) as Loaded
    return data && data.setup && Array.isArray(data.answers) ? { ...data, id } : null
  } catch {
    return null
  }
}

/** The link to share. */
export const replayUrl = (id: string) => `${location.origin}/replay/${id}`

/** The link for a match, saving it first when it has none yet (an older match, or one saved while offline). */
export async function linkFor(r: Loaded): Promise<string | null> {
  if (r.id) return replayUrl(r.id)
  const saved = (pending.get(tag(r)) ? await pending.get(tag(r)) : null) || localRecent(r.game).find((x) => x.id && same(x, sig(r)))?.id
  if (saved) return replayUrl(saved)
  const id = await saveMatch(r)
  return id ? replayUrl(id) : null
}

/** The replay id in this page's address (?replay=<id>), if any. */
export const replayInUrl = () => {
  const id = new URLSearchParams(location.search).get('replay')
  return id && /^[A-Za-z0-9]{6,16}$/.test(id) ? id : null
}
/** While a replay is open, the address bar shows its link; it goes back when the replay closes. */
export function showInUrl(id: string | null | undefined) {
  const url = new URL(location.href)
  if (id) url.searchParams.set('replay', id)
  else url.searchParams.delete('replay')
  if (!id && url.hash.includes('replay=')) url.hash = ''
  history.replaceState(null, '', url)
}

/** Copy text, falling back to a prompt where the clipboard is blocked. */
export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    window.prompt('Copy this link', text)
    return false
  }
}

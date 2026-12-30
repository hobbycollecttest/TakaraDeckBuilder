// A tab left open keeps running the game (and the computer player) it was opened with, even after a new version is live
// (replay pbCAMjLVb: a match of 2026-12-27 played against a CPU from before 2026-12-20). Jeff's yes, 2026-12-30: before a new
// match against the computer starts, the site looks for a newer version and loads it. The new match is already saved, so the
// page comes back straight into it. Matches in progress are never interrupted, and with no answer in time the match just starts.
const RESUME = 'tcgsimu.freshStart'
const LAST = 'tcgsimu.freshAt'
const WAIT = 1500
const AGAIN = 10 * 60 * 1000

const files = (doc: Document) => [...doc.querySelectorAll('script[type="module"][src]')].map((s) => s.getAttribute('src')!).filter((s) => /\/assets\//.test(s)).map((s) => s.slice(s.lastIndexOf('/') + 1))

async function stale(): Promise<boolean> {
  const mine = files(document)
  if (!mine.length) return false
  const stop = new AbortController()
  const timer = setTimeout(() => stop.abort(), WAIT)
  try {
    const res = await fetch(location.pathname, { cache: 'no-store', signal: stop.signal })
    if (!res.ok) return false
    const now = files(new DOMParser().parseFromString(await res.text(), 'text/html'))
    return now.length > 0 && mine.some((f) => !now.includes(f))
  } catch { return false } finally { clearTimeout(timer) }
}

let busy = false
/** Call once the new match is saved under `key`. Runs `go`, or loads the newest version, which opens the match itself. */
export async function startFresh(key: string, go: () => void) {
  if (busy) return
  busy = true
  try {
    // At most one reload in ten minutes, so a slow rollout can never loop.
    if (Date.now() - Number(sessionStorage.getItem(LAST) || 0) > AGAIN && (await stale())) {
      sessionStorage.setItem(LAST, String(Date.now()))
      sessionStorage.setItem(RESUME, key)
      location.reload()
      return
    }
  } catch { /* no session storage: just start */ } finally { busy = false }
  go()
}

/** True when the page was just reloaded by startFresh for this game: open the saved match at once. */
export const freshStart = (key: string) => { try { return sessionStorage.getItem(RESUME) === key } catch { return false } }
export const freshDone = () => { try { sessionStorage.removeItem(RESUME) } catch { /* nothing to clear */ } }

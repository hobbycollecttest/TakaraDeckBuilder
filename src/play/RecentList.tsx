// Recent matches in every game's lobby (Jeff 2026-12-16): each one can be watched again or its link copied to share.
import { useEffect, useState } from 'react'
import { copyText, linkFor, loadMatch, localRecent, recentMatches, type GameKey, type Loaded, type Recent } from './replays'

export function RecentList({ game, onWatch, empty }: { game: GameKey; onWatch: (r: Loaded) => void; empty: string }) {
  const [list, setList] = useState<Recent[]>(() => localRecent(game))
  const [note, setNote] = useState<{ i: number; text: string } | null>(null)
  useEffect(() => { let on = true; void recentMatches(game).then((l) => { if (on) setList(l) }); return () => { on = false } }, [game])
  const say = (i: number, text: string) => { setNote({ i, text }); setTimeout(() => setNote((n) => (n && n.i === i ? null : n)), 2500) }
  const watch = async (r: Recent, i: number) => {
    const m = await loadMatch(r)
    if (m) onWatch(m)
    else say(i, 'Could not load')
  }
  const share = async (r: Recent, i: number) => {
    say(i, 'Making link…')
    const m = await loadMatch(r)
    const url = m ? await linkFor(m) : null
    if (!url) return say(i, 'Try again')
    if (m && !r.id) setList((l) => l.map((x, k) => (k === i ? { ...x, id: url.split('/').pop() } : x)))
    say(i, (await copyText(url)) ? 'Link copied' : 'Link ready')
  }
  if (!list.length) return <section className="recent blk-recent none"><h2>Recent matches</h2><p className="fine">{empty}</p></section>
  return (
    <section className="recent blk-recent">
      <h2>Recent matches</h2>
      <ul>
        {list.map((r, i) => {
          const won = r.winner == null ? null : r.winner === r.me
          return (
            <li key={r.id || `${r.when}-${i}`}>
              <span className={`recent-result ${won === true ? 'won' : won === false ? 'lost' : ''}`}>{r.ended === 'conceded' ? 'Left' : won === true ? 'Won' : won === false ? 'Lost' : 'Ended'}</span>
              <span className="recent-vs">vs {r.vs || 'CPU'}</span>
              <span className="recent-when">{r.when ? new Date(r.when).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : ''}</span>
              <span className="recent-acts">
                <button className="ghost" onClick={() => void watch(r, i)}>Watch</button>
                <button className="ghost" onClick={() => void share(r, i)}>{note?.i === i ? note.text : 'Copy link'}</button>
              </span>
            </li>
          )
        })}
      </ul>
      <p className="fine">Anyone with a match's link can watch it, no account needed.</p>
    </section>
  )
}

/** The share button inside a replay: copies the match's link, saving it first if it has none yet. */
export function useShareReplay(r: Loaded | null) {
  const [label, setLabel] = useState('')
  const share = async () => {
    if (!r) return
    setLabel('Making link…')
    const url = await linkFor(r)
    if (!url) { setLabel('Try again'); return }
    setLabel((await copyText(url)) ? 'Link copied' : 'Link ready')
    setTimeout(() => setLabel(''), 2500)
  }
  return { share, label: label || 'Copy replay link' }
}

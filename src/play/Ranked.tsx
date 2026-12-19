// Ranked play for every game (Jeff 2026-12-19): the lobby block with your rank, the Find a ranked match button and
// the season's ladder, the rank badge, and the rating change shown when a ranked match ends.
import { useEffect, useState } from 'react'
import { accessToken, authReady, currentAccount } from '../auth'
import { findRanked } from './online'
import { store } from '../game'
import { tierOf } from '../ranks'

type Board = {
  season: number
  top: { name: string; rating: number; games: number; wins: number; losses: number }[]
  me: { rating: number; peak: number; games: number; wins: number; losses: number } | null
  past: { season: number; rating: number; peak: number }[]
  admin: boolean
}

export function RankBadge({ rating, size = 'md' }: { rating: number; size?: 'sm' | 'md' | 'lg' }) {
  const t = tierOf(rating)
  return (
    <span className={`rank-badge rb-${size} rb-${t.metal ? t.metal.toLowerCase() : 'egg'}`} title={`${t.label}, ${rating} points`}>
      <i aria-hidden="true">{t.icon}</i>
      <b>{t.label}</b>
      {size !== 'sm' ? <small>{rating}</small> : null}
    </span>
  )
}

async function loadBoard(game: string): Promise<Board | null> {
  const token = authReady ? await accessToken().catch(() => null) : null
  const res = await fetch(`/api/ranked?game=${game}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  return res.ok ? ((await res.json()) as Board) : null
}

/**
 * The Ranked block of a lobby's online tab. It only asks the server for the ladder once the tab is open,
 * so the database is not woken for players who never look.
 */
export function RankedPanel({ game, active, deck, manualPay, onRoom }: { game: string; active: boolean; deck: unknown | null; manualPay?: boolean; onRoom: (p: unknown) => void }) {
  const [board, setBoard] = useState<Board | null>(null)
  const [signed, setSigned] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [all, setAll] = useState(false)
  const [sure, setSure] = useState(false)
  useEffect(() => {
    if (!active || board) return
    let live = true
    if (authReady) currentAccount().then((a) => { if (live) setSigned(!!a) }).catch(() => setSigned(false))
    else setSigned(false)
    loadBoard(game).then((b) => { if (live) setBoard(b) }).catch(() => {})
    return () => { live = false }
  }, [active]) // eslint-disable-line react-hooks/exhaustive-deps
  const find = async () => {
    if (!deck) return
    setBusy(true)
    setProblem('')
    try {
      const token = await accessToken()
      if (!token) throw new Error('Sign in to play ranked matches.')
      const p = await findRanked(store.get('hb.online.name', '') || 'Player', deck, game, token, manualPay)
      store.set(`${game}.room`, p.code)
      onRoom(p)
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    }
    setBusy(false)
  }
  const newSeason = async () => {
    const token = await accessToken()
    const res = await fetch('/api/ranked', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ op: 'season', game }) })
    setSure(false)
    if (res.ok) setBoard(await loadBoard(game))
    else setProblem('The new season could not be started.')
  }
  const me = board?.me
  const t = me ? tierOf(me.rating) : null
  return (
    <section className="blk-online blk-ranked">
      <h2>Ranked {board ? <small>Season {board.season}</small> : null}</h2>
      {signed === false ? (
        <p className="fine">Sign in to play ranked. Everyone starts as an Egg and hatches into a Chick, then climbs through Duck, Turtle, Snake, Eagle and Dinosaur up to Dragon.</p>
      ) : (
        <>
          {me && t ? (
            <div className="rk-me">
              <RankBadge rating={me.rating} size="lg" />
              <span className="fine">{me.wins} won, {me.losses} lost{t.next ? ` · ${t.next - me.rating} points to the next rank` : ' · Top rank'}</span>
            </div>
          ) : null}
          <div className="friend-actions">
            <button className="btn" onClick={find} disabled={!deck || busy || !signed}>{busy ? 'Starting…' : 'Find a ranked match'}</button>
          </div>
          {problem ? <p className="fine problem">{problem}</p> : null}
          <p className="fine">You play someone close to your rank. Win to climb, lose and you drop. Leaving a match or running out of time 3 times counts as a loss.</p>
          {board?.past.length ? <p className="rk-past">Past seasons: {board.past.map((p) => <span key={p.season}>S{p.season} <RankBadge rating={p.rating} size="sm" /></span>)}</p> : null}
        </>
      )}
      {board ? (
        <div className="rk-board">
          <h3>Top players this season</h3>
          {board.top.length ? (
            <ol>{board.top.slice(0, all ? 100 : 10).map((r, i) => <li key={i}><span className="rk-n">{i + 1}</span><span className="rk-name">{r.name}</span><RankBadge rating={r.rating} size="sm" /><span className="rk-wl">{r.wins}-{r.losses}</span></li>)}</ol>
          ) : <p className="fine">No ranked matches yet this season. Be the first.</p>}
          {board.top.length > 10 ? <button className="linkish" onClick={() => setAll(!all)}>{all ? 'Show top 10' : 'Show top 100'}</button> : null}
          {board.admin ? (
            <p className="fine">Site owner: when a new main booster comes out, <button className="linkish" onClick={() => (sure ? void newSeason() : setSure(true))}>{sure ? `Yes, start season ${board.season + 1} now` : 'start a new season'}</button>. Every rating for this game starts again from Egg.</p>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}

/** How a ranked match changed this player's rating, shown once it is over. */
export function RankedResult({ result, side }: { result: { before: [number, number]; after: [number, number]; counted: boolean } | null | undefined; side: 0 | 1 }) {
  if (!result) return null
  const before = result.before[side]
  const after = result.after[side]
  const d = after - before
  const up = tierOf(after).step > tierOf(before).step
  const down = tierOf(after).step < tierOf(before).step
  return (
    <div className="rk-result" role="status">
      {result.counted ? <b className={d >= 0 ? 'up' : 'down'}>{d >= 0 ? `+${d}` : d} points</b> : <b>Not rated: you have played this player 3 times today</b>}
      <RankBadge rating={after} />
      {up ? <span>Ranked up!</span> : down ? <span>Ranked down</span> : null}
    </div>
  )
}

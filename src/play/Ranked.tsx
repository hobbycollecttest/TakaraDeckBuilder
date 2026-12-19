// Ranked play for every game (Jeff 2026-12-19): the rank emblem and badge, the player's own rank on the Play page,
// the Ranked choice next to Casual in Play online, the Leaderboard page, and the rating change shown when a
// ranked match ends.
import { useEffect, useState } from 'react'
import { accessToken, authReady, currentAccount, signInWithGoogle } from '../auth'
import { findRanked } from './online'
import { store } from '../game'
import { ANIMALS, EGG, METALS, START, STEP, tierOf } from '../ranks'

/** The rank's logo: the animal in a medal whose ring is bronze, silver or gold (an Egg has a plain shell ring). */
export function RankEmblem({ rating, size = 44 }: { rating: number; size?: number }) {
  const t = tierOf(rating)
  return (
    <span className={`rank-emblem re-${t.metal ? t.metal.toLowerCase() : 'egg'}`} style={{ width: size, height: size, fontSize: size * 0.5 }} title={`${t.label}, ${rating} points`} aria-hidden="true">
      <i>{t.icon}</i>
    </span>
  )
}

export function RankBadge({ rating, size = 'md' }: { rating: number; size?: 'sm' | 'md' | 'lg' }) {
  const t = tierOf(rating)
  return (
    <span className={`rank-badge rb-${size} rb-${t.metal ? t.metal.toLowerCase() : 'egg'}`} title={`${t.label}, ${rating} points`}>
      <RankEmblem rating={rating} size={size === 'lg' ? 40 : size === 'sm' ? 20 : 26} />
      <b>{t.label}</b>
      {size !== 'sm' ? <small>{rating}</small> : null}
    </span>
  )
}

export type Rating = { rating: number; peak: number; games: number; wins: number; losses: number }
type Mine = { signed: boolean; me: Rating | null; season: number; name: string }

async function authHeader(): Promise<Record<string, string>> {
  const token = authReady ? await accessToken().catch(() => null) : null
  return token ? { Authorization: `Bearer ${token}` } : {}
}

// One look-up per page: the badge at the top and the Ranked choice share it. Players who are not signed in are
// Eggs without asking the server, so the database is not woken for them.
const mine: Record<string, Promise<Mine>> = {}
async function loadMine(game: string): Promise<Mine> {
  const a = authReady ? await currentAccount().catch(() => null) : null
  if (!a) return { signed: false, me: null, season: 1, name: '' }
  const res = await fetch(`/api/ranked?game=${game}&me=1`, { headers: await authHeader() })
  if (!res.ok) return { signed: true, me: null, season: 1, name: '' }
  const d = (await res.json()) as { me: Rating | null; season: number; name: string }
  return { signed: true, me: d.me, season: d.season, name: d.name }
}
export function useMyRank(game: string): Mine | null {
  const [m, setM] = useState<Mine | null>(null)
  useEffect(() => {
    let live = true
    mine[game] ??= loadMine(game).catch(() => ({ signed: false, me: null, season: 1, name: '' }))
    void mine[game].then((x) => { if (live) setM(x) })
    return () => { live = false }
  }, [game])
  return m
}

/** The player's rank at the top of the Play page. It links to the Leaderboard. */
export function RankChip({ game }: { game: string }) {
  const m = useMyRank(game)
  const rating = m?.me?.rating ?? START
  const t = tierOf(rating)
  return (
    <a className="rank-chip" href={`/${game}/leaderboard`} title="See the leaderboard">
      <RankEmblem rating={rating} size={42} />
      <span><small>{m?.signed ? 'Your rank' : 'Everyone starts as'}</small><b>{t.label}</b></span>
    </a>
  )
}

/** The Ranked half of a random match: your rank, and the button. Signing in happens on the button if needed. */
export function RankedChoice({ game, name, deck, manualPay, onRoom, disabled }: { game: string; name: string; deck: unknown | null; manualPay?: boolean; onRoom: (p: unknown) => void; disabled?: boolean }) {
  const m = useMyRank(game)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const rating = m?.me?.rating ?? START
  const t = tierOf(rating)
  const find = async () => {
    if (!deck) return
    if (m && !m.signed) {
      // Ranked points belong to an account, so the button signs the player in first.
      if (authReady) void signInWithGoogle().catch(() => setProblem('Sign in did not work. Please try again.'))
      else setProblem('Ranked matches are not open yet.')
      return
    }
    setBusy(true)
    setProblem('')
    try {
      const token = await accessToken()
      if (!token) throw new Error('Please sign in again.')
      const p = await findRanked(name.trim() || 'Player', deck, game, token, manualPay)
      store.set(`${game}.room`, p.code)
      onRoom(p)
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
    }
    setBusy(false)
  }
  return (
    <div className="rm-card rm-ranked">
      <div className="rm-top"><RankEmblem rating={rating} size={46} /><span><b>Ranked</b><small>{t.label}{m?.me?.games ? ` · ${rating} points` : ''}</small></span></div>
      <p>Play someone close to your rank. Win to climb from Egg to Dragon.</p>
      <button className="btn" onClick={find} disabled={!deck || busy || disabled || !m}>{busy ? 'Starting…' : 'Play ranked'}</button>
      {problem ? <p className="fine problem">{problem}</p> : null}
    </div>
  )
}

type Name = { name: string; setName: (s: string) => void }
type Acts = { busy: string; problem: string; lastRoom: string; disabled: boolean; onAct: (what: 'find' | 'create' | 'join' | 'rejoin', code: string) => void }
/**
 * Play online, the same in every game: your name, a random match (Casual or Ranked), and a private room.
 * `ranked` is what a ranked match needs: the deck, and where to go once the server answers.
 */
export function OnlineBlock({ game, name, setName, busy, problem, lastRoom, disabled, onAct, ranked }: Name & Acts & { game: string; ranked: { deck: unknown | null; manualPay?: boolean; onRoom: (p: unknown) => void } }) {
  const [code, setCode] = useState(() => (new URLSearchParams(location.hash.slice(1)).get('room') || '').toUpperCase().slice(0, 5))
  return (
    <section className="blk-online">
      <h2 className="friend-title">Play online</h2>
      <div className="field-row">
        <label htmlFor="pname">Your name</label>
        <input id="pname" className="text" value={name} maxLength={16} placeholder="Player" onChange={(e) => setName(e.target.value)} />
      </div>
      <h3 className="rm-h">Random match</h3>
      <div className="rm-pick">
        <div className="rm-card rm-casual">
          <div className="rm-top"><span className="rm-icon" aria-hidden="true">🎲</span><span><b>Casual</b><small>Just for fun</small></span></div>
          <p>Play whoever else is looking right now. No points won or lost.</p>
          <button className="btn" onClick={() => onAct('find', code)} disabled={disabled || !!busy}>{busy === 'find' ? 'Starting…' : 'Play casual'}</button>
        </div>
        <RankedChoice game={game} name={name} deck={ranked.deck} manualPay={ranked.manualPay} onRoom={ranked.onRoom} disabled={disabled || !!busy} />
      </div>
      <h3 className="rm-h">Private room</h3>
      <div className="friend-actions">
        <button className="btn" onClick={() => onAct('create', code)} disabled={disabled || !!busy}>{busy === 'create' ? 'Making room…' : 'Create a room'}</button>
        <span>or</span>
        <input className="text code" value={code} maxLength={5} placeholder="CODE" aria-label="Room code" onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
        <button className="btn" onClick={() => onAct('join', code)} disabled={disabled || !!busy || code.length !== 5}>{busy === 'join' ? 'Joining…' : 'Join'}</button>
      </div>
      {lastRoom ? <p className="fine">You were in room {lastRoom}. <button className="linkish" onClick={() => onAct('rejoin', code)} disabled={!!busy}>Go back to it</button></p> : null}
      {problem ? <p className="fine problem">{problem}</p> : null}
      <p className="fine">Create a room and send the code to a friend. They pick a deck, type the code and join. You play with the deck you picked. Each choice has a 1 minute 45 second clock.</p>
    </section>
  )
}

type Board = {
  season: number
  name: string
  top: { name: string; rating: number; games: number; wins: number; losses: number }[]
  me: Rating | null
  past: { season: number; name: string; rating: number; peak: number }[]
  admin: boolean
}
async function loadBoard(game: string): Promise<Board | null> {
  const res = await fetch(`/api/ranked?game=${game}`, { headers: await authHeader() })
  return res.ok ? ((await res.json()) as Board) : null
}

/** The Leaderboard page: this season's top 100, your own rank, the ranks from Egg to Dragon, and past seasons. */
export function Leaderboard({ game, playHref }: { game: string; playHref: string }) {
  const [board, setBoard] = useState<Board | null | undefined>(undefined)
  const [season, setSeason] = useState('')
  const [sure, setSure] = useState(false)
  const [problem, setProblem] = useState('')
  useEffect(() => { void loadBoard(game).then(setBoard).catch(() => setBoard(null)) }, [game])
  const newSeason = async () => {
    const res = await fetch('/api/ranked', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(await authHeader()) }, body: JSON.stringify({ op: 'season', game, name: season }) })
    setSure(false)
    if (res.ok) { setSeason(''); setBoard(await loadBoard(game)) }
    else setProblem(((await res.json().catch(() => ({}))) as { error?: string }).error || 'The new season could not be started.')
  }
  const me = board?.me
  const t = me ? tierOf(me.rating) : null
  return (
    <div className="lb">
      <section className="lb-main">
        <header className="lb-head">
          <h2>Top players</h2>
          {board ? <span className="lb-season">Season: <b>{board.name}</b></span> : null}
        </header>
        {board === undefined ? <p className="fine">Loading…</p> : !board ? <p className="fine problem">The leaderboard could not be loaded. Please try again.</p> : board.top.length ? (
          <ol className="lb-list">
            {board.top.map((r, i) => (
              <li key={i} className={i < 3 ? `lb-top lb-${i + 1}` : ''}>
                <span className="lb-n">{i + 1}</span>
                <RankEmblem rating={r.rating} size={i < 3 ? 44 : 34} />
                <span className="lb-name"><b>{r.name}</b><small>{tierOf(r.rating).label}</small></span>
                <span className="lb-pts">{r.rating}<small>points</small></span>
                <span className="lb-wl">{r.wins}-{r.losses}<small>won-lost</small></span>
              </li>
            ))}
          </ol>
        ) : <p className="lb-empty">No ranked matches yet this season. <a href={`${playHref}#online`}>Be the first.</a></p>}
      </section>
      <aside className="lb-side">
        <section className="lb-me">
          <RankEmblem rating={me?.rating ?? START} size={92} />
          <h2>{t ? t.label : 'Egg'}</h2>
          {me ? (
            <>
              <p className="lb-me-pts"><b>{me.rating}</b> points</p>
              <p className="fine">{me.wins} won, {me.losses} lost{t?.next ? ` · ${t.next - me.rating} points to the next rank` : ' · Top rank'}</p>
            </>
          ) : <p className="fine">Everyone starts as an Egg and hatches into a Chick, then climbs through Duck, Turtle, Snake, Eagle and Dinosaur up to Dragon.</p>}
          <a className="btn" href={`${playHref}#online`}>Play a ranked match</a>
          {board?.past.length ? (
            <div className="lb-past"><h3>Past seasons</h3>{board.past.map((p) => <p key={p.season}><span>{p.name}</span><RankBadge rating={p.rating} size="sm" /></p>)}</div>
          ) : null}
        </section>
        <section className="lb-ladder">
          <h3>The ranks</h3>
          <ol>
            {[...ANIMALS].reverse().map((a, i) => {
              const base = START + (ANIMALS.length - 1 - i) * METALS.length * STEP + STEP
              return <li key={a.name}><RankEmblem rating={base + 2 * STEP} size={30} /><b>{a.name}</b><span>{base}+</span></li>
            })}
            <li><RankEmblem rating={START} size={30} /><b>{EGG.name}</b><span>Start, {START}</span></li>
          </ol>
          <p className="fine">Each animal has Bronze, Silver and Gold, {STEP} points apart. Win to climb, lose and you drop. Leaving a match or running out of time 3 times counts as a loss. Every season starts again from Egg when a new main booster comes out.</p>
        </section>
        {board?.admin ? (
          <section className="lb-admin">
            <h3>Site owner</h3>
            <p className="fine">When a new main booster comes out, type its name and start a new season. Every rating for this game starts again from Egg.</p>
            <div className="friend-actions">
              <input className="text" value={season} maxLength={80} placeholder="Booster name" aria-label="New booster name" onChange={(e) => { setSeason(e.target.value); setSure(false) }} />
              <button className="btn" disabled={!season.trim()} onClick={() => (sure ? void newSeason() : setSure(true))}>{sure ? `Yes, start ${season.trim()}` : 'Start a new season'}</button>
            </div>
            {problem ? <p className="fine problem">{problem}</p> : null}
          </section>
        ) : null}
      </aside>
    </div>
  )
}

/** How a ranked match changed this player's rating, shown once it is over. */
export function RankedResult({ result, side }: { result: { before: [number, number]; after: [number, number]; counted: boolean } | null | undefined; side: 0 | 1 }) {
  // The rank at the top of the Play page is asked for again after a rated match.
  useEffect(() => { if (result) for (const k of Object.keys(mine)) delete mine[k] }, [result])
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

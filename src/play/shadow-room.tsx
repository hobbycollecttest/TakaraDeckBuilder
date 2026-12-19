// Online matches for CookieRun and MARVEL HERO RUSH (Jeff 2026-12-19). The server keeps the real match and sends
// each player the match state with every card they may not see blanked out; this file keeps the local copy and
// the parts of an online match every game shares: the lobby panel, the waiting screen, the turn clock, quick
// messages and leaving.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { EMOTES, claimTimeout, createRoom, findMatch, joinRoom, leaveRoom, sendChoice, sendEmote, sendSteps, watchRoom } from './online'
import { keepLeft, saveMatch, type GameKey } from './replays'
import { store } from '../game'

import { ShadowRemote, type ShadowMatch, type ShadowPayload, type Side, type Step } from './shadow-remote'
export { ShadowRemote, type ShadowMatch, type ShadowPayload, type Step }

/** The deck a player sends: CookieRun keeps its Extra Deck beside the main deck. */
export type OnlineDeck = { ids: string[]; extra?: string[] }
const deckOf = (game: string, d: OnlineDeck) => (game === 'cookierun' ? { ids: d.ids, extra: d.extra ?? [] } : d.ids)

/** The "Play online" block of a lobby: find a random match, make a room for a friend, or join one with its code. */
export function OnlinePanel({ game, deck, onRoom }: { game: GameKey; deck: OnlineDeck | null; onRoom: (p: ShadowPayload) => void }) {
  const [name, setName] = useState(() => store.get('hb.online.name', ''))
  const [code, setCode] = useState(() => (new URLSearchParams(location.hash.slice(1)).get('room') || '').toUpperCase().slice(0, 5))
  const [busy, setBusy] = useState('')
  const [problem, setProblem] = useState('')
  const lastRoom = store.get(`${game}.room`, '')
  const go = async (what: 'create' | 'join' | 'rejoin' | 'find') => {
    if (what !== 'rejoin' && !deck) return
    setBusy(what)
    setProblem('')
    const who = name.trim() || 'Player'
    store.set('hb.online.name', name.trim())
    try {
      const d = deck ? deckOf(game, deck) : undefined
      const p = what === 'find' ? await findMatch(who, d, game) : what === 'create' ? await createRoom(who, d, game) : what === 'join' ? await joinRoom(code, who, d, game) : await joinRoom(lastRoom, who, undefined, game)
      store.set(`${game}.room`, p.code)
      onRoom(p as unknown as ShadowPayload)
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'Something went wrong. Please try again.')
      if (what === 'rejoin') store.set(`${game}.room`, '')
    }
    setBusy('')
  }
  return (
    <section className="blk-online">
      <h2 className="friend-title">Play online</h2>
      <div className="field-row">
        <label htmlFor="pname">Your name</label>
        <input id="pname" className="text" value={name} maxLength={16} placeholder="Player" onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="friend-actions">
        <button className="btn" onClick={() => go('find')} disabled={!deck || !!busy}>{busy === 'find' ? 'Starting…' : 'Find a match'}</button>
        <span className="fine">Play whoever else is looking right now.</span>
      </div>
      <div className="friend-actions">
        <button className="btn" onClick={() => go('create')} disabled={!deck || !!busy}>{busy === 'create' ? 'Making room…' : 'Create a room'}</button>
        <span>or</span>
        <input className="text code" value={code} maxLength={5} placeholder="CODE" aria-label="Room code" onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
        <button className="btn" onClick={() => go('join')} disabled={!deck || !!busy || code.length !== 5}>{busy === 'join' ? 'Joining…' : 'Join'}</button>
      </div>
      {lastRoom ? <p className="fine">You were in room {lastRoom}. <button className="linkish" onClick={() => go('rejoin')} disabled={!!busy}>Go back to it</button></p> : null}
      {problem ? <p className="fine problem">{problem}</p> : null}
      <p className="fine">Or create a room and send the code to a friend. They pick a deck, type the code and join. You play with the deck selected on the left. Each choice has a 1 minute 45 second clock.</p>
    </section>
  )
}

/**
 * Everything an online match needs around the table: checking in with the server, sending choices, the turn
 * clock, quick messages, leaving, and keeping the finished match in Recent matches.
 */
export function useShadowRoom<M extends ShadowMatch>(r: ShadowRemote<M>, game: GameKey, setupOf: (rp: NonNullable<ShadowPayload['replay']>) => unknown) {
  const [version, setVersion] = useState(0)
  const bump = () => setVersion((n) => n + 1)
  const kick = useRef<() => void>(() => {})
  const [paused, setPaused] = useState(false)
  const [problem, setProblem] = useState('')
  useEffect(() => {
    const w = watchRoom(r as never, bump, setPaused)
    kick.current = w.kick
    return w.stop
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // The turn clock: when the other player runs out of time, this screen asks the server to move for them.
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const claimed = useRef(0)
  const deadline = r.clock && r.status === 'playing' && r.turn != null ? r.clock.moveAt + r.clock.limit - r.skew : 0
  useEffect(() => {
    if (!deadline || r.turn === r.side || now < deadline + 2500 || claimed.current === deadline) return
    claimed.current = deadline
    void claimTimeout(r.code, r.rev).then((p) => { r.apply(p as unknown as ShadowPayload); bump() }).catch(() => { claimed.current = 0 })
  }, [now, deadline]) // eslint-disable-line react-hooks/exhaustive-deps

  // Quick messages: a new one from the other player shows for a few seconds.
  const lastSeq = useRef(r.eseq)
  const [bubble, setBubble] = useState<{ side: Side; text: string; key: number } | null>(null)
  useEffect(() => {
    const e = r.emote
    if (!e || e.seq === lastSeq.current) return
    lastSeq.current = e.seq
    if (e.by != null && e.by !== r.side && e.text) setBubble({ side: e.by as Side, text: e.text, key: e.seq })
  }, [version]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!bubble) return; const t = setTimeout(() => setBubble(null), 4000); return () => clearTimeout(t) }, [bubble])
  const emote = (text: string) => {
    setBubble({ side: r.side, text, key: Date.now() })
    void sendEmote(r.code, text).then((x) => { if (x.ok) { lastSeq.current = x.seq; r.eseq = x.seq } }).catch(() => {})
  }

  // A finished match is kept for watching back.
  const vs = () => r.names[(1 - r.side) as Side] || 'Opponent'
  useEffect(() => {
    const rp = r.replay
    if (!rp) return
    void saveMatch({ game, setup: setupOf(rp), answers: rp.answers, when: Date.now(), winner: r.m?.s.winner ?? null, me: r.side, vs: vs(), level: 'online' })
  }, [!!r.replay]) // eslint-disable-line react-hooks/exhaustive-deps

  const send = async (run: () => Promise<unknown>) => {
    setProblem('')
    try { r.apply((await run()) as ShadowPayload) } catch (err) { setProblem(err instanceof Error ? err.message : 'Your move did not reach the server. Please try again.') }
    bump()
    kick.current()
  }
  const act = (i: number) => send(() => sendChoice(r.code, r.rev, i))
  const steps = (list: Step[]) => send(() => sendSteps(r.code, r.rev, list))
  const leave = async (exit: () => void) => {
    try {
      const p = (await leaveRoom(r.code, r.rev)) as unknown as ShadowPayload
      if (!p.gone) r.apply(p)
      const rp = r.replay
      if (rp) keepLeft({ game, setup: setupOf(rp), answers: rp.answers, me: r.side, vs: vs(), level: 'online' })
    } catch { /* leaving anyway */ }
    store.set(`${game}.room`, '')
    exit()
  }
  const clock = deadline ? { left: Math.max(0, Math.ceil((deadline - now) / 1000)), mine: r.turn === r.side, strikes: r.clock!.strikes[r.side], max: r.clock!.max } : null
  return { version, paused, problem, clock, bubble, emote, act, steps, leave }
}

/** The screen while a room waits for its second player. */
export function WaitingRoom({ r, path, paused, onLeave, ranked }: { r: { code: string; open: boolean }; path: string; paused: boolean; onLeave: () => void; ranked?: boolean }) {
  const [copied, setCopied] = useState(false)
  if (r.open) {
    return (
      <main className="lobby waiting">
        <h1>{ranked ? 'Finding a ranked match' : 'Finding a match'}</h1>
        <p className="searching" aria-hidden="true"><i /><i /><i /></p>
        <p className="lede">{ranked ? 'Looking for a player close to your rank. The search widens the longer you wait. Keep this page open.' : 'Looking for someone else who wants to play right now. Keep this page open.'}</p>
        <div className="friend-actions"><button className="ghost" onClick={onLeave}>Stop looking</button></div>
        <p className="fine">{paused ? 'Paused to save power. Tap anywhere to keep looking.' : 'You will be matched with the next player who taps Find a match.'}</p>
      </main>
    )
  }
  const link = `${location.origin}${path}#room=${r.code}`
  return (
    <main className="lobby waiting">
      <h1>Room code</h1>
      <p className="room-code">{r.code}</p>
      <p className="lede">Send this code to your friend. The match starts as soon as they join.</p>
      <div className="friend-actions">
        <button className="btn" onClick={() => { void navigator.clipboard?.writeText(link).then(() => setCopied(true)) }}>{copied ? 'Link copied' : 'Copy invite link'}</button>
        <button className="ghost" onClick={onLeave}>Cancel</button>
      </div>
      <p className="fine">{paused ? 'Paused to save power. Tap anywhere to keep waiting.' : 'Waiting for the other player…'}</p>
    </main>
  )
}

/** A thin bar over an online table: whose move it is and the clock, quick messages, and leaving. */
export function OnlineBar({ names, side, clock, bubble, onEmote, over, onLeave, problem, paused }: {
  names: [string, string]; side: Side; clock: { left: number; mine: boolean; strikes: number; max: number } | null
  bubble: { side: Side; text: string; key: number } | null; onEmote: (t: string) => void; over: boolean; onLeave: () => void; problem: string; paused: boolean
}) {
  const [open, setOpen] = useState(false)
  const [sure, setSure] = useState(false)
  const foe = (1 - side) as Side
  const mm = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  let status: ReactNode = over ? 'Match over' : paused ? 'Paused. Tap anywhere to check again.' : clock ? (clock.mine ? <>Your move <b className={clock.left <= 15 ? 'low' : ''}>{mm(clock.left)}</b></> : <>{names[foe]} is choosing <b>{mm(clock.left)}</b></>) : `Playing ${names[foe]}`
  if (clock && clock.strikes > 0 && !over) status = <>{status} <small>{clock.strikes} of {clock.max} time-outs used</small></>
  return (
    <div className="online-bar" role="status">
      <span className="ob-vs"><b>{names[side]}</b> vs <b>{names[foe]}</b></span>
      <span className="ob-clock">{status}</span>
      {problem ? <span className="ob-problem">{problem}</span> : null}
      {over ? null : (
        <span className="ob-acts">
          <button className="ob-btn" onClick={() => setOpen(!open)} aria-expanded={open}>Say…</button>
          <button className="ob-btn" onClick={() => (sure ? onLeave() : setSure(true))} onBlur={() => setSure(false)}>{sure ? 'Leave and lose?' : 'Leave'}</button>
        </span>
      )}
      {open && !over ? <span className="ob-emotes">{EMOTES.map((t) => <button key={t} onClick={() => { onEmote(t); setOpen(false) }}>{t}</button>)}</span> : null}
      {bubble ? <span key={bubble.key} className={`ob-bubble ${bubble.side === side ? 'mine' : 'theirs'}`}>{bubble.side === side ? 'You' : names[bubble.side]}: {bubble.text}</span> : null}
    </div>
  )
}

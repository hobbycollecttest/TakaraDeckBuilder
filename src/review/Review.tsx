// Review page (site owner only): replay recorded games and go through them choice by choice with the bot.
// At each choice the bot gives its move and its reasons; the owner answers yes or no, gives their own move and why.
// The answers are saved with the records, so the daily bot study learns from them.
import { useEffect, useMemo, useState } from 'react'
import { accessToken, currentAccount, signInWithGoogle, type Account } from '../auth'
import { ADAPTERS, GAME_NAMES, optionLabel, optionPic, positionAt, steps, type CardPic, type GameId, type Rules, type Step, type Thinking } from './games'

type Rec = { id: number | string; note: string; match: { setup: unknown; answers: number[]; me?: number; level?: string; winner?: number }; createdAt: string }
type Saved = { id: number; review: { record: number | string; step: number; agree?: boolean | null; jeff?: number; reason?: string }; createdAt: string }

async function api<T>(query: string, body?: unknown): Promise<T> {
  const token = await accessToken()
  const res = await fetch(`/api/report${query}`, { method: body ? 'POST' : 'GET', headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.')
  return data as T
}

const pct = (x: number) => `${Math.round(x * 100)}%`
const winnerText = (r: Rec) => (r.note.includes('winner=player') || r.note.includes('winner=seat0') ? 'you won' : r.note.includes('winner=cpu') ? 'CPU won' : '')

export default function Review() {
  const [account, setAccount] = useState<Account | null | undefined>(undefined)
  const [game, setGame] = useState<GameId>('cookierun')
  const [admin, setAdmin] = useState<boolean | null>(null)
  const [records, setRecords] = useState<Rec[]>([])
  const [saved, setSaved] = useState<Saved[]>([])
  const [err, setErr] = useState('')
  const [rec, setRec] = useState<Rec | null>(null)
  const [mode, setMode] = useState<'mine' | 'cpu'>('mine')
  const [onlyDiff, setOnlyDiff] = useState(true)
  const [at, setAt] = useState(0)

  useEffect(() => { currentAccount().then(setAccount).catch(() => setAccount(null)) }, [])
  useEffect(() => {
    if (!account) return
    setErr(''); setRec(null); setRecords([])
    api<{ admin: boolean; records?: Rec[] }>(`?records=${game}`).then((r) => { setAdmin(r.admin); setRecords(r.records || []) }).catch((e) => setErr(String(e.message || e)))
    api<{ reviews?: Saved[] }>(`?reviews=${game}`).then((r) => setSaved(r.reviews || [])).catch(() => {})
  }, [account, game])

  const replay = useMemo(() => (rec ? steps(game, rec) : null), [rec, game])
  const me = rec?.match.me ?? 0
  const shown: Step[] = useMemo(() => {
    if (!replay) return []
    return replay.list.filter((s) => (mode === 'mine' ? s.p === me : s.p !== me) && (!onlyDiff || s.rules !== s.answer))
  }, [replay, mode, onlyDiff, me])
  useEffect(() => { setAt(0) }, [rec, mode, onlyDiff])
  const step = shown[Math.min(at, shown.length - 1)]
  const done = (s: Step) => saved.some((x) => x.review.record === rec?.id && x.review.step === s.i)

  if (account === undefined) return <div className="rv"><p>Loading…</p></div>
  if (!account) return <div className="rv"><h1>Review recorded games</h1><p>Sign in with the site owner's account to review recorded games with the bot.</p><button onClick={() => signInWithGoogle()}>Sign in with Google</button></div>
  if (admin === false) return <div className="rv"><h1>Review recorded games</h1><p>This page is for the site owner only.</p></div>

  return (
    <div className="rv">
      <header className="rv-top">
        <h1>Review games with the bot</h1>
        <div className="rv-tabs">{(Object.keys(GAME_NAMES) as GameId[]).map((g) => <button key={g} className={g === game ? 'on' : ''} onClick={() => { setRec(null); if (g !== game) { setRecords([]); setGame(g) } }}>{GAME_NAMES[g]}</button>)}</div>
      </header>
      {err && <p className="rv-err">{err}</p>}
      {!rec && (
        <div className="rv-list">
          <p>{records.length} recorded games. Pick one to go through it choice by choice.</p>
          {records.map((r) => {
            const n = saved.filter((x) => x.review.record === r.id).length
            return <button key={r.id} className="rv-rec" onClick={() => setRec(r)}><b>Game {r.id}</b> <span>{new Date(r.createdAt).toLocaleString()}</span> <span>{r.match.level ?? ''}</span> <span>{winnerText(r)}</span> {n > 0 && <span className="rv-badge">{n} reviewed</span>}</button>
          })}
        </div>
      )}
      {rec && replay && (
        <div>
          <div className="rv-bar">
            <button onClick={() => setRec(null)}>← All games</button>
            <b>Game {rec.id}</b> <span>{rec.match.level} · {winnerText(rec)}</span>
            <label><input type="radio" checked={mode === 'mine'} onChange={() => setMode('mine')} /> My choices</label>
            <label><input type="radio" checked={mode === 'cpu'} onChange={() => setMode('cpu')} /> CPU's choices</label>
            <label><input type="checkbox" checked={onlyDiff} onChange={(e) => setOnlyDiff(e.target.checked)} /> Only where the rules choose differently</label>
            {step && (
              <span className="rv-nav">
                <button disabled={at <= 0} onClick={() => setAt(at - 1)}>←</button>
                <span>Choice {Math.min(at, shown.length - 1) + 1} of {shown.length}{done(step) ? ' ✓' : ''}</span>
                <button disabled={at >= shown.length - 1} onClick={() => setAt(at + 1)}>→</button>
              </span>
            )}
          </div>
          {replay.stoppedAt != null && <p className="rv-warn">This game was played on an older version of the game, so it only replays up to choice {replay.stoppedAt}.</p>}
          {!step ? <p>No choices to show with these settings.</p> : (
            <>
              <Position key={`${rec.id}-${step.i}`} game={game} rec={rec} step={step} me={me} mode={mode} onSaved={(s) => { setSaved([s, ...saved]); if (at < shown.length - 1) setAt(at + 1) }} />
            </>
          )}
        </div>
      )}
    </div>
  )
}

function Position({ game, rec, step, me, mode, onSaved }: { game: GameId; rec: Rec; step: Step; me: number; mode: 'mine' | 'cpu'; onSaved: (s: Saved) => void }) {
  const A = ADAPTERS[game]
  const m = useMemo(() => positionAt(game, rec, step.i), [game, rec, step.i])
  const rules: Rules = useMemo(() => A.rules(m), [A, m])
  const [think, setThink] = useState<Thinking | null>(null)
  const [agree, setAgree] = useState<boolean | null>(null)
  const [mine, setMine] = useState(step.answer)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  useEffect(() => {
    setThink(null)
    // Expert thinks for about a second; let the page draw first.
    const t = setTimeout(() => { try { setThink(A.think(positionAt(game, rec, step.i), 'expert')) } catch { setThink({ pick: rules.pick, stats: [] }) } }, 30)
    return () => clearTimeout(t)
  }, [A, game, rec, step.i, rules.pick])
  const bot = think?.pick ?? rules.pick
  const recordedWho = mode === 'mine' ? 'You played' : 'The CPU played (the bot of that day)'
  const save = async () => {
    setBusy(true); setMsg('')
    const review = { record: rec.id, step: step.i, seat: step.p, kind: step.kind, question: step.text, options: step.opts, recorded: step.answer, bot: { level: 'expert', pick: bot, rules: rules.pick, rulesWhy: rules.why, stats: think?.stats ?? [] }, agree, jeff: mine, reason: reason.trim(), mode }
    try {
      const r = await api<{ id: number }>('', { game, review })
      onSaved({ id: r.id, review, createdAt: new Date().toISOString() })
    } catch (e) { setMsg(String((e as Error).message || e)) } finally { setBusy(false) }
  }
  return (
    <div className="rv-pos">
      <div className="rv-board">
        <p className="rv-turn">{A.turn(m)}</p>
        {A.describe(m, me).map((s, k) => (
          <div key={k} className="rv-side">
            <h3>{s.title}</h3>
            {s.zones.map((z, j) => (
              <div key={j} className={'rv-zone' + (z.big ? ' big' : '')}>
                <span className="rv-zl">{z.label}</span>
                <div className="rv-cards">{z.cards?.length ? z.cards.map((c, q) => <Card key={q} c={c} />) : <span className="rv-dim">{z.text ?? 'none'}</span>}</div>
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="rv-q">
        <p className="rv-question"><b>{mode === 'mine' ? 'Your choice' : "CPU's choice"}:</b> {step.text}</p>
        <ol className="rv-opts">
          {step.opts.map((o, j) => (
            <li key={j} className={[j === bot ? 'bot' : '', j === step.answer ? 'rec' : ''].join(' ')}>
              {optionPic(game, m, j) && <img className="rv-opic" src={optionPic(game, m, j)!} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none' }} />}
              {o}
              {j === bot && <span className="tag bot">bot's move</span>}
              {j === rules.pick && j !== bot && <span className="tag rules">the rules alone</span>}
              {j === step.answer && <span className="tag rec">{recordedWho}</span>}
            </li>
          ))}
        </ol>
        <div className="rv-why">
          <h3>The bot's move: {optionLabel(m, bot)}</h3>
          {!think && <p>Expert is thinking…</p>}
          <p><b>The rules{rules.pick === bot ? '' : ' alone would play ' + optionLabel(m, rules.pick)}:</b> {rules.why || 'No single rule decides this; it is the highest score of the rules.'}</p>
          {think && think.stats.length > 0 && (
            <div>
              <p><b>Expert's sample games</b> (the game played out to the end, hidden cards guessed):</p>
              <ul>{think.stats.slice(0, 5).map((s) => <li key={s.i}>{optionLabel(m, s.i)}: won {pct(s.win)} of {s.games} sample games{s.games < 20 ? ' (dropped early, clearly behind)' : ''}{s.i === step.answer ? (mode === 'mine' ? ' (your move)' : ' (the move played)') : ''}</li>)}</ul>
              {!think.stats.some((s) => s.i === step.answer) && <p className="rv-dim">{mode === 'mine' ? 'Your move' : 'The move played'} was dropped early in the sample games, or the rules do not allow it.</p>}
            </div>
          )}
          {think && think.stats.length === 0 && <p className="rv-dim">Expert does not run sample games for this kind of choice: the rules decide it.</p>}
          {rules.scores && <details><summary>Every option's score by the rules</summary><ul>{rules.scores.map((s) => <li key={s.i}>{Math.round(s.score * 10) / 10}: {optionLabel(m, s.i)}{s.why ? ` (${s.why})` : ''}</li>)}</ul></details>}
        </div>
        <div className="rv-answer">
          <div className="rv-yn"><b>Is the bot's move right?</b><button className={agree === true ? 'on' : ''} onClick={() => { setAgree(true); setMine(bot) }}>Yes</button><button className={agree === false ? 'on' : ''} onClick={() => setAgree(false)}>No</button></div>
          <label>My move<select value={mine} onChange={(e) => setMine(Number(e.target.value))}>{step.opts.map((o, j) => <option key={j} value={j}>{o}</option>)}</select></label>
          <label>My reason<textarea rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why this move is right (or why the bot's is wrong)" /></label>
          <button className="rv-save" disabled={busy || agree === null} onClick={save}>{busy ? 'Saving…' : 'Save and go to the next choice'}</button>
          {msg && <p className="rv-err">{msg}</p>}
        </div>
      </div>
    </div>
  )
}

/** A small card picture; the full name shows on hover. A badge (HP, power, rested) sits on top. */
function Card({ c }: { c: CardPic }) {
  const [broken, setBroken] = useState(false)
  return (
    <span className={'rv-card' + (c.dim ? ' dim' : '')} title={c.name + (c.badge ? ` (${c.badge})` : '')}>
      {broken ? <span className="rv-noimg">{c.name}</span> : <img src={c.src} alt={c.name} loading="lazy" onError={() => setBroken(true)} />}
      {c.badge && <b>{c.badge}</b>}
      <i>{c.name}</i>
    </span>
  )
}

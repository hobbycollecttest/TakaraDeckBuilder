// MARVEL HERO RUSH simulator: lobby and table. The rules live in src/sim/mhr, the CPU's brain in src/sim/mhr/ai.ts.
import { useEffect, useMemo, useRef, useState } from 'react'
import { DEFS, MHR } from '../../sim/mhr/engine'
import { LEVELS, type Level } from '../../sim/mhr/ai'
import { PRACTICE, expandDeck } from '../../sim/mhr/decks'
import { MatchTable, ReplayTable, Table, pic, type Save } from './Table'
import { OnlineBar, OnlinePanel, ShadowRemote, WaitingRoom, useShadowRoom, type ShadowPayload } from '../shadow-room'
import { mhrRefresh, mhrShadow } from './online'
import { RankedPanel, RankedResult } from '../Ranked'
import { authReady, currentAccount } from '../../auth'
import { listDecks, listPublicDecks, listReports, markReport, type CloudDeck, type PublicDeck, type Report } from '../../cloud'
import AccountChip from '../../AccountChip'
import { LangMenu } from '../../LangPicker'
import { GamesBar, SiteMenu, store } from '../../game'
import { sbDecks, type SbBoard } from '../../sim/sandbox'
import Editor, { type DeckPick, type SbOpts } from '../sandbox/Editor'
import { mhrSandbox } from '../sandbox/mhr'
import { keepLeft, loadMatch, replayInUrl, showInUrl, type Loaded } from '../replays'
import { RecentList } from '../RecentList'

const SAVE_VERSION = 1
const SAVE_KEY = 'marvel.play'
// Sandbox matches are kept apart from the player's own match (Jeff 2026-12-15).
const SB_KEY = 'marvel.sandbox.match'
type Deck = Record<string, number>
type Choice = { key: string; label: string; note: string; ids: string[]; error: string }

function deckChoices(account: CloudDeck[]): Choice[] {
  const out: Choice[] = []
  const add = (key: string, label: string, deck: Deck) => {
    const { ids, error, manual } = expandDeck(deck)
    if (!ids.length) return
    out.push({ key, label, ids, error, note: error || (manual.length ? `${manual.length} card${manual.length === 1 ? '' : 's'} with effects not automated yet` : '') })
  }
  add('current', store.get('marvel.name', '') || 'Deck in the builder', store.get<Deck>('marvel.deck', {}))
  for (const d of account) add(`account:${d.id}`, d.name || 'Untitled deck', d.cards)
  for (const s of store.get<{ id: string; name: string; deck: Deck }[]>('marvel.saved', [])) add(`saved:${s.id}`, s.name || 'Untitled deck', s.deck)
  for (const p of PRACTICE) out.push({ key: `practice:${p.key}`, label: p.name, note: '', ids: p.ids, error: '' })
  return out
}
/** The card shown for a deck: its strongest character. */
const face = (ids: string[]) => [...new Set(ids)].sort((a, b) => DEFS.get(b)!.lv - DEFS.get(a)!.lv || DEFS.get(b)!.power - DEFS.get(a)!.power)[0] || ids[0]

export default function MHRPlay() {
  const [save, setSave] = useState<Save | null>(() => {
    const s = store.get<Save | null>(SAVE_KEY, null)
    return s && s.v === SAVE_VERSION ? s : null
  })
  const [playing, setPlaying] = useState(false)
  const [matchId, setMatchId] = useState(0)
  // A match opened from a problem report is looked at without touching the player's own saved match.
  const [borrowed, setBorrowed] = useState(false)
  const keep = (s: Save | null) => { if (!borrowed) store.set(SAVE_KEY, s); setSave(s) }
  const giveBack = () => {
    if (borrowed) { const s = store.get<Save | null>(SAVE_KEY, null); setSave(s && s.v === SAVE_VERSION ? s : null); setBorrowed(false) }
    setPlaying(false)
  }
  const openReport = (r: Report) => {
    setBorrowed(true)
    setSave({ v: SAVE_VERSION, setup: r.match.setup as Save['setup'], answers: r.match.answers, level: (LEVELS.find((l) => l.id === r.match.level)?.id || 'normal') as Level })
    setMatchId((n) => n + 1)
    setPlaying(true)
  }
  // A match against the computer that is given up or replaced before its end still goes into Recent matches (Jeff 2026-12-16).
  const giveUp = () => {
    if (!save || borrowed || save.answers.length < 6) return
    try { if (MHR.replay(save.setup, save.answers).s.phase === 'over') return } catch { return }
    keepLeft({ game: 'marvel', setup: save.setup, answers: save.answers, vs: `CPU (${save.level})`, level: save.level })
  }
  const start = (mine: string[], theirs: string[], level: Level) => {
    giveUp()
    keep({ v: SAVE_VERSION, setup: { seed: Math.floor(Math.random() * 2 ** 31), decks: [mine, theirs], names: ['You', 'CPU'], rps: true, turnAttacks: true }, answers: [], level })
    setMatchId((n) => n + 1)
    setPlaying(true)
  }
  const [watching, setWatching] = useState<Save | null>(null)
  // The match being watched, kept whole so its link can be shared (Jeff 2026-12-16).
  const [watchFull, setWatchFull] = useState<Loaded | null>(null)
  const openWatch = (r: Loaded) => {
    setWatching({ v: SAVE_VERSION, setup: r.setup as Save['setup'], answers: r.answers, level: ((r.level && LEVELS.find((l) => l.id === r.level)?.id) || 'normal') as Level })
    setWatchFull(r)
    setMatchId((n) => n + 1)
    if (r.id) showInUrl(r.id)
  }
  const closeWatch = () => { setWatching(null); setWatchFull(null); showInUrl(null) }
  // A replay link: /replay/<id> lands here as ?replay=<id>.
  useEffect(() => {
    const id = replayInUrl()
    if (id) void loadMatch(id).then((r) => { if (r) openWatch(r); else { showInUrl(null); alert('This replay could not be found. The link may be wrong.') } })
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // Sandbox (Jeff 2026-12-15): set up any board, then play it against the computer or both sides yourself.
  const [sbSave, setSbSave] = useState<Save | null>(() => {
    const s = store.get<Save | null>(SB_KEY, null)
    return s && s.v === SAVE_VERSION && s.sb ? s : null
  })
  const keepSb = (s: Save | null) => { store.set(SB_KEY, s); setSbSave(s) }
  const [sbPlaying, setSbPlaying] = useState(false)
  const [editor, setEditor] = useState<{ decks: DeckPick[]; start: { board: SbBoard; opts: SbOpts } | null } | null>(null)
  const [sbDeckList, setSbDeckList] = useState<DeckPick[]>([])
  const startSandbox = (board: SbBoard, opts: SbOpts) => {
    keepSb({ v: SAVE_VERSION, setup: { seed: Math.floor(Math.random() * 2 ** 31), decks: sbDecks(board), names: opts.both ? ['Player 1', 'Player 2'] : ['You', 'CPU'], board, turnAttacks: true }, answers: [], level: (opts.level as Level) || 'normal', sb: { both: opts.both } })
    setEditor(null)
    setMatchId((n) => n + 1)
    setSbPlaying(true)
    window.scrollTo(0, 0)
  }
  const editFrom = (b: SbBoard) => {
    setEditor({ decks: sbDeckList, start: { board: b, opts: { both: !!sbSave?.sb?.both, level: sbSave?.level || 'normal' } } })
    setSbPlaying(false)
  }
  // An online match (Jeff 2026-12-19): random or with a friend's room code.
  const [room, setRoom] = useState<ShadowPayload | null>(null)
  const inMatch = (playing && !!save) || !!watching || (sbPlaying && !!sbSave) || (!!room && room.status !== 'waiting')
  return (
    <div className={`app play mhr ${inMatch ? 'in-match' : ''}`}>
      {inMatch ? null : <GamesBar current="marvel" />}
      <header className="top">
        <a className="brand" href="/marvel">
          <span className="brand-game">Marvel Hero Rush</span>
          <span className="brand-tool">Play</span>
        </a>
        <LangMenu />
        {room && inMatch ? null : inMatch ? <button className="signin" onClick={() => { setPlaying(false); setSbPlaying(false) }}>Menu</button> : <AccountChip />}
      </header>
      {inMatch ? null : <SiteMenu game="marvel" current="/marvel/play" />}
      {room && !watching ? (
        <Room key={room.code} first={room} onWatch={openWatch} onExit={() => setRoom(null)} onLive={() => setRoom((x) => (x && x.status === 'waiting' ? { ...x, status: 'playing' } : x))} />
      ) : watching ? (
        <ReplayTable key={`w${matchId}`} save={watching} full={watchFull} onExit={closeWatch} />
      ) : sbPlaying && sbSave ? (
        <MatchTable key={`s${matchId}`} save={sbSave} onSave={keepSb} record={false} onEdit={editFrom}
          onAgain={() => { keepSb({ ...sbSave, answers: [] }); setMatchId((n) => n + 1) }}
          onMenu={() => { keepSb(null); setSbPlaying(false) }} onLeave={() => setSbPlaying(false)} />
      ) : inMatch ? (
        <MatchTable key={matchId} save={save!} onSave={keep} record={!borrowed}
          onWatch={() => openWatch({ game: 'marvel', when: Date.now(), winner: null, me: 0, vs: '', setup: save!.setup, answers: save!.answers, level: save!.level })}
          onAgain={() => start(save!.setup.decks[0], save!.setup.decks[1], save!.level)}
          onMenu={() => { if (borrowed) giveBack(); else { giveUp(); keep(null); setPlaying(false) } }} onLeave={giveBack} />
      ) : editor ? (
        <Editor ad={mhrSandbox} pic={pic} decks={editor.decks} levels={LEVELS} start={editor.start} onStart={startSandbox} onClose={() => setEditor(null)} />
      ) : (
        <Lobby save={save} onResume={() => setPlaying(true)} onStart={start} onReport={openReport} onWatch={openWatch} onRoom={setRoom}
          sbSave={sbSave} onSandbox={(decks) => { setSbDeckList(decks); setEditor({ decks, start: null }) }} onSandboxResume={(decks) => { setSbDeckList(decks); setSbPlaying(true) }} />
      )}
    </div>
  )
}

function Lobby({ save, onResume, onStart, onReport, onWatch, sbSave, onSandbox, onSandboxResume, onRoom }: { onRoom: (p: ShadowPayload) => void; save: Save | null; onResume: () => void; onStart: (mine: string[], theirs: string[], level: Level) => void; onReport: (r: Report) => void; onWatch: (r: Loaded) => void; sbSave: Save | null; onSandbox: (decks: DeckPick[]) => void; onSandboxResume: (decks: DeckPick[]) => void }) {
  // The same tabs as the other games' lobbies. An invite link (#room=CODE) opens the online tab.
  const [tab, setTab] = useState<'cpu' | 'online' | 'learn' | 'recent' | 'sandbox'>(() => (/room=/.test(location.hash) ? 'online' : 'cpu'))
  const [account, setAccount] = useState<CloudDeck[]>([])
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  const [reports, setReports] = useState<Report[] | null>(null)
  const [older, setOlder] = useState(false)
  const mark = (r: Report, done: boolean) => { setReports((list) => (list || []).map((x) => (x.id === r.id ? { ...x, done } : x))); markReport(r.id, done).catch(() => {}) }
  useEffect(() => {
    if (!authReady) return
    let live = true
    currentAccount().then((a) => {
      if (!live) return
      setSignedIn(!!a)
      if (a) listDecks('marvel').then((r) => { if (live) setAccount(r.decks) }).catch(() => {})
      if (a) listReports().then((r) => { if (live && r.admin) setReports(r.reports || []) }).catch(() => {})
    }).catch(() => {})
    return () => { live = false }
  }, [])
  const choices = useMemo(() => deckChoices(account), [account])
  const [shared, setShared] = useState<PublicDeck[]>([])
  useEffect(() => { let live = true; listPublicDecks('marvel').then((d) => { if (live) setShared(d) }).catch(() => {}); return () => { live = false } }, [])
  const rivals = useMemo(() => shared.map((d) => ({ d, x: expandDeck(d.cards) })).filter(({ x }) => !x.error).map(({ d, x }) => ({ key: `public:${d.id}`, label: `${d.name || 'Untitled deck'}${d.author ? ` by ${d.author}` : ''}`, ids: x.ids })), [shared])
  const [mine, setMine] = useState(() => store.get('marvel.play.deck', ''))
  const [theirs, setTheirs] = useState('random')
  const [level, setLevel] = useState<Level>(() => store.get<Level>('marvel.play.level', 'normal'))
  const picked = choices.find((c) => c.key === mine && !c.error) || choices.find((c) => !c.error)!
  const go = () => {
    store.set('marvel.play.deck', picked.key)
    store.set('marvel.play.level', level)
    const own = choices.filter((c) => !c.error && !c.key.startsWith('practice:'))
    const pool = theirs === 'random-public' && rivals.length ? rivals : theirs === 'random-any' ? [...PRACTICE, ...rivals, ...own] : PRACTICE
    const cpu = rivals.find((r) => r.key === theirs) || own.find((c) => `mine:${c.key}` === theirs) || PRACTICE.find((p) => `practice:${p.key}` === theirs) || pool[Math.floor(Math.random() * pool.length)]
    onStart(picked.ids, cpu.ids, level)
  }
  return (
    <main className="lobby" data-lob="2" data-tab={tab}>
      <h1>Play Marvel Hero Rush</h1>
      {save ? (
        <div className="resume">
          <span>You have a match in progress.</span>
          <button className="btn" onClick={onResume}>Resume match</button>
        </div>
      ) : null}
      <div className="modes" role="tablist" aria-label="How do you want to play?">
        {([['cpu', 'Play the computer', 'Five levels, Beginner to Expert'], ['online', 'Play online', 'Find a match or use a room code'], ['learn', 'Learn the rules', 'How a turn works, step by step'], ['recent', 'Recent matches', 'Watch and share your games'], ['sandbox', 'Sandbox', 'Set up any board and test it']] as const).map(([k, title, note]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><b>{title}</b><span>{note}</span></button>
        ))}
      </div>
      <section className="learn blk-learn">
        <div className="learn-decks" aria-hidden="true">
          {PRACTICE.slice(0, 2).map((p) => <img key={p.key} src={pic(face(p.ids))} alt="" />)}
        </div>
        <div className="learn-text">
          <h2>Learn the rules</h2>
          <p>New to Marvel Hero Rush? The guide walks through a whole turn: calling characters into the Front, the Wings and the Back, Base Deployment, attacking and placing Rush Points. The first to 9 Rush Points wins, and a player whose deck runs out loses.</p>
          <div className="learn-actions">
            <a className="btn" href="/marvel/learn-to-play">Learn to play</a>
            <button className="ghost" onClick={() => setTab('cpu')}>Play a practice match</button>
          </div>
          <p className="fine">A guided match with a coach is not ready for this game yet. A practice match on Beginner is a gentle start.</p>
        </div>
      </section>
      <section className="sandbox blk-sandbox">
        <h2>Sandbox</h2>
        <p>Put any cards anywhere on both sides, set the Rush Points, choose whose turn it is, then play it out. Good for checking how a card or ruling works.</p>
        <div className="acts">
          <button className="btn" onClick={() => onSandbox(choices.filter((c) => !c.error).map((c) => ({ key: c.key, label: c.label, ids: c.ids })))}>Open the sandbox</button>
          {sbSave ? <button className="ghost" onClick={() => onSandboxResume(choices.filter((c) => !c.error).map((c) => ({ key: c.key, label: c.label, ids: c.ids })))}>Resume sandbox match</button> : null}
        </div>
        <p className="fine">Play against the computer, or play both sides yourself. Save setups to use again later. Sandbox games are not added to Recent matches.</p>
      </section>
      <div className="lobby-cols">
        <section className="blk-decks">
          <h2>Your deck</h2>
          <ul className="deck-list">
            {choices.map((c) => (
              <li key={c.key}>
                <button className={`deck-pick ${c.key === picked.key ? 'on' : ''}`} disabled={!!c.error} onClick={() => setMine(c.key)} title={c.error}>
                  <img src={pic(face(c.ids))} alt="" loading="lazy" />
                  <span className="deck-pick-name">{c.label}</span>
                  <span className="deck-pick-note">{c.note}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="fine">
            {signedIn === false && authReady
              ? <>Your saved decks appear here once you sign in. </>
              : <>Decks from your account and from the <a href="/marvel">deck builder</a> show up here. </>}
            Every card's effect is automated, following the official Comprehensive Rules. If a card ever plays differently from its text, tell us which one.
          </p>
        </section>
        <div className="lobby-right">
          <section className="blk-cpu">
            <h2>Play the computer</h2>
            <div className="field-row">
              <span>CPU deck</span>
              <select className="pick" aria-label="CPU deck" value={theirs} onChange={(e) => setTheirs(e.target.value)}>
                <option value="random">Random practice deck</option>
                {rivals.length ? <option value="random-public">Random public deck</option> : null}
                <option value="random-any">Random, any deck</option>
                <optgroup label="Practice decks">{PRACTICE.map((p) => <option key={p.key} value={`practice:${p.key}`}>{p.name}</option>)}</optgroup>
                {rivals.length ? <optgroup label="Public decks">{rivals.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</optgroup> : null}
                {choices.some((c) => !c.error && !c.key.startsWith('practice:')) ? <optgroup label="Your decks">{choices.filter((c) => !c.error && !c.key.startsWith('practice:')).map((c) => <option key={c.key} value={`mine:${c.key}`}>{c.label}</option>)}</optgroup> : null}
              </select>
            </div>
            <div className="field-row">
              <span>Difficulty</span>
              <div className="seg small levels">
                {LEVELS.map((l) => <button key={l.id} className={level === l.id ? 'on' : ''} onClick={() => setLevel(l.id)}>{l.label}</button>)}
              </div>
            </div>
            <button className="btn start" onClick={go}>Start match</button>
            <p className="fine">The CPU has its own Marvel Hero Rush brain and follows the same rules you do. It never sees your hand, your face-down set cards or the order of either deck. On Hard and Expert it thinks ahead by playing each choice out, so it takes a moment longer.</p>
          </section>
          <OnlinePanel game="marvel" deck={picked && !picked.error ? { ids: picked.ids } : null} onRoom={onRoom} />
          <RankedPanel game="marvel" active={tab === 'online'} deck={picked && !picked.error ? picked.ids : null} onRoom={(p) => onRoom(p as ShadowPayload)} />
        </div>
      </div>
      <RecentList game="marvel" onWatch={onWatch} empty="Finished games show up here so you can watch them again or share them." />
      {reports ? (
        <section className="reports">
          <h2>Problem reports <small>{reports.filter((r) => !r.done && r.game === 'marvel').length} new</small></h2>
          {reports.filter((r) => older || !r.done).filter((r) => r.game === 'marvel').map((r) => (
            <article key={r.id} className={r.done ? 'done' : ''}>
              <header><b>Report {r.id}</b><span>{new Date(r.createdAt).toLocaleString()}</span>{r.match.turn != null ? <span>Turn {r.match.turn}</span> : null}{r.done ? <span>Handled</span> : null}</header>
              <p>{r.note}</p>
              {r.match.waiting ? <p className="fine">The game was asking: {r.match.waiting.text}</p> : null}
              {r.match.lastLog?.length ? <details><summary>Last lines of the game log</summary><ol>{r.match.lastLog.map((l, i) => <li key={i}>{l}</li>)}</ol></details> : null}
              <div className="acts"><button className="btn" onClick={() => onReport(r)}>Open this match</button><button className="ghost" onClick={() => mark(r, !r.done)}>{r.done ? 'Mark as new again' : 'Mark as handled'}</button></div>
            </article>
          ))}
          {!reports.some((r) => !r.done && r.game === 'marvel') ? <p className="fine">No new reports.</p> : null}
          {reports.some((r) => r.done && r.game === 'marvel') ? <button className="ghost" onClick={() => setOlder(!older)}>{older ? 'Hide handled reports' : `Show handled reports (${reports.filter((r) => r.done && r.game === 'marvel').length})`}</button> : null}
        </section>
      ) : null}
      {/* Phones only: keeps Start match in reach without scrolling to the bottom. */}
      <div className="startbar">
        <span><small>Your deck</small><b>{picked.label}</b></span>
        <button className="btn start" onClick={go}>Start match</button>
      </div>
    </main>
  )
}

/** An online match, kept on the server: waiting for the other player, then the same table as against the computer. */
function Room({ first, onExit, onWatch, onLive }: { first: ShadowPayload; onExit: () => void; onWatch: (r: Loaded) => void; onLive: () => void }) {
  const ref = useRef<ShadowRemote<MHR> | null>(null)
  if (!ref.current) ref.current = new ShadowRemote<MHR>(first, mhrShadow, mhrRefresh)
  const r = ref.current
  const setupOf = (rp: NonNullable<ShadowPayload['replay']>) => ({ seed: rp.seed, decks: rp.decks as [string[], string[]], names: rp.names, rps: true, turnAttacks: true })
  const room = useShadowRoom(r, 'marvel', setupOf)
  useEffect(() => { if (r.status !== 'waiting') onLive() }, [r.status]) // eslint-disable-line react-hooks/exhaustive-deps
  if (r.status === 'waiting' || !r.m) return <WaitingRoom r={r} ranked={!!r.ranked} path="/marvel/play" paused={room.paused} onLeave={() => void room.leave(onExit)} />
  const over = r.status === 'over'
  const foe = (1 - r.side) as 0 | 1
  const watchIt = () => { if (r.replay) onWatch({ game: 'marvel', when: Date.now(), winner: r.m!.s.winner, me: r.side, vs: r.names[foe], setup: setupOf(r.replay), answers: r.replay.answers, level: 'online' }) }
  return (
    <>
      {over ? <RankedResult result={r.ranked?.result} side={r.side} /> : null}
      <OnlineBar names={r.names} side={r.side} clock={room.clock} bubble={room.bubble} onEmote={room.emote} over={over} onLeave={() => void room.leave(onExit)} problem={room.problem} paused={room.paused} />
      <Table m={r.m} me={r.side} version={room.version} onAct={(i) => void room.act(i)} onSteps={(l) => void room.steps(l)}
        waitText={room.paused ? 'Paused. Tap anywhere to check again.' : `Waiting for ${r.names[foe]}…`}
        after={<>{r.replay ? <button className="btn" onClick={watchIt}>Watch replay</button> : null}<button className={r.replay ? 'ghost' : 'btn'} onClick={onExit}>Back to menu</button></>} />
    </>
  )
}

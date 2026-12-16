import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { LangMenu } from '../LangPicker'
import { DEFS, Match, type Def, type Ev, type Opt, type Req, type Setup, type Side } from '../sim/engine'
import { play, setSound, unlockSound } from './sound'
import { PowerNum, useGlide } from './motion'
import { EMOTES, RemoteMatch, claimTimeout, createRoom, findMatch, joinRoom, leaveRoom, sendChoice, sendEmote, setRoomPay, watchRoom, type Payload } from './online'
import { reportExpert } from '../stats'
import { recordGame } from '../cloud'
import { readReplayLink, type Replay } from './replay'
import { copyText, keepLeft, linkFor, loadMatch, replayInUrl, saveMatch, showInUrl, type Loaded } from './replays'
import { RecentList, useShareReplay } from './RecentList'
import { authReady, currentAccount } from '../auth'
import { listDecks, type CloudDeck } from '../cloud'
import { cpuChoice, LEVELS, tutorChoice, type Level } from '../sim/ai'
import { cpuAsync } from '../sim/cpu-async'
import { PRACTICE, expandDeck } from '../sim/decks'
import AccountChip from '../AccountChip'
import { GamesBar, SiteMenu, store, type Deck, type View } from '../game'
import { TUTORIAL_SEED, lessonFor, steadyRandom, tipFor, tutorialDecks, type Tutor } from './tutor'
import { MatchMenu, ReplayDock, takeUndoMark, turnStarts, undoMark, useLogNames, useNumberKeys, type MenuActs } from './board-kit'
import { RpsPick, RpsResult, RpsRound, lastRound, rpsBanner } from './Rps'
import { sbDecks, type SbBoard } from '../sim/sandbox'
import Editor, { type DeckPick, type SbOpts } from './sandbox/Editor'
import { hbSandbox } from './sandbox/hb'

/** The end of the match bar: the language menu and the way back to the menu, supplied by the page. */
const BarEnd = createContext<React.ReactNode>(null)

/** "CPU wins", but "You win" when the replay is of your own match. */
const winsText = (name: string) => (name === 'You' ? 'You win' : `${name} wins`)

// The match in progress is kept in the browser as its setup plus the list of choices
// made so far. Nothing is sent to a server.
type Save = { v: number; setup: Setup; answers: number[]; level: Level; tutorial?: { color: Tutor['color']; seen: string[] }; /** Sandbox match (Jeff 2026-12-15); `both`: one person plays both sides. */ sb?: { both: boolean } }
const SAVE_VERSION = 1
const SAVE_KEY = 'hb.play'
const SB_KEY = 'hb.sandbox.match'

const img = (id: string, view: View, large = false) => {
  const v = DEFS.get(id)?.v
  return `/cards/horobeat/${view}${large ? '-lg' : ''}/${id}.webp${v && view === 'en' ? `?v=${v}` : ''}`
}

type Choice = { key: string; label: string; note: string; ids: string[]; error: string }

function deckChoices(account: CloudDeck[]): Choice[] {
  const out: Choice[] = []
  const add = (key: string, label: string, deck: Deck) => {
    const { ids, error } = expandDeck(deck)
    if (!ids.length) return
    out.push({ key, label, note: error ? `${ids.length}/50 cards` : '', ids, error })
  }
  // A deck shared by link opens straight into the simulator.
  const d = new URLSearchParams(location.hash.slice(1)).get('d')
  if (d) {
    const deck: Deck = {}
    for (const part of d.split('~')) {
      const [id, n] = part.split('.')
      if (DEFS.has(id) && Number(n) > 0) deck[id] = Math.min(Number(n), 4)
    }
    add('link', new URLSearchParams(location.hash.slice(1)).get('n') || 'Shared deck', deck)
  }
  add('current', store.get('hb.name', '') || 'Deck in the builder', store.get<Deck>('hb.deck', {}))
  // Decks saved to the player's account.
  for (const d of account) add(`account:${d.id}`, d.name || 'Untitled deck', d.cards)
  for (const s of store.get<{ id: string; name: string; deck: Deck }[]>('hb.saved', [])) add(`saved:${s.id}`, s.name || 'Untitled deck', s.deck)
  for (const p of PRACTICE) out.push({ key: `practice:${p.color}`, label: p.name, note: '', ids: p.ids, error: '' })
  return out
}

/** The player's last choice between paying Ena by hand and letting the game pay. */
const savedPay = () => store.get<boolean>('hb.manualPay', false) === true

export default function Play() {
  const [save, setSave] = useState<Save | null>(() => {
    const s = store.get<Save | null>(SAVE_KEY, null)
    return s && s.v === SAVE_VERSION ? s : null
  })
  const [playing, setPlaying] = useState(false)
  const [view, setView] = useState<View>(() => store.get<View>('hb.view', 'en'))
  const [matchId, setMatchId] = useState(0)
  const [room, setRoom] = useState<Payload | null>(null)
  // A replay opened from a shared link, or from the list of recent matches.
  const [watch, setWatch] = useState<Loaded | null>(null)
  const [watchId, setWatchId] = useState(0)
  const openReplay = (r: { setup: unknown; answers: number[] } & Partial<Loaded>) => {
    const full: Loaded = { game: 'horobeat', when: Date.now(), winner: null, me: 0, vs: '', ...r }
    setWatch(full)
    setWatchId((n) => n + 1)
    // The address bar shows the replay's own link while it is open (Jeff 2026-12-16).
    if (full.id) showInUrl(full.id)
  }
  useEffect(() => {
    const check = () => { if (location.hash.includes('replay=')) void readReplayLink(location.hash).then((r) => r && openReplay(r)) }
    check()
    // A replay link: /replay/<id> lands here as ?replay=<id>.
    const id = replayInUrl()
    if (id) void loadMatch(id).then((r) => { if (r) openReplay(r); else { showInUrl(null); alert('This replay could not be found. The link may be wrong.') } })
    window.addEventListener('hashchange', check)
    return () => window.removeEventListener('hashchange', check)
  }, [])
  const closeReplay = () => {
    setWatch(null)
    showInUrl(null)
  }
  useEffect(() => store.set('hb.view', view), [view])

  // A new match starts with the Ena payment setting the player used last time.
  const start = (ids: string[], cpuIds: string[], level: Level) => begin({ v: SAVE_VERSION, setup: { seed: Math.floor(Math.random() * 2 ** 31), decks: [ids, cpuIds], names: ['You', 'CPU'], manualPay: [savedPay(), false], rps: true }, answers: [], level })
  const tutorial = (color: Tutor['color']) => {
    const { mine, theirs } = tutorialDecks(color)
    begin({ v: SAVE_VERSION, setup: { seed: TUTORIAL_SEED[color], decks: [mine.ids, theirs.ids], names: ['You', 'CPU'] }, answers: [], level: 'easy', tutorial: { color, seen: [] } })
  }
  // A match against the computer that is given up or replaced before its end still goes into Recent matches (Jeff 2026-12-16).
  // The table writes each move straight to the browser, so the match as it stands is read from there.
  const giveUp = () => {
    const cur = store.get<Save | null>(SAVE_KEY, null)
    if (!cur || cur.v !== SAVE_VERSION || cur.tutorial || cur.answers.length < 6) return
    try { if (Match.replay(cur.setup, cur.answers).s.phase === 'over') return } catch { return }
    keepLeft({ game: 'horobeat', setup: cur.setup, answers: cur.answers, vs: `CPU (${cur.level})`, level: cur.level })
  }
  const begin = (next: Save) => {
    // A new match (not Undo, which keeps the same one).
    if (next.setup.seed !== store.get<Save | null>(SAVE_KEY, null)?.setup.seed) giveUp()
    store.set(SAVE_KEY, next)
    setSave(next)
    setMatchId((n) => n + 1)
    setPlaying(true)
  }
  const leave = () => { setPlaying(false); setSbPlaying(false) }
  // Sandbox (Jeff 2026-12-15): set up any board, then play it against the computer or both sides yourself. Kept apart from the normal match.
  const [sbSave, setSbSave] = useState<Save | null>(() => {
    const s = store.get<Save | null>(SB_KEY, null)
    return s && s.v === SAVE_VERSION && s.sb ? s : null
  })
  const keepSb = (s: Save | null) => { store.set(SB_KEY, s); setSbSave(s) }
  const [sbPlaying, setSbPlaying] = useState(false)
  const [editor, setEditor] = useState<{ decks: DeckPick[]; start: { board: SbBoard; opts: SbOpts } | null } | null>(null)
  const [sbDeckList, setSbDeckList] = useState<DeckPick[]>([])
  const startSandbox = (board: SbBoard, opts: SbOpts) => {
    keepSb({ v: SAVE_VERSION, setup: { seed: Math.floor(Math.random() * 2 ** 31), decks: sbDecks(board), names: opts.both ? ['Player 1', 'Player 2'] : ['You', 'CPU'], manualPay: [savedPay(), false], board }, answers: [], level: (opts.level as Level) || 'normal', sb: { both: opts.both } })
    setEditor(null)
    setMatchId((n) => n + 1)
    setSbPlaying(true)
    window.scrollTo(0, 0)
  }
  const editFrom = (b: SbBoard) => {
    setEditor({ decks: sbDeckList, start: { board: b, opts: { both: !!sbSave?.sb?.both, level: sbSave?.level || 'normal' } } })
    setSbPlaying(false)
  }
  const drop = () => {
    giveUp()
    store.set(SAVE_KEY, null)
    setSave(null)
    setPlaying(false)
  }

  return (
    <div className={`app play ${(playing && save) || (sbPlaying && sbSave) || watch || (room && room.status !== 'waiting') ? 'in-match' : ''}`} onPointerDown={unlockSound}>
      {(playing && save) || (sbPlaying && sbSave) || watch || room ? null : <GamesBar current="horobeat" />}
      <header className="top">
        <a className="brand" href="/horobeat">
          <span className="brand-game">HORO-BEAT</span>
          <span className="brand-tool">Play</span>
        </a>
        <LangMenu view={view} setView={setView} />
        {(playing && save) || (sbPlaying && sbSave) || watch || room ? null : <AccountChip />}
        {watch ? <button className="signin" onClick={closeReplay}>Close replay</button> : room ? null : playing || sbPlaying ? <button className="signin" onClick={leave}>Menu</button> : <a className="signin" href="/">Deck builder</a>}
      </header>
      {(playing && save) || (sbPlaying && sbSave) || watch || room ? null : <SiteMenu game="horobeat" current="/play" />}
      <BarEnd.Provider value={<><LangMenu view={view} setView={setView} />{watch ? <button className="ctl mbar-menu" onClick={closeReplay}>Close replay</button> : null}</>}>
      {watch ? (
        <ReplayTable key={watchId} replay={watch} view={view} onExit={closeReplay} />
      ) : room ? (
        <Room key={room.code} first={room} view={view} onWatch={openReplay} onExit={() => { store.set('hb.room', ''); setRoom(null) }} />
      ) : sbPlaying && sbSave ? (
        <LocalTable key={`s${matchId}`} save={sbSave} view={view} onAgain={() => { keepSb({ ...sbSave, answers: [] }); setMatchId((n) => n + 1) }}
          onMenu={() => { keepSb(null); setSbPlaying(false) }} onWatch={openReplay} onLeave={leave} onEdit={editFrom}
          onUndo={(answers) => { keepSb({ ...sbSave, answers }); setMatchId((n) => n + 1) }} />
      ) : editor ? (
        <Editor ad={hbSandbox} pic={(id) => img(id, view)} decks={editor.decks} levels={LEVELS} start={editor.start} onStart={startSandbox} onClose={() => setEditor(null)} />
      ) : playing && save ? (
        <LocalTable key={matchId} save={save} view={view} onAgain={() => (save.tutorial ? tutorial(save.tutorial.color) : start(save.setup.decks[0], save.setup.decks[1], save.level))}
          onSwap={save.tutorial ? () => tutorial(save.tutorial!.color === 'Red' ? 'Green' : 'Red') : undefined} onMenu={drop} onWatch={openReplay}
          onLeave={leave} onUndo={(answers) => begin({ ...save, answers })} />
      ) : (
        <Lobby save={save} view={view} onResume={() => setPlaying(true)} onStart={start} onTutorial={tutorial} onWatch={openReplay} onRoom={(p) => { store.set('hb.room', p.code); setRoom(p) }}
          sbSave={sbSave} onSandbox={(decks) => { setSbDeckList(decks); setEditor({ decks, start: null }) }} onSandboxResume={(decks) => { setSbDeckList(decks); setSbPlaying(true) }} />
      )}
      </BarEnd.Provider>
    </div>
  )
}

function Lobby({ save, view, onResume, onStart, onTutorial, onRoom, onWatch, sbSave, onSandbox, onSandboxResume }: { save: Save | null; view: View; onResume: () => void; onStart: (ids: string[], cpuIds: string[], level: Level) => void; onTutorial: (color: Tutor['color']) => void; onRoom: (p: Payload) => void; onWatch: (r: Loaded) => void; sbSave: Save | null; onSandbox: (decks: DeckPick[]) => void; onSandboxResume: (decks: DeckPick[]) => void }) {
  // Decks saved to the account load after the page opens, for players who are signed in.
  const [account, setAccount] = useState<CloudDeck[]>([])
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  useEffect(() => {
    let live = true
    currentAccount()
      .then((a) => {
        if (!live) return
        setSignedIn(!!a)
        if (a) return listDecks('horobeat').then((r) => live && setAccount(r.decks))
      })
      .catch(() => live && setSignedIn(false))
    return () => { live = false }
  }, [])
  const choices = useMemo(() => deckChoices(account), [account])
  const [mine, setMine] = useState(() => (choices.find((c) => !c.error) || choices[0]).key)
  // Playing a friend.
  const [name, setName] = useState(() => store.get('hb.pname', ''))
  const [code, setCode] = useState(() => (new URLSearchParams(location.hash.slice(1)).get('room') || '').toUpperCase().slice(0, 5))
  const [busy, setBusy] = useState('')
  const [problem, setProblem] = useState('')
  const lastRoom = store.get('hb.room', '')
  const [tab, setTab] = useState<'cpu' | 'online' | 'learn' | 'recent' | 'sandbox'>('cpu')
  const phoneTip = useMemo(() => matchMedia('(pointer: coarse)').matches && !matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches, [])
  const online = async (what: 'create' | 'join' | 'rejoin' | 'find') => {
    setProblem('')
    setBusy(what)
    store.set('hb.pname', name.trim())
    try {
      const who = name.trim() || 'Player'
      onRoom(what === 'find' ? await findMatch(who, picked.ids, 'horobeat', savedPay()) : what === 'create' ? await createRoom(who, picked.ids, 'horobeat', savedPay()) : what === 'join' ? await joinRoom(code, who, picked.ids, 'horobeat', savedPay()) : await joinRoom(lastRoom, who))
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Something went wrong. Please try again.')
      if (what === 'rejoin') store.set('hb.room', '')
    }
    setBusy('')
  }
  const [theirs, setTheirs] = useState('random')
  const [level, setLevel] = useState<Level>('normal')
  const picked = choices.find((c) => c.key === mine) || choices[choices.length - 1]
  const canResume = useMemo(() => {
    if (!save) return false
    try {
      return Match.replay(save.setup, save.answers).s.phase !== 'over'
    } catch {
      return false
    }
  }, [save])
  const face = (ids: string[]) => {
    const count = new Map<string, number>()
    ids.forEach((id) => count.set(id, (count.get(id) || 0) + 1))
    return [...count.keys()].sort((a, b) => DEFS.get(b)!.cost - DEFS.get(a)!.cost)[0]
  }
  // The player's own playable decks, which the CPU can also be given.
  const own = choices.filter((c) => !c.key.startsWith('practice:') && !c.error)
  const go = () => {
    const cpu = own.find((c) => c.key === theirs) || PRACTICE.find((p) => p.color === theirs) || PRACTICE[Math.floor(Math.random() * PRACTICE.length)]
    onStart(picked.ids, cpu.ids, level)
  }

  return (
    <main className="lobby" data-lob="2" data-tab={tab}>
      <h1>Play HORO-BEAT</h1>
      <p className="lede">A full match with the official rules, right in your browser. Practice against the computer, find a match online, or play a friend with a room code.</p>
      {phoneTip ? <p className="fine app-tip">On your phone? Add this page to your home screen to play full screen like an app: on iPhone tap Share, then Add to Home Screen. On Android tap the menu, then Install app.</p> : null}
      {canResume ? (
        <div className="resume">
          <span>{save?.tutorial ? 'You have a tutorial in progress.' : 'You have a match in progress.'}</span>
          <button className="btn" onClick={onResume}>Resume match</button>
        </div>
      ) : null}
      <div className="modes" role="tablist" aria-label="How do you want to play?">
        {([['cpu', 'Play the computer', 'Five levels, Beginner to Expert'], ['online', 'Play online', 'Find a match or use a room code'], ['learn', 'Learn by playing', 'A guided match with tips'], ['recent', 'Recent matches', 'Watch your games again'], ['sandbox', 'Sandbox', 'Set up any board and test it']] as const).map(([k, title, note]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><b>{title}</b><span>{note}</span></button>
        ))}
      </div>
      <section className="learn blk-learn">
        <div className="learn-decks" aria-hidden="true">
          <img src={img(tutorialDecks('Red').mine.ids.find((id) => id.startsWith('hd01-017'))!, view)} alt="" />
          <img src={img(tutorialDecks('Green').mine.ids.find((id) => id.startsWith('hd02-017'))!, view)} alt="" />
        </div>
        <div className="learn-text">
          <h2>Learn by playing</h2>
          <p>New to HORO-BEAT? Play a guided match with the two Start Decks. Short tips explain each part of the game the first time it comes up, and the next good move is pointed out for you.</p>
          <div className="learn-actions">
            <button className="btn" onClick={() => onTutorial('Red')}>Play as Red</button>
            <button className="btn" onClick={() => onTutorial('Green')}>Play as Green</button>
          </div>
          <p className="fine">Red Start Deck: Leojin against Green Start Deck: Shinazui. The computer plays the other deck.</p>
        </div>
      </section>
      <section className="sandbox blk-sandbox">
        <h2>Sandbox</h2>
        <p>Put any cards anywhere on both sides, choose whose turn it is, then play it out. Good for checking how a card or ruling works.</p>
        <div className="acts">
          <button className="btn" onClick={() => onSandbox(choices.filter((c) => !c.error).map((c) => ({ key: c.key, label: c.label, ids: c.ids })))}>Open the sandbox</button>
          {sbSave ? <button className="ghost" onClick={() => onSandboxResume(choices.filter((c) => !c.error).map((c) => ({ key: c.key, label: c.label, ids: c.ids })))}>Resume sandbox match</button> : null}
        </div>
        <p className="fine">Play against the computer, or play both sides yourself. Save setups to use again later. Sandbox games are not added to Recent matches or deck stats.</p>
      </section>
      <div className="lobby-cols">
        <section className="blk-decks">
          <h2>Your deck</h2>
          <ul className="deck-list">
            {choices.map((c) => (
              <li key={c.key}>
                <button className={`deck-pick ${c.key === mine ? 'on' : ''}`} disabled={!!c.error} onClick={() => setMine(c.key)} title={c.error}>
                  <img src={img(face(c.ids), view)} alt="" loading="lazy" />
                  <span className="deck-pick-name">{c.label}</span>
                  <span className="deck-pick-note">{c.note || deckColors(c.ids)}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="fine">
            {signedIn === false && authReady
              ? <>Your saved decks appear here once you <a href="/horobeat">sign in on the deck builder</a>. Decks need exactly 50 cards to be played.</>
              : <>Decks from your account and from the <a href="/horobeat">deck builder</a> show up here once they have 50 cards.</>}
          </p>
        </section>
        <div className="lobby-right">
        <section className="blk-cpu">
          <h2>Play the computer</h2>
          <div className="field-row">
            <span>CPU deck</span>
            <select className="pick" aria-label="CPU deck" value={own.some((c) => c.key === theirs) || !theirs.includes(':') ? theirs : 'random'} onChange={(e) => setTheirs(e.target.value)}>
              <optgroup label="Practice decks">
                <option value="random">Random practice deck</option>
                {PRACTICE.map((p) => <option key={p.color} value={p.color}>{p.name}</option>)}
              </optgroup>
              {own.length ? (
                <optgroup label="Your decks">
                  {own.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                </optgroup>
              ) : null}
            </select>
          </div>
          <div className="field-row">
            <span>Difficulty</span>
            <div className="seg small levels">
              {LEVELS.map((l) => (
                <button key={l.id} className={level === l.id ? 'on' : ''} onClick={() => setLevel(l.id)}>{l.label}</button>
              ))}
            </div>
          </div>
          <button className="btn start" onClick={go} disabled={!!picked.error}>Start match</button>
          <p className="fine">The CPU follows the same rules you do. It never sees your hand or the order of either deck. On Hard and Expert it thinks ahead by imagining the cards you might be holding and playing each choice out, so it takes a moment longer.</p>
          <p className="fine">New to the game? Read <a href="/how-to-play">How to play</a> first. It takes about five minutes.</p>

        </section>
        <section className="blk-online">
          <h2 className="friend-title">Play online</h2>
          <div className="field-row">
            <label htmlFor="pname">Your name</label>
            <input id="pname" className="text" value={name} maxLength={16} placeholder="Player" onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="friend-actions">
            <button className="btn" onClick={() => online('find')} disabled={!!picked.error || !!busy}>{busy === 'find' ? 'Starting…' : 'Find a match'}</button>
            <span className="fine">Play whoever else is looking right now.</span>
          </div>
          <div className="friend-actions">
            <button className="btn" onClick={() => online('create')} disabled={!!picked.error || !!busy}>{busy === 'create' ? 'Making room…' : 'Create a room'}</button>
            <span>or</span>
            <input className="text code" value={code} maxLength={5} placeholder="CODE" aria-label="Room code" onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} />
            <button className="btn" onClick={() => online('join')} disabled={!!picked.error || !!busy || code.length !== 5}>{busy === 'join' ? 'Joining…' : 'Join'}</button>
          </div>
          {lastRoom ? <p className="fine">You were in room {lastRoom}. <button className="linkish" onClick={() => online('rejoin')} disabled={!!busy}>Go back to it</button></p> : null}
          {problem ? <p className="fine problem">{problem}</p> : null}
          <p className="fine">Or create a room and send the code to a friend. They pick a deck, type the code and join. You play with the deck selected on the left. Each choice has a 90 second clock.</p>
        </section>
        </div>
      </div>
      <RecentList game="horobeat" onWatch={onWatch} empty="Finished matches show up here so you can watch them again or share them." />
      {/* Phones only: keeps Start match in reach without scrolling to the bottom (Jeff 2026-12-13). */}
      <div className="startbar">
        <span><small>Your deck</small><b>{picked.label}</b></span>
        <button className="btn start" onClick={go} disabled={!!picked.error}>Start match</button>
      </div>
    </main>
  )
}

function deckColors(ids: string[]) {
  const n = new Map<string, number>()
  ids.forEach((id) => n.set(DEFS.get(id)!.color, (n.get(DEFS.get(id)!.color) || 0) + 1))
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c).join(' / ')
}

/** A match against a friend. The server runs it; this screen checks in for news. */
function Room({ first, view, onExit, onWatch }: { first: Payload; view: View; onExit: () => void; onWatch: (r: Replay) => void }) {
  const ref = useRef<RemoteMatch | null>(null)
  if (!ref.current) ref.current = new RemoteMatch(first)
  const m = ref.current
  const [version, setVersion] = useState(0)
  const [sure, setSure] = useState(false)
  const [copied, setCopied] = useState(false)
  const kick = useRef<() => void>(() => {})

  // Check in with the server. watchRoom slows down and then stops when nobody is there.
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    const w = watchRoom(m, () => setVersion((n) => n + 1), setPaused)
    kick.current = w.kick
    return w.stop
  }, [])

  // The turn clock: whoever has to move has 90 seconds. When the other player runs out, this player's
  // screen asks the server to move for them (it checks the time itself).
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(t)
  }, [])
  const claimed = useRef(0)
  const deadline = m.clock && m.status === 'playing' && m.turn != null ? m.clock.moveAt + m.clock.limit - m.skew : 0
  useEffect(() => {
    if (!deadline || m.turn === m.side || now < deadline + 2500 || claimed.current === deadline) return
    claimed.current = deadline
    void claimTimeout(m.code, m.rev).then((p) => { m.apply(p); setVersion((n) => n + 1) }).catch(() => { claimed.current = 0 })
  }, [now, deadline])
  // Quick messages. A new one from the other player shows for a few seconds.
  const lastSeq = useRef(m.eseq)
  const [bubble, setBubble] = useState<{ side: Side; text: string; key: number } | null>(null)
  useEffect(() => {
    const e = m.emote
    if (!e || e.seq === lastSeq.current) return
    lastSeq.current = e.seq
    if (e.by != null && e.by !== m.side && e.text) setBubble({ side: e.by as Side, text: e.text, key: e.seq })
  }, [version])
  const emote = (text: string) => {
    setBubble({ side: m.side, text, key: Date.now() })
    void sendEmote(m.code, text).then((r) => { if (r.ok) { lastSeq.current = r.seq; m.eseq = r.seq } }).catch(() => {})
  }
  // A finished match is kept for watching back.
  useEffect(() => {
    const r = m.replay
    if (!r) return
    const setup: Setup = { seed: r.seed, decks: r.decks, names: r.names, manualPay: r.manualPay }
    void saveMatch({ game: 'horobeat', setup, answers: r.answers, when: Date.now(), winner: m.s.winner ?? null, me: m.side, vs: m.nm((1 - m.side) as Side) || 'Opponent', level: 'online' })
    // Online matches are recorded once, from the winner's side.
    if (m.s.winner != null && m.s.winner === m.side) void recordGame('horobeat', `online winner=seat${m.s.winner} ${m.s.reason}`.slice(0, 300), { setup, answers: r.answers, winner: m.s.winner, online: true }).catch(() => {})
  }, [!!m.replay])

  const act = async (i: number) => {
    m.apply(await sendChoice(m.code, m.rev, i))
    setVersion((n) => n + 1)
    kick.current()
  }
  const pay = async (manual: boolean) => {
    store.set('hb.manualPay', manual)
    m.apply(await setRoomPay(m.code, m.rev, manual))
    setVersion((n) => n + 1)
    kick.current()
  }
  const leave = async () => {
    try {
      const p = await leaveRoom(m.code, m.rev)
      if (!p.gone) m.apply(p)
      // Leaving ends the match: it still goes into Recent matches, marked Left (Jeff 2026-12-16).
      const r = m.replay
      if (r) keepLeft({ game: 'horobeat', setup: { seed: r.seed, decks: r.decks, names: r.names, manualPay: r.manualPay }, answers: r.answers, me: m.side, vs: m.nm((1 - m.side) as Side) || 'Opponent', level: 'online' })
    } catch { /* leaving anyway */ }
    onExit()
  }
  const link = `${location.origin}/play#room=${m.code}`

  if (m.status === 'waiting' && m.open) {
    return (
      <main className="lobby waiting">
        <h1>Finding a match</h1>
        <p className="searching" aria-hidden="true"><i /><i /><i /></p>
        <p className="lede">Looking for someone else who wants to play right now. Keep this page open.</p>
        <div className="friend-actions">
          <button className="ghost" onClick={leave}>Stop looking</button>
        </div>
        <p className="fine">{paused ? 'Paused to save power. Tap anywhere to keep looking.' : 'You will be matched with the next player who taps Find a match.'}</p>
      </main>
    )
  }
  if (m.status === 'waiting') {
    return (
      <main className="lobby waiting">
        <h1>Room code</h1>
        <p className="room-code">{m.code}</p>
        <p className="lede">Send this code to your friend. The match starts as soon as they join.</p>
        <div className="friend-actions">
          <button className="btn" onClick={() => { void navigator.clipboard?.writeText(link).then(() => setCopied(true)) }}>{copied ? 'Link copied' : 'Copy invite link'}</button>
          <button className="ghost" onClick={leave}>Cancel</button>
        </div>
        <p className="fine">{paused ? 'Paused to save power. Tap anywhere to keep waiting.' : 'Waiting for the other player…'}</p>
      </main>
    )
  }
  const foe = (1 - m.side) as Side
  return (
    <Table m={m} me={m.side} view={view} version={version} onAct={act} manualPay={m.manualPay} onPay={pay} waitText={paused ? 'Paused. Tap anywhere to check again.' : `Waiting for ${m.nm(foe)}…`}
      clock={deadline ? { left: Math.max(0, Math.ceil((deadline - now) / 1000)), mine: m.turn === m.side, strikes: m.clock!.strikes[m.side], max: m.clock!.max } : undefined}
      emotes={m.status === 'playing' ? { send: emote, bubble } : undefined}
      replay={m.replay ? { setup: { seed: m.replay.seed, decks: m.replay.decks, names: m.replay.names, manualPay: m.replay.manualPay }, answers: m.replay.answers } : undefined}
      onWatch={onWatch}
      after={<button className="btn" onClick={onExit}>Back to menu</button>}
      extra={m.status === 'over' ? null : <button className="ctl" onClick={() => (sure ? leave() : setSure(true))} onBlur={() => setSure(false)}>{sure ? 'Leave and lose?' : `Room ${m.code}`}</button>} />
  )
}

// How long each kind of event stays on screen at normal speed, in milliseconds.
const PACE: Record<string, number> = {
  round: 1250, phase: 900, line: 700, first: 900, draw: 380, charge: 520, summon: 720, waza: 1150, clash: 1300,
  down: 520, destroy: 700, damage: 760, trigger: 1500, recover: 420, ena: 420, refresh: 420, victory: 2200, note: 520,
}
const SOUND: Record<string, string> = {
  round: 'drum', phase: 'drum', line: 'line', first: 'drum', draw: 'draw', charge: 'charge', summon: 'summon', waza: 'waza', clash: 'clash',
  down: 'down', destroy: 'destroy', damage: 'damage', trigger: 'trigger', recover: 'recover', ena: 'charge', refresh: 'draw',
}
/** Rare cards and bosses get a short entrance of their own when they are played. */
const isStar = (id: string) => /-(sr|dr|sec)$/.test(id) || (DEFS.get(id)?.cost ?? 0) >= 7
// Everything runs at this fraction of the original pace, so 1× is unhurried and 3× is brisk.
const CALM = 0.55
const PHASES: [View2['phase'], string][] = [['summon', 'Summon'], ['battle', 'Battle'], ['end', 'End']]
type View2 = ReturnType<Match['snapshot']>

/** A match against the computer. It lives entirely in this browser. */
function LocalTable({ save, view, onAgain, onSwap, onMenu, onWatch, onLeave, onUndo, onEdit }: { save: Save; view: View; onAgain: () => void; onSwap?: () => void; onMenu: () => void; onWatch: (r: Replay) => void; onLeave: () => void; onUndo: (answers: number[]) => void; onEdit?: (b: SbBoard) => void }) {
  const sb = !!save.sb
  const both = !!save.sb?.both
  const ref = useRef<Match | null>(null)
  if (!ref.current) {
    ref.current = Match.replay(save.setup, save.answers)
    ref.current.record = true
  }
  const m = ref.current
  const [seen, setSeen] = useState(() => save.tutorial?.seen || [])
  const seenRef = useRef(seen)
  const keep = () => store.set(sb ? SB_KEY : SAVE_KEY, { ...save, answers: m.answers, tutorial: save.tutorial && { ...save.tutorial, seen: seenRef.current } })
  const send = (i: number) => {
    m.answer(i)
    keep()
    // A finished match (not a tutorial) is kept for watching back.
    if (m.s.phase === 'over' && !save.tutorial && !sb) {
      void saveMatch({ game: 'horobeat', setup: save.setup, answers: [...m.answers], when: Date.now(), winner: m.s.winner, me: 0, vs: `CPU (${save.level})`, level: save.level })
      // Matches against the Expert computer count toward deck stats.
      if (save.level === 'expert') reportExpert('horobeat', save.setup, [...m.answers])
      // Every finished match is recorded for study: the setup and every choice replay it with all cards open.
      if (m.s.winner != null) void recordGame('horobeat', `winner=${m.s.winner === 0 ? 'player' : 'cpu'} level=${save.level} ${m.s.reason}`.slice(0, 300), { setup: save.setup, answers: [...m.answers], level: save.level, winner: m.s.winner, me: 0 }).catch(() => {})
    }
  }
  const [manual, setManual] = useState(m.manualPay[0])
  const pay = (on: boolean) => {
    store.set('hb.manualPay', on)
    m.setManualPay(0, on)
    setManual(on)
    keep()
  }
  const tutor: Tutor | undefined = save.tutorial && {
    seen,
    color: save.tutorial.color,
    onSeen: (key) => {
      if (seenRef.current.includes(key)) return
      seenRef.current = [...seenRef.current, key]
      setSeen(seenRef.current)
      keep()
    },
    suggest: () => (m.req && m.req.p === 0 ? tutorChoice(m) : null),
    cpuPick: () => cpuChoice(m, 'easy', steadyRandom(save.setup.seed, m.answers.length)),
  }
  // Undo, as on the CookieRun board: back to your previous decision. The match is played again from the start up to that point.
  const undo = () => {
    const probe = new Match(save.setup)
    let back = -1
    m.answers.forEach((a, k) => {
      if (a >= 0 && probe.req && (both || probe.req.p === 0) && probe.req.kind !== 'pay') back = k
      probe.answer(a)
    })
    if (back < 0) return
    undoMark.quiet = true
    onUndo(m.answers.slice(0, back))
  }
  const menu: MenuActs = {
    tutorial: !!save.tutorial, onAgain, onLeave, onQuit: onMenu,
    sandbox: sb ? { onEdit: onEdit && (() => onEdit(m.board())), onRestart: () => { undoMark.quiet = true; onUndo([]) } } : undefined,
    report: () => ({ game: 'horobeat', match: { setup: save.setup, answers: [...m.answers], level: save.level, round: m.s.round, waiting: m.req ? { kind: m.req.kind, text: m.req.text } : null, lastLog: m.log.slice(-12).map((l) => l.text) } }),
  }
  return (
    <Table m={m} me={0} view={view} version={0} onAct={send} manualPay={manual} onPay={save.tutorial || both ? undefined : pay} cpu={both ? undefined : save.level} waitText="The computer is thinking…" tutor={tutor} hotseat={both} peek={sb}
      menu={menu} onUndo={save.tutorial ? undefined : undo}
      replay={save.tutorial ? undefined : { setup: save.setup, answers: m.answers }} onWatch={onWatch}
      after={onSwap
        ? <><button className="btn" onClick={onSwap}>Try the {save.tutorial!.color === 'Red' ? 'Green' : 'Red'} deck</button><button className="ghost" onClick={onMenu}>Back to menu</button></>
        : sb ? <><button className="btn" onClick={onAgain}>Play this setup again</button>{onEdit ? <button className="ghost" onClick={() => onEdit(m.board())}>Edit the board from here</button> : null}</>
        : <><button className="btn" onClick={onAgain}>Play again</button><button className="ghost" onClick={onMenu}>Change decks</button></>} />
  )
}

/** Watching a finished match back. The match is played again from its setup, one recorded choice at a time.
 *  The controls work like the CookieRun replay (Jeff 2026-12-13): jump to any point, a round or a step back or on. */
function ReplayTable({ replay, view, onExit }: { replay: Loaded; view: View; onExit: () => void }) {
  const setup = replay.setup as Setup
  const total = replay.answers.length
  // The round each recorded choice was made in, for the round buttons.
  const starts = useMemo(() => {
    const probe = new Match(setup)
    const at: number[] = []
    for (const a of replay.answers) { at.push(probe.s.round); probe.answer(a) }
    return turnStarts(at)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // A jump rebuilds the match at that point straight away; play then goes on from there.
  const [jump, setJump] = useState({ at: 0, n: 0 })
  const ref = useRef<{ m: Match; n: number } | null>(null)
  const next = useRef(0)
  if (!ref.current || ref.current.n !== jump.n) {
    const m = Match.replay(setup, replay.answers.slice(0, jump.at))
    m.record = true
    ref.current = { m, n: jump.n }
    next.current = jump.at
  }
  const m = ref.current.m
  const [paused, setPaused] = useState(false)
  const [nudge, setNudge] = useState(0)
  const [pos, setPos] = useState(0)
  const once = useRef(false)
  const pick = () => {
    if ((paused && !once.current) || next.current >= total) return null
    once.current = false
    return replay.answers[next.current++]
  }
  const go = (k: number) => { setPaused(true); setPos(k); setJump((j) => ({ at: Math.max(0, Math.min(total, k)), n: j.n + 1 })) }
  const { share, label } = useShareReplay(replay)
  return (
    <Table key={jump.n} m={m} me={0} view={view} version={nudge} spectate autoPick={pick}
      onAct={(i) => { m.answer(i); setPos(next.current) }}
      waitText={paused ? 'Replay paused.' : next.current >= total ? 'End of the recording.' : 'Replay'}
      extra={<button className="ctl" onClick={share}>{label === 'Copy replay link' ? 'Share replay' : label}</button>}
      dock={<ReplayDock pos={pos} total={total} starts={starts} unit="round" playing={!paused && pos < total}
        onPlay={() => { if (pos >= total) { go(0); setPaused(false) } else { setPaused(!paused); setNudge((n) => n + 1) } }}
        onGo={go} onStep={() => { once.current = true; setNudge((n) => n + 1) }} />}
      after={<><button className="btn" onClick={onExit}>Close replay</button><button className="ghost" onClick={share}>{label}</button></>} />
  )
}

/** What the table needs from a match, whether it runs here or on the server against a friend. */
export type TableMatch = {
  events: Ev[]
  req: Req | null
  log: { round: number; text: string }[]
  s: { cards: Record<number, string>; phase: string; winner: Side | null; reason: string }
  name(uid: number): string
  def(uid: number): Def
  nm(p: Side): string
  snapshot(): View2
}

export function Table({ m, me: seat0, view, version, onAct, manualPay, onPay, cpu, waitText, after, extra, tutor, spectate, autoPick, clock, emotes, replay, onWatch, menu, onUndo, dock, hotseat, peek: peekHand }: {
  m: TableMatch; me: Side; view: View; version: number; onAct: (i: number) => void | Promise<void>
  /** Watching only: no choices are offered, and `autoPick` supplies every move. */
  spectate?: boolean; autoPick?: () => number | null
  /** Online: seconds left for whoever has to move. */
  clock?: { left: number; mine: boolean; strikes: number; max: number }
  /** Online: quick messages, and the one showing now. */
  emotes?: { send: (text: string) => void; bubble: { side: Side; text: string; key: number } | null }
  /** A finished match that can be watched back or shared. */
  replay?: Pick<Replay, 'setup' | 'answers'>; onWatch?: (r: Replay) => void
  /** Paying Ena by hand or automatically, and the switch for it. No switch is shown without `onPay`. */
  manualPay?: boolean; onPay?: (manual: boolean) => void | Promise<void>
  cpu?: Level; waitText: string; after: React.ReactNode; extra?: React.ReactNode; tutor?: Tutor
  /** A match against the computer: the match menu, and going back to your previous decision. */
  menu?: MenuActs; onUndo?: () => void
  /** Replays: the controls shown in the bar at the bottom. */
  dock?: React.ReactNode
  /** Sandbox (Jeff 2026-12-15): one person plays both sides, so the table turns to whoever decides next; `peek` lets the other hand be shown. */
  hotseat?: boolean; peek?: boolean
}) {
  const [seat, setSeat] = useState<Side>(() => (hotseat && m.req ? m.req.p : seat0))
  const me: Side = hotseat ? seat : seat0
  const foe = (1 - me) as Side
  const barEnd = useContext(BarEnd)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [tick, setTick] = useState(0)
  // Events are played back one at a time. `cursor` is how many have been shown.
  const [cursor, setCursor] = useState(0)
  const [speed, setSpeed] = useState(() => store.get('hb.speed', 1))
  const [sound, setSoundOn] = useState(() => store.get('hb.sound', true))
  const [sel, setSel] = useState<number | null>(null)
  const [look, setLook] = useState<string | null>(null)
  const [zoom, setZoom] = useState(false)
  const [pile, setPile] = useState<{ title: string; uids: number[] } | null>(null)
  const logRef = useRef<HTMLOListElement>(null)
  const tableRef = useRef<HTMLElement>(null)
  const ghostRef = useRef<HTMLImageElement>(null)
  const drag = useRef<{ uid: number; x0: number; y0: number; on: boolean } | null>(null)
  const dropRef = useRef<(uid: number, where: string) => void>(() => {})
  const justDragged = useRef(false)
  const [dragging, setDragging] = useState<number | null>(null)
  const lastPw = useRef<number[][]>([[0, 0, 0, 0, 0], [0, 0, 0, 0, 0]])
  // A new match opens with a short face-off before the first hand is shown.
  const [intro, setIntro] = useState(() => !takeUndoMark() && !peekHand && m.log.length <= 6 && m.s.phase !== 'over')
  const [resultOpen, setResultOpen] = useState(true)
  const [emoteOpen, setEmoteOpen] = useState(false)
  // Full screen, for phones and tablets that allow it (not when already opened from the home screen).
  const canFull = typeof document !== 'undefined' && !!document.fullscreenEnabled && matchMedia('(pointer: coarse)').matches && !matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches
  const [isFull, setIsFull] = useState(false)
  useEffect(() => {
    const on = () => setIsFull(!!document.fullscreenElement)
    document.addEventListener('fullscreenchange', on)
    return () => document.removeEventListener('fullscreenchange', on)
  }, [])
  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
    else void document.documentElement.requestFullscreen().catch(() => {})
  }
  const [copied, setCopied] = useState('')
  const shareReplay = async () => {
    if (!replay) return
    setCopied('Making link…')
    const url = await linkFor({ game: 'horobeat', when: 0, winner: null, me: 0, vs: '', setup: replay.setup, answers: replay.answers })
    setCopied(!url ? 'Try again' : (await copyText(url)) ? 'Link copied' : 'Link ready')
  }

  const spd = speed * CALM
  const ev: Ev | null = cursor < m.events.length ? m.events[cursor] : null
  const playing = !!ev
  // The moment a rare card or a boss is played, it takes the stage for a beat.
  const star = ev && ev.t === 'summon' && ev.uid != null && m.s.cards[ev.uid] && isStar(m.s.cards[ev.uid]) ? m.s.cards[ev.uid] : null
  const heavy = ev && ev.t === 'damage' && ((ev.n ?? 0) >= 2 || (ev.broken ?? 0) > 0)
  const v = useMemo(() => (ev ? ev.view : m.snapshot()), [ev, tick, version])
  const req = m.req
  const mine = !spectate && !playing && req && req.p === me ? req : null
  // Replays show the other player's hand face-up, so you can see what they were holding (Jeff 2026-12-11). It can be hidden again.
  const [openHand, setOpenHand] = useState(true)
  const handOpen = (!!spectate || !!peekHand) && openHand
  useEffect(() => { if (hotseat && !playing && m.req && m.req.p !== seat) setSeat(m.req.p) })
  const over = !playing && m.s.phase === 'over'
  // The tutorial's lesson for this moment, and the move it suggests.
  const hint = useMemo(() => (tutor && mine && !busy ? tutor.suggest() : null), [mine, busy, tick, version, cursor])
  const hintOpt = hint != null && mine ? mine.opts[hint] : null
  const lesson = tutor && !intro ? lessonFor({ ev, mine, me, seen: tutor.seen, color: tutor.color, hint: hintOpt }) : null

  useGlide(tableRef, v, spd)
  useEffect(() => { lastPw.current = v.pw.map((r) => [...r]) }, [v])
  useEffect(() => {
    if (!intro) return
    play('drum')
    const t = setTimeout(() => setIntro(false), 2400)
    return () => clearTimeout(t)
  }, [intro])
  useEffect(() => { store.set('hb.speed', speed) }, [speed])
  useEffect(() => { store.set('hb.sound', sound); setSound(sound) }, [sound])

  const togglePay = async () => {
    if (busy || !onPay) return
    setProblem('')
    setBusy(true)
    try {
      await onPay(!manualPay)
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'That did not go through. Please try again.')
    }
    setBusy(false)
    setTick((n) => n + 1)
  }
  const act = async (i: number) => {
    if (busy) return
    if (lesson && !lesson.pause) tutor!.onSeen(lesson.key)
    unlockSound()
    setProblem('')
    setBusy(true)
    try {
      await onAct(i)
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'That did not go through. Please try again.')
    }
    setBusy(false)
    setSel(null)
    setTick((n) => n + 1)
  }
  const skip = () => setCursor(m.events.length)

  // Step through what just happened, with a sound for each event.
  useEffect(() => {
    if (!ev || intro || lesson?.pause) return
    const sfx = ev.t === 'damage' && ev.broken ? 'heartbreak' : ev.t === 'victory' ? (ev.p === me ? 'win' : 'lose') : SOUND[ev.t]
    if (sfx) play(sfx)
    if (star) play('trigger')
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const base = (PACE[ev.t] ?? PACE.note) + (ev.t === 'damage' && ev.broken ? 300 : 0) + (heavy ? 250 : 0) + (star ? 1100 : 0)
    const t = setTimeout(() => setCursor((c) => c + 1), calm ? Math.min(base, 260) : base / spd)
    return () => clearTimeout(t)
  }, [cursor, ev, speed, intro, lesson?.key])
  // A replay: once the table has caught up, the next recorded choice is made.
  useEffect(() => {
    if (playing || intro || !autoPick || !m.req) return
    const t = setTimeout(() => {
      const i = autoPick()
      if (i != null) void act(i)
    }, 420 / spd)
    return () => clearTimeout(t)
  }, [tick, version, playing, speed, intro])
  // Once the table has caught up, the computer makes its next choice.
  useEffect(() => {
    if (playing || intro || !cpu || !m.req || m.req.p !== foe) return
    // Expert thinks in a background worker (it may plan a whole turn for up to 5 seconds); the page stays responsive meanwhile.
    let gone = false
    const t = setTimeout(() => {
      if (tutor) { act(tutor.cpuPick()); return }
      void cpuAsync('hb', m as unknown as Match, cpu, () => cpuChoice(m as unknown as Match, cpu)).then((c) => { if (!gone) act(c) })
    }, 520 / spd)
    return () => { gone = true; clearTimeout(t) }
  }, [tick, version, playing, speed, intro])
  useEffect(() => {
    const el = logRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [cursor, tick, version])
  // Number keys press the choices on screen, Esc closes what is open (as on the CookieRun board).
  useNumberKeys(tableRef, () => {
    const esc = [...(tableRef.current?.querySelectorAll<HTMLElement>('[data-esc]') ?? [])].pop() // the newest window on top
    if (esc) esc.click()
    else { setZoom(false); setPile(null) }
  })

  const opts = mine ? mine.opts.map((o, i) => ({ ...o, i })) : []
  const cardOpts = (uid: number) => opts.filter((o) => o.uid === uid)
  const trayKinds = mine && (mine.kind === 'pick' || mine.kind === 'check' || mine.kind === 'confirm')
  const tray = trayKinds ? [...new Set([...(mine!.show || []), ...opts.filter((o) => o.uid != null).map((o) => o.uid!)])] : []
  // When there is only one card to decide about, it is picked for you.
  const only = trayKinds ? [...new Set(opts.filter((o) => o.uid != null).map((o) => o.uid!))] : []
  const chosen = sel != null && cardOpts(sel).length ? sel : only.length === 1 ? only[0] : null
  const chosenOpts = chosen != null ? cardOpts(chosen) : []
  // Cards offered from the trash or the deck sit in the bar at the bottom. The bar grows when they appear, so it is brought fully into view:
  // before, the cards or their button could end up below the edge of the screen until the page was scrolled.
  const promptRef = useRef<HTMLDivElement>(null)
  const trayN = tray.length
  useEffect(() => {
    if (!trayN) return
    const id = requestAnimationFrame(() => promptRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' }))
    return () => cancelAnimationFrame(id)
  }, [trayN, chosen])
  // Ending a phase gets its own large button on the table.
  const bigOpt = trayKinds ? undefined : opts.find((o) => o.uid == null && (o.t === 'end' || o.t === 'skip'))
  const plain = opts.filter((o) => o.uid == null && o.t !== 'stack' && o !== bigOpt)
  const stackOpts = opts.filter((o) => o.t === 'stack')
  // Paying by hand: the Ena that can be tapped right now.
  const payOpt = (uid: number) => (mine && mine.kind === 'pay' ? opts.find((o) => o.t === 'ena' && o.uid === uid) : undefined)
  const targetAt = (side: Side, line: number) =>
    stackOpts.find((o) => o.side === side && o.line === line) || (side === me ? chosenOpts.find((o) => o.line === line && o.via) : undefined)

  const show = (uid: number) => setLook(m.s.cards[uid])
  // On a phone there is no side panel, so a tapped card opens large instead.
  const peek = (uid: number) => {
    show(uid)
    if (window.innerWidth < 1000) setZoom(true)
  }
  // Dragging a card from the hand onto a line or the Ena Zone plays it there.
  dropRef.current = (uid, where) => {
    const mineOpts = cardOpts(uid)
    const line = where.startsWith('line-') ? Number(where.slice(5)) : -1
    const o = where === 'ena' ? mineOpts.find((x) => x.t === 'charge')
      : mineOpts.find((x) => x.line === line && x.via) || (line === v.line ? mineOpts.find((x) => x.t === 'waza' || x.t === 'boost') : undefined)
    if (o) void act(o.i)
  }
  useEffect(() => {
    const move = (e: PointerEvent) => {
      const d = drag.current
      if (!d) return
      if (!d.on) {
        if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 12) return
        d.on = true
        setSel(d.uid)
        setDragging(d.uid)
        setLook(m.s.cards[d.uid])
      }
      if (ghostRef.current) ghostRef.current.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -62%) rotate(${Math.max(-10, Math.min(10, e.movementX))}deg)`
      e.preventDefault()
    }
    const up = (e: PointerEvent) => {
      const d = drag.current
      drag.current = null
      if (!d || !d.on) return
      setDragging(null)
      justDragged.current = true
      setTimeout(() => { justDragged.current = false }, 80)
      const hit = (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.closest<HTMLElement>('[data-drop]')
      if (hit) dropRef.current(d.uid, hit.dataset.drop!)
    }
    window.addEventListener('pointermove', move, { passive: false })
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [])
  const pickCard = (uid: number) => {
    if (justDragged.current) return
    unlockSound()
    play('click')
    show(uid)
    setSel(cardOpts(uid).length ? uid : null)
  }
  const lookDef = look ? DEFS.get(look)! : null
  // Card names in the match log open the card, as on the CookieRun board.
  const logText = useLogNames(m.s.cards, (id) => DEFS.get(id)?.name, (id, open) => { setLook(id); if (open && window.innerWidth < 1000) setZoom(true) })
  const fightLine = v.line
  const nm = (side: Side) => m.nm(side)

  /** The animation, if any, that the current event plays on one cell of the table. */
  const cellFx = (side: Side, line: number) => {
    if (!ev || ev.line !== line) return ''
    if (ev.t === 'clash') return ev.winner == null ? 'fx-clash' : ev.winner === side ? 'fx-clash fx-won' : 'fx-clash fx-lost'
    if (ev.p !== side) return ''
    return ev.t === 'summon' || ev.t === 'waza' || ev.t === 'down' || ev.t === 'destroy' || ev.t === 'recover' ? `fx-${ev.t}` : ''
  }
  const sideFx = (side: Side, kinds: string[]) => (ev && ev.p === side && kinds.includes(ev.t) ? `fx-${ev.t}` : '')

  const row = (side: Side) => (
    <div className={`lines ${side === me ? 'mine' : 'theirs'}`}>
      {[0, 1, 2, 3, 4].map((line) => {
        const P = v.ps[side]
        const st = P.lines[line]
        const top = st ? st.cards[st.cards.length - 1] : null
        const target = targetAt(side, line)
        const pw = v.pw[side][line]
        const other = v.ps[1 - side].lines[line] ? v.pw[1 - side][line] : -1
        const zone = P.waza[line]
        const fx = cellFx(side, line)
        return (
          <div
            key={fx ? `${line}-${cursor}` : line}
            className={`cell ${fightLine === line ? 'fight' : ''} ${target ? 'target' : ''} ${target && hintOpt && target.i === hint ? 'hint' : ''} ${st?.down ? 'down' : ''} ${fx}`}
            onClick={() => (target ? act(target.i) : top != null ? peek(top) : undefined)}
            role={target || top != null ? 'button' : undefined}
            data-drop={side === me ? `line-${line}` : undefined}
            onMouseEnter={top != null ? () => show(top) : undefined}
          >
            {top != null ? (
              <>
                <span className="cardwrap" data-uid={top} data-side={side}>
                  <img className="card" src={img(m.s.cards[top], view)} alt={m.name(top)} draggable={false} />
                </span>
                <PowerNum value={pw} from={lastPw.current[side][line] || pw} lead={fightLine === line && pw > other} spd={spd} />
                {st!.cards.length > 1 ? (
                  <button className="under" title="See the cards underneath" onClick={(e) => { e.stopPropagation(); setPile({ title: `Under ${m.name(top)} (${nm(side)}, Line ${line + 1})`, uids: st!.cards.slice(0, -1).reverse() }) }}>
                    +{st!.cards.length - 1} under
                  </button>
                ) : null}
                {st!.down ? <span className="state">Downed</span> : null}
                {v.dd[side][line] ? <span className="dd">×2</span> : null}
              </>
            ) : (
              <span className="slot">{line + 1}</span>
            )}
            {zone.length ? (
              <span className="zone">
                {zone.map((z) => (
                  <img key={z.uid} data-uid={z.uid} data-side={side} src={img(m.s.cards[z.uid], view)} alt={m.name(z.uid)} title={`${m.name(z.uid)}${z.boost ? ' (Boost)' : ''}`} />
                ))}
              </span>
            ) : null}
            {fx === 'fx-destroy' || fx.includes('fx-clash') ? <i className="burst" /> : null}
            {fx === 'fx-summon' ? <i className="ring" /> : null}
            {fx === 'fx-waza' && ev ? <b className="float gain">+{ev.boost ? m.def(ev.uid!).boost : m.def(ev.uid!).power}</b> : null}
          </div>
        )
      })}
    </div>
  )

  // One player's half of the table, laid out like the official play sheet:
  // Hearts on the left, the five lines in the middle, deck and Graveyard on the right,
  // and the Ena Zone along the outer edge.
  const half = (side: Side) => {
    const P = v.ps[side]
    const graveTop = P.grave[P.grave.length - 1]
    const unused = P.ena.filter((e) => !e.used).length
    return (
      <section className={`half ${side === me ? 'mine' : 'theirs'} ${v.phase === 'summon' && v.round > 0 && v.active === side ? 'active' : ''}`}>
        <div key={sideFx(side, ['damage']) ? `h${cursor}` : 'h'} className={`zone-hearts ${sideFx(side, ['damage'])}`}>
          <span className="zlabel">Hearts <b>{P.hearts.length}</b></span>
          <div className="heart-stack">
            {[...P.hearts].reverse().map((h) => (
              <span key={h.uid} className="hslot-heart" data-uid={h.uid} data-side={side}><i className={`cb ${h.down ? 'down' : ''}`} title={h.down ? 'Downed Heart' : 'Heart'} /></span>
            ))}
            {!P.hearts.length ? <span className="no-hearts">No Hearts left</span> : null}
          </div>
          {sideFx(side, ['damage']) && ev ? <b className="float hit">−{ev.n}</b> : null}
          {sideFx(side, ['damage']) && ev && ev.broken ? <span className="shards" aria-hidden="true">{Array.from({ length: 8 }, (_, i) => <i key={i} style={{ '--a': `${i * 45 + 10}deg` } as React.CSSProperties} />)}</span> : null}
        </div>
        {row(side)}
        <div
          key={sideFx(side, ['charge', 'ena']) ? `e${cursor}` : 'e'}
          className={`zone-ena ${sideFx(side, ['charge', 'ena'])} ${side === me && chosenOpts.some((o) => o.t === 'charge') ? 'target-zone' : ''} ${side === me && hintOpt?.t === 'charge' && chosen === hintOpt.uid ? 'hint' : ''}`}
          data-drop={side === me ? 'ena' : undefined}
          onClick={() => { const o = side === me ? chosenOpts.find((x) => x.t === 'charge') : undefined; if (o) void act(o.i) }}
        >
          <span className="zlabel">Ena <b>{unused}/{P.ena.length}</b></span>
          <div className="ena-cards">
            {P.ena.map((e) => (
              <span key={e.uid} className={`eslot ${side === me && payOpt(e.uid) ? 'can-pay' : ''}`} data-uid={e.uid} data-side={side}>
                <img className={e.used ? 'used' : ''} src={img(m.s.cards[e.uid], view)} alt={m.name(e.uid)} title={`${m.name(e.uid)}${e.used ? ' (used)' : ''}`} draggable={false}
                  onMouseEnter={() => show(e.uid)} onClick={(c) => { c.stopPropagation(); const o = side === me ? payOpt(e.uid) : undefined; if (o) void act(o.i); else peek(e.uid) }} />
              </span>
            ))}
          </div>
        </div>
        <div className="zone-piles">
          <div key={sideFx(side, ['draw']) ? `d${cursor}` : 'd'} className={`pile-slot ${sideFx(side, ['draw'])}`} title="Deck">
            {P.deck.length ? <i className="cb" data-deck={side} /> : <i className="cb none" data-deck={side} />}
            <span className="zlabel">Deck <b>{P.deck.length}</b></span>
          </div>
          <button className="pile-slot" disabled={!P.grave.length} onClick={() => setPile({ title: `${nm(side)}: Graveyard`, uids: [...P.grave].reverse() })}>
            {graveTop != null ? <img data-uid={graveTop} data-side={side} src={img(m.s.cards[graveTop], view)} alt="" draggable={false} /> : <i className="cb none" />}
            <span className="zlabel">Graveyard <b>{P.grave.length}</b></span>
          </button>
        </div>
      </section>
    )
  }
  const plate = (side: Side, tail?: React.ReactNode) => (
    <div className={`plate ${side === me ? 'mine' : 'theirs'}`}>
      <span className="who-name">{nm(side)}</span>
      {v.first === side && v.round > 0 && v.phase !== 'over' ? <em>First Player</em> : null}
      <span className="plate-stat">Hand <b>{v.ps[side].hand.length}</b></span>
      {tail}
    </div>
  )

  // The log only shows what has already been played back on the table.
  const shown = m.log.length - (m.events.length - cursor)
  const rounds: { round: number; lines: string[] }[] = []
  for (const l of m.log.slice(0, shown)) {
    const last = rounds[rounds.length - 1]
    if (last && last.round === l.round) last.lines.push(l.text)
    else rounds.push({ round: l.round, lines: [l.text] })
  }

  // Damage each side dealt over the match, read from the log, for the result screen.
  const stats = useMemo(() => {
    const out = { dealt: 0, taken: 0, biggest: 0 }
    if (!over) return out
    for (const l of m.log) {
      // "You take 1 damage." as well as "CPU takes 1 damage."
      const hit = /^(.+?) takes? (\d+) damage\./.exec(l.text)
      if (!hit) continue
      const n = Number(hit[2])
      if (hit[1] === nm(foe)) out.dealt += n
      else out.taken += n
      out.biggest = Math.max(out.biggest, n)
    }
    return out
  }, [over])

  // What is happening right now, in words.
  const who = v.active === me ? 'Your' : `${nm(foe)}'s`
  // Whose turn it is, for the glow on that side of the table and the match bar.
  const turnMine = v.round > 0 && v.active === me
  const step = v.round === 0 ? 'Getting ready'
    : v.phase === 'summon' ? `${who} Summon Phase`
    : v.phase === 'battle' ? (v.line >= 0 ? `Battle Phase · Line ${v.line + 1}` : 'Battle Phase')
    : v.phase === 'end' ? 'End Phase' : 'Match over'
  const banner = ev && ['round', 'phase', 'line', 'victory', 'trigger', 'first', 'rps'].includes(ev.t)
    ? ev.t === 'rps' ? rpsBanner(ev.text, ev.p === me, nm(ev.p!))
    : ev.t === 'round' ? { big: `Round ${v.round}`, small: `${nm(v.first)} ${nm(v.first) === 'You' ? 'go' : 'goes'} first` }
    : ev.t === 'phase' ? { big: step.replace(/ · .*/, ''), small: '' }
    : ev.t === 'line' ? { big: `Line ${ev.line! + 1}`, small: 'Battle' }
    : ev.t === 'victory' ? { big: spectate || hotseat ? winsText(nm(ev.p!)) : ev.p === me ? 'You win' : 'You lose', small: 'Finishing Blow' }
    : ev.t === 'trigger' ? { big: DEFS.get(m.s.cards[ev.uid!])!.trigger, small: m.name(ev.uid!) }
    : { big: ev.text.replace(/\.$/, ''), small: '' }
    : null

  return (
    <main ref={tableRef} className={`table mt ${over ? '' : turnMine ? 'turn-me' : 'turn-them'}`} data-board="3" onPointerDown={unlockSound} style={{ '--spd': spd } as React.CSSProperties}>
      <header className="mbar">
        <div className="mbar-l" aria-live="polite">
          <span className="mbar-game">HORO-BEAT</span>
          <span className="mbar-count">Round <b>{Math.max(v.round, 1)}</b></span>
          <ol className="mbar-steps">
            {PHASES.map(([key, label]) => <li key={key} className={v.phase === key ? 'on' : ''}>{label}</li>)}
          </ol>
          <span className={`mbar-who ${over ? '' : turnMine ? 'me' : 'them'}`}>{over ? 'Match over' : step}</span>
        </div>
        <div className="mbar-r controls">
          {clock ? <span className={`clock ${clock.mine ? 'mine' : ''} ${clock.left <= 15 ? 'low' : ''}`} role="timer" aria-label={clock.mine ? 'Your time to choose' : 'Their time to choose'}>{clock.mine ? 'Your move' : 'Their move'} <b>{Math.floor(clock.left / 60)}:{String(clock.left % 60).padStart(2, '0')}</b></span> : null}
          {emotes ? (
            <div className="emote-menu">
              <button className="ctl" aria-expanded={emoteOpen} onClick={() => setEmoteOpen(!emoteOpen)}>Say</button>
              {emoteOpen ? (
                <div className="emote-list" role="menu">
                  {EMOTES.map((t) => <button key={t} role="menuitem" onClick={() => { emotes.send(t); setEmoteOpen(false) }}>{t}</button>)}
                </div>
              ) : null}
            </div>
          ) : null}
          {extra}
          {spectate || peekHand ? <button className="ctl" aria-pressed={openHand} onClick={() => setOpenHand(!openHand)}>{openHand ? 'Hide their hand' : 'Show their hand'}</button> : null}
          <div className="seg" role="group" aria-label="Animation speed">
            {[1, 2, 3].map((n) => <button key={n} className={speed === n ? 'on' : ''} onClick={() => setSpeed(n)}>{n}×</button>)}
          </div>
          {onPay ? <button className="ctl" disabled={busy} onClick={togglePay} aria-pressed={!!manualPay} title="Auto pays Ena for you. Manual lets you tap the Ena you want to use.">Ena pay: {manualPay ? 'Manual' : 'Auto'}</button> : null}
          <button className="ctl" onClick={() => { unlockSound(); setSoundOn(!sound) }} aria-pressed={sound}>Sound {sound ? 'on' : 'off'}</button>
          {canFull ? <button className="ctl" onClick={toggleFull}>{isFull ? 'Exit full screen' : 'Full screen'}</button> : null}
          {onUndo ? <button className="ctl" disabled={!mine || busy} onClick={onUndo} title="Go back to your previous decision">Undo</button> : null}
          {barEnd}
          {menu ? <MatchMenu acts={menu} /> : null}
        </div>
      </header>
      <div className="board">
        <div className="cpu-row">
          {plate(foe)}
          <div className={`cpu-hand ${handOpen ? 'open' : ''}`} aria-label={`${nm(foe)}'s hand: ${v.ps[foe].hand.length} cards`}>
            {v.ps[foe].hand.map((u) => (handOpen ? <img key={u} className="cbo" data-uid={u} data-side={foe} src={img(m.s.cards[u], view)} alt={m.name(u)} onMouseEnter={() => show(u)} /> : <i key={u} className="cb" data-uid={u} data-side={foe} />))}
          </div>
        </div>
        <div className={`mat ${ev && ev.t === 'damage' ? `shake${cursor % 2}${heavy ? ' heavy' : ''}` : ''}`}>
          <div className="embers" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} />)}</div>
          {half(foe)}
          <div className="mid">
            {[0, 1, 2, 3, 4].map((line) => <span key={line} className={fightLine === line ? 'on' : ''}>Line {line + 1}</span>)}
          </div>
          {half(me)}
          {banner ? (
            <div key={cursor} className={`banner banner-${ev!.t} ${ev!.t === 'victory' && ev!.p !== me && !spectate && !hotseat ? 'lost' : ''}`}>
              {ev!.t === 'trigger' ? <img src={img(m.s.cards[ev!.uid!], view)} alt="" /> : null}
              <div>
                <strong>{banner.big}</strong>
                {banner.small ? <span>{banner.small}</span> : null}
              </div>
            </div>
          ) : null}
          {star ? (
            <div key={`star${cursor}`} className={`star-entry ${ev!.p === me ? 'mine' : 'theirs'}`} onClick={() => setCursor((c) => c + 1)}>
              <div className="star-stage">
                <i className="star-ring" />
                <div className="star-card">
                  <img src={img(star, view, true)} alt="" />
                  <i className="star-shine" />
                </div>
              </div>
              <div className="star-name">
                <strong>{DEFS.get(star)!.name}</strong>
                <span>{nm(ev!.p!)} · Level {DEFS.get(star)!.cost} · {DEFS.get(star)!.power.toLocaleString()} Power</span>
              </div>
            </div>
          ) : null}
          {heavy ? (
            <div key={`hit${cursor}`} className={`hit-flash ${ev!.p === me ? 'mine' : 'theirs'}`} aria-hidden="true">
              {(ev!.n ?? 0) >= 2 ? <strong>Double Damage</strong> : null}
            </div>
          ) : null}
          {emotes?.bubble ? (
            <div key={emotes.bubble.key} className={`emote-bubble ${emotes.bubble.side === me ? 'mine' : 'theirs'}`} role="status">{emotes.bubble.text}</div>
          ) : null}
          {mine && mine.kind === 'battle' ? (() => {
            const line = v.line
            const you = v.pw[me][line]
            const them = v.ps[foe].lines[line] ? v.pw[foe][line] : 0
            const gap = them - you
            return (
              <div className={`battle-pop ${line <= 1 ? 'right' : 'left'}`} role="dialog" aria-label="Your battle action" data-keys>
                <h3>Line {line + 1} battle</h3>
                <p className="bp-score"><span>You <b>{you}</b></span><i>vs</i><span>{nm(foe)} <b>{them}</b></span></p>
                <p className={`bp-state ${gap > 0 ? 'behind' : gap < 0 ? 'ahead' : ''}`}>
                  {gap > 0 ? `You are behind by ${gap}.` : gap < 0 ? `You are ahead by ${-gap}.` : 'It is a tie. A tie downs both Horobeat.'}
                </p>
                <ul>
                  {opts.filter((o) => o.uid != null).map((o) => {
                    const d = m.def(o.uid!)
                    const add = o.t === 'boost' ? d.boost : d.power
                    return (
                      <li key={o.i}>
                        <button className="bp-card" onClick={() => peek(o.uid!)} aria-label={`Read ${d.name}`}><img src={img(d.id, view)} alt="" /></button>
                        <div>
                          <strong>{o.t === 'boost' ? 'Boost' : 'Waza'} <em>+{add}</em></strong>
                          <span>{d.name}</span>
                        </div>
                        <button className={`btn ${o.i === hint ? 'hint' : ''}`} onClick={() => act(o.i)}>{o.t === 'boost' ? 'Use Boost' : 'Use Waza'} · pay {o.t === 'boost' ? 1 : d.cost}</button>
                      </li>
                    )
                  })}
                </ul>
                {tutor && hintOpt ? <p className="bp-tip">Suggested: {tipFor(hintOpt, (u) => m.name(u))}</p> : null}
                <button className={`ghost bp-pass ${hintOpt?.t === 'pass' ? 'hint' : ''}`} onClick={() => act(opts.find((o) => o.t === 'pass')!.i)}>Pass</button>
              </div>
            )
          })() : null}
          {ev && ev.t === 'waza' ? (
            <div key={cursor} className={`flash-card ${ev.p === me ? 'mine' : 'theirs'}`}>
              <img src={img(m.s.cards[ev.uid!], view)} alt="" />
              <span>{ev.boost ? 'Boost' : 'Waza'} <b>+{ev.boost ? m.def(ev.uid!).boost : m.def(ev.uid!).power}</b></span>
              <em>{nm(ev.p!)} · Line {ev.line! + 1}</em>
            </div>
          ) : null}
        </div>
        {plate(me)}
        <div className={`hand ${v.ps[me].hand.length > 8 ? 'packed' : v.ps[me].hand.length > 6 ? 'snug' : ''}`}>
          {v.ps[me].hand.map((u, i) => {
            return (
              <span key={u} className="hslot" data-uid={u} data-side={me} style={{ '--i': i, '--n': v.ps[me].hand.length } as React.CSSProperties}>
                <button
                  className={`hand-card ${cardOpts(u).length ? 'can' : ''} ${chosen === u ? 'sel' : ''} ${dragging === u ? 'lifted' : ''} ${hintOpt?.uid === u && chosen !== u ? 'hint' : ''}`}
                  onClick={() => pickCard(u)}
                  onMouseEnter={() => show(u)}
                  onPointerDown={(e) => { if (cardOpts(u).length && e.button === 0) drag.current = { uid: u, x0: e.clientX, y0: e.clientY, on: false } }}
                >
                  <img src={img(m.s.cards[u], view)} alt={m.name(u)} draggable={false} />
                </button>
              </span>
            )
          })}
          {!v.ps[me].hand.length ? <span className="empty">Your hand is empty.</span> : null}
        </div>
        <div className={`prompt mact ${mine ? 'go' : ''}`} aria-live="polite" ref={promptRef}>
          {over ? (
            <>
              <div className="act-text"><p className="result">{spectate || hotseat ? `${winsText(m.s.winner != null ? nm(m.s.winner as Side) : 'Nobody')}.` : m.s.winner === me ? 'You win.' : 'You lose.'} <span>{m.s.reason}</span></p></div>
              <div className="act-btns choices" data-keys>
                {after}
              </div>
            </>
          ) : playing ? (
            <>
              <div className="act-text"><p className="caption" key={cursor}>{ev!.text}</p></div>
              <div className="act-btns choices" data-keys><button className="ghost" onClick={skip}>Skip animation</button></div>
            </>
          ) : !mine ? (
            <div className="act-text"><p className="wait">{waitText}</p></div>
          ) : (
            <>
              <div className="act-text">
                <p>{problem ? <span className="problem">{problem} </span> : null}{mine.text}</p>
                {tutor && hintOpt && mine.kind !== 'battle' ? (
                  <p className="tip">Suggested: {tipFor(hintOpt, (u) => m.name(u))} <button className="linkish" onClick={() => act(hint!)}>Do this for me</button></p>
                ) : null}
                {tray.length ? (
                  <div className="tray">
                    {tray.map((u) => (
                      <button key={u} className={`hand-card ${cardOpts(u).length ? 'can' : 'dim'} ${chosen === u ? 'sel' : ''}`} onClick={() => pickCard(u)}>
                        <img src={img(m.s.cards[u], view)} alt={m.name(u)} draggable={false} />
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              <div className="act-btns" data-keys>
                <div className="choices" hidden={mine.kind === 'battle' || mine.kind === 'mulligan' || mine.kind === 'rps' || !!mine.rps}>
                  {chosen != null ? <span className="chosen">{m.name(chosen)}</span> : null}
                  {chosenOpts.map((o) => <button key={o.i} className="btn" onClick={() => act(o.i)}>{shortLabel(o, chosen != null ? m.name(chosen) : '')}</button>)}
                  {chosen != null ? <button className="ghost view" onClick={() => setZoom(true)}>View card</button> : null}
                  {stackOpts.map((o) => <button key={o.i} className="btn" onClick={() => act(o.i)}>{o.label}</button>)}
                  {plain.map((o) => <button key={o.i} className={`${o.t === 'yes' || o.t === 'keep' ? 'btn' : 'ghost'} ${o.i === hint ? 'hint' : ''}`} onClick={() => act(o.i)}>{o.label}</button>)}
                </div>
                {bigOpt ? <button className={`endbtn ${bigOpt.i === hint ? 'hint' : ''}`} onClick={() => act(bigOpt.i)}>{bigOpt.t === 'end' ? 'End Summon Phase' : 'Skip Ena Charge'}</button> : null}
              </div>
            </>
          )}
          {dock}
        </div>
      </div>

      <aside className="side">
        <div className="peek">
          {lookDef ? (
            <>
              <img src={img(lookDef.id, view, true)} alt={lookDef.name} />
              <h3>{lookDef.name}</h3>
              <p className="peek-facts">
                {lookDef.type} · {lookDef.color} · Cost {lookDef.cost} · Power {lookDef.power}{lookDef.boost ? ` · Boost +${lookDef.boost}` : ''}
              </p>
              {lookDef.effect ? <p className="peek-text">{lookDef.effect}</p> : null}
              {lookDef.triggerText ? <p className="peek-text"><b>{lookDef.trigger}:</b> {lookDef.triggerText}</p> : null}
            </>
          ) : (
            <p className="peek-empty">Click a card to read it here.</p>
          )}
        </div>
        <h3 className="log-title">Match log</h3>
        <ol className="log" ref={logRef}>
          {rounds.map((r) => (
            <li key={r.round}>
              {r.round ? <b>Round {r.round}</b> : <b>Setup</b>}
              {r.lines.filter((t) => !t.startsWith('Round ')).map((t, i) => <span key={i} className={/Phase\.$|^Line \d battle\.$/.test(t) ? 'log-phase' : ''}>{logText(t)}</span>)}
            </li>
          ))}
        </ol>
      </aside>

      {lesson && lesson.key !== 'welcome' ? (
        <aside className={`coach ${lesson.pause ? 'paused' : ''}`} role="dialog" aria-live="polite" aria-label={lesson.title} data-keys={lesson.pause ? 'top' : undefined}>
          <span className="coach-kicker">Tutorial</span>
          <h3>{lesson.title}</h3>
          {lesson.body.map((t, i) => <p key={i}>{t}</p>)}
          {lesson.pause
            ? <button className="btn" onClick={() => tutor!.onSeen(lesson.key)}>Continue</button>
            : <button className="ghost" onClick={() => tutor!.onSeen(lesson.key)}>Got it</button>}
        </aside>
      ) : null}
      <img ref={ghostRef} className="drag-ghost" hidden={dragging == null} src={dragging != null ? img(m.s.cards[dragging], view) : undefined} alt="" />
      {intro ? (
        <div className="versus" onClick={() => setIntro(false)}>
          <div className="vs-side theirs"><span>{nm(foe)}</span></div>
          <b>VS</b>
          <div className="vs-side mine"><span>{nm(me)}</span></div>
          <small>Tap to skip</small>
        </div>
      ) : null}
      <RpsResult lines={m.log.slice(0, shown).map((l) => l.text)} me={me} names={[nm(0), nm(1)]} off={intro} />
      {!intro && mine && (mine.kind === 'rps' || mine.rps) ? (
        <div className="shade opening-shade rps-shade">
          <div className="opening rps-pop" data-keys>
            <h2>Rock paper scissors</h2>
            {lastRound(mine.rps) ? <RpsRound round={lastRound(mine.rps)!} me={me} names={[nm(0), nm(1)]} /> : null}
            <p>{mine.text}</p>
            {mine.kind === 'rps' ? <RpsPick onPick={(i) => act(i)} /> : (
              <div className="opening-actions">{opts.map((o) => <button key={o.i} className={o.i === 0 ? 'btn' : 'ghost'} onClick={() => act(o.i)}>{o.label}</button>)}</div>
            )}
          </div>
        </div>
      ) : null}
      {!intro && mine && mine.kind === 'mulligan' ? (
        <div className="shade opening-shade">
          <div className="opening" data-keys>
            <h2>{lesson?.key === 'welcome' ? lesson.title : 'Your opening hand'}</h2>
            {lesson?.key === 'welcome'
              ? lesson.body.map((t, i) => <p key={i}>{t}</p>)
              : <p>{v.first === me ? 'You go first.' : `${nm(foe)} goes first.`} Keep these 6 cards, or redraw all of them once.</p>}
            <div className="opening-cards">
              {v.ps[me].hand.map((u, i) => (
                <button key={u} style={{ animationDelay: `${i * 110}ms` }} onClick={() => { show(u); setZoom(true) }}>
                  <img src={img(m.s.cards[u], view)} alt={m.name(u)} draggable={false} />
                </button>
              ))}
            </div>
            <div className="opening-actions">
              {opts.filter((o) => !tutor || o.t === 'keep').map((o) => <button key={o.i} className={`${o.t === 'keep' ? 'btn' : 'ghost'} ${tutor && o.i === hint ? 'hint' : ''}`} onClick={() => act(o.i)}>{o.t === 'keep' ? 'Keep hand' : 'Redraw'}</button>)}
            </div>
            <small>Tap a card to read it.</small>
          </div>
        </div>
      ) : null}
      {over && resultOpen ? (
        <div className={`shade result-shade ${spectate || hotseat || m.s.winner === me ? 'won' : 'lost'}`} onClick={() => setResultOpen(false)}>
          <div className="result-pop" data-keys onClick={(e) => e.stopPropagation()}>
            <i className="rays" />
            <span className="result-kicker">{spectate ? 'Replay' : 'Match over'}</span>
            <h2>{spectate || hotseat ? (m.s.winner != null ? winsText(nm(m.s.winner as Side)) : 'Match over') : m.s.winner === me ? 'Victory' : 'Defeat'}</h2>
            <p>{m.s.reason}</p>
            {tutor ? <p className="result-note">That is the whole game. Try the other Start Deck, build your own deck in the deck builder, or play a friend with a room code.</p> : null}
            <dl>
              <div><dt>Rounds</dt><dd>{v.round}</dd></div>
              <div><dt>{spectate || hotseat ? nm(me) : 'You'} dealt</dt><dd>{stats.dealt}</dd></div>
              <div><dt>{spectate || hotseat ? nm(foe) : 'They'} dealt</dt><dd>{stats.taken}</dd></div>
              <div><dt>Biggest hit</dt><dd>{stats.biggest}</dd></div>
            </dl>
            <div className="opening-actions">
              {after}
              {replay && onWatch && !spectate ? <button className="ghost" onClick={() => onWatch({ ...replay, answers: [...replay.answers], when: Date.now(), winner: null, vs: '' })}>Watch replay</button> : null}
              {replay && !spectate ? <button className="ghost" onClick={shareReplay}>{copied || 'Copy replay link'}</button> : null}
              <button className="ghost" data-esc onClick={() => setResultOpen(false)}>View the table</button>
            </div>
          </div>
        </div>
      ) : null}
      {zoom && lookDef ? (
        <div className="shade" onClick={() => setZoom(false)}>
          <div className="zoom" data-keys onClick={(e) => e.stopPropagation()}>
            <img src={img(lookDef.id, view, true)} alt={lookDef.name} />
            <div>
              <h3>{lookDef.name}</h3>
              {lookDef.effect ? <p className="peek-text">{lookDef.effect}</p> : null}
              {lookDef.triggerText ? <p className="peek-text"><b>{lookDef.trigger}:</b> {lookDef.triggerText}</p> : null}
              <button className="ghost" data-esc onClick={() => setZoom(false)}>Close</button>
            </div>
          </div>
        </div>
      ) : null}
      {pile ? (
        <div className="shade" onClick={() => setPile(null)}>
          <div className="pile" data-keys onClick={(e) => e.stopPropagation()}>
            <h3>{pile.title} <button className="ghost" data-esc onClick={() => setPile(null)}>Close</button></h3>
            <div className="pile-cards">
              {pile.uids.map((u) => <img key={u} src={img(m.s.cards[u], view)} alt={m.name(u)} title={m.name(u)} onClick={() => { show(u); setPile(null); setZoom(true) }} />)}
            </div>
          </div>
        </div>
      ) : null}
    </main>
  )
}

/** Options sit under the chosen card's name, so the name is dropped from the button. */
function shortLabel(o: Opt, name: string) {
  if (o.t === 'card') return 'Choose'
  if (o.t === 'waza') return o.label.replace(`Use ${name}`, 'Use Waza')
  if (o.t === 'boost') return o.label.replace(`Boost with ${name}`, 'Use as Boost')
  return o.label.replace(`${name}: `, '')
}

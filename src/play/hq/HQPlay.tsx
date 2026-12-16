// Haikyu!! VOBACA!! BREAK simulator: lobby and table. The rules live in src/sim/hq.
import { LangMenu } from '../../LangPicker'
import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { AREA_NAME, AREA_PARAM, DEFS, HQ, PHASE_LABEL, PNAME, type Area, type Ev, type Opt, type Param, type Setup, type Side, type View as HView } from '../../sim/hq/engine'
import { cpuChoice, LEVELS, tutorChoice, type Level } from '../../sim/hq/ai'
import { cpuAsync } from '../../sim/cpu-async'
import { HQ_PRACTICE, expandHQ } from '../../sim/hq/decks'
import { play, setSound, unlockSound } from '../sound'
import { useGlide } from '../motion'
import { authReady, currentAccount } from '../../auth'
import { listDecks, type CloudDeck } from '../../cloud'
import AccountChip from '../../AccountChip'
import { GamesBar, SiteMenu, store, type View } from '../../game'
import { EMOTES, claimTimeout, createRoom, findMatch, joinRoom, leaveRoom, sendChoice, sendEmote, watchRoom } from '../online'
import { readReplayLink, type Replay } from '../replay'
import { copyText, keepLeft, linkFor, loadMatch, replayInUrl, saveMatch, showInUrl, type Loaded } from '../replays'
import { RecentList, useShareReplay } from '../RecentList'
import { reportExpert } from '../../stats'
import { recordGame } from '../../cloud'
import { HQRemote, type Payload } from './online'
import { steadyRandom } from '../tutor'
import { HQ_TUTORIAL_SEED, hqLessonFor, hqTipFor, hqTutorialDecks, type HQTutor, type Team } from './tutor'
import { MatchMenu, ReplayDock, takeUndoMark, turnStarts, undoMark, useLogNames, useNumberKeys, type MenuActs } from '../board-kit'
import { RpsPick, RpsResult, RpsRound, lastRound, rpsBanner } from '../Rps'
import { sbDecks, type SbBoard } from '../../sim/sandbox'
import Editor, { type DeckPick, type SbOpts } from '../sandbox/Editor'
import { hqSandbox } from '../sandbox/hq'

/** "CPU wins", but "You win" when the replay is of your own match. */
const winsText = (name: string) => (name === 'You' ? 'You win' : `${name} wins`)

type Save = { v: number; setup: Setup; answers: number[]; level: Level; tutorial?: { team: Team; seen: string[] }; /** Sandbox match (Jeff 2026-12-15); `both`: one person plays both sides. */ sb?: { both: boolean } }
const SAVE_VERSION = 1
const SAVE_KEY = 'haikyu.play'
const SB_KEY = 'haikyu.sandbox.match'
type Deck = Record<string, number>

const img = (id: string, view: View, large = false) => {
  const d = DEFS.get(id)
  const folder = view === 'en' && d?.en ? 'en' : 'jp'
  return `/cards/haikyu/${folder}${large ? '-lg' : ''}/${id}.webp${d?.v ? `?v=${d.v}` : ''}`
}

type Choice = { key: string; label: string; note: string; ids: string[]; error: string }
function deckChoices(account: CloudDeck[]): Choice[] {
  const out: Choice[] = []
  const add = (key: string, label: string, deck: Deck) => {
    const { ids, error } = expandHQ(deck)
    if (!ids.length) return
    out.push({ key, label, note: error ? `${ids.length}/40 cards` : '', ids, error })
  }
  add('current', store.get('haikyu.name', '') || 'Deck in the builder', store.get<Deck>('haikyu.deck', {}))
  for (const d of account) add(`account:${d.id}`, d.name || 'Untitled deck', d.cards)
  for (const s of store.get<{ id: string; name: string; deck: Deck }[]>('haikyu.saved', [])) add(`saved:${s.id}`, s.name || 'Untitled deck', s.deck)
  for (const p of HQ_PRACTICE) out.push({ key: `practice:${p.team}`, label: p.name, note: '', ids: p.ids, error: '' })
  return out
}
const teamsOf = (ids: string[]) => {
  const n = new Map<string, number>()
  for (const id of ids) for (const s of DEFS.get(id)!.schools) n.set(s, (n.get(s) || 0) + 1)
  return [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([s]) => s).join(' / ')
}
const face = (ids: string[]) => {
  const best = (id: string) => { const d = DEFS.get(id)!; return d.type === 'Event' ? -1 : (d.at ?? 0) + (d.rc ?? 0) + (d.text ? 2 : 0) }
  return [...new Set(ids)].sort((a, b) => best(b) - best(a))[0]
}

/** The end of the match bar: the language menu and the way back to the menu, supplied by the page. */
const BarEnd = createContext<React.ReactNode>(null)

export default function HQPlay() {
  const [save, setSave] = useState<Save | null>(() => {
    const s = store.get<Save | null>(SAVE_KEY, null)
    return s && s.v === SAVE_VERSION ? s : null
  })
  const [playing, setPlaying] = useState(false)
  const [view, setView] = useState<View>(() => store.get<View>('haikyu.view', 'en'))
  const [matchId, setMatchId] = useState(0)
  const [room, setRoom] = useState<Payload | null>(null)
  // A replay opened from a shared link, or from the list of recent matches.
  const [watch, setWatch] = useState<Loaded | null>(null)
  const [watchId, setWatchId] = useState(0)
  const openReplay = (r: { setup: unknown; answers: number[] } & Partial<Loaded>) => {
    const full: Loaded = { game: 'haikyu', when: Date.now(), winner: null, me: 0, vs: '', ...r }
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
  useEffect(() => store.set('haikyu.view', view), [view])

  const start = (ids: string[], cpuIds: string[], level: Level) => begin({ v: SAVE_VERSION, setup: { seed: Math.floor(Math.random() * 2 ** 31), decks: [ids, cpuIds], names: ['You', 'CPU'], rps: true }, answers: [], level })
  const tutorial = (team: Team) => {
    const { mine, theirs } = hqTutorialDecks(team)
    begin({ v: SAVE_VERSION, setup: { seed: HQ_TUTORIAL_SEED[team], decks: [mine.ids, theirs.ids], names: ['You', 'CPU'] }, answers: [], level: 'easy', tutorial: { team, seen: [] } })
  }
  // A match against the computer that is given up or replaced before its end still goes into Recent matches (Jeff 2026-12-16).
  // The table writes each move straight to the browser, so the match as it stands is read from there.
  const giveUp = () => {
    const cur = store.get<Save | null>(SAVE_KEY, null)
    if (!cur || cur.v !== SAVE_VERSION || cur.tutorial || cur.answers.length < 6) return
    try { if (HQ.replay(cur.setup, cur.answers).s.phase === 'over') return } catch { return }
    keepLeft({ game: 'haikyu', setup: cur.setup, answers: cur.answers, vs: `CPU (${cur.level})`, level: cur.level })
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
    keepSb({ v: SAVE_VERSION, setup: { seed: Math.floor(Math.random() * 2 ** 31), decks: sbDecks(board), names: opts.both ? ['Player 1', 'Player 2'] : ['You', 'CPU'], board }, answers: [], level: (opts.level as Level) || 'normal', sb: { both: opts.both } })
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
    <div className={`app play hq ${(playing && save) || (sbPlaying && sbSave) || watch || (room && room.status !== 'waiting') ? 'in-match' : ''}`} onPointerDown={unlockSound}>
      {(playing && save) || (sbPlaying && sbSave) || watch || room ? null : <GamesBar current="haikyu" />}
      <header className="top">
        <a className="brand" href="/haikyu">
          <span className="brand-game">Haikyu!! VOBACA!! BREAK</span>
          <span className="brand-tool">Play</span>
        </a>
        <LangMenu view={view} setView={setView} />
        {(playing && save) || (sbPlaying && sbSave) || watch || room ? null : <AccountChip />}
        {watch ? <button className="signin" onClick={closeReplay}>Close replay</button> : playing || sbPlaying ? <button className="signin" onClick={leave}>Menu</button> : room ? null : <a className="signin" href="/haikyu">Deck builder</a>}
      </header>
      {(playing && save) || (sbPlaying && sbSave) || watch || room ? null : <SiteMenu game="haikyu" current="/haikyu/play" />}
      <BarEnd.Provider value={<><LangMenu view={view} setView={setView} />{watch ? <button className="ctl mbar-menu" onClick={closeReplay}>Close replay</button> : null}</>}>
      {watch ? (
        <ReplayTable key={watchId} replay={watch} view={view} onExit={closeReplay} />
      ) : room ? (
        <Room key={room.code} first={room} view={view} onWatch={openReplay} onExit={() => { store.set('haikyu.room', ''); setRoom(null) }} />
      ) : sbPlaying && sbSave ? (
        <LocalTable key={`s${matchId}`} save={sbSave} view={view} onAgain={() => { keepSb({ ...sbSave, answers: [] }); setMatchId((n) => n + 1) }}
          onMenu={() => { keepSb(null); setSbPlaying(false) }} onWatch={openReplay} onLeave={leave} onEdit={editFrom}
          onUndo={(answers) => { keepSb({ ...sbSave, answers }); setMatchId((n) => n + 1) }} />
      ) : editor ? (
        <Editor ad={hqSandbox} pic={(id) => img(id, view)} decks={editor.decks} levels={LEVELS} start={editor.start} onStart={startSandbox} onClose={() => setEditor(null)} />
      ) : playing && save ? (
        <LocalTable key={matchId} save={save} view={view} onAgain={() => start(save.setup.decks[0], save.setup.decks[1], save.level)}
          onSwap={save.tutorial ? () => tutorial(save.tutorial!.team === 'Karasuno' ? 'Nekoma' : 'Karasuno') : undefined} onMenu={drop} onWatch={openReplay}
          onRestart={save.tutorial ? () => tutorial(save.tutorial!.team) : undefined} onLeave={() => setPlaying(false)} onUndo={(answers) => begin({ ...save, answers })} />
      ) : (
        <Lobby save={save} view={view} onResume={() => setPlaying(true)} onStart={start} onTutorial={tutorial} onWatch={openReplay} onRoom={(p) => { store.set('haikyu.room', p.code); setRoom(p) }}
          sbSave={sbSave} onSandbox={(decks) => { setSbDeckList(decks); setEditor({ decks, start: null }) }} onSandboxResume={(decks) => { setSbDeckList(decks); setSbPlaying(true) }} />
      )}
      </BarEnd.Provider>
    </div>
  )
}

function Lobby({ save, view, onResume, onStart, onTutorial, onRoom, onWatch, sbSave, onSandbox, onSandboxResume }: { save: Save | null; view: View; onResume: () => void; onStart: (ids: string[], cpuIds: string[], level: Level) => void; onTutorial: (team: Team) => void; onRoom: (p: Payload) => void; onWatch: (r: Loaded) => void; sbSave: Save | null; onSandbox: (decks: DeckPick[]) => void; onSandboxResume: (decks: DeckPick[]) => void }) {
  const [tab, setTab] = useState<'cpu' | 'online' | 'learn' | 'recent' | 'sandbox'>('cpu')
  const [account, setAccount] = useState<CloudDeck[]>([])
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  useEffect(() => {
    let live = true
    currentAccount()
      .then((a) => {
        if (!live) return
        setSignedIn(!!a)
        if (a) return listDecks('haikyu').then((r) => live && setAccount(r.decks))
      })
      .catch(() => live && setSignedIn(false))
    return () => { live = false }
  }, [])
  const choices = useMemo(() => deckChoices(account), [account])
  const [mine, setMine] = useState(() => (choices.find((c) => !c.error) || choices[0]).key)
  const picked = choices.find((c) => c.key === mine) || choices[choices.length - 1]
  const [theirs, setTheirs] = useState('random')
  const [level, setLevel] = useState<Level>('normal')
  // Playing a friend.
  const [name, setName] = useState(() => store.get('haikyu.pname', '') || store.get('hb.pname', ''))
  const [code, setCode] = useState(() => (new URLSearchParams(location.hash.slice(1)).get('room') || '').toUpperCase().slice(0, 5))
  const [busy, setBusy] = useState('')
  const [problem, setProblem] = useState('')
  const lastRoom = store.get('haikyu.room', '')
  const online = async (what: 'create' | 'join' | 'rejoin' | 'find') => {
    setProblem('')
    setBusy(what)
    store.set('haikyu.pname', name.trim())
    try {
      const who = name.trim() || 'Player'
      const p = what === 'find' ? await findMatch(who, picked.ids, 'haikyu') : what === 'create' ? await createRoom(who, picked.ids, 'haikyu') : what === 'join' ? await joinRoom(code, who, picked.ids, 'haikyu') : await joinRoom(lastRoom, who, undefined, 'haikyu')
      onRoom(p as unknown as Payload)
    } catch (e) {
      setProblem(e instanceof Error ? e.message : 'Something went wrong. Please try again.')
      if (what === 'rejoin') store.set('haikyu.room', '')
    }
    setBusy('')
  }
  const canResume = useMemo(() => {
    if (!save) return false
    try { return HQ.replay(save.setup, save.answers).s.phase !== 'over' } catch { return false }
  }, [save])
  // The player's own playable decks, which the CPU can also be given.
  const own = choices.filter((c) => !c.key.startsWith('practice:') && !c.error)
  const go = () => {
    const cpu = own.find((c) => c.key === theirs) || HQ_PRACTICE.find((p) => p.team === theirs) || HQ_PRACTICE[Math.floor(Math.random() * HQ_PRACTICE.length)]
    onStart(picked.ids, cpu.ids, level)
  }
  return (
    <main className="lobby" data-lob="2" data-tab={tab}>
      <h1>Play Haikyu!! VOBACA!! BREAK</h1>
      <p className="lede">A full match with the official rules, right in your browser: serve, block or receive, set, attack, and fight for every set until someone runs out of Score cards.</p>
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
          <img src={img('hv-d01-001-d', view)} alt="" />
          <img src={img('hv-d02-001-d', view)} alt="" />
        </div>
        <div className="learn-text">
          <h2>Learn by playing</h2>
          <p>New to VOBACA!! BREAK? Play a guided match with the two Starter Decks. Short tips explain each part of a rally the first time it comes up, and the next good move is pointed out for you.</p>
          <div className="learn-actions">
            <button className="btn" onClick={() => onTutorial('Karasuno')}>Play as Karasuno</button>
            <button className="btn" onClick={() => onTutorial('Nekoma')}>Play as Nekoma</button>
          </div>
          <p className="fine">Karasuno Starter Deck against Nekoma Starter Deck. The computer plays the other school.</p>
        </div>
      </section>
      <section className="sandbox blk-sandbox">
        <h2>Sandbox</h2>
        <p>Put any cards anywhere on both sides, choose who serves or where the rally stands, then play it out. Good for checking how a card or ruling works.</p>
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
                  <span className="deck-pick-note">{c.note || teamsOf(c.ids)}</span>
                </button>
              </li>
            ))}
          </ul>
          <p className="fine">
            {signedIn === false && authReady
              ? <>Your saved decks appear here once you <a href="/haikyu">sign in on the deck builder</a>. Decks need exactly 40 cards with no more than 8 Events.</>
              : <>Decks from your account and from the <a href="/haikyu">deck builder</a> show up here once they have 40 cards.</>}
          </p>
        </section>
        <div className="lobby-right">
        <section className="blk-cpu">
          <h2>Play the computer</h2>
          <div className="field-row">
            <span>CPU deck</span>
            <select className="pick" aria-label="CPU deck" value={own.some((c) => c.key === theirs) || !theirs.includes(':') ? theirs : 'random'} onChange={(e) => setTheirs(e.target.value)}>
              <optgroup label="Practice decks">
                <option value="random">Random school</option>
                {HQ_PRACTICE.map((p) => <option key={p.team} value={p.team}>{p.team}</option>)}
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
          <p className="fine">New to the game? The <a href="/haikyu/rules">rules page</a> explains a rally in a few minutes.</p>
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
      <RecentList game="haikyu" onWatch={onWatch} empty="Finished matches show up here so you can watch them again or share them." />
      {/* Phones only: keeps Start match in reach without scrolling to the bottom (Jeff 2026-12-13). */}
      <div className="startbar">
        <span><small>Your deck</small><b>{picked.label}</b></span>
        <button className="btn start" onClick={go} disabled={!!picked.error}>Start match</button>
      </div>
    </main>
  )
}

/** A match against a friend, kept on the server and joined with a room code. */
function Room({ first, view, onExit, onWatch }: { first: Payload; view: View; onExit: () => void; onWatch: (r: Replay) => void }) {
  const ref = useRef<HQRemote | null>(null)
  if (!ref.current) ref.current = new HQRemote(first)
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
    void claimTimeout(m.code, m.rev).then((p) => { m.apply(p as unknown as Payload); setVersion((n) => n + 1) }).catch(() => { claimed.current = 0 })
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
    void saveMatch({ game: 'haikyu', setup: { seed: r.seed, decks: r.decks, names: r.names }, answers: r.answers, when: Date.now(), winner: m.s.winner ?? null, me: m.side, vs: m.nm((1 - m.side) as Side) || 'Opponent', level: 'online' })
    // Online matches are recorded once, from the winner's side.
    if (m.s.winner != null && m.s.winner === m.side) void recordGame('haikyu', `online winner=seat${m.s.winner} ${m.s.reason}`.slice(0, 300), { setup: { seed: r.seed, decks: r.decks, names: r.names }, answers: r.answers, winner: m.s.winner, online: true }).catch(() => {})
  }, [!!m.replay])

  const act = async (i: number) => {
    m.apply((await sendChoice(m.code, m.rev, i)) as unknown as Payload)
    setVersion((n) => n + 1)
    kick.current()
  }
  const leave = async () => {
    try {
      const p = await leaveRoom(m.code, m.rev)
      if (!p.gone) m.apply(p as unknown as Payload)
      // Leaving ends the match: it still goes into Recent matches, marked Left (Jeff 2026-12-16).
      const r = m.replay
      if (r) keepLeft({ game: 'haikyu', setup: { seed: r.seed, decks: r.decks, names: r.names }, answers: r.answers, me: m.side, vs: m.nm((1 - m.side) as Side) || 'Opponent', level: 'online' })
    } catch { /* leaving anyway */ }
    onExit()
  }
  const link = `${location.origin}/haikyu/play#room=${m.code}`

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
    <Table m={m} me={m.side} view={view} version={version} onAct={act} waitText={paused ? 'Paused. Tap anywhere to check again.' : `Waiting for ${m.nm(foe)}…`}
      clock={deadline ? { left: Math.max(0, Math.ceil((deadline - now) / 1000)), mine: m.turn === m.side, strikes: m.clock!.strikes[m.side], max: m.clock!.max } : undefined}
      emotes={m.status === 'playing' ? { send: emote, bubble } : undefined}
      replay={m.replay ? { setup: { seed: m.replay.seed, decks: m.replay.decks, names: m.replay.names }, answers: m.replay.answers } : undefined}
      onWatch={onWatch}
      after={<button className="btn" onClick={onExit}>Back to menu</button>}
      extra={m.status === 'over' ? null : <button className="ctl" onClick={() => (sure ? leave() : setSure(true))} onBlur={() => setSure(false)}>{sure ? 'Leave and lose?' : `Room ${m.code}`}</button>} />
  )
}

/** A match against the computer. It lives entirely in this browser. */
function LocalTable({ save, view, onAgain, onSwap, onMenu, onWatch, onRestart, onLeave, onUndo, onEdit }: { save: Save; view: View; onAgain: () => void; onSwap?: () => void; onMenu: () => void; onWatch: (r: Replay) => void; onRestart?: () => void; onLeave: () => void; onUndo: (answers: number[]) => void; onEdit?: (b: SbBoard) => void }) {
  const sb = !!save.sb
  const both = !!save.sb?.both
  const ref = useRef<HQ | null>(null)
  if (!ref.current) {
    ref.current = HQ.replay(save.setup, save.answers)
    ref.current.record = true
  }
  const m = ref.current
  const [seen, setSeen] = useState(() => save.tutorial?.seen || [])
  const seenRef = useRef(seen)
  const keep = () => store.set(sb ? SB_KEY : SAVE_KEY, { ...save, answers: m.answers, tutorial: save.tutorial && { ...save.tutorial, seen: seenRef.current } })
  const send = (i: number) => {
    m.answer(i)
    keep()
    // A finished match (not a tutorial) is kept for watching back, and Expert matches count toward deck stats.
    if (m.s.phase === 'over' && !save.tutorial && !sb) {
      void saveMatch({ game: 'haikyu', setup: save.setup, answers: [...m.answers], when: Date.now(), winner: m.s.winner, me: 0, vs: `CPU (${save.level})`, level: save.level })
      if (save.level === 'expert') reportExpert('haikyu', save.setup, [...m.answers])
      // Every finished match is recorded for study: the setup and every choice replay it with all cards open.
      if (m.s.winner != null) void recordGame('haikyu', `winner=${m.s.winner === 0 ? 'player' : 'cpu'} level=${save.level} ${m.s.reason}`.slice(0, 300), { setup: save.setup, answers: [...m.answers], level: save.level, winner: m.s.winner, me: 0 }).catch(() => {})
    }
  }
  const tutor: HQTutor | undefined = save.tutorial && {
    seen,
    team: save.tutorial.team,
    onSeen: (key) => {
      if (seenRef.current.includes(key)) return
      seenRef.current = [...seenRef.current, key]
      setSeen(seenRef.current)
      keep()
    },
    suggest: () => (m.req && m.req.p === 0 ? (m.req.kind === 'mulligan' ? m.req.opts.findIndex((o) => o.t === 'keep') : tutorChoice(m)) : null),
    cpuPick: () => cpuChoice(m, 'easy', steadyRandom(save.setup.seed, m.answers.length)),
  }
  // Undo, as on the CookieRun board: back to your previous decision. The match is played again from the start up to that point.
  const undo = () => {
    const probe = new HQ(save.setup)
    let back = -1
    m.answers.forEach((a, k) => {
      if (probe.req && (both || probe.req.p === 0) && !probe.req.many?.at) back = k
      probe.answer(a)
    })
    if (back < 0) return
    undoMark.quiet = true
    onUndo(m.answers.slice(0, back))
  }
  const menu: MenuActs = {
    tutorial: !!save.tutorial, onAgain: onRestart || onAgain, onLeave, onQuit: onMenu,
    sandbox: sb ? { onEdit: onEdit && (() => onEdit(m.board())), onRestart: () => { undoMark.quiet = true; onUndo([]) } } : undefined,
    report: () => ({ game: 'haikyu', match: { setup: save.setup, answers: [...m.answers], level: save.level, set: m.s.setNo, waiting: m.req ? { kind: m.req.kind, text: m.req.text } : null, lastLog: m.log.slice(-12).map((l) => l.text) } }),
  }
  return (
    <Table m={m} me={0} view={view} onAct={send} cpu={both ? undefined : save.level} waitText="The computer is thinking…" tutor={tutor} hotseat={both} peek={sb}
      menu={menu} onUndo={save.tutorial ? undefined : undo}
      replay={save.tutorial ? undefined : { setup: save.setup, answers: m.answers }} onWatch={onWatch}
      after={onSwap
        ? <><button className="btn" onClick={onSwap}>Try {save.tutorial!.team === 'Karasuno' ? 'Nekoma' : 'Karasuno'}</button><button className="ghost" onClick={onMenu}>Back to menu</button></>
        : sb ? <><button className="btn" onClick={onAgain}>Play this setup again</button>{onEdit ? <button className="ghost" onClick={() => onEdit(m.board())}>Edit the board from here</button> : null}</>
        : <><button className="btn" onClick={onAgain}>Play again</button><button className="ghost" onClick={onMenu}>Change decks</button></>} />
  )
}

/** Watching a finished match back. The match is played again from its setup, one recorded choice at a time.
 *  The controls work like the CookieRun replay (Jeff 2026-12-13): jump to any point, a turn or a step back or on. */
function ReplayTable({ replay, view, onExit }: { replay: Loaded; view: View; onExit: () => void }) {
  const setup = replay.setup as Setup
  const total = replay.answers.length
  // The turn each recorded choice was made in, for the turn buttons.
  const starts = useMemo(() => {
    const probe = new HQ(setup)
    const at: number[] = []
    for (const a of replay.answers) { at.push(probe.s.turnNo); probe.answer(a) }
    return turnStarts(at)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  // A jump rebuilds the match at that point straight away; play then goes on from there.
  const [jump, setJump] = useState({ at: 0, n: 0 })
  const ref = useRef<{ m: HQ; n: number } | null>(null)
  const next = useRef(0)
  if (!ref.current || ref.current.n !== jump.n) {
    const m = HQ.replay(setup, replay.answers.slice(0, jump.at))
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
      dock={<ReplayDock pos={pos} total={total} starts={starts} unit="turn" playing={!paused && pos < total}
        onPlay={() => { if (pos >= total) { go(0); setPaused(false) } else { setPaused(!paused); setNudge((n) => n + 1) } }}
        onGo={go} onStep={() => { once.current = true; setNudge((n) => n + 1) }} />}
      after={<><button className="btn" onClick={onExit}>Close replay</button><button className="ghost" onClick={share}>{label}</button></>} />
  )
}

// How long each kind of event stays on screen at normal speed, in milliseconds.
const PACE: Record<string, number> = {
  set: 1500, phase: 820, choose: 700, enter: 720, judge: 1550, received: 800, blocked: 1100, off: 1100, event: 1250, skill: 1150, keyword: 1400,
  draw: 380, add: 520, drop: 420, discard: 450, mill: 520, pump: 640, cut: 640, pay: 480, reveal: 1000, coin: 1000, lost: 1500, interval: 1400, score: 700, victory: 2400, note: 520,
}
const SOUND: Record<string, string> = {
  set: 'whistle', phase: 'line', enter: 'summon', event: 'waza', skill: 'waza', keyword: 'trigger', draw: 'draw', add: 'draw', drop: 'down', discard: 'down',
  mill: 'draw', pump: 'recover', cut: 'down', pay: 'charge', reveal: 'trigger', coin: 'click', lost: 'heartbreak', interval: 'whistle', score: 'charge', blocked: 'block',
}
const CALM = 0.55
const PHASES: [HView['phase'], string][] = [['serve', 'Serve'], ['block', 'Block'], ['draw', 'Draw'], ['receive', 'Receive'], ['set', 'Set'], ['attack', 'Attack'], ['end', 'End']]
// The board follows the layout of the official play sheet: Block across the net, Receive, Set and
// Attack in the middle, Serve and Event along the back, Score cards on the left, Deck and Drop on the right.
// Positions are percent of the sheet (left, top, width, height) for the player who owns it, net at the top.
type Spot = 'center' | 'side0' | 'side1' | 'receive' | 'set' | 'attack' | 'serve' | 'event' | 'score' | 'deck' | 'drop' | 'band' | 'logo'
const BOX: Record<Spot, [number, number, number, number]> = {
  band: [13, 0, 74, 32.5],
  side0: [15, 1.5, 22, 29.5], center: [39, 1.5, 22, 29.5], side1: [63, 1.5, 22, 29.5],
  receive: [15, 35, 22, 31.5], set: [39, 35, 22, 31.5], attack: [63, 35, 22, 31.5],
  logo: [15, 69, 22, 31], serve: [39, 69, 22, 31], event: [63, 69, 22, 31],
  score: [1, 1.5, 11, 64], deck: [88, 1.5, 11, 46], drop: [88, 50.5, 11, 49.5],
}
const LABEL: Partial<Record<Spot, string>> = { center: 'Center Blocker', side0: 'Side Blocker', side1: 'Side Blocker', receive: 'Receive', set: 'Set', attack: 'Attack', serve: 'Serve', event: 'Event', score: 'Score', deck: 'Deck', drop: 'Drop' }
/** The opponent's sheet is turned around, so their Areas mirror yours across the net. */
const boxStyle = (k: Spot, mine: boolean): React.CSSProperties => {
  const [l, tp, w, h] = BOX[k]
  return { left: `${mine ? l : 100 - l - w}%`, top: `${mine ? tp : 100 - tp - h}%`, width: `${w}%`, height: `${h}%` }
}
const P_SHORT: Record<Param, string> = { sv: 'SV', bl: 'BL', rc: 'RC', st: 'ST', at: 'AT' }

/** A number that counts to its new value instead of jumping. */
function Num({ value, spd, className = '' }: { value: number; spd: number; className?: string }) {
  const [shown, setShown] = useState(value)
  const at = useRef(value)
  useEffect(() => {
    const from = at.current
    if (from === value) { setShown(value); return }
    const t0 = performance.now()
    const dur = 480 / spd
    let raf = 0
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / dur)
      at.current = from + (value - from) * (1 - (1 - k) * (1 - k))
      setShown(k < 1 ? Math.round(at.current) : value)
      if (k < 1) raf = requestAnimationFrame(step)
      else at.current = value
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [value])
  const moving = shown !== value
  return <b className={`${className} ${moving ? (value > shown ? 'rising' : 'falling') : ''}`}>{shown}</b>
}

/** What the table needs from a match, whether it runs here against the computer or on the server against a friend. */
type TableMatch = {
  events: Ev[]
  req: HQ['req']
  log: { round: number; text: string }[]
  s: { cards: Record<number, string> | string[]; phase: string; winner: Side | null; reason: string }
  name(uid: number): string
  def(uid: number): ReturnType<HQ['def']>
  nm(p: Side): string
  snapshot(): HView
}

function Table({ m, me: seat0, view, version = 0, onAct, cpu, waitText, after, extra, tutor, spectate, autoPick, clock, emotes, replay, onWatch, menu, onUndo, dock, hotseat, peek: peekHand }: {
  m: TableMatch; me: Side; view: View; version?: number; onAct: (i: number) => void | Promise<void>; cpu?: Level; waitText: string; after: React.ReactNode; extra?: React.ReactNode; tutor?: HQTutor
  /** Watching only: no choices are offered, and `autoPick` supplies every move. */
  spectate?: boolean; autoPick?: () => number | null
  /** Online: seconds left for whoever has to move. */
  clock?: { left: number; mine: boolean; strikes: number; max: number }
  /** Online: quick messages, and the one showing now. */
  emotes?: { send: (text: string) => void; bubble: { side: Side; text: string; key: number } | null }
  /** A finished match that can be watched back or shared. */
  replay?: Pick<Replay, 'setup' | 'answers'>; onWatch?: (r: Replay) => void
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
  // Phones: the card reader and match log open over the court from the Log button.
  const [logOpen, setLogOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')
  const [tick, setTick] = useState(0)
  const [cursor, setCursor] = useState(0)
  const [speed, setSpeed] = useState(() => store.get('haikyu.speed', 1))
  const [sound, setSoundOn] = useState(() => store.get('haikyu.sound', true))
  const [sel, setSel] = useState<number | null>(null)
  const [look, setLook] = useState<string | null>(null)
  const [zoom, setZoom] = useState(false)
  const [pile, setPile] = useState<{ title: string; uids: number[] } | null>(null)
  // Cards ticked so far when several are chosen in one go (opening hand, Guts to pay).
  const [marked, setMarked] = useState<number[]>([])
  const [sure, setSure] = useState(false)
  const logRef = useRef<HTMLOListElement>(null)
  const tableRef = useRef<HTMLElement>(null)
  const ghostRef = useRef<HTMLImageElement>(null)
  const drag = useRef<{ uid: number; x0: number; y0: number; on: boolean } | null>(null)
  const dropRef = useRef<(uid: number, where: string) => void>(() => {})
  const justDragged = useRef(false)
  const [dragging, setDragging] = useState<number | null>(null)
  const [intro, setIntro] = useState(() => !takeUndoMark() && !peekHand && m.log.length <= 6 && m.s.phase !== 'over')
  const [resultOpen, setResultOpen] = useState(true)
  const [emoteOpen, setEmoteOpen] = useState(false)
  const [copied, setCopied] = useState('')
  const shareReplay = async () => {
    if (!replay) return
    setCopied('Making link…')
    const url = await linkFor({ game: 'haikyu', when: 0, winner: null, me: 0, vs: '', setup: replay.setup, answers: replay.answers })
    setCopied(!url ? 'Try again' : (await copyText(url)) ? 'Link copied' : 'Link ready')
  }
  // Full screen on phones that are not already running the page as an installed app.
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

  const spd = speed * CALM
  const ev: Ev | null = cursor < m.events.length ? m.events[cursor] : null
  const playing = !!ev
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
  const lesson = tutor && !intro ? hqLessonFor({ ev, mine, me, seen: tutor.seen, team: tutor.team, hint: hintOpt }) : null

  useGlide(tableRef, v, spd)
  useEffect(() => {
    if (!intro) return
    play('whistle')
    const t = setTimeout(() => setIntro(false), 2400)
    return () => clearTimeout(t)
  }, [intro])
  useEffect(() => { store.set('haikyu.speed', speed) }, [speed])
  useEffect(() => { store.set('haikyu.sound', sound); setSound(sound) }, [sound])
  useEffect(() => setSure(false), [tick])

  const act = async (i: number) => {
    if (busy) return
    if (lesson && !lesson.pause) tutor!.onSeen(lesson.key)
    unlockSound()
    setProblem('')
    setBusy(true)
    try { await onAct(i) } catch (e) { setProblem(e instanceof Error ? e.message : 'That did not go through. Please try again.') }
    setBusy(false)
    setSel(null)
    setTick((n) => n + 1)
  }
  /** Several answers in a row, for choosing a few cards in one go. Each step reads the question as it stands. */
  const actMany = async (steps: (() => number)[]) => {
    if (busy) return
    unlockSound()
    setProblem('')
    setBusy(true)
    try {
      for (const step of steps) {
        const i = step()
        if (i < 0) break
        await onAct(i)
      }
    } catch (e) { setProblem(e instanceof Error ? e.message : 'That did not go through. Please try again.') }
    setBusy(false)
    setSel(null)
    setMarked([])
    setTick((n) => n + 1)
  }
  const optAt = (test: (o: NonNullable<HQ['req']>['opts'][number]) => boolean) => () => (m.req && m.req.p === me ? m.req.opts.findIndex(test) : -1)
  const skip = () => setCursor(m.events.length)

  // Step through what just happened, with a sound for each event.
  useEffect(() => {
    if (!ev || intro || lesson?.pause) return
    let sfx = SOUND[ev.t]
    if (ev.t === 'judge') sfx = ev.win ? 'bump' : 'damage'
    if (ev.t === 'off' && /Offense Point: /.test(ev.text)) sfx = /Serve Offense/.test(ev.text) ? 'serve' : /Attack Offense/.test(ev.text) ? 'spike' : 'block'
    else if (ev.t === 'off') sfx = 'line'
    if (ev.t === 'victory') sfx = ev.p === me ? 'win' : 'lose'
    if (ev.t === 'interval') sfx = ev.p === me ? 'cheer' : 'whistle'
    if (sfx) play(sfx)
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const base = PACE[ev.t] ?? PACE.note
    const t = setTimeout(() => setCursor((c) => c + 1), calm ? Math.min(base, 260) : base / spd)
    return () => clearTimeout(t)
  }, [cursor, ev, speed, intro, lesson?.key])
  // Watching back: once the table has caught up, the next recorded choice is played.
  useEffect(() => {
    if (playing || intro || !autoPick || !m.req) return
    const t = setTimeout(() => {
      const i = autoPick()
      if (i == null) return
      void onAct(i)
      setTick((n) => n + 1)
    }, 380 / spd)
    return () => clearTimeout(t)
  }, [tick, playing, speed, intro, version])
  // Once the table has caught up, the computer makes its next choice.
  useEffect(() => {
    if (playing || intro || !cpu || !m.req || m.req.p !== foe) return
    // Expert thinks in a background worker (it may plan a whole turn for up to 5 seconds); the page stays responsive meanwhile.
    let gone = false
    const t = setTimeout(() => {
      if (tutor) { act(tutor.cpuPick()); return }
      void cpuAsync('hq', m as HQ, cpu, () => cpuChoice(m as HQ, cpu)).then((c) => { if (!gone) act(c) })
    }, 480 / spd)
    return () => { gone = true; clearTimeout(t) }
  }, [tick, playing, speed, intro])
  useEffect(() => {
    const el = logRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [cursor, tick])
  // Number keys press the choices on screen, Esc closes what is open (as on the CookieRun board).
  useNumberKeys(tableRef, () => {
    const esc = [...(tableRef.current?.querySelectorAll<HTMLElement>('[data-esc]') ?? [])].pop() // the newest window on top
    if (esc) esc.click()
    else { setZoom(false); setPile(null); setLogOpen(false) }
  })

  const opts = mine ? mine.opts.map((o, i) => ({ ...o, i })) : []
  const cardOpts = (uid: number) => opts.filter((o) => o.uid === uid)
  const P0 = v.ps[me]
  const inHand = (u: number) => P0.hand.includes(u)
  // Only the top card of each Area shows on the sheet. Guts underneath are hidden, so they go in the tray.
  const onCourt = (u: number) => ([0, 1] as Side[]).some((s) => v.ps[s].sides.includes(u) || (['serve', 'center', 'receive', 'set', 'attack'] as Area[]).some((a) => { const l = v.ps[s][a]; return l[l.length - 1] === u }))
  /** For a Guts card, the Area it sits under, so the tray can say where it came from. */
  const gutsArea = (u: number) => {
    for (const s of [0, 1] as Side[]) for (const a of ['serve', 'center', 'receive', 'set', 'attack'] as Area[]) {
      const l = v.ps[s][a]
      if (l.includes(u) && l[l.length - 1] !== u) return AREA_NAME[a].replace(' Area', '')
    }
    return ''
  }
  // Cards to choose from that are not in your hand or showing on the court are laid out in a tray.
  const tray = mine ? [...new Set([...(mine.show || []).filter((u) => !inHand(u) || mine.kind !== 'free'), ...opts.filter((o) => o.uid != null && !inHand(o.uid) && !onCourt(o.uid)).map((o) => o.uid!)])] : []
  const only = mine && mine.kind !== 'free' && mine.kind !== 'enter' ? [...new Set(opts.filter((o) => o.uid != null).map((o) => o.uid!))] : []
  const chosen = sel != null && cardOpts(sel).length ? sel : only.length === 1 ? only[0] : null
  const chosenOpts = chosen != null ? cardOpts(chosen) : []
  const bigOpt = opts.find((o) => o.uid == null && o.t === 'done')
  const lostOpt = opts.find((o) => o.t === 'lost')
  const plain = opts.filter((o) => o.uid == null && o !== bigOpt && o !== lostOpt)

  const show = (uid: number) => setLook(m.s.cards[uid])
  const peek = (uid: number) => {
    show(uid)
    if (window.innerWidth < 1000) setZoom(true)
  }
  // Dragging a card from the hand onto an Area plays it there.
  dropRef.current = (uid, where) => {
    const list = cardOpts(uid)
    const o = list.find((x) => x.area === where || (where === 'center' && x.area === 'sides')) || (where === 'event' ? list.find((x) => x.t === 'event' || x.t === 'hand') : undefined)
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
  // Paying two or more Guts: tick them all, then pay once.
  const gutsAsk = mine && mine.kind === 'pick' ? mine.text.match(/^Choose Guts to pay \((\d+) of (\d+)\)/) : null
  const gutsNeed = gutsAsk ? Math.min(+gutsAsk[2] - +gutsAsk[1] + 1, opts.filter((o) => o.t === 'card').length) : 0
  const gutsMany = gutsNeed >= 2 && !tutor
  // Choosing a few cards in one go: tick them, then Confirm. Nothing goes through until Confirm.
  const group = !tutor && !gutsMany && mine?.kind === 'pick' && mine.many ? mine.many : null
  const groupCards = opts.filter((o) => o.t === 'card').length
  const groupMax = group ? Math.min(group.n - group.at, groupCards) : 0
  const groupNeed = group ? Math.min(group.min - group.at, groupMax) : 0
  const confirmPicks = () => {
    if (!group || !mine) return
    const start = group.at
    const same = (k: number) => !!m.req && m.req.p === mine.p && m.req.kind === mine.kind && m.req.many?.at === start + k
    const steps = marked.map((u, k) => () => (same(k) ? m.req!.opts.findIndex((o) => o.t === 'card' && o.uid === u) : -1))
    if (marked.length < groupMax) steps.push(() => (same(marked.length) ? m.req!.opts.findIndex((o) => o.t === 'no') : -1))
    void actMany(steps)
  }
  const toggle = (uid: number, max: number) => setMarked((list) => (list.includes(uid) ? list.filter((u) => u !== uid) : list.length < max ? [...list, uid] : list))
  const payMarked = () => actMany(marked.map((u) => optAt((o) => o.t === 'card' && o.uid === u)))
  const putBack = () => actMany([optAt((o) => o.t === 'pick'), ...marked.map((u) => optAt((o) => o.t === 'card' && o.uid === u)), optAt((o) => o.t === 'no')])
  const pickCard = (uid: number) => {
    if (justDragged.current) return
    unlockSound()
    play('click')
    show(uid)
    if (gutsMany && cardOpts(uid).length) return toggle(uid, gutsNeed)
    if (group && cardOpts(uid).length) return toggle(uid, groupMax)
    setSel(cardOpts(uid).length ? uid : null)
  }
  const nm = (side: Side) => m.nm(side)
  const lookDef = look ? DEFS.get(look)! : null
  // Card names in the match log open the card, as on the CookieRun board.
  const logText = useLogNames(m.s.cards, (id) => DEFS.get(id)?.name, (id, open) => { setLook(id); if (open && window.innerWidth < 1000) setZoom(true) })
  const nameOf = (u: number) => v.alias[u] || m.def(u).name
  // The area the current choice is about, so it can light up.
  const askArea = mine && mine.kind === 'enter' ? opts.find((o) => o.area)?.area : undefined

  /** The character on top of one Area, its number for that Area, and its Guts. */
  const spot = (side: Side, key: Spot, area: Area | null, list: number[], extra = '') => {
    const top = list.length ? list[list.length - 1] : null
    const k = area ? AREA_PARAM[area] : null
    const n = top != null && k ? v.pv[top]?.[k] ?? null : null
    const live = area && v.turn === side && ((area === 'serve' && v.phase === 'serve') || ((area === 'center' || area === 'sides') && v.phase === 'block') || (area === 'receive' && v.phase === 'receive') || (area === 'set' && v.phase === 'set') || (area === 'attack' && v.phase === 'attack'))
    const target = side === me && askArea && area && (askArea === area || (area === 'sides' && askArea === 'sides' && !top))
    const fx = ev && ev.t === 'enter' && ev.uid != null && list.includes(ev.uid) ? 'fx-enter' : ev && (ev.t === 'pump' || ev.t === 'cut') && ev.uid === top ? `fx-${ev.t}` : ''
    const pick = top != null ? opts.find((o) => o.uid === top && o.t === 'card') : undefined
    const hinted = side === me && hintOpt && ((target && hintOpt.t === 'enter' && hintOpt.area === area && chosen === hintOpt.uid) || (pick && pick.i === hint))
    return (
      <div key={key} data-label={LABEL[key]} className={`spot z-${key} ${live ? 'live' : ''} ${target ? 'target' : ''} ${pick ? 'pickable' : ''} ${group && top != null && marked.includes(top) ? 'marked' : ''} ${hinted ? 'hint' : ''} ${fx} ${extra}`} style={boxStyle(key, side === me)}
        data-drop={side === me && area ? (area === 'sides' ? 'center' : area) : undefined}
        onClick={() => (pick && group ? toggle(top!, groupMax) : pick ? act(pick.i) : top != null ? peek(top) : undefined)} role={pick || top != null ? 'button' : undefined}>
        {top != null ? (
          <span key={top} className="pcard" data-uid={top} data-side={side} onMouseEnter={() => show(top)}>
            <img src={img(m.s.cards[top], view)} alt={nameOf(top)} draggable={false} />
            {v.alias[top] ? <span className="alias">{v.alias[top]}</span> : null}
            {n != null && k ? <span className="param"><i>{P_SHORT[k]}</i><Num value={n} spd={spd} /></span> : null}
            {list.length > 1 ? (
              <button className="guts" title="See the Guts: cards under the character, paid as costs"
                onClick={(e) => { e.stopPropagation(); setPile({ title: `Guts under ${nameOf(top)} (${nm(side)}${area ? `, ${AREA_NAME[area].replace(' Area', '')}` : ''})`, uids: list.slice(0, -1).reverse() }) }}>
                {list.length - 1} Guts
              </button>
            ) : null}
          </span>
        ) : null}
        {fx === 'fx-enter' ? <i className="ring" /> : null}
        {(fx === 'fx-pump' || fx === 'fx-cut') && ev ? <b className={`float ${fx === 'fx-pump' ? 'gain' : 'hit'}`}>{ev.text.match(/[+−-]\d+/)?.[0] ?? ''}</b> : null}
      </div>
    )
  }

  /** One player's play sheet, laid out like the official one. */
  const sheet = (side: Side) => {
    const P = v.ps[side]
    const mineSide = side === me
    const dropTop = P.drop[P.drop.length - 1]
    const evFx = ev && ev.p === side && (ev.t === 'event' || ev.t === 'skill') ? 'fx-event' : ''
    const evTarget = mineSide && chosenOpts.some((o) => o.t === 'event' || o.t === 'hand')
    // A Side Blocker sits in each side box; the first one goes on the left.
    const sideList = (i: number) => (P.sides[i] != null ? [P.sides[i]] : [])
    const evOff = Math.min(26, 74 / Math.max(1, P.event.length - 1))
    return (
      <section className={`sheet ${mineSide ? 'mine' : 'theirs'} ${v.turn === side && v.phase !== 'end' && v.phase !== 'setup' ? 'active' : ''}`}>
        <div className="spot z-band" style={boxStyle('band', mineSide)}><span>Block</span></div>
        <div className="spot z-logo" style={boxStyle('logo', mineSide)}><img src="/sim/hq-logo.svg" alt="" draggable={false} /></div>
        {spot(side, 'center', 'center', P.center)}
        {spot(side, 'side0', 'sides', sideList(0), 'small-num')}
        {spot(side, 'side1', 'sides', sideList(1), 'small-num')}
        {spot(side, 'receive', 'receive', P.receive)}
        {spot(side, 'set', 'set', P.set)}
        {spot(side, 'attack', 'attack', P.attack)}
        {spot(side, 'serve', 'serve', P.serve)}
        <div key={evFx ? `ev${cursor}` : 'ev'} data-label="Event" className={`spot z-event events ${evFx} ${evTarget ? 'target' : ''} ${evTarget && hintOpt && (hintOpt.t === 'event' || hintOpt.t === 'hand') && chosen === hintOpt.uid ? 'hint' : ''}`} style={boxStyle('event', mineSide)} data-drop={mineSide ? 'event' : undefined}
          onClick={() => { const o = evTarget ? chosenOpts.find((x) => x.t === 'event' || x.t === 'hand') : undefined; if (o) void act(o.i); else if (P.event.length) setPile({ title: `${nm(side)}: Event Area`, uids: [...P.event].reverse() }) }}>
          {P.event.map((u, i) => (
            <span key={u} className="ecard" data-uid={u} data-side={side} style={{ left: `${i * evOff}%` }} onMouseEnter={() => show(u)}>
              <img src={img(m.s.cards[u], view)} alt={m.name(u)} title={m.name(u)} draggable={false} />
            </span>
          ))}
          {P.event.length ? <b className="count">{P.event.length}</b> : null}
        </div>
        <div key={ev && ev.t === 'score' && ev.p === side ? `sc${cursor}` : 'sc'} data-label="Score" className={`spot z-score score ${ev && ev.t === 'score' && ev.p === side ? 'fx-score' : ''}`} style={boxStyle('score', mineSide)} title="Score cards">
          {P.score.map((u, i) => <i key={u} className="cb" data-uid={u} data-side={side} style={{ marginTop: i ? '-62%' : 0 }} />)}
          <b className="count">{P.score.length}</b>
        </div>
        <div key={ev && ev.t === 'draw' && ev.p === side ? `d${cursor}` : 'd'} data-label="Deck" className={`spot z-deck deck ${ev && ev.t === 'draw' && ev.p === side ? 'fx-draw' : ''}`} style={boxStyle('deck', mineSide)} title="Deck">
          {P.deck.length ? <i className="cb" data-deck={side} /> : <i className="cb none" data-deck={side} />}
          <b className="count">{P.deck.length}</b>
        </div>
        <button data-label="Drop" className="spot z-drop drop" style={boxStyle('drop', mineSide)} disabled={!P.drop.length} onClick={() => setPile({ title: `${nm(side)}: Drop Area`, uids: [...P.drop].reverse() })} title="Drop Area">
          {dropTop != null ? <img data-uid={dropTop} data-side={side} src={img(m.s.cards[dropTop], view)} alt="" draggable={false} /> : null}
          <b className="count">{P.drop.length}</b>
        </button>
      </section>
    )
  }

  // The biggest Offense Point each side declared, read from the log, for the result screen.
  const best = useMemo(() => {
    const out = { mine: 0, theirs: 0 }
    if (!over) return out
    for (const l of m.log) {
      // "CPU's Attack Offense Point: 6." and, for the person at the table, "Your Attack Offense Point: 5."
      const hit = /^(Your|.+?'s) [A-Za-z]+ Offense Point: (\d+)\./.exec(l.text)
      if (!hit) continue
      const n = Number(hit[2])
      const who = hit[1] === 'Your' ? 'You' : hit[1].slice(0, -2)
      if (who === nm(me)) out.mine = Math.max(out.mine, n)
      else out.theirs = Math.max(out.theirs, n)
    }
    return out
  }, [over])
  const offOf = (side: Side) => v.off[side]
  // The log only shows what has already been played back on the table.
  const shown = m.log.length - (m.events.length - cursor)
  const sets: { round: number; lines: string[] }[] = []
  for (const l of m.log.slice(0, shown)) {
    const last = sets[sets.length - 1]
    if (last && last.round === l.round) last.lines.push(l.text)
    else sets.push({ round: l.round, lines: [l.text] })
  }

  const who = v.turn === me ? 'Your' : `${nm(foe)}'s`
  // Whose turn it is, for the glow on that side of the court and the match bar.
  const turnMine = v.turn === me
  const step = v.setNo === 0 || v.phase === 'setup' ? 'Getting ready' : v.phase === 'start' ? `${who} turn: block or receive` : v.phase === 'over' ? 'Match over' : `${who} ${PHASE_LABEL[v.phase]}`
  const banner = ev && ['set', 'phase', 'keyword', 'lost', 'interval', 'victory', 'blocked', 'coin', 'rps'].includes(ev.t)
    ? ev.t === 'rps' ? rpsBanner(ev.text, ev.p === me, nm(ev.p!))
    : ev.t === 'set' ? { big: `Set ${v.setNo}`, small: `${nm(v.serveRight)} ${v.serveRight === me ? 'serve' : 'serves'}` }
    : ev.t === 'phase' ? { big: PHASE_LABEL[v.phase], small: v.turn === me ? 'Your turn' : `${nm(foe)}'s turn` }
    : ev.t === 'keyword' ? { big: ev.text.replace(/[!:.].*$/, ''), small: ev.text.replace(/^[^!:.]*[!:.]\s*/, '').replace(/\.$/, '') }
    : ev.t === 'lost' ? { big: 'Lost', small: ev.text.replace(/^.*?declares Lost\.\s*/, '').replace(/\.$/, '') }
    : ev.t === 'interval' ? { big: ev.p === me && !spectate && !hotseat ? 'You take the set' : `${nm(ev.p!)} ${nm(ev.p!) === 'You' ? 'take' : 'takes'} the set`, small: `Sets ${v.sets[me]} – ${v.sets[foe]}` }
    : ev.t === 'victory' ? { big: spectate || hotseat ? winsText(nm(ev.p!)) : ev.p === me ? 'You win' : 'You lose', small: 'Match point' }
    : ev.t === 'blocked' ? { big: 'Blocked!', small: ev.p === me ? 'Shut down' : `${nm(ev.p!)} shuts it down` }
    : { big: ev.text.replace(/\.$/, ''), small: '' }
    : null
  // The ball crosses the net whenever someone declares an Offense Point.
  const ball = ev && ev.t === 'off' && /Offense Point: /.test(ev.text) ? (ev.p === me ? 'up' : 'down') : null
  const lostSure = () => { if (!lostOpt) return; if (sure) void act(lostOpt.i); else setSure(true) }

  return (
    <main ref={tableRef} className={`table hq-table mt ${over || v.phase === 'setup' ? '' : turnMine ? 'turn-me' : 'turn-them'} ${logOpen ? 'log-open' : ''}`} data-board="3" onPointerDown={unlockSound} style={{ '--spd': spd } as React.CSSProperties}>
      <header className="mbar">
        <div className="mbar-l" aria-live="polite">
          <span className="mbar-game">Haikyu!! VOBACA!! BREAK</span>
          <span className="mbar-count">Set <b>{Math.max(v.setNo, 1)}</b></span>
          <ol className="mbar-steps">
            {PHASES.map(([key, label]) => <li key={key} className={v.phase === key ? 'on' : ''}>{label}</li>)}
          </ol>
          <span className={`mbar-who ${over || v.phase === 'setup' ? '' : turnMine ? 'me' : 'them'}`}>{step}</span>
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
          <button className="ctl" onClick={() => { unlockSound(); setSoundOn(!sound) }} aria-pressed={sound}>Sound {sound ? 'on' : 'off'}</button>
          {canFull ? <button className="ctl" onClick={toggleFull}>{isFull ? 'Exit full screen' : 'Full screen'}</button> : null}
          {onUndo ? <button className="ctl" disabled={!mine || busy} onClick={onUndo} title="Go back to your previous decision">Undo</button> : null}
          <button className="ctl log-btn" aria-pressed={logOpen} onClick={() => setLogOpen(!logOpen)}>Log</button>
          {barEnd}
          {menu ? <MatchMenu acts={menu} /> : null}
        </div>
      </header>
      <div className="hq-info">
        <div className="who theirs">
          <span className="who-name">{nm(foe)}</span>
          {v.serveRight === foe && v.phase !== 'over' && v.phase !== 'setup' ? <em>Serve right</em> : null}
          <span className="who-stat">Hand <b>{v.ps[foe].hand.length}</b></span>
          <div className={`cpu-hand ${handOpen ? 'open' : ''}`} aria-label={`${nm(foe)}'s hand: ${v.ps[foe].hand.length} cards`}>
            {v.ps[foe].hand.map((u) => (handOpen ? <img key={u} className="cbo" data-uid={u} data-side={foe} src={img(m.s.cards[u], view)} alt={m.name(u)} onMouseEnter={() => show(u)} /> : <i key={u} className="cb" data-uid={u} data-side={foe} />))}
          </div>
        </div>
      </div>

      <div className="hq-center">
        <div className={`court ${ev && (ev.t === 'lost' || (ev.t === 'judge' && !ev.win)) ? `shake${cursor % 2}` : ''}`}>
          {sheet(foe)}
          <div className="net">
            <div className="net-off theirs">
              <span>{nm(foe)}</span>
              {offOf(foe) != null ? <Num value={offOf(foe)!} spd={spd} className="off-num" /> : <b className="off-num dim">–</b>}
              <small>{v.offKind[foe]}</small>
            </div>
            <div className="net-mid">
              <span className="sets"><b>{v.sets[me]}</b><i>Sets</i><b>{v.sets[foe]}</b></span>
            </div>
            <div className="net-off mine">
              <small>{v.offKind[me]}</small>
              {offOf(me) != null ? <Num value={offOf(me)!} spd={spd} className="off-num" /> : <b className="off-num dim">–</b>}
              <span>{spectate || hotseat ? nm(me) : 'You'}</span>
            </div>
          </div>
          {sheet(me)}
          {ball ? <img key={cursor} className={`ball ${ball}`} src="/sim/hq-ball.svg" alt="" /> : null}
          {emotes?.bubble ? (
            <div key={emotes.bubble.key} className={`emote-bubble ${emotes.bubble.side === me ? 'mine' : 'theirs'}`} role="status">{emotes.bubble.text}</div>
          ) : null}
          {banner ? (
            <div key={cursor} className={`banner banner-${ev!.t} ${(ev!.t === 'victory' || ev!.t === 'interval') && ev!.p !== me ? 'lost' : ''} ${ev!.t === 'lost' && ev!.p === me ? 'lost' : ''}`}>
              <div>
                <strong>{banner.big}</strong>
                {banner.small ? <span>{banner.small}</span> : null}
              </div>
            </div>
          ) : null}
          {ev && ev.t === 'judge' ? (
            <div key={cursor} className={`judge ${ev.win ? 'won' : 'failed'} ${ev.p === me ? 'mine' : 'theirs'}`}>
              <span className="judge-kind">{/^Block/.test(ev.text) ? 'Block' : 'Receive'}</span>
              <div className="judge-nums">
                <span><i>Defense</i><b>{ev.n}</b></span>
                <em>vs</em>
                <span><i>Offense</i><b>{v.off[ev.p === me ? foe : me] ?? 0}</b></span>
              </div>
              <strong>{ev.win ? (/^Block/.test(ev.text) ? 'Blocked!' : 'Received!') : 'Point lost'}</strong>
            </div>
          ) : null}
          {ev && (ev.t === 'event' || ev.t === 'skill' || ev.t === 'reveal') && ev.uid != null ? (
            <div key={cursor} className={`flash-card ${ev.p === me ? 'mine' : 'theirs'}`}>
              <img src={img(m.s.cards[ev.uid], view)} alt="" />
              <span>{ev.t === 'event' ? 'Event' : ev.t === 'skill' ? 'Skill' : 'Reveal'}</span>
              <em>{nm(ev.p!)}</em>
            </div>
          ) : null}
          {mine && mine.kind === 'start' ? (() => {
            const off = v.off[foe] ?? 0
            const blockO = opts.find((o) => o.t === 'block')
            const recvO = opts.find((o) => o.t === 'receive')!
            return (
              <div className="start-pop" role="dialog" aria-label="Block or receive" data-keys>
                <h3>Your turn</h3>
                <p className="sp-off">{nm(foe)}'s offense <b>{off}</b> <i>{v.offKind[foe]}</i></p>
                <div className="start-choices">
                  {blockO ? <button className={`btn ${blockO.i === hint ? 'hint' : ''}`} onClick={() => act(blockO.i)}><b>Block</b><span>Up to 3 characters, total Block Point {off} or more</span></button> : null}
                  <button className={`btn ${recvO.i === hint ? 'hint' : ''}`} onClick={() => act(recvO.i)}><b>Receive</b><span>Draw 1, Receive Point {off} or more, then set and attack</span></button>
                </div>
                {!blockO && (v.offKind[foe] === 'Serve' || v.offKind[foe] === 'Block')
                  ? <p className="sp-note">{v.offKind[foe] === 'Serve' ? 'A serve' : 'A ball sent back by a block'} can't be blocked. Receive it.</p>
                  : null}
                {tutor && hintOpt ? <p className="bp-tip">Suggested: {hqTipFor(hintOpt, nameOf)}</p> : null}
              </div>
            )
          })() : null}
        </div>
        <div className={`hand ${P0.hand.length > 9 ? 'packed' : P0.hand.length > 7 ? 'snug' : ''}`}>
          {P0.hand.map((u, i) => {
            return (
              <span key={u} className="hslot" data-uid={u} data-side={me} style={{ '--i': i, '--n': P0.hand.length } as React.CSSProperties}>
                <button
                  className={`hand-card ${cardOpts(u).length ? 'can' : ''} ${chosen === u ? 'sel' : ''} ${group && marked.includes(u) ? 'marked' : ''} ${dragging === u ? 'lifted' : ''} ${hintOpt?.uid === u && chosen !== u ? 'hint' : ''}`}
                  onClick={() => pickCard(u)}
                  onMouseEnter={() => show(u)}
                  onPointerDown={(e) => { if (cardOpts(u).length && e.button === 0) drag.current = { uid: u, x0: e.clientX, y0: e.clientY, on: false } }}
                >
                  <img src={img(m.s.cards[u], view)} alt={m.name(u)} draggable={false} />
                </button>
              </span>
            )
          })}
          {!P0.hand.length ? <span className="empty">Your hand is empty.</span> : null}
        </div>
      </div>

      <div className={`prompt mact ${mine ? 'go' : ''}`} aria-live="polite">
        <div className="who mine">
          <span className="who-name">{spectate || hotseat ? nm(me) : 'You'}</span>
          {v.serveRight === me && v.phase !== 'over' && v.phase !== 'setup' ? <em>Serve right</em> : null}
          <span className="who-stat">Hand <b>{P0.hand.length}</b></span>
        </div>
        {over ? (
          <>
            <div className="act-text"><p className="result">{spectate || hotseat ? `${winsText(m.s.winner != null ? nm(m.s.winner as Side) : 'Nobody')}.` : m.s.winner === me ? 'You win.' : 'You lose.'} <span>{m.s.reason}</span></p></div>
            <div className="act-btns choices" data-keys>{after}</div>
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
              <p>{problem ? <span className="problem">{problem} </span> : null}{gutsMany ? `Choose ${gutsNeed} Guts to pay (${marked.length} chosen).` : group ? `${mine.text.replace(/\s*\(\d+ of \d+\)\.?$/, '')} Tick ${groupNeed > 0 && groupNeed < groupMax ? `${groupNeed} to ${groupMax}` : groupNeed > 0 ? groupMax : `up to ${groupMax}`}, then Confirm (${marked.length} ticked).` : mine.text}{mine.kind === 'enter' ? <span className="hint"> Drag a card onto the sheet, or tap it.</span> : mine.kind === 'pick' && !tray.length && opts.some((o) => o.uid != null && onCourt(o.uid)) ? <span className="hint"> Tap a highlighted card on the sheet.</span> : null}</p>
              {tutor && hintOpt && mine.kind !== 'start' && mine.kind !== 'mulligan' ? (
                <p className="tip">Suggested: {hqTipFor(hintOpt, nameOf)} <button className="linkish" onClick={() => act(hint!)}>Do this for me</button></p>
              ) : null}
              {tray.length ? (
                <div className="tray">
                  {tray.map((u) => (
                    <button key={u} className={`hand-card ${cardOpts(u).length ? 'can' : 'dim'} ${!gutsMany && chosen === u ? 'sel' : ''} ${(gutsMany || group) && marked.includes(u) ? 'marked' : ''} ${hintOpt?.uid === u && chosen !== u ? 'hint' : ''}`} onClick={() => pickCard(u)}>
                      <img src={img(m.s.cards[u], view)} alt={m.name(u)} draggable={false} />
                      {gutsArea(u) ? <span className="tray-note">Guts: {gutsArea(u)}</span> : null}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            <div className="act-btns" data-keys>
              {gutsMany ? (
                <div className="choices">
                  <button className="btn" disabled={marked.length !== gutsNeed} onClick={payMarked}>{marked.length === gutsNeed ? `Pay these ${gutsNeed} Guts` : `Choose ${gutsNeed - marked.length} more`}</button>
                  {marked.length ? <button className="ghost" onClick={() => setMarked([])}>Clear</button> : null}
                </div>
              ) : group ? (
                <div className="choices">
                  {!marked.length && groupNeed <= 0 && opts.some((o) => o.t === 'no')
                    ? <button className="ghost" onClick={() => act(opts.find((o) => o.t === 'no')!.i)}>{opts.find((o) => o.t === 'no')!.label}</button>
                    : <button className="btn" disabled={marked.length < Math.max(1, groupNeed)} onClick={confirmPicks}>Confirm</button>}
                  {marked.length ? <button className="ghost" onClick={() => setMarked([])}>Clear</button> : null}
                  {chosen != null ? <button className="ghost view" onClick={() => setZoom(true)}>View card</button> : null}
                </div>
              ) : null}
              <div className="choices" hidden={mine.kind === 'mulligan' || mine.kind === 'start' || mine.kind === 'rps' || !!mine.rps || gutsMany || !!group}>
                {chosen != null ? <span className="chosen">{nameOf(chosen)}</span> : null}
                {chosenOpts.map((o) => <button key={o.i} className={`btn ${o.i === hint ? 'hint' : ''}`} onClick={() => act(o.i)}>{shortLabel(o)}</button>)}
                {chosen != null ? <button className="ghost view" onClick={() => setZoom(true)}>View card</button> : null}
                {plain.map((o) => <button key={o.i} className={`${o.t === 'yes' || o.t === 'keep' || o.t === 'param' || o.t === 'name' || o.t === 'opt' || o.t === 'serve' || o.t === 'order' ? 'btn' : 'ghost'} ${o.i === hint ? 'hint' : ''}`} onClick={() => act(o.i)}>{o.label}</button>)}
              </div>
              {bigOpt || (lostOpt && mine.kind !== 'start') ? (
                <div className="prompt-end">
                  {lostOpt && mine.kind !== 'start' ? <button className={`ghost lostbtn ${sure ? 'sure' : ''}`} onClick={lostSure}>{sure ? 'Tap again to declare Lost' : 'Declare Lost'}</button> : null}
                  {bigOpt ? <button className={`endbtn ${bigOpt.i === hint ? 'hint' : ''}`} onClick={() => act(bigOpt.i)}>{bigOpt.label}</button> : null}
                </div>
              ) : null}
            </div>
          </>
        )}
        {dock}
      </div>

      <aside className="side">
        <button className="ghost side-close" onClick={() => setLogOpen(false)}>Close</button>
        <div className="peek">
          {lookDef ? (
            <>
              <img src={img(lookDef.id, view, true)} alt={lookDef.name} />
              <h3>{lookDef.name}</h3>
              <p className="peek-facts">{lookDef.type} · {lookDef.aff}{lookDef.pos.length ? ` · ${lookDef.pos.join(', ')}` : ''}</p>
              {lookDef.type === 'Character' ? (
                <p className="peek-stats">
                  {(['sv', 'bl', 'rc', 'st', 'at'] as Param[]).map((k) => <span key={k}><i>{PNAME[k]}</i><b>{lookDef[k] ?? '–'}</b></span>)}
                </p>
              ) : null}
              {lookDef.text ? <p className="peek-text">{lookDef.text}</p> : null}
            </>
          ) : (
            <p className="peek-empty">Click a card to read it here.</p>
          )}
        </div>
        <h3 className="log-title">Match log</h3>
        <ol className="log" ref={logRef}>
          {sets.map((r) => (
            <li key={r.round}>
              {r.round ? <b>Set {r.round}</b> : <b>Setup</b>}
              {r.lines.filter((t) => !/^Set \d+\./.test(t)).map((t, i) => <span key={i} className={/Phase\.$/.test(t) ? 'log-phase' : ''}>{logText(t)}</span>)}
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
              : <p>{v.serveRight === me ? 'You have the first serve.' : `${nm(foe)} has the first serve.`} Keep these 6 cards, or tap the ones you want to put back and draw replacements. You can do this once.</p>}
            <div className="opening-cards">
              {P0.hand.map((u, i) => (
                <div className="slot" key={u}>
                  <button className={`mark ${marked.includes(u) ? 'back' : ''}`} aria-pressed={marked.includes(u)} style={{ animationDelay: `${i * 110}ms` }}
                    onClick={() => { if (tutor) { show(u); setZoom(true) } else { play('click'); toggle(u, 6) } }}>
                    <img src={img(m.s.cards[u], view)} alt={m.name(u)} draggable={false} />
                  </button>
                  {tutor ? null : <button className="read" onClick={() => { show(u); setZoom(true) }}>Read</button>}
                </div>
              ))}
            </div>
            <div className="opening-actions">
              {marked.length && !tutor ? (
                <>
                  <button className="btn" onClick={putBack}>Put back {marked.length} and draw {marked.length}</button>
                  <button className="ghost" onClick={() => setMarked([])}>Clear</button>
                </>
              ) : opts.filter((o) => (tutor ? o.t === 'keep' : o.t !== 'pick')).map((o) => <button key={o.i} className={`${o.t === 'keep' ? 'btn' : 'ghost'} ${tutor && o.i === hint ? 'hint' : ''}`} onClick={() => act(o.i)}>{o.label}</button>)}
            </div>
            <small>{tutor ? 'Tap a card to read it.' : 'Tap a card to mark it for putting back.'}</small>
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
            {tutor ? <p className="result-note">That is the whole game. Try the other school, build your own deck in the deck builder, or play a friend with a room code.</p> : null}
            <dl>
              <div><dt>Sets</dt><dd>{v.sets[me]} – {v.sets[foe]}</dd></div>
              <div><dt>Turns</dt><dd>{v.turnNo}</dd></div>
              <div><dt>{(!spectate && !hotseat) || nm(me) === 'You' ? 'Your' : `${nm(me)}'s`} best attack</dt><dd>{best.mine || '–'}</dd></div>
              <div><dt>{spectate || hotseat ? `${nm(foe)}'s` : 'Their'} best attack</dt><dd>{best.theirs || '–'}</dd></div>
            </dl>
            <div className="opening-actions">
              {after}
              {replay && onWatch && !spectate ? <button className="ghost" onClick={() => onWatch({ ...replay, answers: [...replay.answers], when: Date.now(), winner: null, vs: '' })}>Watch replay</button> : null}
              {replay && !spectate ? <button className="ghost" onClick={shareReplay}>{copied || 'Copy replay link'}</button> : null}
              <button className="ghost" data-esc onClick={() => setResultOpen(false)}>View the court</button>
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
              {lookDef.type === 'Character' ? <p className="peek-stats">{(['sv', 'bl', 'rc', 'st', 'at'] as Param[]).map((k) => <span key={k}><i>{PNAME[k]}</i><b>{lookDef[k] ?? '–'}</b></span>)}</p> : null}
              {lookDef.text ? <p className="peek-text">{lookDef.text}</p> : null}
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

/** Options sit under the chosen card's name, so they can be short. */
function shortLabel(o: Opt) {
  if (o.t === 'card') return 'Choose'
  return o.label
}

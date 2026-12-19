// CookieRun: Braverse simulator: lobby and table. The rules live in src/sim/cr.
import { useEffect, useMemo, useRef, useState } from 'react'
import { DEFS, isCookie, Match } from '../../sim/cr/engine'
import { LEVELS, type Level } from '../../sim/cr/ai'
import Table, { type Save } from './Table'
import { OnlineBar, OnlinePanel, ShadowRemote, WaitingRoom, useShadowRoom, type ShadowPayload } from '../shadow-room'
import { crRefresh, crShadow } from './online'
import { RankedPanel, RankedResult } from '../Ranked'
import { tutorial, TUTORIALS, type Tutorial } from '../../sim/cr/tutorial'
import { STARTERS, expandDeck } from '../../sim/cr/decks'
import { authReady, currentAccount } from '../../auth'
import { listDecks, listPublicDecks, listReports, markReport, type CloudDeck, type PublicDeck, type Report } from '../../cloud'
import AccountChip from '../../AccountChip'
import { LangMenu } from '../../LangPicker'
import { GamesBar, SiteMenu, store } from '../../game'
import { sbDecks, type SbBoard } from '../../sim/sandbox'
import Editor, { type DeckPick, type SbOpts } from '../sandbox/Editor'
import { crSandbox, crFromEngine, crToEngine } from '../sandbox/cr'
import { keepLeft, loadMatch, replayInUrl, showInUrl, type Loaded } from '../replays'
import { RecentList } from '../RecentList'

const SAVE_VERSION = 2
const SAVE_KEY = 'cookierun.play'
// A tutorial keeps its progress apart from the player's own match (Jeff 2026-12-11).
const TUT_KEY = 'cookierun.tutorial'
// Sandbox matches are kept apart from the player's own match (Jeff 2026-12-15).
const SB_KEY = 'cookierun.sandbox.match'
type TutSave = { key: string; save: Save }
type Deck = Record<string, number>
const pic = (id: string) => `https://cookierunbraverse.com/data/en_storage/${DEFS.get(id)?.pic}.webp`
const HEX: Record<string, string> = { Red: '#e23a2e', Yellow: '#e8a800', Green: '#2e9e4b', Blue: '#1c7fe6', Purple: '#8a3fd1', Black: '#33313a', Pure: '#ffffff' }

type Choice = { key: string; label: string; note: string; ids: string[]; extra: string[]; error: string }
function deckChoices(account: CloudDeck[]): Choice[] {
  const out: Choice[] = []
  const add = (key: string, label: string, deck: Deck) => {
    const { ids, extra, error } = expandDeck(deck)
    if (!ids.length) return
    out.push({ key, label, note: error, ids, extra, error })
  }
  add('current', store.get('cookierun.name', '') || 'Deck in the builder', store.get<Deck>('cookierun.deck', {}))
  for (const d of account) add(`account:${d.id}`, d.name || 'Untitled deck', d.cards)
  for (const s of store.get<{ id: string; name: string; deck: Deck }[]>('cookierun.saved', [])) add(`saved:${s.id}`, s.name || 'Untitled deck', s.deck)
  for (const st of STARTERS) out.push({ key: `starter:${st.key}`, label: st.name, note: st.error, ids: st.ids, extra: st.extra, error: st.error })
  return out
}
const face = (ids: string[]) => [...new Set(ids)].filter((id) => isCookie(DEFS.get(id)!)).sort((a, b) => DEFS.get(b)!.lv - DEFS.get(a)!.lv || DEFS.get(b)!.hp - DEFS.get(a)!.hp)[0] || ids[0]

export default function CRPlay() {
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
    try { if (Match.replay(save.setup, save.answers).s.phase === 'over') return } catch { return }
    keepLeft({ game: 'cookierun', setup: save.setup, answers: save.answers, vs: `CPU (${save.level})`, level: save.level })
  }
  const start = (mine: string[], theirs: string[], level: Level, extra: string[] = [], cpuExtra: string[] = []) => {
    giveUp()
    keep({ v: SAVE_VERSION, setup: { seed: Math.floor(Math.random() * 2 ** 31), decks: [mine, theirs], extras: [extra, cpuExtra], names: ['You', 'CPU'], manualPay: [true, true], rps: true }, answers: [], level })
    setMatchId((n) => n + 1)
    setPlaying(true)
  }
  // A finished game watched back from the start (replays, Jeff 2026-12-11).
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
  // Tutorials: ?tutorial=fire or ?tutorial=moon opens one straight away; its progress is kept until it is finished.
  const [tut, setTut] = useState<{ t: Tutorial; save: Save } | null>(() => {
    const t = tutorial(new URLSearchParams(window.location.search).get('tutorial') || '')
    return t ? openTutorial(t) : null
  })
  const goTutorial = (key: string | null, fresh = false) => {
    const t = key ? tutorial(key) : null
    const url = new URL(window.location.href)
    if (t) url.searchParams.set('tutorial', t.key); else url.searchParams.delete('tutorial')
    window.history.replaceState(null, '', url)
    if (t && fresh) store.set(TUT_KEY, null)
    setTut(t ? openTutorial(t) : null)
    setMatchId((n) => n + 1)
    window.scrollTo(0, 0)
  }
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
    const eb = crToEngine(board)
    keepSb({ v: SAVE_VERSION, setup: { seed: Math.floor(Math.random() * 2 ** 31), decks: sbDecks(eb), extras: [[], []], names: opts.both ? ['Player 1', 'Player 2'] : ['You', 'CPU'], manualPay: [true, true], board: eb }, answers: [], level: (opts.level as Level) || 'normal', sb: { both: opts.both } })
    setEditor(null)
    setMatchId((n) => n + 1)
    setSbPlaying(true)
    window.scrollTo(0, 0)
  }
  const editFrom = (b: SbBoard) => {
    setEditor({ decks: sbDeckList, start: { board: crFromEngine(b), opts: { both: !!sbSave?.sb?.both, level: sbSave?.level || 'normal' } } })
    setSbPlaying(false)
  }
  // An online match (Jeff 2026-12-19): random or with a friend's room code.
  const [room, setRoom] = useState<ShadowPayload | null>(null)
  const inMatch = (playing && !!save) || !!watching || !!tut || (sbPlaying && !!sbSave) || (!!room && room.status !== 'waiting')
  return (
    <div className={`app play cr ${inMatch ? 'in-match' : ''}`}>
      {inMatch ? null : <GamesBar current="cookierun" />}
      <header className="top">
        <a className="brand" href="/cookierun">
          <span className="brand-game">CookieRun: Braverse</span>
          <span className="brand-tool">Play</span>
        </a>
        <LangMenu />
        {room && inMatch ? null : inMatch ? <button className="signin" onClick={() => { setPlaying(false); setSbPlaying(false) }}>Menu</button> : <AccountChip />}
      </header>
      {inMatch ? null : <SiteMenu game="cookierun" current="/cookierun/play" />}
      {room && !watching ? (
        <Room key={room.code} first={room} onWatch={openWatch} onExit={() => setRoom(null)} onLive={() => setRoom((x) => (x && x.status === 'waiting' ? { ...x, status: 'playing' } : x))} />
      ) : tut ? (
        <Table key={`t${matchId}`} save={tut.save} onSave={(s) => { store.set(TUT_KEY, { key: tut.t.key, save: s }); setTut({ ...tut, save: s }) }}
          tut={{ t: tut.t, onOther: () => goTutorial(tut.t.key === 'fire' ? 'moon' : 'fire', true), onCpu: () => { store.set(TUT_KEY, null); goTutorial(null) } }}
          onAgain={() => goTutorial(tut.t.key, true)} onMenu={() => { store.set(TUT_KEY, null); goTutorial(null) }} onLeave={() => goTutorial(null)} />
      ) : watching ? (
        <Table key={`w${matchId}`} save={watching} watch share={watchFull} onSave={() => {}} onAgain={() => {}} onMenu={closeWatch} onLeave={closeWatch} />
      ) : sbPlaying && sbSave ? (
        <Table key={`s${matchId}`} save={sbSave} onSave={keepSb} record={false} onEdit={editFrom}
          onAgain={() => { keepSb({ ...sbSave, answers: [] }); setMatchId((n) => n + 1) }}
          onMenu={() => { keepSb(null); setSbPlaying(false) }} onLeave={() => setSbPlaying(false)} />
      ) : inMatch ? (
        <Table key={matchId} save={save!} onSave={keep} record={!borrowed} onWatch={() => openWatch({ game: 'cookierun', when: Date.now(), winner: null, me: 0, vs: '', setup: save!.setup, answers: save!.answers, level: save!.level })} onAgain={() => start(save!.setup.decks[0], save!.setup.decks[1], save!.level, save!.setup.extras?.[0], save!.setup.extras?.[1])} onMenu={() => { if (borrowed) giveBack(); else { giveUp(); keep(null); setPlaying(false) } }} onLeave={giveBack} />
      ) : editor ? (
        <Editor ad={crSandbox} pic={pic} decks={editor.decks} levels={LEVELS} start={editor.start} onStart={startSandbox} onClose={() => setEditor(null)} />
      ) : (
        <Lobby save={save} onResume={() => setPlaying(true)} onStart={start} onReport={openReport} onWatch={openWatch} onTutorial={(k) => goTutorial(k, true)} onRoom={setRoom}
          sbSave={sbSave} onSandbox={(decks) => { setSbDeckList(decks); setEditor({ decks, start: null }) }} onSandboxResume={(decks) => { setSbDeckList(decks); setSbPlaying(true) }} />
      )}
    </div>
  )
}

/** A tutorial from where it was left, or from the start. A finished one starts again. */
function openTutorial(t: Tutorial): { t: Tutorial; save: Save } {
  const kept = store.get<TutSave | null>(TUT_KEY, null)
  if (kept && kept.key === t.key && kept.save.v === SAVE_VERSION && kept.save.answers.length < t.beats.length) return { t, save: { ...kept.save, setup: t.setup } }
  return { t, save: { v: SAVE_VERSION, setup: t.setup, answers: [], level: 'normal' } }
}

function Lobby({ save, onResume, onStart, onReport, onWatch, onTutorial, sbSave, onSandbox, onSandboxResume, onRoom }: { onRoom: (p: ShadowPayload) => void; save: Save | null; onResume: () => void; onStart: (mine: string[], theirs: string[], level: Level, extra: string[], cpuExtra: string[]) => void; onReport: (r: Report) => void; onWatch: (r: Loaded) => void; onTutorial: (key: string) => void; sbSave: Save | null; onSandbox: (decks: DeckPick[]) => void; onSandboxResume: (decks: DeckPick[]) => void }) {
  // The same tabs as the other games' lobbies (Jeff 2026-12-13). An invite link (#room=CODE) opens the online tab.
  const [tab, setTab] = useState<'cpu' | 'online' | 'learn' | 'recent' | 'sandbox'>(() => (/room=/.test(location.hash) ? 'online' : 'cpu'))
  const [account, setAccount] = useState<CloudDeck[]>([])
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  // Problem reports, for the site owner only. Null means this account is not an admin, so nothing is shown.
  const [reports, setReports] = useState<Report[] | null>(null)
  const [older, setOlder] = useState(false)
  const mark = (r: Report, done: boolean) => { setReports((list) => (list || []).map((x) => (x.id === r.id ? { ...x, done } : x))); markReport(r.id, done).catch(() => {}) }
  useEffect(() => {
    if (!authReady) return
    let live = true
    currentAccount().then((a) => {
      if (!live) return
      setSignedIn(!!a)
      if (a) listDecks('cookierun').then((r) => { if (live) setAccount(r.decks) }).catch(() => {})
      if (a) listReports().then((r) => { if (live && r.admin) setReports(r.reports || []) }).catch(() => {})
    }).catch(() => {})
    return () => { live = false }
  }, [])
  const choices = useMemo(() => deckChoices(account), [account])
  const sbDeckPicks = () => choices.filter((c) => !c.error).map((c) => ({ key: c.key, label: c.label, ids: c.ids, extra: c.extra }))
  // Public decks the computer can play: only the ones the simulator can run in full.
  const [shared, setShared] = useState<PublicDeck[]>([])
  useEffect(() => { let live = true; listPublicDecks('cookierun').then((d) => { if (live) setShared(d) }).catch(() => {}); return () => { live = false } }, [])
  const rivals = useMemo(() => shared.map((d) => ({ d, x: expandDeck(d.cards) })).filter(({ x }) => !x.error).map(({ d, x }) => ({ key: `public:${d.id}`, label: `${d.name || 'Untitled deck'}${d.author ? ` by ${d.author}` : ''}`, ids: x.ids, extra: x.extra })), [shared])
  const [mine, setMine] = useState(() => store.get('cookierun.play.deck', ''))
  const [theirs, setTheirs] = useState('random')
  const [level, setLevel] = useState<Level>(() => store.get<Level>('cookierun.play.level', 'normal'))
  const picked = choices.find((c) => c.key === mine && !c.error) || choices.find((c) => !c.error)!
  const go = () => {
    store.set('cookierun.play.deck', picked.key)
    store.set('cookierun.play.level', level)
    const ok = STARTERS.filter((st) => !st.error)
    // The CPU can play any deck the simulator can run: a starter, a public deck, or one of yours (Jeff 2026-12-11).
    const own = choices.filter((c) => !c.error && !c.key.startsWith('starter:'))
    const pool = theirs === 'random-public' && rivals.length ? rivals : theirs === 'random-any' ? [...ok.map((st) => ({ ids: st.ids, extra: st.extra })), ...rivals, ...own] : ok
    const cpu = rivals.find((r) => r.key === theirs) || own.find((c) => `mine:${c.key}` === theirs) || ok.find((st) => `starter:${st.key}` === theirs) || pool[Math.floor(Math.random() * pool.length)]
    onStart(picked.ids, cpu.ids, level, picked.extra, cpu.extra)
  }
  return (
    <main className="lobby" data-lob="2" data-tab={tab}>
      <h1>Play CookieRun: Braverse</h1>
      {save ? (
        <div className="resume">
          <span>You have a match in progress.</span>
          <button className="btn" onClick={onResume}>Resume match</button>
        </div>
      ) : null}
      <div className="modes" role="tablist" aria-label="How do you want to play?">
        {([['cpu', 'Play the computer', 'Five levels, Beginner to Expert'], ['online', 'Play online', 'Find a match or use a room code'], ['learn', 'Learn by playing', 'A guided match with a coach'], ['recent', 'Recent matches', 'Watch and share your games'], ['sandbox', 'Sandbox', 'Set up any board and test it']] as const).map(([k, title, note]) => (
          <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}><b>{title}</b><span>{note}</span></button>
        ))}
      </div>
      <section className="learn blk-learn">
        <div className="learn-decks" aria-hidden="true">
          {TUTORIALS.map((t) => <img key={t.key} src={pic(t.coach)} alt="" />)}
        </div>
        <div className="learn-text">
          <h2>Learn by playing</h2>
          <p>New to CookieRun: Braverse? Play a guided match with a starter deck. A coach walks you through every step, from your first Cookie to the winning hit.</p>
          <div className="learn-actions">
            {TUTORIALS.map((t) => <button key={t.key} className="btn" onClick={() => onTutorial(t.key)}>Play as {t.you}</button>)}
          </div>
          <p className="fine">Flames of Immortality against Glorious Moonlight. The computer plays the other deck. The full rules are on <a href="/cookierun/learn-to-play">Learn to play</a>.</p>
        </div>
      </section>
      <section className="sandbox blk-sandbox">
        <h2>Sandbox</h2>
        <p>Put any cards anywhere on both sides, choose whose turn it is, then play it out. Good for checking how a card or ruling works.</p>
        <div className="acts">
          <button className="btn" onClick={() => onSandbox(sbDeckPicks())}>Open the sandbox</button>
          {sbSave ? <button className="ghost" onClick={() => onSandboxResume(sbDeckPicks())}>Resume sandbox match</button> : null}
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
              : <>Decks from your account and from the <a href="/cookierun">deck builder</a> show up here. </>}
            The simulator is new: a deck can be played when every card in it has been taught to the simulator.
          </p>
        </section>
        <div className="lobby-right">
          <section className="blk-cpu">
            <h2>Play the computer</h2>
            <div className="field-row">
              <span>CPU deck</span>
              <select className="pick" aria-label="CPU deck" value={theirs} onChange={(e) => setTheirs(e.target.value)}>
                <option value="random">Random starter deck</option>
                {rivals.length ? <option value="random-public">Random public deck</option> : null}
                <option value="random-any">Random, any deck</option>
                <optgroup label="Starter decks">{STARTERS.filter((st) => !st.error).map((st) => <option key={st.key} value={`starter:${st.key}`}>{st.name}</option>)}</optgroup>
                {rivals.length ? <optgroup label="Public decks">{rivals.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</optgroup> : null}
                {choices.some((c) => !c.error && !c.key.startsWith('starter:')) ? <optgroup label="Your decks">{choices.filter((c) => !c.error && !c.key.startsWith('starter:')).map((c) => <option key={c.key} value={`mine:${c.key}`}>{c.label}</option>)}</optgroup> : null}
              </select>
            </div>
            <div className="field-row">
              <span>Difficulty</span>
              <div className="seg small levels">
                {LEVELS.map((l) => <button key={l.id} className={level === l.id ? 'on' : ''} onClick={() => setLevel(l.id)}>{l.label}</button>)}
              </div>
            </div>
            <button className="btn start" onClick={go}>Start match</button>
            <p className="fine">The CPU follows the same rules you do. It never sees your hand, the HP cards or the order of either deck. On Hard and Expert it thinks ahead by playing each choice out, so it takes a moment longer.</p>
          </section>
          <OnlinePanel game="cookierun" deck={picked && !picked.error ? { ids: picked.ids, extra: picked.extra } : null} onRoom={onRoom} />
          <RankedPanel game="cookierun" active={tab === 'online'} deck={picked && !picked.error ? { ids: picked.ids, extra: picked.extra } : null} onRoom={(p) => onRoom(p as ShadowPayload)} />
        </div>
      </div>
      <RecentList game="cookierun" onWatch={onWatch} empty="Finished games show up here so you can watch them again or share them." />
      {reports ? (
        <section className="reports">
          <h2>Problem reports <small>{reports.filter((r) => !r.done).length} new</small></h2>
          {reports.filter((r) => older || !r.done).filter((r) => r.game === 'cookierun').map((r) => (
            <article key={r.id} className={r.done ? 'done' : ''}>
              <header><b>Report {r.id}</b><span>{new Date(r.createdAt).toLocaleString()}</span>{r.match.turn != null ? <span>Turn {r.match.turn}</span> : null}{r.done ? <span>Handled</span> : null}</header>
              <p>{r.note}</p>
              {r.match.waiting ? <p className="fine">The game was asking: {r.match.waiting.text}</p> : null}
              {r.match.lastLog?.length ? <details><summary>Last lines of the game log</summary><ol>{r.match.lastLog.map((l, i) => <li key={i}>{l}</li>)}</ol></details> : null}
              <div className="acts"><button className="btn" onClick={() => onReport(r)}>Open this match</button><button className="ghost" onClick={() => mark(r, !r.done)}>{r.done ? 'Mark as new again' : 'Mark as handled'}</button></div>
            </article>
          ))}
          {!reports.some((r) => !r.done) ? <p className="fine">No new reports.</p> : null}
          {reports.some((r) => r.done) ? <button className="ghost" onClick={() => setOlder(!older)}>{older ? 'Hide handled reports' : `Show handled reports (${reports.filter((r) => r.done).length})`}</button> : null}
        </section>
      ) : null}
      {/* Phones only: keeps Start match in reach without scrolling to the bottom (Jeff 2026-12-13). */}
      <div className="startbar">
        <span><small>Your deck</small><b>{picked.label}</b></span>
        <button className="btn start" onClick={go}>Start match</button>
      </div>
    </main>
  )
}

/** An online match, kept on the server: waiting for the other player, then the same table as against the computer. */
function Room({ first, onExit, onWatch, onLive }: { first: ShadowPayload; onExit: () => void; onWatch: (r: Loaded) => void; onLive: () => void }) {
  const ref = useRef<ShadowRemote<Match> | null>(null)
  if (!ref.current) ref.current = new ShadowRemote<Match>(first, crShadow, crRefresh)
  const r = ref.current
  const setupOf = (rp: NonNullable<ShadowPayload['replay']>) => {
    const [a, b] = rp.decks as { ids: string[]; extra: string[] }[]
    return { seed: rp.seed, decks: [a.ids, b.ids], extras: [a.extra, b.extra], names: rp.names, manualPay: [true, true], rps: true }
  }
  const room = useShadowRoom(r, 'cookierun', setupOf)
  const hook = useRef<{ changed: (() => void) | null }>({ changed: null })
  r.changed = () => hook.current.changed?.()
  useEffect(() => { if (r.status !== 'waiting') onLive() }, [r.status]) // eslint-disable-line react-hooks/exhaustive-deps
  if (r.status === 'waiting' || !r.m) return <WaitingRoom r={r} ranked={!!r.ranked} path="/cookierun/play" paused={room.paused} onLeave={() => void room.leave(onExit)} />
  const over = r.status === 'over'
  const save: Save = { v: SAVE_VERSION, setup: { seed: 0, decks: [[], []], names: r.names, rps: true }, answers: [], level: 'normal' }
  const watchIt = r.replay ? () => onWatch({ game: 'cookierun', when: Date.now(), winner: r.m!.s.winner, me: r.side, vs: r.names[(1 - r.side) as 0 | 1], setup: setupOf(r.replay!), answers: r.replay!.answers, level: 'online' }) : undefined
  return (
    <>
    {over ? <RankedResult result={r.ranked?.result} side={r.side} /> : null}
    <Table save={save} onSave={() => {}} record={false} onAgain={() => {}} onLeave={() => void room.leave(onExit)} onMenu={() => (over ? onExit() : void room.leave(onExit))}
      online={{ m: r.m, side: r.side, names: r.names, send: (i) => void room.act(i), steps: (l) => void room.steps(l), hook: hook.current, onWatch: watchIt,
        bar: <OnlineBar names={r.names} side={r.side} clock={room.clock} bubble={room.bubble} onEmote={room.emote} over={over} onLeave={() => void room.leave(onExit)} problem={room.problem} paused={room.paused} /> }} />
    </>
  )
}

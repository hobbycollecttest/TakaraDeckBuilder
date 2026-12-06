// CookieRun: Braverse simulator: lobby and table. The rules live in src/sim/cr.
import { useEffect, useMemo, useState } from 'react'
import { DEFS, isCookie } from '../../sim/cr/engine'
import { LEVELS, type Level } from '../../sim/cr/ai'
import Table, { type Save } from './Table'
import { STARTERS, expandDeck } from '../../sim/cr/decks'
import { authReady, currentAccount } from '../../auth'
import { listDecks, listPublicDecks, type CloudDeck, type PublicDeck } from '../../cloud'
import AccountChip from '../../AccountChip'
import { LangPicker } from '../../LangPicker'
import { GamesBar, SiteMenu, store } from '../../game'

const SAVE_VERSION = 2
const SAVE_KEY = 'cookierun.play'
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
  const keep = (s: Save | null) => { store.set(SAVE_KEY, s); setSave(s) }
  const start = (mine: string[], theirs: string[], level: Level, extra: string[] = [], cpuExtra: string[] = []) => {
    keep({ v: SAVE_VERSION, setup: { seed: Math.floor(Math.random() * 2 ** 31), decks: [mine, theirs], extras: [extra, cpuExtra], names: ['You', 'CPU'], manualPay: [true, false] }, answers: [], level })
    setMatchId((n) => n + 1)
    setPlaying(true)
  }
  const inMatch = playing && !!save
  return (
    <div className={`app play cr ${inMatch ? 'in-match' : ''}`}>
      {inMatch ? null : <GamesBar current="cookierun" />}
      <header className="top">
        <a className="brand" href="/cookierun">
          <span className="brand-game">CookieRun: Braverse</span>
          <span className="brand-tool">Play</span>
        </a>
        <LangPicker />
        {inMatch ? <button className="signin" onClick={() => setPlaying(false)}>Menu</button> : <AccountChip />}
      </header>
      {inMatch ? null : <SiteMenu game="cookierun" current="/cookierun/play" />}
      {inMatch ? (
        <Table key={matchId} save={save!} onSave={keep} onAgain={() => start(save!.setup.decks[0], save!.setup.decks[1], save!.level, save!.setup.extras?.[0], save!.setup.extras?.[1])} onMenu={() => { keep(null); setPlaying(false) }} onLeave={() => setPlaying(false)} />
      ) : (
        <Lobby save={save} onResume={() => setPlaying(true)} onStart={start} />
      )}
    </div>
  )
}

function Lobby({ save, onResume, onStart }: { save: Save | null; onResume: () => void; onStart: (mine: string[], theirs: string[], level: Level, extra: string[], cpuExtra: string[]) => void }) {
  const [account, setAccount] = useState<CloudDeck[]>([])
  const [signedIn, setSignedIn] = useState<boolean | null>(null)
  useEffect(() => {
    if (!authReady) return
    let live = true
    currentAccount().then((a) => {
      if (!live) return
      setSignedIn(!!a)
      if (a) listDecks('cookierun').then((r) => { if (live) setAccount(r.decks) }).catch(() => {})
    }).catch(() => {})
    return () => { live = false }
  }, [])
  const choices = useMemo(() => deckChoices(account), [account])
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
    const cpu = rivals.find((r) => r.key === theirs) || ok.find((st) => `starter:${st.key}` === theirs) || ok[Math.floor(Math.random() * ok.length)]
    onStart(picked.ids, cpu.ids, level, picked.extra, cpu.extra)
  }
  return (
    <main className="lobby" data-lob="2" data-tab="cpu">
      <h1>Play CookieRun: Braverse</h1>
      {save ? (
        <div className="resume">
          <span>You have a match in progress.</span>
          <button className="btn" onClick={onResume}>Resume match</button>
        </div>
      ) : null}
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
                <optgroup label="Starter decks">{STARTERS.filter((st) => !st.error).map((st) => <option key={st.key} value={`starter:${st.key}`}>{st.name}</option>)}</optgroup>
                {rivals.length ? <optgroup label="Public decks">{rivals.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</optgroup> : null}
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
        </div>
      </div>
    </main>
  )
}

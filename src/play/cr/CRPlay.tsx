// CookieRun: Braverse simulator: lobby and table. The rules live in src/sim/cr.
import { useEffect, useMemo, useRef, useState } from 'react'
import { DEFS, Match, isCookie, type Cookie, type Opt, type Setup, type Side } from '../../sim/cr/engine'
import { cpuChoice, LEVELS, type Level } from '../../sim/cr/ai'
import { PRACTICE, expandDeck } from '../../sim/cr/decks'
import { authReady, currentAccount } from '../../auth'
import { listDecks, type CloudDeck } from '../../cloud'
import AccountChip from '../../AccountChip'
import { LangPicker } from '../../LangPicker'
import { GamesBar, SiteMenu, store } from '../../game'

type Save = { v: number; setup: Setup; answers: number[]; level: Level }
const SAVE_VERSION = 1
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
  for (const p of PRACTICE) out.push({ key: `practice:${p.color}`, label: p.name, note: '', ids: p.ids, extra: [], error: '' })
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
  const start = (mine: string[], theirs: string[], level: Level, extra: string[] = []) => {
    keep({ v: SAVE_VERSION, setup: { seed: Math.floor(Math.random() * 2 ** 31), decks: [mine, theirs], extras: [extra, []], names: ['You', 'CPU'] }, answers: [], level })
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
        <Table key={matchId} save={save!} onSave={keep} onAgain={() => start(save!.setup.decks[0], save!.setup.decks[1], save!.level, save!.setup.extras?.[0])} onMenu={() => { keep(null); setPlaying(false) }} />
      ) : (
        <Lobby save={save} onResume={() => setPlaying(true)} onStart={start} />
      )}
    </div>
  )
}

function Lobby({ save, onResume, onStart }: { save: Save | null; onResume: () => void; onStart: (mine: string[], theirs: string[], level: Level, extra: string[]) => void }) {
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
  const [mine, setMine] = useState(() => store.get('cookierun.play.deck', ''))
  const [theirs, setTheirs] = useState('random')
  const [level, setLevel] = useState<Level>(() => store.get<Level>('cookierun.play.level', 'normal'))
  const picked = choices.find((c) => c.key === mine && !c.error) || choices.find((c) => !c.error)!
  const go = () => {
    store.set('cookierun.play.deck', picked.key)
    store.set('cookierun.play.level', level)
    const cpu = PRACTICE.find((p) => p.color === theirs) || PRACTICE[Math.floor(Math.random() * PRACTICE.length)]
    onStart(picked.ids, cpu.ids, level, picked.extra)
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
                <option value="random">Random color</option>
                {PRACTICE.map((p) => <option key={p.color} value={p.color}>{p.color}</option>)}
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

function CardFace({ id, className = '', onClick, onZoom, title }: { id: string; className?: string; onClick?: () => void; onZoom: (id: string | null) => void; title?: string }) {
  return <img className={`crd ${className}`} src={pic(id)} alt={DEFS.get(id)?.name || ''} title={title} draggable={false} loading="lazy" onClick={onClick} onMouseEnter={() => onZoom(id)} onMouseLeave={() => onZoom(null)} />
}

function Table({ save, onSave, onAgain, onMenu }: { save: Save; onSave: (s: Save) => void; onAgain: () => void; onMenu: () => void }) {
  const m = useMemo(() => Match.replay(save.setup, save.answers), []) // eslint-disable-line react-hooks/exhaustive-deps
  const [, setTick] = useState(0)
  const [zoom, setZoom] = useState<string | null>(null)
  const [pickedCookie, setPickedCookie] = useState<number | null>(null)
  const logRef = useRef<HTMLOListElement>(null)
  const me: Side = 0
  const act = (i: number) => {
    m.answer(i)
    setPickedCookie(null)
    onSave({ ...save, answers: [...m.answers] })
    setTick((n) => n + 1)
  }
  const req = m.req
  // The computer takes its turn after a short pause so each move can be followed.
  useEffect(() => {
    if (!req || req.p === me) return
    const t = setTimeout(() => act(cpuChoice(m, save.level)), req.opts.length <= 1 ? 250 : 700)
    return () => clearTimeout(t)
  })
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight }) })

  const mine = req && req.p === me ? req : null
  const optFor = (uid: number, kinds?: string[]) => (mine ? mine.opts.findIndex((o) => o.uid === uid && (!kinds || kinds.includes(o.t))) : -1)
  const id = (uid: number) => m.s.cards[uid]
  const P = m.P(me)
  const O = m.P(1)
  const targetIdx = (uid: number) => {
    if (!mine) return -1
    if (mine.kind === 'target') return optFor(uid)
    if (mine.kind === 'main' && pickedCookie != null) return -1
    return -1
  }

  const cookieView = (c: Cookie | null, side: Side, key: number) => {
    if (!c) return <div key={key} className="slot empty"><span>Cookie</span></div>
    const d = DEFS.get(id(c.uid))!
    const ti = targetIdx(c.uid)
    const ownActs = mine?.kind === 'main' && side === me ? mine.opts.map((o, i) => ({ o, i })).filter(({ o }) => o.uid === c.uid && (o.t === 'attack' || o.t === 'skill')) : []
    const block = mine?.kind === 'trap' ? optFor(c.uid, ['block']) : -1
    const hot = ti >= 0 || ownActs.length > 0 || block >= 0
    const fighting = m.fight && (m.fight.att === c.uid || m.fight.target === c.uid)
    return (
      <div key={key} className={`slot ${c.rested ? 'rested' : ''} ${hot ? 'hot' : ''} ${pickedCookie === c.uid ? 'sel' : ''} ${fighting ? 'fighting' : ''}`}>
        <div className="hpstack" aria-hidden="true">{c.hp.map((_, i) => <i key={i} />)}</div>
        <CardFace id={id(c.uid)} onZoom={setZoom} onClick={() => { if (ti >= 0) act(ti); else if (block >= 0) act(block); else if (ownActs.length) setPickedCookie(pickedCookie === c.uid ? null : c.uid) }} />
        <b className="hp" title="HP cards left">{c.hp.length}<small>HP</small></b>
        <b className="lv" style={{ background: HEX[d.color] || '#555' }}>LV.{d.lv}</b>
        {c.rested ? <span className="tag">Rested</span> : null}
        {c.equip ? <span className="tag eq" title={DEFS.get(id(c.equip.uid))?.text}>Equipped: {DEFS.get(id(c.equip.uid))?.name}</span> : null}
      </div>
    )
  }
  const sideView = (p: Side) => {
    const S = m.P(p)
    const lv = m.breakLv(p)
    return (
      <div className={`half ${p === me ? 'mine' : 'theirs'}`}>
        <div className="row info">
          <div className="brk" title="Break area: at LV.10 this player loses">
            <b className={lv >= 7 ? 'danger' : ''}>{lv}<small>/10</small></b>
            <span>Break area</span>
            <div className="minis">{S.brk.map((u, i) => <CardFace key={i} id={id(u)} className="mini" onZoom={setZoom} />)}</div>
          </div>
          <div className="sup" title="Support area: pays for attacks and cards">
            <span>Support {S.support.filter((x) => !x.rested).length}/{S.support.length}</span>
            <div className="minis">{S.support.map((x, i) => <CardFace key={i} id={id(x.uid)} className={`mini ${x.rested ? 'used' : ''}`} onZoom={setZoom} />)}</div>
          </div>
          <div className="piles">
            <span><b>{S.deck.length}</b> Deck</span>
            <span><b>{S.trash.length}</b> Trash</span>
            <span><b>{S.hand.length}</b> Hand</span>
            {S.extra.length ? <span><b>{S.extra.length}</b> Extra</span> : null}
          </div>
        </div>
        <div className="row fieldrow">
          {S.battle.map((c, i) => cookieView(c, p, i))}
          <div className={`slot stage ${S.stage ? (S.stage.rested ? 'rested' : '') : 'empty'}`}>
            {S.stage ? <CardFace id={id(S.stage.uid)} onZoom={setZoom} /> : <span>Stage</span>}
          </div>
        </div>
      </div>
    )
  }

  // What to show in the "your move" box.
  const cardKinds = ['support', 'start', 'replace', 'discard', 'target']
  const buttons: { o: Opt; i: number }[] = !mine ? [] : mine.opts.map((o, i) => ({ o, i })).filter(({ o }) => {
    if (cardKinds.includes(mine.kind)) return o.uid == null
    if (mine.kind === 'main') return o.t === 'end' || o.t === 'extra' || o.t === 'awaken' || o.t === 'brkPlay' || o.t === 'brkSwap' || ((o.t === 'attack' || o.t === 'skill') && (pickedCookie == null ? m.find(o.uid!) == null : o.uid === pickedCookie))
    if (mine.kind === 'trap') return o.t !== 'block'
    return true
  })
  const hint = !mine ? '' : cardKinds.includes(mine.kind) ? 'Click a glowing card.' : mine.kind === 'main' ? (pickedCookie != null ? 'Choose what this Cookie does.' : 'Click a glowing card in your hand to play it, or a glowing Cookie to attack.') : ''
  const over = m.s.phase === 'over'
  return (
    <main className="table cr-table" data-board="3">
      <aside className="cr-side">
        <div className="zoom">{zoom ? <><img src={pic(zoom)} alt="" /><p>{DEFS.get(zoom)?.text}</p></> : <p className="fine">Point at a card to read it.</p>}</div>
        <ol className="cr-log" ref={logRef}>{m.log.slice(-60).map((l, i) => <li key={i} className={/^Turn \d+/.test(l.text) ? 'turn' : ''}>{l.text}</li>)}</ol>
      </aside>
      <div className="cr-center">
        <div className="mat">
          <div className="opp-hand" aria-label="CPU hand">{O.hand.map((_, i) => <i key={i} />)}</div>
          {sideView(1)}
          <div className="midline"><span>Turn {m.s.turn}</span><span>{over ? 'Match over' : m.s.active === me ? 'Your turn' : "CPU's turn"}</span></div>
          {sideView(0)}
        </div>
        <div className="hand" aria-label="Your hand">
          {P.hand.map((u) => {
            const i = mine && (cardKinds.includes(mine.kind) || mine.kind === 'main' || mine.kind === 'trap') ? optFor(u) : -1
            return <CardFace key={u} id={id(u)} className={i >= 0 ? 'hot' : ''} onZoom={setZoom} onClick={() => { if (i >= 0) act(i) }} />
          })}
        </div>
      </div>
      <aside className="cr-move">
        {over ? (
          <div className="ask">
            <h2>{m.s.winner === me ? 'You win!' : 'CPU wins'}</h2>
            <p>{m.s.reason}</p>
            <button className="btn" onClick={onAgain}>Play again</button>
            <button className="btn ghost" onClick={onMenu}>Back to menu</button>
          </div>
        ) : mine ? (
          <div className="ask">
            <h2>Your move</h2>
            <p>{mine.text}</p>
            {mine.show && (mine.kind === 'flip' || mine.kind === 'optional') ? <div className="shown">{mine.show.map((u) => <CardFace key={u} id={id(u)} onZoom={setZoom} />)}</div> : null}
            {hint ? <p className="fine">{hint}</p> : null}
            <div className="acts">
              {buttons.map(({ o, i }) => <button key={i} className={`btn ${o.t === 'end' || o.t === 'none' || o.t === 'no' ? 'ghost' : ''}`} onClick={() => act(i)}>{o.t === 'attack' ? attackLabel(m, o) : o.t === 'skill' ? skillLabel(m, o) : o.label}</button>)}
              {pickedCookie != null ? <button className="btn ghost" onClick={() => setPickedCookie(null)}>Back</button> : null}
            </div>
          </div>
        ) : (
          <div className="ask waiting"><h2>CPU is thinking</h2><p className="fine">Watch the log on the left to follow its moves.</p></div>
        )}
      </aside>
    </main>
  )
}

function attackLabel(m: Match, o: Opt) {
  const at = m.rl(o.uid!).attacks[o.a!]
  return `${at.name || 'Attack'}: ${m.damage(o.uid!, o.a!, o.target!)} damage to ${m.name(o.target!)}`
}
function skillLabel(m: Match, o: Opt) {
  return `Skill: ${m.rl(o.uid!).skills[o.a!].text.replace(/^(\[[^\]]+\]\s*)+/, '')}`
}

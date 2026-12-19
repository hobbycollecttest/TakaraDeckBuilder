// MARVEL HERO RUSH table. The same match format as the other games (match bar, board, card reader and log on the
// right, the action bar along the bottom), laid out like the Battle Zones of the game: Front with a Wing on each side
// and the Back behind it, BASE behind that, and the Rush Points each player has placed on their Timeline.
// Every choice is made by tapping a glowing card or one of the buttons in the action bar.
import { saveMatch, type Loaded } from '../replays'
import { reportExpert } from '../../stats'
import { useShareReplay } from '../RecentList'
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { DEFS, MHR, PHASE_LABEL, SLOT_NAME, rules, type Ev, type Opt, type Setup, type Side, type Slot, type View } from '../../sim/mhr/engine'
import { cpuChoice, type Level } from '../../sim/mhr/ai'
import { cpuAsync } from '../../sim/cpu-async'
import { PIC_HOST } from '../../games/marvel'
import { store } from '../../game'
import { LangMenu } from '../../LangPicker'
import { play, setSound, unlockSound } from '../sound'
import { useGlide } from '../motion'
import { MatchMenu, ReplayDock, takeUndoMark, turnStarts, undoMark, useLogNames, useNumberKeys, type MenuActs } from '../board-kit'
import { RpsPick, RpsResult, RpsRound, lastRound, rpsBanner } from '../Rps'
import type { SbBoard } from '../../sim/sandbox'

export type Save = { v: number; setup: Setup; answers: number[]; level: Level; /** Sandbox match (Jeff 2026-12-15); `both`: one person plays both sides. */ sb?: { both: boolean } }
export const pic = (id: string) => `${PIC_HOST}${DEFS.get(id)?.pic}.webp`
const BACK = '/logos/marvel.webp'

// How long each kind of event stays on screen at normal speed, in milliseconds.
const PACE: Record<string, number> = { turn: 1300, phase: 900, draw: 380, set: 520, call: 760, move: 520, retreat: 600, prune: 700, attack: 900, block: 1000, fight: 1150, point: 1250, effect: 900, victory: 2200, note: 420 }
const SOUND: Record<string, string> = { turn: 'drum', phase: 'line', draw: 'draw', set: 'down', call: 'summon', move: 'click', retreat: 'destroy', prune: 'destroy', attack: 'clash', block: 'block', fight: 'damage', point: 'charge', effect: 'trigger' }
const STEPS: [string, string][] = [['start', 'Start'], ['action', 'Action'], ['battle', 'Battle'], ['counter', 'Counter'], ['end', 'End']]
// The engine writes every line about a player in the third person ("CPU draws 2 cards"). For you it reads better as
// "You draw 2 cards" and "Your deck", so the table fixes the verb right after "You".
const VERB: Record<string, string> = { has: 'have', goes: 'go', does: 'do', is: 'are', was: 'were' }
export const youText = (t: string) =>
  t.replace(/\bYou's\b/g, 'Your').replace(/\bYou ([a-z]+)\b/g, (_, v: string) => 'You ' + (VERB[v] ?? (/(ss|sh|ch|x)es$/.test(v) ? v.slice(0, -2) : /[^s]s$/.test(v) ? v.slice(0, -1) : v)))
    .replace(/\bYou keep their hand/g, 'You keep your hand')
const fresh = (setup: Setup, answers: number[]) => {
  const m = MHR.replay(setup, answers)
  m.record = true
  m.events = []
  return m
}

/** A card's text, with the lines the simulator does not carry out yet marked. */
function CardText({ id }: { id: string }) {
  const d = DEFS.get(id)
  if (!d) return null
  const r = rules(id)
  const lines = d.text ? d.text.split('\n').filter((l) => l.trim()) : []
  const off = new Set(r.lines.filter((l) => !l.ok).map((l) => l.text.trim()))
  return (
    <div className="mh-text">
      {r.kws.length ? <p className="mh-kws">{r.kws.map((k) => <span key={k}>{k}</span>)}</p> : null}
      {lines.map((l, i) => {
        const manual = [...off].some((o) => o && (l.includes(o) || o.includes(l.trim())))
        return <p key={i} className={manual ? 'manual' : ''}>{l}{manual ? <em>Not automated yet</em> : null}</p>
      })}
      {!lines.length ? <p className="mute">No card text.</p> : null}
    </div>
  )
}
const facts = (id: string) => {
  const d = DEFS.get(id)
  return d ? `${d.color} · Lv${d.lv} · Power ${d.power} · R${d.r}${d.trait ? ` · ${d.trait}` : ''}` : ''
}

type TableProps = {
  m: MHR; me: Side; version?: number; onAct: (i: number) => void; cpu?: Level; waitText: string; after: ReactNode
  spectate?: boolean; autoPick?: () => number | null; menu?: MenuActs; onUndo?: () => void; dock?: ReactNode; extra?: ReactNode
  /** Sandbox (Jeff 2026-12-15): one person plays both sides, so the table turns to whoever decides next; `peek` lets the other hand be shown. */
  hotseat?: boolean; peek?: boolean
  /** Online (Jeff 2026-12-19): several answers in a row go to the server together, as card steps. */
  onSteps?: (steps: { t: string; uid?: number }[]) => void
}

/** A match against the computer, kept in the browser after every choice. */
export function MatchTable({ save, onSave, onAgain, onMenu, onLeave, record, onWatch, onEdit }: {
  save: Save; onSave: (s: Save) => void; onAgain: () => void; onMenu: () => void; onLeave: () => void; record?: boolean; onWatch?: () => void
  /** Sandbox: open the board as it stands now in the sandbox editor. */
  onEdit?: (b: SbBoard) => void
}) {
  const sb = !!save.sb
  const both = !!save.sb?.both
  const [m, setM] = useState(() => fresh(save.setup, save.answers))
  const [nudge, setNudge] = useState(0)
  const send = (i: number) => {
    m.answer(i)
    onSave({ ...save, answers: [...m.answers] })
  }
  // A finished game is kept once, so it can be watched again and studied.
  const kept = useRef(false)
  const { share: shareIt, label: shareLabel } = useShareReplay({ game: 'marvel', when: 0, winner: m.s.winner, me: 0, vs: '', setup: save.setup, answers: m.answers })
  useEffect(() => {
    if (!record || kept.current || m.s.phase !== 'over' || m.s.winner == null) return
    kept.current = true
    // Kept in Recent matches with its own link (Jeff 2026-12-16).
    void saveMatch({ game: 'marvel', setup: save.setup, answers: [...m.answers], when: Date.now(), winner: m.s.winner, me: 0, vs: `CPU (${save.level})`, level: save.level })
    // Matches against the Expert computer count toward deck stats and Matchups.
    if (save.level === 'expert' && !sb) reportExpert('marvel', save.setup, [...m.answers])
  })
  // Undo, as on the other boards: back to your previous decision. The match is played again up to that point.
  const undo = () => {
    const probe = new MHR(save.setup)
    let back = -1
    m.answers.forEach((a, k) => {
      if (probe.req && (both || probe.req.p === 0) && !probe.req.many?.at) back = k
      probe.answer(a)
    })
    if (back < 0) return
    goBack(back)
  }
  const goBack = (back: number) => {
    undoMark.quiet = true
    const n = fresh(save.setup, m.answers.slice(0, back))
    setM(n)
    setNudge((x) => x + 1)
    onSave({ ...save, answers: [...n.answers] })
  }
  const menu: MenuActs = {
    onAgain, onLeave, onQuit: onMenu,
    sandbox: sb ? { onEdit: onEdit && (() => onEdit(m.board())), onRestart: () => goBack(0) } : undefined,
    report: () => ({ game: 'marvel', match: { setup: save.setup, answers: [...m.answers], level: save.level, turn: m.s.turnNo, waiting: m.req ? { kind: m.req.kind, text: m.req.text } : null, lastLog: m.log.slice(-12).map((l) => l.text) } }),
  }
  return (
    <Table key={nudge} m={m} me={0} onAct={send} cpu={both ? undefined : save.level} waitText="The CPU is thinking…" menu={menu} onUndo={undo} hotseat={both} peek={sb}
      after={sb ? <><button className="btn" onClick={() => goBack(0)}>Play this setup again</button>{onEdit ? <button className="ghost" onClick={() => onEdit(m.board())}>Edit the board from here</button> : null}<button className="ghost" onClick={onMenu}>Close the sandbox match</button></> : <><button className="btn" onClick={onAgain}>Play again</button>{onWatch ? <button className="ghost" onClick={onWatch}>Watch replay</button> : null}{record ? <button className="ghost" onClick={() => void shareIt()}>{shareLabel}</button> : null}<button className="ghost" onClick={onMenu}>Back to menu</button></>} />
  )
}

/** Watching a finished match back, one recorded choice at a time, with the same controls as the other games. */
export function ReplayTable({ save, full, onExit }: { save: Save; full?: Loaded | null; onExit: () => void }) {
  const { share, label } = useShareReplay(full ?? { game: 'marvel', when: 0, winner: null, me: 0, vs: '', setup: save.setup, answers: save.answers })
  const total = save.answers.length
  const starts = useMemo(() => {
    const probe = new MHR(save.setup)
    const at: number[] = []
    for (const a of save.answers) { at.push(probe.s.turnNo); probe.answer(a) }
    return turnStarts(at)
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const [jump, setJump] = useState({ at: 0, n: 0 })
  const ref = useRef<{ m: MHR; n: number } | null>(null)
  const next = useRef(0)
  if (!ref.current || ref.current.n !== jump.n) {
    ref.current = { m: fresh(save.setup, save.answers.slice(0, jump.at)), n: jump.n }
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
    return save.answers[next.current++]
  }
  const go = (k: number) => { setPaused(true); setPos(k); setJump((j) => ({ at: Math.max(0, Math.min(total, k)), n: j.n + 1 })) }
  return (
    <Table key={jump.n} m={m} me={0} version={nudge} spectate autoPick={pick}
      onAct={(i) => { m.answer(i); setPos(next.current) }}
      waitText={paused ? 'Replay paused.' : next.current >= total ? 'End of the recording.' : 'Replay'}
      dock={<ReplayDock pos={pos} total={total} starts={starts} unit="turn" playing={!paused && pos < total}
        onPlay={() => { if (pos >= total) { go(0); setPaused(false) } else { setPaused(!paused); setNudge((n) => n + 1) } }}
        onGo={go} onStep={() => { once.current = true; setNudge((n) => n + 1) }} />}
      extra={<button className="ctl" onClick={() => void share()}>{label === 'Copy replay link' ? 'Share replay' : label}</button>}
      after={<><button className="btn" onClick={onExit}>Close replay</button><button className="ghost" onClick={() => void share()}>{label}</button></>} />
  )
}

/** Which card an option is about, when that card can be tapped. */
const cardOf = (o: Opt) => (o.uid != null && ['call', 'move', 'acti', 'card', 'ccall', 'block', 'atk', 'air'].includes(o.t) ? o.uid : null)

export function Table({ m, me: seat0, version = 0, onAct, cpu, waitText, after, spectate, autoPick, menu, onUndo, dock, extra, hotseat, peek, onSteps }: TableProps) {
  const [seat, setSeat] = useState<Side>(() => (hotseat && m.req ? m.req.p : seat0))
  const me: Side = hotseat ? seat : seat0
  const foe = (1 - me) as Side
  const [tick, setTick] = useState(0)
  const [cursor, setCursor] = useState(0)
  const [speed, setSpeed] = useState(() => store.get('marvel.speed', 1))
  const [sound, setSoundOn] = useState(() => store.get('marvel.sound', true))
  const [sel, setSel] = useState<number | null>(null)
  const [look, setLook] = useState<string | null>(null)
  const [zoom, setZoom] = useState(false)
  const [pile, setPile] = useState<{ title: string; uids: number[] } | null>(null)
  const [marked, setMarked] = useState<number[]>([])
  const [logOpen, setLogOpen] = useState(false)
  const [intro, setIntro] = useState(() => !takeUndoMark() && !peek && m.answers.length === 0 && !spectate)
  const [resultOpen, setResultOpen] = useState(true)
  const [openHand, setOpenHand] = useState(true)
  const tableRef = useRef<HTMLElement>(null)
  const logRef = useRef<HTMLOListElement>(null)
  const spd = speed * 0.6

  const ev: Ev | null = cursor < m.events.length ? m.events[cursor] : null
  const playing = !!ev
  const v: View = useMemo(() => ev?.view ?? m.view(), [ev, tick, version]) // eslint-disable-line react-hooks/exhaustive-deps
  const req = m.req
  const mine = !spectate && !playing && !intro && req && req.p === me ? req : null
  const over = !playing && m.s.phase === 'over'
  const handOpen = (!!spectate || !!peek) && openHand
  useEffect(() => { if (hotseat && !playing && m.req && m.req.p !== seat) setSeat(m.req.p) })

  useGlide(tableRef, v, spd)
  useEffect(() => { store.set('marvel.speed', speed) }, [speed])
  useEffect(() => { store.set('marvel.sound', sound); setSound(sound) }, [sound])
  useEffect(() => {
    if (!intro) return
    play('drum')
    const t = setTimeout(() => setIntro(false), 2200)
    return () => clearTimeout(t)
  }, [intro])

  const act = (i: number) => {
    unlockSound()
    onAct(i)
    setSel(null)
    setTick((n) => n + 1)
  }
  /** Several answers in a row (putting back cards in the opening hand). Each step reads the question as it stands. */
  const actMany = (steps: (() => number)[]) => {
    for (const step of steps) {
      const i = step()
      if (i < 0) break
      onAct(i)
    }
    setMarked([])
    setSel(null)
    setTick((n) => n + 1)
  }
  const skip = () => setCursor(m.events.length)

  // Play back what just happened, one event at a time.
  useEffect(() => {
    if (!ev || intro) return
    const s = ev.t === 'victory' ? (ev.p === me ? 'win' : 'lose') : SOUND[ev.t]
    if (s) play(s)
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const base = PACE[ev.t] ?? PACE.note
    const t = setTimeout(() => setCursor((c) => c + 1), calm ? Math.min(base, 260) : base / spd)
    return () => clearTimeout(t)
  }, [cursor, ev, speed, intro]) // eslint-disable-line react-hooks/exhaustive-deps
  // Watching back: once the table has caught up, the next recorded choice is played.
  useEffect(() => {
    if (playing || intro || !autoPick || !m.req) return
    const t = setTimeout(() => {
      const i = autoPick()
      if (i == null) return
      onAct(i)
      setTick((n) => n + 1)
    }, 380 / spd)
    return () => clearTimeout(t)
  }, [tick, playing, speed, intro, version]) // eslint-disable-line react-hooks/exhaustive-deps
  // Once the table has caught up, the computer makes its next choice. Expert thinks in a background worker.
  useEffect(() => {
    if (playing || intro || !cpu || !m.req || m.req.p !== foe) return
    let gone = false
    const t = setTimeout(() => {
      void cpuAsync('mhr', m, cpu, () => cpuChoice(m, cpu)).then((c) => { if (!gone) act(c) })
    }, (m.req.opts.length <= 1 ? 150 : 520) / spd)
    return () => { gone = true; clearTimeout(t) }
  }, [tick, playing, speed, intro]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const el = logRef.current; if (el) el.scrollTop = el.scrollHeight }, [cursor, tick])
  useNumberKeys(tableRef, () => {
    const esc = [...(tableRef.current?.querySelectorAll<HTMLElement>('[data-esc]') ?? [])].pop()
    if (esc) esc.click()
    else { setZoom(false); setPile(null); setLogOpen(false); setSel(null) }
  })

  const id = (uid: number) => m.s.cards[uid]
  const nameOf = (uid: number) => DEFS.get(id(uid))?.name || ''
  const opts = mine ? mine.opts.map((o, i) => ({ ...o, i })) : []
  const optsOf = (uid: number) => opts.filter((o) => cardOf(o) === uid)
  const isMain = mine?.kind === 'main' || mine?.kind === 'counter'
  const tappable = (uid: number) => optsOf(uid).length > 0
  // Cards a choice is about that are not on the board or in your hand (RETREAT, the top of the deck) go in a tray.
  const onTable = (uid: number) => v.ps[me].hand.includes(uid) || v.ps.some((P) => P.base.includes(uid) || Object.values(P.zone).includes(uid))
  const tray = mine ? [...new Set(opts.map(cardOf).filter((u): u is number => u != null && !onTable(u)))] : []
  const chosen = sel != null && tappable(sel) ? sel : null
  const chosenOpts = chosen != null ? optsOf(chosen) : []
  // A pick of several, chosen all at once and then confirmed. Not in the step-by-step lessons.
  const group = mine?.many && mine.kind !== 'mulligan' ? mine.many : null
  const confirmPicks = () => {
    const r0 = m.req
    if (!r0?.many) return
    const start = r0.many.at
    if (onSteps) { onSteps([...marked.map((uid) => ({ t: 'card', uid })), { t: 'no' }]); setMarked([]); setSel(null); return }
    const steps = [...marked, null].map((u, k) => () => {
      const r = m.req
      if (!r || !r.many || r.p !== r0.p || r.kind !== r0.kind || r.many.at !== start + k) return -1
      return u != null ? r.opts.findIndex((o) => o.t === 'card' && o.uid === u) : r.opts.findIndex((o) => o.t === 'no')
    })
    actMany(steps)
  }
  const spotOpts = opts.filter((o) => o.t === 'spot' || o.t === 'weak')
  const bigOpt = opts.find((o) => ['end', 'pass', 'done'].includes(o.t) && mine?.kind !== 'mulligan')
  const plain = opts.filter((o) => cardOf(o) == null && o !== bigOpt)
  const show = (uid: number) => setLook(id(uid))
  const tap = (uid: number) => {
    unlockSound()
    show(uid)
    const os = optsOf(uid)
    if (!os.length) { if (window.innerWidth < 1000) setZoom(true); return }
    play('click')
    // A pick of several: tapping ticks or unticks the card; the player confirms once they have them all (Jeff, 2026-12-16).
    if (group && os.some((o) => o.t === 'card')) {
      setMarked((l) => (l.includes(uid) ? l.filter((x) => x !== uid) : l.length < group.n - group.at ? [...l, uid] : l))
      return
    }
    // One clear choice for this card is made straight away; a card with several (or one in your turn's menu) opens its buttons.
    if (os.length === 1 && !isMain) { act(os[0].i); return }
    setSel(uid)
  }
  const spotTap = (side: Side, slot: Slot | 'base') => {
    const o = spotOpts.find((x) => x.slot === slot && (x.t === 'spot' ? side === me : side === foe))
    if (o) act(o.i)
  }
  const logNames = useLogNames(m.s.cards, (cid) => DEFS.get(cid)?.name, (cid, open) => { setLook(cid); if (open && window.innerWidth < 1000) setZoom(true) })

  const logText = (t: string) => logNames(youText(t))

  /** One character on the table: its card, Power and Lv, and a glow when it can be chosen. */
  const card = (uid: number, side: Side, cls = '') => {
    const down = v.down[uid]
    // A face-down set card stays hidden from the other player; its owner can still see what it is.
    const hidden = down && side !== me && !(peek && handOpen)
    const pw = v.pw[uid]
    const lit = tappable(uid)
    const fx = ev && ev.uid === uid ? `fx-${ev.t}` : ''
    const inFight = v.fight && (v.fight.att === uid || v.fight.target === uid)
    return (
      <button key={uid} data-uid={uid} data-side={side} className={`mh-card ${cls} ${down ? 'down' : ''} ${lit ? 'can' : ''} ${chosen === uid || (group && marked.includes(uid)) ? 'sel' : ''} ${inFight ? 'fighting' : ''} ${fx}`}
        onClick={(e) => { e.stopPropagation(); if (hidden && !lit) return; tap(uid) }} onMouseEnter={() => { if (!hidden) show(uid) }}>
        {hidden ? <span className="mh-back"><img src={BACK} alt="Face-down set card" /></span> : <img src={pic(id(uid))} alt={nameOf(uid)} draggable={false} loading="lazy" />}
        {!down && pw != null ? <span className="mh-pw">{pw}</span> : null}
        {!down && pw != null ? <span className="mh-lv">Lv{m.lv(uid)}</span> : null}
        {down && side === me ? <span className="mh-tag">Set</span> : null}
      </button>
    )
  }
  const zone = (side: Side, slot: Slot) => {
    const uid = v.ps[side].zone[slot]
    const target = spotOpts.some((o) => o.slot === slot && (o.t === 'spot' ? side === me : side === foe))
    const attacked = v.fight && v.fight.slot === slot && side !== m.own(v.fight.att)
    return (
      <div key={slot} className={`mh-zone z-${slot} ${uid == null ? 'empty' : ''} ${target ? 'target' : ''} ${attacked ? 'attacked' : ''}`} onClick={() => spotTap(side, slot)} role={target ? 'button' : undefined}>
        <span className="mh-zlabel">{SLOT_NAME[slot]}</span>
        {uid != null ? card(uid, side) : target ? <span className="mh-drop">{side === me ? 'Place here' : 'Attack the weakness'}</span> : null}
      </div>
    )
  }
  /** One player's half: Battle Zones nearest the middle, BASE behind them, then the piles and the Rush Points. */
  const half = (side: Side) => {
    const P = v.ps[side]
    const baseTarget = side === me && spotOpts.some((o) => o.t === 'spot' && o.slot === 'base')
    const isMe = side === me
    return (
      <section className={`mh-half ${isMe ? 'mine' : 'theirs'} ${v.turn === side && v.phase !== 'setup' && v.phase !== 'over' ? 'active' : ''}`}>
        <div className="mh-battle">
          <div className="mh-row front-row">{zone(side, 'wing1')}{zone(side, 'front')}{zone(side, 'wing2')}</div>
          <div className="mh-row back-row">{zone(side, 'back')}</div>
        </div>
        <div className="mh-lower">
          <div className={`mh-base ${baseTarget ? 'target' : ''}`} onClick={() => spotTap(side, 'base')}>
            <span className="mh-zlabel">BASE {P.base.length}/6</span>
            <div className="mh-baserow">{P.base.map((u) => card(u, side, 'small'))}{baseTarget ? <span className="mh-drop">Place in BASE</span> : null}</div>
          </div>
          <div className="mh-piles">
            <div className="mh-pile" title="Deck"><i className="mh-cb" data-deck={side} /><small>Deck</small><b>{P.deck.length}</b></div>
            <button className="mh-pile" onClick={() => setPile({ title: `${m.nm(side)}: RETREAT`, uids: [...P.retreat].reverse() })} disabled={!P.retreat.length}>
              {P.retreat.length ? <img src={pic(id(P.retreat[P.retreat.length - 1]))} alt="" /> : <i className="mh-cb none" />}<small>Retreat</small><b>{P.retreat.length}</b>
            </button>
            <button className="mh-pile" onClick={() => setPile({ title: `${m.nm(side)}: VOID`, uids: [...P.void].reverse() })} disabled={!P.void.length}>
              <i className="mh-cb none" /><small>Void</small><b>{P.void.length}</b>
            </button>
          </div>
        </div>
        <div className="mh-timeline" aria-label={`${m.nm(side)}: ${P.points} of 9 Rush Points`}>
          <small>Rush Points</small>
          <div className="mh-rp">{Array.from({ length: 9 }, (_, k) => <i key={k} className={k < P.points ? 'on' : ''} />)}</div>
          <b>{P.points}<span>/9</span></b>
        </div>
      </section>
    )
  }

  const turnMine = v.turn === me
  const step = v.phase === 'setup' ? 'Getting ready' : v.phase === 'over' ? 'Match over' : `${turnMine ? 'Your' : `${m.nm(foe)}'s`} ${PHASE_LABEL[v.phase]}`
  const banner = ev && ['turn', 'phase', 'point', 'victory', 'block', 'rps'].includes(ev.t)
    ? ev.t === 'rps' ? rpsBanner(ev.text, ev.p === me, m.nm(ev.p!))
    : ev.t === 'turn' ? { big: ev.p === me ? 'Your turn' : `${m.nm(ev.p!)}'s turn`, small: `Turn ${v.turnNo}` }
    : ev.t === 'phase' ? { big: 'Battle Phase', small: ev.p === me ? 'Your attack' : `${m.nm(ev.p!)} attacks` }
    : ev.t === 'point' ? { big: 'Rush Point!', small: `${m.nm(ev.p!)} ${v.ps[ev.p!].points}/9` }
    : ev.t === 'block' ? { big: 'Block!', small: ev.uid != null ? nameOf(ev.uid) : '' }
    : { big: spectate || hotseat ? `${m.nm(ev.p!)} wins` : ev.p === me ? 'You win' : 'You lose', small: '' }
    : null
  // The log only shows what has already been played back on the table.
  const shown = m.log.length - (m.events.length - cursor)
  const turns: { turn: number; lines: string[] }[] = []
  for (const l of m.log.slice(0, Math.max(0, shown))) {
    const last = turns[turns.length - 1]
    if (last && last.turn === l.turn) last.lines.push(l.text)
    else turns.push({ turn: l.turn, lines: [l.text] })
  }
  const lookDef = look ? DEFS.get(look) : null
  const P0 = v.ps[me]
  const mulligan = mine?.kind === 'mulligan'
  const optAt = (test: (o: Opt) => boolean) => () => (m.req && m.req.p === me ? m.req.opts.findIndex(test) : -1)

  return (
    <main ref={tableRef} className={`table mt mhr-t ${over || v.phase === 'setup' ? '' : turnMine ? 'turn-me' : 'turn-them'} ${logOpen ? 'log-open' : ''}`} data-board="3" onPointerDown={unlockSound} style={{ '--spd': spd } as CSSProperties}>
      <header className="mbar">
        <div className="mbar-l" aria-live="polite">
          <span className="mbar-game">Marvel Hero Rush</span>
          <span className="mbar-count">Turn <b>{Math.max(v.turnNo, 1)}</b></span>
          <ol className="mbar-steps">{STEPS.map(([k, label]) => <li key={k} className={v.phase === k ? 'on' : ''}>{label}</li>)}</ol>
          <span className={`mbar-who ${over || v.phase === 'setup' ? '' : turnMine ? 'me' : 'them'}`}>{step}</span>
        </div>
        <div className="mbar-r controls">
          {extra}
          {spectate || peek ? <button className="ctl" aria-pressed={openHand} onClick={() => setOpenHand(!openHand)}>{openHand ? 'Hide their hand' : 'Show their hand'}</button> : null}
          <div className="seg" role="group" aria-label="Animation speed">
            {[1, 2, 3].map((n) => <button key={n} className={speed === n ? 'on' : ''} onClick={() => setSpeed(n)}>{n}×</button>)}
          </div>
          <button className="ctl" onClick={() => { unlockSound(); setSoundOn(!sound) }} aria-pressed={sound}>Sound {sound ? 'on' : 'off'}</button>
          {onUndo ? <button className="ctl" disabled={!mine} onClick={onUndo} title="Go back to your previous decision">Undo</button> : null}
          <button className="ctl log-btn" aria-pressed={logOpen} onClick={() => setLogOpen(!logOpen)}>Log</button>
          <LangMenu />
          {menu ? <MatchMenu acts={menu} /> : null}
        </div>
      </header>

      <div className="mh-board">
        <div className="mh-info theirs">
          <span className="who-name">{m.nm(foe)}</span>
          <span className="who-stat">Hand <b>{v.ps[foe].hand.length}</b></span>
          <div className={`mh-opphand ${handOpen ? 'open' : ''}`}>
            {v.ps[foe].hand.map((u) => (handOpen ? <img key={u} data-uid={u} data-side={foe} src={pic(id(u))} alt={nameOf(u)} onMouseEnter={() => show(u)} /> : <i key={u} data-uid={u} data-side={foe} className="mh-cb" />))}
          </div>
        </div>
        <div className="mh-mat">
          {half(foe)}
          <div className="mh-mid">
            {v.fight ? <span className="mh-fightline">{nameOf(v.fight.att)} {v.pw[v.fight.att] ?? ''} <i>vs</i> {v.fight.target != null ? `${nameOf(v.fight.target)} ${v.pw[v.fight.target] ?? ''}` : `the empty ${SLOT_NAME[v.fight.slot]}`}</span> : <span className="mh-mark">MARVEL HERO RUSH</span>}
          </div>
          {half(me)}
          {banner ? (
            <div key={cursor} className={`banner mh-banner banner-${ev!.t} ${ev!.p !== me && ev!.t !== 'phase' ? 'lost' : ''}`}>
              <div><strong>{banner.big}</strong>{banner.small ? <span>{banner.small}</span> : null}</div>
            </div>
          ) : null}
        </div>
        <div className="mh-hand" aria-label="Your hand">
          {P0.hand.map((u) => (
            <button key={u} data-uid={u} data-side={me} className={`mh-hcard ${tappable(u) ? 'can' : ''} ${chosen === u || (group && marked.includes(u)) ? 'sel' : ''}`} onClick={() => tap(u)} onMouseEnter={() => show(u)}>
              <img src={pic(id(u))} alt={nameOf(u)} draggable={false} />
            </button>
          ))}
          {!P0.hand.length ? <span className="mute">No cards in hand.</span> : null}
        </div>

        <div className={`mact ${mine ? 'go' : ''}`}>
          {over ? (
            <>
              <div className="act-text"><p className="result">{spectate || hotseat ? `${m.s.winner != null ? m.nm(m.s.winner) : 'Nobody'} wins.` : m.s.winner === me ? 'You win.' : 'You lose.'} <span>{m.s.reason}</span></p></div>
              <div className="act-btns choices" data-keys>{after}</div>
            </>
          ) : playing ? (
            <>
              <div className="act-text"><p className="caption" key={cursor}>{logText(ev!.text)}</p></div>
              <div className="act-btns choices" data-keys><button className="ghost" onClick={skip}>Skip animation</button></div>
            </>
          ) : !mine ? (
            <div className="act-text"><p className="wait">{waitText}</p></div>
          ) : mulligan || mine.kind === 'rps' || mine.rps ? (
            <div className="act-text"><p>{mulligan ? 'Choose your opening hand.' : 'Rock paper scissors.'}</p></div>
          ) : (
            <>
              <div className="act-text">
                <p>{youText(mine.text)}{group ? <span className="hint"> {marked.length < group.min - group.at ? `Tap ${group.min - group.at - marked.length} more, then Confirm.` : marked.length ? `${marked.length} chosen. Press Confirm.` : `Tap up to ${group.n - group.at}, then Confirm.`}</span> : null}{!group && opts.some((o) => cardOf(o) != null && onTable(o.uid!) && !tray.includes(o.uid!)) ? <span className="hint"> Tap a glowing card.</span> : null}</p>
                {tray.length ? (
                  <div className="tray mh-tray">
                    {tray.map((u) => (
                      <button key={u} className={`mh-hcard ${tappable(u) ? 'can' : ''} ${chosen === u || (group && marked.includes(u)) ? 'sel' : ''}`} onClick={() => tap(u)} onMouseEnter={() => show(u)}>
                        <img src={pic(id(u))} alt={nameOf(u)} draggable={false} />
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              <div className="act-btns" data-keys>
                <div className="choices">
                  {group ? (
                    marked.length || group.min - group.at > 0
                      ? <><button className="btn" disabled={marked.length < Math.max(1, group.min - group.at)} onClick={confirmPicks}>Confirm</button>{marked.length ? <button className="ghost" onClick={() => setMarked([])}>Clear</button> : null}</>
                      : plain.filter((o) => o.t === 'no').map((o) => <button key={o.i} className="ghost" onClick={() => act(o.i)}>{o.label}</button>)
                  ) : null}
                  {!group && chosen != null ? <span className="chosen">{nameOf(chosen)}</span> : null}
                  {!group ? chosenOpts.map((o) => <button key={o.i} className="btn" onClick={() => act(o.i)}>{o.label}</button>) : null}
                  {!group && chosen != null ? <button className="ghost" onClick={() => setSel(null)}>Back</button> : null}
                  {!group && chosen == null ? plain.map((o) => <button key={o.i} className={['yes', 'deploy', 'w1', 'w2'].includes(o.t) ? 'btn' : 'ghost'} onClick={() => act(o.i)}>{o.label}</button>) : null}
                </div>
                {bigOpt && chosen == null ? <div className="prompt-end"><button className="endbtn" onClick={() => act(bigOpt.i)}>{bigOpt.label}</button></div> : null}
              </div>
            </>
          )}
          {dock}
        </div>
      </div>

      <aside className="side">
        <button className="ghost side-close" onClick={() => setLogOpen(false)}>Close</button>
        <div className="peek">
          {lookDef ? (
            <>
              <img src={pic(lookDef.id)} alt={lookDef.name} />
              <h3>{lookDef.name}</h3>
              <p className="peek-facts">{facts(lookDef.id)}</p>
              <CardText id={lookDef.id} />
            </>
          ) : <p className="peek-empty">Point at a card to read it here.</p>}
        </div>
        <h3 className="log-title">Match log</h3>
        <ol className="log" ref={logRef}>
          {turns.map((r, k) => (
            <li key={k}>
              <b>{r.turn ? `Turn ${r.turn}` : 'Setup'}</b>
              {r.lines.filter((t) => !/^Turn \d+:/.test(t)).map((t, i) => <span key={i} className={/Battle Phase\.$/.test(t) ? 'log-phase' : ''}>{logText(t)}</span>)}
            </li>
          ))}
        </ol>
      </aside>

      {intro ? (
        <div className="versus" onClick={() => setIntro(false)}>
          <div className="vs-side theirs"><span>{m.nm(foe)}</span></div>
          <b>VS</b>
          <div className="vs-side mine"><span>{m.nm(me)}</span></div>
          <small>Tap to skip</small>
        </div>
      ) : null}
      <RpsResult lines={m.log.slice(0, Math.max(0, shown)).map((l) => l.text)} me={me} names={[m.nm(0), m.nm(1)]} off={intro} />
      {!intro && mine && (mine.kind === 'rps' || mine.rps) ? (
        <div className="shade opening-shade rps-shade">
          <div className="opening rps-pop" data-keys>
            <h2>Rock paper scissors</h2>
            {lastRound(mine.rps) ? <RpsRound round={lastRound(mine.rps)!} me={me} names={[m.nm(0), m.nm(1)]} /> : null}
            <p>{mine.text}</p>
            {mine.kind === 'rps' ? <RpsPick onPick={(i) => act(i)} /> : (
              <div className="opening-actions">{opts.map((o) => <button key={o.i} className={o.i === 0 ? 'btn' : 'ghost'} onClick={() => act(o.i)}>{o.label}</button>)}</div>
            )}
          </div>
        </div>
      ) : null}
      {mulligan && mine ? (
        <div className="shade opening-shade">
          <div className="opening" data-keys>
            <h2>Your opening hand</h2>
            <p>{m.s.first === me ? 'You go first.' : `${m.nm(foe)} goes first.`} Keep these 6 cards, or tap the ones you want to put at the bottom of your deck and draw that many again. You can do this once.</p>
            <div className="opening-cards">
              {P0.hand.map((u, i) => (
                <div className="slot" key={u}>
                  <button className={`mark ${marked.includes(u) ? 'back' : ''}`} aria-pressed={marked.includes(u)} style={{ animationDelay: `${i * 110}ms` }}
                    onClick={() => { play('click'); show(u); setMarked((l) => (l.includes(u) ? l.filter((x) => x !== u) : [...l, u])) }}>
                    <img src={pic(id(u))} alt={nameOf(u)} draggable={false} />
                  </button>
                  <button className="read" onClick={() => { show(u); setZoom(true) }}>Read</button>
                </div>
              ))}
            </div>
            <div className="opening-actions">
              {marked.length ? (
                <>
                  <button className="btn" onClick={() => { if (onSteps) { onSteps([...marked.map((uid) => ({ t: 'card', uid })), { t: 'done' }]); setMarked([]); return } actMany([...marked.map((u) => optAt((o) => o.t === 'card' && o.uid === u)), optAt((o) => o.t === 'done')]) }}>Put back {marked.length} and draw {marked.length}</button>
                  <button className="ghost" onClick={() => setMarked([])}>Clear</button>
                </>
              ) : <button className="btn" onClick={() => act(opts.find((o) => o.t === 'done')!.i)}>Keep this hand</button>}
            </div>
            <small>Tap a card to mark it for putting back.</small>
          </div>
        </div>
      ) : null}
      {zoom && lookDef ? (
        <div className="shade" data-esc onClick={() => setZoom(false)}>
          <div className="zoom mh-zoom" onClick={(e) => e.stopPropagation()}>
            <img src={pic(lookDef.id)} alt={lookDef.name} />
            <div><h3>{lookDef.name}</h3><p className="peek-facts">{facts(lookDef.id)}</p><CardText id={lookDef.id} /><button className="ghost" onClick={() => setZoom(false)}>Close</button></div>
          </div>
        </div>
      ) : null}
      {pile ? (
        <div className="shade" data-esc onClick={() => setPile(null)}>
          <div className="pile" onClick={(e) => e.stopPropagation()}>
            <h3>{pile.title}</h3>
            <div className="pile-cards">{pile.uids.map((u) => <img key={u} src={pic(id(u))} alt={nameOf(u)} onClick={() => { show(u); setZoom(true) }} onMouseEnter={() => show(u)} />)}</div>
            <button className="ghost" onClick={() => setPile(null)}>Close</button>
          </div>
        </div>
      ) : null}
      {over && resultOpen ? (
        <div className={`shade result-shade ${spectate || hotseat || m.s.winner === me ? 'won' : 'lost'}`} onClick={() => setResultOpen(false)}>
          <div className="result-pop" data-keys onClick={(e) => e.stopPropagation()}>
            <i className="rays" />
            <span className="result-kicker">{spectate ? 'Replay' : 'Match over'}</span>
            <h2>{spectate || hotseat ? `${m.s.winner != null ? m.nm(m.s.winner) : 'Nobody'} wins` : m.s.winner === me ? 'Victory' : 'Defeat'}</h2>
            <p>{m.s.reason}</p>
            <dl>
              <div><dt>Turns</dt><dd>{m.s.turnNo}</dd></div>
              <div><dt>Your Rush Points</dt><dd>{m.P(me).points}/9</dd></div>
              <div><dt>{m.nm(foe)}</dt><dd>{m.P(foe).points}/9</dd></div>
            </dl>
            <div className="opening-actions">{after}<button className="ghost" onClick={() => setResultOpen(false)}>View board</button></div>
          </div>
        </div>
      ) : null}
    </main>
  )
}

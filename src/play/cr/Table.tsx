// CookieRun: Braverse table. A playmat laid out like the official one: every zone has its place and a counter,
// the phase tracker says where the turn is, and one line says what to do. Everything is done by clicking.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { DEFS, Match, type Cookie, type Opt, type Req, type Setup, type Side } from '../../sim/cr/engine'
import { cpuChoice, type Level } from '../../sim/cr/ai'
import './table.css'

export type Save = { v: number; setup: Setup; answers: number[]; level: Level }
const pic = (id: string) => `https://cookierunbraverse.com/data/en_storage/${DEFS.get(id)?.pic}.webp`
const PHASES = ['Active', 'Draw', 'Support', 'Main', 'End']
type Menu = { title: string; cardId: string; items: { label: string; i: number }[] }

export default function Table({ save, onSave, onAgain, onMenu, onLeave }: { save: Save; onSave: (s: Save) => void; onAgain: () => void; onMenu: () => void; onLeave: () => void }) {
  const m = useMemo(() => Match.replay(save.setup, save.answers), []) // eslint-disable-line react-hooks/exhaustive-deps
  const [, setTick] = useState(0)
  const [zoom, setZoom] = useState<string | null>(null)
  const [read, setRead] = useState<string | null>(null)
  const [menu, setMenu] = useState<Menu | null>(null)
  const [pile, setPile] = useState<{ title: string; uids: number[] } | null>(null)
  const [logOpen, setLogOpen] = useState(() => window.innerWidth > 900)
  const logRef = useRef<HTMLOListElement>(null)
  const me: Side = 0
  const act = (i: number) => {
    m.answer(i)
    setMenu(null)
    onSave({ ...save, answers: [...m.answers] })
    setTick((n) => n + 1)
  }
  const req = m.req
  // The computer takes its turn after a short pause so each move can be followed.
  useEffect(() => {
    if (!req || req.p === me) return
    const t = setTimeout(() => act(cpuChoice(m, save.level)), req.opts.length <= 1 ? 300 : 800)
    return () => clearTimeout(t)
  })
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight }) })

  const mine: Req | null = req && req.p === me ? req : null
  const id = (uid: number) => m.s.cards[uid]
  const name = (uid: number) => DEFS.get(id(uid))?.name || ''
  const P = m.P(me)
  const over = m.s.phase === 'over'

  // Where a card that can be chosen sits: in my hand, on the mat as a Cookie, or as a Stage.
  const onMat = (uid: number) => P.hand.includes(uid) || !!m.find(uid) || m.P(0).stage?.uid === uid || m.P(1).stage?.uid === uid
  const cardOpts = mine ? mine.opts.map((o, i) => ({ o, i })).filter(({ o }) => o.uid != null) : []
  const isMain = mine?.kind === 'main'
  // A choice is made on the mat when every card in it can be seen there. Otherwise the cards are laid out in a dialog.
  const onBoard = !!mine && mine.kind !== 'mulligan' && cardOpts.length > 0 && (isMain || cardOpts.every(({ o }) => onMat(o.uid!)))
  const inDialog = !!mine && !onBoard
  const optsFor = (uid: number) => (mine && onBoard ? mine.opts.map((o, i) => ({ o, i })).filter(({ o }) => o.uid === uid) : [])
  const label = (o: Opt) => (o.t === 'attack' ? `${m.rl(o.uid!).attacks[o.a!].name || 'Attack'}: ${m.damage(o.uid!, o.a!, o.target!)} damage to ${name(o.target!)}` : o.t === 'skill' ? `Use skill: ${m.rl(o.uid!).skills[o.a!].text.replace(/^(\[[^\]]+\]\s*)+/, '')}` : o.t === 'play' ? 'Play to battle' : o.t === 'block' ? 'Block with this Cookie' : o.label)
  const click = (uid: number) => {
    const os = optsFor(uid)
    if (!os.length) { setRead(id(uid)); return }
    // In the Main Phase a card always opens its menu first, so a stray click never spends it.
    if (!isMain && os.length === 1) { act(os[0].i); return }
    setMenu({ title: name(uid), cardId: id(uid), items: os.map(({ o, i }) => ({ label: label(o), i })) })
  }
  const hot = (uid: number) => optsFor(uid).length > 0
  // Buttons that are not tied to a card on the mat: Skip, Done, End turn, Extra Deck and break area plays.
  const loose = mine && onBoard ? mine.opts.map((o, i) => ({ o, i })).filter(({ o }) => o.uid == null || !onMat(o.uid)) : []
  const endIdx = loose.find(({ o }) => o.t === 'end')

  const Face = ({ uid, cls = '' }: { uid: number; cls?: string }) => (
    <img className={`cd ${cls} ${hot(uid) ? 'hot' : ''}`} src={pic(id(uid))} alt={name(uid)} draggable={false} loading="lazy" onClick={() => click(uid)} onMouseEnter={() => setZoom(id(uid))} onMouseLeave={() => setZoom(null)} />
  )
  const Chip = ({ k, v, onClick }: { k: string; v: ReactNode; onClick?: () => void }) => (
    onClick ? <button className="chip" onClick={onClick}><span>{k}</span><b>{v}</b></button> : <div className="chip"><span>{k}</span><b>{v}</b></div>
  )

  const cookie = (c: Cookie | null, key: number, flip: boolean) => {
    const hp = <div className="zone hpz"><label>HP</label>{c ? <><div className="hpp">{c.hp.slice(0, 8).map((h, i) => (h.up ? <img key={i} className="cd tiny" src={pic(id(h.uid))} alt="" style={{ top: i * 4 }} /> : <i key={i} className="back" style={{ top: i * 4 }} />))}</div><div className="heart">{c.hp.length}</div></> : null}</div>
    const fighting = !!c && !!m.fight && (m.fight.att === c.uid || m.fight.target === c.uid)
    const card = (
      <div className={`zone cz ${c?.rested ? 'rested' : ''} ${fighting ? 'fighting' : ''}`}>
        {c ? <><Face uid={c.uid} />{c.rested ? <em>Rested</em> : null}{c.equip ? <button className="eq" onClick={() => setRead(id(c.equip!.uid))}>{name(c.equip.uid)}</button> : null}</> : null}
      </div>
    )
    return <div className="cookie" key={key}>{flip ? <>{card}{hp}</> : <>{hp}{card}</>}</div>
  }
  const half = (p: Side) => {
    const S = m.P(p)
    const lv = m.breakLv(p)
    const who = p === me ? 'Your' : "CPU's"
    const lit = (k: string) => (p === me && mine && ((k === 'support' && mine.kind === 'support') || (k === 'battle' && (mine.kind === 'start' || mine.kind === 'replace'))) ? 'lit' : '')
    return (
      <section className={`half ${p === me ? 'mine' : 'theirs'}`}>
        <div className="zone brk" style={{ gridArea: 'brk' }}>
          <label>Break area</label>
          <div className="fan">{S.brk.slice(-12).map((u) => <Face key={u} uid={u} cls="small" />)}</div>
          <Chip k="Break" v={<span className={lv >= 7 ? 'danger' : ''}>{lv}/10</span>} onClick={() => setPile({ title: `${who} break area (LV.${lv} of 10)`, uids: [...S.brk] })} />
        </div>
        <div className={`battle ${lit('battle')}`} style={{ gridArea: 'battle' }}>
          <label>Battle area</label>
          {cookie(S.battle[0], 0, false)}
          {cookie(S.battle[1], 1, true)}
        </div>
        <div className={`zone pilez ${S.stage?.rested ? 'rested' : ''}`} style={{ gridArea: 'stage' }}><label>Stage</label>{S.stage ? <Face uid={S.stage.uid} /> : null}</div>
        <div className="zone pilez" style={{ gridArea: 'trash' }}>{S.trash.length ? <img className="cd" src={pic(id(S.trash[S.trash.length - 1]))} alt="" /> : null}<Chip k="Trash" v={S.trash.length} onClick={() => setPile({ title: `${who} trash`, uids: [...S.trash].reverse() })} /></div>
        <div className={`zone sup ${lit('support')}`} style={{ gridArea: 'sup' }}>
          <label>Support area</label>
          <div className="sups">{S.support.map((x) => <Face key={x.uid} uid={x.uid} cls={`small ${x.rested ? 'used' : ''}`} />)}</div>
          <Chip k="Ready" v={`${S.support.filter((x) => !x.rested).length}/${S.support.length}`} />
        </div>
        <div className="zone pilez" style={{ gridArea: 'deck' }}>{S.deck.length ? <i className="back" /> : null}<Chip k="Deck" v={S.deck.length} /></div>
        <div className="zone pilez" style={{ gridArea: 'extra' }}>{S.extra.length ? <i className="back" /> : null}<Chip k="Extra" v={S.extra.length} onClick={p === me && S.extra.length ? () => setPile({ title: 'Your Extra Deck', uids: [...S.extra] }) : undefined} /></div>
      </section>
    )
  }

  const phase = over ? -1 : m.s.phase === 'support' ? 2 : m.s.phase === 'main' || m.s.phase === 'battle' ? 3 : m.s.phase === 'end' ? 4 : -1
  const status = over ? 'Match over' : !req ? '' : mine ? 'Your decision' : 'CPU is thinking'
  const line = over ? '' : mine ? (isMain ? 'Click a glowing card to play it, or a glowing Cookie to attack. End your turn when you are done.' : onBoard ? mine.text : '') : m.s.phase === 'battle' ? 'Battle!' : ''
  const shown = (r: Req) => (r.show || []).filter((u) => !r.opts.some((o) => o.uid === u))

  return (
    <main className="crt">
      <header className="crt-top">
        <div className="vs"><span>CPU's hand</span><div className="backs">{m.P(1).hand.slice(0, 10).map((u) => <i key={u} className="back" />)}</div><b>{m.P(1).hand.length}</b></div>
        <div className="track">
          <div className="turn"><small>{m.s.turn ? `Turn ${m.s.turn}` : 'Setting up'}</small><b>{over ? 'Match over' : m.s.active === me ? 'Your turn' : "CPU's turn"}</b><em className={mine ? 'go' : ''}>{status}</em></div>
          <ol>{PHASES.map((p, i) => <li key={p} className={i === phase ? 'on' : ''}>{p}</li>)}</ol>
        </div>
        <button className="tbtn" onClick={onLeave}>Menu</button>
      </header>
      {line || (loose.length && !isMain) ? (
        <div className="say on">
          <span>{line}</span>
          {!isMain ? loose.map(({ o, i }) => <button key={i} className="tbtn" onClick={() => act(i)}>{o.label}</button>) : null}
        </div>
      ) : <div className="say" />}

      <div className="stagewrap">
        <div className="mat">
          {half(1)}
          <div className="mid" />
          {half(0)}
        </div>
        <div className="hand" style={{ ['--n' as string]: P.hand.length }}>
          {P.hand.map((u, i) => <span key={u} style={{ ['--i' as string]: i - (P.hand.length - 1) / 2 }}><Face uid={u} /></span>)}
        </div>
      </div>

      <aside className={`crt-log ${logOpen ? '' : 'shut'}`}>
        {logOpen ? <ol ref={logRef}>{m.log.slice(-80).map((l, i) => <li key={i} className={/^Turn \d+/.test(l.text) ? 'turn' : ''}>{l.text}</li>)}</ol> : null}
        <button className="tbtn" onClick={() => setLogOpen(!logOpen)}>{logOpen ? 'Hide game log' : 'Game log'}</button>
      </aside>
      <aside className="crt-zoom">{zoom ? <><img src={pic(zoom)} alt="" /><p>{DEFS.get(zoom)?.text}</p></> : null}</aside>

      {isMain ? (
        <div className="crt-end">
          {loose.filter(({ o }) => o.t !== 'end').map(({ o, i }) => <button key={i} className="tbtn" onClick={() => act(i)}>{o.label}</button>)}
          {endIdx ? <button className="endbtn" onClick={() => act(endIdx.i)}>End turn</button> : null}
        </div>
      ) : null}

      {menu ? (
        <div className="veil clear" onClick={() => setMenu(null)}>
          <div className="cmenu" onClick={(e) => e.stopPropagation()}>
            <h3>{menu.title}</h3>
            {menu.items.map((it) => <button key={it.i} onClick={() => act(it.i)}>{it.label}</button>)}
            <button className="quiet" onClick={() => { setRead(menu.cardId); setMenu(null) }}>Read card</button>
            <button className="quiet" onClick={() => setMenu(null)}>Cancel</button>
          </div>
        </div>
      ) : null}

      {inDialog && mine && !over ? (
        <div className="veil">
          <div className={`dlg ${mine.kind === 'mulligan' ? 'wide' : ''}`}>
            <h2>{mine.kind === 'mulligan' ? 'Keep this hand?' : 'Your decision'}</h2>
            <p>{mine.text}</p>
            {mine.kind === 'mulligan' ? <p className="note">{m.s.first === me ? 'You go first: you skip your first draw and cannot attack on your first turn.' : 'You go second: you may attack on your first turn.'}</p> : null}
            {shown(mine).length ? <div className="cards">{shown(mine).map((u) => <img key={u} className="cd big" src={pic(id(u))} alt={name(u)} onClick={() => setRead(id(u))} />)}</div> : null}
            {cardOpts.length ? <div className="cards">{cardOpts.map(({ o, i }) => <button key={i} className="cardbtn" onClick={() => act(i)}><img className="cd big" src={pic(id(o.uid!))} alt="" /><span>{o.label}</span></button>)}</div> : null}
            <div className="btns">{mine.opts.map((o, i) => ({ o, i })).filter(({ o }) => o.uid == null).map(({ o, i }) => <button key={i} className={`dbtn ${['none', 'no', 'redraw'].includes(o.t) ? 'ghost' : ''}`} onClick={() => act(i)}>{o.label}</button>)}</div>
          </div>
        </div>
      ) : null}

      {pile ? (
        <div className="veil" onClick={() => setPile(null)}>
          <div className="dlg wide" onClick={(e) => e.stopPropagation()}>
            <h2>{pile.title}</h2>
            {pile.uids.length ? <div className="cards">{pile.uids.map((u) => <img key={u} className="cd big" src={pic(id(u))} alt={name(u)} onClick={() => setRead(id(u))} />)}</div> : <p>No cards here.</p>}
            <div className="btns"><button className="dbtn" onClick={() => setPile(null)}>Close</button></div>
          </div>
        </div>
      ) : null}

      {read ? (
        <div className="veil top" onClick={() => setRead(null)}>
          <div className="reader" onClick={(e) => e.stopPropagation()}>
            <img src={pic(read)} alt="" />
            <div><h2>{DEFS.get(read)?.name}</h2><p>{DEFS.get(read)?.text}</p><button className="dbtn" onClick={() => setRead(null)}>Close</button></div>
          </div>
        </div>
      ) : null}

      {over ? (
        <div className="veil">
          <div className="dlg">
            <h2>{m.s.winner === me ? 'You win!' : 'CPU wins'}</h2>
            <p>{m.s.reason}</p>
            <div className="btns"><button className="dbtn" onClick={onAgain}>Play again</button><button className="dbtn ghost" onClick={onMenu}>Back to menu</button></div>
          </div>
        </div>
      ) : null}
    </main>
  )
}

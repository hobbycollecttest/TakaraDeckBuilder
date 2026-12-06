// CookieRun: Braverse table. A playmat laid out like the official one: every zone has its place and a counter,
// the phase tracker says where the turn is, and one line says what to do. Everything is done by clicking:
// a card opens a small menu beside it, costs are paid by choosing the support cards to rest.
import { useEffect, useRef, useState, type MouseEvent, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import { DEFS, Match, isCookie, type Cookie, type Opt, type Req, type Setup, type Side } from '../../sim/cr/engine'
import { cpuChoice, type Level } from '../../sim/cr/ai'
import { store } from '../../game'
import './table.css'

export type Save = { v: number; setup: Setup; answers: number[]; level: Level }
const pic = (id: string) => `https://cookierunbraverse.com/data/en_storage/${DEFS.get(id)?.pic}.webp`
const PHASES = ['Active', 'Draw', 'Support', 'Main', 'End']
const COLOR: Record<string, string> = { R: 'Red', Y: 'Yellow', G: 'Green', B: 'Blue', P: 'Purple', K: 'Black', N: 'Any color' }
const TITLE: Record<string, string> = { mulligan: 'Keep this hand?', flip: 'FLIP revealed!', trap: 'Trap step', order: 'Choose the order', look: 'Look at these cards', take: 'Choose cards', discard: 'Choose cards', target: 'Choose a target', refresh: 'Refresh', draw: 'Draw cards' }
type Item = { label: ReactNode; run: () => void }
type Menu = { x: number; y: number; title: string; cardId: string; items: Item[] }
type Aim = { uid: number; picks: { target: number; i: number }[] }

/** Card text with the energy letters drawn as colored dots. */
function Rich({ text }: { text: string }) {
  return <>{text.split(/(\[[RYGBPKN]\])/).map((part, i) => (/^\[[RYGBPKN]\]$/.test(part) ? <i key={i} className={`epip epip-${part[1]}`} title={COLOR[part[1]]} /> : part))}</>
}
const kindLine = (id: string) => {
  const d = DEFS.get(id)
  if (!d) return ''
  return isCookie(d) ? `${d.type} · LV ${d.lv} · HP ${d.hp}` : d.type
}

export default function Table({ save, onSave, onAgain, onMenu, onLeave }: { save: Save; onSave: (s: Save) => void; onAgain: () => void; onMenu: () => void; onLeave: () => void }) {
  const [m, setM] = useState(() => Match.replay(save.setup, save.answers))
  const [, setTick] = useState(0)
  const [zoom, setZoom] = useState<string | null>(null)
  const [read, setRead] = useState<string | null>(null)
  const [menu, setMenu] = useState<Menu | null>(null)
  const [aim, setAim] = useState<Aim | null>(null)
  const [pile, setPile] = useState<{ title: string; uids: number[] } | null>(null)
  const [look, setLook] = useState<string | null>(null)
  const [peek, setPeek] = useState(false)
  const [paid, setPaid] = useState<number[]>([])
  const [drag, setDrag] = useState<{ uid: number; x: number; y: number } | null>(null)
  const dragged = useRef(false)
  const [autoPay, setAutoPay] = useState(() => store.get('cookierun.autopay', false))
  const [logOpen, setLogOpen] = useState(() => window.innerWidth > 900)
  const logRef = useRef<HTMLOListElement>(null)
  // Where my current action started, so a payment can still be cancelled. Cleared once the CPU has answered anything.
  const anchor = useRef<number | null>(null)
  const me: Side = 0
  const act = (i: number) => {
    m.answer(i)
    setMenu(null); setAim(null); setPaid([]); setPeek(false); setLook(null); setZoom(null)
    onSave({ ...save, answers: [...m.answers] })
    setTick((n) => n + 1)
  }
  // What the player is in the middle of doing, so the payment box can say what is being paid for.
  const doing = useRef('')
  const start = (i: number) => {
    const o = m.req?.opts[i]
    doing.current = !o || o.uid == null ? '' : o.t === 'attack' && o.target != null ? `${DEFS.get(m.s.cards[o.uid])?.name}'s attack on ${DEFS.get(m.s.cards[o.target])?.name}` : o.t === 'skill' ? `${DEFS.get(m.s.cards[o.uid])?.name}'s skill` : DEFS.get(m.s.cards[o.uid])?.name || ''
    anchor.current = m.answers.length
    act(i)
  }
  const rewind = () => {
    if (anchor.current == null) return
    const back = Match.replay(save.setup, m.answers.slice(0, anchor.current))
    anchor.current = null
    setM(back); setPaid([]); setPeek(false)
    onSave({ ...save, answers: [...back.answers] })
  }
  const req = m.req
  // The computer takes its turn after a short pause so each move can be followed.
  useEffect(() => {
    if (!req) return
    if (req.p !== me) {
      const t = setTimeout(() => { anchor.current = null; act(cpuChoice(m, save.level)) }, req.opts.length <= 1 ? 300 : 800)
      return () => clearTimeout(t)
    }
    if (req.kind === 'pay' && autoPay) {
      const t = setTimeout(() => act(0), 0)
      return () => clearTimeout(t)
    }
  })
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight }) })

  const mine: Req | null = req && req.p === me ? req : null
  const id = (uid: number) => m.s.cards[uid]
  const name = (uid: number) => DEFS.get(id(uid))?.name || ''
  const P = m.P(me)
  const over = m.s.phase === 'over'
  const all = mine ? mine.opts.map((o, i) => ({ o, i })) : []

  // Where a card that can be chosen sits: in my hand, on the mat as a Cookie, or as a Stage.
  const onMat = (uid: number) => P.hand.includes(uid) || !!m.find(uid) || m.P(0).stage?.uid === uid || m.P(1).stage?.uid === uid
  const cardOpts = all.filter(({ o }) => o.uid != null)
  const isMain = mine?.kind === 'main'
  const isPay = mine?.kind === 'pay'
  // A choice is made on the mat when every card in it can be seen there. Otherwise the cards are laid out in a dialog.
  const onBoard = !!mine && !isPay && mine.kind !== 'mulligan' && (isMain || (cardOpts.length > 0 && cardOpts.every(({ o }) => onMat(o.uid!))))
  const inDialog = !!mine && !onBoard && !isPay
  const withMenu = isMain || ['support', 'start', 'replace'].includes(mine?.kind || '')
  const optsFor = (uid: number) => (onBoard ? all.filter(({ o }) => o.uid === uid) : [])
  const hot = (uid: number) => (aim ? aim.picks.some((k) => k.target === uid) : optsFor(uid).length > 0)
  const energy = (uid: number, a: number) => { const c = m.rl(uid).attacks[a].costs.find((k) => k.k === 'energy'); return c && c.k === 'energy' ? [...c.c].map((l) => `[${l}]`).join('') : '' }

  const items = (uid: number): Item[] => {
    const os = optsFor(uid)
    const out: Item[] = []
    const seen = new Set<number>()
    for (const { o, i } of os) {
      if (o.t === 'attack') {
        if (seen.has(o.a!)) continue
        seen.add(o.a!)
        const picks = os.filter((k) => k.o.t === 'attack' && k.o.a === o.a).map((k) => ({ target: k.o.target!, i: k.i }))
        const at = m.rl(uid).attacks[o.a!]
        out.push({ label: <>Attack{at.name ? `: ${at.name}` : ''} ({m.damage(uid, o.a!, o.target!)}) <small><Rich text={energy(uid, o.a!)} /></small></>, run: () => { setMenu(null); setAim({ uid, picks }) } })
      } else {
        const text = o.t === 'skill' ? `Use skill: ${m.rl(uid).skills[o.a!].text.replace(/^(\[[^\]]+\]\s*)+/, '')}` : mine?.kind === 'support' ? 'Place as support' : mine?.kind === 'start' ? 'Start with this Cookie' : mine?.kind === 'replace' ? 'Play to battle' : o.t === 'play' ? 'Play' : o.label
        out.push({ label: <Rich text={text} />, run: () => start(i) })
      }
    }
    return out
  }
  // Dragging does the same as the menu: a hand card onto your side of the mat plays it, a Cookie onto an enemy Cookie attacks it.
  const drop = (uid: number, x: number, y: number) => {
    const zone = (document.elementFromPoint(x, y) as HTMLElement | null)?.closest<HTMLElement>('[data-drop]')?.dataset.drop
    if (!zone) return
    const os = optsFor(uid)
    const hits = zone.startsWith('c:') ? os.filter((k) => k.o.t === 'attack' && k.o.target === +zone.slice(2)) : zone === 'mine' ? os.filter((k) => k.o.t !== 'attack') : []
    if (hits.length === 1) start(hits[0].i)
    else if (hits.length > 1) setMenu({ x, y, title: name(uid), cardId: id(uid), items: hits.map(({ o, i }) => ({ label: o.t === 'attack' ? <>Attack{m.rl(uid).attacks[o.a!].name ? `: ${m.rl(uid).attacks[o.a!].name}` : ''} ({m.damage(uid, o.a!, o.target!)}) <small><Rich text={energy(uid, o.a!)} /></small></> : <Rich text={o.t === 'skill' ? `Use skill: ${m.rl(uid).skills[o.a!].text}` : o.label} />, run: () => start(i) })) })
  }
  const grab = (uid: number, e: RPointerEvent) => {
    if (e.button !== 0 || aim || !optsFor(uid).length || !(P.hand.includes(uid) || m.find(uid)?.p === me)) return
    const sx = e.clientX, sy = e.clientY
    let on = false
    const move = (ev: PointerEvent) => {
      if (!on && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 10) return
      on = true; dragged.current = true
      setDrag({ uid, x: ev.clientX, y: ev.clientY })
    }
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up)
      if (!on) return
      setDrag(null)
      if (ev.type === 'pointerup') drop(uid, ev.clientX, ev.clientY)
      setTimeout(() => { dragged.current = false }, 0)
    }
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up)
  }
  const click = (uid: number, e: MouseEvent) => {
    if (dragged.current) return
    setZoom(null)
    if (aim) { const k = aim.picks.find((x) => x.target === uid); if (k) start(k.i); return }
    const os = optsFor(uid)
    if (!os.length) { setRead(id(uid)); return }
    // Choosing a target or a card to discard is one click. Playing a card or using a Cookie opens its menu first.
    if (!withMenu) { act(os[0].i); return }
    setMenu({ x: e.clientX, y: e.clientY, title: name(uid), cardId: id(uid), items: items(uid) })
  }
  // Buttons that are not tied to a card on the mat: Skip, Done, End turn, Extra Deck and break area plays.
  const loose = onBoard ? all.filter(({ o }) => o.uid == null || !onMat(o.uid)) : []
  const endIdx = loose.find(({ o }) => o.t === 'end')

  const Face = ({ uid, cls = '', eager = false }: { uid: number; cls?: string; eager?: boolean }) => (
    <img className={`cd ${cls} ${hot(uid) ? 'hot' : ''} ${drag?.uid === uid ? 'lifted' : ''}`} src={pic(id(uid))} alt={name(uid)} draggable={false} loading={eager ? 'eager' : 'lazy'} onPointerDown={(e) => grab(uid, e)} onClick={(e) => { e.stopPropagation(); click(uid, e) }} onMouseEnter={() => setZoom(id(uid))} onMouseLeave={() => setZoom(null)} />
  )
  const Count = ({ k, v }: { k: string; v: ReactNode }) => <div className="cnt"><span>{k}</span><b>{v}</b></div>

  const cookie = (c: Cookie | null, key: number, flip: boolean) => {
    const hp = <div className="zn hpz"><label>HP</label>{c ? <><div className="hpp">{c.hp.slice(0, 8).map((h, i) => (h.up ? <img key={i} className="cd tiny" src={pic(id(h.uid))} alt="" style={{ top: i * 4 }} /> : <i key={i} className="cback" style={{ top: i * 4 }} />))}</div><div className="heart">{c.hp.length}</div></> : null}</div>
    const fighting = !!c && !!m.fight && (m.fight.att === c.uid || m.fight.target === c.uid)
    const card = (
      <div className={`zn cz ${c?.rested ? 'rested' : ''} ${fighting ? 'fighting' : ''} ${c && drag && optsFor(drag.uid).some((k) => k.o.t === 'attack' && k.o.target === c.uid) ? 'lit' : ''}`} data-drop={c ? `c:${c.uid}` : undefined}>
        {c ? <><Face uid={c.uid} />{c.rested ? <em>Rested</em> : null}{c.equip ? <button className="eq" onClick={() => setRead(id(c.equip!.uid))}>{name(c.equip.uid)}</button> : null}</> : null}
      </div>
    )
    return <div className="cookie" key={key}>{flip ? <>{card}{hp}</> : <>{hp}{card}</>}</div>
  }
  const side = (p: Side) => {
    const S = m.P(p)
    const lv = m.breakLv(p)
    const who = p === me ? 'Your' : "CPU's"
    const lit = (k: string) => (p === me && mine && ((k === 'support' && mine.kind === 'support') || (k === 'battle' && (mine.kind === 'start' || mine.kind === 'replace'))) ? 'lit' : '')
    const openBrk = () => setPile({ title: `${who} break area (LV.${lv} of 10)`, uids: [...S.brk] })
    const openTrash = () => setPile({ title: `${who} trash`, uids: [...S.trash].reverse() })
    return (
      <section className={`pside ${p === me ? 'mine' : 'opp'} ${p === me && drag && optsFor(drag.uid).some((k) => k.o.t !== 'attack') ? 'droppable' : ''}`} data-drop={p === me ? 'mine' : undefined}>
        <button className="zn zbrk" style={{ gridArea: 'brk' }} onClick={openBrk} title="See the cards in the break area">
          <label>Break area</label>
          <div className="fan">{S.brk.slice(-12).map((u) => <img key={u} className="cd small" src={pic(id(u))} alt={name(u)} loading="lazy" onMouseEnter={() => setZoom(id(u))} onMouseLeave={() => setZoom(null)} />)}</div>
          <Count k="Break" v={<span className={lv >= 7 ? 'danger' : ''}>{lv}/10</span>} />
        </button>
        <div className={`battle ${lit('battle')}`} style={{ gridArea: 'battle' }}>
          <label>Battle area</label>
          {cookie(S.battle[0], 0, false)}
          {cookie(S.battle[1], 1, true)}
        </div>
        <div className={`zn pilez ${S.stage?.rested ? 'rested' : ''}`} style={{ gridArea: 'stage' }}><label>Stage</label>{S.stage ? <Face uid={S.stage.uid} /> : null}</div>
        <button className="zn pilez" style={{ gridArea: 'trash' }} onClick={openTrash} title="See the cards in the trash">{S.trash.length ? <img className="cd" src={pic(id(S.trash[S.trash.length - 1]))} alt="" /> : null}<Count k="Trash" v={S.trash.length} /></button>
        <div className={`zn zsup ${lit('support')}`} style={{ gridArea: 'sup' }}>
          <label>Support area</label>
          <div className="sups">{S.support.map((x) => <Face key={x.uid} uid={x.uid} cls={`small ${x.rested ? 'used' : ''}`} />)}</div>
          <Count k="Ready" v={`${S.support.filter((x) => !x.rested).length}/${S.support.length}`} />
        </div>
        <div className="zn pilez" style={{ gridArea: 'deck' }}>{S.deck.length ? <i className="cback" /> : null}<Count k="Deck" v={S.deck.length} /></div>
        {p === me && S.extra.length ? (
          <button className="zn pilez" style={{ gridArea: 'extra' }} onClick={() => setPile({ title: 'Your Extra Deck', uids: [...S.extra] })}><i className="cback" /><Count k="Extra" v={S.extra.length} /></button>
        ) : (
          <div className="zn pilez" style={{ gridArea: 'extra' }}>{S.extra.length ? <i className="cback" /> : null}<Count k="Extra" v={S.extra.length} /></div>
        )}
      </section>
    )
  }

  const phase = over ? -1 : m.s.phase === 'support' ? 2 : m.s.phase === 'main' || m.s.phase === 'battle' ? 3 : m.s.phase === 'end' ? 4 : -1
  const status = over ? 'Match over' : !req ? '' : mine ? 'Your decision' : 'CPU is thinking'
  const line = over ? '' : aim ? `Choose a target for ${name(aim.uid)}'s attack.` : mine ? (isMain ? (cardOpts.length ? 'Click or drag a glowing card to play it, or a glowing Cookie to attack. End your turn when you are done.' : 'Nothing else can be played or attack right now. End your turn.') : onBoard ? mine.text : '') : m.s.phase === 'battle' ? 'Battle!' : ''
  const shown = (r: Req) => (r.show || []).filter((u) => !r.opts.some((o) => o.uid === u))

  // The card shown large beside a dialog: the one under the pointer, or the first one in it.
  const Preview = ({ cardId }: { cardId: string | null }) => (cardId ? (
    <aside className="dprev">
      <img src={pic(cardId)} alt="" />
      <b>{DEFS.get(cardId)?.name}</b>
      <small>{kindLine(cardId)}</small>
      <p><Rich text={DEFS.get(cardId)?.text || ''} /></p>
    </aside>
  ) : null)
  const Tile = ({ uid, note, onClick, on }: { uid: number; note?: string; onClick?: () => void; on?: boolean }) => (
    <button className={`ctile ${on ? 'on' : ''} ${onClick ? '' : 'still'}`} onClick={onClick} onMouseEnter={() => setLook(id(uid))} onFocus={() => setLook(id(uid))}>
      <img className="cd big" src={pic(id(uid))} alt="" loading="lazy" />
      <span>{name(uid)}</span>
      {note && note !== name(uid) ? <em>{note}</em> : null}
    </button>
  )

  const dialog = () => {
    if (!mine) return null
    const seen = shown(mine)
    const plain = all.filter(({ o }) => o.uid == null)
    // One card with a yes or no question (a FLIP, an optional effect): the card is the subject, not a choice among cards.
    const single = cardOpts.length === 1
    const first = cardOpts[0]?.o.uid ?? seen[0]
    const big = look ?? (first != null ? id(first) : null)
    const tiles = single ? [] : cardOpts
    return (
      <div className="veil">
        <div className={`dlg ${mine.kind === 'mulligan' ? 'six' : single ? 'one' : big ? 'wide' : ''}`}>
          <h2>{TITLE[mine.kind] || 'Your decision'}</h2>
          <p><Rich text={mine.text} /></p>
          {mine.kind === 'mulligan' ? <p className="note">{m.s.first === me ? 'You go first: you skip your first draw and cannot attack on your first turn.' : 'You go second: you may attack on your first turn.'}</p> : null}
          {single ? (
            <div className="solo">
              <img src={pic(id(first!))} alt={name(first!)} />
              <div><b>{name(first!)}</b><small>{kindLine(id(first!))}</small><p className="fx"><Rich text={DEFS.get(id(first!))?.text || ''} /></p></div>
            </div>
          ) : big ? (
            <div className="dbody">
              <div className="dmain">
                {seen.length ? <div className="cards">{seen.map((u) => <Tile key={u} uid={u} />)}</div> : null}
                {tiles.length ? <div className="cards">{tiles.map(({ o, i }) => <Tile key={i} uid={o.uid!} note={o.label} onClick={() => act(i)} />)}</div> : null}
              </div>
              <Preview cardId={big} />
            </div>
          ) : null}
          <div className="btns">
            {single ? <button className="dbtn" onClick={() => act(cardOpts[0].i)}>{cardOpts[0].o.label}</button> : null}
            {plain.map(({ o, i }) => <button key={i} className={`dbtn ${single || ['none', 'no', 'redraw'].includes(o.t) ? 'alt' : ''}`} onClick={() => act(i)}>{o.label}</button>)}
            <button className="dbtn alt see" onClick={() => setPeek(true)}>View board</button>
          </div>
        </div>
      </div>
    )
  }

  // Paying energy: the active support cards are listed, the player ticks the ones to rest and confirms.
  const payDialog = () => {
    if (!mine || !isPay) return null
    const need = mine.opts[0].uids!.length
    const pool = P.support.filter((x) => !x.rested && mine.opts.some((o) => o.uids!.includes(x.uid))).map((x) => x.uid)
    const way = mine.opts.findIndex((o) => o.uids!.length === paid.length && o.uids!.every((u) => paid.includes(u)))
    const cost = mine.cost || ''
    const parts = [...new Set(cost)].map((l) => ({ l, n: [...cost].filter((k) => k === l).length }))
    const toggle = (u: number) => setPaid(paid.includes(u) ? paid.filter((k) => k !== u) : paid.length < need ? [...paid, u] : paid)
    return (
      <div className="veil">
        <div className="dlg pay">
          <h2>Choose supports to rest</h2>
          <p>Select {need} active support card{need === 1 ? '' : 's'} to pay for {doing.current || (mine.show?.length ? name(mine.show[0]) : 'this')}.</p>
          <div className="payhead">
            <span>Cost {parts.map(({ l, n }) => <b key={l} className="costchip"><i className={`epip epip-${l}`} /> {n} {COLOR[l]}</b>)}</span>
            <span><b>{paid.length} / {need}</b> selected</span>
          </div>
          <div className="paylist">
            {pool.map((u) => {
              const l = m.letter(u)
              return (
                <button key={u} className={`payrow ${paid.includes(u) ? 'on' : ''}`} onClick={() => toggle(u)} onMouseEnter={() => setZoom(id(u))} onMouseLeave={() => setZoom(null)}>
                  <img className="cd" src={pic(id(u))} alt="" />
                  <span><b>{name(u)}</b><small>{l ? <><i className={`epip epip-${l}`} /> {COLOR[l]}</> : 'No color'}</small></span>
                  <i className="tick" />
                </button>
              )
            })}
          </div>
          <p className="phint">{paid.length < need ? `Choose ${need - paid.length} more.` : way < 0 ? 'These cards cannot pay this cost. The colors must match.' : 'Ready to pay.'}</p>
          <div className="btns">
            {anchor.current != null ? <button className="dbtn alt" onClick={rewind}>Cancel</button> : null}
            <button className="dbtn alt" onClick={() => setPeek(true)}>View board</button>
            <button className="dbtn alt see" onClick={() => setPaid(mine.opts[0].uids!)}>Auto-select</button>
            <button className="dbtn" disabled={way < 0} onClick={() => act(way)}>Confirm payment</button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <main className={`crt ${drag ? 'dragging' : ''} ${aim || (onBoard && !isMain && mine?.kind !== 'support') ? 'picking' : ''}`}>
      <header className="crt-top">
        <div className="vs"><span>CPU's hand</span><div className="backs">{m.P(1).hand.slice(0, 10).map((u) => <i key={u} className="cback" />)}</div><b>{m.P(1).hand.length}</b></div>
        <div className="track">
          <div className="turn"><small>{m.s.turn ? `Turn ${m.s.turn}` : 'Setting up'}</small><b>{over ? 'Match over' : m.s.active === me ? 'Your turn' : "CPU's turn"}</b><em className={mine ? 'go' : ''}>{status}</em></div>
          <ol>{PHASES.map((p, i) => <li key={p} className={i === phase ? 'on' : ''}>{p}</li>)}</ol>
        </div>
        <div className="tools">
          <button className="tbtn" title="When on, the game picks which support cards to rest" onClick={() => { store.set('cookierun.autopay', !autoPay); setAutoPay(!autoPay) }}>Auto-pay: {autoPay ? 'On' : 'Off'}</button>
          <button className="tbtn" onClick={onLeave}>Menu</button>
        </div>
      </header>
      {peek ? (
        <div className="say on"><span>You are looking at the board.</span><button className="tbtn" onClick={() => setPeek(false)}>{over ? 'Back to the result' : 'Back to your decision'}</button></div>
      ) : line || (loose.length && !isMain) ? (
        <div className="say on">
          <span><Rich text={line} /></span>
          {aim ? <button className="tbtn" onClick={() => setAim(null)}>Cancel</button> : !isMain ? loose.map(({ o, i }) => <button key={i} className="tbtn" onClick={() => act(i)}>{o.label}</button>) : null}
        </div>
      ) : <div className="say" />}

      <div className="stagewrap">
        <div className="pmat">
          {side(1)}
          <div className="pmid" />
          {side(0)}
        </div>
        <div className="myhand">
          {P.hand.map((u, i) => <span key={u} style={{ ['--i' as string]: i - (P.hand.length - 1) / 2 }}>{Face({ uid: u, eager: true })}</span>)}
        </div>
      </div>

      <aside className={`crt-log ${logOpen ? '' : 'shut'}`}>
        {logOpen ? <ol ref={logRef}>{m.log.slice(-80).map((l, i) => <li key={i} className={/^Turn \d+/.test(l.text) ? 'turn' : ''}><Rich text={l.text} /></li>)}</ol> : null}
        <button className="tbtn" onClick={() => setLogOpen(!logOpen)}>{logOpen ? 'Hide game log' : 'Game log'}</button>
      </aside>
      <aside className="crt-zoom">{zoom ? <><img src={pic(zoom)} alt="" /><p><Rich text={DEFS.get(zoom)?.text || ''} /></p></> : null}</aside>

      {isMain && !aim ? (
        <div className="crt-end">
          {loose.filter(({ o }) => o.t !== 'end').map(({ o, i }) => <button key={i} className="tbtn" onClick={() => start(i)}>{o.label}</button>)}
          {endIdx ? <button className="endturn" onClick={() => act(endIdx.i)}>End turn</button> : null}
        </div>
      ) : null}

      {menu ? (
        <div className="veil clear" onClick={() => setMenu(null)}>
          <div className="cmenu" style={{ left: Math.max(8, Math.min(menu.x - 20, window.innerWidth - 336)), ...(menu.y > window.innerHeight / 2 ? { bottom: window.innerHeight - menu.y + 10 } : { top: menu.y + 10 }) }} onClick={(e) => e.stopPropagation()}>
            <h3>{menu.title}</h3>
            {menu.items.map((it, i) => <button key={i} onClick={it.run}>{it.label}</button>)}
            <button className="quiet" onClick={() => { setRead(menu.cardId); setMenu(null) }}>Read card</button>
          </div>
        </div>
      ) : null}

      {inDialog && !over && !peek ? dialog() : null}
      {isPay && !autoPay && !over && !peek ? payDialog() : null}

      {pile ? (
        <div className="veil" onClick={() => setPile(null)}>
          <div className="dlg wide" onClick={(e) => e.stopPropagation()}>
            <h2>{pile.title}</h2>
            {pile.uids.length ? (
              <div className="dbody">
                <div className="dmain"><div className="cards">{pile.uids.map((u) => <Tile key={u} uid={u} onClick={() => setLook(id(u))} />)}</div></div>
                <Preview cardId={look && pile.uids.some((u) => id(u) === look) ? look : id(pile.uids[0])} />
              </div>
            ) : <p>No cards here yet.</p>}
            <div className="btns"><button className="dbtn" onClick={() => setPile(null)}>Close</button></div>
          </div>
        </div>
      ) : null}

      {read ? (
        <div className="veil ovr" onClick={() => setRead(null)}>
          <div className="reader" onClick={(e) => e.stopPropagation()}>
            <img src={pic(read)} alt="" />
            <div><h2>{DEFS.get(read)?.name}</h2><small>{kindLine(read)}</small><p><Rich text={DEFS.get(read)?.text || ''} /></p><button className="dbtn" onClick={() => setRead(null)}>Close</button></div>
          </div>
        </div>
      ) : null}

      {drag ? <img className="ghost" src={pic(id(drag.uid))} alt="" style={{ left: drag.x, top: drag.y }} /> : null}

      {over && !peek ? (
        <div className="veil">
          <div className="dlg">
            <h2>{m.s.winner === me ? 'You win!' : 'CPU wins'}</h2>
            <p>{m.s.reason}</p>
            <div className="btns"><button className="dbtn" onClick={onAgain}>Play again</button><button className="dbtn alt" onClick={onMenu}>Back to menu</button><button className="dbtn alt see" onClick={() => setPeek(true)}>View board</button></div>
          </div>
        </div>
      ) : null}
    </main>
  )
}

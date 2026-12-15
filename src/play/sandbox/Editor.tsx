// Sandbox editor (Jeff 2026-12-15: "Add a sandbox mode in all games so we can test out scenarios better").
// One screen for all four games: set up both sides card by card (any card into any zone, with its marks such as
// rested or face down), choose whose turn it is and where it starts, let the computer play the other side or play
// both yourself, and keep setups to load again. Each game describes its zones in an adapter (src/play/sandbox/*.ts).
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import type { SbBoard, SbCard, SbSide } from '../../sim/sandbox'
import { store } from '../../game'
import './sandbox.css'

/** A place on one side of the table. */
export type ZoneDef = {
  key: string
  label: string
  /** pile: a row of cards, the last one on top. slot: one card (and the cards attached to it). */
  kind: 'pile' | 'slot'
  /** Where it shows in the editor: on the table, in the hand, or with the decks and discard piles. */
  area: 'field' | 'hand' | 'piles'
  /** Marks a card can carry here, each switched on and off with a tap. */
  flags?: { key: string; label: string }[]
  /** Which cards can go here. Cards that fail it are not offered in the picker. */
  fits?: (id: string) => boolean
  /** A pile counted with + and - buttons: + puts the top card of the deck here, - puts this pile's top card back. */
  count?: boolean
  /** Cards here can be attached to the card before them (Marvel Hero Rush). */
  attach?: boolean
  /** Shown inside another zone's box (CookieRun: the HP cards under each battle Cookie). */
  under?: string
  /** The deck: shown as a count, with Shuffle, and it is where the + of counted piles draws from. */
  deck?: boolean
  max?: number
  note?: string
}
export type AtField = {
  key: string
  label: string
  kind: 'side' | 'number' | 'choice'
  options?: { v: string; label: string }[]
  min?: number
  max?: number
  /** Show this setting only when the others allow it (Haikyu: the Offense Point only when answering an attack). */
  when?: (at: SbBoard['at']) => boolean
}
export type CardInfo = { id: string; name: string; sub: string; find: string }
export type DeckPick = { key: string; label: string; ids: string[]; extra?: string[] }
export type Adapter = {
  game: string
  cards: CardInfo[]
  zones: ZoneDef[]
  at: AtField[]
  defaultAt: SbBoard['at']
  /** A normal opening from a deck list: shuffled deck, opening hand, and whatever the game puts out at the start. */
  deal: (d: DeckPick) => SbSide
  /** What happens when a card is put in a zone (CookieRun: a Cookie in a battle slot takes its HP cards from the deck). */
  onPlace?: (s: SbSide, zone: string, c: SbCard) => SbSide
  /** Anything that would stop the match starting, in plain words. */
  check?: (b: SbBoard) => string[]
  /** A short line saying where the match starts, for the Start bar. */
  summary: (at: SbBoard['at']) => string
}
export type SbOpts = { both: boolean; level: string }
export type Kept = { id: string; name: string; board: SbBoard; opts: SbOpts; when: number }

const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x)) as T
const SIDE_NAME = ['Your side', "Opponent's side"]

export default function Editor({ ad, pic, decks, levels, start, onStart, onClose }: {
  ad: Adapter
  pic: (id: string) => string
  decks: DeckPick[]
  levels: { id: string; label: string }[]
  /** The board to open with (from "Edit the board" in a match); otherwise the last draft, or a fresh deal. */
  start?: { board: SbBoard; opts: SbOpts } | null
  onStart: (board: SbBoard, opts: SbOpts) => void
  onClose: () => void
}) {
  const DRAFT = `${ad.game}.sandbox.draft`
  const SAVED = `${ad.game}.sandbox.saved`
  const fresh = (): { board: SbBoard; opts: SbOpts } => {
    const d = decks[0]
    return { board: { v: 1, sides: [d ? ad.deal(d) : {}, decks[1] || d ? ad.deal(decks[1] || d) : {}], at: { ...ad.defaultAt } }, opts: { both: false, level: 'normal' } }
  }
  const [draft, setDraft] = useState<{ board: SbBoard; opts: SbOpts }>(() => start || store.get<{ board: SbBoard; opts: SbOpts } | null>(DRAFT, null) || fresh())
  useEffect(() => { store.set(DRAFT, draft) }, [draft, DRAFT])
  const { board, opts } = draft
  const [tab, setTab] = useState<0 | 1 | 'turn' | 'saved'>(0)
  const side: 0 | 1 = tab === 1 ? 1 : 0
  const S = board.sides[side]
  const setBoard = (b: SbBoard) => setDraft({ board: b, opts })
  const setSide = (p: 0 | 1, s: SbSide) => { const sides = [...board.sides] as SbBoard['sides']; sides[p] = s; setBoard({ ...board, sides }) }
  const setOpts = (o: Partial<SbOpts>) => setDraft({ board, opts: { ...opts, ...o } })
  const setAt = (k: string, v: number | string) => setBoard({ ...board, at: { ...board.at, [k]: v } })

  // The card that was tapped, and the zone a card is being added to.
  const [open, setOpen] = useState<{ zone: string; i: number } | null>(null)
  const [adding, setAdding] = useState<string | null>(null)
  const [flash, setFlash] = useState('')
  useEffect(() => { if (!flash) return; const t = setTimeout(() => setFlash(''), 1600); return () => clearTimeout(t) }, [flash])

  const zone = (k: string) => ad.zones.find((z) => z.key === k)!
  const cardsIn = (s: SbSide, k: string) => (s[k] || []).filter((c): c is SbCard => !!c)
  const name = (id: string) => ad.cards.find((c) => c.id === id)?.name || id
  const deckKey = ad.zones.find((z) => z.deck)?.key || 'deck'

  const put = (p: 0 | 1, k: string, card: SbCard) => {
    let c = card
    let s = clone(board.sides[p])
    const z = zone(k)
    const list = cardsIn(s, k)
    if (z.kind === 'slot' && list.some((x) => !x.f?.att)) {
      // A slot holds one card; where cards can be attached, a second card goes in attached to it.
      if (!z.attach) { setFlash(`${z.label} already has a card. Remove it first.`); return false }
      c = { ...c, f: { ...(c.f || {}), att: true } }
    }
    if (z.max && list.length >= z.max) { setFlash(`${z.label} is full.`); return false }
    s[k] = [...list, c]
    if (ad.onPlace) s = ad.onPlace(s, k, c)
    setSide(p, s)
    return true
  }
  const removeAt = (p: 0 | 1, k: string, i: number) => {
    const s = clone(board.sides[p])
    const list = cardsIn(s, k)
    const [c] = list.splice(i, 1)
    s[k] = list
    setSide(p, s)
    return c
  }
  const moveTo = (k: string, i: number, to: { p: 0 | 1; zone: string; top?: boolean }) => {
    const s0 = clone(board.sides[side])
    const list = cardsIn(s0, k)
    const [c] = list.splice(i, 1)
    s0[k] = list
    const z = zone(to.zone)
    const c2: SbCard = { id: c.id }
    const sides = [...board.sides] as SbBoard['sides']
    sides[side] = s0
    let s1 = to.p === side ? s0 : clone(board.sides[to.p])
    const dest = cardsIn(s1, to.zone)
    if (z.kind === 'slot' && dest.some((x) => !x.f?.att)) {
      if (!z.attach) { setFlash(`${z.label} already has a card.`); return }
      c2.f = { att: true }
    }
    s1[to.zone] = to.top === false ? [c2, ...dest] : [...dest, c2]
    if (ad.onPlace) s1 = ad.onPlace(s1, to.zone, c2)
    sides[to.p] = s1
    setBoard({ ...board, sides })
    setOpen(null)
    setFlash(`${name(c.id)} moved to ${to.p === side ? '' : SIDE_NAME[to.p].toLowerCase() + ', '}${z.label}.`)
  }
  const flip = (k: string, i: number, f: string) => {
    const s = clone(S)
    const list = cardsIn(s, k)
    const c = list[i]
    c.f = { ...(c.f || {}), [f]: !c.f?.[f] }
    if (!Object.values(c.f).some(Boolean)) delete c.f
    s[k] = list
    setSide(side, s)
  }
  const step = (k: string, i: number, d: -1 | 1) => {
    const s = clone(S)
    const list = cardsIn(s, k)
    const j = i + d
    if (j < 0 || j >= list.length) return
    ;[list[i], list[j]] = [list[j], list[i]]
    s[k] = list
    setSide(side, s)
    setOpen({ zone: k, i: j })
  }
  const counted = (k: string, d: 1 | -1) => {
    const s = clone(S)
    const deck = cardsIn(s, deckKey)
    const pile = cardsIn(s, k)
    if (d === 1) { const c = deck.pop(); if (!c) { setFlash('The deck is empty.'); return } pile.push({ id: c.id }) }
    else { const c = pile.pop(); if (!c) return; deck.push({ id: c.id }) }
    s[deckKey] = deck
    s[k] = pile
    setSide(side, s)
  }
  const shuffle = (k: string) => {
    const s = clone(S)
    const list = cardsIn(s, k)
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]] }
    s[k] = list
    setSide(side, s)
    setFlash('Shuffled.')
  }

  // Saved setups, newest first.
  const [kept, setKept] = useState<Kept[]>(() => store.get<Kept[]>(SAVED, []))
  const [keepName, setKeepName] = useState('')
  const keep = () => {
    const nm = keepName.trim() || `Setup ${kept.length + 1}`
    const list = [{ id: String(Date.now()), name: nm, board: clone(board), opts: { ...opts }, when: Date.now() }, ...kept.filter((k) => k.name !== nm)]
    store.set(SAVED, list)
    setKept(list)
    setKeepName('')
    setFlash(`Saved as "${nm}".`)
  }
  const forget = (id: string) => { const list = kept.filter((k) => k.id !== id); store.set(SAVED, list); setKept(list) }

  const problems = useMemo(() => {
    const out: string[] = []
    for (const p of [0, 1] as const) if (!cardsIn(board.sides[p], deckKey).length) out.push(`${SIDE_NAME[p]} has no deck: the first draw would lose the game.`)
    return [...out, ...(ad.check ? ad.check(board) : [])]
  }, [board]) // eslint-disable-line react-hooks/exhaustive-deps

  const [dealFrom, setDealFrom] = useState(decks[0]?.key || '')
  const deal = () => {
    const d = decks.find((x) => x.key === dealFrom) || decks[0]
    if (!d) return
    setSide(side, ad.deal(d))
    setFlash(`${SIDE_NAME[side]}: dealt a normal opening from ${d.label}.`)
  }

  const zoneBox = (z: ZoneDef): ReactNode => {
    if (z.under) return null
    const list = cardsIn(S, z.key)
    const subs = ad.zones.filter((u) => u.under === z.key)
    return (
      <div key={z.key} className={`sbx-zone z-${z.kind} ${z.deck ? 'z-deck' : ''}`}>
        <header>
          <b>{z.label}</b><small>{list.length ? list.length : ''}</small>
          <span className="sbx-zacts">
            {z.deck && list.length > 1 ? <button className="sbx-mini" onClick={() => shuffle(z.key)}>Shuffle</button> : null}
            {z.count ? <><button className="sbx-mini" aria-label={`One less in ${z.label}`} onClick={() => counted(z.key, -1)}>−</button><button className="sbx-mini" aria-label={`One more in ${z.label}`} onClick={() => counted(z.key, 1)}>+</button></> : null}
            <button className="sbx-add" onClick={() => setAdding(z.key)}>+ Add</button>
          </span>
        </header>
        {z.note ? <p className="sbx-note">{z.note}</p> : null}
        <div className="sbx-cards">
          {z.deck ? (
            list.length ? <DeckView list={list} pic={pic} onOpen={(i) => setOpen({ zone: z.key, i })} /> : <span className="sbx-empty">Empty</span>
          ) : list.length ? list.map((c, i) => (
            <button key={i} className={`sbx-card ${c.f?.att ? 'att' : ''}`} onClick={() => setOpen({ zone: z.key, i })} title={name(c.id)}>
              <img src={pic(c.id)} alt={name(c.id)} loading="lazy" className={(z.flags || []).filter((f) => c.f?.[f.key]).map((f) => `f-${f.key}`).join(' ')} />
              {(z.flags || []).filter((f) => c.f?.[f.key]).map((f) => <em key={f.key}>{f.label}</em>)}
              {c.f?.att ? <em className="attm">Attached</em> : null}
            </button>
          )) : <span className="sbx-empty">{z.kind === 'slot' ? 'Empty slot' : 'Empty'}</span>}
        </div>
        {subs.map((u) => {
          const ul = cardsIn(S, u.key)
          return (
            <div key={u.key} className="sbx-sub">
              <span><b>{u.label}</b> {ul.length}{u.flags?.length ? ` (${ul.filter((c) => u.flags!.some((f) => c.f?.[f.key])).length} ${u.flags[0].label.toLowerCase()})` : ''}</span>
              <span className="sbx-zacts">
                <button className="sbx-mini" aria-label={`One less in ${u.label}`} onClick={() => counted(u.key, -1)}>−</button>
                <button className="sbx-mini" aria-label={`One more in ${u.label}`} onClick={() => counted(u.key, 1)}>+</button>
                {ul.length ? <button className="sbx-mini" onClick={() => setOpen({ zone: u.key, i: ul.length - 1 })}>Cards</button> : null}
              </span>
            </div>
          )
        })}
      </div>
    )
  }

  const sel = open ? cardsIn(S, open.zone)[open.i] : null
  const selZone = open ? zone(open.zone) : null
  return (
    <main className="sbx">
      <div className="sbx-head">
        <div>
          <h1>Sandbox</h1>
          <p>Set up any board, then play it out to test cards and rulings. Nothing here counts toward your stats.</p>
        </div>
        <button className="ghost" onClick={onClose}>Back to the lobby</button>
      </div>
      <div className="sbx-tabs" role="tablist">
        {([[0, SIDE_NAME[0]], [1, SIDE_NAME[1]], ['turn', 'Turn and start'], ['saved', `Saved setups${kept.length ? ` (${kept.length})` : ''}`]] as const).map(([k, l]) => (
          <button key={String(k)} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => { setTab(k); setOpen(null) }}>{l}</button>
        ))}
      </div>

      {tab === 0 || tab === 1 ? (
        <>
          <div className="sbx-tools">
            <label>Deal a normal opening from
              <select value={dealFrom} onChange={(e) => setDealFrom(e.target.value)}>{decks.map((d) => <option key={d.key} value={d.key}>{d.label}</option>)}</select>
            </label>
            <button className="ghost" onClick={deal}>Deal</button>
            <button className="ghost" onClick={() => { setSide(side, Object.fromEntries(ad.zones.map((z) => [z.key, []]))); setFlash(`${SIDE_NAME[side]} cleared.`) }}>Clear this side</button>
          </div>
          <section className="sbx-area field"><h2>On the table</h2><div className="sbx-zones">{ad.zones.filter((z) => z.area === 'field').map(zoneBox)}</div></section>
          <section className="sbx-area hand"><h2>Hand</h2><div className="sbx-zones">{ad.zones.filter((z) => z.area === 'hand').map(zoneBox)}</div></section>
          <section className="sbx-area piles"><h2>Deck and other piles</h2><div className="sbx-zones">{ad.zones.filter((z) => z.area === 'piles').map(zoneBox)}</div></section>
        </>
      ) : null}

      {tab === 'turn' ? (
        <section className="sbx-area sbx-turn">
          <h2>Where the match starts</h2>
          {ad.at.filter((f) => !f.when || f.when(board.at)).map((f) => (
            <div key={f.key} className="sbx-field">
              <span>{f.label}</span>
              {f.kind === 'side' ? (
                <div className="seg small">{['You', 'Opponent'].map((l, p) => <button key={p} className={Number(board.at[f.key]) === p ? 'on' : ''} onClick={() => setAt(f.key, p)}>{l}</button>)}</div>
              ) : f.kind === 'choice' ? (
                <div className="seg small wrap">{f.options!.map((o) => <button key={o.v} className={String(board.at[f.key]) === o.v ? 'on' : ''} onClick={() => setAt(f.key, o.v)}>{o.label}</button>)}</div>
              ) : (
                <div className="sbx-num">
                  <button className="sbx-mini" aria-label={`Lower ${f.label}`} onClick={() => setAt(f.key, Math.max(f.min ?? 0, Number(board.at[f.key] ?? 0) - 1))}>−</button>
                  <b>{Number(board.at[f.key] ?? 0)}</b>
                  <button className="sbx-mini" aria-label={`Raise ${f.label}`} onClick={() => setAt(f.key, Math.min(f.max ?? 99, Number(board.at[f.key] ?? 0) + 1))}>+</button>
                </div>
              )}
            </div>
          ))}
          <h2>Who plays the opponent</h2>
          <div className="sbx-field">
            <span>Opponent</span>
            <div className="seg small wrap">
              <button className={!opts.both ? 'on' : ''} onClick={() => setOpts({ both: false })}>The computer</button>
              <button className={opts.both ? 'on' : ''} onClick={() => setOpts({ both: true })}>I play both sides</button>
            </div>
          </div>
          {!opts.both ? (
            <div className="sbx-field">
              <span>Difficulty</span>
              <div className="seg small wrap">{levels.map((l) => <button key={l.id} className={opts.level === l.id ? 'on' : ''} onClick={() => setOpts({ level: l.id })}>{l.label}</button>)}</div>
            </div>
          ) : <p className="sbx-note">The board turns to face whoever has to decide, and both hands are shown face up.</p>}
        </section>
      ) : null}

      {tab === 'saved' ? (
        <section className="sbx-area sbx-saved">
          <h2>Save this setup</h2>
          <div className="sbx-keep">
            <input value={keepName} maxLength={60} placeholder="Name, for example: Dark Cacao vs Soul Jam" onChange={(e) => setKeepName(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') keep() }} />
            <button className="btn" onClick={keep}>Save</button>
          </div>
          <h2>Your saved setups</h2>
          {kept.length ? (
            <ul>
              {kept.map((k) => (
                <li key={k.id}>
                  <span><b>{k.name}</b><small>{new Date(k.when).toLocaleString()}</small></span>
                  <button className="ghost" onClick={() => { setDraft({ board: clone(k.board), opts: { ...k.opts } }); setTab(0); setFlash(`Loaded "${k.name}".`) }}>Load</button>
                  <button className="ghost" onClick={() => onStart(clone(k.board), { ...k.opts })}>Play</button>
                  <button className="ghost warn" onClick={() => forget(k.id)}>Delete</button>
                </li>
              ))}
            </ul>
          ) : <p className="sbx-note">Nothing saved yet. Setups are kept in this browser.</p>}
        </section>
      ) : null}

      <div className="sbx-bar">
        <span>
          <small>{opts.both ? 'You play both sides' : `Against the computer (${levels.find((l) => l.id === opts.level)?.label || opts.level})`}</small>
          <b>{ad.summary(board.at)}</b>
          {problems.length ? <small className="sbx-warn">{problems[0]}</small> : null}
        </span>
        <button className="btn start" onClick={() => onStart(clone(board), { ...opts })}>Start</button>
      </div>
      {flash ? <div className="sbx-flash" role="status">{flash}</div> : null}

      {sel && selZone && open ? (
        <div className="shade sbx-shade" onClick={() => setOpen(null)}>
          <div className="sbx-sheet" role="dialog" aria-label={name(sel.id)} onClick={(e) => e.stopPropagation()}>
            <img src={pic(sel.id)} alt={name(sel.id)} />
            <div className="sbx-sheet-body">
              <h3>{name(sel.id)}</h3>
              <p className="sbx-note">{selZone.label}{selZone.kind === 'pile' && cardsIn(S, open.zone).length > 1 ? `, ${cardsIn(S, open.zone).length - open.i === 1 ? 'top card' : `${cardsIn(S, open.zone).length - open.i} from the top`}` : ''}</p>
              {(selZone.flags || []).map((f) => (
                <label key={f.key} className="sbx-check"><input type="checkbox" checked={!!sel.f?.[f.key]} onChange={() => flip(open.zone, open.i, f.key)} /> {f.label}</label>
              ))}
              {selZone.attach && open.i > 0 ? <label className="sbx-check"><input type="checkbox" checked={!!sel.f?.att} onChange={() => flip(open.zone, open.i, 'att')} /> Attached to the card before it</label> : null}
              {selZone.kind === 'pile' && cardsIn(S, open.zone).length > 1 ? (
                <div className="sbx-row">
                  <button className="ghost" disabled={open.i >= cardsIn(S, open.zone).length - 1} onClick={() => step(open.zone, open.i, 1)}>{selZone.deck ? 'Nearer the top' : 'Later'}</button>
                  <button className="ghost" disabled={open.i === 0} onClick={() => step(open.zone, open.i, -1)}>{selZone.deck ? 'Nearer the bottom' : 'Earlier'}</button>
                </div>
              ) : null}
              <label className="sbx-move">Move to
                <select value="" onChange={(e) => { const [p, z, top] = e.target.value.split('|'); if (z) moveTo(open.zone, open.i, { p: Number(p) as 0 | 1, zone: z, top: top !== 'bottom' }) }}>
                  <option value="">Choose a place</option>
                  {[0, 1].map((p) => (
                    <optgroup key={p} label={SIDE_NAME[p]}>
                      {ad.zones.filter((z) => !z.fits || z.fits(sel.id)).flatMap((z) => (z.deck ? [<option key={`${p}${z.key}t`} value={`${p}|${z.key}|top`}>{z.label}, top</option>, <option key={`${p}${z.key}b`} value={`${p}|${z.key}|bottom`}>{z.label}, bottom</option>] : [<option key={p + z.key} value={`${p}|${z.key}|top`}>{z.label}</option>]))}
                    </optgroup>
                  ))}
                </select>
              </label>
              <div className="sbx-row">
                <button className="ghost warn" onClick={() => { removeAt(side, open.zone, open.i); setOpen(null) }}>Remove</button>
                <button className="btn" onClick={() => setOpen(null)}>Done</button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {adding ? <Picker ad={ad} pic={pic} zone={zone(adding)} onPick={(id) => { if (put(side, adding, { id })) setFlash(`Added ${name(id)} to ${zone(adding).label}.`) }} onClose={() => setAdding(null)} flash={flash} /> : null}
    </main>
  )
}

/** The deck: its size and the top few cards, top first. Tap Show all to see and move any card in it. */
function DeckView({ list, pic, onOpen }: { list: SbCard[]; pic: (id: string) => string; onOpen: (i: number) => void }) {
  const [all, setAll] = useState(false)
  const order = list.map((c, i) => ({ c, i })).reverse()
  const shown = all ? order : order.slice(0, 5)
  return (
    <>
      {shown.map(({ c, i }, n) => (
        <button key={i} className="sbx-card" onClick={() => onOpen(i)}>
          <img src={pic(c.id)} alt="" loading="lazy" />
          {n === 0 ? <em>Top</em> : null}
        </button>
      ))}
      {list.length > 5 ? <button className="sbx-more" onClick={() => setAll(!all)}>{all ? 'Show less' : `Show all ${list.length}`}</button> : null}
    </>
  )
}

/** Search the game's card list and tap cards to add them. Stays open so several cards can be added. */
function Picker({ ad, pic, zone, onPick, onClose, flash }: { ad: Adapter; pic: (id: string) => string; zone: ZoneDef; onPick: (id: string) => void; onClose: () => void; flash: string }) {
  const [q, setQ] = useState('')
  const pool = useMemo(() => ad.cards.filter((c) => !zone.fits || zone.fits(c.id)), [ad, zone])
  const hits = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    return pool.filter((c) => words.every((w) => c.find.includes(w))).slice(0, 60)
  }, [pool, q])
  return (
    <div className="shade sbx-shade" onClick={onClose}>
      <div className="sbx-picker" role="dialog" aria-label={`Add a card to ${zone.label}`} onClick={(e) => e.stopPropagation()}>
        <header>
          <h3>Add to {zone.label}</h3>
          <button className="btn" onClick={onClose}>Done</button>
        </header>
        <input autoFocus value={q} placeholder="Search by name, number or type" onChange={(e) => setQ(e.target.value)} />
        <p className="sbx-note">{flash || `${pool.length} cards can go here. Tap a card to add it; tap again for another copy.`}</p>
        <div className="sbx-grid">
          {hits.map((c) => (
            <button key={c.id} className="sbx-pick" onClick={() => onPick(c.id)} title={c.name}>
              <img src={pic(c.id)} alt="" loading="lazy" />
              <b>{c.name}</b><small>{c.sub}</small>
            </button>
          ))}
          {!hits.length ? <p className="sbx-note">No card matches.</p> : null}
        </div>
        {pool.length > 60 && hits.length === 60 ? <p className="sbx-note">Showing the first 60. Type more of the name to narrow it down.</p> : null}
      </div>
    </div>
  )
}

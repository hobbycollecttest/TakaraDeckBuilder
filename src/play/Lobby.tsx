// The Play page's deck picker in the Public decks style (Jeff 2026-12-19): your decks as binder tiles on the left,
// and on the right the deck you picked, shown like a deck box, above the ways to play it.
import { useState, type CSSProperties, type ReactNode } from 'react'
import '../public-decks.css'
import './lobby.css'

export type DeckChoice = { key: string; label: string; note: string; ids: string[]; error?: string }
export type DeckArt = {
  pic: (id: string) => string
  /** The card on the deck's cover. */
  face: (ids: string[]) => string
  /** The deck's main color, tinting its tile. */
  tint?: (ids: string[]) => string | undefined
  /** Cards never fanned behind the cover (face-down cards, Rush Points). */
  skip?: (id: string) => boolean
}

/** The cards fanned behind a cover: the ones the deck has most copies of. */
export function fanOf(ids: string[], cover: string, count: number, skip?: (id: string) => boolean) {
  const n = new Map<string, number>()
  for (const id of ids) if (id !== cover && !skip?.(id)) n.set(id, (n.get(id) || 0) + 1)
  return [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, count).map(([id]) => id)
}
const tintStyle = (hex?: string) => ({ ['--c' as string]: hex || '#999' }) as CSSProperties

/** Your decks as binder tiles: the cover with two of the deck's cards fanned behind it. */
export function DeckGrid({ choices, picked, onPick, art, note }: { choices: DeckChoice[]; picked: string; onPick: (key: string) => void; art: DeckArt; note?: ReactNode }) {
  const [q, setQ] = useState('')
  const find = q.trim().toLowerCase()
  const list = find ? choices.filter((c) => `${c.label} ${c.note}`.toLowerCase().includes(find)) : choices
  return (
    <section className="blk-decks pl-decks">
      <div className="pl-decks-head">
        <h2>Your deck</h2>
        {choices.length > 8 ? (
          <label className="pl-search">
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>
            <input type="search" value={q} placeholder="Search your decks" aria-label="Search your decks" onChange={(e) => setQ(e.target.value)} />
          </label>
        ) : null}
      </div>
      <ul className="pgrid pl-grid" aria-label="Your decks">
        {list.map((c) => {
          const cover = art.face(c.ids)
          const fan = fanOf(c.ids, cover, 2, art.skip)
          const on = c.key === picked
          return (
            <li key={c.key} className={`pg-tile ${on ? 'on' : ''} ${c.error ? 'off' : ''}`} style={tintStyle(art.tint?.(c.ids))}>
              <button className="pg-hit" aria-pressed={on} disabled={!!c.error} title={c.error || undefined} onClick={() => onPick(c.key)} aria-label={c.label} />
              <div className="pg-art" aria-hidden="true">
                {fan.map((id, i) => <img key={id} className={`pg-back b${i}`} src={art.pic(id)} alt="" loading="lazy" />)}
                {cover ? <img className="pg-cover" src={art.pic(cover)} alt="" loading="lazy" /> : <i className="pt-nocover" />}
              </div>
              <div className="pg-info">
                <b className="pg-name">{c.label}</b>
                <small>{c.error ? 'Not playable yet' : c.note}</small>
              </div>
            </li>
          )
        })}
        {!list.length ? <li className="pl-none">No deck matches “{q}”.</li> : null}
      </ul>
      {note ? <p className="fine">{note}</p> : null}
    </section>
  )
}

/** The right side: the deck you picked, like a deck box, then what you can do with it (the computer, online). */
export function DeckSide({ choice, art, children }: { choice: DeckChoice | undefined; art: DeckArt; children: ReactNode }) {
  const cover = choice ? art.face(choice.ids) : ''
  const fan = choice ? fanOf(choice.ids, cover, 3, art.skip) : []
  return (
    <div className="lobby-right pl-side">
      {choice ? (
        <header className="pl-hero" key={choice.key}>
          <div className="pl-art" aria-hidden="true">
            {fan.map((id, i) => <img key={id} className={`pl-fan f${i}`} src={art.pic(id)} alt="" />)}
            {cover ? <img className="pl-cover" src={art.pic(cover)} alt="" /> : null}
          </div>
          <small>Playing with</small>
          <h2>{choice.label}</h2>
          {choice.note ? <p>{choice.note}</p> : null}
        </header>
      ) : null}
      <div className="pl-body">{children}</div>
    </div>
  )
}

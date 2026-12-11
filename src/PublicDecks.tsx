import { useMemo } from 'react'
import type { CloudDeck, PublicDeck } from './cloud'
import type { Card, Game, View } from './game'
import { MIN_GAMES, winRate, type DeckStats } from './stats'

/** One public deck, ready to show: its cards, the colors it plays and the card on its cover. */
export type PubRow = { d: PublicDeck; cards: { card: Card; n: number }[]; key: string; colors: string[] }

/** Card types never shown fanned behind a cover: they are face-down or flipped cards, not the deck's stars (Jeff 2026-12-11). */
const NOT_SHOWN = ['Trap', 'FLIP']

const hue = (hex?: string) => ({ ['--c' as string]: hex || '#888' })
const when = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })

/** The deck's cover: the card its maker picked, or else the card it leans on most (most copies, then highest level). */
export function coverOf(game: Game, r: PubRow): { card: Card; picked: boolean } | null {
  const picked = r.d.cover ? r.cards.find((e) => e.card.id === r.d.cover) : undefined
  if (picked) return { card: picked.card, picked: true }
  const main = r.cards.filter((e) => e.card.type === game.types[0] && !(game.outside || []).includes(e.card.type))
  const pool = main.length ? main : r.cards
  const best = [...pool].sort((a, b) => b.n - a.n || (game.curve.bucket(b.card) ?? -1) - (game.curve.bucket(a.card) ?? -1))[0]
  return best ? { card: best.card, picked: false } : null
}

/** The cards fanned behind the cover: the deck's other main cards (Cookies, Horobito, Characters) mixed with its best Item, Stage or Extra deck card. */
export function fanOf(game: Game, r: PubRow, cover: Card | undefined, count: number): Card[] {
  const pool = r.cards.filter((e) => e.card.id !== cover?.id && !NOT_SHOWN.includes(e.card.type))
  const rank = (a: { card: Card; n: number }, b: { card: Card; n: number }) => b.n - a.n || (game.curve.bucket(b.card) ?? -1) - (game.curve.bucket(a.card) ?? -1)
  const main = pool.filter((e) => e.card.type === game.types[0]).sort(rank)
  const rest = pool.filter((e) => e.card.type !== game.types[0]).sort(rank)
  const out: Card[] = []
  if (main[0]) out.push(main.shift()!.card)
  if (rest[0]) out.push(rest.shift()!.card)
  for (const e of [...main, ...rest]) { if (out.length >= count) break; out.push(e.card) }
  return out.slice(0, count)
}

function rateText(r?: DeckStats) {
  if (!r) return { main: 'No games', sub: '' }
  const rate = winRate(r)
  return rate ? { main: rate, sub: `${r.g} games` } : { main: `${r.g} played`, sub: `${MIN_GAMES} for a rate` }
}

const Heart = ({ on }: { on: boolean }) => (
  <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" className={on ? 'on' : ''}><path d="M12 20.5s-7.5-4.6-7.5-10.1A4.2 4.2 0 0 1 12 7.9a4.2 4.2 0 0 1 7.5 2.5c0 5.5-7.5 10.1-7.5 10.1z" /></svg>
)

type TableProps = {
  game: Game; rows: PubRow[]; view: View; selected: string | null; results: Record<string, DeckStats>; liked: Record<string, number>
  onSelect: (id: string) => void; onLike: (d: PublicDeck) => void
}

/** The public decks as binder tiles in several columns: each deck's cover with two of its key cards fanned behind. Picking one fills the panel on the right. */
export function PubTable({ game, rows, view, selected, results, liked, onSelect, onLike }: TableProps) {
  return (
    <ul className="pgrid" aria-label="Public decks">
      {rows.map((r) => {
        const cov = coverOf(game, r)
        const keys = fanOf(game, r, cov?.card, 2)
        const rt = rateText(results[r.key])
        const on = r.d.id in liked
        const sel = selected === r.d.id
        return (
          <li key={r.d.id} className={`pg-tile ${sel ? 'on' : ''}`} style={hue(game.tagHex[r.colors[0]])}>
            <button className="pg-hit" aria-pressed={sel} onClick={() => onSelect(r.d.id)} aria-label={`${r.d.name} by ${r.d.author}`} />
            <div className="pg-art" aria-hidden="true">
              {keys.map((c, i) => <img key={c.id} className={`pg-back b${i}`} src={game.img(c, view)} alt="" loading="lazy" />)}
              {cov ? <img className="pg-cover" src={game.img(cov.card, view)} alt="" loading="lazy" /> : <i className="pt-nocover" />}
            </div>
            <div className="pg-info">
              <div className="pg-dots">{r.colors.map((c) => <i key={c} className="dot" style={hue(game.tagHex[c])} title={c} />)}</div>
              <b className="pg-name">{r.d.name}</b>
              <small>by {r.d.author} · {when(r.d.updatedAt)}</small>
              <div className="pg-foot">
                {game.noSim ? null : <span className={`pg-rate ${results[r.key] && winRate(results[r.key]) ? 'has' : ''}`}>{rt.main}</span>}
                <button className={`pt-like ${on ? 'on' : ''}`} aria-pressed={on} title={on ? 'Remove your like' : 'Like this deck'} onClick={() => onLike(r.d)}>
                  <Heart on={on} />{r.d.likes}<span className="sr">{r.d.likes === 1 ? 'like' : 'likes'}</span>
                </button>
              </div>
            </div>
          </li>
        )
      })}
    </ul>
  )
}

type SideProps = {
  game: Game; row: PubRow | null; view: View; results: Record<string, DeckStats>; liked: Record<string, number>; own?: CloudDeck
  onOpen: (d: PublicDeck) => void; onLike: (d: PublicDeck) => void; onCopy: (text: string, note: string) => void; onRead: (c: Card) => void; onUnpublish: (c: CloudDeck) => void; onClose: () => void
  shareUrl: (r: PubRow) => string
}

/** The panel on the right: everything about the deck picked in the table. */
export function PubSide({ game, row, view, results, liked, own, onOpen, onLike, onCopy, onRead, onUnpublish, onClose, shareUrl }: SideProps) {
  const groups = useMemo(() => {
    if (!row) return []
    const sorted = [...row.cards].sort((a, b) => game.deckSort(a.card, b.card))
    return game.types.map((t) => ({ t, rows: sorted.filter((e) => e.card.type === t) })).filter((g) => g.rows.length)
  }, [row, game])
  if (!row) {
    return (
      <aside className="pside empty">
        <div className="ps-empty">
          <div className="ghosts" aria-hidden="true"><i /><i /><i /></div>
          <h3>Pick a deck</h3>
          <p>Choose a deck in the table to see every card, how it has done in real games, and to open your own copy.</p>
        </div>
      </aside>
    )
  }
  const { d } = row
  const cov = coverOf(game, row)
  const r = results[row.key]
  const rate = r ? winRate(r) : ''
  const on = d.id in liked
  const main = row.cards.filter((e) => !(game.outside || []).includes(e.card.type)).reduce((a, e) => a + e.n, 0)
  const beside = row.cards.filter((e) => (game.outside || []).includes(e.card.type)).reduce((a, e) => a + e.n, 0)
  const curve = game.curve.labels.map(() => 0)
  for (const e of row.cards) { const b = game.curve.bucket(e.card); if (b != null) curve[b] += e.n }
  const top = Math.max(1, ...curve)
  const fan = fanOf(game, row, cov?.card, 3)
  const list = [d.name, `${main}/${game.deckSize} cards${beside ? ` + ${beside} ${game.outside![0]}` : ''}`, '', ...[...row.cards].sort((a, b) => game.deckSort(a.card, b.card)).map(({ card, n }) => `${n} ${card.no} ${view === 'jp' && card.jp ? card.jp : card.name}`)].join('\n')

  return (
    <aside className="pside" aria-label={`Deck: ${d.name}`}>
      <button className="ps-close" onClick={onClose} aria-label="Close">×</button>
      <header className="ps-hero">
        {cov ? (
          <div className="ps-art">
            {fan.map((c, i) => <img key={c.id} className={`ps-fan f${i}`} src={game.img(c, view)} alt="" aria-hidden="true" />)}
            <img className="ps-cover" src={game.img(cov.card, view, true)} alt={`Cover: ${cov.card.name}`} onClick={() => onRead(cov.card)} />
          </div>
        ) : null}
        <div className="ps-title">
          <h2>{d.name}</h2>
          <p>by <b>{d.author}</b> · updated {when(d.updatedAt)}</p>
          <div className="ps-dots">{row.colors.map((c) => <span key={c}><i className="dot" style={hue(game.tagHex[c])} />{c}</span>)}</div>
        </div>
      </header>

      {game.noSim ? null : <dl className="ps-stats">
        {game.noSim ? null : <div><dt>Win rate</dt><dd>{rate || '–'}</dd></div>}
        {game.noSim ? null : <div><dt>Games</dt><dd>{r ? r.g : 0}</dd></div>}
        <div><dt>Likes</dt><dd>{d.likes}</dd></div>
      </dl>}

      <div className="ps-actions">
        <button className="btn" onClick={() => onOpen(d)}>Open in deck builder</button>
        <button className={`ps-like ${on ? 'on' : ''}`} aria-pressed={on} onClick={() => onLike(d)} title={on ? 'Remove your like' : 'Like this deck'}><Heart on={on} />{on ? 'Liked' : 'Like'} <span className="ps-n">{d.likes}</span></button>
        <button className="ps-ghost" onClick={() => onCopy(list, 'Deck list copied')}>Copy list</button>
        <button className="ps-ghost" onClick={() => onCopy(shareUrl(row), 'Share link copied')}>Share link</button>
        {own ? <button className="link" onClick={() => onUnpublish(own)}>Remove from public</button> : null}
      </div>

      <div className="ps-curve">
        <h3>{game.curve.title}</h3>
        <div className="curve" style={{ gridTemplateColumns: `repeat(${curve.length}, 1fr)` }}>
          {curve.map((n, i) => (
            <div key={i} className="col"><span>{n || ''}</span><i style={{ height: `${(n / top) * 100}%` }} /><em>{game.curve.labels[i]}</em></div>
          ))}
        </div>
      </div>

      {groups.map((g) => (
        <section key={g.t} className="ps-group">
          <h3>{g.t} <span>{g.rows.reduce((a, e) => a + e.n, 0)}</span></h3>
          <div className="ps-grid">
            {g.rows.map((e) => (
              <button key={e.card.id} className="ps-card" onClick={() => onRead(e.card)} aria-label={`${e.n} ${e.card.name}`}>
                <img src={game.img(e.card, view)} alt={e.card.name} width={300} height={419} />
                <span className="qty">{e.n}</span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </aside>
  )
}

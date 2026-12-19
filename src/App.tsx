import { Fragment, useEffect, useMemo, useState } from 'react'
import { LangMenu } from './LangPicker'
import { authReady, currentAccount, signInWithGoogle, signOut, type Account } from './auth'
import { renderDeckImage } from './deckImage'
import { ApiError, deleteDeck, getUnlocks, likeDeck, listDecks, listLiked, listPublicDecks, saveDeck as saveCloudDeck, saveUsername, unlockCard, type CloudDeck, type PublicDeck } from './cloud'
import { TICKET, WINS_PER_TICKET, baseOf, downgrade, isAlt, isLocked, ownedOf, rememberOwned, type Owned, type Unlocks } from './unlocks'
import { importList } from './importList'
import { PubSide, PubTable } from './PublicDecks'
import { GamesBar, store, type Card, type Deck, type Game, type View } from './game'
import { deckKeyOf, deckStats, MIN_GAMES, matchupStats, winRate, type DeckStats, type MatchupStats } from './stats'

type Saved = { id: string; name: string; deck: Deck; at: number; cover?: string }
type Picked = Record<string, Set<string>>

const encodeDeck = (deck: Deck) =>
  Object.entries(deck)
    .filter(([, n]) => n > 0)
    .map(([id, n]) => `${id}.${n}`)
    .join('~')
function readHash(known: Map<string, Card>, maxCopies: number): { deck: Deck; name: string; cover: string } | null {
  const params = new URLSearchParams(location.hash.slice(1))
  const d = params.get('d')
  if (!d) return null
  const deck: Deck = {}
  for (const part of d.split('~')) {
    const [id, n] = part.split('.')
    const qty = Number(n)
    if (known.has(id) && Number.isInteger(qty) && qty > 0) deck[id] = Math.min(qty, maxCopies)
  }
  const c = params.get('c') || ''
  return { deck, name: params.get('n') || '', cover: c in deck ? c : '' }
}

function toggle<T>(set: Set<T> | undefined, value: T) {
  const next = new Set(set)
  if (next.has(value)) next.delete(value)
  else next.add(value)
  return next
}
const hue = (color: string) => ({ '--c': color }) as React.CSSProperties

/** Page buttons that fit one line: first, last and the pages around the current one. -1 marks a gap. */
function pageList(page: number, pages: number): number[] {
  if (pages <= 7) return Array.from({ length: pages }, (_, i) => i)
  const from = Math.max(1, Math.min(page - 1, pages - 5))
  const to = Math.min(pages - 2, Math.max(page + 1, 4))
  const out = [0]
  if (from > 1) out.push(-1)
  for (let i = from; i <= to; i++) out.push(i)
  if (to < pages - 2) out.push(-1)
  out.push(pages - 1)
  return out
}

export default function App({ game }: { game: Game }) {
  const CARDS = game.cards
  const BY_ID = useMemo(() => new Map(CARDS.map((c) => [c.id, c])), [CARDS])
  const DECK_SIZE = game.deckSize
  const MAX_COPIES = game.maxCopies
  const TYPES = game.types
  const img = game.img
  // HORO-BEAT keeps its original storage names so nobody loses the deck they were building.
  const key = (name: string) => `${game.key === 'horobeat' ? 'hb' : game.key}.${name}`
  const shared = useMemo(() => readHash(BY_ID, MAX_COPIES), [])
  const [view, setView] = useState<View>(() => store.get<View>(key('view'), 'en'))
  const [deck, setDeck] = useState<Deck>(() => shared?.deck ?? store.get<Deck>(key('deck'), {}))
  const [name, setName] = useState(() => shared?.name || store.get(key('name'), ''))
  // The cover card: the one card the player features on the deck. Empty means none chosen.
  const [cover, setCover] = useState(() => (shared ? shared.cover : store.get(key('cover'), '')))
  const [saved, setSaved] = useState<Saved[]>(() => store.get<Saved[]>(key('saved'), []))
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<Picked>({})
  const [sort, setSort] = useState('number')
  const [page, setPage] = useState(0)
  const [open, setOpen] = useState<Card | null>(null)
  const [panel, setPanel] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  // Desktop shows the first two filters; the rest open on request.
  const [moreFilters, setMoreFilters] = useState(false)
  const [note, setNote] = useState('')
  const [account, setAccount] = useState<Account | null>(null)
  // Art Tickets and unlocked alternate art (src/unlocks.ts). Null until known, so nothing is swapped too early.
  const [unlocks, setUnlocks] = useState<Unlocks | null>(null)
  const owned: Owned | null = useMemo(() => (unlocks ? ownedOf(unlocks) : null), [unlocks])
  const locked = (c: Card) => owned !== null && isLocked(game.key, c.id, owned)
  const [cloud, setCloud] = useState<CloudDeck[]>([])
  const [cloudId, setCloudId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Decks are public unless the player unticks the box; only complete decks are ever published.
  const [isPublic, setIsPublic] = useState(true)
  const [username, setUsername] = useState('')
  const [nameDialog, setNameDialog] = useState(false)
  const [nameDraft, setNameDraft] = useState('')
  const [nameError, setNameError] = useState('')
  const [pq, setPq] = useState('')
  const [pColors, setPColors] = useState(new Set<string>())
  const [pSort, setPSort] = useState('newest')
  const [mode, setMode] = useState<'build' | 'browse' | 'matchups'>(() => { const s = new URLSearchParams(location.search).get('show'); return s === 'decks' ? 'browse' : (s === 'matchups' || s === 'week') ? 'matchups' : 'build' })
  // Win/loss records from online and Expert games, by deck key.
  const [results, setResults] = useState<Record<string, DeckStats>>({})
  const [matchups, setMatchups] = useState<MatchupStats | null>(null)
  const [matchupsError, setMatchupsError] = useState('')
  const [publicDecks, setPublicDecks] = useState<PublicDeck[] | null>(null)
  const [publicError, setPublicError] = useState('')
  const [liked, setLiked] = useState<Record<string, number>>({})
  // The public deck shown in the panel on the right.
  const [pubPick, setPubPick] = useState<string | null>(null)
  // Preview: three looks for the public decks, to pick one from.
  const [picture, setPicture] = useState<{ url: string; blob: Blob } | null>(null)
  const [drawing, setDrawing] = useState(false)
  // Automatic deck builder: what it added (marked Auto), the deck before it, and its suggestions.
  const [autoAdded, setAutoAdded] = useState<Deck>({})
  const [beforeFill, setBeforeFill] = useState<Deck | null>(null)
  const [tips, setTips] = useState<{ id: string; why: string; syn: string[] }[] | null>(null)
  const [autoBusy, setAutoBusy] = useState(false)
  const [importing, setImporting] = useState(false)
  const [importText, setImportText] = useState('')
  const [importError, setImportError] = useState('')

  useEffect(() => store.set(key('view'), view), [view])
  useEffect(() => store.set(key('deck'), deck), [deck])
  useEffect(() => { if (!Object.keys(deck).length) { setAutoAdded({}); setTips(null); setBeforeFill(null) } }, [deck])
  useEffect(() => store.set(key('name'), name), [name])
  useEffect(() => store.set(key('cover'), cover), [cover])
  // A card taken out of the deck can no longer be its cover.
  useEffect(() => { if (cover && !deck[cover]) setCover('') }, [deck])
  useEffect(() => store.set(key('saved'), saved), [saved])
  // Alternate art that is not unlocked is swapped for the normal art, in the deck being built and in decks saved on this device.
  // Whatever way a card got in (a saved deck, a link, an import, a public deck, Auto fill), it is caught here.
  useEffect(() => {
    if (!owned) return
    const r = downgrade(game.key, deck, owned)
    if (r.changed) {
      setDeck(r.deck)
      if (cover && isLocked(game.key, cover, owned)) setCover(baseOf(game.key, cover))
      setNote(`${r.changed} alternate art card${r.changed === 1 ? ' was' : 's were'} swapped for the normal art. Unlock them with ${TICKET}s.`)
    }
  }, [deck, owned])
  useEffect(() => {
    if (!owned) return
    let any = false
    const next = saved.map((x) => { const r = downgrade(game.key, x.deck, owned); if (r.changed) any = true; return r.changed ? { ...x, deck: r.deck } : x })
    if (any) setSaved(next)
  }, [owned])
  useEffect(() => {
    if (shared) history.replaceState(null, '', location.pathname)
  }, [shared])
  useEffect(() => {
    let live = true
    currentAccount().then((a) => {
      if (!live) return
      setAccount(a)
      // Players without an account have unlocked nothing.
      if (!a) { setUnlocks({ wins: 0, tickets: 0, cards: [] }); rememberOwned(game.key, null) }
      else getUnlocks(game.key).then((u) => { rememberOwned(game.key, u); if (live) setUnlocks(u) }).catch(() => {})
    })
    return () => {
      live = false
    }
  }, [])
  useEffect(() => {
    if (mode === 'build') return
    setPublicError('')
    listPublicDecks(game.key)
      .then(setPublicDecks)
      .catch((e: Error) => setPublicError(e.message))
  }, [mode])
  // Numbers for every public deck once the list is in.
  useEffect(() => {
    if (!publicDecks?.length) return
    deckStats(game.key, publicDecks.map((d) => deckKeyOf(d.cards))).then((r) => setResults((all) => ({ ...all, ...r }))).catch(() => {})
  }, [publicDecks])
  useEffect(() => {
    if (mode !== 'matchups' || matchups) return
    setMatchupsError('')
    matchupStats(game.key).then(setMatchups).catch((e: Error) => setMatchupsError(e.message))
  }, [mode])
  useEffect(() => {
    if (!account) return setLiked({})
    if (mode !== 'browse') return
    listLiked(game.key).then(setLiked).catch(() => {})
  }, [mode, account])
  useEffect(() => {
    if (!account) {
      setCloud([])
      setUsername('')
      return
    }
    listDecks(game.key)
      .then((r) => {
        setCloud(r.decks)
        setUsername(r.username)
      })
      .catch((e: Error) => setNote(e.message))
  }, [account])
  useEffect(() => {
    if (!note) return
    const t = setTimeout(() => setNote(''), 2200)
    return () => clearTimeout(t)
  }, [note])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setNameDialog(false)
      setOpen(null)
      closePicture()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const byName = useMemo(() => {
    const m = new Map<string, number>()
    for (const [id, n] of Object.entries(deck)) {
      const c = BY_ID.get(id)
      if (c) m.set(game.copyKey(c), (m.get(game.copyKey(c)) || 0) + n)
    }
    return m
  }, [deck])
  const byType = useMemo(() => {
    const m = new Map<string, number>()
    for (const [id, n] of Object.entries(deck)) {
      const c = BY_ID.get(id)
      if (c) m.set(c.type, (m.get(c.type) || 0) + n)
    }
    return m
  }, [deck])
  // Cards kept beside the deck (CookieRun's Extra Deck) are counted on their own.
  const outside = (c?: Card) => Boolean(c && game.outside?.includes(c.type))
  const total = useMemo(() => Object.entries(deck).reduce((a, [id, n]) => a + (outside(BY_ID.get(id)) ? 0 : n), 0), [deck])
  const beside = useMemo(() => Object.entries(deck).reduce((a, [id, n]) => a + (outside(BY_ID.get(id)) ? n : 0), 0), [deck])
  const any = total + beside
  // The deck being built: its key, and its numbers once it is complete. Waits a moment so editing stays quick.
  const deckId = useMemo(() => (total === game.deckSize ? deckKeyOf(deck) : ''), [deck, total])
  useEffect(() => {
    if (!deckId || results[deckId]) return
    const t = setTimeout(() => { deckStats(game.key, [deckId]).then((r) => setResults((all) => ({ ...all, ...r }))).catch(() => {}) }, 700)
    return () => clearTimeout(t)
  }, [deckId])
  const copies = (c: Card) => byName.get(game.copyKey(c)) || 0
  const typeFull = (c: Card) => game.typeLimits[c.type] != null && (byType.get(c.type) || 0) >= game.typeLimits[c.type]
  const canAdd = (c: Card) => copies(c) < MAX_COPIES && !typeFull(c)

  function change(c: Card, delta: number) {
    setBeforeFill(null)
    setDeck((d) => {
      const cur = d[c.id] || 0
      if (delta > 0 && (!canAdd(c) || locked(c))) return d
      const next = Math.max(0, cur + delta)
      const copy = { ...d }
      if (next) copy[c.id] = next
      else delete copy[c.id]
      return copy
    })
  }

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase()
    const active = game.filters.filter((f) => picked[f.key]?.size)
    const out = CARDS.filter((c) => active.every((f) => f.values(c).some((v) => picked[f.key].has(v))) && (!needle || game.search(c).toLowerCase().includes(needle)))
    return out.sort((game.sorts.find((x) => x.key === sort) || game.sorts[0]).cmp)
  }, [q, picked, sort])

  const entries = useMemo(
    () =>
      Object.entries(deck)
        .map(([id, n]) => ({ card: BY_ID.get(id)!, n }))
        .filter((e) => e.card)
        .sort((a, b) => game.deckSort(a.card, b.card)),
    [deck],
  )
  const stats = useMemo(() => {
    const curve = game.curve.labels.map(() => 0)
    const tag: Record<string, number> = {}
    for (const { card, n } of entries) {
      const slot = game.curve.bucket(card)
      if (slot != null) curve[slot] += n
      for (const t of game.tagsOf(card)) tag[t] = (tag[t] || 0) + n
    }
    return { curve, tag, extra: game.extraStats(entries) }
  }, [entries])

  const PAGE = 50
  const pages = Math.ceil(list.length / PAGE)
  const shown = list.slice(page * PAGE, (page + 1) * PAGE)
  useEffect(() => setPage(0), [list])
  function goPage(n: number) {
    setPage(n)
    document.querySelector('.pool')?.scrollIntoView({ block: 'start' })
  }
  const anyFilter = q || Object.values(picked).some((v) => v.size)
  function clearFilters() {
    setPicked({})
    setQ('')
  }
  const pick = (k: string, value: string) => setPicked((p) => ({ ...p, [k]: toggle(p[k], value) }))

  async function copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(text)
      setNote(done)
    } catch {
      setNote('Copy was blocked by the browser')
    }
  }
  const shareUrl = () => `${location.origin}${location.pathname}#d=${encodeDeck(deck)}${name ? `&n=${encodeURIComponent(name)}` : ''}${cover ? `&c=${encodeURIComponent(cover)}` : ''}`
  const textList = () =>
    [name || 'Untitled deck', `${total}/${DECK_SIZE} cards${beside ? ` + ${beside} ${game.outside![0]}` : ''}`, '', ...entries.map(({ card, n }) => `${n} ${card.no} ${view === 'jp' && card.jp ? card.jp : card.name}`)].join('\n')

  async function saveDeck() {
    if (!any || busy) return
    const label = name.trim() || 'Untitled deck'
    if (account) {
      const publish = isPublic && total === DECK_SIZE
      if (publish && !username) return askUsername('Choose a username first. It is the name shown on your public decks.')
      setBusy(true)
      try {
        const saved = await saveCloudDeck({ game: game.key, id: cloudId ?? undefined, name: label, cards: deck, isPublic: publish, cover })
        setCloudId(saved.id)
        setCloud((all) => [saved, ...all.filter((d) => d.id !== saved.id)])
        setNote(saved.isPublic ? `Saved "${saved.name}" as a public deck` : `Saved "${saved.name}" to your account`)
      } catch (e) {
        if (e instanceof ApiError && e.needsUsername) askUsername(e.message)
        else setNote((e as Error).message)
      } finally {
        setBusy(false)
      }
      return
    }
    setSaved((s) => [{ id: String(Date.now()), name: label, deck, at: Date.now(), cover }, ...s.filter((x) => x.name !== label)].slice(0, 30))
    setNote(`Saved "${label}" on this device`)
  }

  const fileName = () => `${(name.trim() || `${game.key}-deck`).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `${game.key}-deck`}.png`
  async function makePicture() {
    if (!any || drawing) return
    setDrawing(true)
    try {
      const blob = await renderDeckImage({
        cover: cover && BY_ID.get(cover) ? (game.deckPic ? game.deckPic(BY_ID.get(cover)!) : img(BY_ID.get(cover)!, view)) : undefined,
        name: name.trim(),
        brand: game.fullName.toUpperCase(),
        curveLabels: game.curve.labels,
        legal,
        total,
        size: DECK_SIZE,
        curve: stats.curve,
        groups: TYPES.map((t) => {
          const rows = entries.filter((e) => e.card.type === t)
          return { label: t, count: rows.reduce((a, r) => a + r.n, 0), cards: rows.map((r) => ({ src: game.deckPic ? game.deckPic(r.card) : img(r.card, view), qty: r.n })) }
        }),
        colors: game.tags.filter((c) => (stats.tag[c] || 0) >= game.tagMin).map((c) => ({ label: c, color: game.tagHex[c], count: stats.tag[c] })),
        site: location.host,
      })
      setPicture((old) => {
        if (old) URL.revokeObjectURL(old.url)
        return { url: URL.createObjectURL(blob), blob }
      })
    } catch (e) {
      setNote((e as Error).message)
    } finally {
      setDrawing(false)
    }
  }
  function closePicture() {
    setPicture((old) => {
      if (old) URL.revokeObjectURL(old.url)
      return null
    })
  }
  const pictureFile = () => (picture ? new File([picture.blob], fileName(), { type: 'image/png' }) : null)
  const canShare = () => {
    const f = pictureFile()
    return Boolean(f && navigator.canShare?.({ files: [f] }))
  }
  async function sharePicture() {
    const f = pictureFile()
    if (!f) return
    try {
      await navigator.share({ files: [f], title: name.trim() || `${game.fullName} deck` })
    } catch {
      /* the share sheet was closed */
    }
  }

  // Paste a deck list as text and load it as the current deck.
  function runImport() {
    const r = importList(importText, game)
    if (!Object.keys(r.deck).length) { setImportError(r.notFound.length ? `None of these lines matched a card: ${r.notFound.slice(0, 3).join(', ')}` : 'Paste a deck list first, one card per line, like "4 BS13-016 General Jujube Cookie".'); return }
    if (any && !window.confirm('Replace the deck you are building with the imported list?')) return
    setDeck(r.deck)
    setCover('')
    if (r.title) setName(r.title)
    setCloudId(null)
    setIsPublic(true)
    setImporting(false)
    setImportText('')
    setImportError('')
    const extra = r.notFound.length ? ` Not found: ${r.notFound.slice(0, 3).join(', ')}${r.notFound.length > 3 ? ` and ${r.notFound.length - 3} more` : ''}.` : ''
    const cut = r.trimmed.length ? ` Over the limit, cut: ${r.trimmed.slice(0, 2).join(', ')}.` : ''
    setNote(`Imported ${r.cards} cards.${extra}${cut}`)
  }

  // The saved public decks teach the builder which cards players run together. Loaded once, only when asked.
  async function publicCards(): Promise<Deck[]> {
    if (publicDecks) return publicDecks.map((d) => d.cards)
    try {
      const all = await listPublicDecks(game.key)
      setPublicDecks(all)
      return all.map((d) => d.cards)
    } catch {
      return []
    }
  }
  async function autoFill() {
    if (!game.auto || !any) return
    setAutoBusy(true)
    try {
      const [lib, pubs] = await Promise.all([game.auto(), publicCards()])
      const r = lib.fill(deck, pubs)
      const n = Object.values(r.added).reduce((a, b) => a + b, 0)
      if (!n) { setNote(r.notes[0] || 'Nothing to add: the deck is already full.'); return }
      setBeforeFill(deck)
      setDeck(r.deck)
      setAutoAdded(r.added)
      setTips(null)
      setNote(`Added ${n} cards. The ones marked Auto were picked for you. Swap any of them.`)
    } finally {
      setAutoBusy(false)
    }
  }
  function undoFill() {
    if (!beforeFill) return
    setDeck(beforeFill)
    setBeforeFill(null)
    setAutoAdded({})
    setNote('Fill undone')
  }
  async function showTips() {
    if (tips) { setTips(null); return }
    if (!game.auto || !any) return
    setAutoBusy(true)
    try {
      const [lib, pubs] = await Promise.all([game.auto(), publicCards()])
      // Cards that work with the picks first, then other good cards for the deck.
      const all = lib.suggest(deck, pubs)
      setTips([...all.filter((t) => t.syn.length).slice(0, 12), ...all.filter((t) => !t.syn.length).slice(0, 6)])
    } finally {
      setAutoBusy(false)
    }
  }

  // Spends one Art Ticket on this alternate art.
  async function unlockArt(c: Card) {
    if (!account) return setNote(`Sign in, then win ${WINS_PER_TICKET} games against Expert or online to earn an ${TICKET} for ${game.title}`)
    if (!unlocks || unlocks.tickets < 1) {
      const left = WINS_PER_TICKET - ((unlocks?.wins ?? 0) % WINS_PER_TICKET)
      return setNote(`No ${TICKET}s yet. ${left} more win${left === 1 ? '' : 's'} in ${game.title} against Expert or online earns one.`)
    }
    if (!window.confirm(`Use 1 ${TICKET} to unlock this art of ${c.name}? You have ${unlocks.tickets}.`)) return
    try {
      const u = await unlockCard(game.key, c.id)
      rememberOwned(game.key, u)
      setUnlocks(u)
      setNote(`Unlocked ${c.name}. It is yours for good.`)
    } catch (e) {
      setNote((e as Error).message)
    }
  }

  // A new deck is a blank one with no link to a saved deck, so saving it never overwrites the previous deck.
  function newDeck() {
    if (any && !window.confirm('Start a new deck? Any changes you have not saved will be lost.')) return
    setDeck({})
    setName('')
    setCover('')
    setCloudId(null)
    setIsPublic(true)
    setNote('Started a new deck')
  }

  function askUsername(message = '') {
    setNameDraft(username)
    setNameError(message)
    setNameDialog(true)
  }
  async function submitUsername() {
    const value = nameDraft.trim()
    if (!/^[A-Za-z0-9_.-]{3,20}$/.test(value)) return setNameError('Use 3 to 20 letters, numbers, dots, dashes or underscores.')
    setBusy(true)
    try {
      setUsername(await saveUsername(value))
      setNameDialog(false)
      setNote(`Your username is ${value}`)
    } catch (e) {
      setNameError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const publicShown = useMemo(() => {
    if (!publicDecks) return []
    // A deck you just took out of the public list stays hidden even if the list is a minute old.
    const hidden = new Set(cloud.filter((c) => !c.isPublic).map((c) => c.id))
    const needle = pq.trim().toLowerCase()
    const rows = publicDecks
      .filter((d) => !hidden.has(d.id))
      .map((d) => ({ ...d, likes: liked[d.id] ?? d.likes }))
      .map((d) => {
        const cards = Object.entries(d.cards)
          .map(([id, n]) => ({ card: BY_ID.get(id), n }))
          .filter((e): e is { card: Card; n: number } => Boolean(e.card))
        return { d, cards, key: deckKeyOf(d.cards), colors: game.tags.filter((t) => cards.reduce((a, e) => a + (game.tagsOf(e.card).includes(t) ? e.n : 0), 0) >= game.tagMin) }
      })
      .filter(
        (r) =>
          [...pColors].every((c) => r.colors.includes(c)) &&
          (!needle || `${r.d.name} ${r.d.author} ${r.cards.map((e) => `${e.card.name} ${e.card.jp} ${e.card.no}`).join(' ')} ${r.colors.join(' ')}`.toLowerCase().includes(needle)),
      )
    if (pSort === 'name') rows.sort((a, b) => a.d.name.localeCompare(b.d.name))
    if (pSort === 'author') rows.sort((a, b) => a.d.author.localeCompare(b.d.author) || a.d.name.localeCompare(b.d.name))
    if (pSort === 'likes') rows.sort((a, b) => b.d.likes - a.d.likes)
    if (pSort === 'wins') {
      // Decks with enough games first, best win rate on top; the rest by how many games they have.
      const rate = (k: string) => { const r = results[k]; return r && r.g >= MIN_GAMES ? r.w / r.g : -1 }
      rows.sort((a, b) => rate(b.key) - rate(a.key) || (results[b.key]?.g ?? 0) - (results[a.key]?.g ?? 0))
    }
    return rows
  }, [publicDecks, pq, pColors, pSort, liked, cloud, results])

  // On a wide screen the panel always shows a deck: the one picked, or the first in the table.
  const wide = typeof window !== 'undefined' && window.matchMedia('(min-width: 1181px)').matches
  const pubRow = publicShown.find((r) => r.d.id === pubPick) ?? (wide ? publicShown[0] ?? null : null)

  async function toggleLike(d: PublicDeck) {
    if (!account) return setNote('Sign in to like decks')
    const on = !(d.id in liked)
    const before = liked
    const setCount = (n: number) => {
      setLiked((all) => {
        const next = { ...all }
        if (on) next[d.id] = n
        else delete next[d.id]
        return next
      })
      if (!on) setPublicDecks((all) => all && all.map((x) => (x.id === d.id ? { ...x, likes: n } : x)))
    }
    setCount(Math.max(0, d.likes + (on ? 1 : -1)))
    try {
      setCount((await likeDeck(d.id, on)).likes)
    } catch (e) {
      setLiked(before)
      setNote((e as Error).message)
    }
  }
  // Takes your own deck out of the public list. It stays in your account as a private deck.
  async function unpublish(own: CloudDeck) {
    if (!window.confirm(`Remove "${own.name}" from public decks? It stays in your account as a private deck.`)) return
    try {
      const saved = await saveCloudDeck({ game: game.key, id: own.id, name: own.name, cards: own.cards, isPublic: false, cover: own.cover })
      setCloud((all) => all.map((c) => (c.id === saved.id ? saved : c)))
      setNote(`Removed "${saved.name}" from public decks`)
    } catch (e) {
      setNote((e as Error).message)
    }
  }

  // Opening someone's public deck gives you your own copy; saving it never changes theirs.
  function openPublic(d: PublicDeck) {
    if (any && !window.confirm(`Open "${d.name}"? Any changes you have not saved will be lost.`)) return
    const copy: Deck = {}
    for (const [id, n] of Object.entries(d.cards)) if (BY_ID.has(id)) copy[id] = n
    setDeck(copy)
    setName(d.name)
    setCover(d.cover && copy[d.cover] ? d.cover : '')
    setCloudId(null)
    // A copy of someone else's deck stays private unless you choose to publish it.
    setIsPublic(false)
    setMode('build')
    setPanel(true)
    setNote(`Opened a copy of "${d.name}"`)
  }

  async function removeCloud(d: CloudDeck) {
    if (!window.confirm(`Delete "${d.name}" from your account?`)) return
    try {
      await deleteDeck(d.id)
      setCloud((all) => all.filter((x) => x.id !== d.id))
      if (cloudId === d.id) setCloudId(null)
    } catch (e) {
      setNote((e as Error).message)
    }
  }
  async function leave() {
    await signOut()
    setAccount(null)
    setCloudId(null)
    setIsPublic(true)
  }

  const overType = Object.entries(game.typeLimits).find(([t, max]) => (byType.get(t) || 0) > max)
  const ruleBreak = game.deckRule ? game.deckRule(entries) : null
  const legal = total === DECK_SIZE && !overType && !ruleBreak
  const status = overType
    ? `Too many ${overType[0]} cards: ${byType.get(overType[0])} of ${overType[1]} allowed`
    : ruleBreak ? ruleBreak
    : total === DECK_SIZE ? 'Deck is legal' : total < DECK_SIZE ? `${DECK_SIZE - total} more to reach ${DECK_SIZE}` : `${total - DECK_SIZE} over the ${DECK_SIZE}-card limit`
  const maxCurve = Math.max(1, ...stats.curve)

  return (
    <div className="app">
      <GamesBar current={game.key} />
      <header className="top">
        <a className="brand" href={game.path}>
          <span className="brand-game">{game.title}</span>
          <span className="brand-tool">Deck Builder</span>
        </a>
        <LangMenu {...(game.oneLanguage ? {} : { view, setView })} />
        {authReady ? (
          account ? (
            <div className="who">
              <button className="name" onClick={() => askUsername()} title="Change your username">{username || 'Set username'}</button>
              <button onClick={leave}>Sign out</button>
            </div>
          ) : (
            <button className="signin" onClick={() => signInWithGoogle().catch((e: unknown) => setNote(signInProblem(e)))}>
              <span className="si-long">Sign in with Google</span><span className="si-short">Sign in</span>
            </button>
          )
        ) : null}
        {account && unlocks && !unlocks.all ? (
          <span className="tickets" title={`Every ${WINS_PER_TICKET} ${game.title} wins against Expert or online earn 1 ${TICKET}. Use it to unlock an alternate art in ${game.title}.`}>
            <b>{unlocks.tickets}</b> {TICKET}{unlocks.tickets === 1 ? '' : 's'}
            <small>{unlocks.wins % WINS_PER_TICKET}/{WINS_PER_TICKET} wins</small>
          </span>
        ) : null}
        <button className="deck-toggle" onClick={() => setPanel(true)}>
          Deck <b>{total}</b>/{DECK_SIZE}
        </button>
      </header>

      <nav className="tabs" aria-label="Sections">
        <button className={mode === 'build' ? 'on' : ''} onClick={() => setMode('build')}>Deck builder</button>
        <button className={mode === 'browse' ? 'on' : ''} onClick={() => setMode('browse')}>Public decks</button>
        <button className={mode === 'matchups' ? 'on' : ''} onClick={() => setMode('matchups')}>Matchups</button>
        {game.links.map((l) => <a key={l.href} href={l.href}>{l.label}</a>)}
      </nav>

      <div className={`layout ${mode !== 'build' ? 'browse' : ''}`}>
        <aside className={`filters ${filtersOpen ? 'show' : ''} ${moreFilters ? 'more' : ''}`}>
          <div className="filters-head">
            <h2>Filters</h2>
            <button className="link" onClick={() => setFiltersOpen(false)}>Done</button>
          </div>
          {game.filters.map((f) => (
            <Group key={f.key} title={f.title}>
              {f.kind === 'chips' ? (
                <div className="chips">
                  {f.options.map((o) => (
                    <button key={o} className={`chip ${picked[f.key]?.has(o) ? 'on' : ''}`} style={hue(game.tagHex[o])} onClick={() => pick(f.key, o)}>
                      <i />{o}
                    </button>
                  ))}
                </div>
              ) : f.kind === 'checks' ? (
                f.options.map((o) => <Check key={o} label={f.label ? f.label(o) : o} on={Boolean(picked[f.key]?.has(o))} onChange={() => pick(f.key, o)} />)
              ) : f.kind === 'nums' ? (
                <div className="costs" style={f.cols ? { gridTemplateColumns: `repeat(${f.cols}, 1fr)` } : undefined}>
                  {f.options.map((o) => (
                    <button key={o} className={picked[f.key]?.has(o) ? 'on' : ''} onClick={() => pick(f.key, o)}>{f.label ? f.label(o) : o}</button>
                  ))}
                </div>
              ) : (
                <select value={[...(picked[f.key] || [])][0] || ''} onChange={(e) => setPicked((p) => ({ ...p, [f.key]: new Set(e.target.value ? [e.target.value] : []) }))}>
                  <option value="">Any {f.title.toLowerCase()}</option>
                  {f.options.map((o) => <option key={o}>{o}</option>)}
                </select>
              )}
            </Group>
          ))}
          {game.filters.length > 2 ? (() => {
            const hidden = game.filters.slice(2).reduce((a, f) => a + (picked[f.key]?.size || 0), 0)
            return (
              <button className="more-filters" onClick={() => setMoreFilters((v) => !v)} aria-expanded={moreFilters}>
                {moreFilters ? 'Fewer filters' : 'More filters'}{!moreFilters && hidden ? <b>{hidden}</b> : null}
                <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d={moreFilters ? 'M2 8l4-4 4 4' : 'M2 4l4 4 4-4'} /></svg>
              </button>
            )
          })() : null}
        </aside>

        <main className="pool">
          <div className="toolbar">
            <input type="search" placeholder="Search name, number or card text" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className={`only-small filt ${anyFilter ? 'has' : ''}`} onClick={() => setFiltersOpen((v) => !v)} aria-expanded={filtersOpen}>Filters</button>
            <label className="sort">
              Sort
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                {game.sorts.map((o) => <option key={o.key} value={o.key}>{o.label}</option>)}
              </select>
            </label>
          </div>
          {owned !== 'all' ? (
            <p className="art-note">
              <LockIcon /> <b>Alternate art is locked.</b> Win {WINS_PER_TICKET} {game.title} games against the Expert computer or in a random online match (casual or ranked) to earn 1 {TICKET}. Each ticket unlocks one alternate art for good.
              {account && unlocks ? <> You have <b>{unlocks.tickets}</b> {TICKET}{unlocks.tickets === 1 ? '' : 's'} and {unlocks.wins % WINS_PER_TICKET} of {WINS_PER_TICKET} wins toward the next.</> : authReady && !account ? <> Sign in so your wins count.</> : null}
            </p>
          ) : null}
          <div className="count">
            {list.length > PAGE ? `${page * PAGE + 1} to ${Math.min(list.length, (page + 1) * PAGE)} of ${list.length} cards` : `${list.length} of ${CARDS.length} cards`}
            {anyFilter ? <button className="link" onClick={clearFilters}>Clear filters</button> : null}
          </div>
          {list.length === 0 ? (
            <p className="empty">No cards match. Try removing a filter.</p>
          ) : (
            <div className="grid">
              {shown.map((c) => {
                const n = deck[c.id] || 0
                const lock = locked(c)
                return (
                  <div key={c.id} className={`tile ${n ? 'in' : ''} ${lock ? 'locked' : ''}`}>
                    <button className="art" onClick={() => setOpen(c)} aria-label={`Details for ${c.name}`}>
                      <img src={img(c, view)} alt={c.name} loading="lazy" width={300} height={419} />
                      {n ? <span className="qty">{n}</span> : null}
                      {lock ? <span className="lock-tag"><LockIcon /> Alternate art</span> : isAlt(game.key, c.id) && owned !== 'all' ? <span className="lock-tag open">Unlocked</span> : null}
                    </button>
                    {lock ? (
                      <button className="unlock" onClick={() => unlockArt(c)}>Unlock for 1 {TICKET}</button>
                    ) : <div className="stepper">
                      <button onClick={() => change(c, -1)} disabled={!n} aria-label={`Remove ${c.name}`}>−</button>
                      <span>{MAX_COPIES < DECK_SIZE ? `${copies(c)}/${MAX_COPIES}` : n}</span>
                      <button onClick={() => change(c, 1)} disabled={!canAdd(c)} aria-label={`Add ${c.name}`}>+</button>
                    </div>}
                  </div>
                )
              })}
            </div>
          )}
          {pages > 1 ? (
            <nav className="pager" aria-label="Pages">
              <button onClick={() => goPage(page - 1)} disabled={page === 0}>Previous</button>
              {pageList(page, pages).map((i, k) => i < 0 ? (
                <span key={`gap${k}`} className="gap" aria-hidden="true">…</span>
              ) : (
                <button key={i} className={i === page ? 'on' : ''} onClick={() => goPage(i)} aria-current={i === page ? 'page' : undefined}>{i + 1}</button>
              ))}
              <button onClick={() => goPage(page + 1)} disabled={page >= pages - 1}>Next</button>
            </nav>
          ) : null}
        </main>

        <main className="pool pubview">
          {mode === 'matchups' ? (
            <MatchupView game={game} data={matchups} error={matchupsError} />
          ) : publicError ? (
            <p className="empty">{publicError}</p>
          ) : !publicDecks ? (
            <p className="empty">Loading public decks</p>
          ) : publicDecks.length === 0 ? (
            <p className="empty">No public decks yet. Build a full {DECK_SIZE}-card deck, sign in and save it to be the first.</p>
          ) : (
            <>
              <div className="toolbar">
                <input type="search" placeholder="Search deck name, player or a card in the deck" value={pq} onChange={(e) => setPq(e.target.value)} />
                {game.tags.length > 8 ? (
                  <select className="ptag" aria-label="School" value={[...pColors][0] || ''} onChange={(e) => setPColors(new Set(e.target.value ? [e.target.value] : []))}>
                    <option value="">Any school</option>
                    {game.tags.map((c) => <option key={c}>{c}</option>)}
                  </select>
                ) : (
                  <div className="pcolors" role="group" aria-label="Deck colors">
                    {game.tags.map((c) => (
                      <button key={c} className={`chip ${pColors.has(c) ? 'on' : ''}`} style={hue(game.tagHex[c])} onClick={() => setPColors(toggle(pColors, c))}>
                        <i />{c}
                      </button>
                    ))}
                  </div>
                )}
                <label className="sort">
                  Sort
                  <select value={pSort} onChange={(e) => setPSort(e.target.value)}>
                    <option value="newest">Newest</option>
                    <option value="likes">Most liked</option>
                    {game.noSim ? null : <option value="wins">Best win rate</option>}
                    <option value="name">Deck name</option>
                    <option value="author">Player</option>
                  </select>
                </label>
              </div>
              {pq || pColors.size ? (
                <div className="count">
                  <button className="link" onClick={() => { setPq(''); setPColors(new Set()) }}>Clear filters</button>
                </div>
              ) : null}
              {publicShown.length === 0 ? <p className="empty">No public decks match. Try a different search or remove a filter.</p> : null}
              <PubTable game={game} rows={publicShown} view={view} selected={pubRow?.d.id ?? null} results={results} liked={liked} onSelect={setPubPick} onLike={toggleLike} />
            </>
          )}
        </main>

        {mode === 'browse' ? (
          <div className={`pside-wrap ${pubPick ? 'show' : ''}`}>
            <PubSide game={game} row={pubRow} view={view} results={results} liked={liked} own={pubRow ? cloud.find((c) => c.id === pubRow.d.id) : undefined}
              onOpen={openPublic} onLike={toggleLike} onCopy={copy} onRead={setOpen} onUnpublish={unpublish} onClose={() => setPubPick(null)}
              shareUrl={(r) => `${location.origin}${location.pathname}#d=${encodeDeck(r.d.cards)}&n=${encodeURIComponent(r.d.name)}${r.d.cover ? `&c=${encodeURIComponent(r.d.cover)}` : ''}`} />
          </div>
        ) : null}
        <section className={`deck ${panel ? 'show' : ''}`}>
          <div className="deck-head">
            <input className="deck-name" placeholder="Untitled deck" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} />
            <button className="new" onClick={newDeck}>New deck</button>
            <button className="link only-small" onClick={() => setPanel(false)}>Close</button>
          </div>
          <div className={`meter ${legal ? 'ok' : total > DECK_SIZE || overType ? 'over' : ''}`}>
            <div className="meter-row">
              <span className="meter-num">{total}<small>/{DECK_SIZE}</small></span>
              <span className="meter-status">{status}{game.outside ? ` · ${game.outside[0]} Deck ${beside}/${game.typeLimits[game.outside[0]]}` : ''}</span>
            </div>
            <div className="bar"><i style={{ width: `${Math.min(100, (total / DECK_SIZE) * 100)}%` }} /></div>
          </div>

          <div className="actions">
            <button onClick={saveDeck} disabled={!any || busy}>{busy ? 'Saving' : 'Save'}</button>
            <button onClick={() => copy(shareUrl(), 'Share link copied')} disabled={!any}>Share link</button>
            <button onClick={() => copy(textList(), 'Deck list copied')} disabled={!any}>Copy list</button>
            <button onClick={makePicture} disabled={!any || drawing}>{drawing ? 'Making' : 'Image'}</button>
            <button onClick={() => any && confirmClear(() => setDeck({}))} disabled={!any}>Clear</button>
            <button onClick={() => { setImportError(''); setImporting(true) }}>Import</button>
          </div>
          {game.auto ? (
            <div className="actions auto-actions">
              <button onClick={autoFill} disabled={!any || autoBusy}>{autoBusy ? 'Working' : 'Fill the rest'}</button>
              <button onClick={showTips} disabled={!any || autoBusy} aria-expanded={!!tips}>{tips ? 'Hide suggestions' : 'Suggestions'}</button>
              {beforeFill ? <button onClick={undoFill}>Undo fill</button> : null}
            </div>
          ) : null}
          {tips ? (
            <div className="tips">
              {tips.length === 0 ? <p className="empty">No suggestions yet. Pick a few cards first.</p> : (
                <ul>
                  {tips.map((t, i) => {
                    const c = BY_ID.get(t.id)
                    if (!c) return null
                    return (
                      <Fragment key={t.id}>
                      {i === 0 || !!tips[i - 1].syn.length !== !!t.syn.length ? <li className="tip-head">{t.syn.length ? 'Works with your cards' : 'Also good in this deck'}</li> : null}
                      <li>
                        <button className="tip-name" onClick={() => setOpen(c)}>{c.name} <small>{c.no} · {c.type}</small></button>
                        <span className="tip-why">{t.syn.length ? t.syn.join('. ') : t.why}</span>
                        <button className="tip-add" onClick={() => change(c, 1)} disabled={!canAdd(c)} aria-label={`Add one ${c.name}`}>+</button>
                      </li>
                      </Fragment>
                    )
                  })}
                </ul>
              )}
            </div>
          ) : null}

          {account ? (
            <label className="public">
              <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
              <span>
                Public deck
                <small>
                  {!isPublic
                    ? 'Private. Only you can see this deck.'
                    : total === DECK_SIZE
                      ? 'Anyone can see it under Public decks after you save.'
                      : `It will be shown under Public decks once it has ${DECK_SIZE} cards. Until then it saves as private.`}
                </small>
              </span>
            </label>
          ) : null}

          {any === 0 ? (
            <div className="deck-empty">
              <div className="ghosts" aria-hidden="true"><i /><i /><i /></div>
              <h3>Start your deck</h3>
              <ol>
                <li><span>Press <b>+</b> under a card to add it, or tap the card to read it first.</span></li>
                <li><span>{game.rulesLine}</span></li>
                <li><span>Save it, share a link or picture, then take it to the table.</span></li>
              </ol>
              <button className="btn ghost" onClick={() => { setImportError(''); setImporting(true) }}>Import a deck list</button>
            </div>
          ) : (
            <>
              {TYPES.map((t) => {
                const rows = entries.filter((e) => e.card.type === t)
                if (!rows.length) return null
                return (
                  <div key={t} className="deck-group">
                    <h3>{t} <span>{rows.reduce((a, r) => a + r.n, 0)}</span></h3>
                      <div className="vis">
                        {rows.map(({ card, n }) => (
                          <div key={card.id} className="vcard">
                            <button className="art" onClick={() => setOpen(card)} aria-label={`Details for ${card.name}`}>
                              <img src={img(card, view)} alt={card.name} loading="lazy" width={300} height={419} />
                              <span className="qty">{n}</span>
                              {autoAdded[card.id] ? <span className="auto-tag">Auto</span> : null}
                              {cover === card.id ? <span className="cover-tag">Cover</span> : null}
                            </button>
                            <button className={`cover-pick ${cover === card.id ? 'on' : ''}`} onClick={() => setCover(cover === card.id ? '' : card.id)} aria-pressed={cover === card.id} title={cover === card.id ? 'Remove as cover card' : 'Make this the cover card'} aria-label={cover === card.id ? `Remove ${card.name} as cover card` : `Make ${card.name} the cover card`}>★</button>
                            <span className="vstep">
                              <button onClick={() => change(card, -1)} aria-label={`Remove one ${card.name}`}>−</button>
                              <button onClick={() => change(card, 1)} disabled={!canAdd(card)} aria-label={`Add one ${card.name}`}>+</button>
                            </span>
                          </div>
                        ))}
                      </div>
                  </div>
                )
              })}

              <div className="stats">
                <h3>{game.curve.title}</h3>
                <div className="curve" style={{ gridTemplateColumns: `repeat(${stats.curve.length}, 1fr)` }}>
                  {stats.curve.map((n, i) => (
                    <div key={i} className="col">
                      <span>{n || ''}</span>
                      <i style={{ height: `${(n / maxCurve) * 100}%` }} />
                      <em>{game.curve.labels[i]}</em>
                    </div>
                  ))}
                </div>
                <dl>
                  {game.tags.filter((c) => stats.tag[c]).map((c) => (
                    <div key={c}><dt><i className="dot" style={hue(game.tagHex[c])} />{c}</dt><dd>{stats.tag[c]}</dd></div>
                  ))}
                  {stats.extra.map(([t, n]) => (
                    <div key={t}><dt>{t}</dt><dd>{n}</dd></div>
                  ))}
                </dl>
              </div>
              {deckId && !game.noSim ? <DeckResults r={results[deckId]} game={game} /> : null}
            </>
          )}

          {account ? (
            <div className="saved">
              <h3>Your decks <span>{cloud.length}</span></h3>
              {cloud.length ? (
                <ul>
                  {cloud.map((d) => (
                    <li key={d.id}>
                      <button className="row-name" onClick={() => { setDeck(d.cards); setName(d.name); setCover(d.cover || ''); setCloudId(d.id); setIsPublic(cardCount(d.cards) === DECK_SIZE ? d.isPublic : true); setNote(`Loaded "${d.name}"`) }}>
                        {d.name}
                        <small>{Object.values(d.cards).reduce((a, b) => a + b, 0)} cards{d.isPublic ? ', public' : ''}</small>
                      </button>
                      <button className="link" onClick={() => removeCloud(d)}>Delete</button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="empty">No saved decks yet. Build one and press Save.</p>
              )}
            </div>
          ) : authReady ? (
            <p className="hint">Sign in with Google to keep your decks on your account and open them on any device.</p>
          ) : null}

          {saved.length ? (
            <div className="saved">
              <h3>Saved on this device</h3>
              <ul>
                {saved.map((s) => (
                  <li key={s.id}>
                    <button className="row-name" onClick={() => { setDeck(s.deck); setName(s.name); setCover(s.cover || ''); setCloudId(null); setIsPublic(true); setNote(`Loaded "${s.name}"`) }}>
                      {s.name}
                      <small>{Object.values(s.deck).reduce((a, b) => a + b, 0)} cards</small>
                    </button>
                    <button className="link" onClick={() => setSaved((all) => all.filter((x) => x.id !== s.id))}>Delete</button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </section>
      </div>

      <footer className="foot">
        <p>{game.footer}</p>
      </footer>

      {open ? <Detail game={game} showCopies={MAX_COPIES < DECK_SIZE} card={open} view={view} setView={setView} n={deck[open.id] || 0} copies={copies(open)} canAdd={canAdd(open)} change={change} close={() => setOpen(null)} locked={locked(open)} onUnlock={() => unlockArt(open)} /> : null}
      {picture ? (
        <div className="modal" onClick={closePicture}>
          <div className="sheet picture" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Deck image">
            <button className="x" onClick={closePicture} aria-label="Close">×</button>
            <img src={picture.url} alt={`Picture of ${name.trim() || 'your deck'}`} />
            <div className="picture-actions">
              <a className="btn" href={picture.url} download={fileName()}>Download image</a>
              {canShare() ? <button className="btn" onClick={sharePicture}>Share</button> : null}
              {game.oneLanguage ? null : <span>Cards are shown in {view === 'en' ? 'English' : 'Japanese'}. Switch the card language to change this.</span>}
            </div>
          </div>
        </div>
      ) : null}
      {nameDialog ? (
        <div className="modal" onClick={() => setNameDialog(false)}>
          <form className="sheet namebox" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); submitUsername() }} role="dialog" aria-modal="true" aria-label="Username">
            <button type="button" className="x" onClick={() => setNameDialog(false)} aria-label="Close">×</button>
            <h2>Username</h2>
            <p className="jp">This is the name other players see on your public decks. Your Google name and email are never shown.</p>
            <input autoFocus value={nameDraft} onChange={(e) => { setNameDraft(e.target.value); setNameError('') }} maxLength={20} placeholder="3 to 20 characters" aria-label="Username" />
            {nameError ? <p className="field-error">{nameError}</p> : null}
            <div className="picture-actions">
              <button type="submit" className="btn" disabled={busy}>{busy ? 'Saving' : 'Save username'}</button>
            </div>
          </form>
        </div>
      ) : null}
      {importing ? (
        <div className="modal" onClick={() => setImporting(false)}>
          <form className="sheet namebox importbox" onClick={(e) => e.stopPropagation()} onSubmit={(e) => { e.preventDefault(); runImport() }} role="dialog" aria-modal="true" aria-label="Import a deck list">
            <button type="button" className="x" onClick={() => setImporting(false)} aria-label="Close">×</button>
            <h2>Import a deck list</h2>
            <p className="jp">Paste the list, one card per line with the number of copies, like "4 BS13-016 General Jujube Cookie". Lists copied from this site work too.</p>
            <textarea autoFocus value={importText} onChange={(e) => { setImportText(e.target.value); setImportError('') }} rows={12} placeholder={'Main Deck:\n4 BS13-016 General Jujube Cookie\n4 ST6-002 Fire Spirit Cookie\n\nExtra Deck:\n1 BS11-091 Avatar of Destiny'} aria-label="Deck list" />
            {importError ? <p className="field-error">{importError}</p> : null}
            <div className="picture-actions">
              <button type="submit" className="btn" disabled={!importText.trim()}>Import deck</button>
            </div>
          </form>
        </div>
      ) : null}
      {note ? <div className="toast" role="status">{note}</div> : null}
    </div>
  )
}

// Neon refuses sign-in from web addresses that are not on its trusted list; say so instead of a vague retry message.
function signInProblem(e: unknown) {
  const text = e instanceof Error ? `${e.name} ${e.message}` : String(e)
  return /callback|origin|trusted|forbidden|403/i.test(text)
    ? 'Sign-in is not switched on for this web address yet.'
    : 'Sign-in could not start. Check your connection and try again.'
}

// An unfinished deck is always stored private, so its tick box goes back to the default when it is reopened.
const cardCount = (cards: Record<string, number>) => Object.values(cards).reduce((a, b) => a + b, 0)

function confirmClear(run: () => void) {
  if (window.confirm('Remove every card from this deck?')) run()
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="group">
      <legend>{title}</legend>
      {children}
    </fieldset>
  )
}

const LockIcon = () => (
  <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M4 7V5a4 4 0 1 1 8 0v2h1v8H3V7h1zm2 0h4V5a2 2 0 1 0-4 0v2z" /></svg>
)

function Check({ label, on, onChange }: { label: string; on: boolean; onChange: () => void }) {
  return (
    <label className="check">
      <input type="checkbox" checked={on} onChange={onChange} />
      {label}
    </label>
  )
}

function Detail(p: { game: Game; showCopies: boolean; card: Card; view: View; setView: (v: View) => void; n: number; copies: number; canAdd: boolean; change: (c: Card, d: number) => void; close: () => void; locked: boolean; onUnlock: () => void }) {
  const c = p.card
  const facts = p.game.facts(c)
  const img = p.game.img
  return (
    <div className="modal" onClick={p.close}>
      <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={c.name}>
        <button className="x" onClick={p.close} aria-label="Close">×</button>
        <div className="sheet-art">
          <img src={img(c, p.view, true)} alt={c.name} width={600} height={838} />
          {p.game.oneLanguage ? null : (
            <div className="seg small">
              <button className={p.view === 'en' ? 'on' : ''} onClick={() => p.setView('en')}>English</button>
              <button className={p.view === 'jp' ? 'on' : ''} onClick={() => p.setView('jp')}>日本語</button>
            </div>
          )}
        </div>
        <div className="sheet-body">
          <h2>{c.name}</h2>
          {c.jp ? <p className="jp">{c.jp}</p> : null}
          <dl className="facts">
            {facts.filter(([, v]) => v !== null && v !== '').map(([k, v]) => (
              <div key={k}><dt>{k}</dt><dd>{v}</dd></div>
            ))}
          </dl>
          {p.game.body(c)}
          {p.locked ? (
            <div className="sheet-actions">
              <span><LockIcon /> This alternate art is locked. Win {WINS_PER_TICKET} {p.game.title} games against Expert or in a random online match to earn an {TICKET}.</span>
              <button className="unlock" onClick={p.onUnlock}>Unlock for 1 {TICKET}</button>
            </div>
          ) : <div className="sheet-actions">
            <button onClick={() => p.change(c, -1)} disabled={!p.n}>−</button>
            <span>{p.n} in deck{p.showCopies && p.copies !== p.n ? `, ${p.copies} with other printings` : ''}</span>
            <button onClick={() => p.change(c, 1)} disabled={!p.canAdd}>+</button>
          </div>}
        </div>
      </div>
    </div>
  )
}

const pct = (s: { g: number; w: number }) => `${Math.round((s.w / s.g) * 100)}%`
const games = (n: number) => `${n} game${n === 1 ? '' : 's'}`

/** One line on a public deck: its win rate, or how many games it has so far. */
function PubStat({ r }: { r?: DeckStats }) {
  if (!r) return null
  const rate = winRate(r)
  return <small className={`pub-stat ${rate ? 'has' : ''}`}>{rate ? `${rate} wins in ${games(r.g)}` : `${games(r.g)} played, needs ${MIN_GAMES} for a win rate`}</small>
}

/** The deck being built: how it has done in real games. */
function DeckResults({ r, game }: { r?: DeckStats; game: Game }) {
  return (
    <div className="stats results">
      <h3>From real games</h3>
      {!r ? (
        <p className="fine">No games yet. Wins and losses with this exact list, online or against the Expert computer, show up here.</p>
      ) : (
        <>
          <p className="results-main">{winRate(r) ? <><b>{winRate(r)}</b> wins in {games(r.g)}</> : <>{games(r.g)} played. A win rate shows after {MIN_GAMES}.</>}</p>
          <dl>
            <div><dt>{game.key === 'haikyu' ? 'Serving first' : 'Going first'}</dt><dd>{r.first.g ? `${pct(r.first)} of ${r.first.g}` : 'None yet'}</dd></div>
            <div><dt>{game.key === 'haikyu' ? 'Receiving first' : 'Going second'}</dt><dd>{r.second.g ? `${pct(r.second)} of ${r.second.g}` : 'None yet'}</dd></div>
            {Object.entries(r.vs).sort((a, b) => b[1].g - a[1].g).map(([t, v]) => (
              <div key={t}><dt>{game.tagHex[t] ? <i className="dot" style={hue(game.tagHex[t])} /> : null}Against {t}</dt><dd>{pct(v)} of {v.g}</dd></div>
            ))}
          </dl>
          <p className="fine">{r.online} online, {r.g - r.online} against the Expert computer. Change a card and the count starts again.</p>
        </>
      )}
    </div>
  )
}

/** Win rates of each deck archetype (main color or school) against each other archetype, from every counted game. */
function MatchupView({ game, data, error }: { game: Game; data: MatchupStats | null; error: string }) {
  if (error) return <p className="empty">{error}</p>
  if (!data) return <p className="empty">Loading matchups</p>
  const dot = (t: string) => { const c = game.tagHex[t] || game.tagHex[t.split(/[ /]/)[0]]; return c ? <i className="dot" style={hue(c)} /> : null }
  const pair = new Map(data.pairs.map((p) => [`${p.tag}|${p.opp}`, p]))
  const all = new Map<string, { g: number; w: number }>()
  for (const p of data.pairs) {
    const t = all.get(p.tag) || { g: 0, w: 0 }
    if (p.tag !== p.opp) { t.g += p.g; t.w += p.w }
    all.set(p.tag, t)
  }
  // Most played first, so the busiest part of the table is top left.
  const played = (t: string) => data.pairs.filter((p) => p.tag === t).reduce((n, p) => n + p.g, 0)
  const tags = [...all.keys()].sort((a, b) => played(b) - played(a) || a.localeCompare(b))
  const rateCell = (c: { g: number; w: number } | undefined, key: string) => {
    const rate = c && c.g >= MATCHUP_MIN ? c.w / c.g : null
    return (
      <td key={key} className={rate == null ? 'none' : rate >= 0.55 ? 'good' : rate <= 0.45 ? 'bad' : ''} title={c ? `${c.w} wins in ${games(c.g)}` : 'No games yet'}>
        {rate == null ? (c ? <small>{games(c.g)}</small> : '') : <>{Math.round(rate * 100)}%<small>{games(c!.g)}</small></>}
      </td>
    )
  }
  return (
    <div className="week">
      <h2>Matchups</h2>
      <p className="fine">Season: {data.season}. How each deck archetype does against every other one, from {games(data.total)} played player against player and against the Expert computer.</p>
      <p className="fine">{ARCH_RULE[game.key] || ARCH_RULE.horobeat}</p>
      {tags.length < 2 ? <p className="empty">Not enough games yet. Play online or against Expert and the table fills in here.</p> : (
        <>
          <p className="fine">Read across: the win rate of the archetype on the left against the one on top. Green is good for the left side, red is bad. A box shows a number once it has {MATCHUP_MIN} games.</p>
          <div className="matrix-wrap">
            <table className="matrix">
              <thead><tr><th /><th scope="col" className="all">Overall</th>{tags.map((t) => <th key={t} scope="col">{dot(t)}{t}</th>)}</tr></thead>
              <tbody>
                {tags.map((a) => (
                  <tr key={a}>
                    <th scope="row">{dot(a)}{a}</th>
                    {rateCell(all.get(a), 'all')}
                    {tags.map((b) => (a === b ? <td key={b} className="mirror" title="Same against same always ends 50%">Mirror</td> : rateCell(pair.get(`${a}|${b}`), b)))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  )
}
const MATCHUP_MIN = 5
/** How each game names a deck's archetype (lib/archetype.ts and lib/archetype-shadow.ts). */
const ARCH_RULE: Record<string, string> = {
  horobeat: 'A deck is the tribe most of its Horobeat are from (Nagaremono not counted). When no tribe has half, it is a Mix of its main color.',
  haikyu: 'A deck is the school most of its Characters are from. When no school has 60%, it is named after its top two.',
  cookierun: 'A deck is its main color and its tag (Arena, Ancient, Beast, Dragon) when a third of its Cookies have it. Otherwise it is named after its star Cookie: the one with the most copies among its highest levels.',
  marvel: 'A deck is its colors and its star character: the one with the most copies among its highest levels.',
}

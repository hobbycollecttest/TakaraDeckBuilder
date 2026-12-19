// CookieRun: Braverse table. A playmat laid out like the official one: every zone has its place and a counter,
// the phase tracker says where the turn is, and one line says what to do. Everything is done by clicking or dragging:
// a card opens a small menu beside it, costs are paid by choosing the support cards to rest.
// What happens between two decisions is played back one step at a time, with cards moving, hits, banners and sound.
import { saveMatch, type Loaded } from '../replays'
import { reportExpert } from '../../stats'
import { useShareReplay } from '../RecentList'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent, type PointerEvent as RPointerEvent, type ReactNode } from 'react'
import { DEFS, Match, isCookie, type Cookie, type Ev, type Opt, type Req, type Setup, type Side } from '../../sim/cr/engine'
import { cpuChoice, deckPlan, type Level } from '../../sim/cr/ai'
import { cpuAsync } from '../../sim/cpu-async'
import { RpsPick, RpsResult, RpsRound, lastRound } from '../Rps'
import { store } from '../../game'
import { sfx } from './sfx'
import { LangMenu } from '../../LangPicker'
import { allowed, beatAt, type Tutorial } from '../../sim/cr/tutorial'
import type { SbBoard } from '../../sim/sandbox'
import './table.css'
import './tutorial.css'

/** `sb` marks a sandbox match (Jeff 2026-12-15): `both` means one person plays both sides. */
export type Save = { v: number; setup: Setup; answers: number[]; level: Level; sb?: { both: boolean } }
type Prefs = { anim: 'normal' | 'fast' | 'off'; sound: boolean; preview: 'standard' | 'large'; banners: boolean }
const PREFS: Prefs = { anim: 'normal', sound: true, preview: 'standard', banners: true }
const pic = (id: string) => `https://cookierunbraverse.com/data/en_storage/${DEFS.get(id)?.pic}.webp`
const PHASES = ['Active', 'Draw', 'Support', 'Main', 'End']
const COLOR: Record<string, string> = { R: 'Red', Y: 'Yellow', G: 'Green', B: 'Blue', P: 'Purple', K: 'Black', N: 'Any color' }
const TITLE: Record<string, string> = { toss: 'Coin toss', hpPick: 'Turn HP cards face-up', mulligan: 'Your opening hand', flip: 'FLIP revealed!', trap: 'Trap step', order: 'Choose the order', look: 'Look at these cards', take: 'Choose cards', discard: 'Choose cards', target: 'Choose a target', refresh: 'Refresh', draw: 'Draw cards' }
// How long each step of the playback stays on screen, and the sound it makes.
const HOLD: Record<string, number> = { turn: 1100, draw: 160, draw1: 190, hpshow: 430, hp: 300, attack: 720, damage: 620, heal: 600, play: 650, support: 600, stage: 650, item: 1300, effect: 1300, trap: 1400, flip: 1300, block: 1200, faint: 800, victory: 500, note: 280 }
const SOUND: Record<string, string> = { turn: 'turn', draw1: 'draw', attack: 'attack', damage: 'hit', hpshow: 'draw', hp: 'discard', heal: 'heal', play: 'place', support: 'place', stage: 'place', item: 'effect', effect: 'effect', trap: 'trap', flip: 'flip', block: 'block', faint: 'faint', discard: 'discard', trashed: 'discard', equip: 'place', reveal: 'flip', recover: 'draw' }
const BANNER: Record<string, string> = { item: 'Item played', effect: 'Effect triggered', trap: 'Trap!', flip: 'FLIP!', block: 'Blocked!', stage: 'Stage placed', reveal: 'Card revealed' }
type Item = { label: ReactNode; run?: () => void }
type Menu = { x: number; y: number; title: string; cardId: string; items: Item[] }
type Aim = { uid: number; picks: { target: number; i: number }[] }
/** A guided tutorial battle: the script, and where its end screen leads. */
export type Tut = { t: Tutorial; onOther: () => void; onCpu: () => void }
/**
 * An online match (Jeff 2026-12-19). `m` is the server's match with hidden cards blanked out; it is changed in
 * place when news arrives, and `hook.changed` is then called so the table plays it out. Choices go to the server.
 */
export type Online = { m: Match; side: Side; names: [string, string]; send: (i: number) => void; steps: (list: { t: string; uid?: number }[]) => void; hook: { changed: (() => void) | null }; bar: ReactNode; onWatch?: () => void }
type Marks = { float?: { x: number; y: number; text: string; good: boolean; k: number; kind?: string } }

/** Card text with the energy letters drawn as colored dots. */
function Rich({ text }: { text: string }) {
  return <>{text.split(/(\[[RYGBPKN]\])/).map((part, i) => (/^\[[RYGBPKN]\]$/.test(part) ? <i key={i} className={`epip epip-${part[1]}`} title={COLOR[part[1]]} /> : part))}</>
}
const KEYWORD = /(\[(?:On Play|Activate|Once Per Turn|Your Turn|Blocker|EXTRA|Special Play|Equip|Awaken|Skill)\]|FLIP:)/
/** One line of card text: keywords as tags, costs in a box, energy as colored dots. */
function Line({ text }: { text: string }) {
  return <>{text.split(KEYWORD).map((part, i) => (KEYWORD.test(part) ? <span key={i} className={`ktag ${part === 'FLIP:' ? 'flip' : ''}`}>{part.replace(/^\[|\]$|:$/g, '')}</span> : part.split(/(<[^<>]*>)/).map((q, j) => (/^<.*>$/.test(q) ? <span key={`${i}.${j}`} className="kcost"><Rich text={q.slice(1, -1)} /></span> : <Rich key={`${i}.${j}`} text={q} />))))}</>
}
/**
 * A card's text laid out the way the printed card reads (CookieRift-style preview, Jeff 2026-12-11): the skill name with a SKILL tag,
 * each attack as its energy cost, name and a DMG tag, keywords as tags, and the rest as plain lines.
 */
function CardText({ id }: { id: string }) {
  const d = DEFS.get(id)
  if (!d?.text) return null
  const lines = d.text.split('\n')
  return (
    <div className="ctext">
      {lines.map((l, i) => {
        const at = /^<((?:\[[RYGBPKN]\])+)>\s*(.*?)\s+(\d+)$/.exec(l)
        if (at) return <div key={i} className="cline catk"><Rich text={at[1]} /><b>{at[2]}</b><span className="ktag dmg">DMG {at[3]}</span></div>
        // A skill name stands alone on the first line: no keyword, no cost, no full stop.
        if (i === 0 && lines.length > 1 && !/[.)]$/.test(l) && !/^[[<]|^FLIP:/.test(l)) return <div key={i} className="cline sk"><span className="ktag skill">SKILL</span><b>{l}</b></div>
        return <div key={i} className="cline"><Line text={l} /></div>
      })}
    </div>
  )
}
/** A small picture for each kind of line in the game log (CookieRift has them, Jeff 2026-12-11). */
const logIcon = (t: string) => /^Turn \d+/.test(t) ? 'turn' : / attacks /.test(t) ? 'atk' : / takes \d+ damage| loses .*HP card/.test(t) ? 'hit' : / faints| break area/.test(t) ? 'brk' : /FLIP|flipped/.test(t) ? 'flip' : / gains \+\d+ HP/.test(t) ? 'heal' : / draws? /.test(t) ? 'draw' : / discards?|in the trash|into the trash/.test(t) ? 'trash' : / plays? | awakens? | places? .* in the stage/.test(t) ? 'play' : / support/.test(t) ? 'sup' : /coin toss|Rock paper scissors|first|second/.test(t) ? 'coin' : / uses | effect|skill/.test(t) ? 'fx' : 'dot'
const kindLine = (id: string) => {
  const d = DEFS.get(id)
  if (!d) return ''
  return isCookie(d) ? `${d.type} · LV ${d.lv} · HP ${d.hp}` : d.type
}
const fresh = (setup: Setup, answers: number[]) => {
  const m = Match.replay(setup, answers)
  m.record = true
  m.events = []
  return m
}

export default function Table({ save, onSave, onAgain, onMenu, onLeave, record, watch, onWatch, tut, onEdit, share, online }: { online?: Online; /** The match being watched, for its share link. */ share?: Loaded | null; save: Save; onSave: (s: Save) => void; onAgain: () => void; onMenu: () => void; onLeave: () => void; /** Record the finished game for study (off when an old report is being replayed). */ record?: boolean; /** Watch a finished game back, step by step (replays, Jeff 2026-12-11). */ watch?: boolean; onWatch?: () => void; /** A guided tutorial: the CPU follows the script and only the step it teaches can be taken. */ tut?: Tut; /** Sandbox: open the board as it stands now in the sandbox editor. */ onEdit?: (b: SbBoard) => void }) {
  const T = tut?.t
  const [m, setM] = useState(() => online ? online.m : fresh(save.setup, save.answers))
  // Replay: every step of the finished game, the one on screen, and whether it plays by itself.
  const evs = useMemo(() => (watch ? Match.watch(save.setup, save.answers).events : []), [watch]) // eslint-disable-line react-hooks/exhaustive-deps
  const [wi, setWi] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [openHand, setOpenHand] = useState(true)
  const [, setTick] = useState(0)
  const [zoom, setZoom] = useState<string | null>(null)
  // The side panel keeps showing the last card pointed at, like the card reader in the other games.
  const [lastZoom, setLastZoom] = useState<string | null>(null)
  useEffect(() => { if (zoom) setLastZoom(zoom) }, [zoom])
  const [read, setRead] = useState<string | null>(null)
  // The HP pile under the pointer (CookieRift-style HP view, Jeff 2026-12-11).
  const [hpLook, setHpLook] = useState<{ uid: number; x: number; y: number; up: boolean } | null>(null)
  const [menu, setMenu] = useState<Menu | null>(null)
  const [aim, setAim] = useState<Aim | null>(null)
  const [pile, setPile] = useState<{ title: string; uids: number[] } | null>(null)
  const [look, setLook] = useState<string | null>(null)
  const [chosen, setChosen] = useState<number | null>(null)
  const [peek, setPeek] = useState(false)
  const [paid, setPaid] = useState<number[]>([])
  // Cards ticked in a pick of several, sent together once the player confirms (Jeff, 2026-12-16).
  const [sel, setSel] = useState<number[]>([])
  const [drag, setDrag] = useState<{ uid: number; x: number; y: number } | null>(null)
  const dragged = useRef(false)
  const [autoPay, setAutoPay] = useState(() => store.get('cookierun.autopay', false))
  const [prefs, setPrefs] = useState<Prefs>(() => ({ ...PREFS, ...store.get<Partial<Prefs>>('cookierun.table', {}) }))
  const prefsRef = useRef(prefs)
  prefsRef.current = prefs
  const pref = (p: Partial<Prefs>) => { const n = { ...prefs, ...p }; store.set('cookierun.table', n); setPrefs(n) }
  const [panel, setPanel] = useState(false)
  // Reporting a problem: what the player writes is sent with the match so far, so it can be replayed exactly.
  const [report, setReport] = useState<{ note: string; state: 'write' | 'sending' | 'sent' | 'failed'; id?: number } | null>(null)
  const sendReport = async () => {
    if (!report || !report.note.trim()) return
    setReport({ ...report, state: 'sending' })
    try {
      const res = await fetch('/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game: 'cookierun', note: report.note, match: { setup: save.setup, answers: m.answers, level: save.level, turn: m.s.turn, waiting: m.req ? { kind: m.req.kind, text: m.req.text } : null, lastLog: m.log.slice(-12).map((l) => l.text) } }) })
      const data = (await res.json().catch(() => ({}))) as { id?: number }
      setReport({ ...report, state: res.ok ? 'sent' : 'failed', id: data.id })
    } catch { setReport({ ...report, state: 'failed' }) }
  }
  const [logOpen, setLogOpen] = useState(() => window.innerWidth > 900)
  // Tutorial: a note on the CPU's last move (the CPU waits until it is read), the lessons already read, and a nudge after a wrong click.
  const [note, setNote] = useState<string | null>(null)
  const noteNext = useRef<string | null>(null)
  const [learned, setLearned] = useState(-1)
  const [page, setPage] = useState(0)
  const [nudge, setNudge] = useState(0)
  const logRef = useRef<HTMLOListElement>(null)
  const root = useRef<HTMLElement>(null)
  // Playback: the steps still to be shown, the one on screen now, and what is drawn over the mat for it.
  const queue = useRef<Ev[]>([])
  const [frame, setFrame] = useState<Ev | null>(null)
  const timer = useRef(0)
  const [clash, setClash] = useState<{ att: number; target: number } | null>(null)
  const [marks, setMarks] = useState<Marks>({})
  // Where my current action started, so a payment can still be cancelled. Cleared once the CPU has answered anything.
  const anchor = useRef<number | null>(null)
  // Sandbox with one person playing both sides: the board turns to face whoever decides next.
  const sb = !!save.sb
  const both = !!save.sb?.both
  const [seat, setSeat] = useState<Side>(() => (both && m.req ? m.req.p : 0))
  const me: Side = online ? online.side : both ? seat : 0
  const foe = (1 - me) as Side
  const foeName = online ? online.names[foe] : both ? save.setup.names[foe] : 'CPU'
  // The CPU reads its deck before the game and plays the plan its cards ask for (src/sim/cr/plan.ts). The player can read that plan from the game log corner.
  const cpuPlan = useMemo(() => (online ? { styles: [] as string[], lines: [] as string[] } : deckPlan(m, 1)), [m]) // eslint-disable-line react-hooks/exhaustive-deps
  const [planOpen, setPlanOpen] = useState(false)
  // A new match opens with a short face-off, like the other games.
  const [intro, setIntro] = useState(() => !watch && !save.sb && (online ? m.answers.length < 4 : save.answers.length === 0))
  useEffect(() => {
    if (!intro) return
    if (prefsRef.current.sound) sfx('turn')
    const t = setTimeout(() => setIntro(false), 2400)
    return () => clearTimeout(t)
  }, [intro])

  const pump = () => {
    clearTimeout(timer.current)
    if (watch) { setWi((i) => Math.min(evs.length - 1, i + 1)); return }
    const ev = queue.current.shift() ?? null
    setFrame(ev)
    if (!ev) { setClash(null); return }
    if (ev.t === 'attack' && ev.uid != null && ev.target != null) setClash({ att: ev.uid, target: ev.target })
    else if (ev.t === 'block' && ev.uid != null) setClash((c) => (c ? { ...c, target: ev.uid! } : c))
    else if (['turn', 'support', 'play', 'draw', 'item', 'stage'].includes(ev.t)) setClash(null)
    if (prefsRef.current.sound) sfx(ev.t === 'victory' ? (ev.p === me ? 'win' : 'lose') : SOUND[ev.t] || '')
    // A card's effect stays on screen until the player presses Continue.
    if (prefsRef.current.banners && BANNER[ev.t] && ev.uid != null) return
    timer.current = window.setTimeout(pump, (BANNER[ev.t] ? 500 : HOLD[ev.t] ?? 420) * (prefsRef.current.anim === 'fast' ? 0.5 : 1))
  }
  const skip = () => { if (watch) { setPlaying(false); return } queue.current = []; pump() }
  useEffect(() => () => clearTimeout(timer.current), [])
  // Replay: the step on screen is drawn like a live one; playing moves on after the same pause a live game takes.
  useEffect(() => {
    if (!watch) return
    const ev = evs[wi] ?? null
    setFrame(ev)
    if (ev?.t === 'attack' && ev.uid != null && ev.target != null) setClash({ att: ev.uid, target: ev.target })
    else if (ev && ['turn', 'support', 'play', 'draw', 'item', 'stage'].includes(ev.t)) setClash(null)
    if (ev && playing && prefsRef.current.sound) sfx(ev.t === 'victory' ? (ev.p === me ? 'win' : 'lose') : SOUND[ev.t] || '')
    if (!playing) return
    if (wi >= evs.length - 1) { setPlaying(false); return }
    const t = window.setTimeout(() => setWi((i) => i + 1), (ev?.mute ? 160 : BANNER[ev?.t || ''] ? 1400 : HOLD[ev?.t || ''] ?? 420) * (prefsRef.current.anim === 'fast' ? 0.5 : 1))
    return () => clearTimeout(t)
  }, [watch, wi, playing]) // eslint-disable-line react-hooks/exhaustive-deps
  // Steps that are written in the game log, for moving one line or one turn at a time.
  const wLines = useMemo(() => evs.map((e, i) => ({ e, i })).filter(({ e }) => !e.mute).map(({ i }) => i), [evs])
  const wTurns = useMemo(() => evs.map((e, i) => ({ e, i })).filter(({ e }) => e.t === 'turn').map(({ i }) => i), [evs])
  const wGo = (i: number) => { setPlaying(false); setWi(Math.max(0, Math.min(evs.length - 1, i))) }

  const act = (i: number) => {
    if (online) { online.send(i); return }
    m.answer(i)
    settle()
  }
  // Online: news from the server is played out like a move made here.
  useEffect(() => {
    if (!online) return
    online.hook.changed = () => settle()
    return () => { online.hook.changed = null }
  })
  // After one or more answers: play what happened, clear the half-made choices and save.
  const settle = () => {
    const evs = m.events.splice(0)
    if (prefsRef.current.anim !== 'off' && evs.length) {
      const idle = !queue.current.length && !frame
      queue.current.push(...evs)
      if (idle) pump()
    } else if (prefsRef.current.sound && evs.length) sfx(SOUND[evs[evs.length - 1].t] || '')
    setMenu(null); setAim(null); setPaid([]); setSel([]); setPeek(false); setLook(null); setZoom(null); setNudge(0)
    if (!online) onSave({ ...save, answers: [...m.answers] })
    setTick((n) => n + 1)
  }
  // What the player is in the middle of doing, so the payment box can say what is being paid for.
  const doing = useRef('')
  const deed = useRef<{ uid: number; target?: number; dmg?: number; what: string } | null>(null)
  const start = (i: number) => {
    const o = m.req?.opts[i]
    doing.current = !o || o.uid == null ? '' : o.t === 'attack' && o.target != null ? `${DEFS.get(m.s.cards[o.uid])?.name}'s attack on ${DEFS.get(m.s.cards[o.target])?.name}` : o.t === 'skill' ? `${DEFS.get(m.s.cards[o.uid])?.name}'s skill` : DEFS.get(m.s.cards[o.uid])?.name || ''
    deed.current = !o || o.uid == null ? null : o.t === 'attack' && o.target != null ? { uid: o.uid, target: o.target, dmg: m.damage(o.uid, o.a!, o.target), what: 'Attack' } : { uid: o.uid, what: o.t === 'skill' ? 'Skill' : ['support', 'start', 'replace'].includes(m.req?.kind || '') ? '' : 'Play' }
    anchor.current = online ? null : m.answers.length
    act(i)
  }
  const goBack = (n: number) => {
    const back = fresh(save.setup, m.answers.slice(0, n))
    anchor.current = null
    queue.current = []
    clearTimeout(timer.current)
    setFrame(null); setClash(null); setM(back); setPaid([]); setSel([]); setPeek(false); setMenu(null); setAim(null)
    onSave({ ...save, answers: [...back.answers] })
  }
  const rewind = () => { if (anchor.current != null) goBack(anchor.current) }
  // Undo: back to my previous decision. The match is replayed from the start up to that point.
  const undo = () => {
    for (let n = m.answers.length - 1; n >= 0 && n > m.answers.length - 40; n--) {
      const r = Match.replay(save.setup, m.answers.slice(0, n)).req
      if (r && (both || r.p === me) && r.kind !== 'pay' && !r.many?.at) { goBack(n); return }
    }
  }

  // Sends the ticked cards of a pick of several one by one, then stops the pick if fewer than the most were ticked.
  const confirmPicks = (picked: number[]) => {
    const r0 = m.req
    if (!r0?.many) return
    if (online) { online.steps([...picked.map((uid) => ({ t: 'pick', uid })), { t: 'none' }]); return }
    const start = r0.many.at
    for (let k = 0; k <= picked.length; k++) {
      const r = m.req
      if (!r || !r.many || r.p !== r0.p || r.kind !== r0.kind || r.text !== r0.text || r.many.at !== start + k) break
      const i = k < picked.length ? r.opts.findIndex((o) => o.t === 'pick' && o.uid === picked[k]) : r.opts.findIndex((o) => o.t === 'none')
      if (i < 0) break
      m.answer(i)
    }
    settle()
  }

  const busy = !!frame
  const req = m.req
  // The computer takes its turn after a short pause so each move can be followed.
  useEffect(() => {
    if (!req || busy || watch) return
    if (req.p !== me) {
      if (both || online) return
      if (note || noteNext.current) return
      // Expert thinks in a background worker (it may plan a whole turn for up to 5 seconds); the page stays responsive meanwhile.
      let gone = false
      const t = setTimeout(() => {
        if (!T) { void cpuAsync('cr', m, save.level, () => cpuChoice(m, save.level)).then((c) => { if (gone) return; anchor.current = null; deed.current = null; act(c) }); return }
        anchor.current = null; deed.current = null
        // The tutorial CPU plays the move written in the script, and its note is shown once the move has played out.
        const b = beatAt(T, m)
        if (b?.after) noteNext.current = b.after
        act(allowed(m, req, b)[0] ?? 0)
      }, req.kind === 'pay' ? 0 : req.opts.length <= 1 ? 200 : 600)
      return () => { gone = true; clearTimeout(t) }
    }
    if (req.kind === 'pay' && autoPay) {
      const t = setTimeout(() => act(0), 0)
      return () => clearTimeout(t)
    }
    // Only a new request, the end of a playback or a closed note restarts the wait: a card under the pointer redrawing the table must not.
  }, [req, busy, watch, note, autoPay, m, m.answers.length]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (both && !busy && req && req.p !== seat) setSeat(req.p) })
  useEffect(() => { logRef.current?.scrollTo({ top: logRef.current.scrollHeight }) })
  useEffect(() => { if (!busy && noteNext.current) { setNote(noteNext.current); noteNext.current = null } })
  // Keyboard (CookieRift-style, Jeff 2026-12-11): 1 to 9 press the numbered button on screen, Esc closes a menu or the card reader.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement | null)?.closest('input, textarea, select')) return
      const box = root.current
      if (!box) return
      if (e.key === 'Escape') { box.querySelector<HTMLElement>('[data-esc]')?.click(); return }
      if (!/^[1-9]$/.test(e.key)) return
      // A window over the table (a menu, the reader, the end of the match) wins over a button under it, such as the
      // Continue of a card's pop-up (1 presses Continue, Jeff 2026-12-16).
      const hits = [...box.querySelectorAll<HTMLButtonElement>(`[data-key="${e.key}"]`)].filter((b) => b.offsetParent !== null && !b.disabled)
      const hit = hits.find((b) => b.closest('.veil, .result-pop')) ?? hits[0]
      if (hit) { e.preventDefault(); hit.click() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // The board is drawn from the step being played back, or from the match itself when nothing is playing.
  const v: Match = frame ? (Object.assign(Object.create(m), { s: frame.view }) as Match) : m
  // Tutorial: the step the script is on. Its lessons come first, then only the move it teaches can be made.
  const beat = T && req ? beatAt(T, m) : undefined
  const lesson = !!T && !busy && !intro && !note && !!req && req.p === me && !!beat?.learn?.length && learned !== m.answers.length
  const mine: Req | null = !busy && !note && !lesson && req && req.p === me ? req : null
  const okIdx = useMemo(() => { if (!T || !mine) return null; const ok = allowed(m, mine, beat); return ok.length ? new Set(ok) : null }, [T, mine, m.answers.length]) // eslint-disable-line react-hooks/exhaustive-deps
  const id = (uid: number) => m.s.cards[uid]
  const name = (uid: number) => DEFS.get(id(uid))?.name || ''
  const P = m.P(me)
  const over = m.s.phase === 'over' && !busy
  // Copy the match's link (Jeff 2026-12-16): the one being watched, or the one just finished.
  const { share: shareIt, label: shareLabel } = useShareReplay(share ?? (watch ? null : { game: 'cookierun', when: 0, winner: null, me: 0, vs: '', setup: save.setup, answers: m.answers }))
  // A finished game is saved once as a replay; the bot study reads the replays (Jeff 2026-12-18: the separate recorded games are gone).
  const recorded = useRef(false)
  useEffect(() => {
    if (!record || recorded.current || m.s.phase !== 'over' || m.s.winner == null) return
    recorded.current = true
    // Kept in Recent matches with its own link (Jeff 2026-12-16).
    void saveMatch({ game: 'cookierun', setup: save.setup, answers: [...m.answers], when: Date.now(), winner: m.s.winner, me, vs: `CPU (${save.level})`, level: save.level })
    // Matches against the Expert computer count toward deck stats and Matchups.
    if (save.level === 'expert' && !sb && !tut && !online && !watch) reportExpert('cookierun', { ...save.setup, extras: save.setup.extras ?? [[], []] }, [...m.answers])
  })
  const all = mine ? mine.opts.map((o, i) => ({ o, i })).filter(({ i }) => !okIdx || okIdx.has(i)) : []

  // Where a card that can be chosen sits: in my hand, on the mat as a Cookie, or as a Stage.
  const onMat = (uid: number) => P.hand.includes(uid) || !!m.find(uid) || m.P(0).stage?.uid === uid || m.P(1).stage?.uid === uid
  const cardOpts = all.filter(({ o }) => o.uid != null)
  const isMain = mine?.kind === 'main'
  const isPay = mine?.kind === 'pay'
  const isTrap = mine?.kind === 'trap'
  // A choice is made on the mat when every card in it can be seen there. Otherwise the cards are laid out in a dialog.
  const ask = !!mine && ['optional', 'flip', 'mode', 'payway', 'draw'].includes(mine.kind) && cardOpts.length <= 1
  // A pick of several is always laid out in a dialog, so the cards can be ticked and then confirmed.
  const group = !T && mine?.many && cardOpts.length > 1 ? mine.many : null
  const onBoard = !!mine && !isPay && !ask && !group && mine.kind !== 'mulligan' && (isMain || (cardOpts.length > 0 && cardOpts.every(({ o }) => onMat(o.uid!))))
  const inDialog = !!mine && !onBoard && !isPay
  const withMenu = isMain || ['support', 'start', 'replace'].includes(mine?.kind || '')
  const optsFor = (uid: number) => (onBoard ? all.filter(({ o }) => o.uid === uid) : [])
  const hot = (uid: number) => (aim ? aim.picks.some((k) => k.target === uid) : optsFor(uid).length > 0)
  const pips = (c: string) => [...c].map((l) => `[${l}]`).join('')
  // The cost as it stands now, with what raised or lowered it (Jeff 2026-12-18: Eternal Sugar Cookie raised costs with no sign of it).
  const owner = (uid: number): Side => (m.find(uid)?.p ?? me) as Side
  const energy = (uid: number, a: number) => { const c = m.atkCosts(owner(uid), uid, a).find((k) => k.k === 'energy'); return c && c.k === 'energy' ? pips(c.c) : '' }
  const costWhy = (uid: number) => m.costWords(owner(uid), uid).join(', ')
  const attackLabel = (uid: number, o: Opt) => { const at = m.rl(uid).attacks[o.a!]; const w = costWhy(uid); return <>Attack{at.name ? `: ${at.name}` : ''} ({m.damage(uid, o.a!, o.target!)}) <small><Rich text={energy(uid, o.a!)} /></small>{w ? <em className="cwhy"><Rich text={`Cost ${w}`} /></em> : null}</> }

  const items = (uid: number): Item[] => {
    const os = optsFor(uid)
    const out: Item[] = []
    const seen = new Set<number>()
    for (const { o, i } of os) {
      if (o.t === 'attack') {
        if (seen.has(o.a!)) continue
        seen.add(o.a!)
        const picks = os.filter((k) => k.o.t === 'attack' && k.o.a === o.a).map((k) => ({ target: k.o.target!, i: k.i }))
        out.push({ label: attackLabel(uid, o), run: () => { setMenu(null); setAim({ uid, picks }) } })
      } else {
        const text = o.t === 'skill' ? `Use skill: ${m.rl(uid).skills[o.a!].text.replace(/^(\[[^\]]+\]\s*)+/, '')}` : mine?.kind === 'support' ? 'Place as support' : mine?.kind === 'start' ? 'Start with this Cookie' : mine?.kind === 'replace' ? 'Play to battle' : o.t === 'play' ? 'Play' : o.label
        out.push({ label: <Rich text={text} />, run: () => start(i) })
      }
    }
    return out
  }
  /** Why one of my cards cannot do anything right now, as well as the table can tell. */
  const why = (uid: number): string => {
    const ready = m.active(me).length
    const short = (c: string) => `Not enough ready energy. Cost: ${pips(c)}. Ready: ${ready}.`
    const f = m.find(uid)
    const r = m.rl(uid)
    if (f) {
      if (f.c.rested) return 'This Cookie is rested. It becomes active again at the start of your turn.'
      const cost = r.attacks.map((_, a) => m.atkCosts(me, uid, a).find((k) => k.k === 'energy')).find((k) => k && k.k === 'energy')
      if (cost && cost.k === 'energy' && cost.c.length > ready) { const w = costWhy(uid); return short(cost.c) + (w ? ` The cost is ${w}.` : '') }
      return m.s.turn <= 1 && m.s.first === me ? 'The first player cannot attack on the first turn.' : 'This Cookie cannot attack right now.'
    }
    const d = DEFS.get(id(uid))
    if (d?.type === 'Trap') return "Traps are played when your opponent's Cookie attacks."
    const cost = r.play?.costs.find((k) => k.k === 'energy')
    if (cost && cost.k === 'energy' && cost.c.length > ready) return short(cost.c)
    if (d && isCookie(d) && P.battle.every((c) => c)) return 'Your battle area is full.'
    return 'This card cannot be played right now.'
  }
  // Dragging does the same as the menu: a hand card onto your side of the mat plays it, a Cookie onto an enemy Cookie attacks it.
  const drop = (uid: number, x: number, y: number) => {
    const zone = (document.elementFromPoint(x, y) as HTMLElement | null)?.closest<HTMLElement>('[data-drop]')?.dataset.drop
    if (!zone) return
    const os = optsFor(uid)
    const hits = zone.startsWith('c:') ? os.filter((k) => k.o.t === 'attack' && k.o.target === +zone.slice(2)) : zone === 'mine' ? os.filter((k) => k.o.t !== 'attack') : []
    if (hits.length === 1) start(hits[0].i)
    else if (hits.length > 1) setMenu({ x, y, title: name(uid), cardId: id(uid), items: hits.map(({ o, i }) => ({ label: o.t === 'attack' ? attackLabel(uid, o) : <Rich text={o.t === 'skill' ? `Use skill: ${m.rl(uid).skills[o.a!].text}` : o.label} />, run: () => start(i) })) })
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
    if (busy) { if (!banner) skip(); return }
    if (aim) { const k = aim.picks.find((x) => x.target === uid); if (k) start(k.i); return }
    const os = optsFor(uid)
    if (!os.length) {
      // In a tutorial a card of mine that is not part of this step gets a gentle nudge back to the step.
      if (T && mine && (P.hand.includes(uid) || m.find(uid)?.p === me || m.P(me).stage?.uid === uid)) { setNudge((n) => n + 1); return }
      // In my Main Phase one of my own cards that cannot act says why.
      if (isMain && (P.hand.includes(uid) || m.find(uid)?.p === me)) setMenu({ x: e.clientX, y: e.clientY, title: name(uid), cardId: id(uid), items: [{ label: <Rich text={why(uid)} /> }] })
      else setRead(id(uid))
      return
    }
    // Choosing a target or a card to discard is one click. Playing a card or using a Cookie opens its menu first.
    if (!withMenu) { act(os[0].i); return }
    setMenu({ x: e.clientX, y: e.clientY, title: name(uid), cardId: id(uid), items: items(uid) })
  }
  // Buttons that are not tied to a card on the mat: Skip, Done, End turn, Extra Deck and break area plays.
  const loose = onBoard ? all.filter(({ o }) => o.uid == null || !onMat(o.uid)) : []
  const endIdx = loose.find(({ o }) => o.t === 'end')
  // Cards that can be played from a pile (the Extra Deck, the break area) are lit when that pile is opened.
  // The game offers one copy of each card. Every copy in the pile is lit and plays the same way.
  const pileOpts = (uid: number) => (isMain ? loose.filter(({ o }) => o.uid != null && (o.uid === uid || (id(o.uid) === id(uid) && !!pile?.uids.includes(o.uid) && pile.uids.includes(uid)))) : [])

  // What the step on screen does to one card: the attacker leans in, a damaged Cookie shakes, a healed one glows.
  const fxOf = (uid: number) => (!frame || frame.uid !== uid ? '' : frame.t === 'attack' ? 'lunge' : frame.t === 'damage' ? 'struck' : frame.t === 'heal' ? 'mended' : frame.t === 'block' ? 'guard' : ['play', 'support', 'stage'].includes(frame.t) ? 'landed' : '')
  const face = (uid: number, cls = '', eager = false) => (
    <img key={uid} data-uid={uid} className={`cd ${cls} ${hot(uid) ? 'hot' : ''} ${drag?.uid === uid ? 'lifted' : ''} ${fxOf(uid)}`} src={pic(id(uid))} alt={name(uid)} draggable={false} loading={eager ? 'eager' : 'lazy'} onPointerDown={(e) => grab(uid, e)} onClick={(e) => { e.stopPropagation(); click(uid, e) }} onMouseEnter={() => setZoom(id(uid))} onMouseLeave={() => setZoom(null)} />
  )
  const count = (k: string, val: ReactNode) => <div className="cnt"><span>{k}</span><b>{val}</b></div>

  const cookie = (c: Cookie | null, key: number, flip: boolean, p: Side) => {
    // Before the first turn both starting Cookies lie face down.
    const hidden = !!c && v.s.turn === 0 && p !== me
    const atk = c ? v.s.mods.filter((k) => k.k === 'atk' && k.on === c.uid).reduce((n, k) => n + k.n, 0) : 0
    const costN = c && !hidden ? v.costNotes(p, c.uid).reduce((n, k) => n + k.n, 0) : 0
    const max = c ? Math.max(DEFS.get(id(c.uid))?.hp || 0, c.hp.length) : 0
    const ups = c ? c.hp.filter((h) => h.up).length : 0
    const hp = <div className="zn hpz" onMouseEnter={(e) => { if (!c || hidden) return; const r = e.currentTarget.getBoundingClientRect(); setHpLook({ uid: c.uid, x: r.left + r.width / 2, y: p === me ? r.top : r.bottom, up: p === me }) }} onMouseLeave={() => setHpLook(null)}><label>HP</label>{c ? <><div className="hpp">{c.hp.slice(0, 8).map((h, i) => (h.up ? <img key={h.uid} data-uid={h.uid} className={`cd tiny ${frame?.t === 'hpshow' && frame.target === h.uid ? 'turned' : ''}`} src={pic(id(h.uid))} alt="" style={{ top: i * 4 }} /> : <i key={h.uid} data-uid={h.uid} className="cback" style={{ top: i * 4 }} />))}</div><div className="heart" data-hp={c.uid}>{c.hp.length}<small>/{max}</small></div>{ups ? <div className="upcount" title="Face-up HP cards">{ups} face-up</div> : null}</> : null}</div>
    const fighting = !!c && !!clash && (clash.att === c.uid || clash.target === c.uid)
    const card = (
      <div className={`zn cz ${c?.rested ? 'rested' : ''} ${fighting ? 'fighting' : ''} ${c && drag && optsFor(drag.uid).some((k) => k.o.t === 'attack' && k.o.target === c.uid) ? 'lit' : ''}`} data-drop={c ? `c:${c.uid}` : undefined}>
        {c ? <>{hidden ? <i className="cback" data-uid={c.uid} /> : face(c.uid)}{c.rested ? <em>Rested</em> : v.s.turn === 0 && p === me ? <em>Face down</em> : null}{c.equip ? <button className="eq" onClick={() => setRead(id(c.equip!.uid))}>{name(c.equip.uid)}</button> : null}{atk || costN ? <div className="atk">{atk ? <span>ATK {atk > 0 ? '+' : ''}{atk}</span> : null}{costN ? <span className={`costb ${costN > 0 ? 'up' : 'down'}`} title={`Attack cost ${v.costWords(p, c.uid).join(', ').replace(/\[(.)\]/g, (_, l: string) => COLOR[l] || l)}`}>COST {costN > 0 ? '+' : ''}{costN}</span> : null}</div> : null}</> : null}
      </div>
    )
    return <div className="cookie" key={key}>{flip ? <>{card}{hp}</> : <>{hp}{card}</>}</div>
  }
  const side = (p: Side) => {
    const S = v.P(p)
    const lv = v.breakLv(p)
    const who = p === me ? 'Your' : `${foeName}'s`
    const lit = (k: string) => (p === me && mine && ((k === 'support' && mine.kind === 'support') || (k === 'battle' && (mine.kind === 'start' || mine.kind === 'replace'))) ? 'lit' : '')
    const openBrk = () => setPile({ title: `${who} break area (LV.${lv} of 10)`, uids: [...S.brk] })
    const openTrash = () => setPile({ title: `${who} trash`, uids: [...S.trash].reverse() })
    const top = S.trash[S.trash.length - 1]
    return (
      <section className={`pside ${p === me ? 'mine' : 'opp'} ${p === me && drag && optsFor(drag.uid).some((k) => k.o.t !== 'attack') ? 'droppable' : ''}`} data-drop={p === me ? 'mine' : undefined}>
        <button className="zn zbrk" style={{ gridArea: 'brk' }} onClick={openBrk} title="See the cards in the break area">
          <label>Break area</label>
          <div className="fan" style={{ ['--n' as string]: Math.max(1, Math.min(12, S.brk.length)) }}>{S.brk.slice(-12).map((u) => <img key={u} data-uid={u} className="cd small" src={pic(id(u))} alt={name(u)} loading="lazy" onMouseEnter={() => setZoom(id(u))} onMouseLeave={() => setZoom(null)} />)}</div>
          {count('Break', <span className={lv >= 7 ? 'danger' : ''}>{lv}/10</span>)}
        </button>
        <div className={`battle ${lit('battle')}`} style={{ gridArea: 'battle' }}>
          <label>Battle area</label>
          {cookie(S.battle[0], 0, false, p)}
          {cookie(S.battle[1], 1, true, p)}
        </div>
        <div className={`zn pilez ${S.stage?.rested ? 'rested' : ''}`} style={{ gridArea: 'stage' }}><label>Stage</label>{S.stage ? face(S.stage.uid) : null}</div>
        <button className="zn pilez" style={{ gridArea: 'trash' }} onClick={openTrash} title="See the cards in the trash">{top != null ? <img key={top} data-uid={top} className="cd" src={pic(id(top))} alt="" /> : null}{count('Trash', S.trash.length)}</button>
        <div className={`zn zsup ${lit('support')}`} style={{ gridArea: 'sup' }}>
          <label>Support area</label>
          <div className="sups">{S.support.map((x) => face(x.uid, `small ${x.rested ? 'used' : ''}`))}</div>
          {count('Ready', `${S.support.filter((x) => !x.rested).length}/${S.support.length}`)}
          {p === me && !T ? <button className={`autopay ${autoPay ? 'on' : ''}`} onClick={(e) => { e.stopPropagation(); store.set('cookierun.autopay', !autoPay); setAutoPay(!autoPay) }} title="On: costs are paid with the support cards the game picks. Off: you choose which support cards to rest."><small>Auto-pay</small><b>{autoPay ? 'On' : 'Off'}</b></button> : null}
        </div>
        <div className="zn pilez" style={{ gridArea: 'deck' }} data-zone={`deck${p}`}>{S.deck.length ? <i className="cback" /> : null}{count('Deck', S.deck.length)}</div>
        {p === me && S.extra.length ? (
          <button className="zn pilez" style={{ gridArea: 'extra' }} onClick={() => setPile({ title: 'Your Extra Deck', uids: [...S.extra] })}><i className="cback" />{count('Extra', S.extra.length)}</button>
        ) : (
          <div className="zn pilez" style={{ gridArea: 'extra' }}>{S.extra.length ? <i className="cback" /> : null}{count('Extra', S.extra.length)}</div>
        )}
      </section>
    )
  }

  // Cards slide from where they were to where they are now. A card that was nowhere on screen comes from its owner's deck or hand.
  const rects = useRef(new Map<string, DOMRect>())
  const first = useRef(true)
  useLayoutEffect(() => {
    const el = root.current
    if (!el) return
    const now = new Map<string, DOMRect>()
    const on = prefs.anim !== 'off' && !first.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const ms = prefs.anim === 'fast' ? 240 : 430
    el.querySelectorAll<HTMLElement>('[data-uid]').forEach((c) => {
      const k = c.dataset.uid!
      // A card still in flight keeps the place it is flying to.
      if (c.getAnimations().some((a) => a.id === 'move' || a.id === 'strike')) { now.set(k, rects.current.get(k) ?? c.getBoundingClientRect()); return }
      const r = c.getBoundingClientRect()
      now.set(k, r)
      if (!on || c.classList.contains('lifted')) return
      let from = rects.current.get(k)
      if (!from) {
        const sideOf = c.closest('.pside.opp') ? 1 : 0
        const src = c.closest('.myhand') || c.closest('.hpp') ? el.querySelector(`[data-zone="deck${c.closest('.myhand') ? 0 : sideOf}"]`) : sideOf === 1 ? el.querySelector('.vs') : null
        if (!src) return
        from = src.getBoundingClientRect()
      }
      const dx = from.left + from.width / 2 - (r.left + r.width / 2), dy = from.top + from.height / 2 - (r.top + r.height / 2)
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return
      const t = getComputedStyle(c).transform
      const base = t === 'none' ? '' : t
      const a = c.animate([{ transform: `translate(${dx}px, ${dy}px) ${base}`, zIndex: 60 }, { transform: base || 'none', zIndex: 60 }], { duration: ms, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' })
      a.id = 'move'
    })
    rects.current = now
    first.current = false
  })
  // The arrow of an attack and the number that floats off a Cookie are placed from where those cards are on screen.
  useLayoutEffect(() => {
    const el = root.current
    if (!el || !frame) { setMarks({}); return }
    const mid = (uid: number, sel = `[data-uid="${uid}"]`) => { const r = el.querySelector(sel)?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null }
    const next: Marks = {}
    // The attacker flies at its target and back.
    if (frame.t === 'attack' && frame.uid != null && frame.target != null && prefs.anim !== 'off') {
      const a = el.querySelector<HTMLElement>(`[data-uid="${frame.uid}"]`), from = mid(frame.uid), to = mid(frame.target)
      if (a && from && to) {
        const dx = (to.x - from.x) * 0.82, dy = (to.y - from.y) * 0.82
        const fly = a.animate([{ translate: '0 0', scale: '1' }, { translate: `${dx * -0.08}px ${dy * -0.08}px`, scale: '1.06', offset: 0.18 }, { translate: `${dx}px ${dy}px`, scale: '1.18', offset: 0.5 }, { translate: `${dx * 0.9}px ${dy * 0.9}px`, scale: '1.12', offset: 0.6 }, { translate: '0 0', scale: '1' }], { duration: prefs.anim === 'fast' ? 340 : 660, easing: 'cubic-bezier(0.5, 0, 0.3, 1)' })
        fly.id = 'strike'
      }
    }
    const k = m.events.length + queue.current.length * 1000 + Date.now()
    if ((frame.t === 'damage' || frame.t === 'heal') && frame.uid != null && frame.n) { const at = mid(frame.uid, `[data-hp="${frame.uid}"]`) ?? mid(frame.uid); if (at) next.float = { ...at, text: `${frame.t === 'heal' ? '+' : '-'}${frame.n}`, good: frame.t === 'heal', k } }
    // More pop-ups over the mat (CookieRift has them, Jeff 2026-12-11): break area level, attack changes, cards drawn or discarded, HP turned face-up.
    const zone = (p: Side | undefined, sel: string) => { const r = el.querySelector(`.pside.${p === me ? 'mine' : 'opp'} ${sel}`)?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : null }
    if (frame.t === 'faint' && frame.p != null) { const at = zone(frame.p, '.zbrk'); const lv = (frame.text.match(/LV\.(\d+)/) || [])[1]; if (at && lv) next.float = { ...at, text: `Break LV ${lv}`, good: false, k, kind: 'tag' } }
    if (frame.t === 'mod' && frame.uid != null && frame.n && / attack damage/.test(frame.text)) { const at = mid(frame.uid); const gain = /gains \+/.test(frame.text); const less = /takes \d+ less/.test(frame.text); if (at) next.float = { ...at, text: less ? `Guard ${frame.n}` : `ATK ${gain ? '+' : ''}${gain ? frame.n : frame.text.match(/deals (-?\d+)/)?.[1] ?? frame.n}`, good: gain || less, k, kind: 'tag' } }
    if (frame.t === 'draw' && frame.p != null && frame.n) { const at = frame.p === me ? (() => { const r = el.querySelector('.myhand')?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.top } : null })() : (() => { const r = el.querySelector('.vs')?.getBoundingClientRect(); return r ? { x: r.left + r.width / 2, y: r.bottom + 18 } : null })(); if (at) next.float = { ...at, text: `+${frame.n} card${frame.n === 1 ? '' : 's'}`, good: true, k, kind: 'tag' } }
    if (frame.t === 'discard' && frame.p != null) { const at = zone(frame.p, '[style*="trash"]'); if (at) next.float = { ...at, text: /break area/.test(frame.text) ? 'To break area' : 'Discarded', good: false, k, kind: 'tag' } }
    if (frame.t === 'faceup' && frame.uid != null) { const at = mid(frame.uid, `[data-hp="${frame.uid}"]`) ?? mid(frame.uid); if (at) next.float = { ...at, text: 'Face-up', good: true, k, kind: 'tag' } }
    if (frame.t === 'rps' && frame.p != null) { next.float = { x: window.innerWidth / 2, y: window.innerHeight * 0.4, text: frame.p === me ? 'You win rock paper scissors!' : `${foeName} wins rock paper scissors`, good: frame.p === me, k, kind: 'tag big' } }
    if (frame.t === 'toss' && frame.p != null) { next.float = { x: window.innerWidth / 2, y: window.innerHeight * 0.4, text: frame.p === me ? 'You won the coin toss!' : `${foeName} won the coin toss`, good: frame.p === me, k, kind: 'tag big' } }
    setMarks(next)
  }, [frame, clash]) // eslint-disable-line react-hooks/exhaustive-deps

  const phase = over ? -1 : v.s.phase === 'support' ? 2 : v.s.phase === 'main' || v.s.phase === 'battle' ? 3 : v.s.phase === 'end' ? 4 : -1
  const status = over ? 'Match over' : busy ? 'Resolving' : !req ? '' : mine ? 'Your decision' : online ? `${foeName} is choosing` : 'CPU is thinking'
  const about = onBoard && !withMenu && !isTrap && deed.current ? deed.current.uid : null
  // While the CPU decides, say what it is deciding (CookieRift: "Waiting for Bot to choose a support card").
  const WAIT: Record<string, string> = { main: 'to play its turn', support: 'to choose a support card', trap: 'to answer your attack with a Trap or Blocker, or pass', target: 'to choose a target', discard: 'to choose cards', take: 'to choose cards', mulligan: 'to keep or redraw its hand', start: 'to choose its first Cookie', replace: 'to bring out a Cookie', flip: 'to use a FLIP', optional: 'to decide on an effect', toss: 'to choose first or second', rps: 'to throw rock, paper or scissors', hpPick: 'to turn HP cards face-up', order: 'to choose an order', draw: 'to choose how many to draw', mode: 'to choose an effect' }
  const waiting = !over && !busy && req && !mine ? `Waiting for ${online ? foeName : 'the CPU'} ${WAIT[req.kind] || 'to decide'}...` : ''
  const line = over || busy ? '' : waiting ? waiting : aim ? `Choose a target for ${name(aim.uid)}'s attack.` : mine ? (isMain ? (cardOpts.length ? 'Click or drag a glowing card to play it, or a glowing Cookie to attack. End your turn when you are done.' : 'Nothing else can be played and no Cookie can attack right now. End your turn.') : isTrap ? 'Trap step: use a glowing Trap or Blocker, or pass.' : onBoard ? mine.text : '') : ''
  const shown = (r: Req) => (r.show || []).filter((u) => !r.opts.some((o) => o.uid === u))

  // Card names in the game log can be pointed at and clicked.
  const names = useMemo(() => {
    const map = new Map<string, string>()
    for (const cid of m.s.cards) { const d = DEFS.get(cid); if (d && !map.has(d.name)) map.set(d.name, cid) }
    const list = [...map.keys()].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    return { map, re: list.length ? new RegExp(`(${list.join('|')})`, 'g') : null }
  }, [m])
  const logLine = (text: string) => (names.re ? text.split(names.re).map((part, i) => { const cid = names.map.get(part); return cid ? <button key={i} className="cn" onClick={() => setRead(cid)} onMouseEnter={() => setZoom(cid)} onMouseLeave={() => setZoom(null)}>{part}</button> : <Rich key={i} text={part} /> }) : <Rich text={text} />)
  const logTo = watch ? evs.slice(0, wi + 1).filter((e) => !e.mute).length : m.log.length - (busy ? queue.current.filter((e) => !e.mute).length : 0)

  // The card shown large beside a dialog: the one under the pointer, or the first one in it.
  const preview = (cardId: string | null) => (cardId ? (
    <aside className="dprev">
      <img src={pic(cardId)} alt="" />
      <b>{DEFS.get(cardId)?.name}</b>
      <small>{kindLine(cardId)}</small>
      <CardText id={cardId} />
    </aside>
  ) : null)
  const tile = (key: number, uid: number, note?: string, onClick?: () => void, cls = '') => (
    <button key={key} className={`ctile ${cls} ${onClick ? '' : 'still'}`} onClick={onClick} onMouseEnter={() => setLook(id(uid))} onFocus={() => setLook(id(uid))}>
      <img className="cd big" src={pic(id(uid))} alt="" loading="lazy" />
      <span>{name(uid)}</span>
      {note && note !== name(uid) ? <em>{note}</em> : null}
    </button>
  )

  /** One Cookie's HP cards from the top, the next one to go first. Face-up ones are shown; face-down ones stay hidden from both players (3-10-3). */
  const hpCards = (uid: number, pick?: { a: number; i: number; k: number }[], multi = false) => {
    const f = v.find(uid)
    if (!f) return null
    const list = [...f.c.hp].map((h, i) => ({ h, i })).reverse()
    return (
      <div className="hprow">
        {list.map(({ h, i }, n) => {
          const p = pick?.find((x) => x.a === i)
          // A ticked card in a pick of several is about to turn face-down.
          const on = multi && !!p && sel.includes(h.uid)
          const key = !multi && p && p.k <= 9 ? p.k : undefined
          const body = <>{h.up ? <img className="cd" src={pic(id(h.uid))} alt={name(h.uid)} onMouseEnter={() => setZoom(id(h.uid))} onMouseLeave={() => setZoom(null)} /> : <i className="cback" />}<span className="hpn">{key ? <kbd>{key}</kbd> : n + 1}</span>{on ? <span className="hpon">Face-down</span> : null}<small>{n === 0 ? 'Takes damage next' : i === 0 ? 'Bottom' : h.up ? 'Face-up' : ''}</small></>
          return p ? <button key={h.uid} className={`hpc can ${on ? 'on' : ''}`} data-key={key} onClick={() => (multi ? tick(h.uid) : act(p.i))}>{body}</button> : <div key={h.uid} className={`hpc ${h.up ? 'up' : ''}`}>{body}</div>
        })}
      </div>
    )
  }
  const hpPanel = (uid: number, pos: CSSProperties) => {
    const f = v.find(uid)
    if (!f) return null
    const down = f.c.hp.filter((h) => !h.up).length
    const up = f.c.hp.length - down
    const max = Math.max(DEFS.get(id(uid))?.hp || 0, f.c.hp.length)
    return (
      <aside className="hppanel" style={pos}>
        <header><small>{f.p === me ? 'Your HP' : `${foeName}'s HP`}</small><b>{name(uid)}</b><span className="hpcount">{f.c.hp.length} / {max}</span></header>
        {hpCards(uid)}
        <p>{down ? `${down} face-down HP card${down === 1 ? '' : 's'} stay${down === 1 ? 's' : ''} hidden from both players.` : 'All HP cards are face-up.'}{up ? ` ${up} face-up, seen by both players.` : ''} Damage takes them from the top, one at a time.</p>
      </aside>
    )
  }

  // A pick of several: tap cards to tick or untick them, then confirm.
  const tick = (u: number) => {
    const most = group ? group.n - group.at : 0
    setSel(sel.includes(u) ? sel.filter((k) => k !== u) : sel.length < most ? [...sel, u] : sel)
  }
  const pickHint = (g: NonNullable<Req['many']>) => {
    const need = g.min - g.at, most = g.n - g.at
    if (sel.length < need) return `Choose ${need - sel.length} more, then confirm.`
    return sel.length ? `${sel.length} chosen${most > sel.length ? ` (up to ${most})` : ''}. Confirm to use ${sel.length === 1 ? 'it' : 'them'}.` : `Tap up to ${most} card${most === 1 ? '' : 's'}, then confirm.`
  }
  const pickBtns = (g: NonNullable<Req['many']>, plain: { o: Req['opts'][number]; i: number }[]) => {
    const need = g.min - g.at
    const none = plain.find(({ o }) => o.t === 'none')
    // Nothing ticked on an "up to" pick: 1 skips it. Otherwise 1 confirms the ticked cards.
    if (!sel.length && need <= 0 && none) return <button className="dbtn alt" data-key="1" onClick={() => act(none.i)}><kbd>1</kbd>{none.o.label}</button>
    const ok = sel.length >= need && sel.length > 0
    return (
      <>
        <button className="dbtn" data-key={ok ? 1 : undefined} disabled={!ok} onClick={() => confirmPicks(sel)}>{ok ? <kbd>1</kbd> : null}Confirm</button>
        {sel.length ? <button className="dbtn alt" data-key="2" onClick={() => setSel([])}><kbd>2</kbd>Clear</button> : null}
      </>
    )
  }

  const dialog = () => {
    if (!mine) return null
    // Rock paper scissors at the start (Jeff, 2026-12-15): pick a throw; a tie shows both throws and asks again.
    if (mine.kind === 'rps') {
      const last = lastRound(mine.rps)
      return (
        <div className="veil aside">
          <div className="dlg rps-dlg">
            <h2>Rock paper scissors</h2>
            {last ? <RpsRound round={last} me={me} names={save.setup.names} /> : null}
            <p><Rich text={mine.text} /></p>
            <RpsPick keys onPick={(i) => act(i)} />
            <div className="btns"><button className="dbtn alt see" onClick={() => setPeek(true)}>View board</button></div>
          </div>
        </div>
      )
    }
    if (mine.kind === 'hpPick') {
      const uid = mine.opts[0]?.target ?? mine.show?.[0]
      const picks = mine.opts.map((o, i) => ({ o, i })).filter(({ o }) => o.t === 'hp').map(({ o, i }, j) => ({ a: o.a!, i, k: j + 1 }))
      const stop = mine.opts.findIndex((o) => o.t === 'none')
      return (
        <div className="veil aside">
          <div className="dlg hppick">
            <h2>{TITLE.hpPick}</h2>
            <p><Rich text={mine.text} /></p>
            <p className="note">Pick a place in the pile. Nobody knows what the face-down cards are until they turn over, and turning a card face-up does not use its FLIP.</p>
            {uid != null ? hpCards(uid, picks) : null}
            <div className="btns">
              {stop >= 0 ? <button className="dbtn alt" onClick={() => act(stop)}>{mine.opts[stop].label}</button> : null}
              <button className="dbtn alt see" onClick={() => setPeek(true)}>View board</button>
            </div>
          </div>
        </div>
      )
    }
    // Turning face-up HP cards face-down to pay (Candied Yam Cookie): each Cookie's HP pile, top card first, like the face-up screen (Jeff 2026-12-18).
    if (mine.hpOf?.length) {
      const B = v.P(mine.p).battle
      let k = 0
      const piles = mine.hpOf.map((cu) => {
        const f = v.find(cu)
        const picks = f ? cardOpts.filter(({ o }) => f.c.hp.some((h) => h.uid === o.uid)).map(({ o, i }) => ({ a: f.c.hp.findIndex((h) => h.uid === o.uid), i, k: ++k })) : []
        const side = B.findIndex((c) => c?.uid === cu)
        const twin = side >= 0 && B[1 - side] && name(B[1 - side]!.uid) === name(cu)
        return { cu, picks, label: twin ? `${name(cu)} (${side === 0 ? 'left' : 'right'})` : name(cu) }
      })
      const need = mine.many ? mine.many.n - mine.many.at : 1
      return (
        <div className="veil aside">
          <div className="dlg hppick hpdown">
            <h2>Turn HP cards face-down</h2>
            <p><Rich text={mine.text} /></p>
            <p className="note">{group ? `Tap ${need} face-up card${need === 1 ? '' : 's'}, then confirm.` : 'Tap the face-up card to turn face-down.'} Cards with a gold edge can be chosen.</p>
            {piles.map(({ cu, picks, label }) => (
              <section key={cu} className="hppile">
                <h3>{label}<small>{picks.length} face-up</small></h3>
                {hpCards(cu, picks, !!group)}
              </section>
            ))}
            {group ? <p className="phint">{pickHint(group)}</p> : null}
            <div className="btns">
              {group ? pickBtns(group, all.filter(({ o }) => o.uid == null)) : null}
              <button className="dbtn alt see" onClick={() => setPeek(true)}>View board</button>
            </div>
          </div>
        </div>
      )
    }
    const seen = shown(mine)
    const plain = all.filter(({ o }) => o.uid == null)
    // One card with a yes or no question (a FLIP, an optional effect): the card is the subject, not a choice among cards.
    const single = cardOpts.length === 1
    const one = cardOpts[0]?.o.uid ?? seen[0]
    const big = look ?? (one != null ? id(one) : null)
    const tiles = single ? [] : cardOpts
    return (
      <div className={`veil ${single || !big ? 'aside' : ''}`}>
        <div className={`dlg ${mine.kind === 'mulligan' ? 'six' : single ? 'one' : big ? 'wide' : ''}`}>
          <h2>{mine.kind === 'toss' && mine.rps ? 'Rock paper scissors' : TITLE[mine.kind] || 'Your decision'}</h2>
          {mine.kind === 'toss' && lastRound(mine.rps) ? <RpsRound round={lastRound(mine.rps)!} me={me} names={save.setup.names} /> : null}
          <p><Rich text={mine.text} /></p>
          {mine.kind === 'toss' && !mine.rps ? <div className="coin" aria-hidden="true"><span>Heads</span></div> : null}
          {mine.kind === 'toss' ? <p className="note">Going first: you skip your first draw and cannot attack on your first turn. Going second: you draw and may attack right away.</p> : null}
          {mine.kind === 'mulligan' ? <p className="note">{m.s.first === me ? 'You go first: you skip your first draw and cannot attack on your first turn.' : 'You go second: you may attack on your first turn.'}</p> : null}
          {single ? (
            <div className="solo">
              <img src={pic(id(one!))} alt={name(one!)} />
              <div><b>{name(one!)}</b><small>{kindLine(id(one!))}</small><div className="fx"><CardText id={id(one!)} /></div></div>
            </div>
          ) : big ? (
            <div className="dbody">
              <div className="dmain">
                {seen.length ? <div className="cards">{seen.map((u) => tile(u, u))}</div> : null}
                {tiles.length ? <div className="cards">{tiles.map(({ o, i }) => group ? tile(i, o.uid!, o.label, () => tick(o.uid!), sel.includes(o.uid!) ? 'on' : '') : tile(i, o.uid!, o.label, () => act(i)))}</div> : null}
              </div>
              {preview(big)}
            </div>
          ) : null}
          {group ? <p className="phint">{pickHint(group)}</p> : null}
          <div className="btns">
            {group ? pickBtns(group, plain) : null}
            {single ? <button className="dbtn" data-key="1" onClick={() => { const keep = anchor.current; start(cardOpts[0].i); anchor.current = keep }}><kbd>1</kbd>{cardOpts[0].o.label}</button> : null}
            {(group ? [] : plain).map(({ o, i }, j) => { const k = j + (single ? 2 : 1); return <button key={i} data-key={k <= 9 ? k : undefined} className={`dbtn ${single || ['none', 'no', 'redraw'].includes(o.t) ? 'alt' : ''} ${o.label.length > 24 ? 'long' : ''}`} onClick={() => act(i)}>{k <= 9 ? <kbd>{k}</kbd> : null}{o.label}</button> })}
            <button className="dbtn alt see" onClick={() => setPeek(true)}>View board</button>
          </div>
        </div>
      </div>
    )
  }

  // What is happening, in pictures: the card, and for an attack an arrow with the damage to its target.
  const strip = (uid: number, target?: number, dmg?: number, what?: string) => (
    <div className="strip">
      <img className="cd" src={pic(id(uid))} alt={name(uid)} title={name(uid)} onMouseEnter={() => setZoom(id(uid))} onMouseLeave={() => setZoom(null)} />
      {target != null ? <><span className="shot"><b>-{dmg}</b><i /></span><img className="cd" src={pic(id(target))} alt={name(target)} title={name(target)} onMouseEnter={() => setZoom(id(target))} onMouseLeave={() => setZoom(null)} /></> : <span className="does"><b>{name(uid)}</b>{what ? <small>{what}</small> : null}</span>}
    </div>
  )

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
      <div className="veil aside">
        <div className="dlg pay">
          <h2>Choose Support Cards to Rest</h2>
          {deed.current ? <p className="sub">{deed.current.target != null ? `${name(deed.current.uid)} attacks ${name(deed.current.target)} for ${deed.current.dmg}` : deed.current.what === 'Skill' ? `${name(deed.current.uid)} uses its skill` : `Play ${name(deed.current.uid)}`}</p> : null}
          {deed.current ? strip(deed.current.uid, deed.current.target, deed.current.dmg, deed.current.what) : <p>Select {need} active support card{need === 1 ? '' : 's'} to pay for {doing.current || (mine.show?.length ? name(mine.show[0]) : 'this')}.</p>}
          {deed.current?.what === 'Attack' && costWhy(deed.current.uid) ? <p className="note cwhy"><Rich text={`Attack cost ${costWhy(deed.current.uid)}.`} /></p> : null}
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

  // Trap step: who is attacking whom, for how much, and what I can answer with.
  const trapPanel = () => {
    if (!mine || !isTrap || !mine.show || mine.show.length < 2) return null
    const [att, target] = mine.show
    const dmg = mine.text.match(/for (\d+)/)?.[1] ?? '?'
    const hp = m.find(target)?.c.hp.length ?? 0
    return (
      <aside className="trapbox">
        <h3>Trap step</h3>
        {strip(att, target, +dmg || 0, 'Attack')}
        <div className="nums"><div><small>Incoming damage</small><b>{dmg}</b></div><div><small>Your HP</small><b>{hp}</b></div></div>
        {+dmg >= hp ? <p className="ko">If nothing stops it, {name(target)} faints and goes to your break area (LV.{m.breakLv(me) + m.lvOf(target)} of 10).</p> : +dmg > 0 ? <p className="ko soft">{name(target)} is left with {hp - +dmg} HP if nothing stops it.</p> : null}
        {cardOpts.map(({ o, i }, j) => <button key={i} data-key={j + 2 <= 9 ? j + 2 : undefined} className="useit" onClick={() => start(i)} onMouseEnter={() => setZoom(id(o.uid!))} onMouseLeave={() => setZoom(null)}><img className="cd" src={pic(id(o.uid!))} alt="" /><span><b>{j + 2 <= 9 ? <kbd>{j + 2}</kbd> : null}{o.label}</b><small>{kindLine(id(o.uid!))}</small></span></button>)}
        {all.filter(({ o }) => o.uid == null).map(({ i }) => <button key={i} data-key="1" className="dbtn" onClick={() => act(i)}><kbd>1</kbd>Pass</button>)}
      </aside>
    )
  }

  const banner = frame && prefs.banners && BANNER[frame.t] && frame.uid != null ? frame : null
  const seg = <T extends string>(val: T, list: [T, string][], set: (x: T) => void) => <span className="pseg">{list.map(([k, l]) => <button key={k} className={k === val ? 'on' : ''} onClick={() => set(k)}>{l}</button>)}</span>

  const sided = !!(banner || (!peek && !over && (isTrap || isPay || (inDialog && mine?.kind !== 'mulligan' && (cardOpts.length === 1 || (cardOpts.length === 0 && !mine?.show?.length))))))
  const turnCls = over || !v.s.turn ? '' : v.s.active === me ? 'turn-me' : 'turn-them'
  const reader = zoom || lastZoom
  // The coach's line: a note on the CPU's move, the step to take now, or what is going on. The last line stays while moves play out.
  const said = useRef('')
  const live = note || (mine && beat?.say) || (!busy && req && req.p !== me ? (both ? '' : online ? `${foeName} is making a move.` : "The CPU is making its move. Watch what it does.") : '')
  if (live) said.current = live
  const learn = lesson && beat?.learn ? beat.learn : null
  const lessonCard = learn ? learn[Math.min(page, learn.length - 1)] : null
  const coach = T && !over && !learn && !intro ? (
    <aside className={`coach ${note ? 'note' : mine ? 'go' : 'idle'}`} aria-live="polite">
      <img className="coach-face" src={pic(T.coach)} alt="" />
      <div className="coach-body">
        <small>Coach · Turn {v.s.turn || 1}</small>
        <p key={nudge ? `n${nudge}` : 'p'} className={nudge && mine ? 'nudged' : ''}><Rich text={said.current} /></p>
        {nudge && mine ? <em>Not that one right now. Follow the glowing card or button.</em> : null}
        {note ? <button className="dbtn" data-key="1" onClick={() => { setNote(null); setNudge(0) }}><kbd>1</kbd>OK</button> : null}
      </div>
    </aside>
  ) : null
  return (
    <main ref={root} className={`crt mt ${T ? 'tut' : ''} ${turnCls} ${sided ? 'sided' : ''} ${drag ? 'dragging' : ''} ${busy ? 'busy' : ''} ${prefs.preview === 'large' ? 'bigzoom' : ''} ${aim || (onBoard && !isMain && !isTrap && mine?.kind !== 'support') ? 'picking' : ''}`}>
      {online?.bar}
      <header className="crt-top mbar">
        <div className="mbar-l track" aria-live="polite">
          <span className="mbar-game">CookieRun: Braverse</span>
          <span className="mbar-count">{v.s.turn ? <>Turn <b>{v.s.turn}</b></> : 'Setting up'}</span>
          <ol className="mbar-steps">{PHASES.map((p, i) => <li key={p} className={i === phase ? 'on' : ''}>{p}</li>)}</ol>
          <span className={`mbar-who ${turnCls === 'turn-me' ? 'me' : turnCls ? 'them' : ''}`}>{over ? 'Match over' : !v.s.turn ? 'Getting ready' : v.s.active === me ? (both ? `${save.setup.names[me]}'s turn` : 'Your turn') : `${foeName}'s turn`}</span>
          <em className={`mbar-note ${mine ? 'go' : ''}`}>{watch ? `Replay, step ${wi + 1} of ${evs.length}` : status}</em>
        </div>
        <div className="mbar-r tools">
          {busy && !watch ? <button className="tbtn ctl" onClick={skip}>Skip</button> : null}
          <div className="seg" role="group" aria-label="Animation speed">
            <button className={prefs.anim === 'normal' ? 'on' : ''} onClick={() => pref({ anim: 'normal' })}>1×</button>
            <button className={prefs.anim === 'fast' ? 'on' : ''} onClick={() => pref({ anim: 'fast' })}>2×</button>
          </div>
          <button className="tbtn ctl" aria-pressed={prefs.sound} onClick={() => { pref({ sound: !prefs.sound }); if (!prefs.sound) sfx('tick') }}>Sound {prefs.sound ? 'on' : 'off'}</button>
          {watch || T || online ? null : <button className="tbtn ctl" disabled={!mine || m.answers.length === 0} onClick={undo} title="Go back to your previous decision">Undo</button>}
          <LangMenu />
          <button className="tbtn ctl mbar-menu" onClick={() => setPanel(!panel)}>Menu</button>
        </div>
      </header>
      <div className="crt-main">
        <div className="stagewrap" onClick={busy && !banner ? skip : undefined}>
          <div className={`vs ${(watch || sb) && openHand ? 'open' : ''}`}><span className="who-name">{foeName}</span><span className="plate-stat">Hand <b>{v.P(foe).hand.length}</b></span><div className="backs">{(watch || sb) && openHand ? v.P(foe).hand.map((u) => <img key={u} className="cd" src={pic(id(u))} alt={name(u)} onMouseEnter={() => setZoom(id(u))} onMouseLeave={() => setZoom(null)} />) : v.P(foe).hand.slice(0, 10).map((u) => <i key={u} className="cback" />)}</div></div>
          <div className="pmat">
            {side(foe)}
            <div className="pmid" />
            {side(me)}
          </div>
          <div className="myhand">
            {v.P(me).hand.map((u, i, h) => <span key={u} style={{ ['--i' as string]: i - (h.length - 1) / 2 }}>{face(u, '', true)}</span>)}
          </div>
        </div>
        <div className={`crt-act mact ${mine ? 'go' : ''}`}>
          <div className="who mine"><span className="who-name">{both ? save.setup.names[me] : 'You'}</span><span className="plate-stat">Hand <b>{v.P(me).hand.length}</b></span></div>
          {peek ? (
            <div className="say on"><span>You are looking at the board.</span><button className="tbtn" onClick={() => setPeek(false)}>{over ? 'Back to the result' : 'Back to your decision'}</button></div>
          ) : busy ? (
            <div className="say on quiet"><span>{logLine(frame!.text)}</span></div>
          ) : line || (loose.length && !isMain) ? (
            <div className="say on">
              <span><Rich text={line} /></span>
              {about != null ? <button className="tbtn" onClick={() => setRead(id(about))}>Read {name(about)}</button> : null}
              {aim ? <button className="tbtn" onClick={() => setAim(null)}>Cancel</button> : !isMain && !isTrap ? loose.map(({ o, i }) => <button key={i} className="tbtn go" onClick={() => act(i)}>{o.label}</button>) : null}
            </div>
          ) : <div className="say" />}
          {isMain && !aim ? (
            <div className="crt-end act-btns">
              {loose.filter(({ o }) => o.t !== 'end' && o.uid == null).map(({ o, i }) => <button key={i} className="tbtn" onClick={() => start(i)}>{o.label}</button>)}
              {endIdx ? <button className="endturn" onClick={() => act(endIdx.i)}>End turn</button> : null}
            </div>
          ) : null}
        </div>
      </div>

      {marks.float ? <div key={marks.float.k} className={`floaty ${marks.float.good ? 'good' : ''} ${marks.float.kind || ''}`} style={{ left: marks.float.x, top: marks.float.y }}>{marks.float.text}</div> : null}
      {frame?.t === 'turn' ? <div key={`t${v.s.turn}`} className={`turnflag ${frame.p === me ? 'me' : ''}`}><small>Turn {v.s.turn}</small>{frame.p === me ? (both ? `${save.setup.names[me]}'s turn` : 'Your turn') : `${foeName}'s turn`}</div> : null}
      {banner ? (
        <div key={`b${logTo}`} className={`fxcard ${banner.p === me ? 'me' : 'them'}`}>
          <img src={pic(id(banner.uid!))} alt="" />
          <div><small>{banner.p === me ? (both ? save.setup.names[me] : 'You') : foeName} · {BANNER[banner.t]}</small><b>{name(banner.uid!)}</b><p><Rich text={DEFS.get(id(banner.uid!))?.text || ''} /></p>{watch && playing ? null : <button className="dbtn" data-key="1" autoFocus onClick={pump}><kbd>1</kbd>Continue</button>}</div>
        </div>
      ) : null}

      <aside className="crt-side side">
      <aside className="crt-zoom peek">{reader ? <><img src={pic(reader)} alt="" /><div className="zinfo"><b>{DEFS.get(reader)?.name}</b><small>{kindLine(reader)}</small><CardText id={reader} /></div></> : <p className="peek-empty">Point at a card to read it here.</p>}</aside>
      <div className={`crt-log ${logOpen ? '' : 'shut'}`}>
        <h3 className="log-title">Match log</h3>
        {logOpen ? <ol ref={logRef}>{m.log.slice(Math.max(0, logTo - 80), logTo).map((l, i) => { const ic = logIcon(l.text); return <li key={i} className={`${/^Turn \d+/.test(l.text) ? 'turn' : / attacks | damage/.test(l.text) ? 'hit' : / plays | places | awakens /.test(l.text) ? 'put' : ''} ${/^(You|Your)\b/.test(l.text) ? 'me' : /^CPU\b/.test(l.text) ? 'them' : ''}`}><i className={`lic lic-${ic}`} aria-hidden="true" />{logLine(l.text)}</li> })}</ol> : null}
        {planOpen ? <div className="crt-plan"><b>The CPU read its deck: {cpuPlan.styles.join(" + ")}</b><ul>{cpuPlan.lines.map((l, i) => <li key={i}>{l}</li>)}</ul></div> : null}
        <div className="crt-logbtns">
          <button className="tbtn" onClick={() => setLogOpen(!logOpen)}>{logOpen ? 'Hide game log' : 'Game log'}</button>
          {T || both || online ? null : <button className="tbtn" onClick={() => setPlanOpen(!planOpen)} title="The game plan the CPU chose after reading its deck">{planOpen ? 'Hide CPU plan' : `CPU plan: ${cpuPlan.styles.join(' + ')}`}</button>}
        </div>
      </div>
      </aside>
      {coach}
      {isTrap && !peek ? trapPanel() : null}
      {hpLook ? hpPanel(hpLook.uid, { left: Math.max(8, Math.min(hpLook.x - 190, window.innerWidth - 388)), ...(hpLook.up ? { bottom: window.innerHeight - hpLook.y + 10 } : { top: hpLook.y + 10 }) }) : null}

      {menu ? (
        <div className="veil clear" data-esc onClick={() => setMenu(null)}>
          <div className="cmenu" style={{ left: Math.max(8, Math.min(menu.x - 20, window.innerWidth - 336)), ...(menu.y > window.innerHeight / 2 ? { bottom: window.innerHeight - menu.y + 10 } : { top: menu.y + 10 }) }} onClick={(e) => e.stopPropagation()}>
            <h3>{menu.title}</h3>
            {(() => { let k = 0; return menu.items.map((it, i) => (it.run ? <button key={i} data-key={++k} onClick={it.run}><kbd>{k}</kbd>{it.label}</button> : <p key={i} className="cant">{it.label}</p>)) })()}
            <button className="quiet" data-key={menu.items.filter((it) => it.run).length + 1} onClick={() => { setRead(menu.cardId); setMenu(null) }}><kbd>{menu.items.filter((it) => it.run).length + 1}</kbd>Read card</button>
          </div>
        </div>
      ) : null}

      {panel ? (
        <div className="veil clear" onClick={() => setPanel(false)}>
          <div className="tmenu" onClick={(e) => e.stopPropagation()}>
            <h3>Table menu</h3>
            <label>Animations {seg(prefs.anim, [['normal', 'Normal'], ['fast', 'Fast'], ['off', 'Off']], (x) => pref({ anim: x }))}</label>
            <label>Sound {seg(prefs.sound ? 'on' : 'off', [['on', 'On'], ['off', 'Off']], (x) => { pref({ sound: x === 'on' }); if (x === 'on') sfx('tick') })}</label>
            <label>Effect pop ups {seg(prefs.banners ? 'on' : 'off', [['on', 'On'], ['off', 'Off']], (x) => pref({ banners: x === 'on' }))}</label>
            <label>Auto-pay costs {seg(autoPay ? 'on' : 'off', [['on', 'On'], ['off', 'Off']], (x) => { store.set('cookierun.autopay', x === 'on'); setAutoPay(x === 'on') })}</label>
            <label>Card preview {seg(prefs.preview, [['standard', 'Standard'], ['large', 'Large']], (x) => pref({ preview: x }))}</label>
            <button onClick={() => { if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.() }}>Full screen on or off</button>
            {online ? null : <button onClick={() => { setPanel(false); setReport({ note: '', state: 'write' }) }}>Report a problem</button>}
            {online ? <button className="warn" onClick={() => { setPanel(false); onMenu() }}>Leave the match (you lose)</button> : T ? <>
              <button onClick={() => { setPanel(false); onAgain() }}>Restart the tutorial</button>
              <button onClick={onMenu}>Leave the tutorial</button>
            </> : sb ? <>
              {onEdit ? <button onClick={() => { setPanel(false); onEdit(m.board()) }}>Edit the board from here</button> : null}
              <button onClick={() => { setPanel(false); goBack(0) }}>Back to the start of this setup</button>
              <button onClick={onLeave}>Leave table (the match is kept)</button>
              <button className="warn" onClick={onMenu}>Close the sandbox match</button>
            </> : <>
              <button onClick={() => { setPanel(false); onAgain() }}>New game with the same decks</button>
              <button onClick={onLeave}>Leave table (the match is kept)</button>
              <button className="warn" onClick={onMenu}>Concede and leave</button>
            </>}
          </div>
        </div>
      ) : null}

      {report ? (
        <div className="veil ovr">
          <div className="dlg">
            <h2>Report a problem</h2>
            {report.state === 'sent' ? (
              <><p>Thank you! Your report{report.id ? ` (number ${report.id})` : ''} was sent with this match, so we can replay exactly what happened.</p><div className="btns"><button className="dbtn" onClick={() => setReport(null)}>Back to the match</button></div></>
            ) : (
              <>
                <p>Tell us what went wrong: a card that did the wrong thing, a rule that was not followed, or anything that looked off. The match up to this point is sent along with it.</p>
                <textarea className="rnote" rows={5} maxLength={1500} autoFocus placeholder="For example: Mala Sauce Cookie should have dealt 1 damage after it was hit, but nothing happened." value={report.note} onChange={(e) => setReport({ ...report, note: e.target.value, state: 'write' })} />
                {report.state === 'failed' ? <p className="phint">The report could not be sent. Please check your connection and try again.</p> : null}
                <div className="btns"><button className="dbtn" disabled={!report.note.trim() || report.state === 'sending'} onClick={sendReport}>{report.state === 'sending' ? 'Sending' : 'Send report'}</button><button className="dbtn alt" onClick={() => setReport(null)}>Cancel</button></div>
              </>
            )}
          </div>
        </div>
      ) : null}

      {inDialog && !over && !peek ? dialog() : null}
      {isPay && !autoPay && !over && !peek ? payDialog() : null}

      {pile ? (
        <div className="veil" onClick={() => { setPile(null); setChosen(null) }}>
          <div className="dlg wide" onClick={(e) => e.stopPropagation()}>
            <h2>{pile.title}</h2>
            {pile.uids.length ? (
              <div className="dbody">
                <div className="dmain"><div className="cards">{pile.uids.map((u) => tile(u, u, undefined, () => { setLook(id(u)); setChosen(u) }, `${pileOpts(u).length ? 'can' : ''} ${chosen === u ? 'on' : ''}`))}</div></div>
                {preview(look && pile.uids.some((u) => id(u) === look) ? look : id(pile.uids[0]))}
              </div>
            ) : <p>No cards here yet.</p>}
            <div className="btns">
              {chosen != null && pile.uids.includes(chosen) ? pileOpts(chosen).map(({ o, i }) => <button key={i} className="dbtn" onClick={() => { setPile(null); setChosen(null); start(i) }}>{o.label}</button>) : null}
              <button className={`dbtn ${chosen != null && pileOpts(chosen).length ? 'alt' : ''}`} onClick={() => { setPile(null); setChosen(null) }}>Close</button>
            </div>
          </div>
        </div>
      ) : null}

      {read ? (
        <div className="veil ovr" data-esc onClick={() => setRead(null)}>
          <div className="reader" onClick={(e) => e.stopPropagation()}>
            <img src={pic(read)} alt="" />
            <div><h2>{DEFS.get(read)?.name}</h2><small>{kindLine(read)}</small><CardText id={read} /><button className="dbtn" onClick={() => setRead(null)}>Close</button></div>
          </div>
        </div>
      ) : null}

      <RpsResult keys lines={m.log.slice(0, logTo).map((l) => l.text)} me={me} names={save.setup.names} off={intro || !!watch} />
      {intro ? (
        <div className="versus" onClick={() => setIntro(false)}>
          <div className="vs-side theirs"><span>{online ? foeName : 'CPU'}</span></div>
          <b>VS</b>
          <div className="vs-side mine"><span>You</span></div>
          <small>Tap to skip</small>
        </div>
      ) : null}
      {T && lessonCard && learn ? (
        <div className="veil tutveil">
          <div className="lesson" key={`${m.answers.length}.${page}`}>
            <img className="coach-face" src={pic(T.coach)} alt="" />
            <div>
              <small>{T.you} · Tutorial</small>
              <h2>{lessonCard.title}</h2>
              <p><Rich text={lessonCard.text} /></p>
              <div className="lesson-foot">
                {learn.length > 1 ? <span className="dots">{learn.map((_, i) => <i key={i} className={i === page ? 'on' : ''} />)}</span> : <span />}
                <button className="dbtn" data-key="1" autoFocus onClick={() => { if (page >= learn.length - 1) { setLearned(m.answers.length); setPage(0); setNudge(0) } else setPage(page + 1) }}><kbd>1</kbd>{page >= learn.length - 1 ? 'Got it' : 'Next'}</button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
      {drag ? <img className="ghost" src={pic(id(drag.uid))} alt="" style={{ left: drag.x, top: drag.y }} /> : null}

      {watch ? (
        <div className="replaybar">
          <button className="tbtn" onClick={() => wGo(0)} title="Back to the start">Start</button>
          <button className="tbtn" onClick={() => wGo([...wTurns].reverse().find((i) => i < wi) ?? 0)} title="The turn before">Turn back</button>
          <button className="tbtn" onClick={() => wGo([...wLines].reverse().find((i) => i < wi) ?? 0)} title="One line back">Step back</button>
          <button className="endturn" onClick={() => { if (wi >= evs.length - 1) setWi(0); setPlaying(!playing) }}>{playing ? 'Pause' : 'Play'}</button>
          <button className="tbtn" onClick={() => wGo(wLines.find((i) => i > wi) ?? evs.length - 1)} title="One line on">Step on</button>
          <button className="tbtn" onClick={() => wGo(wTurns.find((i) => i > wi) ?? evs.length - 1)} title="The next turn">Next turn</button>
          <input type="range" min={0} max={Math.max(0, evs.length - 1)} value={wi} onChange={(e) => wGo(+e.target.value)} aria-label="Replay position" />
          <label className="rtoggle"><input type="checkbox" checked={openHand} onChange={(e) => setOpenHand(e.target.checked)} /> Show the CPU's hand</label>
          <button className="tbtn" onClick={() => void shareIt()}>{shareLabel}</button>
          <button className="tbtn" onClick={onMenu}>Close replay</button>
        </div>
      ) : null}
      {over && !peek && T && m.s.winner === me ? (
        <div className="shade result-shade won">
          <div className="result-pop tutdone">
            <i className="rays" />
            <span className="result-kicker">Tutorial complete</span>
            <h2>You did it!</h2>
            <p>{T.win}</p>
            <dl>
              <div><dt>Turns</dt><dd>{m.s.turn}</dd></div>
              <div><dt>Your break area</dt><dd>{m.breakLv(me)}/10</dd></div>
              <div><dt>{foeName} break area</dt><dd>{m.breakLv(foe)}/10</dd></div>
            </dl>
            <ul className="tut-tips">{T.tips.map((t, i) => <li key={i}>{t}</li>)}</ul>
            <div className="opening-actions">
              <button className="btn" data-key="1" onClick={tut!.onOther}><kbd>1</kbd>Try the other tutorial</button>
              <button className="ghost" data-key="2" onClick={tut!.onCpu}><kbd>2</kbd>Play vs CPU</button>
              <button className="ghost" onClick={() => { window.location.href = '/cookierun' }}>Build a deck</button>
              <button className="ghost" onClick={() => setPeek(true)}>View board</button>
            </div>
          </div>
        </div>
      ) : over && !peek ? (
        <div className={`shade result-shade ${watch || m.s.winner === me ? 'won' : 'lost'}`}>
          <div className="result-pop">
            <i className="rays" />
            <span className="result-kicker">{watch ? 'Replay' : 'Match over'}</span>
            <h2>{both ? `${save.setup.names[m.s.winner ?? 0]} wins` : watch ? (m.s.winner === me ? 'You win' : 'CPU wins') : m.s.winner === me ? 'Victory' : 'Defeat'}</h2>
            <p>{m.s.reason}</p>
            <dl>
              <div><dt>Turns</dt><dd>{m.s.turn}</dd></div>
              <div><dt>Your break area</dt><dd>{m.breakLv(me)}/10</dd></div>
              <div><dt>{foeName} break area</dt><dd>{m.breakLv(foe)}/10</dd></div>
            </dl>
            <div className="opening-actions">
              {watch || online ? null : <button className="btn" data-key="1" onClick={onAgain}><kbd>1</kbd>{sb ? 'Play this setup again' : 'Play again'}</button>}
              {sb && onEdit ? <button className="ghost" onClick={() => onEdit(m.board())}>Edit the board from here</button> : null}
              {onWatch || online?.onWatch ? <button className="ghost" data-key="2" onClick={onWatch || online?.onWatch}><kbd>2</kbd>Watch replay</button> : null}
              {watch || (record && !sb && !T) ? <button className="ghost" onClick={() => void shareIt()}>{shareLabel}</button> : null}
              <button className="ghost" onClick={onMenu}>{watch ? 'Close replay' : 'Back to menu'}</button>
              <button className="ghost" onClick={() => setPeek(true)}>View board</button>
            </div>
          </div>
        </div>
      ) : null}
    </main>
  )
}

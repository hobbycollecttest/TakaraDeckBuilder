// Board helpers shared by the HORO-BEAT and Haikyu tables. They bring the CookieRun board's general
// features to the other games (Jeff 2026-12-13): number keys, the match menu with a problem report,
// card names in the log that open the card, and the replay controls. Each game keeps its own look:
// everything here is styled from the shared match colours in match.css.
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react'
import { createPortal } from 'react-dom'

/**
 * Keyboard, as on the CookieRun board: 1 to 9 press the numbered button of whatever is asking right now,
 * Esc closes the open window. The asking part of the screen is marked with `data-keys`; the topmost one
 * that is showing gets the numbers (a window over the table wins over the bar at the bottom).
 */
export function useNumberKeys(root: RefObject<HTMLElement>, onEsc: () => void) {
  useLayoutEffect(() => {
    const box = root.current
    if (!box) return
    box.setAttribute('data-kb', '')
    const number = () => {
      // A window marked data-keys="top" (a pop-up that waits for Continue) is asked first, wherever it sits on the page.
      const shown = [...box.querySelectorAll<HTMLElement>('[data-keys]')].filter((z) => z.offsetParent !== null || getComputedStyle(z).position === 'fixed')
      const zones = [...shown.filter((z) => z.dataset.keys !== 'top'), ...shown.filter((z) => z.dataset.keys === 'top')]
      let pick: HTMLButtonElement[] = []
      for (let i = zones.length - 1; i >= 0 && !pick.length; i--) {
        pick = [...zones[i].querySelectorAll<HTMLButtonElement>('button:is(.btn, .ghost, .endbtn, .kb)')].filter((b) => !b.disabled && b.offsetParent !== null && !b.closest('[hidden]'))
      }
      const keep = new Set(pick.slice(0, 9))
      box.querySelectorAll<HTMLElement>('[data-key]').forEach((b) => { if (!keep.has(b as HTMLButtonElement)) b.removeAttribute('data-key') })
      pick.slice(0, 9).forEach((b, i) => { if (b.getAttribute('data-key') !== String(i + 1)) b.setAttribute('data-key', String(i + 1)) })
    }
    number()
    // Parts of the table that change on their own (the Menu, a report window) are numbered as they open.
    let frame = 0
    const watch = new MutationObserver(() => { cancelAnimationFrame(frame); frame = requestAnimationFrame(number) })
    watch.observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'class', 'hidden'] })
    return () => { watch.disconnect(); cancelAnimationFrame(frame) }
  }, [root])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'Escape') { onEsc(); return }
      if ((e.target as HTMLElement | null)?.closest('input, textarea, select')) return
      if (!/^[1-9]$/.test(e.key)) return
      const hit = root.current?.querySelector<HTMLButtonElement>(`[data-key="${e.key}"]`)
      if (hit && !hit.disabled) { e.preventDefault(); hit.click() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }) // re-bound each render so Esc always closes what is open now
}

/** The match log with every card name as a button: point at it to read the card, tap it to open it. */
export function useLogNames(cards: Record<number, string> | string[], nameOf: (id: string) => string | undefined, onLook: (id: string, open: boolean) => void) {
  const ids = Object.values(cards)
  const key = ids.length
  const names = useMemo(() => {
    const map = new Map<string, string>()
    for (const id of ids) { const n = nameOf(id); if (n && n.length > 2 && !map.has(n)) map.set(n, id) }
    const list = [...map.keys()].sort((a, b) => b.length - a.length).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    return { map, re: list.length ? new RegExp(`(${list.join('|')})`) : null }
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return (text: string): ReactNode => (names.re
    ? text.split(names.re).map((part, i) => {
      const id = names.map.get(part)
      return id ? <span key={i} role="button" tabIndex={0} className="cn" onMouseEnter={() => onLook(id, false)} onFocus={() => onLook(id, false)} onClick={() => onLook(id, true)} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onLook(id, true) } }}>{part}</span> : part
    })
    : text)
}

export type MenuActs = {
  tutorial?: boolean
  /** A new match with the same decks, or the tutorial from the start. */
  onAgain: () => void
  /** Back to the lobby; the match is kept and can be resumed. */
  onLeave: () => void
  /** The match is given up and forgotten. */
  onQuit: () => void
  /** What a problem report sends with the note: the game and the match so far. */
  report?: () => { game: string; match: Record<string, unknown> }
  /** Sandbox match (Jeff 2026-12-15): edit the board as it stands now, or go back to the start of the setup. */
  sandbox?: { onEdit?: () => void; onRestart: () => void }
}

/** The Menu button in the match bar and the panel it opens, like the CookieRun board's. */
export function MatchMenu({ acts }: { acts: MenuActs }) {
  const [open, setOpen] = useState(false)
  const [report, setReport] = useState<{ note: string; state: 'write' | 'sending' | 'sent' | 'failed'; id?: number } | null>(null)
  const full = () => { if (document.fullscreenElement) void document.exitFullscreen().catch(() => {}); else void document.documentElement.requestFullscreen?.().catch(() => {}) }
  const send = async () => {
    if (!report || !report.note.trim() || !acts.report) return
    setReport({ ...report, state: 'sending' })
    try {
      const { game, match } = acts.report()
      const res = await fetch('/api/report', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ game, note: report.note, match }) })
      const data = (await res.json().catch(() => ({}))) as { id?: number }
      setReport({ ...report, state: res.ok ? 'sent' : 'failed', id: data.id })
    } catch { setReport({ ...report, state: 'failed' }) }
  }
  const close = () => setOpen(false)
  // The windows open over the whole table, not inside the top bar (the bar's blur would trap them).
  const btn = useRef<HTMLButtonElement>(null)
  const host = btn.current?.closest<HTMLElement>('.mt') ?? null
  const [top, setTop] = useState(58)
  const toggle = () => {
    if (btn.current) setTop(Math.round(btn.current.getBoundingClientRect().bottom + 6))
    setOpen(!open)
  }
  const layer = (node: ReactNode) => (host ? createPortal(node, host) : node)
  return (
    <>
      <button ref={btn} className="ctl mbar-menu" aria-expanded={open} onClick={toggle}>Menu</button>
      {open ? layer(
        <div className="mmenu-veil" onClick={close}>
          <div className="mmenu" role="menu" data-keys style={{ top }} onClick={(e) => e.stopPropagation()}>
            <h3>Menu</h3>
            <button className="kb" onClick={() => { close(); full() }}>Full screen on or off</button>
            {acts.report ? <button className="kb" onClick={() => { close(); setReport({ note: '', state: 'write' }) }}>Report a problem</button> : null}
            {acts.tutorial ? (
              <>
                <button className="kb" onClick={() => { close(); acts.onAgain() }}>Restart the tutorial</button>
                <button className="kb" onClick={acts.onQuit}>Leave the tutorial</button>
              </>
            ) : acts.sandbox ? (
              <>
                {acts.sandbox.onEdit ? <button className="kb" onClick={() => { close(); acts.sandbox!.onEdit!() }}>Edit the board from here</button> : null}
                <button className="kb" onClick={() => { close(); acts.sandbox!.onRestart() }}>Back to the start of this setup</button>
                <button className="kb" onClick={acts.onLeave}>Leave table (the match is kept)</button>
                <button className="kb warn" onClick={acts.onQuit}>Close the sandbox match</button>
              </>
            ) : (
              <>
                <button className="kb" onClick={() => { close(); acts.onAgain() }}>New game with the same decks</button>
                <button className="kb" onClick={acts.onLeave}>Leave table (the match is kept)</button>
                <button className="kb warn" onClick={acts.onQuit}>Concede and leave</button>
              </>
            )}
            <button className="kb quiet" data-esc onClick={close}>Close</button>
          </div>
        </div>
      ) : null}
      {report ? layer(
        <div className="shade" onClick={() => report.state !== 'sending' && setReport(null)}>
          <div className="report-pop" role="dialog" aria-label="Report a problem" data-keys onClick={(e) => e.stopPropagation()}>
            <h3>Report a problem</h3>
            {report.state === 'sent' ? (
              <>
                <p>Thank you! Your report{report.id ? ` (number ${report.id})` : ''} was sent with this match, so we can replay exactly what happened.</p>
                <div className="opening-actions"><button className="btn" data-esc onClick={() => setReport(null)}>Back to the match</button></div>
              </>
            ) : (
              <>
                <p>Tell us what went wrong. The match so far is sent with your note.</p>
                <textarea className="rnote" rows={5} maxLength={1500} autoFocus placeholder="For example: this card should have given +2 Power, but nothing happened." value={report.note} onChange={(e) => setReport({ ...report, note: e.target.value, state: 'write' })} />
                {report.state === 'failed' ? <p className="problem">The report could not be sent. Please check your connection and try again.</p> : null}
                <div className="opening-actions">
                  <button className="btn" disabled={!report.note.trim() || report.state === 'sending'} onClick={send}>{report.state === 'sending' ? 'Sending' : 'Send report'}</button>
                  <button className="ghost" data-esc onClick={() => setReport(null)}>Cancel</button>
                </div>
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  )
}

/** Where each turn (or set) starts in a list of recorded choices, for the replay's turn buttons. */
export function turnStarts(turnAt: number[]) {
  const out: number[] = [0]
  for (let k = 1; k < turnAt.length; k++) if (turnAt[k] !== turnAt[k - 1]) out.push(k)
  return out
}

/** The replay controls, as on the CookieRun board: jump to the start, a turn or a step back or on, play or pause, or drag the slider. */
export function ReplayDock({ pos, total, starts, playing, unit, onPlay, onGo, onStep }: {
  pos: number; total: number; starts: number[]; playing: boolean; unit: string
  onPlay: () => void; onGo: (k: number) => void; onStep: () => void
}) {
  const back = [...starts].reverse().find((k) => k < pos) ?? 0
  const on = starts.find((k) => k > pos) ?? total
  return (
    <div className="rdock" role="group" aria-label="Replay controls">
      <div className="rdock-btns">
        <button className="ctl" onClick={() => onGo(0)} disabled={pos === 0} title="Back to the start">Start</button>
        <button className="ctl" onClick={() => onGo(back)} disabled={pos === 0} title={`The ${unit} before`}>{unit[0].toUpperCase() + unit.slice(1)} back</button>
        <button className="ctl" onClick={() => onGo(Math.max(0, pos - 1))} disabled={pos === 0} title="One choice back">Step back</button>
        <button className="btn rplay" onClick={onPlay}>{playing ? 'Pause' : pos >= total ? 'Play again' : 'Play'}</button>
        <button className="ctl" onClick={onStep} disabled={pos >= total} title="One choice on">Step on</button>
        <button className="ctl" onClick={() => onGo(on)} disabled={pos >= total} title={`The next ${unit}`}>Next {unit}</button>
      </div>
      <input type="range" min={0} max={Math.max(0, total)} value={pos} onChange={(e) => onGo(+e.target.value)} aria-label="Replay position" />
    </div>
  )
}

// Set just before Undo restarts the table, so the rebuilt table skips the face-off that opens a new match.
export const undoMark = { quiet: false }
export function takeUndoMark() {
  const q = undoMark.quiet
  undoMark.quiet = false
  return q
}

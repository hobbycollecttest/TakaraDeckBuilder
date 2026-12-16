// Rock paper scissors at the start of a match (Jeff, 2026-12-15), drawn the same way in every game.
// Each game puts these inside its own pop-up, so the pop-up keeps that game's look; the rules are in src/sim/rps.ts.
import { useEffect, useState } from 'react'
import { THROWS, roundWinner, type Round } from '../sim/rps'

type Side = 0 | 1
const HAND = ['✊', '✋', '✌️']

/** Both throws of a round side by side, and who won it. */
export function RpsRound({ round, me, names }: { round: Round; me: Side; names: [string, string] }) {
  const foe = (1 - me) as Side
  const w = roundWinner(round)
  const mine = names[me] === 'You' || names[me] === 'Player 1' ? 'You' : names[me]
  const head = w == null ? 'Tie!' : w === me ? `${mine} win${mine === 'You' ? '' : 's'}!` : `${names[foe]} wins!`
  return (
    <div className={`rps-round ${w == null ? 'tie' : w === me ? 'won' : 'lost'}`} aria-label={`${mine} threw ${THROWS[round[me]]}, ${names[foe]} threw ${THROWS[round[foe]]}. ${head}`}>
      <div className={`rps-side ${w === me ? 'win' : ''}`}><span className="rps-hand" aria-hidden="true">{HAND[round[me]]}</span><b>{mine}</b><small>{THROWS[round[me]]}</small></div>
      <strong>{head}</strong>
      <div className={`rps-side ${w === foe ? 'win' : ''}`}><span className="rps-hand them" aria-hidden="true">{HAND[round[foe]]}</span><b>{names[foe]}</b><small>{THROWS[round[foe]]}</small></div>
    </div>
  )
}

/** The three throws to pick from. `keys` adds the 1, 2, 3 key hints (CookieRun numbers its own buttons). */
export function RpsPick({ onPick, keys }: { onPick: (i: number) => void; keys?: boolean }) {
  return (
    <div className="rps-pick">
      {THROWS.map((t, i) => (
        <button key={t} className="rps-btn" data-key={keys ? i + 1 : undefined} onClick={() => onPick(i)} aria-label={t}>
          <span className="rps-hand" aria-hidden="true">{HAND[i]}</span>
          <b>{keys ? <kbd>{i + 1}</kbd> : null}{t}</b>
        </button>
      ))}
    </div>
  )
}

/** The last round thrown, if any: shown over a tie's new throw and over the winner's choice. */
export const lastRound = (r?: Round[]) => (r && r.length ? r[r.length - 1] : null)

/** For a banner when a round is won: "You win rock paper scissors" and "You throw Rock, CPU throws Scissors". */
export function rpsBanner(text: string, winnerIsMe: boolean, winner: string) {
  return {
    big: winnerIsMe ? 'You win rock paper scissors' : `${winner} wins rock paper scissors`,
    small: text.replace(/^Rock paper scissors:\s*/, '').replace(/\s*[^.!]*!$/, '').replace(/\.$/, ''),
  }
}

// When the computer wins rock paper scissors, the player never gets a choice to make, so the match would move straight on
// to the opening hand. This pop-up shows both throws and what the winner chose, over whatever comes next, until it is closed.
const WON = /^Rock paper scissors: .+? throws? (Rock|Paper|Scissors), .+? throws? (Rock|Paper|Scissors)\. (.+?) wins?!$/
const pick = (t: string) => THROWS.indexOf(t as (typeof THROWS)[number])

/** `lines` are the match log lines on screen so far; the pop-up only looks at the last few, so a resumed match does not show it again. */
export function RpsResult({ lines, me, names, off, keys }: { lines: string[]; me: Side; names: [string, string]; off?: boolean; keys?: boolean }) {
  const [shown, setShown] = useState<{ key: string; round: Round; after: string } | null>(null)
  const [done, setDone] = useState<string[]>([])
  useEffect(() => {
    if (off) return
    const from = Math.max(0, lines.length - 8)
    for (let i = lines.length - 1; i >= from; i--) {
      const hit = WON.exec(lines[i])
      if (!hit) continue
      const key = `${i}:${lines[i]}`
      const mine = names[me] === 'You' ? hit[3] === 'You' : hit[3] === names[me]
      if (mine || done.includes(key) || shown?.key === key) return
      const after = lines.slice(i + 1, i + 3).find((l) => / chooses? to | serve first\.| the first serve/.test(l)) || ''
      setShown({ key, round: [pick(hit[1]), pick(hit[2])], after })
      return
    }
  }, [lines, me, names, off, done, shown])
  // A choice line written a moment later still joins the pop-up.
  useEffect(() => {
    if (!shown || shown.after) return
    const i = Number(shown.key.split(':')[0])
    const after = lines.slice(i + 1, i + 3).find((l) => / chooses? to | serve first\.| the first serve/.test(l))
    if (after) setShown({ ...shown, after })
  }, [lines, shown])
  // While it is up, number keys do not reach the choices underneath it; 1, Enter or Escape closes it (1 as in every Continue, Jeff 2026-12-16).
  useEffect(() => {
    if (!shown || off) return
    const key = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement | null)?.closest('input, textarea, select')) return
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ' || (e.key === '1' && !e.ctrlKey && !e.metaKey && !e.altKey)) { e.preventDefault(); e.stopPropagation(); setDone((d) => [...d, shown.key]); setShown(null) }
      else if (/^[0-9]$/.test(e.key)) { e.preventDefault(); e.stopPropagation() }
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  }, [shown, off])
  if (!shown || off) return null
  const close = () => { setDone((d) => [...d, shown.key]); setShown(null) }
  return (
    <div className="rps-result" role="dialog" aria-label="Rock paper scissors result" onClick={close}>
      {/* CookieRun numbers its own buttons with a key hint; the other games number the topmost data-keys window. */}
      <div className="opening rps-pop rps-result-pop" data-keys={keys ? undefined : 'top'} onClick={(e) => e.stopPropagation()}>
        <h2>Rock paper scissors</h2>
        <RpsRound round={shown.round} me={me} names={names} />
        {shown.after ? <p>{shown.after}</p> : null}
        <button className="btn rps-ok" data-key={keys ? 1 : undefined} onClick={close} autoFocus>{keys ? <kbd>1</kbd> : null}OK</button>
      </div>
    </div>
  )
}

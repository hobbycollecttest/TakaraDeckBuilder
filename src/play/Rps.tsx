// Rock paper scissors at the start of a match (Jeff, 2026-12-15), drawn the same way in every game.
// Each game puts these inside its own pop-up, so the pop-up keeps that game's look; the rules are in src/sim/rps.ts.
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

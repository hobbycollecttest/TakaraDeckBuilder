// Rock paper scissors at the start of a match (Jeff, 2026-12-15: "make it rock paper scissors instead of a coin flip").
// Both players throw, a tie is thrown again, and the winner decides who goes first (or serves first).
// Shared by every game's engine. Each throw is its own request, so the computer answers it like any other choice.
type Side = 0 | 1

export const THROWS = ['Rock', 'Paper', 'Scissors'] as const
/** One round: what side 0 threw and what side 1 threw (0 rock, 1 paper, 2 scissors). */
export type Round = [number, number]
/** True when throw a beats throw b: paper beats rock, scissors beat paper, rock beats scissors. */
export const beats = (a: number, b: number) => (a - b + 3) % 3 === 1
/** The side that won a round, or null for a tie. */
export const roundWinner = ([a, b]: Round): Side | null => (a === b ? null : beats(a, b) ? 0 : 1)

type Ask = { p: Side; kind: 'rps'; text: string; opts: { t: string; label: string }[]; rps: Round[] }
const OPTS = () => THROWS.map((label) => ({ t: label.toLowerCase(), label }))
const verb = (name: string, v: string) => (name === 'You' ? v : v === 'throw' ? 'throws' : `${v}s`)

/**
 * Plays rock paper scissors until someone wins. `prize` is what the winner gets to decide ("who goes first").
 * `say` writes a line in the match log, with the round's winner (null for a tie).
 */
export function* rockPaperScissors(names: [string, string], prize: string, say: (text: string, winner: Side | null) => void): Generator<Ask, { winner: Side; rounds: Round[] }, number> {
  const rounds: Round[] = []
  for (;;) {
    const last = rounds[rounds.length - 1]
    const text = (p: Side) => {
      if (!last) return `Rock, paper, scissors! Win it to choose ${prize}.`
      return `Tie! ${names[p] === 'You' ? 'You both' : 'Both players'} threw ${THROWS[last[0]]}. Throw again.`
    }
    // Side 0's throw stays in this function until side 1 has thrown too, so neither player sees the other's throw first.
    const a = yield { p: 0, kind: 'rps', text: text(0), opts: OPTS(), rps: [...rounds] }
    const b = yield { p: 1, kind: 'rps', text: text(1), opts: OPTS(), rps: [...rounds] }
    const r: Round = [Math.max(0, Math.min(2, a)), Math.max(0, Math.min(2, b))]
    rounds.push(r)
    const w = roundWinner(r)
    const both = `${names[0]} ${verb(names[0], 'throw')} ${THROWS[r[0]]}, ${names[1]} ${verb(names[1], 'throw')} ${THROWS[r[1]]}.`
    if (w == null) { say(`Rock paper scissors: ${both} Tie! Throw again.`, null); continue }
    say(`Rock paper scissors: ${both} ${names[w]} ${verb(names[w], 'win')}!`, w)
    return { winner: w, rounds }
  }
}

/** The line shown with the winner's choice: "You won rock paper scissors." */
export const wonLine = (names: [string, string], w: Side) => `${names[w]} won rock paper scissors.`

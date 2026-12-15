// Sandbox mode (Jeff 2026-12-15): a match that starts from a board the player sets up by hand, to test how cards and
// rulings play out. Every game writes its board the same way: each side is a set of named zones holding card ids,
// a card can carry a few game-specific marks (rested, face down, HP left...), and `at` says where the turn starts.
// The board goes into the match setup, so a sandbox game is still its setup plus the list of answers: Undo,
// replays and problem reports work just as they do for a normal match.

/** One card in a zone. `f` holds the game's marks for it, such as `rested: true` or `hp: 3`. */
export type SbCard = { id: string; f?: Record<string, number | boolean> }
/** A side of the table: zone name to the cards in it. Slot zones keep `null` in empty slots. Piles list the top card last. */
export type SbSide = Record<string, (SbCard | null)[]>
export type SbBoard = { v: 1; sides: [SbSide, SbSide]; at: Record<string, number | string> }

/** The cards in a zone, empty slots left out. */
export const sbCards = (s: SbSide, zone: string): SbCard[] => (s[zone] || []).filter((c): c is SbCard => !!c)
/** Every card id on one side, in any zone: stands in for the deck list where the computer or a report wants one. */
export const sbAll = (s: SbSide): string[] => Object.values(s).flat().filter((c): c is SbCard => !!c).map((c) => c.id)
export const sbFlag = (c: SbCard | null | undefined, k: string): boolean => !!c?.f?.[k]
export const sbNum = (c: SbCard | null | undefined, k: string, d = 0): number => {
  const v = c?.f?.[k]
  return typeof v === 'number' && Number.isFinite(v) ? v : d
}
/** The setup decks for a sandbox board: each side's cards, so anything that reads the deck lists still has them. */
export const sbDecks = (b: SbBoard): [string[], string[]] => [sbAll(b.sides[0]), sbAll(b.sides[1])]

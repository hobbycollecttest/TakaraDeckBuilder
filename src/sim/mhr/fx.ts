// Hand-written effects for the card lines the text reader (text.ts) cannot read on its own.
// The helpers live in fx-kit.ts; each fx-<set>.ts file adds the scripts for one set of cards.
import { lookup, type Script } from './fx-kit'
import './fx-bp01'
import './fx-lp'
import './fx-pb02'
import './fx-sd'
import './fx-sp01'

export type { Script }
export function scriptFor(no: string, i: number, text: string): Script | undefined { return lookup(no, i, text) }

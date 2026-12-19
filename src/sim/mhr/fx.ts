// Hand-written effects for the card lines the text reader (text.ts) cannot read on its own.
// The helpers live in fx-kit.ts; each fx-<set>.ts file adds the scripts for one set of cards.
import { lookup, type Script } from './fx-kit.js'
import './fx-bp01.js'
import './fx-lp.js'
import './fx-pb02.js'
import './fx-sd.js'
import './fx-sp01.js'

export type { Script }
export function scriptFor(no: string, i: number, text: string): Script | undefined { return lookup(no, i, text) }

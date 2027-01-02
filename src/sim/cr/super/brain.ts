// The super bot on the site: Expert's brain for CookieRun since 2027 (Jeff's plan of 2027-01-02). What it learned sits in brain.bin (packed by
// tools/cookierun/super/pack.ts), which is fetched once by the worker. Rock paper scissors and the coin toss are not its business (see cpu-worker-cr.ts).
import { Match, type Setup } from '../engine.js'
import { Net, SHAPES, unpack } from './net.js'
import { Player } from './player.js'
import info from './brain.json'

/** The learned numbers as they were: each part was rounded to whole numbers with its own scale. */
export function open(buf: ArrayBuffer): Net {
  const a = new Int16Array(buf), flat = new Float32Array(a.length), d = info.dims
  let at = 0
  SHAPES(info.vocab.length, d).forEach(([, s], k) => { const n = s.reduce((x, y) => x * y, 1); for (let i = at; i < at + n; i++) flat[i] = a[i] * info.scale[k]; at += n })
  if (at !== a.length) throw new Error('brain.bin does not fit brain.json')
  return new Net(unpack(info.vocab, flat))
}
/** Answers the questions of one table. The page sends the whole game with every question, so the same game is recognized here and its thinking kept. */
export function table(net: Net, ms = 9700): (setup: Setup, answers: number[]) => number {
  const p = new Player(net, ms)
  let was = '', same: Setup | null = null
  return (setup, answers) => {
    const k = JSON.stringify(setup)
    if (k !== was || !same) { was = k; same = setup }
    return p.choose(Match.replay(same, answers))
  }
}

import { HQ } from '../src/sim/hq/engine'
// Two-name cards (such as "Hinata · Kozume") in the Block Phase: no two blockers may end up with the same name.
// Run: npx tsx scripts/hq-dual-names-check.ts
const DUAL = 'Hinata · Kozume', HIN = 'Shoyo Hinata', KEN = 'Kenma Kozume'
const deck = [...Array(14).fill('hv-p01-072-n'), ...Array(13).fill('hv-p01-001-secret'), ...Array(13).fill('hv-p01-017-secret')]
let fails = 0
const ok = (c: boolean, m: string) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++ }
function atBlock(): HQ | null {
  for (let seed = 1; seed < 200; seed++) {
    const m = new HQ({ seed, decks: [deck, deck], names: ['A', 'B'] })
    for (let k = 0; k < 300 && m.req; k++) {
      const r = m.req
      if (r.kind === 'enter' && /Center Blocker/.test(r.text)) {
        const ns = new Set(r.opts.filter((o) => o.uid != null).map((o) => m.def(o.uid!).name))
        if (ns.has(DUAL) && ns.has(HIN) && ns.has(KEN)) return m
        break
      }
      const i = r.opts.findIndex((o) => o.t !== 'lost'); m.answer(i >= 0 ? i : 0)
    }
  }
  return null
}
const pick = (m: HQ, name: string) => { const i = m.req!.opts.findIndex((o) => o.uid != null && m.def(o.uid).name === name); if (i >= 0) m.answer(i); return i >= 0 }
const offered = (m: HQ, name: string) => m.req!.opts.some((o) => o.uid != null && m.def(o.uid).name === name)
// 1. dual center, Hinata side: Kenma can't join, dual must be Kozume
let m = atBlock()!; const p = m.req!.p
pick(m, DUAL); pick(m, HIN)
ok(!offered(m, KEN), 'after Hinata·Kozume + Hinata, Kenma is not offered')
m.answer(m.req!.opts.findIndex((o) => o.t === 'done'))
ok(m.req!.kind === 'name' && m.req!.opts.map((o) => o.label).join() === KEN, 'Hinata·Kozume can only be named Kenma Kozume: ' + m.req!.opts.map((o) => o.label))
m.answer(0)
const names = m.blockers(p).map((c) => m.name(c.uid))
ok(new Set(names).size === names.length, 'block area names all differ: ' + names)
// 2. Hinata, Kenma, then dual not offered
m = atBlock()!; pick(m, HIN); pick(m, KEN)
ok(!offered(m, DUAL), 'after Hinata + Kenma, Hinata·Kozume is not offered')
// 3. dual center, Kenma side: dual must be Hinata
m = atBlock()!; pick(m, DUAL); pick(m, KEN); m.answer(m.req!.opts.findIndex((o) => o.t === 'done'))
ok(m.req!.kind === 'name' && m.req!.opts.map((o) => o.label).join() === HIN, 'dual + Kenma: dual named Hinata only')
// 4. Hinata center, dual side: dual must be Kenma
m = atBlock()!; pick(m, HIN); pick(m, DUAL); m.answer(m.req!.opts.findIndex((o) => o.t === 'done'))
ok(m.req!.kind === 'name' && m.req!.opts.map((o) => o.label).join() === KEN, 'Hinata + dual: dual named Kenma only')
console.log(fails ? fails + ' FAILED' : 'all passed')

import { readFileSync } from 'node:fs'
import { Match } from '../../src/sim/cr/engine.js'
const r=JSON.parse(readFileSync(process.argv[2],'utf8'))[0].match; const m=new Match({...r.setup}) as any
const seen:any={}; for(const p of [0]) for(const u of [...m.P(p).deck,...m.P(p).hand,...(m.P(p).extra??[])]){const d=m.def(u.uid??u); seen[d.id]??=[0,d]; seen[d.id][0]++}
for(const [id,[n,d]] of Object.entries(seen) as any) console.log(n,id,JSON.stringify(d).slice(0,900))

import { readFileSync } from 'node:fs'
import { Match } from '../../src/sim/cr/engine.js'
import { cpuChoice } from '../../src/sim/cr/ai.js'
import { DSW } from "../../src/sim/cr/deck-skills.js"
import { W } from "../../src/sim/cr/ai.js"
import { rng, forgetPlans } from '../../src/sim/cr/search.js'
for(const kv of (process.env.SETW??"").split(",").filter(Boolean)){const [a,b]=kv.split("=");(W as any)[a]=+b}
for(const kv of (process.env.SETD??"").split(",").filter(Boolean)){const [a,b]=kv.split("=");if(!(a in DSW))throw a;(DSW as any)[a]=+b}
// what today's Expert picks at a position, asked N times. args: file N idx...
const [f,N,...ks]=process.argv.slice(2); const r=JSON.parse(readFileSync(f,'utf8'))[0].match
for(const k of ks.map(Number)){ const c:any={}; let q:any; const t=Date.now(); for(let z=0;z<+N;z++){ forgetPlans(); const m=new Match({...r.setup}) as any; for(let j=0;j<k;j++) m.answer(r.answers[j]); q=m.req; const l=q.opts[cpuChoice(m,'expert',rng(500+z*977+k))].label.replace(/ Cookie/g,''); c[l]=(c[l]??0)+1 }
 console.log(`#${k} P${q.p} ${q.kind} game: ${q.opts[r.answers[k]].label} | now`,JSON.stringify(c),Math.round((Date.now()-t)/+N)+'ms') }

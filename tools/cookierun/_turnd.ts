// SETD=switch=0,.. turns switches off.
// Expert plays the rest of the turn from a position with its plan kept, as on the site; the other side Hard. args: file idx tries [offRule]
import { readFileSync } from 'node:fs'
import { Match } from '../../src/sim/cr/engine.js'
import { cpuChoice } from '../../src/sim/cr/ai.js'
import { rng, forgetPlans } from '../../src/sim/cr/search.js'
import { DECK_SKILLS } from '../../src/sim/cr/deck-skills.js'
import { DSW } from "../../src/sim/cr/deck-skills.js"
for(const kv of (process.env.SETD??"").split(",").filter(Boolean)){const [a,b]=kv.split("=");if(!(a in DSW))throw a;(DSW as any)[a]=+b}
const [f,k,n,off]=process.argv.slice(2); if(off){ const s=(DECK_SKILLS as any[]).find(x=>x.id===off); if(!s) throw new Error('no rule'); s.pts=()=>0 }
const r=JSON.parse(readFileSync(f,'utf8'))[0].match
for(let z=0;z<+n;z++){ forgetPlans(); const m=new Match({...r.setup}) as any; for(let j=0;j<+k;j++) m.answer(r.answers[j]); const T=m.s.turn, me=m.req.p, rnd=rng(77+z*991), l:string[]=[]
 while(m.req&&m.s.turn===T){const q=m.req; const a=q.p===me?cpuChoice(m,'expert',rnd):cpuChoice(m,'hard',rnd,{sims:12,ms:1e9,maxSteps:300}); if(q.p===me&&['main','support'].includes(q.kind)) l.push(q.opts[a].label.replace(/ Cookie/g,'')); m.answer(a)}
 console.log(`${off??'live'} #${k} `+l.join(' > ')) }

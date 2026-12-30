// Expert plays the rest of the turn from a position with its plan kept, as on the site; the other side Hard. args: file idx tries [offRule]
import { readFileSync } from 'node:fs'
import { Match } from '../../src/sim/cr/engine.js'
import { cpuChoice } from '../../src/sim/cr/ai.js'
import { rng, forgetPlans } from '../../src/sim/cr/search.js'
import { DECK_SKILLS } from '../../src/sim/cr/deck-skills.js'
const [f,k,n,off]=process.argv.slice(2); if(off){ const s=(DECK_SKILLS as any[]).find(x=>x.id===off); if(!s) throw new Error('no rule'); s.pts=()=>0 }
const r=JSON.parse(readFileSync(f,'utf8'))[0].match
for(let z=0;z<+n;z++){ forgetPlans(); const m=new Match({...r.setup}) as any; for(let j=0;j<+k;j++) m.answer(r.answers[j]); const T=m.s.turn, me=m.req.p, rnd=rng(77+z*991), l:string[]=[]
 while(m.req&&m.s.turn===T){const q=m.req; if(q.p===me&&q.kind==='main'&&process.env.FRESH) forgetPlans(); const want=({trap:'Do nothing',take:'Basil Pesto',draw:'Draw 1'} as any)[q.kind], wi=q.p===me?-1:q.kind==='optional'?0:q.kind==='replace'?q.opts.findIndex((o:any)=>(m.cookies(q.p).length?/Do not/:/Affogato/).test(o.label)):want?q.opts.findIndex((o:any)=>o.label.startsWith(want)):-1; const a=wi>=0?wi:q.p===me?cpuChoice(m,'expert',rnd):cpuChoice(m,'hard',rnd,{sims:12,ms:1e9,maxSteps:300}); if(q.p===me&&['main','support'].includes(q.kind)) l.push(q.opts[a].label.replace(/ Cookie/g,'')); m.answer(a)}
 console.log(`${off??'live'} #${k} `+l.join(' > ')) }

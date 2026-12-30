// Every spot in the saved games where a player could hit a Cookie that faints by itself: how often a player did, what today's Expert picks. args: file part parts
import { readFileSync } from 'node:fs'
import { Match, OLD } from '../../src/sim/cr/engine.js'
import { cpuChoice } from '../../src/sim/cr/ai.js'
import { selfFaints, DSW } from '../../src/sim/cr/deck-skills.js'
import { rng, forgetPlans } from '../../src/sim/cr/search.js'
const [f,pt,ps]=process.argv.slice(2), end=Date.now()+55000
for(const r of JSON.parse(readFileSync(f,'utf8')).filter((_:any,i:number)=>i%+ps===+pt)){ (OLD as any).askPaid=!!r.old; const m=new Match({...r.match.setup}) as any,A=r.match.answers; try{ for(let k=0;k<A.length&&m.req;k++){ const q=m.req; if(q.p===m.s.active&&['main','target'].includes(q.kind)){ const w=q.opts.map((o:any)=>{const u=q.kind==='main'?(o.t==='attack'?o.target:null):o.uid; return u!=null&&m.find(u)?.p!==q.p&&selfFaints(m,u)}); if(w[A[k]]&&Date.now()<end){ const L=(i:number)=>q.opts[i].label.replace(/ Cookie/g,''); const pick=(on:number)=>{(DSW as any).selfFaint=on; const c:any={}; for(let z=0;z<3;z++){forgetPlans(); const x=new Match({...r.match.setup}) as any; for(let j=0;j<k;j++)x.answer(A[j]); const l=L(cpuChoice(x,'expert',rng(z*31+5))); c[l]=(c[l]??0)+1} (DSW as any).selfFaint=1; return JSON.stringify(c)}
 console.log(r.id,'t'+m.s.turn,'#'+k,'P'+q.p,q.kind,'did',L(A[k]),'| off',pick(0),'| on',pick(1)) } } m.answer(A[k]) } }catch(e){console.log('ERR',r.id,String(e).slice(0,60))} }

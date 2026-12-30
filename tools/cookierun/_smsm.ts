// Both Shadow Milk out and theirs next to a LV.1 that one attack can faint: Shadow Milk on Shadow Milk against the faint. First such choice of each turn. args: file part parts K
import { readFileSync } from 'node:fs'
import { Match, OLD } from '../../src/sim/cr/engine.js'
import { searchGame } from '../../src/sim/cr/ai.js'
import { sureKo } from '../../src/sim/cr/deck-skills.js'
import { rng } from '../../src/sim/cr/search.js'
const [f,pt,ps,Ks]=process.argv.slice(2),K=+Ks, end=Date.now()+60000, SM='BS9-010'
const rows=JSON.parse(readFileSync(f,'utf8')).filter((_:any,i:number)=>i%+ps===+pt)
for(const r of rows){ if(Date.now()>end){console.log('CUT',r.id);continue} (OLD as any).askPaid=!!r.old; const m=new Match({...r.match.setup}) as any, A=r.match.answers, no=(u:number)=>m.def(u).no; let lastT=-1
 try{ for(let k=0;k<A.length&&m.req;k++){ const q=m.req,p=q.p; if(q.kind==='main'&&p===m.s.active&&m.s.turn!==lastT){ const at=q.opts.map((o:any,i:number)=>({o,i})).filter((x:any)=>x.o.t==='attack')
   const ss=at.filter((x:any)=>no(x.o.uid)===SM&&no(x.o.target)===SM&&m.damage(x.o.uid,x.o.a,x.o.target)<m.find(x.o.target).c.hp.length), ko=at.filter((x:any)=>m.def(x.o.target).lv===1&&m.damage(x.o.uid,x.o.a,x.o.target)>=m.find(x.o.target).c.hp.length)
   if(ss.length&&ko.length){ lastT=m.s.turn; const G=searchGame(m),ids=[...ss,...ko].map((x:any)=>x.i),w=ids.map(()=>0); for(let z=0;z<K;z++) ids.forEach((c:number,j:number)=>{const x=G.copy() as any;G.hide(x,rng(z*7919+k));const l=rng(z*104729+k);G.answer(x,c);for(let i=0;G.open(x)&&i<600;i++)G.answer(x,G.habit(x,l));w[j]+=G.result(x)})
    console.log(JSON.stringify({id:r.id,t:m.s.turn,p,sup:m.active(p).length,hp:ss.map((x:any)=>m.find(x.o.target).c.hp.length)[0],SMonSM:Math.max(...w.slice(0,ss.length)),KO:Math.max(...w.slice(ss.length)),K,sureLv:sureKo(m)?.lv??0,did:q.opts[A[k]].label.replace(/ Cookie/g,'')})) } }
  m.answer(A[k]) } }catch(e){console.log('ERR',r.id,String(e).slice(0,80))} }

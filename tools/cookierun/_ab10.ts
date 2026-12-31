// This tree (with switches) against live, both on the site path with the 10 s clock. args: part parts from to switches
import { Match } from '../../src/sim/cr/engine.js'
import * as N from '../../src/sim/cr/ai.js'
import { DECKS } from './lab.js'
import { rng, findStats, planStats } from '../../src/sim/cr/search.js'
const L=await import('/home/user/live/src/sim/cr/ai.ts')
const [a,b,f,t]=process.argv.slice(2,6).map(Number);for(const [k,v] of (process.argv[6]??'').split(',').filter(Boolean).map(x=>x.split(':')))(N.W as any)[k]=+v
for(let s=f;s<t;s++){ if(s%b!==a)continue
 const g=s>>1,seat=s&1,A=DECKS[g%DECKS.length],B=DECKS[(g*3+1+Math.floor(g/DECKS.length))%DECKS.length]
 const m=new Match({seed:52000+g,decks:[A.ids,B.ids],extras:[A.extra,B.extra],names:['0','1'],manualPay:[true,true]} as any) as any
 const r=[rng(s),rng(s+1)],T:any={}
 while(m.req&&m.answers.length<4000){const p=m.req.p,who=p===seat?0:1,k=m.s.turn+'|'+who,t0=performance.now();const c=(who?L:N).cpuChoice(m,'expert',r[who]);T[k]=(T[k]??0)+performance.now()-t0;m.answer(c)}
 const q=(w:number)=>{const v=Object.keys(T).filter(k=>k.endsWith('|'+w)).map(k=>Math.round(T[k])).sort((x,y)=>x-y);return [v[v.length>>1],v[v.length-1]]}
 console.log(JSON.stringify({s,g,seat,w:m.s.winner==null?.5:m.s.winner===seat?1:0,turns:m.s.turn,a:A.name,b:B.name,me:q(0),live:q(1),found:planStats.picked.found??0,plans:planStats.turns}))}

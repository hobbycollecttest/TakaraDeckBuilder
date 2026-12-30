// Turns where a player fainted a second LV.1 of a deck that then may bring Shadow Milk (BS9-010): the choice that did it against the best other choice (hidden cards re-dealt, Normal habits). args: file part parts K
import { readFileSync } from 'node:fs'
import { Match, OLD } from '../../src/sim/cr/engine.js'
import { habit, searchGame } from '../../src/sim/cr/ai.js'
import { rng } from '../../src/sim/cr/search.js'
const [f,pt,ps,Ks]=process.argv.slice(2),K=+Ks, end=Date.now()+55000
const rows=JSON.parse(readFileSync(f,'utf8')).filter((_:any,i:number)=>i%+ps===+pt)
for(const r of rows){ if(Date.now()>end){console.log('CUT',r.id);continue} (OLD as any).askPaid=!!r.old; const m=new Match({...r.match.setup}) as any, A=r.match.answers; let last:any=null, prev:any=new Map(); const hits:any[]=[]
 const cnt=(p:number)=>m.s.faintLog.filter((e:any)=>e.turn===m.s.turn&&e.p===p&&m.def(e.uid).lv===1&&m.def(e.uid).color==='Red').length
 try{ for(let k=0;k<A.length&&m.req;k++){ const q=m.req,T=m.s.turn,me=m.s.active,o=1-me; if(q.p===me&&q.opts.length>1&&['main','target'].includes(q.kind)) last={k,T,kind:q.kind}
  const b=cnt(o); m.answer(A[k]); if(m.s.turn===T&&b<2&&cnt(o)>=2&&last&&last.T===T&&(r.match.setup.extras?.[o]??[]).includes('bs9-010')) hits.push({...last,me,out:m.cookies(o).filter((c:any)=>m.def(c.uid).name==='Shadow Milk Cookie').length,brk:m.breakLv(o)}) } }catch(e){console.log('ERR',r.id,String(e).slice(0,80));continue}
 for(const h of hits){ if(h.brk>=10) continue; const g=new Match({...r.match.setup}) as any; for(let j=0;j<h.k;j++) g.answer(A[j]); const G=searchGame(g), n=g.req.opts.length, w=Array(n).fill(0), s=r.id.split('').reduce((a:number,c:string)=>(a*31+c.charCodeAt(0))%99991,7)+h.k
  for(let z=0;z<K;z++) for(let c=0;c<n;c++){ const x=G.copy() as any; G.hide(x,rng(s+z*7919)); const l=rng(s+z*104729+7); G.answer(x,c); for(let i=0;G.open(x)&&i<600;i++) G.answer(x,G.habit(x,l)); w[c]+=G.result(x) }
  const L=(i:number)=>g.req.opts[i].label.replace(/ Cookie/g,''), d=A[h.k]; const alt=w.map((v,i)=>[v,i]).filter(v=>v[1]!==d).sort((a,b)=>b[0]-a[0])[0]
  console.log(JSON.stringify({id:r.id,t:h.T,k:h.k,p:h.me,kind:h.kind,milkOut:h.out,oppBrk:h.brk,did:L(d),v:w[d],alt:L(alt[1]),av:alt[0],K})) } }

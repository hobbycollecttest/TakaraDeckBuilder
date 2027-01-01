// Teaches the quick players of Expert's practice games (src/sim/cr/learned-habit.ts) from the choices of the smart practice player (smartTurn in ai.ts). Bundle it with esbuild first.
//   gen out.bin <seed> <seconds> <tries> [weights]   plays games and writes every choice: the facts of each option and which one the smart player took
//   fit weights <epochs> in1.bin in2.bin ...         learns one weight per fact
//   arena A B <from> <games>                         quick player with weights A against B ('-': the rules alone), both seats
import { readFileSync, writeFileSync, openSync, writeSync } from 'node:fs'
import { Match } from '../../src/sim/cr/engine.js'
import * as A from '../../src/sim/cr/ai.js'
import * as S from '../../src/sim/cr/search.js'
import { look, facts, SIZE } from '../../src/sim/cr/learned-habit.js'
import { DECKS } from './lab.js'
const a=process.argv.slice(2),wt=(f?:string)=>f&&f!=='-'?new Float32Array(new Uint8Array(readFileSync(f)).buffer):null
const mk=(seed:number,x:any,y:any)=>new Match({seed,decks:[x.ids,y.ids],extras:[x.extra,y.extra],names:['0','1'],manualPay:[true,true]} as any,false,undefined,true) as any
const SET=new Set(['mulligan','start','toss','rps'])
if(a[0]==='gen'){const [,out,sd,sec,K,wf]=a,w=wt(wf),fd=openSync(out,'w'),END=Date.now()+ +sec*1000;let g=0,n=0
 for(;Date.now()<END;g++){const q=S.rng(+sd*1000003+g),x=DECKS[Math.floor(q()*DECKS.length)],y=DECKS[Math.floor(q()*DECKS.length)],buf:number[]=[]
  try{A.withHabit(w,()=>{let m=mk(+sd*1000003+g,x,y),T=-1
   while(m.req&&m.answers.length<3000){
    if(m.s.turn!==T&&m.s.turn>=1&&!SET.has(m.req.kind)){T=m.s.turn;const me=m.s.active,e=A.asExpert(()=>A.smartTurn(m,+K,2,q))
     if(e){const c=m.copy(),f:number[]=[]
      for(const an of e.answers.slice(m.answers.length)){if(!c.req)break
       const r=c.req;if(r.p===me&&r.opts.length>1&&!A.NO_HABIT.has(r.kind)){const sc=A.scoresNow(c),L=look(c,sc),key=A.planKey(c,an);buf.push(-r.opts.length);r.opts.forEach((o:any,i:number)=>{facts(c,L,o,sc[i],f);buf.push(i===an||A.planKey(c,i)===key?1:0,f.length,...f)});n++}
       c.answer(an)}
      m=e;continue}}
    m.answer(A.habit(m,'normal',q))}})}catch(e){if(g<3)console.error(e)}
  if(buf.length)writeSync(fd,new Uint8Array(new Int32Array(buf).buffer))}
 console.log('games',g,'choices',n)}
else if(a[0]==='fit'){const data=a.slice(3).map(f=>new Int32Array(new Uint8Array(readFileSync(f)).buffer)),at:[Int32Array,number][]=[]
 for(const d of data)for(let i=0;i<d.length;){at.push([d,i]);let n=-d[i++];while(n--)i+=2+d[i+1]}
 const w=new Float32Array(SIZE),G=new Float32Array(SIZE).fill(1e-6),q=S.rng(5),hold=Math.floor(at.length*.05),tr=at.slice(hold)
 const one=([d,i0]:[Int32Array,number],lr:number)=>{let i=i0;const n=-d[i++],z:number[]=[],p0:number[]=[],y:number[]=[];let mx=-1e9
  for(let k=0;k<n;k++){y.push(d[i]);const c=d[i+1];i+=2;p0.push(i);let v=0;for(let j=0;j<c;j++)v+=w[d[i+j]];i+=c;z.push(v);mx=Math.max(mx,v)}
  let s=0,sy=0;const e=z.map((v,k)=>{const x=Math.exp(v-mx);s+=x;if(y[k])sy+=x;return x});const top=z.indexOf(mx)
  if(lr)for(let k=0;k<n;k++){const g=e[k]/s-(y[k]?e[k]/sy:0);if(Math.abs(g)<1e-4)continue;const c=d[p0[k]-1];for(let j=0;j<c;j++){const f=d[p0[k]+j],gg=g+1e-5*w[f];G[f]+=gg*gg;w[f]-=lr*gg/Math.sqrt(G[f])}}
  return [-Math.log(sy/s),y[top]?1:0]}
 const test=()=>{let l=0,r=0;for(let i=0;i<hold;i++){const [x,y]=one(at[i],0);l+=x;r+=y}return (l/hold).toFixed(4)+' right '+(r/hold).toFixed(4)}
 // how often the rules' own first choice (gap 0) is taken
 console.log('choices',at.length,'start',test())
 for(let ep=0;ep<+a[2];ep++){for(let i=tr.length-1;i>0;i--){const j=Math.floor(q()*(i+1));[tr[i],tr[j]]=[tr[j],tr[i]]}for(const t of tr)one(t,.1/(1+ep));console.log('round',ep,test())}
 writeFileSync(a[1],new Uint8Array(w.buffer))}
else{const W=[wt(a[1]),wt(a[2])],from=+a[3],n=+a[4];let w=0,c=0;const t=performance.now()
 for(let g=from;g<from+n;g++)for(const s of [0,1]){const x=DECKS[g*5%DECKS.length],y=DECKS[(g*7+3+Math.floor(g/DECKS.length))%DECKS.length],q=S.rng(g*2+s),m=mk(90000+g,x,y)
  while(m.req&&m.answers.length<3000){const p=m.req.p;m.answer(A.withHabit(W[p===s?0:1],()=>A.habit(m,'normal',q)))}
  if(m.s.winner!=null){c++;w+=m.s.winner===s?1:0}}
 console.log(JSON.stringify({w,c,ms:Math.round(performance.now()-t)}))}

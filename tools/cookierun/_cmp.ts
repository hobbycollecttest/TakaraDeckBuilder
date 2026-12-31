// Same spot, versions of the switches, site thinking (10 s clock): which leaves the better board? args: seed from to part parts "" "findTurns:0" ...  (first is the base)
import { readFileSync } from 'node:fs'
import { Match, OLD } from '../../src/sim/cr/engine.js'
import * as A from '../../src/sim/cr/ai.js'
import * as S from '../../src/sim/cr/search.js'
import { DSW } from '../../src/sim/cr/deck-skills.js'
import { JUDGE_NET as G } from './judge-net-grader.js'
const [sd,f,t,part,parts]=process.argv.slice(2,7).map(Number),vs=process.argv.slice(7).map(x=>x.split(',').filter(Boolean).map(y=>y.split(':')))
const lib=JSON.parse(readFileSync('/tmp/w/spots.json','utf8')),g=S.rng(sd)
const EF={sims:8,ms:1e9,maxSteps:400,turns:2,turnSims:24,turnMs:1e9}
const set=(v:any)=>{const b=v.map(([k,x]:any)=>{const o:any=k in DSW?DSW:A.W;if(!(k in o))throw Error(k);const w=o[k];o[k]=+x;return()=>{o[k]=w}});return()=>b.forEach((f:any)=>f())}
const base0=vs[0]
for(let i=0;i<t;i++){const r=lib[Math.floor(g()*lib.length)],u=g();if(i<f||i%parts!==part)continue
 OLD.askPaid=!!r.old;const setup={...r.match.setup}
 const m0=new Match(setup) as any,b:number[]=[];let T=0;try{for(let k=0;k<r.match.answers.length&&m0.req;k++){if(m0.s.turn!==T&&m0.s.turn>=2){T=m0.s.turn;b.push(k)}m0.answer(r.match.answers[k])}}catch{continue}
 if(b.length<3)continue
 const k=b[Math.floor(u*(b.length-1))],pre=r.match.answers.slice(0,k);const res:any[]=[]
 for(const v of vs){const m=Match.replay({...setup},pre) as any,tt=m.s.turn,me=m.s.active,d=S.rng(i+7);S.forgetPlans();const un=set(v);const f0=S.findStats.lines,pk={...S.planStats.picked};const t0=performance.now();let say:string[]=[]
  while(m.req&&m.s.turn===tt){const mine=m.req.p===me;let c;const undo=mine?null:(un(),set(base0));c=A.cpuChoice(m,'expert',d);if(undo){undo();set(v)}if(mine&&m.req.opts.length>1&&m.req.kind!=='pay')say.push(m.req.opts[c].label.replace(/ Cookie/g,''));m.answer(c)}
  un();const ms=performance.now()-t0,id=m.boardKey();const picked=Object.keys(S.planStats.picked).filter(x=>S.planStats.picked[x]!==(pk[x]??0)).join('+')
  let e=res.find(x=>x.id===id);let ev
  if(e)ev=e.ev;else{const un2=set(base0);const fk=m.fork();const mk=(z:number)=>{const c=fk() as any,q=S.rng(z*7919+5);for(const p of [0,1])for(let a=c.P(p).deck,j=a.length-1;j>0;j--){const l=Math.floor(q()*(j+1));[a[j],a[l]]=[a[l],a[j]]}return c}
   // boards: light Expert on both sides, two turns on, read by the other judge
   let s1=0;const D=3;for(let z=0;z<D;z++){S.forgetPlans();const c0=mk(z),st0:any=c0.setup;const q=S.rng(z+3);let x=0,n=0,tn=c0.s.turn;
     while(c0.req&&n<2){c0.answer(A.habit(c0,'normal',q));if(c0.s.turn!==tn){tn=c0.s.turn;x+=A.judge(c0,me,G);n++}}
     s1+=c0.s.winner!=null?((x+(2-n)*(c0.s.winner===me?1:0))/2):x/Math.max(1,n)}
   let s2=0;const N=60;for(let z=0;z<N;z++){const c=mk(100+z),q=S.rng(z*31+9);while(c.req&&c.answers.length<3000)c.answer(A.habit(c,'normal',q));s2+=c.s.winner===me?1:0}
   un2();ev=[s1/D,s2/N]}
  res.push({id,ev,ms:Math.round(ms),lines:S.findStats.lines-f0,picked,say:say.join(' > ')})}
 console.log(JSON.stringify({i,id:r.id,k,T:m0.s.turn,r:res.map(({id,...x})=>x),same:res.map(x=>x.id===res[0].id)}))}

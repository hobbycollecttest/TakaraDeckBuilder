// Which quick score of the board a turn leaves agrees with strong players finishing the game? args: seed part parts sec
import { readFileSync } from 'node:fs'
import { Match, OLD } from '../../src/sim/cr/engine.js'
import * as A from '../../src/sim/cr/ai.js'
import * as S from '../../src/sim/cr/search.js'
import { JUDGE_NET as G } from './judge-net-grader.js'
const [sd,part,parts,sec]=process.argv.slice(2).map(Number),END=Date.now()+sec*1000
const lib=JSON.parse(readFileSync('/tmp/w/spots.json','utf8')),g=S.rng(sd*100+part)
const EF={sims:8,ms:1e9,maxSteps:400,turns:2,turnSims:12,turnMs:1e9,planMax:4,planDev:1}
A.W.findTurns=8;A.W.findDuel=0.25
const shuf=(c:any,z:number)=>{const q=S.rng(z*7919+5);for(const p of [0,1])for(let a=c.P(p).deck,j=a.length-1;j>0;j--){const l=Math.floor(q()*(j+1));[a[j],a[l]]=[a[l],a[j]]}}
while(Date.now()<END){const r=lib[Math.floor(g()*lib.length)],u=g();OLD.askPaid=!!r.old;const setup={...r.match.setup}
 const m0=new Match(setup) as any,b:number[]=[];let T=0;try{for(let k=0;k<r.match.answers.length&&m0.req;k++){if(m0.s.turn!==T&&m0.s.turn>=2){T=m0.s.turn;b.push(k)}m0.answer(r.match.answers[k])}}catch{continue}
 if(b.length<4)continue
 const k=b[Math.floor(u*(b.length-1))],pre=r.match.answers.slice(0,k),real=Match.replay(setup,pre) as any;if(!real.req||real.req.p!==real.s.active)continue
 const me=real.s.active
 const C:any[]=A.asExpert(()=>{const tg=A.turnGame(real,true,2),e={...S.EFFORT.expert!,turnSims:4000,turnMs:1e9,planThink:0} as any,d=S.rng(k+1);const wp=S.planList(tg,e,d).map(x=>x.path);const f=S.findTurns(tg,wp,e,4000,d);return [...wp.slice(0,3),...f.map(x=>S.pathOf(x)),...wp.slice(3)]})
 const seen=new Set<string>(),cand:any[]=[]
 for(const p of C){if(cand.length>=6)break;try{const m=real.copy();for(const a of p)m.answer(a);if(!m.req)continue;const id=m.boardKey();if(seen.has(id))continue;seen.add(id);cand.push({fk:m.fork(),src:p})}catch{}}
 if(cand.length<4)continue
 {let w=0;for(let z=0;z<40;z++){const m=cand[z%cand.length].fk();shuf(m,z+50);const q=S.rng(z);while(m.req&&m.answers.length<3000)m.answer(A.habit(m,'normal',q));w+=m.s.winner===me?1:0};if(w<5||w>35)continue}
 const T0=real.s.turn,rows=cand.map((c,ci)=>{const o:any={}
  const run=(sh:boolean,N:number,to:number)=>{const j=[0,0,0,0],n=[0,0,0,0];for(let z=0;z<N;z++){const m=c.fk();if(sh)shuf(m,z+1);const q=S.rng(z*31+9);let tn=m.s.turn,d=0
    while(m.req&&d<to&&m.answers.length<3000){m.answer(A.habit(m,'normal',q));if(m.s.turn!==tn){tn=m.s.turn;d++;if(d<=3&&m.s.winner==null){j[d-1]+=A.judge(m,me);n[d-1]++}}}
    if(m.s.winner!=null){for(let x=d;x<3;x++){j[x]+=m.s.winner===me?1:0;n[x]++}j[3]+=m.s.winner===me?1:0}n[3]++}
   return j.map((x,i)=>x/Math.max(1,n[i]))}
  o.real=run(false,60,99);o.shuf=run(true,60,99)
  // Expert's own practice games (with the look ahead for the other player), 40
  o.own=A.asExpert(()=>{const sg=A.searchGame(real,true,2);let s=0;for(let z=0;z<40;z++){const m=c.fk(),q=S.rng(z*77+3);sg.hide(m,q);for(let st=0;m.req&&st<600&&!sg.stop!(m);st++)m.answer(sg.habit(m,q));s+=sg.result(m)}return s/40})
  // referee: light Expert on both sides to the end, real cards
  let w=0;const R=10;for(let z=0;z<R;z++){S.forgetPlans();const w0={...A.W};A.W.findTurns=0;A.W.lethalMs=150;A.W.oppThink=0;const m=c.fk();const q=S.rng(z*13+ci*7+1);while(m.req&&m.answers.length<3000)m.answer(A.cpuChoice(m,'expert',q,EF));Object.assign(A.W,w0);w+=m.s.winner===me?1:0}
  o.ref=w/R;return o})
 console.log(JSON.stringify({id:r.id,k,T0,rows}))}

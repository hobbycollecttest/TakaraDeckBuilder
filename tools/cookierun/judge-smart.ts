// Games between two smarter practice players (smartTurn in ai.ts), for Expert's judge. About 8 games a second on one core. Bundle it with esbuild first: tsx is slower.
// Learn: judge-smart.ts gen out.bin <seed> <seconds> <tries 10> [net.json]  writes, for every turn and both players, the judge's 100 inputs and 1 when that player won (float32);
//   then python3 tools/cookierun/judge-smart-fit.py net.json 48 10 out*.bin  (add --ts to write src/sim/cr/judge-net-expert.ts).
// Compare: judge-smart.ts arena A B <from> <games> 10 2  the same player with judge A and with judge B, both seats; '-' is Expert's judge now, 'old' the one before. STARTERS=1: the starter decks.
import { readFileSync, openSync, writeSync } from 'node:fs'
import { Match } from '../../src/sim/cr/engine.js'
import * as A from '../../src/sim/cr/ai.js'
import * as S from '../../src/sim/cr/search.js'
import { JUDGE_NET } from '../../src/sim/cr/judge-net.js'
import { JUDGE_NET_EXPERT } from '../../src/sim/cr/judge-net-expert.js'
import { DECKS as ECO } from './lab.js'
import { STARTERS } from '../../src/sim/cr/decks.js'
const DECKS=process.env.STARTERS?STARTERS.filter((s:any)=>!s.error).map((s:any)=>({name:s.name,ids:s.ids,extra:s.extra})):ECO
const a=process.argv.slice(2),net=(f?:string)=>f==='old'?JUDGE_NET:f&&f!=='-'?JSON.parse(readFileSync(f,'utf8')):JUDGE_NET_EXPERT
const mk=(seed:number,x:any,y:any)=>new Match({seed,decks:[x.ids,y.ids],extras:[x.extra,y.extra],names:['0','1'],manualPay:[true,true]} as any,false,undefined,true) as any
const SET=new Set(['mulligan','start','toss','rps'])
function play(m:any,q:()=>number,turn:(m:any)=>any,see?:(m:any)=>void){let T=-1
 while(m.req&&m.answers.length<3000){if(m.s.turn!==T&&m.s.turn>=1&&!SET.has(m.req.kind)){T=m.s.turn;see?.(m);const x=A.asExpert(()=>turn(m));if(x){m=x;continue}}m.answer(A.habit(m,'normal',q))}return m}
if(a[0]==='gen'){const [,out,sd,sec,K]=a,J=net(a[5]),fd=openSync(out,'w'),END=Date.now()+ +sec*1000;let g=0
 for(;Date.now()<END;g++){const q=S.rng(+sd*1000003+g),x=DECKS[Math.floor(q()*DECKS.length)],y=DECKS[Math.floor(q()*DECKS.length)],R:number[][]=[],who:number[]=[]
  try{const m=play(mk(+sd*1000003+g,x,y),q,(m)=>q()<.12?A.smartTurn(m,1+Math.floor(q()*3),0,q,J):A.smartTurn(m,+K,2,q,J),(m)=>{for(const p of [0,1])if(true){R.push(A.judgeFeatures(m,p as any));who.push(p)}})
   if(m.s.winner==null)continue;const f=new Float32Array(R.length*101);R.forEach((r,i)=>{f.set(r,i*101);f[i*101+100]=who[i]===m.s.winner?1:0});writeSync(fd,new Uint8Array(f.buffer))}catch{}}
 console.log('games',g)}
else{const J=[net(a[1]),net(a[2])],from=+a[3],n=+a[4],K=+a[5],L=+a[6];let w=0,c=0
 for(let g=from;g<from+n;g++)for(const s of [0,1]){const x=DECKS[g*5%DECKS.length],y=DECKS[(g*7+3+Math.floor(g/DECKS.length))%DECKS.length],q=S.rng(g*2+s);const m=play(mk(40000+g,x,y),q,(m)=>A.smartTurn(m,K,L,q,m.s.active===s?J[0]:J[1]));if(m.s.winner!=null){c++;w+=m.s.winner===s?1:0}}
 console.log(JSON.stringify({w,c}))}

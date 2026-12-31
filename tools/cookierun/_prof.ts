// where does the site's 10 s go? args: from to
import { readFileSync } from 'node:fs'
import { Match } from '../../src/sim/cr/engine.js'
import * as A from '../../src/sim/cr/ai.js'
import * as S from '../../src/sim/cr/search.js'
import * as E from '../../src/sim/cr/engine.js'
const lib=JSON.parse(readFileSync('/tmp/w/spots.json','utf8')),[f,t]=process.argv.slice(2).map(Number),g=S.rng(5)
const o=(Match as any).replay.bind(Match);let rn=0,rt=0
const oc=(Match as any).prototype.copy;(Match as any).prototype.copy=function(){const t=performance.now();const m=oc.call(this);rt+=performance.now()-t;rn++;return m}
for(let i=0;i<t;i++){const r=lib[Math.floor(g()*lib.length)],u=g();if(i<f)continue
 ;(E as any).OLD.askPaid=!!r.old
 const m0=new Match({...r.match.setup}) as any,b:number[]=[];let T=0
 for(let k=0;k<r.match.answers.length&&m0.req;k++){if(m0.s.turn!==T&&m0.s.turn>=2){T=m0.s.turn;b.push(k)}m0.answer(r.match.answers[k])}
 if(b.length<3)continue
 const k=b[Math.floor(u*(b.length-1))],m=o({...r.match.setup},r.match.answers.slice(0,k)) as any;m.s.turn
 S.forgetPlans();const p0={...S.planStats};rn=0;rt=0;const t0=performance.now(),cp0=process.cpuUsage().user;const tt=m.s.turn;let n=0,first=0
 while(m.req&&m.s.turn===tt){const h=performance.now();m.answer(A.cpuChoice(m,'expert',Math.random));if(performance.now()-h>first)first=performance.now()-h;n++}
 console.log(`${r.id} t${tt} ans${k} n${n} total ${Math.round(performance.now()-t0)}ms biggest ${Math.round(first)} replays ${rn} (${Math.round(rt)}ms) written ${S.planStats.written-p0.written} thought ${S.planStats.thought-p0.thought} replans ${S.planStats.replans-p0.replans} fallback ${S.planStats.fallback-p0.fallback}`)}

// same choices as live with a fixed amount of thinking? args: part
import { readFileSync } from 'node:fs'
const p=+process.argv[2],root=process.argv[3]
const {Match,OLD}=await import(root+'/src/sim/cr/engine.ts'),A=await import(root+'/src/sim/cr/ai.ts'),S=await import(root+'/src/sim/cr/search.ts')
const lib=JSON.parse(readFileSync('/tmp/w/spots.json','utf8')),g=S.rng(50+p),EF={sims:24,ms:1e9,maxSteps:400,turns:2,turnSims:60,turnMs:1e9,planThink:12}
Date.now=()=>0;Math.random=()=>.5;let h=0,t0=performance.now()
for(let i=0;i<8;i++){const r=lib[Math.floor(g()*lib.length)];OLD.askPaid=!!r.old;const k=Math.floor(g()*r.match.answers.length*.8);const m=Match.replay({...r.match.setup},r.match.answers.slice(0,k)) as any;S.forgetPlans();const T=m.s.turn,d=S.rng(i);while(m.req&&m.s.turn<T+2)m.answer(A.cpuChoice(m,'expert',d,EF))
 h=0;for(const x of m.answers)h=(h*31+x+1)%1000000007;console.log(r.id,k,h)}
console.error(root,p,Math.round(performance.now()-t0)+'ms')

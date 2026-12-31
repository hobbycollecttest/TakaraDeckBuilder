import { Match } from '../../src/sim/cr/engine.js'
import * as A from '../../src/sim/cr/ai.js'
import * as S from '../../src/sim/cr/search.js'
import { DECKS } from './lab.js'
A.W.findTurns=0;A.W.lethalMs=150
const E:any={full:{sims:24,turnSims:24},p6:{sims:12,turnSims:18,planMax:6},p4:{sims:8,turnSims:12,planMax:4,planDev:1}}
const [x,y]=process.argv[2].split(',');const T:any={[x]:0,[y]:0};let w=0,n=0
for(let i=0;i<+process.argv[3];i++)for(const seat of [0,1]){const a=DECKS[i*5%DECKS.length],b=DECKS[(i*7+3)%DECKS.length];const m=new Match({seed:7000+i,decks:[a.ids,b.ids],extras:[a.extra,b.extra],names:['0','1'],manualPay:[true,true]} as any) as any,q=S.rng(i);S.forgetPlans()
 while(m.req&&m.answers.length<3000){const k=m.req.p===seat?x:y,t=performance.now();m.answer(x==='hard'&&k===x?A.cpuChoice(m,'hard',q,{sims:8,ms:1e9,maxSteps:300,turns:2}):A.cpuChoice(m,'expert',q,{ms:1e9,maxSteps:400,turns:2,turnMs:1e9,...E[k]}));T[k]+=performance.now()-t}n++;w+=m.s.winner===seat?1:0}
console.log(x,'v',y,w,'of',n,'ms per game',Math.round(T[x]/n),Math.round(T[y]/n))

import { readFileSync } from 'node:fs'
import { Match, OLD } from '../../src/sim/cr/engine.js'
import * as A from '../../src/sim/cr/ai.js'
import * as S from '../../src/sim/cr/search.js'
const [part,n]=process.argv.slice(2).map(Number),lib=JSON.parse(readFileSync('/home/user/takaradeckbuilder/tools/cookierun/records/replays-red-2026-12-22.json','utf8')),r=lib.find((x:any)=>x.id==='bqcmXXVCA');OLD.askPaid=true
const EF={sims:12,ms:1e9,maxSteps:400,turns:2,turnSims:24,turnMs:1e9,planMax:8}
A.W.findTurns=0;A.W.finals=0;A.W.lethalMs=300
const o:any={}
for(const want of [/Shining Glitter/,/Choco Drizzle/])for(const sh of [0,1]){let w=0;for(let z=part;z<n;z+=4){S.forgetPlans();const m=Match.replay({...r.match.setup},r.match.answers.slice(0,59)) as any,me=m.req.p,q=S.rng(z+1)
 if(sh)for(const p of [0,1])for(let a=m.P(p).deck,j=a.length-1;j>0;j--){const l=Math.floor(q()*(j+1));[a[j],a[l]]=[a[l],a[j]]}
 const i=m.req.opts.findIndex((x:any)=>want.test(x.label));if(i<0)throw Error('none');m.answer(i)
 // Shuffled decks cannot be replayed from the first card, so those are finished by habit
 while(m.req&&m.answers.length<3000)m.answer(sh?A.habit(m,'normal',q):A.cpuChoice(m,'expert',q,EF));w+=m.s.winner===me?1:0}
 o[want.source+(sh?' normal/shuffled':' strong/real')]=w+' of '+Math.ceil((n-part)/4)}
console.log(JSON.stringify(o))

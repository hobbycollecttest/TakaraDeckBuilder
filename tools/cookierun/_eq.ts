import { readFileSync } from 'node:fs'
import { Match, OLD } from '../../src/sim/cr/engine.js'
import { habit } from '../../src/sim/cr/ai.js'
import { rng } from '../../src/sim/cr/search.js'
const lib=JSON.parse(readFileSync('/tmp/w/spots.json','utf8')),g=rng(9);let n=0,bad=0,a=0,b=0
const S=(m:any)=>JSON.stringify([m.s,m.req,m.answers,m.log,m.bottomSeen,m.idleUse,m.rand.at()])
for(let i=0;i<300;i++){const r=lib[i%lib.length];OLD.askPaid=!!r.old;const k=Math.floor(g()*r.match.answers.length),pre=r.match.answers.slice(0,k)
 let x:any,y:any;try{const c=Match.copier(r.match.setup,pre);c();let t=performance.now();for(let j=0;j<5;j++)x=c();a+=performance.now()-t;t=performance.now();for(let j=0;j<5;j++)y=Match.replay(r.match.setup,pre);b+=performance.now()-t}catch(e){console.log('skip',String(e).slice(0,60));continue}
 n++;for(let st=0;st<120;st++){if(S(x)!==S(y)){bad++;console.log('DIFF',r.id,k,st);break}if(!x.req)break;const c=habit(x,'normal',rng(st));x.answer(c);y.answer(c)}}
console.log({n,bad,markedMsPerCopy:a/n/5,fullMs:b/n/5})

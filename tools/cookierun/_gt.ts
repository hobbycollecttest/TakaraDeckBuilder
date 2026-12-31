import { readFileSync } from 'node:fs'
import { Match, OLD } from '../../src/sim/cr/engine.js'
import * as A from '../../src/sim/cr/ai.js'
import * as S from '../../src/sim/cr/search.js'
OLD.askPaid=true
const [part]=process.argv.slice(2).map(Number),r=JSON.parse(readFileSync('/home/user/takaradeckbuilder/tools/cookierun/records/replays-red-2026-12-22.json','utf8')).find((x:any)=>x.id==='bqcmXXVCA')
const out:any={}
for(let z=0;z<3;z++){S.forgetPlans();const m=Match.replay({...r.match.setup},r.match.answers.slice(0,59)) as any,q=S.rng(part*10+z+1),t=m.s.turn,me=m.req.p,said:string[]=[]
 while(m.req&&m.s.turn===t){const k=m.req.kind,p=m.req.p,c=p===me?A.cpuChoice(m,'expert',q):A.habit(m,'normal',q);if(p===me&&k!=='pay'&&m.req.opts.length>1)said.push(m.req.opts[c].label.replace(/ Cookie/g,''));m.answer(c)}
 const s=said.join(' > ');out[s]=(out[s]??0)+1}
console.log(JSON.stringify(out,null,1))

import { readFileSync } from 'node:fs'
import { Match, OLD } from '../../src/sim/cr/engine.js'
import * as A from '../../src/sim/cr/ai.js'
import * as S from '../../src/sim/cr/search.js'
OLD.askPaid=true
const part=+process.argv[2],see=+process.argv[3],r=JSON.parse(readFileSync('/home/user/takaradeckbuilder/tools/cookierun/records/review-b2.json','utf8')).find((x:any)=>x.id==='eHN8JdUvB')
A.W.seeAll=see
for(let s=part;s<6;s+=2){S.forgetPlans();const m=Match.replay(r.match.setup,r.match.answers.slice(0,154)) as any,T=m.s.turn,me=1,say:string[]=[]
 for(let n=0;m.req&&m.s.turn===T&&n<80;n++){const q=m.req,a=q.p===1?A.cpuChoice(m,'expert',S.rng(s*31+31+n)):Math.max(0,q.opts.findIndex((o:any)=>/Do nothing|Skip|None|Place nothing/.test(o.label)));if(q.p===1&&q.opts.length>1&&q.kind!=='pay')say.push(q.kind+':'+q.opts[a].label.replace(/ Cookie/g,''));m.answer(a)}
 console.log(see?'sees':'blind','break',m.breakLv(1),m.breakLv(0),m.s.winner,/Avatar of Ruin/.test(say.join())?'AVATAR':'',say.join(' > '))}

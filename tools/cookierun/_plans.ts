// The plans Expert weighs at a position: skill points and practice value of each. args: file idx
import { readFileSync } from 'node:fs'
import { Match } from '../../src/sim/cr/engine.js'
import { turnGame, asExpert, CR_PLAN, W } from '../../src/sim/cr/ai.js'
import { planList, EFFORT, TURN_PLAN, rng } from '../../src/sim/cr/search.js'
import { deckSkillPts } from '../../src/sim/cr/deck-skills.js'
const [f,k]=process.argv.slice(2); const r=JSON.parse(readFileSync(f,'utf8'))[0].match
const m=new Match({...r.setup}) as any; for(let j=0;j<+k;j++) m.answer(r.answers[j])
asExpert(()=>{ console.log(m.req.opts.map((o:any,i:number)=>o.label.replace(/ Cookie/g,'')+' '+deckSkillPts(m,i,W.skillSpill).toFixed(2)).join(' | '))
 const g=turnGame(m,W.xRead>0,2)
 for(const p of planList(g,{...EFFORT.expert,...TURN_PLAN,...CR_PLAN} as any,rng(5))) console.log((g.skills?.(m,p.path)??0).toFixed(3),p.pass?'PASS':'',p.weak?'WEAK':'',p.leave?'LEAVE':'',p.keys.join(' > ').slice(0,260)) })

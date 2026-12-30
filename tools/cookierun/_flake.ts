import { readFileSync } from 'node:fs'
import { Match, OLD } from '../../src/sim/cr/engine.js'
import { cpuChoice, W } from '../../src/sim/cr/ai.js'
import { rng, forgetPlans } from '../../src/sim/cr/search.js'
W.seeAll=1; const r=JSON.parse(readFileSync(new URL('./records/replays-2026-12-29.json',import.meta.url),'utf8')).find((x:any)=>x.id==='rhL7ar9eY'); OLD.askPaid=false; const c:any={}
for(let z=+process.argv[2];z<+process.argv[2]+12;z++){forgetPlans(); const m=Match.replay({...r.match.setup},r.match.answers.slice(0,65)) as any; const l=m.req.opts[cpuChoice(m,'expert',rng(z))].label; c[l]=(c[l]??0)+1}
console.log(process.cwd(),JSON.stringify(c))

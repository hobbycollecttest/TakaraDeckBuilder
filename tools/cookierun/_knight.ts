// t6 of roYSJ8745: does Knight faint by itself if the bot leaves it alone? args: file
import { readFileSync } from 'node:fs'
import { Match } from '../../src/sim/cr/engine.js'
const r=JSON.parse(readFileSync(process.argv[2],'utf8'))[0].match
for(const flip of [0,1]){ const m=new Match({...r.setup}) as any; for(let j=0;j<44;j++) m.answer(r.answers[j]); const st=(s:string)=>console.log(s,'t'+m.s.turn,'Jeff',m.cookies(0).map((c:any)=>m.name(c.uid)+' '+c.hp.length).join(', '),'brk',m.breakLv(0),'req',m.req.kind,'P'+m.req.p)
 st('before'); m.answer(m.req.opts.findIndex((o:any)=>o.t==='end')); let g=0
 while(m.req&&!(m.req.kind==='main'&&m.req.p===0)&&g++<12){ st(m.req.kind+' '+m.req.opts.map((o:any)=>o.label).join('/').slice(0,90)); m.answer(m.req.kind==='flip'?flip^1:m.req.kind==='replace'?m.req.opts.length-1:0) }
 st('after'); console.log('Shadow Milk open:',m.req.opts.some((o:any)=>o.t==='extra')) }

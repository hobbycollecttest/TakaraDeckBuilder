import { readFileSync } from 'node:fs'
import { Match } from '../../src/sim/cr/engine.js'
const r=JSON.parse(readFileSync(process.argv[2],'utf8'))[0].match; const m=new Match({...r.setup}) as any
r.answers.forEach((a:number,k:number)=>{const q=m.req; if(q.opts.length>1&&q.kind!=='pay') console.log('#'+k,'t'+m.s.turn,'P'+q.p,q.kind,'->',q.opts[a]?.label,'|',q.opts.map((o:any)=>o.t+':'+(o.uid??'')+'>'+(o.target??o.to??'')).join(' ')); m.answer(a)})
console.log('end',m.s.winner,m.s.turn,JSON.stringify(m.s.log?.slice(-6)??''))

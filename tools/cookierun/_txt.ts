import { readFileSync } from 'node:fs'
import { Match } from '../../src/sim/cr/engine.js'
const r=JSON.parse(readFileSync(process.argv[2],'utf8'))[0].match; const m=new Match({...r.setup}) as any
const seen=new Set(); for(let u=0;u<200;u++){ try{const d=m.def(u); if(!d||seen.has(d.name+d.id))continue; seen.add(d.name+d.id); console.log(JSON.stringify(d).slice(0,900)+'\n')}catch{}}

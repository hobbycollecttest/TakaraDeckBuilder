// Turn 8 of M2iAC7Sdp with the REAL cards: both orders of Jewel and attack, Jeff trapping or not, his FLIP used.
import { readFileSync } from 'node:fs'
import { Match } from '../../src/sim/cr/engine.js'
const r=JSON.parse(readFileSync(process.argv[2],'utf8'))[0].match
for(const trap of [true,false]) for(const [nm,L] of [['Jewel first',['Use Blooming','Basil Pesto Cookie attacks Affogato']],['attack first',['Basil Pesto Cookie attacks Affogato','Use Blooming']]] as any){ const m=new Match({...r.setup}) as any; for(let j=0;j<62;j++) m.answer(r.answers[j]); const l=[...L]; let g=0
 while(m.req&&m.s.turn===8&&g++<60){ const q=m.req, f=(t:string)=>q.opts.findIndex((o:any)=>o.label.startsWith(t)); let a=-1
  if(q.p===1){ if(q.kind==='main'){ a=l.length?f(l[0]):f('End'); if(a>=0) l.shift(); else a=f('End') } else if(q.kind==='discard') a=f('Raspberry'); else if(q.kind==='target') a=f('Affogato') }
  else a=q.kind==='trap'?(trap?f('Use Overhydrated'):f('Do nothing')):q.kind==='flip'?f('Use'):q.kind==='replace'?f('Do not'):q.kind==='discard'?f('Basil'):-1
  m.answer(a<0?0:a) }
 console.log('trap',trap,nm,'| Jeff out',m.cookies(0).map((c:any)=>m.name(c.uid)+' '+c.hp.length).join(', '),'brk',m.breakLv(0),'hand',m.P(0).hand.length,'| bot out',m.cookies(1).map((c:any)=>m.name(c.uid)+' '+c.hp.length).join(', '),'hand',m.P(1).hand.length,'left over',l.length) }

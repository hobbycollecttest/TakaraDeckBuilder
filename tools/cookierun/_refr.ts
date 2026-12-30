// Forced line at a position, then Hard on both sides, with the cards the player to choose cannot see dealt again for every sample (same deals for every line). args: id idx N line...
import { readFileSync } from 'node:fs'
import { Match, OLD } from '../../src/sim/cr/engine.js'
import { cpuChoice, searchGame, habit } from '../../src/sim/cr/ai.js'
import { rng, forgetPlans } from '../../src/sim/cr/search.js'
const S='/mnt/project-files/cookierun-study/', [id,ks,Ns,...lines]=process.argv.slice(2),k=+ks,N=+Ns
const all=[...JSON.parse(readFileSync(S+'new-2026-12-30b/all.json','utf8')),...JSON.parse(readFileSync(S+'all-2026-12-22/all.json','utf8'))]
const r=all.find((x:any)=>x.id===id); (OLD as any).askPaid=!!r.old
const mk=()=>{const m=new Match({...r.match.setup}) as any; for(let j=0;j<k;j++) m.answer(r.match.answers[j]); return m}
const orig=(Match as any).replay.bind(Match)
const sh=(a:any[],r:any)=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}}
// REAL=1: both hands and every HP card stay as they were; only the order of the two decks changes
const deal=(m:any,z:number)=>{ const r=rng(z*7919+5); if(process.env.REAL){sh(m.P(0).deck,r);sh(m.P(1).deck,r)} else searchGame(m).hide(m,r); return m }
;(Match as any).replay=(st:any,a:number[])=>{ if(st.__z==null||a.length<k) return orig(st,a); const m=deal(orig(st,a.slice(0,k)),st.__z); for(const x of a.slice(k)) m.answer(x); return m }
const key=(o:any)=>`${o.t}:${o.uid??''}>${o.target??o.to??''}`, cl=(s:string)=>s.replace(/ Cookie/g,'')
const base=mk(), me=base.req.p, now:any={}
for(let z=0;z<+(process.env.NOW??0);z++){forgetPlans(); const m=mk(); const l=cl(m.req.opts[cpuChoice(m,'expert',rng(100+z*977))].label); now[l]=(now[l]??0)+1}
const w=lines.map(()=>0), miss=lines.map(()=>0); let n=0; const end=Date.now()+ +(process.env.SEC??50)*1000
for(let z=+(process.env.S0??0);n<N&&Date.now()<end;z++,n++) lines.forEach((line,li)=>{ const m=mk(); deal(m,z); m.setup={...m.setup,__z:z}; const rnd=rng(z*104729+3), L=line.split(';'); let st=0
  while(m.req&&st++<900){ if(L.length&&L[0]&&m.req.p===me&&m.req.kind!=='pay'){ const h=m.req.opts.findIndex((o:any)=>key(o).startsWith(L[0])||cl(o.label).startsWith(L[0])); if(h>=0){L.shift(); m.answer(h); continue} }
   m.answer(process.env.HARD?cpuChoice(m,'hard',rnd,{sims:4,ms:1e9,maxSteps:200}):habit(m,'normal',rnd)) }
  if(L.filter(Boolean).length) miss[li]++; if(m.s.winner===me) w[li]++ })
console.log(`${id} t${base.s.turn} #${k} game: ${cl(base.req.opts[r.match.answers[k]].label)}  now ${JSON.stringify(now)}  n=${n}\n   ${lines.map((l,i)=>`${l} ${w[i]}${miss[i]?` (unf ${miss[i]})`:''}`).join(' | ')}`)

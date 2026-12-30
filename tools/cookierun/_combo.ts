// All saved Red Shadow Milk games: Parfait's faint question (who took what, did Shadow Milk come out next turn), and a Knight dying to its own effect at break LV.9.
import { readFileSync } from 'node:fs'
import { Match, OLD } from '../../src/sim/cr/engine.js'
const S='/mnt/project-files/cookierun-study/'; const seen=new Set<string>(), T:any={}
for(const f of ['all-2026-12-22','red-2026-12-22','new-2026-12-26','new-2026-12-29','new-2026-12-30']){ let a:any[]=[]; try{a=JSON.parse(readFileSync(S+f+'/all.json','utf8'))}catch{continue}
 for(const r of a){ if(seen.has(r.id)||!JSON.stringify(r.match.setup.decks).includes('bs9-0')) continue; seen.add(r.id); (OLD as any).askPaid=!!r.old
  try{ const m=new Match({...r.match.setup}) as any, me=r.match.me??0; let games=0
   for(const x of r.match.answers){const q=m.req; if(!q) break; const who=q.p===me?'human':'cpu'
    if(q.kind==='take'&&/Parfait Cookie: play up to 1/.test(q.text)&&q.opts.length>1&&m.s.active!==q.p){ const pesto=q.opts.some((o:any)=>/Pesto|Agar|Cola|Mousse|Yeot/.test(o.label)); const l=q.opts[x].label; const k=`${who} | combo card in hand ${pesto} | took ${l}`; T[k]=(T[k]??0)+1 }
    if(q.kind==='optional'&&/Basil Pesto/.test(q.text)&&m.s.active!==q.p){const u=q.opts.find((o:any)=>o.uid!=null)?.uid; const hp=m.cookies(q.p).find((c:any)=>c.uid===u)?.hp.length; const k=`${who} | Pesto On Play in opp turn at ${hp} HP | ${q.opts[x].label}`; T[k]=(T[k]??0)+1}
    const t=m.s.turn, act=m.s.active, b=[m.breakLv(0),m.breakLv(1)], kn=[0,1].map(p=>m.cookies(p).length===2&&m.cookies(p).some((c:any)=>m.name(c.uid)==='Knight Cookie')), end=q.kind==='main'&&q.opts[x].t==='end'
    m.answer(x)
    if(end){const v=1-act; if(kn[v]){const k=`Knight + another at end of opp turn, ${v===me?'human':'cpu'}, break before LV.${b[v]}`; T[k]=(T[k]??0)+1; if(b[v]>=9) console.log(r.id,'t'+t,'lost to own Knight:',v===me?'human':'cpu')}} } }catch(e){ console.log(r.id,'replay stops') } } }
console.log(seen.size,'games with BS9 red cards'); for(const k of Object.keys(T).sort()) console.log(k,T[k])

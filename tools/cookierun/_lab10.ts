// One seat plays variant V, the other live; same deals for every V. _lab4.ts <seeds a-b> <shard> <shards> <V,V..>
import { Match } from '../../src/sim/cr/engine.js'
import { cpuChoice, W } from '../../src/sim/cr/ai.js'
import { DSW } from '../../src/sim/cr/deck-skills.js'
import { DECKS } from './lab.js'
import { rng, forgetPlans } from '../../src/sim/cr/search.js'
const [a,b]=process.argv[2].split('-').map(Number), shard=Number(process.argv[3]), shards=Number(process.argv[4]), VS=process.argv[5].split(',')
const only=(process.env.DK||'').split(',').filter(Boolean)
const live:any={W:{},D:{boardRethink:0,parfaitCombo:0,jewelFirst:0}}
const K={boardRethink:1,parfaitCombo:1,jewelFirst:1}
const X:any={base:{},base2:{},new2:{D:K},new:{D:K}}; for(const q of Object.keys(K)) X[q]={D:{[q]:1}}
const set=(v:any)=>{Object.assign(W,live.W,v.W||{});Object.assign(DSW,live.D,v.D||{})}
let job=0
for(let seed=a;seed<=b;seed++){ let k=0
 for(let i=0;i<DECKS.length;i++) for(const off of (process.env.OFF?process.env.OFF.split(',').map(Number):[0,1+seed%17])) for(const seat of [0,1]) { k++; if(process.env.JOB&&!process.env.JOB.split(',').includes(seed+':'+k)) continue; if(only.length&&!only.includes(DECKS[i].name)) continue
  for(const V of VS){ if(job++%shards!==shard) continue
  forgetPlans(); const me=DECKS[i], opp=DECKS[(i+off)%DECKS.length]
  const m=new Match({seed:seed*1000+k,decks:seat?[opp.ids,me.ids]:[me.ids,opp.ids],extras:seat?[opp.extra,me.extra]:[me.extra,opp.extra],names:['0','1'],manualPay:[true,true]} as any) as any
  const rnd=rng(seed*31+k); let st=0, first=-1
  while(m.req&&st++<4000){ if(first<0&&m.s.turn>=1)first=m.s.active; set(m.req.p===seat?X[V]:{}); m.answer(cpuChoice(m,'expert',rnd,{sims:24,ms:1e9,maxSteps:400,turns:2,turnSims:24,turnMs:1e9})) }
  console.log([V,seed,k,me.name,opp.name,seat,first===seat?'first':'second',m.s.winner==null?'D':m.s.winner===seat?'W':'L'].join('|')) } } }

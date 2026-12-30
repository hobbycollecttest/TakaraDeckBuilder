// Do the two new switches ever change anything in these games? Compares sureKo and skill points at every choice, on and off.
import { readFileSync, readdirSync } from 'node:fs'
import { Match, OLD } from '../../src/sim/cr/engine.js'
import { DSW, sureKo, deckSkillPts } from '../../src/sim/cr/deck-skills.js'
import { W } from '../../src/sim/cr/ai.js'
const dir='tools/cookierun/records/'; for(const f of readdirSync(dir)){ if(!f.endsWith('.json'))continue; const t=readFileSync(dir+f,'utf8'); if(!/c3cpijfkF|rhL7ar9eY/.test(t))continue; const j=JSON.parse(t); for(const r of Array.isArray(j)?j:[j]){ if(!['c3cpijfkF','rhL7ar9eY'].includes(r.id))continue
 for(const old of [true,false]){ OLD.askPaid=old; let n=0,d=0; try{ const m=new Match({...r.match.setup}) as any; for(const a of r.match.answers){ if(!m.req)break; const v=[1,0].map(on=>{(DSW as any).milkTrade=on;(DSW as any).selfFaint=on; const c=Match.replay(m.setup,m.answers) as any; const k=sureKo(c); return JSON.stringify([k?.target,k?[...k.first]:0,c.req.opts.map((_:any,i:number)=>deckSkillPts(c,i,W.skillSpill))])}); n++; if(v[0]!==v[1])d++; m.answer(a)} }catch(e){} console.log(f,r.id,'askPaid',old,'choices',n,'different',d)} } }

import json,glob,collections as C
S='.'  # folder holding the ev_*.jsonl files written by events.ts
ev=[json.loads(l) for f in sorted(glob.glob(S+'/ev_*.jsonl')) for l in open(f)]
games=C.defaultdict(list)
for e in ev: games[e['g']].append(e)
def pct(a,b): return f"{a}/{b} = {100*a/b:.0f}%" if b else "0/0"
for p,who in ((0,'JEFF'),(1,'BOT')):
    st=C.Counter(); starts=C.Counter(); sup=C.Counter(); suptype=C.Counter(); firstsup=C.Counter(); stageturn=[]; take=C.Counter(); tuck=C.Counter(); rep=C.Counter(); played=C.Counter(); endcount=C.Counter(); seqs=C.Counter(); trap=C.Counter(); firstplay=C.Counter(); stadium_turns=0; stage_turns=0; skills=C.Counter(); flipplay=0; opt=C.Counter(); endenergy=[]; pairs=C.Counter()
    for g,es in games.items():
        myturn=0; staged=False; cur=None; seq=[]; usedStad=False; nsup=0
        for i,e in enumerate(es):
            if e['ev']=='turn':
                # close previous own turn
                if cur is not None and cur['active']==p:
                    s=e['s'][p]
                    endcount[len(s['battle'])]+=1
                    endenergy.append(sum(1 for v in s['sup'] if not v['rested']))
                    seqs[' > '.join(seq)]+=1
                    for a,b in zip(seq,seq[1:]): pairs[a+' > '+b]+=1
                    if cur['s'][p]['stage'] or staged_this:
                        stage_turns+=1; stadium_turns+= usedStad
                cur=e; seq=[]; usedStad=False; staged_this=False
                continue
            if e['ev']!='ch' or e['p']!=p: continue
            k,t,n=e['kind'],e['t'],e['name']
            own=e['active']==p
            if k=='start': starts[n]+=1
            elif k=='support' and t=='support':
                sup[n]+=1; suptype[e['type']]+=1; nsup+=1
                if nsup<=2: firstsup[n]+=1
            elif k=='main':
                if t=='play': played[n]+=1; seq.append('play '+('FLIP ' if e['type']=='FLIP' else '')+n); 
                elif t=='stage': stageturn.append(e['turn']); seq.append('place Stadium'); staged_this=True
                elif t=='skill':
                    skills[n]+=1; seq.append('skill '+n)
                    if n=='Cookie Games Stadium': usedStad=True
                elif t=='attack': seq.append('attack '+n)
                elif t=='item': seq.append('item '+n)
                elif t=='extra': seq.append('extra '+n)
                elif t=='end': pass
                else: seq.append(t)
            elif k=='take' and 'play up to 1' in (e['text'] or '').lower(): take[n or 'None']+=1; seq.append('  brings '+(n or 'None'))
            elif k=='optional':
                src=(e['text'] or '').split(':')[0]; opt[src+' '+t]+=1
                if own: seq.append('  '+src+' optional '+t)
            elif k=='target' and own and 'your Cookies' in (e['text'] or '') : tuck[(e['text'].split(':')[0])+' -> '+(n or 'None')]+=1; seq.append('  moves '+(n or 'None'))
            elif k=='replace': rep[('own turn ' if own else 'opp turn ')+('none' if t=='none' else 'play')]+=1; 
            elif k=='trap': trap['use' if t!='none' else 'none']+=1
    print('\n=====',who)
    print('start:',dict(starts))
    print('cookies at end of own turn:',dict(endcount))
    print('active energy left at end of own turn: avg %.1f'%(sum(endenergy)/len(endenergy)), 'zero:',pct(sum(1 for x in endenergy if x==0),len(endenergy)))
    print('support by type:',dict(suptype)); print('support cards:',sup.most_common(12)); print('first two supports:',firstsup.most_common(8))
    print('stage placed on turns:',stageturn)
    print('Stadium used on turns where stage was there:',pct(stadium_turns,stage_turns))
    print('Stadium/other brings:',take.most_common())
    print('skills:',skills.most_common())
    print('played from hand:',played.most_common(12))
    print('optional:',opt.most_common())
    print('own-cookie targets:',tuck.most_common())
    print('replace:',dict(rep)); print('trap:',dict(trap))
    print('common steps in a turn (pairs):'); 
    for k,v in pairs.most_common(22): print('   ',v,k)
    if p==0:
        print('turn sequences:')
        for k,v in seqs.most_common(60): print('   ',v,'|',k)

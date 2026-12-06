# Adds up shadow.ts output: how often the bot would have done what Jeff did, by kind of choice, and the most common differences.
import json,sys,collections as C
ev=[json.loads(l) for f in sys.argv[1:] for l in open(f) if l.startswith('{')]
by=C.defaultdict(lambda:[0,0]); diff=C.Counter()
for e in ev:
    by[e['kind']][1]+=1; by[e['kind']][0]+=e['same']
    if not e['same']: diff[(e['kind'], e['jeff'], e['bot'])]+=1
tot=sum(v[1] for v in by.values()); ok=sum(v[0] for v in by.values())
print(f"SAME AS JEFF: {ok} of {tot} choices = {100*ok/tot:.1f}%  ({len(set(e['g'] for e in ev))} games)")
for k,(a,b) in sorted(by.items(), key=lambda x:-x[1][1]): print(f"  {k:9} {a:3} of {b:3} = {100*a/b:3.0f}%")
print('most common differences (kind | Jeff | bot):')
for (k,j,b),n in diff.most_common(int(40)):
    try: print(f"  {n:2}  {k:8} | {j} | {b}")
    except BrokenPipeError: break

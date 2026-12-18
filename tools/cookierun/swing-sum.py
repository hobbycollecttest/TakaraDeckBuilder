# Adds up swing.ts (CookieRun) or tools/bot-lab/swing.ts (Haikyu, HORO-BEAT) output. Jeff, 2026-12-08: study the winners, study why the losers lose.
# Win chances come from sample games played on with the Normal habits (at most 100 per option), so a gap under about 10 points can be luck.
#   1. Each game: how much win chance each player gave away over the game, and their misplays (12 points or more below the best option).
#   2. The losers' biggest misplays, and the winners' key plays (the move made was the best one and 12 points or more ahead of the next).
#   3. The bot score: in the positions where the choice matters (the best option 12 points or more ahead of the worst), how often the Normal rules
#      pick the best option (within 5 points of it), and the win chance they give away on average. This replaces "same as Jeff".
#   4. The card scores: for every card, how much win chance playing or using it adds over doing nothing (or the average option) at that moment.
#   5. Where the bot gives away the most, grouped by kind of choice and by what it did against what was best: the list of rules to teach.
# Run: python3 tools/cookierun/swing-sum.py swing_*.jsonl [--cards] [--all]
import json, sys, collections as C
files = [f for f in sys.argv[1:] if not f.startswith('--')]
ev = [json.loads(l) for f in files for l in open(f) if l.startswith('{')]
BIG, NEAR = 0.12, 0.05
pct = lambda x: f"{round(x * 100):+d}"

def best(e): return max(range(len(e['vals'])), key=lambda i: e['vals'][i])
def gap(e, i): return e['vals'][best(e)] - e['vals'][i] if i >= 0 else 1

print("1. EACH GAME: win chance given away over the game (sum of 'best minus played'), and misplays of 12 points or more")
games = C.defaultdict(list)
for e in ev: games[e['g']].append(e)
for g, es in sorted(games.items(), key=lambda x: str(x[0])):
    row = []
    for seat in (0, 1):
        mine = [e for e in es if e['seat'] == seat]
        if not mine: continue
        who = mine[0]['who']; won = mine[0]['won']
        lost = sum(gap(e, e['did']) for e in mine)
        mis = sum(1 for e in mine if gap(e, e['did']) >= BIG)
        row.append(f"{who}{' (won)' if won else ' (lost)' if won is False else ''} {mine[0]['plan']}: gave away {lost:.1f} over {len(mine)} choices, {mis} misplays")
    print(f"  game {g}: " + ' | '.join(row))

print("\n2a. THE LOSERS' BIGGEST MISPLAYS (what they did, what was best, the win chance lost)")
lose = sorted([e for e in ev if e['won'] is False and gap(e, e['did']) >= BIG], key=lambda e: -gap(e, e['did']))
for e in lose[:25]:
    b = best(e)
    print(f"  game {e['g']} turn {e['turn']} {e['who']} [{e['kind']}] did '{e['opts'][e['did']]}' {round(e['vals'][e['did']]*100)}%, best '{e['opts'][b]}' {round(e['vals'][b]*100)}% | rules pick '{e['opts'][e['bot']] if e['bot'] >= 0 else '?'}'")
print("\n2b. THE WINNERS' KEY PLAYS (the best move, 12 points or more ahead of the next one) and whether the bot finds them")
def second(e):
    v = sorted(e['vals'], reverse=True); return v[0] - v[1] if len(v) > 1 else 0
key = sorted([e for e in ev if e['won'] and e['did'] == best(e) and second(e) >= BIG], key=lambda e: -second(e))
print(f"  {len(key)} key plays; the Normal rules find {sum(1 for e in key if e['bot'] >= 0 and gap(e, e['bot']) <= NEAR)} of them")
for e in key[:25]:
    print(f"  game {e['g']} turn {e['turn']} {e['who']} [{e['kind']}] '{e['opts'][e['did']]}' {round(e['vals'][e['did']]*100)}% (next best {pct(-second(e))}) | rules: {'FINDS IT' if e['bot'] >= 0 and gap(e, e['bot']) <= NEAR else repr(e['opts'][e['bot']])}")

print("\n3. THE BOT SCORE (Normal rules), positions where the choice matters")
mat = [e for e in ev if max(e['vals']) - min(e['vals']) >= BIG and e['bot'] >= 0]
ok = sum(1 for e in mat if gap(e, e['bot']) <= NEAR)
print(f"  the bot picks the winning play in {ok} of {len(mat)} positions ({100*ok/max(1,len(mat)):.1f}%), giving away {100*sum(gap(e, e['bot']) for e in mat)/max(1,len(mat)):.1f} points of win chance per position on average")
for who in ('jeff', 'cpu'):
    m2 = [e for e in mat if e['who'] == who]
    if m2: print(f"    at {who}'s positions: {sum(1 for e in m2 if gap(e, e['bot']) <= NEAR)} of {len(m2)}; the player himself: {sum(1 for e in m2 if gap(e, e['did']) <= NEAR)} of {len(m2)}")
by = C.defaultdict(lambda: [0, 0, 0.0])
for e in mat:
    b = by[e['kind']]; b[1] += 1; b[0] += gap(e, e['bot']) <= NEAR; b[2] += gap(e, e['bot'])
for k, (a, n, l) in sorted(by.items(), key=lambda x: -x[1][2]): print(f"    {k:9} {a:3} of {n:3}, gives away {100*l/n:.1f} a position")

if '--cards' in sys.argv or True:
    print("\n4. CARD SCORES: win chance added by playing or using the card at that moment, against doing nothing (or the average option)")
    cs = C.defaultdict(list)
    for e in ev:
        base_i = next((i for i, o in enumerate(e['opts']) if o.split(' ')[0] in ('end', 'none', 'pass', 'no', 'done')), None)
        base = e['vals'][base_i] if base_i is not None else sum(e['vals']) / len(e['vals'])
        for i, c in enumerate(e['cards']):
            if c and e['kind'] in ('main', 'replace', 'trap', 'flip', 'optional', 'take', 'battle', 'enter', 'free'):
                cs[(e['plan'], c, e['opts'][i].split(' ')[0])].append(e['vals'][i] - base)
    rows = [(k, sum(v) / len(v), len(v)) for k, v in cs.items() if len(v) >= 4]
    for plan in sorted(set(k[0] for k, _, _ in rows)):
        pr = sorted([r for r in rows if r[0][0] == plan], key=lambda r: -r[1])
        print(f"  {plan}: best " + ', '.join(f"{k[2]} {k[1]} {pct(v)} ({n})" for k, v, n in pr[:6]))
        print(f"  {' ' * len(plan)}  worst " + ', '.join(f"{k[2]} {k[1]} {pct(v)} ({n})" for k, v, n in pr[-5:]))

print("\n5. WHERE THE BOT GIVES AWAY THE MOST (kind | rules pick | best play): the rules to teach")
lossby = C.defaultdict(lambda: [0, 0.0])
for e in mat:
    if gap(e, e['bot']) > NEAR:
        k = (e['kind'], e['opts'][e['bot']], e['opts'][best(e)]); lossby[k][0] += 1; lossby[k][1] += gap(e, e['bot'])
for (k, (n, l)) in sorted(lossby.items(), key=lambda x: -x[1][1])[:30 if '--all' not in sys.argv else 200]:
    print(f"  {n:2}x  -{round(100*l/n):2} each  [{k[0]}] rules '{k[1]}' | best '{k[2]}'")

# Jeff's skills (2026-12-18): learn how much each skill counts from skill-data.ts's turns. A choice model: at each turn Jeff picks among the plans Expert
# would weigh plus his own; the chance of each is softmax(sum of weight x skill). Each skill has one weight everywhere, plus its own weight for each deck,
# each archetype and each opponent archetype it was seen in (Jeff: "each learning is its own ... it applies to all but mostly the deck and deck archetype
# it was seen in"); those are held near 0 unless the turns of that deck show otherwise.
# Run: python3 tools/cookierun/skill-fit.py data.jsonl [--out=weights.json]
import json, sys, random
import numpy as np
SK = ['judge', 'koLv', 'focus', 'spread', 'trapReady', 'counter', 'nextKo', 'dmgWipe', 'counterRush', 'pass', 'weak', 'endOpen', 'leave', 'tuckWaste', 'drain']
rows = [json.loads(l) for f in sys.argv[1:] if not f.startswith('--') for l in open(f) if l.strip()]
out = next((a[6:] for a in sys.argv if a.startswith('--out=')), None)
rows = [r for r in rows if len(r['f']) >= 2]
groups = sorted({('deck', r['deckKey']) for r in rows} | {('style', r['style']) for r in rows} | {('opp', r['oppStyle']) for r in rows})
gi = {g: i for i, g in enumerate(groups)}
K, G = len(SK), len(groups)
scale = np.array([max(1e-6, np.std(np.concatenate([np.array(r['f'])[:, k] for r in rows]))) for k in range(K)])
def prep(r):
    X = np.array(r['f']) / scale
    return X, r['act'], [gi[('deck', r['deckKey'])], gi[('style', r['style'])], gi[('opp', r['oppStyle'])]]
data = [prep(r) for r in rows]
games = sorted({r['g'] for r in rows}, key=str); random.Random(1).shuffle(games)
test = set(games[: len(games) // 5])
tr = [d for d, r in zip(data, rows) if r['g'] not in test]; te = [d for d, r in zip(data, rows) if r['g'] in test]
def fit(train, lam_g=0.05, lam_o=1.0, only=None, it=600):
    w = np.zeros(K); o = np.zeros((G, K))
    mask = np.ones(K) if only is None else np.array([1.0 if k in only else 0.0 for k in SK])
    om = mask.copy(); om[0] = 0  # the judge itself has no deck weights
    mw = np.zeros(K); vw = np.zeros(K); mo = np.zeros((G, K)); vo = np.zeros((G, K))
    for t in range(1, it + 1):
        gw = lam_g * w; go = lam_o * o
        for X, a, g in train:
            we = w + o[g].sum(0) * om
            z = X @ we; z -= z.max(); p = np.exp(z); p /= p.sum()
            d = X[a] - p @ X
            gw -= d / len(train) * mask
            for j in g: go[j] -= d / len(train) * om
        for (P, Mm, Vv, Gg) in ((w, mw, vw, gw), (o, mo, vo, go)):
            Mm *= 0.9; Mm += 0.1 * Gg; Vv *= 0.999; Vv += 0.001 * Gg * Gg
            P -= 0.05 * (Mm / (1 - 0.9 ** t)) / (np.sqrt(Vv / (1 - 0.999 ** t)) + 1e-8)
    return w, o, om
def score(ws, sets):
    w, o, om = ws
    ll = 0; top = 0
    for X, a, g in sets:
        z = X @ (w + o[g].sum(0) * om); z -= z.max(); p = np.exp(z); p /= p.sum()
        ll += np.log(p[a] + 1e-12); top += int(np.argmax(z) == a)
    return -ll / len(sets), top / len(sets)
base = fit(tr, only=['judge'])
print('turns', len(rows), 'train', len(tr), 'test', len(te), 'groups', G)
print('judge only     test loss %.4f, picks Jeff\'s turn %.1f%%' % (score(base, te)[0], 100 * score(base, te)[1]))
glob = fit(tr, lam_o=1e9)
print('+ skills (all) test loss %.4f, picks Jeff\'s turn %.1f%%' % (score(glob, te)[0], 100 * score(glob, te)[1]))
full = fit(tr)
print('+ per deck     test loss %.4f, picks Jeff\'s turn %.1f%%' % (score(full, te)[0], 100 * score(full, te)[1]))
final = fit(tr + te)
w, o, om = final
wj = w[0] / scale[0]
res = {'global': {k: float(w[i] / scale[i] / wj * 0.25) for i, k in enumerate(SK) if i}, 'groups': {}}
for (kind, name), j in gi.items():
    v = {k: float(o[j][i] / scale[i] / wj * 0.25) for i, k in enumerate(SK) if i and abs(o[j][i] / scale[i] / wj * 0.25) > 0.002}
    if v: res['groups'][f'{kind}:{name}'] = v
print('judge weight (logit units)', round(float(wj), 3))
print('everywhere (win-chance points per unit):', {k: round(v, 3) for k, v in res['global'].items()})
for k, v in sorted(res['groups'].items()): print(' ', k, {a: round(b, 3) for a, b in v.items()})
if out:
    r = lambda d: {k: round(v, 4) for k, v in d.items()}
    body = json.dumps({'global': r(res['global']), 'groups': {g: r(v) for g, v in sorted(res['groups'].items())}}, indent=1)
    open(out, 'w').write("// Jeff's skills' weights (see SKILLS in ai.ts), learned from the replays by tools/cookierun/skill-fit.py (%d turns). Win-chance points per unit of each skill.\nexport const SKILL_W: { global: Record<string, number>; groups: Record<string, Record<string, number>> } = %s\n" % (len(rows), body))

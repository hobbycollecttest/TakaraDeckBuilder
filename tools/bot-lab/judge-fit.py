# Fits the HORO-BEAT position judge (judge() in src/sim/ai.ts) on tools/bot-lab/judge-data.ts output: a small network (inputs, H tanh units, 1 output)
# trained to predict "this player won". Prints the held-out loss and accuracy next to a plain logistic model, and writes src/sim/judge-net.ts.
# Run: python3 tools/bot-lab/judge-fit.py data.csv [H] [--dry] [--extra=expert.csv:5]
# --extra: positions from stronger games (Expert's own, 2026-12-11), counted that many times over in training; the held-out positions are then
# taken from them only, so the score says how well the judge reads Expert's games.
import sys, numpy as np
rng = np.random.default_rng(1)
X = np.loadtxt(sys.argv[1], delimiter=',')
H = int(sys.argv[2]) if len(sys.argv) > 2 and not sys.argv[2].startswith('-') else 32
extra = next((a[8:] for a in sys.argv if a.startswith('--extra=')), None)
if extra:
    f, k = extra.rsplit(':', 1); E = np.loadtxt(f, delimiter=',')
    pe = rng.permutation(len(E)); ce = int(len(E) * 0.8)
    X = np.vstack([X, E]); base = len(X) - len(E)
    tr = np.concatenate([rng.permutation(base)] + [base + pe[:ce]] * int(k)); te = base + pe[ce:]
y = X[:, -1]; X = X[:, :-1]
n = len(y)
if not extra:
    perm = rng.permutation(n); cut = int(n * 0.8); tr, te = perm[:cut], perm[cut:]
mu = X[tr].mean(0); sd = X[tr].std(0) + 1e-6; Z = (X - mu) / sd
def loss(p, t): p = np.clip(p, 1e-6, 1 - 1e-6); return float(-np.mean(t * np.log(p) + (1 - t) * np.log(1 - p)))
# Plain logistic model for comparison.
w = np.zeros(Z.shape[1]); b = 0.0
for it in range(300):
    p = 1 / (1 + np.exp(-(Z[tr] @ w + b))); gw = Z[tr].T @ (p - y[tr]) / len(tr); w -= 0.5 * gw; b -= 0.5 * np.mean(p - y[tr])
pl = 1 / (1 + np.exp(-(Z[te] @ w + b)))
print('logistic test loss %.4f acc %.4f' % (loss(pl, y[te]), np.mean((pl > .5) == y[te])), file=sys.stderr)
# Network.
W1 = rng.normal(0, 1 / np.sqrt(Z.shape[1]), (H, Z.shape[1])); B1 = np.zeros(H); W2 = rng.normal(0, 1 / np.sqrt(H), H); B2 = 0.0
params = [W1, B1, W2]; m = [np.zeros_like(x) for x in params] + [0.0]; v = [np.zeros_like(x) for x in params] + [0.0]
lr, bs, t = 0.003, 1024, 0
for ep in range(int(next((a[9:] for a in sys.argv if a.startswith('--epochs=')), 12))):
    idx = rng.permutation(tr)
    for s in range(0, len(idx), bs):
        j = idx[s:s + bs]; x = Z[j]; hh = np.tanh(x @ W1.T + B1); p = 1 / (1 + np.exp(-(hh @ W2 + B2))); d = (p - y[j]) / len(j)
        gW2 = hh.T @ d; gB2 = d.sum(); dh = np.outer(d, W2) * (1 - hh ** 2); gW1 = dh.T @ x + 1e-4 * W1; gB1 = dh.sum(0)
        t += 1
        for k, (P, G) in enumerate(zip([W1, B1, W2], [gW1, gB1, gW2])):
            m[k] = 0.9 * m[k] + 0.1 * G; v[k] = 0.999 * v[k] + 0.001 * G * G
            P -= lr * (m[k] / (1 - 0.9 ** t)) / (np.sqrt(v[k] / (1 - 0.999 ** t)) + 1e-8)
        m[3] = 0.9 * m[3] + 0.1 * gB2; v[3] = 0.999 * v[3] + 0.001 * gB2 * gB2; B2 -= lr * (m[3] / (1 - 0.9 ** t)) / (np.sqrt(v[3] / (1 - 0.999 ** t)) + 1e-8)
    pn = 1 / (1 + np.exp(-(np.tanh(Z[te] @ W1.T + B1) @ W2 + B2)))
    print('epoch %d net test loss %.4f acc %.4f' % (ep, loss(pn, y[te]), np.mean((pn > .5) == y[te])), file=sys.stderr)
if '--dry' in sys.argv: sys.exit()
r = lambda a: '[' + ', '.join('%.5g' % x for x in a) + ']'
out = next((a[6:] for a in sys.argv if a.startswith('--out=')), 'src/sim/judge-net.ts')
with open(out, 'w') as f:
    f.write('// The %s position judge\'s weights' % ('CookieRun' if 'cr/' in out else 'HORO-BEAT') + ' (see judge() in ai.ts). Written by tools/bot-lab/judge-fit.py; do not edit by hand.\n')
    f.write('// %d positions; held-out loss %.4f, right %.1f%% of the time (plain logistic model: %.4f, %.1f%%).\n' % (n, loss(pn, y[te]), 100 * np.mean((pn > .5) == y[te]), loss(pl, y[te]), 100 * np.mean((pl > .5) == y[te])))
    f.write('export const JUDGE_NET = {\n  mean: %s,\n  std: %s,\n  w1: [\n%s  ],\n  b1: %s,\n  w2: %s,\n  b2: %.5g,\n}\n' % (r(mu), r(sd), ''.join('    ' + r(row) + ',\n' for row in W1), r(B1), r(W2), B2))

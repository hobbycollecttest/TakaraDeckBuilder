# Fits a choice habit to Jeff's recorded choices (2026-12-13): a score per option, linear in its features, softmax over the options of one choice.
# Run: python3 tools/bot-lab/learn/fit.py data.jsonl [l2]   (data from choice-data.ts). Prints held-out agreement (odd game ids) and the weights fitted on all.
import json, sys, numpy as np
def load(f): return [json.loads(l) for l in open(f)]
def pack(data):
    n = max(len(r['x']) for r in data); d = len(data[0]['x'][0])
    X = np.zeros((len(data), n, d)); M = np.full((len(data), n), -1e9); y = np.array([r['pick'] for r in data])
    for i, r in enumerate(data): X[i, :len(r['x'])] = r['x']; M[i, :len(r['x'])] = 0
    return X, M, y
def fit(data, l2=0.01, iters=1500, lr=0.5):
    X, M, y = pack(data); w = np.zeros(X.shape[2]); idx = np.arange(len(y))
    for _ in range(iters):
        s = X @ w + M; s -= s.max(1, keepdims=True); p = np.exp(s); p /= p.sum(1, keepdims=True)
        g = (X[idx, y] - np.einsum('ij,ijk->ik', p, X)).mean(0) - l2 * w
        w += lr * g
    return w
def acc(data, w):
    c = 0
    for r in data:
        X = np.array(r['x']); k = int(np.argmax(X @ w)); c += np.allclose(X[k], X[r['pick']])
    return c / len(data)
if __name__ == '__main__':
    data = load(sys.argv[1]); l2 = float(sys.argv[2]) if len(sys.argv) > 2 else 0.01
    tr = [r for r in data if r['g'] % 2 == 0]; te = [r for r in data if r['g'] % 2 == 1]
    w = fit(tr, l2); print('held-out: train', round(acc(tr, w), 3), 'test', round(acc(te, w), 3), len(te))
    w = fit(data, l2); print('all', round(acc(data, w), 3)); print(json.dumps([round(float(v), 3) for v in w]))

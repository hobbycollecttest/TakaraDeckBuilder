# Fits the HORO-BEAT position judge: logistic regression of "this player won" on judgeFeatures (tools/bot-lab/judge-data.ts output).
# Prints the weights for JUDGE in src/sim/ai.ts, and how well they predict on a held-out quarter of the games.
import sys, numpy as np
X = np.loadtxt(sys.argv[1], delimiter=',')
y = X[:, -1]; X = X[:, :-1]
n = len(y); idx = np.arange(n); cut = int(n * 0.75)
tr, te = idx[:cut], idx[cut:]
w = np.zeros(X.shape[1]); lam = 1e-3
for it in range(3000):
    p = 1 / (1 + np.exp(-X[tr] @ w))
    g = X[tr].T @ (p - y[tr]) / len(tr) + lam * w
    H = (X[tr].T * (p * (1 - p))) @ X[tr] / len(tr) + lam * np.eye(len(w))
    step = np.linalg.solve(H, g); w -= step
    if np.abs(step).max() < 1e-8: break
def ll(ix):
    p = np.clip(1 / (1 + np.exp(-X[ix] @ w)), 1e-6, 1 - 1e-6)
    return -np.mean(y[ix] * np.log(p) + (1 - y[ix]) * np.log(1 - p)), np.mean((p > 0.5) == (y[ix] == 1))
print('rows', n, 'train loss/acc', ll(tr), 'test loss/acc', ll(te), file=sys.stderr)
print('[' + ', '.join(f'{v:.4f}' for v in w) + ']')

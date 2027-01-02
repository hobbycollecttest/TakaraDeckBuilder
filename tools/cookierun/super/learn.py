# Teaches the super bot's fast player (src/sim/cr/super/net.ts) from its own games.
# python learn.py <folder> <actor.mjs> <minutes> [games a round]
# Every round: the four players play games against themselves (one in four against an older version), then the numbers move toward choices that turned out
# better than expected (PPO). Nothing is copied from the live bot or from any playing rule.
import json, os, subprocess, sys, time
import numpy as np, torch
import torch.nn.functional as F

torch.set_num_threads(4)
DIR, ACTOR, MIN = sys.argv[1], sys.argv[2], float(sys.argv[3])
GAMES = int(sys.argv[4]) if len(sys.argv) > 4 else 1200
LR = float(os.environ.get('LR', 7e-4)); ENT = float(os.environ.get('ENT', 0.012)); ECO = float(os.environ.get('ECO', 0)); REAL = float(os.environ.get('REAL', 0.3))
E, H1, H2, HP, ZONES, SC, ROWS, ROLES = 32, 96, 64, 64, 44, 96, 1024, 20
card = np.fromfile(f'{DIR}/facts.bin', dtype=np.float32); K = len(json.load(open(f'{DIR}/vocab.json')))
card = torch.from_numpy(card.reshape(-1, K)); N = card.shape[0]
SHAPES = [('T', (K, E)), ('Tb', (E,)), ('W', (ZONES, E, H1)), ('S', (SC, H1)), ('b1', (H1,)), ('W2', (H1, H2)), ('b2', (H2,)), ('v', (H2,)), ('vb', (1,)), ('A', (H2, HP)), ('B', (ROWS, HP)),
          ('R', (ROLES, E, HP)), ('c', (HP,)), ('q', (HP,)), ('G', (ROLES, H2, E)), ('Gb', (ROLES, E))]
P = {}
g = torch.Generator().manual_seed(1)
for k, s in SHAPES:
    sd = {'T': .15, 'W': .12, 'S': .15, 'W2': .12, 'v': .02, 'A': .1, 'B': .05, 'R': .1, 'q': .02, 'G': .0, 'Gb': .0}.get(k, 0)
    P[k] = (torch.randn(s, generator=g) * sd)
P['Tb'] += .1
def save(f):
    torch.cat([P[k].detach().reshape(-1) for k, _ in SHAPES]).numpy().astype(np.float32).tofile(f + '.tmp'); os.rename(f + '.tmp', f)
def read(f):
    a = torch.from_numpy(np.fromfile(f, dtype=np.float32)); i = 0
    for k, s in SHAPES:
        n = int(np.prod(s)); P[k] = a[i:i + n].reshape(s).clone(); i += n
st = {'round': 0, 'games': 0, 'hist': []}
if os.path.exists(f'{DIR}/state.json'):
    st = json.load(open(f'{DIR}/state.json')); read(f'{DIR}/net.bin')
for k in P: P[k].requires_grad_(True)
opt = torch.optim.Adam(list(P.values()), lr=LR, eps=1e-5)
if os.path.exists(f'{DIR}/opt.pt'):
    opt.load_state_dict(torch.load(f'{DIR}/opt.pt')); [x.update(lr=LR) for x in opt.param_groups]

actors = [subprocess.Popen(['node', '--max-old-space-size=3000', ACTOR], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True) for _ in range(4)]
def ask(orders):
    for a, o in zip(actors, orders): a.stdin.write(json.dumps(o) + '\n'); a.stdin.flush()
    r = [json.loads(a.stdout.readline()) for a in actors[:len(orders)]]
    for x in r:
        if 'error' in x: raise RuntimeError(x['error'])
    return r
def arena(a, b, n, seed, s, heat=.3):
    r = ask([dict(do='arena', a=a, b=b, games=n // 8, seed=seed + i * 10000, set=s, heat=heat) for i in range(4)])
    return round(sum(x['w'] for x in r) / max(1, sum(x['n'] for x in r)), 3)

def load(r, f):
    raw = np.fromfile(f, dtype=np.int32); d = {}; i = 0
    for k, n, t in r['parts']: a = raw[i:i + n]; d[k] = a.view(np.float32) if t == 'f' else a; i += n
    return d
def starts(n): return np.concatenate([[0], np.cumsum(n)[:-1]]).astype(np.int64)
def take(st0, n, idx):  # the entries of the chosen groups, one after another
    c = n[idx]; tot = int(c.sum()); out = np.ones(tot, dtype=np.int64); s = st0[idx]; nz = c > 0; s, cc = s[nz], c[nz]
    if tot == 0: return np.zeros(0, dtype=np.int64)
    pos = np.concatenate([[0], np.cumsum(cc)[:-1]]); out[0] = s[0]; out[pos[1:]] = s[1:] - (s[:-1] + cc[:-1] - 1); return np.cumsum(out)
ti = lambda a: torch.from_numpy(np.ascontiguousarray(a).astype(np.int64)); tf = lambda a: torch.from_numpy(np.ascontiguousarray(a).astype(np.float32))

def forward(D, idx):
    em = F.relu(card @ P['T'] + P['Tb'])                                   # N x E
    tab = torch.einsum('ne,zeh->znh', em, P['W']).reshape(-1, H1)
    e = take(D['zs'], D['zn'], idx)
    h = F.embedding_bag(ti(D['z'][e]), tab, ti(starts(D['zn'][idx])), mode='sum', per_sample_weights=tf(D['zw'][e]))
    h1 = F.relu(h + tf(D['sc'][idx]) @ P['S'] + P['b1']); h2 = F.relu(h1 @ P['W2'] + P['b2'])
    v = h2 @ P['v'] + P['vb']
    o = take(D['os'], D['on'], idx); on = D['on'][idx]; dec = ti(np.repeat(np.arange(len(idx)), on))
    a = (h2 @ P['A'] + P['c'])[dec]
    e = take(D['rs'], D['rn'], o)
    u = a + F.embedding_bag(ti(D['ri'][e]), P['B'], ti(starts(D['rn'][o])), mode='sum', per_sample_weights=tf(D['rw'][e]))
    e = take(D['cs'], D['cn'], o); cn = D['cn'][o]
    rt = torch.einsum('ne,reh->rnh', em, P['R']).reshape(-1, HP); key = D['cr'][e].astype(np.int64) * N + D['cc'][e]
    u = u + F.embedding_bag(ti(key), rt, ti(starts(cn)), mode='sum')
    gg = torch.einsum('bh,rhe->bre', h2, P['G']) + P['Gb']; owner = np.repeat(np.arange(len(o)), cn)
    s = (gg[dec[ti(owner)], ti(D['cr'][e])] * em[ti(D['cc'][e])]).sum(1)
    L = F.relu(u) @ P['q'] + torch.zeros(len(o)).index_add(0, ti(owner), s)
    top = torch.full((len(idx),), -1e9).scatter_reduce(0, dec, L.detach(), 'amax'); x = torch.exp(L - top[dec]); z = torch.zeros(len(idx)).index_add(0, dec, x)
    lp = L - top[dec] - torch.log(z)[dec]
    return v, lp, dec, ti(starts(on))

def merge(ds):
    D = {k: np.concatenate([d[k] for d in ds]) for k in ds[0]}
    D['sc'] = D['sc'].reshape(-1, SC); D['zs'] = starts(D['zn']); D['os'] = starts(D['on']); D['rs'] = starts(D['rn']); D['cs'] = starts(D['cn']); return D

def main():
    end = time.time() + MIN * 60; last = time.time()
    save(f'{DIR}/net.bin')
    while time.time() < end:
        t0 = time.time(); r = st['round'] = st['round'] + 1; cur = f'/dev/shm/net{r % 3}-{r}.bin'; save(cur)
        if not os.path.exists('/dev/shm/vocab.json'): open('/dev/shm/vocab.json', 'w').write(open(f'{DIR}/vocab.json').read())
        foes = [f'{DIR}/{f}' for f in sorted(os.listdir(DIR)) if f.startswith('old')][-12:]
        outs = [f'/dev/shm/p{i}.bin' for i in range(4)]
        res = ask([dict(do='play', w=cur, foe=foes, games=GAMES // 4, seed=r * 10 + i, out=outs[i], eco=ECO, real=REAL) for i in range(4)])
        D = merge([load(a, f) for a, f in zip(res, outs)]); n = len(D['pick']); t1 = time.time(); os.remove(cur)
        adv = D['adv']; sd = adv.std() + 1e-6; adv = (adv - adv.mean()) / sd; logs = []
        for ep in range(2):
            perm = np.random.permutation(n)
            for b in range(0, n - 4000, 8192):
                idx = np.sort(perm[b:b + 8192]); v, lp, dec, os0 = forward(D, idx)
                new = lp[os0 + ti(D['pick'][idx])]; old = tf(D['lp'][idx]); A = tf(adv[idx]); ratio = torch.exp(new - old)
                lpi = -torch.min(ratio * A, ratio.clamp(.8, 1.2) * A).mean()
                target = .5 * tf(D['ret'][idx]).clamp(0, 1) + .5 * tf(D['win'][idx]); lv = F.binary_cross_entropy_with_logits(v, target)
                ent = -(torch.zeros(len(idx)).index_add(0, dec, lp.exp() * lp)).mean()
                loss = lpi + .5 * lv - ENT * ent
                opt.zero_grad(); loss.backward(); torch.nn.utils.clip_grad_norm_(P.values(), 1.); opt.step()
                logs.append((lpi.item(), lv.item(), ent.item(), (old - new).mean().item()))
        m = np.mean(logs, 0); st['games'] += sum(x['games'] for x in res)
        fw, fg = sum(x['wins'] for x in res), sum(x['foeGames'] for x in res)
        print(f"{r} games {st['games']} choices {n} turns {sum(x['turns'] for x in res) / max(1, sum(x['games'] for x in res)):.1f} bad {sum(x['lost'] for x in res)} old {fw}/{fg} | value {m[1]:.4f} spread {-m[2]:.3f} {m[2]:.3f} kl {m[3]:.4f} | play {t1 - t0:.1f}s learn {time.time() - t1:.1f}s", flush=True)
        save(f'{DIR}/net.bin')
        if r % 15 == 0 or r == 3: save(f'{DIR}/old{r:05d}.bin')
        if time.time() - last > float(os.environ.get('EVERY', 240)):
            last = time.time(); net = f'{DIR}/net.bin'; cp = f'{DIR}/chk{r}.bin'; save(cp)
            line = dict(round=r, games=st['games'], habit_eco=arena(cp, 'habit', 240, 1, 'eco'), habit_own=arena(cp, 'habit', 160, 1, 'own')); st['hist'].append(line); os.remove(cp); print('CHECK', json.dumps(line), flush=True)
        json.dump(st, open(f'{DIR}/state.json', 'w'));
    torch.save(opt.state_dict(), f'{DIR}/opt.pt')
if __name__ == '__main__': main(); [a.stdin.close() for a in actors]

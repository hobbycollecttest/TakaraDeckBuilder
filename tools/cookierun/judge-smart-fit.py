import sys,json,glob,time,numpy as np
# Fits Expert's CookieRun judge on tools/cookierun/judge-smart.ts output: judge-smart-fit.py out.json <units> <passes> files... [--ts]   held-out: the last 10% of every file (whole games, as they are written in order)
out,H,EP=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);rng=np.random.default_rng(1);tr=[];te=[]
for f in [x for x in sys.argv[4:] if x!='--ts']:
  a=np.fromfile(f,np.float32).reshape(-1,101);c=int(len(a)*.9);tr.append(a[:c]);te.append(a[c:])
tr=np.vstack(tr);te=np.vstack(te);mu=tr[:,:100].mean(0);sd=tr[:,:100].std(0)+1e-6;sd[sd<1e-4]=1
Z=((tr[:,:100]-mu)/sd);y=tr[:,100];Zt=((te[:,:100]-mu)/sd);yt=te[:,100]
W1=rng.normal(0,.1,(H,100)).astype(np.float32);B1=np.zeros(H,np.float32);W2=rng.normal(0,1/np.sqrt(H),H).astype(np.float32);B2=np.zeros(1,np.float32)
P=[W1,B1,W2,B2];m=[np.zeros_like(p) for p in P];v=[np.zeros_like(p) for p in P];t=0;bs=1024;N=len(y);tot=EP*(N//bs+1)
def ev(Z,y,P):
  p=1/(1+np.exp(-(np.tanh(Z@P[0].T+P[1])@P[2]+P[3])));p=np.clip(p,1e-6,1-1e-6);return -np.mean(y*np.log(p)+(1-y)*np.log(1-p)),np.mean((p>.5)==y)
best=9
for ep in range(EP):
  idx=rng.permutation(N)
  for s in range(0,N,bs):
    j=idx[s:s+bs];x=Z[j];h=np.tanh(x@W1.T+B1);p=1/(1+np.exp(-(h@W2+B2)));d=((p-y[j])/len(j)).astype(np.float32)
    dh=np.outer(d,W2)*(1-h*h);G=[dh.T@x+3e-5*W1,dh.sum(0),h.T@d,np.array([d.sum()],np.float32)];t+=1;lr=.003*(1-t/tot)+1e-5
    for k in range(4):
      m[k]=.9*m[k]+.1*G[k];v[k]=.999*v[k]+.001*G[k]**2;P[k]-=(lr*(m[k]/(1-.9**t))/(np.sqrt(v[k]/(1-.999**t))+1e-8)).astype(np.float32)
  l,a=ev(Zt,yt,P)
  if l<best:best=l;json.dump(dict(mean=mu.tolist(),std=sd.tolist(),w1=W1.tolist(),b1=B1.tolist(),w2=W2.tolist(),b2=float(B2[0])),open(out,'w'))
print(out,'rows',N,'held-out loss %.4f right %.3f best %.4f'%(l,a,best))
if '--ts' in sys.argv:
  J=json.load(open(out));r=lambda a:'['+', '.join('%.5g'%x for x in a)+']'
  open('src/sim/cr/judge-net-expert.ts','w').write("// The weights of Expert's CookieRun position judge (judge() in ai.ts). Written by tools/cookierun/judge-smart-fit.py; do not edit by hand.\n// "+'%d positions; held-out loss %.4f.\n'%(N,best)+'export const JUDGE_NET_EXPERT = {\n  mean: '+r(J['mean'])+',\n  std: '+r(J['std'])+',\n  w1: [\n'+''.join('    '+r(x)+',\n' for x in J['w1'])+'  ],\n  b1: '+r(J['b1'])+',\n  w2: '+r(J['w2'])+',\n  b2: %.5g,\n}\n'%J['b2'])

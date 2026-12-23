import numpy as np,json,sys
from PIL import Image
f,W,H=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]);els=[float(x) for x in sys.argv[4].split(',')];out=sys.argv[5]
C=np.fromfile(f,np.float32).reshape(len(els),H,W,4)
J=json.loads('['+open('lut.json').read()+']');E=[j['el'] for j in J]
D=np.fromfile('lut.bin',np.float16).reshape(16,96,64,4)[...,:3].astype(np.float32)
v=(np.arange(H)+.5)/H;e=v**2*np.pi/2;az=(np.arange(W)+.5)/W*2*np.pi
da=np.abs((az-np.radians(231)+np.pi)%(2*np.pi)-np.pi)
u=(da/np.pi)**(1/1.6)*63;q=(.1+.9*v)*95
rows=[]
for s,el in enumerate(els):
    k=np.interp(-el,[-x for x in E],range(16));a=int(min(k,14));w=k-a
    T=D[a]*(1-w)+D[a+1]*w
    ui=np.clip(u.astype(int),0,62);uf=(u-ui)[None,:,None];qi=np.clip(q.astype(int),0,94);qf=(q-qi)[:,None,None]
    S=(T[qi][:,ui]*(1-uf)+T[qi][:,ui+1]*uf)*(1-qf)+(T[qi+1][:,ui]*(1-uf)+T[qi+1][:,ui+1]*uf)*qf
    S=2**S;L=S*(1-C[s,...,3:])+C[s,...,:3]
    ex=.16/np.exp(np.log(S[: H*2//3].mean(-1)+1e-9).mean());x=L*ex
    x=1-np.exp(-x*1.0);x=np.clip(x,0,1)**(1/2.2)
    rows.append((x[::-1]*255).astype(np.uint8))
im=np.concatenate(rows);im=np.roll(im,W//2-int(231/360*W),1)
Image.fromarray(im).save(out)

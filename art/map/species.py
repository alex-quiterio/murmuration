# second look at the trees: kinds grow in company, pollard willows line the ditches, and every tree stands on the ground that is drawn
import numpy as np
from scipy import ndimage as nd
from PIL import Image
d=np.fromfile('art/bin/trees0.bin',np.float32).reshape(-1,6).copy();n=len(d);g=np.random.default_rng(8);x,y,z,h,k,rot=d.T
def noise(m,seed):
    r=np.random.default_rng(seed).standard_normal((m+3,m+3));f=lambda a,b:nd.map_coordinates(nd.gaussian_filter(r,.8),[(b+9200)/18400*m,(a+9200)/18400*m],order=1);return f
a,b=noise(110,1)(x,z),noise(150,2)(x,z);near=np.maximum(abs(x),abs(z))<2018;big=h>5.45;r=np.hypot(x,z)
# neighbours tell a wood from a hedgerow tree
from scipy.spatial import cKDTree
T=cKDTree(np.c_[x,z][big]);cnt=np.zeros(n);cnt[big]=[len(q)-1 for q in T.query_ball_point(np.c_[x,z][big],22)]
wood=big&(cnt>=5);lone=big&~wood
K=np.zeros(n);u=g.random(n)
K[wood]=np.where(b[wood]>.28,3,np.where(a[wood]>-.05,2,np.where(u[wood]<.75,0,3)))     # alder carr, birch stands, some oak
low=y<6
K[lone]=np.where(low[lone]&(u[lone]<(.72)),1,np.where(u[lone]<.90,0,3));K[~big]=np.where(u[~big]<np.where(near[~big],.80,.35),4,5)
h=np.where(lone&(K==1),g.uniform(5.6,9.2,n),h);h=np.where((K==3)&big,h*1.08,h);h=np.where((K==0)&lone,np.clip(h*1.1,8,16),h)
# a wood is uneven: taller and shorter stands, the odd giant, and sallow scrub filling the gaps between trunks
c2=noise(420,3)(x,z);h=np.where(wood,h*np.clip(1+.55*c2+g.normal(0,.13,n),.55,1.45),h)
W=np.where(wood&near)[0];tw=cKDTree(np.c_[x,z][W]);q=tw.query(np.c_[x,z][W],k=4)[1];add=[]
for c in (1,2,3):
    e=g.random(len(W))<(.62 if c<3 else .35);A,B=W[e],W[q[e,c]];f=g.uniform(.3,.7,len(A));m=np.hypot(x[A]-x[B],z[A]-z[B])<16
    add.append(np.c_[x[A]*f+x[B]*(1-f)+g.normal(0,.9,len(A)),y[A]*f+y[B]*(1-f),z[A]*f+z[B]*(1-f)+g.normal(0,.9,len(A)),g.uniform(2.0,4.9,len(A)),np.where(g.random(len(A))<.5,4,5),g.random(len(A))][m])
add=np.concatenate(add)
# the drawn hills are a polar grid: read the same surface
AN,RN=720,150;R0=2048*.70;Y=np.fromfile('art/bin/far.bin',np.float16).astype(np.float32).reshape(RN,AN)
i=np.clip(np.log(np.maximum(r,R0)/R0)/np.log(19500/R0)*(RN-1),0,RN-1.001);t=(np.arctan2(x,-z)/(2*np.pi)%1)*AN;i0=i.astype(int);t0=t.astype(int)%AN;fi,ft=i-i0,t%1;t1=(t0+1)%AN
G=(Y[i0,t0]*(1-ft)+Y[i0,t1]*ft)*(1-fi)+(Y[i0+1,t0]*(1-ft)+Y[i0+1,t1]*ft)*fi
print('floating before (95th, max):',np.percentile((y-G)[~near],[95,100]).round(1));y=np.where(near,y,np.where(G<.4,.05,G-.25))
bare=(np.hypot(x-5586,z-712)<900)&(y>38)&(g.random(n)<.95)   # the Tor is sheep-cropped grass
o=np.concatenate([np.c_[x,y,z,h,K,rot][~bare],add]).astype(np.float32);o.tofile('art/bin/trees.bin');print(n,'->',len(o),np.bincount(o[:,4].astype(int)))

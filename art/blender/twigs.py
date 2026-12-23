# the same trees as real wood: every limb and twig as a tapered stick, for the few trees nearest the camera (usage: twigs.py kind...)
import sys,numpy as np
src=open('art/blender/trees2.py').read().split('def mesh(')[0].replace('import bpy,','import ').replace('from mathutils import Vector','')
KS=[int(a) for a in sys.argv[1:]];exec(src)
def dp(P,R,tol,fix=()):          # Douglas-Peucker: drop the joints that nobody would miss
    f=[0,*fix,len(P)-1];keep=list(f);st=list(zip(f[:-1],f[1:]))
    while st:
        a,b=st.pop()
        if b-a<2:continue
        d=P[b]-P[a];L=np.linalg.norm(d)+1e-12;w=P[a+1:b]-P[a];t=np.clip(w@d/L/L,0,1);e=np.linalg.norm(w-t[:,None]*d,axis=1);i=int(e.argmax())
        if e[i]>tol+R[a+1+i]*.25:keep.append(a+1+i);st+=[(a,a+1+i),(a+1+i,b)]
    return sorted(keep)
for k in KS:
    seg=grow(k,41+k*7);A=np.array([s[0] for s in seg]);B=np.array([s[1] for s in seg]);ra=np.array([s[2] for s in seg]);rb=np.array([s[3] for s in seg]);h=max(B[:,2].max(),1e-3);A,B=A/h,B/h;ra=np.maximum(ra/h,.00055);rb=np.maximum(rb/h,.00042);kind=np.array([s[4] for s in seg])
    key=lambda p:tuple(np.round(p,7));out={}
    for i in range(len(A)):out.setdefault(key(A[i]),[]).append(i)
    into={key(b):i for i,b in enumerate(B)};nxt=np.full(len(A),-1)
    for i in range(len(A)):
        c=[j for j in out.get(key(B[i]),[]) if kind[j]==kind[i]]
        if c:nxt[i]=max(c,key=lambda j:ra[j]*10+float((B[j]-A[j])@(B[i]-A[i])))
    used=np.zeros(len(A),bool);isn=np.zeros(len(A),bool);isn[nxt[nxt>=0]]=True;S=[]
    for i in list(np.where(~isn)[0])+list(range(len(A))):
        if used[i]:continue
        P=[A[i]];R=[ra[i]];j=i;fx=[]
        while j>=0 and not used[j]:used[j]=True;P.append(B[j]);R.append(rb[j]);(fx.append(len(P)-1) if len(out.get(key(B[j]),[]))>1 and nxt[j]>=0 and not used[nxt[j]] else 0);j=nxt[j]
        P=np.array(P);R=np.array(R);q=dp(P,R,.0020,fx)
        for a,b in zip(q[:-1],q[1:]):S.append((*P[a],*P[b],R[a],R[b],kind[i]))
    S=np.array(S);A,B,ra,rb,kd=S[:,:3],S[:,3:6],S[:,6],S[:,7],S[:,8]
    M=(A+B)/2;L=np.linalg.norm(B-A,axis=1)*(ra+rb);T=cKDTree(M);occ=np.array([L[q].sum() for q in T.query_ball_point(M+np.array([0,0,.10]),.17)]);occ=occ/(np.percentile(occ,90)+1e-9);ao=np.exp(-1.25*occ)
    q=lambda v:np.round(np.clip(v,-1.5,1.5)/1.5*32767).astype(np.int16)
    o=np.zeros((len(S),10),np.int16);o[:,:3]=q(A);o[:,3:6]=q(B);o[:,6]=np.clip(ra/.08,0,1)*32767;o[:,7]=np.clip(rb/.08,0,1)*32767;o[:,8]=np.round(ao*63)*520;o[:,9]=(kd==0)*32767
    o=o[np.argsort(-(ra+rb))];o.tofile(f'art/bin/twig{k}.bin');print(k,len(seg),'->',len(S),'median light',np.median(ao).round(2))

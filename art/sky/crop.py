# perspective crops of the finished sky, with the real tables, to judge it the way a camera would
import numpy as np,json,sys
from PIL import Image
W,H=6144,1536;els=[4,1.5,-.75,-2.75,-5];C=np.memmap('clouds.bin',np.float32,'r',shape=(5,H,W,4))
J=json.loads('['+open('lut.json').read()+']');E=[j['el'] for j in J];D=np.fromfile('lut.bin',np.float16).reshape(16,96,64,4)[...,:3].astype(np.float32)
def crop(s,az,pitch,fov,w,h):
    el=els[s];f=.5/np.tan(np.radians(fov/2));x=(np.arange(w)+.5)/w-.5;y=(.5-(np.arange(h)+.5)/h)*h/w;X,Y=np.meshgrid(x,y);p=np.radians(pitch);d=np.stack([X,Y*np.cos(p)+f*np.sin(p),f*np.cos(p)-Y*np.sin(p)],-1);d/=np.linalg.norm(d,axis=-1,keepdims=True)
    a=(np.arctan2(d[...,0],d[...,2])+np.radians(az))%(2*np.pi);e=np.arcsin(d[...,1]);da=np.abs((a-np.radians(231)+np.pi)%(2*np.pi)-np.pi)
    k=np.interp(-el,[-q for q in E],range(16));i=int(min(k,14));T=D[i]*(1-(k-i))+D[i+1]*(k-i);v=np.sqrt(np.clip(e,0,None)/(np.pi/2));u=(da/np.pi)**(1/1.6)*63;q=(.1+.9*v)*95
    ui=np.clip(u.astype(int),0,62);uf=(u-ui)[...,None];qi=np.clip(q.astype(int),0,94);qf=(q-qi)[...,None];S=2**((T[qi,ui]*(1-uf)+T[qi,ui+1]*uf)*(1-qf)+(T[qi+1,ui]*(1-uf)+T[qi+1,ui+1]*uf)*qf)
    cx=a/(2*np.pi)*W-.5;cy=v*H-.5;x0=np.floor(cx).astype(int);y0=np.clip(np.floor(cy).astype(int),0,H-2);fx=(cx-x0)[...,None];fy=np.clip(cy-y0,0,1)[...,None];g=lambda yy,xx:C[s][yy,xx%W]
    c=(g(y0,x0)*(1-fx)+g(y0,x0+1)*fx)*(1-fy)+(g(y0+1,x0)*(1-fx)+g(y0+1,x0+1)*fx)*fy;L=S*(1-c[...,3:])+c[...,:3];ex=.20/np.exp(np.log(S[e>.05].mean(-1)+1e-9).mean());x=1-np.exp(-L*ex*1.1);x=np.where((e<0)[...,None],0.02,x)
    return (np.clip(x,0,1)**(1/2.2)*255).astype(np.uint8)
r1=np.concatenate([crop(1,215,17,70,900,506),crop(2,250,17,70,900,506)],1);r2=np.concatenate([crop(3,225,17,70,900,506),crop(2,95,17,70,900,506)],1)
Image.fromarray(np.concatenate([r1,r2])).save('sky2.png')

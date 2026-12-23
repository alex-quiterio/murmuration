import numpy as np
from PIL import Image
q=np.load('art/blender/reed_tuft.npy').astype(np.float32);H,W,_=q.shape;a=np.clip(q[...,3:],0,1);c=np.clip(q[...,:3],0,1)**.5
# fill the gaps with colour from the stems beside them, so shrinking never darkens an edge
P=[(c*a,a)]
while min(P[-1][0].shape[:2])>1:
    x,y=P[-1];h,w=x.shape[0]//2*2,x.shape[1]//2*2;f=lambda z:(z[0:h:2,0:w:2]+z[1:h:2,0:w:2]+z[0:h:2,1:w:2]+z[1:h:2,1:w:2])/4;P.append((f(x),f(y)))
o=P[-1][0]/np.maximum(P[-1][1],1e-4)
for x,y in P[-2::-1]:
    u=np.repeat(np.repeat(o,2,0),2,1);u=np.pad(u,((0,x.shape[0]-u.shape[0]),(0,x.shape[1]-u.shape[1]),(0,0)),'edge') if u.shape[:2]!=x.shape[:2] else u;o=np.where(y>1e-3,x/np.maximum(y,1e-3)*np.minimum(y*4,1)+u*(1-np.minimum(y*4,1)),u)
im=Image.fromarray((np.concatenate([np.clip(o,0,1),a],2)*255+.5).astype(np.uint8),'RGBA');im.save('web/data/reedtuft.webp',quality=86,alpha_quality=90,method=5,exact=True)
b=Image.new('RGBA',im.size,(120,140,170,255));b.alpha_composite(im);b.convert('RGB').save('art/out/tuft.jpg',quality=90);print(im.size,a.mean())

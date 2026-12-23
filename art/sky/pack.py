import numpy as np,json,sys
from PIL import Image
W,H=6144,1536;els=[4,1.5,-.75,-2.75,-5];C=np.memmap('clouds.bin',np.float32,'r',shape=(5,H,W,4));out='web/data/'
sc=[]
a=np.mean([C[s,::1,:,3] for s in(1,2)],0)
Image.fromarray((np.clip(a,0,1)[::-1]*255+.5).astype(np.uint8)).save(out+'cloudA.webp',quality=92,method=4)
for s in range(5):
    x=C[s,...,:3];m=float(np.quantile(x[::4,::4].max(-1),.9985));sc.append(m)
    y=np.clip(x/m,0,1)**(1/2.5);Image.fromarray((y[::-1]*255+np.random.default_rng(1).random(y.shape[:2])[...,None]).clip(0,255).astype(np.uint8)).save(out+f'cloud{s}.webp',quality=86,method=4)
J=json.loads('['+open('lut.json').read()+']');json.dump(dict(cloudEl=els,cloudScale=sc,suns=J),open(out+'sky.json','w'));open(out+'sky.lut','wb').write(open('lut.bin','rb').read());print(sc)

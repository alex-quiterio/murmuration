import numpy as np,json,os
from PIL import Image
from concurrent.futures import ThreadPoolExecutor
out='web/data/'
def one(k):
    t=np.load(f'art/blender/tree{k}.npy').astype(np.float32);a=np.clip(t[...,3],0,1);c=np.sqrt(np.clip(t[...,:3],0,1))
    im=np.concatenate([c,a[...,None]],-1);Image.fromarray((im*255+.5).astype(np.uint8),'RGBA').save(out+f'tree{k}.webp',quality=84,alpha_quality=90,method=4,exact=True)
def reed(m):
    p=f'art/blender/reed_{m}.npy'
    if os.path.exists(p):
        t=np.load(p).astype(np.float32);c=np.sqrt(np.clip(t[...,:3],0,1));a=np.clip(t[...,3:],0,1)
    else:   # stand-in until the render is done
        g=np.random.default_rng(1).random((512,512,1)).astype(np.float32);c=np.repeat(.3+.5*g,3,-1);a=np.ones_like(g)
    if m=='top':Image.fromarray((c*255+.5).astype(np.uint8)).save(out+'reedtop.webp',quality=90,method=4)
    else:Image.fromarray((np.concatenate([c,a],-1)*255+.5).astype(np.uint8),'RGBA').save(out+'reedside.webp',quality=88,alpha_quality=95,method=4,exact=True)
with ThreadPoolExecutor(4) as e:list(e.map(one,range(6)));None
j=json.load(open(out+'sky.json'));j['half']=[.54,.54,.54,.54,.626,.726];json.dump(j,open(out+'sky.json','w'))

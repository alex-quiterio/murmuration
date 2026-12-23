# real Ham Wall: map polygons + elevation -> masks, tree positions, far terrain
import json,math,sys,numpy as np
sys.path.insert(0,'art/map')
import osm
from PIL import Image,ImageDraw
from scipy import ndimage as nd
LAT0,LON0=51.1509,-2.7787
osm.LAT,osm.LON=LAT0,LON0;osm.kx=111320*math.cos(math.radians(LAT0));kx,kz=osm.kx,osm.kz
osm.nodes.clear();osm.ways.clear();osm.rels.clear()
for k in 'abcd':
    for e in json.load(open(f'art/map/osm/osm{k}.json'))['elements']:
        if e['type']=='node':osm.nodes[e['id']]=((e['lon']-LON0)*kx,-(e['lat']-LAT0)*kz)
        elif e['type']=='way':osm.ways[e['id']]=e
        else:osm.rels[e['id']]=e
A,L=osm.load()
rng=np.random.default_rng(4)
R=2048;SS=2;N=4096   # 1 m working grid, supersampled x2
S=N*SS;s=S/(2*R)
def T(P):return [((x+R)*s,(z+R)*s) for x,z in P]
def ras(kinds):
    im=Image.new('L',(S,S),0);d=ImageDraw.Draw(im)
    for k,o,i in A:
        if k in kinds:
            for P in o:
                if len(P)>2:d.polygon(T(P),fill=255)
            for P in i:
                if len(P)>2:d.polygon(T(P),fill=0)
    return im
def lines(im,W):
    d=ImageDraw.Draw(im)
    for k,P in L:
        if k in W:
            w=max(1,int(W[k]*s));q=T(P);d.line(q,fill=255,width=w,joint='curve')
            for x,y in q:d.ellipse([x-w/2,y-w/2,x+w/2,y+w/2],fill=255)
    return im
wat=ras(('water',));lines(wat,dict(drain=7,ditch=3.0,river=14,stream=4,canal=14))
reed=ras(('reed',));wood=ras(('wood',));marsh=ras(('marsh','mud'));grass=ras(('grass','resid'))
road=lines(Image.new('L',(S,S),0),{'hw_unclassified':5,'hw_secondary':7,'hw_residential':5,'hw_track':3,'hw_service':3,'hw_footway':1.8,'hw_path':1.6,'hw_cycleway':2.6,'hw_tertiary':6})
bld=ras(('building',))
dn=lambda im:np.asarray(im.resize((N,N),Image.BOX)).astype(np.float32)/255
wat,reed,wood,marsh,grass,road,bld=[dn(i) for i in(wat,reed,wood,marsh,grass,road,bld)]
# organic shorelines: nudge the straight map edges by a metre or two
def noise(n,sig,seed):
    r=np.random.default_rng(seed);k=max(2,int(n/sig));g=r.standard_normal((k+3,k+3)).astype(np.float32);return nd.zoom(g,n/k,order=3)[:n,:n]
wx=noise(N,14,1)*1.3+noise(N,45,2)*1.7;wy=noise(N,14,3)*1.3+noise(N,45,4)*1.7
yy,xx=np.mgrid[0:N,0:N].astype(np.float32)
warp=lambda a:nd.map_coordinates(a,[yy+wy,xx+wx],order=1,mode='nearest')
wat,reed,wood,marsh=map(warp,(wat,reed,wood,marsh))
# reeds fringe the pools; pools hold small reed islets
def sdf(m):return nd.distance_transform_edt(m>.5)-nd.distance_transform_edt(m<=.5)   # + inside
sw=sdf(wat)
isl=(noise(N,13,5)+.9*noise(N,34,6)>2.25)&(sw>3)&(sw<26);wat=np.where(isl,0,wat);reed=np.where(isl,1,reed)
sw=sdf(wat);reed=np.where((sw<=0)&(sw>-(3.0+1.5*noise(N,30,7)))&(road<.3)&(grass<.5),1,reed);reed=np.where(wat>.5,0,reed);reed=np.where(road>.35,0,reed)
def tidy(m,least,hole):   # drop crumbs and pinholes that are only an accident of the grid
    l,n=nd.label(m>.5);a=np.bincount(l.ravel(),minlength=n+1);k=a>=least;k[0]=False;m=k[l];l,n=nd.label(~m);a=np.bincount(l.ravel(),minlength=n+1);k=a>=hole;k[0]=False;return ~(k[l])
reed=tidy(reed,55,40).astype(np.float32)
soft=lambda d,q:nd.gaussian_filter(np.clip(d,-20,20).astype(np.float32),q)   # round the corners
sr=soft(sdf(reed),1.5);sw=soft(sw,1.3);so=sdf(wood);sp=sdf(road);sm=sdf(marsh)
enc=lambda d,m:np.clip(128+d*127/m,0,255)
O=2048
rs=lambda a:np.asarray(Image.fromarray(a.astype(np.float32)).resize((O,O),Image.BOX))
M1=np.stack([rs(enc(sw,14)),rs(enc(sr,14)),rs(enc(so,14))],-1).round().astype(np.uint8)
M2=np.stack([rs(enc(sp,14)),rs(enc(sm,14)),rs(255*np.clip(grass,0,1))],-1).round().astype(np.uint8)
out='web/data/'
Image.fromarray(M1).save(out+'mask1.png');Image.fromarray(M2).save(out+'mask2.png')
# --- trees
tr=[]
def H20():return np.load('art/map/out/h20.npy')
H=H20();HR=20000;dx=(osm.LON-(-2.7880))*kx;dz=-(LAT0-51.1545)*kz   # height map was centred a little elsewhere
def hgt(x,z):return nd.map_coordinates(H,[(np.asarray(z)+dz+HR)/(2*HR)*2047,(np.asarray(x)+dx+HR)/(2*HR)*2047],order=1,mode='nearest')
base=float(np.median(hgt(rng.uniform(-900,900,4000),rng.uniform(-900,900,4000))));print('ground level',base)
at=lambda a,x,z:a[np.clip((np.asarray(z)+R).astype(int),0,N-1),np.clip((np.asarray(x)+R).astype(int),0,N-1)]
def poisson(cx,cz,r):   # greedy thinning on a grid
    g={};keep=[]
    for i,(x,z,q) in enumerate(zip(cx,cz,r)):
        a,b=int(x//9),int(z//9);ok=True
        for u in range(a-1,a+2):
            for v in range(b-1,b+2):
                for j in g.get((u,v),()):
                    if (cx[j]-x)**2+(cz[j]-z)**2<(q*.5+r[j]*.5)**2:ok=False;break
                if not ok:break
            if not ok:break
        if ok:g.setdefault((a,b),[]).append(i);keep.append(i)
    return np.array(keep)
cx,cz=rng.uniform(-R,R,260000),rng.uniform(-R,R,260000);q=at(so,cx,cz);ok=(q>.5)&(at(sw,cx,cz)<-1)&(at(sp,cx,cz)<-1);cx,cz,q=cx[ok],cz[ok],q[ok]
r=np.where(q<9,4.2,7.2)*rng.uniform(.8,1.25,len(q));k=poisson(cx,cz,r)
for x,z,e in zip(cx[k],cz[k],q[k]):
    small=e<4 and rng.random()<.55
    tr.append((x,z,(rng.uniform(3.2,5.5) if small else rng.uniform(8,14.5)),rng.integers(4,6) if small else rng.integers(0,4)))
nw=len(tr)
for k_,P in L:   # hedges and tree rows
    if k_!='hedge':continue
    for (a,b),(c,d) in zip(P[:-1],P[1:]):
        l=math.hypot(c-a,d-b)
        for t in np.arange(0,l,2.6):tr.append((a+(c-a)*t/l+rng.normal(0,.5),b+(d-b)*t/l+rng.normal(0,.5),rng.uniform(2.4,4.2) if rng.random()<.9 else rng.uniform(7,11),rng.integers(4,6)))
# scattered willows along ditches and banks
cx,cz=rng.uniform(-R,R,60000),rng.uniform(-R,R,60000);q=at(sw,cx,cz);ok=(q<-1.5)&(q>-7)&(at(sr,cx,cz)<0)&(at(sp,cx,cz)<-1.5)&(at(bld,cx,cz)<.1);cx,cz=cx[ok],cz[ok];n=nd.map_coordinates(noise(256,14,9),[(cz+R)/(2*R)*255,(cx+R)/(2*R)*255],order=1);ok=n>.55;cx,cz=cx[ok][:2600],cz[ok][:2600];k=poisson(cx,cz,np.full(len(cx),6.))
for x,z in zip(cx[k],cz[k]):tr.append((x,z,rng.uniform(3,5) if rng.random()<.6 else rng.uniform(6,11),rng.integers(0,6)))
# willow and birch scrub creeping into the reed itself: what gives a real bed its scale
r2=np.random.default_rng(77);cx,cz=r2.uniform(-R,R,150000),r2.uniform(-R,R,150000);q=at(sr,cx,cz);n=nd.map_coordinates(noise(256,9,21),[(cz+R)/(2*R)*255,(cx+R)/(2*R)*255],order=1);ok=(q>.8)&(at(sp,cx,cz)<-2)&(r2.random(len(cx))<np.clip((n-.35)*.35,.010,.6)*np.clip(1.5-q/12,.35,1.4))
cx,cz=cx[ok],cz[ok];k=poisson(cx,cz,np.full(len(cx),3.2));print('scrub',len(k))
for x,z in zip(cx[k],cz[k]):
    u=r2.random();tr.append((x,z,r2.uniform(2.3,3.6) if u<.72 else r2.uniform(3.6,5.4) if u<.95 else r2.uniform(5.5,8.5),r2.integers(4,6) if u<.95 else r2.integers(0,4)))
nn=len(tr)
# far country: Voronoi fields, hedged edges, copses on the slopes; reaches 9 km
F=9000;fn=2300;fx,fz=rng.uniform(-F,F,fn)*1.0,rng.uniform(-F,F,fn)*1.0
from scipy.spatial import cKDTree
tree=cKDTree(np.c_[fx,fz]);
cx,cz=rng.uniform(-F,F,1500000),rng.uniform(-F,F,1500000);rad=np.hypot(cx,cz);ok=(np.maximum(abs(cx),abs(cz))>R-30)&(rad<F);cx,cz,rad=cx[ok],cz[ok],rad[ok]
d,ii=tree.query(np.c_[cx,cz],k=2);edge=(d[:,1]-d[:,0]);hh=hgt(cx,cz)-base;pair=(ii.min(1)*7919+ii.max(1)*104729)%997/997.
hed=(edge<5.5)&(pair<.62);wd=nd.map_coordinates(noise(512,16,11),[(cz+F)/(2*F)*511,(cx+F)/(2*F)*511],order=1);cop=(wd>1.45)&(rng.random(len(cx))<.5*np.clip(hh/60,.12,1));ok=(hed&(rng.random(len(cx))<.75))|cop
cx,cz,rad,hh,cop=cx[ok],cz[ok],rad[ok],hh[ok],cop[ok];keep=rng.random(len(cx))<np.clip(1.25-rad/F*.9,.2,1);cx,cz,hh,cop=[a[keep] for a in(cx,cz,hh,cop)];print('far trees',len(cx))
far=np.c_[cx,cz,np.where(cop,rng.uniform(8,15,len(cx)),np.where(rng.random(len(cx))<.22,rng.uniform(8,14,len(cx)),rng.uniform(2.6,5,len(cx)))),np.where(cop,rng.integers(0,4,len(cx)),rng.integers(0,6,len(cx)))]
tr=np.array(tr);alltr=np.concatenate([tr,far]);y=np.where(np.maximum(abs(alltr[:,0]),abs(alltr[:,1]))<R-30,0.25,np.maximum(hgt(alltr[:,0],alltr[:,1])-base,0))
out16=np.c_[alltr[:,0],y,alltr[:,1],alltr[:,2],alltr[:,3],rng.random(len(alltr))].astype(np.float32)
out16.tofile('art/bin/trees.bin');print('trees wood',nw,'near',nn,'total',len(out16),out16.nbytes)
# far terrain: polar grid with real heights
AN,RN=720,150;ra=R*.70*(19500/(R*.70))**(np.arange(RN)/(RN-1));an=np.arange(AN)/AN*2*np.pi
X=ra[:,None]*np.sin(an);Z=-ra[:,None]*np.cos(an);Y=hgt(X,Z)-base;f=np.clip((np.maximum(abs(X),abs(Z))-R*.9)/900,0,1);Y=np.maximum(Y,0)*f*f*(3-2*f)
np.r_[Y.astype(np.float16).ravel()].tofile('art/bin/far.bin')
# far ground tint: field pattern 4096 px over 18 km
M=2048;c=(np.arange(M)+.5)/M*2*F-F;gx,gz=np.meshgrid(c,c);d,ii=tree.query(np.c_[gx.ravel(),gz.ravel()],k=2);e=(d[:,1]-d[:,0]).reshape(M,M);fid=ii[:,0].reshape(M,M);pr=((ii.min(1)*7919+ii.max(1)*104729)%997/997.).reshape(M,M)
tone=rng.random(fn)[fid];kind=rng.random(fn)[fid];hh=hgt(gx,gz)-base
T3=np.stack([tone*255,np.clip((kind<.16)*200+np.clip((9-e)/9,0,1)*55,0,255),np.where((e<4.5)&(pr>.62)&(hh<6),255,0)],-1)
Image.fromarray(T3.astype(np.uint8)).save(out+'fields.png')
tor=((-2.6987-LON0)*kx,-(51.1445-LAT0)*kz);print('tor',tor,'height',float(hgt([tor[0]],[tor[1]])[0]-base))
im=np.stack([M1[...,0],M1[...,1],M1[...,2]],-1);Image.fromarray(im).resize((900,900)).save('art/out/mask.png')

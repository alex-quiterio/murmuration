# real country around the other places: elevation tiles -> polar grids like far.bin, turned so that the sunset falls where our sky has it (231 degrees)
import math,io,sys,requests,numpy as np,concurrent.futures as cf
from PIL import Image
from scipy.ndimage import map_coordinates,gaussian_filter
P={'flats':(52.870,.4350,230,20000,11),'desert':(-23.6001,132.5419,244,20000,11),'savanna':(-3.0739,38.212,246.5,20000,11)}
AN,RN,R0=720,150,2048*.70;S=requests.Session()
def tiles(LAT,LON,R,Z):
    n=2**Z;tx=lambda lon:(lon+180)/360*n;ty=lambda lat:(1-math.asinh(math.tan(math.radians(lat)))/math.pi)/2*n
    dl=R/111320;dk=R/(111320*math.cos(math.radians(LAT)));x0,x1=int(tx(LON-dk)),int(tx(LON+dk));y0,y1=int(ty(LAT+dl)),int(ty(LAT-dl))
    def g(p):
        b=S.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{p[0]}/{p[1]}.png',timeout=20).content;a=np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(np.float32);return p,a[...,0]*256+a[...,1]+a[...,2]/256-32768
    M=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256),np.float32)
    with cf.ThreadPoolExecutor(6) as ex:
        for (x,y),a in ex.map(g,[(x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]):M[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=a
    return M,x0,y0,n
for name in sys.argv[1:] or P:
    LAT,LON,az,R,Z=P[name];M,x0,y0,n=tiles(LAT,LON,R*1.02,Z);r=R0*(19500/R0)**(np.arange(RN)/(RN-1));t=(np.arange(AN)/AN*360+(az-231))*math.pi/180
    X=r[:,None]*np.sin(t);Y=r[:,None]*np.cos(t)
    def at(X,Y):
        lon=LON+X/(111320*math.cos(math.radians(LAT)));lat=LAT+Y/111320;return map_coordinates(M,[((1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2*n-y0)*256-.5,((lon+180)/360*n-x0)*256-.5],order=1)
    H=at(X,Y);base=np.median(at(*np.meshgrid(np.linspace(-700,700,30),np.linspace(-700,700,30))));H=H-base
    if name=='flats':H=np.where(at(X,Y)<2.2,0,np.maximum(at(X,Y)-1.5,0))
    else:
        k=np.clip((r-R0)/1500,0,1);k=(k*k*(3-2*k))[:,None];H=np.where(H>0,H,H*.35)*k   # the plain is level where you fly
    H.astype(np.float16).tofile(f'art/bin/far-{name}.bin');print(name,'base',round(float(base),1),'range',H.min().round(),H.max().round())
    im=(np.clip(H/max(H.max(),1),0,1)*255).astype(np.uint8);Image.fromarray(im).save(f'art/map/out/far-{name}.png')
    ang=np.degrees(np.arctan2(H,r[:,None])).max(0);print(' skyline deg by world bearing/30:',[round(float(ang[i*60:(i+1)*60].max()),1) for i in range(12)])

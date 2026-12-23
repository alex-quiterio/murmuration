# real elevation around Ham Wall (terrarium tiles) -> local metres heightmap
import math,io,requests,numpy as np,concurrent.futures as cf
from PIL import Image
from scipy.ndimage import map_coordinates
LAT,LON=51.1545,-2.7880
Z=12;n=2**Z
def tx(lon):return (lon+180)/360*n
def ty(lat):
    r=math.radians(lat);return (1-math.asinh(math.tan(r))/math.pi)/2*n
R=20000
dlat=R/111320;dlon=R/(111320*math.cos(math.radians(LAT)))
x0,x1=int(tx(LON-dlon)),int(tx(LON+dlon));y0,y1=int(ty(LAT+dlat)),int(ty(LAT-dlat))
S=requests.Session()
def g(p):
    x,y=p
    b=S.get(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png',timeout=20).content
    a=np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(np.float32)
    return p,a[...,0]*256+a[...,1]+a[...,2]/256-32768
T=[(x,y) for x in range(x0,x1+1) for y in range(y0,y1+1)]
M=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256),np.float32)
with cf.ThreadPoolExecutor(6) as ex:
    for (x,y),a in ex.map(g,T): M[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=a
# local grid: x east, z south (so -z = north), N px
N=2048;c=np.linspace(-R,R,N)
X,Zs=np.meshgrid(c,c)
lon=LON+X/(111320*math.cos(math.radians(LAT)));lat=LAT-Zs/111320
px=((lon+180)/360*n-x0)*256-.5
py=((1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2*n-y0)*256-.5
H=map_coordinates(M,[py,px],order=1)
np.save('art/map/out/h20.npy',H.astype(np.float32))
print(len(T),H.min(),H.max(),'centre',H[N//2,N//2])
tor=((-2.6987-LON)*111320*math.cos(math.radians(LAT)),-(51.1445-LAT)*111320);print('tor at',tor,math.hypot(*tor))
i=int((tor[1]+R)/(2*R)*N);j=int((tor[0]+R)/(2*R)*N);print('tor h',H[i-12:i+12,j-12:j+12].max())
Image.fromarray(np.clip(H/250*255,0,255).astype(np.uint8)).resize((700,700)).save('art/map/out/h.png')

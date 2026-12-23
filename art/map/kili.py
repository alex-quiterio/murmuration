# Kilimanjaro as it stands on the horizon from the Ngulia Hills, about 95 km away: the highest angle along every bearing
import sys,math,numpy as np
sys.argv=['x','none'];exec(open('art/map/ranges.py').read().split("for name in sys.argv")[0])
LAT,LON=-3.0739,38.212;KLA,KLO=-3.0674,37.3556;M,x0,y0,n=tiles(KLA,KLO,42000,10);eye=950
def at(lat,lon):return map_coordinates(M,[((1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2*n-y0)*256-.5,((lon+180)/360*n-x0)*256-.5],order=1,mode='nearest')
c=math.cos(math.radians(LAT));bk=math.degrees(math.atan2((KLO-LON)*c,(KLA-LAT)))%360;B=np.linspace(bk-20,bk+20,640);D=np.arange(58000,132000,110.);X=D[:,None]*np.sin(np.radians(B));Y=D[:,None]*np.cos(np.radians(B))
h=at(LAT+Y/111320,LON+X/(111320*c));el=np.degrees(np.arctan2(h-eye-D[:,None]**2/14866000,D[:,None]));e=el.max(0);print('bearing',bk,'peak el',e.max(),'at',B[e.argmax()],'dist',D[el[:,e.argmax()].argmax()]);print(e[::32].round(2))
e.astype(np.float32).tofile('art/bin/kili.bin');print('world bearing of centre',bk-246.5+231)

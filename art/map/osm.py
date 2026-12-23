import json,math,numpy as np
from PIL import Image,ImageDraw
LAT,LON=51.1545,-2.7880
kx=111320*math.cos(math.radians(LAT));kz=111320
nodes={};ways={};rels={}
for k in 'ab':
    for e in json.load(open(f'art/map/osm/osm{k}.json'))['elements']:
        if e['type']=='node':nodes[e['id']]=((e['lon']-LON)*kx,-(e['lat']-LAT)*kz)
        elif e['type']=='way':ways[e['id']]=e
        else:rels[e['id']]=e
def pts(w):return [nodes[i] for i in w['nodes'] if i in nodes]
def load():
    A=[];L=[]   # areas (class, outer rings, inner rings), lines
    def cls(t):
        n=t.get('natural');
        if n=='water' or t.get('waterway')=='riverbank':return 'water'
        if n=='wetland':return {'reedbed':'reed','marsh':'marsh','swamp':'wood','bog':'marsh','mud':'mud'}.get(t.get('wetland'),'marsh')
        if n in('wood','scrub') or t.get('landuse')=='forest':return 'wood'
        if t.get('building'):return 'building'
        if t.get('landuse') in('grass','meadow'):return 'grass'
        if t.get('landuse')=='residential':return 'resid'
    for r in rels.values():
        c=cls(r.get('tags',{}))
        if not c or r['tags'].get('type')!='multipolygon':continue
        def rings(role):
            segs=[pts(ways[m['ref']]) for m in r['members'] if m['type']=='way' and m['role']==role and m['ref'] in ways]
            segs=[s for s in segs if len(s)>1];out=[]
            while segs:
                cur=segs.pop(0);ch=True
                while ch and cur[0]!=cur[-1]:
                    ch=False
                    for i,s in enumerate(segs):
                        if s[0]==cur[-1]:cur=cur+s[1:]
                        elif s[-1]==cur[-1]:cur=cur+s[::-1][1:]
                        else:continue
                        segs.pop(i);ch=True;break
                out.append(cur)
            return out
        A.append((c,rings('outer'),rings('inner')))
    for w in ways.values():
        t=w.get('tags',{});p=pts(w)
        if len(p)<2:continue
        c=cls(t)
        if c and len(p)>3 and w['nodes'][0]==w['nodes'][-1]:A.append((c,[p],[]));continue
        if 'waterway' in t:L.append((t['waterway'],p))
        elif 'highway' in t:L.append(('hw_'+t['highway'],p))
        elif t.get('barrier') in('hedge',) or t.get('natural')=='tree_row':L.append(('hedge',p))
    return A,L
if __name__=='__main__':
    A,L=load();R=1700;N=1100;s=N/(2*R)
    im=Image.new('RGB',(N,N),(120,130,90));d=ImageDraw.Draw(im);T=lambda P:[((x+R)*s,(z+R)*s) for x,z in P]
    col=dict(water=(60,110,200),reed=(200,170,110),marsh=(150,150,100),wood=(40,80,40),mud=(110,90,70),grass=(140,180,90),building=(200,60,60),resid=(170,150,150))
    for c in('resid','grass','marsh','mud','reed','wood','water','building'):
        for k,o,i in A:
            if k!=c:continue
            for P in o:
                if len(P)>2:d.polygon(T(P),fill=col[c])
            for P in i:
                if len(P)>2:d.polygon(T(P),fill=(120,130,90))
    for k,P in L:
        if k in('drain','ditch','river','stream','canal'):d.line(T(P),fill=(40,90,220),width=3 if k!='ditch' else 1)
        elif k.startswith('hw'):d.line(T(P),fill=(240,240,240),width=1)
        else:d.line(T(P),fill=(0,60,0),width=2)
    d.ellipse([N/2-4,N/2-4,N/2+4,N/2+4],fill=(255,0,0));im.save('art/map/out/map.png')
    print({c:sum(k==c for k,_,_ in A) for c in col})

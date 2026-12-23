# A starling, built in Blender: lofted body, jointed wings made of separate feathers, fanned tail.
# Writes three levels of detail for the simulator and renders a check picture with Cycles.
# axes in the simulator: x right, y up, z forward (metres). Blender: x right, y forward, z up.
import bpy,bmesh,math,sys,json,numpy as np
from mathutils import Vector,Matrix
OUT='web/data/'
rng=np.random.default_rng(3)
def cat(p,t):   # Catmull-Rom through rows of p at t in 0..1
    p=np.asarray(p,float);n=len(p)-1;x=np.clip(t,0,1)*n;i=min(int(x),n-1);f=x-i
    a,b,c,d=p[max(i-1,0)],p[i],p[i+1],p[min(i+2,n)]
    return .5*((2*b)+(-a+c)*f+(2*a-5*b+4*c-d)*f*f+(-a+3*b-3*c+d)*f**3)
# z, half width, half height, centre y, belly fullness  (nose to rump), millimetres
BODY=[(79,.6,.6,2.2,1),(77.5,5.0,5.0,2.8,1),(73,9.0,9.2,3.9,1),(66,11.9,11.6,4.7,1),(57,13.2,12.6,4.8,1),(48,14.2,13.6,3.9,1),(37,17.2,16.0,2.2,1.0),(24,20.4,18.2,.6,1.02),(9,21.4,18.6,-.4,1.03),(-6,19.8,17.0,-.4,1.02),(-20,15.8,13.4,.6,1.0),(-32,10.8,9.2,2.0,1),(-42,7.4,5.8,2.8,1),(-52,4.0,3.0,3.0,1)]
BILL=[(99,.25,.25,-.6),(95.5,1.0,1.0,-.2),(90,2.0,2.0,.5),(84,3.1,3.2,1.4),(78,4.4,4.5,2.4),(73,5.2,5.4,3.0)]
class M:
    def __init__(s):s.v=[];s.n=[];s.uv=[];s.w=[];s.k=[];s.f=[]
    def add(s,p,uv,w=(0,0,0),side=0,kind=0,fan=0,seed=0):s.v.append(p);s.uv.append(uv);s.w.append((*w,side));s.k.append((kind,fan,seed));return len(s.v)-1
def loft(m,rows,na,nl,kind,bump=0):
    g=[]
    for j in range(nl+1):
        t=j/nl;q=cat(rows,t);ring=[]
        for i in range(na+1):
            a=2*math.pi*i/na;c,s=math.cos(a),math.sin(a);full=q[4] if len(q)>4 else 1
            x=q[1]*s*abs(s)**.02;y=q[3]+q[2]*c*(full if c<0 else 1)*(.96 if c>0 else 1)
            ring.append(m.add((x/1000,y/1000,q[0]/1000),(i/na,t),kind=kind))
        g.append(ring)
    for j in range(nl):
        for i in range(na):m.f.append((g[j][i],g[j][i+1],g[j+1][i+1],g[j+1][i]))
S,E,W,H=[np.array(p) for p in((15.5,10.5,30.),(44.,12.,13.),(77.,12.5,36.),(105.,12.,31.))]
def feather(m,root,ang,length,width,lift,cols,rows,w,side,kind,seed,curve=0,fan=0,tipr=.5,lead=.36,droop=0,camber=.10):
    # ang: 0 points straight back, 90 points outward. Leading vane is the narrow one.
    d=np.array([math.sin(ang),0,-math.cos(ang)]);nrm=np.array([math.cos(ang),0,math.sin(ang)]);g=[]
    for j in range(rows+1):
        t=j/rows;R=tipr*.55 if rows>2 else .3;k=max(1,round(rows*.45))   # a third of the rows round off the tip
        if j<=k:tt=(1-R)*(j/k)**1.1;prof=min(1,(tt/.16)**.6)
        else:ph=(j-k)/(rows-k)*math.pi/2;tt=(1-R)+R*math.sin(ph);prof=math.cos(ph)**.8
        prof=max(prof,.03);bend=curve*tt*tt
        row=[]
        for i in range(cols+1):
            c=i/cols;o=(c*(1)-(1-lead))*width*prof
            p=root+d*length*tt+nrm*(o-bend*length)+np.array([0,lift-camber*width*((c-.5)*2)**2*prof-droop*length*tt*tt,0])
            row.append(m.add((side*p[0]/1000,p[1]/1000,p[2]/1000),(c,tt),w,side,kind,fan,seed))
        g.append(row)
    for j in range(rows):
        for i in range(cols):
            q=(g[j][i],g[j][i+1],g[j+1][i+1],g[j+1][i]);m.f.append(q if side>0 else q[::-1])
def wing(m,side,L):
    pc,pr={0:(4,10),1:(2,5),2:(1,2)}[L];np_,ns={0:(9,9),1:(9,8),2:(0,0)}[L]
    if L<2:
        for i in range(np_):          # primaries, inner to outer
            t=i/(np_-1);root=W+(H-W)*t+np.array([0,0,-1.5]);a=math.radians(20+57*t**.92);ln=58+36*math.sin(min(1,t*1.08)*math.pi*.5)-3*(t>.95)
            hw=.62+.38*min(1,t*1.7);feather(m,root,a,ln,17.5-5.5*t,-1.0-.34*i,pc,pr,(0,1-hw,hw),side,2,i/9,curve=-.035-.03*t,tipr=.42-.12*t,lead=.36-.14*t,droop=.02)
        for i in range(ns):           # secondaries, wrist to elbow
            t=i/(ns-1);root=W+(E-W)*t*1.06+np.array([0,0,-1]);a=math.radians(17-23*t);ln=57-5*t-6*(t>.8)
            feather(m,root,a,ln,17.,-1.0+.3*i,pc,pr,(.55*max(0,t-.45)/.55,1-.55*max(0,t-.45)/.55-.3*max(0,.3-t)/.3,.3*max(0,.3-t)/.3),side,3,i/9+.05,tipr=.62,lead=.40,droop=.05)
        for i in range(3 if L==0 else 2):   # tertials close the gap to the body
            t=i/2;root=E+(S-E)*(t*.62+.1);feather(m,root,math.radians(-7-5*t),50-9*t,19,1.6+.5*i,pc,pr,(1,0,0),side,3,.7+i*.1,tipr=.7,lead=.5,droop=.05)
        ng=15 if L==0 else 8
        for i in range(ng):            # greater coverts, a shorter row lying over the flight feathers
            t=i/(ng-1);q=t*2.35
            if q<.95:root=H+(W-H)*(q/.95);w=(0,.2,.8)
            else:root=W+(E-W)*((q-.95)/1.4);w=(.25*max(0,q-1.7),1-.25*max(0,q-1.7),0)
            a=math.radians(64-46*min(1,q/.95) if q<.95 else 18-20*(q-.95)/1.4);feather(m,root+np.array([0,0,0]),a,24 if q<.95 else 31,11.5 if L==0 else 19,1.2+.12*i,max(1,pc-2),max(2,pr//2),w,side,4,i/ng,tipr=.8,lead=.5,droop=.06)
    # the arm itself: a thin aerofoil skin from the leading edge back over the coverts
    ns,nc={0:(18,12),1:(8,6),2:(3,2)}[L];g=[]
    path=[np.array([6.,9.,33.]),S+np.array([4,1,6]),(S+E)/2+np.array([4,2,14.]),(E+W)/2+np.array([0,1,7.]),W+np.array([1,0,3.]),(W+H)/2+np.array([0,0,3.5]),H+np.array([1.5,0,1.5])]
    ch=[46,46,39,30,23,17,7] if L<2 else [70,70,66,62,60,60,60];th=[9,8,6.2,4.6,3.4,2.2,.8]
    if L==2:path[-1]=H+np.array([84,0,-12.]);ch[-1]=6;path[-2]=H+np.array([22,0,0.]);ch[-2]=52
    for j in range(ns+1):
        t=j/ns;c0=cat(path,t);c=float(cat(np.array(ch)[:,None],t)[0]);h=float(cat(np.array(th)[:,None],t)[0]);x=c0[0]
        w=(0,0,0)
        if x<E[0]:q=min(1,max(0,(x-10)/14));w=(q,0,0);r=max(0,(x-E[0]+12)/24);w=(q*(1-r),q*r,0)
        elif x<W[0]:r=min(1,(x-E[0]+12)/24);q=max(0,(x-W[0]+12)/24);w=(1-r,r*(1-q),r*q)
        else:q=min(1,(x-W[0]+12)/24);w=(0,1-q,q)
        row=[]
        for i in range(2*nc+1):
            u=i/(2*nc);top=u<=.5;s=1-abs(2*u-1) if False else abs(2*u-1);cx=s**1.5   # u .5 = leading edge
            cam=.10*c*math.sin(math.pi*min(1,cx))*(.6);y=c0[1]+cam*.5+(1 if top else -1)*h*.5*(2.6*math.sqrt(max(cx,1e-6))*(1-cx)**1.1)
            row.append(m.add((side*c0[0]/1000,y/1000,(c0[2]-cx*c)/1000),(u,t),w,side,5,0,0))
        g.append(row)
    for j in range(ns):
        for i in range(2*nc):
            q=(g[j][i],g[j][i+1],g[j+1][i+1],g[j+1][i]);m.f.append(q[::-1] if side>0 else q)
def build(L):
    m=M();loft(m,BODY,*{0:(40,46),1:(12,14),2:(5,5)}[L],0)
    if L<2:loft(m,BILL,*{0:(16,12),1:(6,4)}[L],1)
    for s in(1,-1):wing(m,s,L)
    n={0:12,1:8,2:2}[L]
    for i in range(n):
        f=(i/(n-1)-.5)*2;a=f*math.radians(9);ln=63-2.5*(1-abs(f))
        feather(m,np.array([f*3.2,3.2,-40.]),a,ln,11.5 if L<2 else 24,1.6-1.6*abs(f)-.12*i*(L<2),{0:4,1:2,2:1}[L],{0:8,1:4,2:1}[L],(0,0,0),1,6,i/n,fan=f,tipr=.25,lead=.5)
    if L==0:
        for s in(1,-1):           # eyes, and feet tucked into the belly feathers
            c=np.array([s*9.1,7.2,68.5]);k=[]
            for j in range(9):
                for i in range(13):
                    a,b=math.pi*j/8,2*math.pi*i/12;p=c+2.15*np.array([math.sin(a)*math.cos(b),math.cos(a),math.sin(a)*math.sin(b)]);k.append(m.add(tuple(p/1000),(i/12,j/8),kind=7))
            for j in range(8):
                for i in range(12):q=j*13+i;m.f.append((k[q],k[q+13],k[q+14],k[q+1]))
    return m
def to_blender(m,name):
    me=bpy.data.meshes.new(name);me.from_pydata([(x,z,y) for x,y,z in m.v],[],[f[::-1] for f in m.f]);me.update()
    ob=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(ob)
    for p in me.polygons:p.use_smooth=True
    k=me.attributes.new('kind','FLOAT','POINT');k.data.foreach_set('value',[a[0] for a in m.k])
    u=me.attributes.new('puv','FLOAT_VECTOR','POINT');u.data.foreach_set('vector',[c for a,b in zip(m.uv,m.k) for c in(a[0],a[1],b[2])]);return ob
bpy.ops.wm.read_factory_settings(use_empty=True)
info={}
for L in range(3):
    m=build(L);ob=to_blender(m,f'starling_lod{L}');me=ob.data
    # Blender works out clean normals and triangles for us
    bm=bmesh.new();bm.from_mesh(me);bm.faces.ensure_lookup_table()
    if L<2:bmesh.ops.recalc_face_normals(bm,faces=[f for f in bm.faces if m.k[f.verts[0].index][0]in(0,1,5,7)])
    bmesh.ops.triangulate(bm,faces=bm.faces[:]);bm.to_mesh(me);bm.free();me.update()
    nor=np.zeros(len(me.vertices)*3,np.float32);me.vertices.foreach_get('normal',nor);nor=nor.reshape(-1,3)[:,[0,2,1]]
    tri=np.zeros(len(me.polygons)*3,np.int32);me.polygons.foreach_get('vertices',tri);tri=tri.reshape(-1,3)[:,::-1].astype(np.uint16)
    # weld normals across the loft seam
    P=np.array(m.v,np.float32);K=np.array(m.k,np.float32);W4=np.array(m.w,np.float32);UV=np.array(m.uv,np.float32)
    key={}
    for i,(p,k) in enumerate(zip(P,K)):
        if k[0] in(0,1,7):key.setdefault((round(p[0]*2e4),round(p[1]*2e4),round(p[2]*2e4),k[0]),[]).append(i)
    for ix in key.values():
        if len(ix)>1:
            q=nor[ix].sum(0);nor[ix]=q/(np.linalg.norm(q)+1e-9)
    A=np.concatenate([P,nor,UV,W4,K],1).astype(np.float32);A.tofile(OUT+f'bird{L}.vtx');tri.tofile(OUT+f'bird{L}.idx');info[L]=[len(P),len(tri)*3]
json.dump(info,open(OUT+'bird.json','w'));print(info)
bpy.ops.wm.save_as_mainfile(filepath='art/blender/starling.blend')
if '--render' in sys.argv:
    sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=24;sc.cycles.use_denoising=True;sc.render.resolution_x=1100;sc.render.resolution_y=420
    ob=bpy.data.objects['starling_lod0'];
    for L in(1,2):bpy.data.objects[f'starling_lod{L}'].location=(.45*L,0,0)
    mat=bpy.data.materials.new('m');mat.use_nodes=True;b=mat.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(.10,.09,.10,1);b.inputs['Roughness'].default_value=.45
    for o in bpy.data.objects:
        if o.type=='MESH':o.data.materials.append(mat)
    w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.6,.7,.9,1);w.node_tree.nodes['Background'].inputs[1].default_value=.7
    l=bpy.data.lights.new('s','SUN');l.energy=3;lo=bpy.data.objects.new('s',l);lo.rotation_euler=(.7,.5,0);bpy.context.collection.objects.link(lo)
    c=bpy.data.cameras.new('c');c.lens=50;co=bpy.data.objects.new('c',c);bpy.context.collection.objects.link(co);sc.camera=co
    def look(p,t):co.location=p;co.rotation_euler=(Vector(t)-Vector(p)).to_track_quat('-Z','Y').to_euler()
    for n,p in(('top',(.42,-.55,1.05)),('side',(1.1,-.35,.12))):
        look(p,(.42,0,0));sc.render.filepath=f'art/out/bird_{n}.png';bpy.ops.render.render(write_still=True)

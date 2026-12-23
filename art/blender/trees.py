# Winter trees grown twig by twig, then photographed in Blender from 8 sides and 4 heights.
# The three colour channels hold three lights: sky dome, low sun from the left, low sun from the right.
import bpy,math,sys,os,time,numpy as np
from mathutils import Vector
SP=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else ['0']
SPP=int(os.environ.get('SPP','20'));TILE=int(os.environ.get('TILE','256'))
# per level: children, start along parent, angle, length ratio, wander, pull up(+)/droop(-)
KIND={
0:dict(name='oak',trunk=.36,r=.027,lean=.05,lv=[(12,.28,64,.80,.20,.10),(10,.16,52,.52,.26,.05),(10,.12,48,.46,.30,.02),(10,.08,40,.50,.25,.0)],fork=.55),
1:dict(name='willow',trunk=.24,r=.024,lean=.10,lv=[(10,.12,46,1.10,.13,.20),(12,.15,40,.52,.15,.08),(12,.10,36,.52,.12,-.12),(9,.10,24,.70,.10,-.26)],fork=.6),
2:dict(name='alder',trunk=.80,r=.020,lean=.03,lv=[(30,.14,66,.36,.10,.12),(10,.15,46,.46,.16,.08),(9,.12,42,.46,.2,.04),(6,.15,40,.5,.2,.0)],fork=.0),
3:dict(name='birch',trunk=.84,r=.015,lean=.06,lv=[(28,.18,46,.42,.10,.14),(10,.16,40,.50,.12,-.06),(9,.12,34,.62,.10,-.34),(5,.15,24,.7,.1,-.4)],fork=.0),
4:dict(name='sallow',trunk=.10,r=.020,lean=.2,lv=[(16,.0,46,7.6,.16,.10),(9,.18,36,.40,.18,.06),(8,.12,34,.46,.2,.02),(4,.2,30,.45,.2,.0)],fork=.0),
5:dict(name='hawthorn',trunk=.18,r=.030,lean=.12,lv=[(13,.10,58,3.0,.26,.04),(10,.12,56,.46,.32,.0),(9,.10,54,.44,.34,.0),(5,.12,50,.45,.3,.0)],fork=.0)}
def grow(k,seed):
    g=np.random.default_rng(seed);C=KIND[k];seg=[]
    def branch(p,d,L,r,lv,n):
        c=C['lv'][min(lv-1,3)] if lv>0 else (0,0,0,0,.05,.12);P=[p];D=[d];s=L/n
        for i in range(n):
            d=d+g.normal(0,1,3)*c[4]*math.sqrt(1/n)*1.6;d[2]+=c[5]*(1.6/n);d=d/np.linalg.norm(d);q=P[-1]+d*s
            if q[2]<.01:q[2]=.01;d[2]=abs(d[2])
            t0,t1=i/n,(i+1)/n;e=.9 if lv else (.75 if C['fork'] else .95);seg.append((P[-1],q,r*(1-e*t0)**.9,r*(1-e*t1)**.9+.0006,lv));P.append(q);D.append(d)
        return P,D
    def rec(p,d,L,r,lv):
        n=[8,7,5,4,3][lv];P,D=branch(p,d,L,r,lv,n)
        if lv>=4:return
        cn,st,ang,ra,_,_=C['lv'][lv];cn=max(1,int(round(cn*g.uniform(.8,1.2)*(1 if lv==0 else min(1,.45+L*3.2)))));ph=g.uniform(0,6.28)
        for i in range(cn):
            t=st+(1-st)*((i+g.uniform(.1,.9))/cn);t=min(t,.995);x=t*n;j=min(int(x),n-1);f=x-j;q=P[j]*(1-f)+P[j+1]*f;dd=D[j+1];ph+=2.399+g.normal(0,.35)
            a=np.cross(dd,[0.3,.2,1.]);a/=np.linalg.norm(a)+1e-9;b=np.cross(dd,a);an=math.radians(ang*g.uniform(.7,1.25)*(1.15-.45*t));nd=dd*math.cos(an)+(a*math.cos(ph)+b*math.sin(ph))*math.sin(an)
            sh={0:(1.18-.72*t) if k in(2,3) else (.72+.5*math.sin(math.pi*min(1,t*1.02)*.9)) if k<2 else g.uniform(.6,1.1)}.get(lv,(1.15-.55*t))
            rec(q,nd,L*ra*sh*g.uniform(.75,1.2),r*(.52 if lv else .50)*(1-.5*t)*(1 if k!=4 else 1.0)+.0007,lv+1)
        if lv<3:   # the leading shoot carries on as its own finer branch
            rec(P[-1],D[-1],L*(.42 if lv else .5),max(r*.22,.0012),lv+1)
    if k==4:
        for s in range(5):
            a=g.uniform(0,6.28);rec(np.array([math.cos(a)*.10,math.sin(a)*.10,0]),np.array([math.cos(a)*.4,math.sin(a)*.4,1.])/1.08,.10,.016,0)
    else:rec(np.zeros(3),np.array([g.normal(0,C['lean']),g.normal(0,C['lean']),1.]),C['trunk'],C['r'],0)
    return seg
def mesh(seg,name):
    A=np.array([s[0] for s in seg]);B=np.array([s[1] for s in seg]);ra=np.array([s[2] for s in seg]);rb=np.array([s[3] for s in seg]);h=max(B[:,2].max(),1e-3)
    c=np.array([(A[:,0].mean()+B[:,0].mean())/2*0,0,0]);A=(A-c)/h;B=(B-c)/h;ra=np.maximum(ra/h,.00055);rb=np.maximum(rb/h,.00042);D=B-A;D/=np.linalg.norm(D,axis=1)[:,None]+1e-9
    U=np.cross(D,np.array([.31,.2,.93]));U/=np.linalg.norm(U,axis=1)[:,None]+1e-9;V=np.cross(D,U);n=5;an=np.arange(n)/n*2*np.pi
    ring=lambda P,r:P[:,None]+r[:,None,None]*(np.cos(an)[None,:,None]*U[:,None]+np.sin(an)[None,:,None]*V[:,None])
    v=np.concatenate([ring(A-D*ra[:,None]*.6,ra),ring(B,rb)],1).reshape(-1,3);N=len(A);b=(np.arange(N)*2*n)[:,None];i=np.arange(n);j=(i+1)%n
    f=np.stack([b+i,b+j,b+j+n,b+i+n],-1).reshape(-1,4)
    me=bpy.data.meshes.new(name);me.vertices.add(len(v));me.vertices.foreach_set('co',v.astype(np.float32).ravel());me.loops.add(f.size);me.loops.foreach_set('vertex_index',f.astype(np.int32).ravel());me.polygons.add(len(f));me.polygons.foreach_set('loop_start',np.arange(0,f.size,4,dtype=np.int32));me.polygons.foreach_set('loop_total',np.full(len(f),4,np.int32));me.update();me.validate();me.shade_smooth()
    return me,N,np.percentile(np.abs(v[:,:2]),99.7)
for k in map(int,SP):
    t0=time.time();bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;sc.render.engine='CYCLES';cy=sc.cycles;cy.samples=SPP;cy.use_denoising=False;cy.max_bounces=3;cy.diffuse_bounces=2;sc.render.film_transparent=True;sc.render.use_persistent_data=True
    sc.view_settings.view_transform='Raw';sc.display_settings.display_device='sRGB';sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA';sc.render.image_settings.color_depth='16';sc.render.threads_mode='FIXED';sc.render.threads=int(os.environ.get('THR','2'));cy.pixel_filter_type='BLACKMAN_HARRIS';sc.render.filter_size=1.4
    me,N,wd=mesh(grow(k,41+k*7),'tree')
    mt=bpy.data.materials.new('bark');mt.use_nodes=True;nt=mt.node_tree;nt.nodes.clear();o=nt.nodes.new('ShaderNodeOutputMaterial');d=nt.nodes.new('ShaderNodeBsdfDiffuse');d.inputs[0].default_value=(.55,.55,.55,1);nt.links.new(d.outputs[0],o.inputs[0]);me.materials.append(mt)
    half=max(.54,wd*1.05);GAP=half*2
    for a in range(8):ob=bpy.data.objects.new(f't{a}',me);ob.location=(a*50.,0,0);ob.rotation_euler=(0,0,math.radians(45*a));sc.collection.objects.link(ob)   # far apart, so they never shade each other
    w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(1,0,0,1);w.node_tree.nodes['Background'].inputs[1].default_value=1
    tiles=np.zeros((4*TILE,8*TILE,4),np.float32)
    for e,el in enumerate((2,18,40,66)):
        E=math.radians(el);vd=Vector((0,-math.cos(E),math.sin(E)));rt=Vector((1,0,0));up=Vector((0,math.sin(E),math.cos(E)))
        for n,s,col in(('L',-1,(0,1,0)),('R',1,(0,0,1))):
            l=bpy.data.objects.get('s'+n)
            if not l:ld=bpy.data.lights.new('s'+n,'SUN');ld.energy=math.pi;ld.color=col;ld.angle=.05;l=bpy.data.objects.new('s'+n,ld);sc.collection.objects.link(l)
            l.rotation_euler=(Vector((s,-.28,.12))).to_track_quat('Z','Y').to_euler()
        for a in range(8):
            c=bpy.data.objects.get('cam')
            if not c:cd=bpy.data.cameras.new('cam');cd.type='ORTHO';cd.clip_end=100;c=bpy.data.objects.new('cam',cd);sc.collection.objects.link(c);sc.camera=c
            c.data.ortho_scale=2*half;c.location=Vector((a*50.,0,.5))+vd*20;c.rotation_euler=vd.to_track_quat('Z','Y').to_euler();sc.render.resolution_x=sc.render.resolution_y=TILE;p=f'/tmp/tr_{k}.png';sc.render.filepath=p;bpy.ops.render.render(write_still=True)
            im=bpy.data.images.load(p,check_existing=False);im.colorspace_settings.name='Non-Color';q=np.array(im.pixels[:],np.float32).reshape(TILE,TILE,4)[::-1];bpy.data.images.remove(im);tiles[e*TILE:(e+1)*TILE,a*TILE:(a+1)*TILE]=q
    np.save(f'art/blender/tree{k}.npy',tiles.astype(np.float16));print('TREE',k,KIND[k]['name'],'segments',N,'half',round(float(half),3),'sec',round(time.time()-t0,1),flush=True)

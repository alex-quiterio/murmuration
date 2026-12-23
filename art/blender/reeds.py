# Phragmites in winter: straw stems, dry leaves, feathery plumes. Photographed from above (tileable 9 m patch)
# and from the side (tileable 6 m run). Channels: sky dome, sun from the left, sun from the right; alpha = height.
import bpy,math,sys,os,time,numpy as np
from mathutils import Vector
MODE=sys.argv[-1];g=np.random.default_rng(5);bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene
def clump(seed):
    r=np.random.default_rng(seed);v=[];f=[]
    def strip(P,W,ax):
        b=len(v)
        for p,w in zip(P,W):v.append(tuple(p-ax*w));v.append(tuple(p+ax*w))
        for i in range(len(P)-1):f.append((b+2*i,b+2*i+1,b+2*i+3,b+2*i+2))
    for s in range(9):
        x,y=r.normal(0,.13,2);h=r.uniform(1.55,2.35);lean=np.array([.16+r.normal(0,.10),.06+r.normal(0,.10)]);P=[np.array([x+lean[0]*h*t*t,y+lean[1]*h*t*t,h*t]) for t in np.linspace(0,1,7)]
        for a in(0,1.57):strip(P,[.0032]*7,np.array([math.cos(a),math.sin(a),0]))
        for k in range(r.integers(4,8)):   # leaves
            t=r.uniform(.25,.92);p=P[0]+(P[-1]-P[0])*t;p=np.array([x+lean[0]*h*t*t,y+lean[1]*h*t*t,h*t]);a=r.normal(.4,1.1);L=r.uniform(.22,.48);d=np.array([math.cos(a),math.sin(a),0]);Q=[p+d*L*q*.85+np.array([0,0,L*(.55*q-1.15*q*q)]) for q in np.linspace(0,1,5)];strip(Q,[.004,.010,.009,.006,.001],np.array([-d[1],d[0],.35]))
        top=P[-1];wd=np.array([.9,.35,0]);wd/=np.linalg.norm(wd)   # plume: many fine drooping rays to one side
        for k in range(46):
            t=r.uniform(0,1);p=top+np.array([lean[0]*.3*t,lean[1]*.3*t,1])*(.26*t-.06);a=r.uniform(0,6.28);L=r.uniform(.05,.13)*(1.15-t*.8);d=np.array([math.cos(a),math.sin(a),0])*.55+wd*.7;d/=np.linalg.norm(d);Q=[p+d*L*q+np.array([0,0,L*(.75*q-.95*q*q)]) for q in(0,.5,1)];strip(Q,[.0022,.0060,.0012],np.array([-d[1],d[0],r.uniform(-.6,.6)]))
    me=bpy.data.meshes.new(f'c{seed}');me.from_pydata(v,[],f);me.update();return me
m=bpy.data.materials.new('r');m.use_nodes=True;nt=m.node_tree;nt.nodes.clear();o=nt.nodes.new('ShaderNodeOutputMaterial');mx=nt.nodes.new('ShaderNodeMixShader');mx.inputs[0].default_value=.38;d=nt.nodes.new('ShaderNodeBsdfDiffuse');t=nt.nodes.new('ShaderNodeBsdfTranslucent');d.inputs[0].default_value=t.inputs[0].default_value=(.62,.62,.62,1);nt.links.new(d.outputs[0],mx.inputs[1]);nt.links.new(t.outputs[0],mx.inputs[2]);nt.links.new(mx.outputs[0],o.inputs[0])
C=[clump(i) for i in range(14)]
for c in C:c.materials.append(m)
def put(x,y,z=0,s=1,rot=None):
    ob=bpy.data.objects.new('i',C[g.integers(0,14)]);ob.location=(x,y,z);ob.rotation_euler=(0,0,g.normal(0,.5) if rot is None else rot);ob.scale=(s,s,s);sc.collection.objects.link(ob);return ob
def soil(sz):
    me=bpy.data.meshes.new('s');me.from_pydata([(-sz,-sz,0),(sz,-sz,0),(sz,sz,0),(-sz,sz,0)],[],[(0,1,2,3)]);k=bpy.data.materials.new('k');k.use_nodes=True;b=k.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(.10,.10,.10,1);b.inputs['Roughness'].default_value=1;me.materials.append(k);sc.collection.objects.link(bpy.data.objects.new('s',me))
sc.render.engine='CYCLES';cy=sc.cycles;cy.samples=int(os.environ.get('SPP','32'));cy.use_denoising=False;cy.max_bounces=5;sc.view_settings.view_transform='Raw';sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA';sc.render.image_settings.color_depth='16';sc.render.threads_mode='FIXED';sc.render.threads=1
w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(1,0,0,1)
for s,col in((-1,(0,1,0)),(1,(0,0,1))):
    ld=bpy.data.lights.new('s','SUN');ld.energy=math.pi;ld.color=col;ld.angle=.05;l=bpy.data.objects.new('s',ld);l.rotation_euler=Vector((s,-.25,.30)).to_track_quat('Z','Y').to_euler();sc.collection.objects.link(l)
cd=bpy.data.cameras.new('c');cd.type='ORTHO';c=bpy.data.objects.new('c',cd);sc.collection.objects.link(c);sc.camera=c;cd.clip_end=60
if MODE=='top':
    S=9.;soil(20);n=1250;xs=g.uniform(0,S,n);ys=g.uniform(0,S,n);dens=.5+.5*np.sin(xs*2*np.pi/S*2+1)*np.sin(ys*2*np.pi/S*1+2)
    for x,y,q in zip(xs,ys,dens):
        if g.random()<.22*(1-q):continue
        s=(.80+.30*q)*g.uniform(.86,1.1);k=g.integers(0,14);ro=g.normal(0,.5)
        for ox in(-S,0,S):
            for oy in(-S,0,S):
                if -1<x+ox<S+1 and -1<y+oy<S+1:
                    ob=bpy.data.objects.new('i',C[k]);ob.location=(x+ox,y+oy,0);ob.rotation_euler=(0,0,ro);ob.scale=(s,s,s);sc.collection.objects.link(ob)
    cd.ortho_scale=S;c.location=(S/2,S/2,20);sc.render.resolution_x=sc.render.resolution_y=1024
else:
    S=6.;sc.render.film_transparent=True;n=300
    for x in g.uniform(0,S,n):
        y=g.uniform(0,1.6);k=g.integers(0,14);s=g.uniform(.82,1.12);ro=g.normal(0,.5)
        for ox in(-S,0,S):
            if -1<x+ox<S+1:ob=bpy.data.objects.new('i',C[k]);ob.location=(x+ox,y,0);ob.rotation_euler=(0,0,ro);ob.scale=(s,s,s);sc.collection.objects.link(ob)
    cd.ortho_scale=S;c.location=(S/2,-20,1.3);c.rotation_euler=(math.pi/2,0,0);sc.render.resolution_x=1536;sc.render.resolution_y=666   # 2.6 m tall
t0=time.time();sc.render.filepath=f'art/out/reed_{MODE}.png';bpy.ops.render.render(write_still=True)
im=bpy.data.images.load(sc.render.filepath);im.colorspace_settings.name='Non-Color';q=np.array(im.pixels[:],np.float32).reshape(im.size[1],im.size[0],4)[::-1];np.save(f'art/blender/reed_{MODE}.npy',q.astype(np.float16));print('REED',MODE,q.shape,round(time.time()-t0,1))

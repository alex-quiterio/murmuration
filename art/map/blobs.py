# packs the small binary tables into one script, so that every visitor's browser is allowed to load them
import base64,zlib,os
r='web/data/';src='art/bin/'
os.makedirs(src,exist_ok=True)
for n in os.listdir(r):
    if n.endswith('.bin'):os.replace(r+n,src+n)
def pack(names,to):
    o='// Binary tables (meshes, terrain, tree positions, sky), deflated and written as base64.\n// Made by tools/blobs.py. Do not edit by hand.\nexport default {\n'
    for n in names:
        c=zlib.compressobj(9,zlib.DEFLATED,-15);b=open(src+n,'rb').read();z=c.compress(b)+c.flush();o+=f"  '{n}': '{base64.b64encode(z).decode()}',\n";print(n,len(b),len(z))
    open(r+to,'w').write(o+'};\n');print(to,len(o))
A=sorted(q for q in os.listdir(src) if q!='trees0.bin');away=[n for n in A if n.startswith('far-') or n=='kili.bin']
late=[n for n in A if n.startswith('twig') or n=='trees.bin']
pack([n for n in A if n not in away+late],'tables.js');pack(late,'tables-trees.js');pack(away,'tables-away.js')

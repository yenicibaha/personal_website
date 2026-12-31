# Renders the street film: blender -b --factory-startup -P scenes/street.py -- <out>/ wide|tall <scale> <samples> even|<stops>
# Needs a tex/ folder beside this file with the project posters (2048x1000 PNG), title.png, beetle.glb and beetle.png.
import bpy, sys, json, random, math, os
from mathutils import Vector
A=sys.argv[sys.argv.index("--")+1:]; out,fmt,scale,spp,us=A[0],A[1],float(A[2]),int(A[3]),("even" if A[4]=="even" else [float(v) for v in A[4].split(",")]); R=random.Random(21); T=os.path.join(os.path.dirname(os.path.abspath(__file__)),"tex/")
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
def mat(n,c,rough=.5,metal=0,emit=None,es=1,noise=None):
    m=bpy.data.materials.new(n); m.use_nodes=True; b=m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value=(*c,1); b.inputs["Roughness"].default_value=rough; b.inputs["Metallic"].default_value=metal
    if emit: b.inputs["Emission Color"].default_value=(*emit,1); b.inputs["Emission Strength"].default_value=es
    if noise:
        nt=m.node_tree; t=nt.nodes.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value=noise[0]; t.inputs["Detail"].default_value=6
        co=nt.nodes.new("ShaderNodeNewGeometry"); mp=nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value=noise[2]
        nt.links.new(co.outputs["Position"],mp.inputs[0]); nt.links.new(mp.outputs[0],t.inputs[0])
        r=nt.nodes.new("ShaderNodeValToRGB"); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.7
        r.color_ramp.elements[0].color=(*[v*(1-noise[1]) for v in c],1); r.color_ramp.elements[1].color=(*[min(1,v*(1+noise[1])) for v in c],1)
        nt.links.new(t.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],b.inputs["Base Color"])
    return m
M=dict(
 bronze=mat("bronze",(.17,.115,.075),.36,.85), black=mat("black",(.018,.019,.022),.38,.6), white=mat("white",(.62,.61,.58),.62,noise=(.5,.07,(1,1,1))),
 joint=mat("joint",(.12,.12,.125),.8), wood=mat("wood",(.36,.19,.09),.55,noise=(1.4,.35,(3,3,.12))), slab=mat("slab",(.44,.43,.41),.7),
 glass=mat("glass",(.03,.04,.055),.06,.55), pave=mat("pave",(.17,.17,.175),.42,noise=(.8,.25,(1,1,1))), leaf=mat("leaf",(.045,.10,.035),.8,noise=(3,.5,(1,1,1))), trunk=mat("trunk",(.10,.07,.05),.9),
 curtain=mat("curtain",(.5,.45,.38),.9), dark=mat("dark",(.02,.02,.025),.8), lamp=mat("lamp",(1,1,1),.5,0,(1,.72,.42),34), led=mat("led",(1,1,1),.5,0,(1,.80,.58),9))
warm=[mat(f"warm{i}",(.1,.08,.06),.9,0,c,s) for i,(c,s) in enumerate([((1,.62,.32),1.5),((1,.70,.42),1.0),((1,.55,.26),.65),((.85,.88,1),.75),((1,.66,.38),.35)])]
for m in warm: # uneven, lamp-lit walls instead of flat panels
    nt=m.node_tree; b=nt.nodes["Principled BSDF"]; g=nt.nodes.new("ShaderNodeNewGeometry"); t=nt.nodes.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value=.42; t.inputs["Detail"].default_value=2
    r=nt.nodes.new("ShaderNodeMapRange"); r.inputs[1].default_value=.36; r.inputs[2].default_value=.68; r.inputs[3].default_value=.07; r.inputs[4].default_value=b.inputs["Emission Strength"].default_value*.85
    nt.links.new(g.outputs["Position"],t.inputs[0]); nt.links.new(t.outputs[0],r.inputs[0]); nt.links.new(r.outputs[0],b.inputs["Emission Strength"])
G={}
CELL=[None]
def cell(x0,x1,y0,y1):
    if CELL[0]: return CELL[0]
    k=min(4,max(0,int(((x0+x1)/2)//18))); y=(y0+y1)/2; return f"S{k}" if y<0 else f"F{k}{"a" if y<18 else "b"}"
def box(x0,x1,y0,y1,z0,z1,m,tag="core"):   # x right, y up, z towards the viewer
    G.setdefault((cell(x0,x1,y0,y1) if tag=="core" else tag,m),[]).append((x0,x1,-z1,-z0,y0,y1))
def flush():
    for (tag,m),bs in G.items():
        v=[];f=[]
        for x0,x1,a0,a1,b0,b1 in bs:
            n=len(v); v+=[(x,y,z) for x in(x0,x1) for y in(a0,a1) for z in(b0,b1)]
            f+=[[n+i for i in q] for q in((0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3))]
        me=bpy.data.meshes.new(f"{tag}_{m}"); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new(f"{tag}_{m}",me); S.collection.objects.link(o)
        me.materials.append(M[m] if m in M else warm[int(m[-1])]); o["tag"]=tag
        bpy.context.view_layer.objects.active=o; o.select_set(True); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode="OBJECT"); o.select_set(False)

M.update(tile=mat("tile",(.46,.45,.42),.45,noise=(.35,.16,(1,1,.4))), brick=mat("brick",(.26,.085,.05),.85,noise=(5,.4,(1,1,3))), stone=mat("stone",(.42,.38,.31),.75,noise=(1.2,.18,(1,1,1))), conc=mat("conc",(.25,.25,.265),.75,noise=(.6,.22,(1,1,.3))),
 ac=mat("ac",(.5,.5,.48),.6), cool=mat("cool",(1,1,1),.5,0,(.80,.90,1),9), shopw=mat("shopw",(1,1,1),.5,0,(1,.80,.56),11), red=mat("red",(.45,.03,.03),.6), navy=mat("navy",(.03,.06,.2),.6), green=mat("green",(.03,.18,.10),.6))
cols=[mat(f"g{i}",tuple(.35+.3*v for v in c),.7,0,tuple(.45+.55*v for v in c),.10) for i,c in enumerate([(1,.3,.2),(.2,.6,1),(1,.8,.2),(.4,1,.5),(1,.5,.8),(1,1,1)])]
for i,m in enumerate(cols): M[f"g{i}"]=m
office=[mat(f"o{i}",(.1,.1,.1),.9,0,c,s) for i,(c,s) in enumerate([((.66,.84,1),.5),((.78,.90,1),.3),((1,.80,.56),.42),((.5,.74,1),.17)])]
for i,m in enumerate(office): M[f"o{i}"]=m
for i,c in enumerate([(1,.12,.06),(.08,.35,1),(1,.55,.08),(1,.16,.42)]): M[f"sg{i}"]=mat(f"sg{i}",(0,0,0),.5,0,c,5)
W,F,N=18.0,3.6,10
def P(k): return lambda u0,u1,y0,y1,w0,w1,m: box(k*W+u0,k*W+u1,y0,y1,w0,w1,m)
def room(put,u0,u1,y0,y1,p,deep=.4,kind="warm"):
    if R.random()>p: put(u0,u1,y0,y1,-deep-.05,-deep,"glass"); return
    c=f"warm{R.choice([0,1,1,2,2,3,4])}" if kind=="warm" else f"o{R.choice([0,0,1,1,2,3])}"
    put(u0,u1,y0,y1,-deep-2.0,-deep-1.95,c); put(u0,u1,y0,y0+.1,-deep-1.95,-deep,"dark")
    if kind=="warm":
        if R.random()<.6: a=u0+R.uniform(0,.5)*(u1-u0); put(a,min(u1,a+.6),y0,y1,-deep-.3,-deep-.2,"curtain")
        if R.random()<.5: a=u0+R.uniform(.2,.6)*(u1-u0); put(a,min(u1,a+.35),y1-.7,y1-.5,-deep-1,-deep-.7,"lamp")
    put(u0,u1,y0+.1,y0+.55,-deep-1.2,-deep-.9,"dark")
    if R.random()<.35: a=u0+R.uniform(.1,.6)*(u1-u0); put(a,min(u1,a+.28),y0+.1,y0+1.5,-deep-1.0,-deep-.8,"dark")
# 0: glass office, floors lit end to end
p=P(0)
for i in range(N):
    y=i*F; p(0,W,y,y+.55,-3,-.02,"black"); on=R.random()<.55; u=0; n=12; c=W/n; k=R.choice([0,1,1,3])
    for j in range(n):
        a,b=j*c,(j+1)*c
        if on and R.random()<.93: p(a,b,y+.55,y+F,-3.4,-3.3,f"o{k}")
        else: p(a,b,y+.55,y+F,-.17,-.12,"glass")
        p(a-.035,a+.035,y,y+F,-.15,.16,"black")
        if on: p(a,b,y+.55,y+1.15,-1.8,-1.5,"dark")
        if on and R.random()<.3: q=a+R.uniform(.2,.9); p(q,q+.3,y+1.15,y+1.75,-1.8,-1.6,"dark")
        if on and R.random()<.25: p(a+.05,b-.05,y+F-R.uniform(.4,1.6),y+F-.1,-.5,-.45,"curtain")
    if on:
        for r in(-1.0,-2.3): [p(a*3+.5,a*3+2.5,y+F-.12,y+F-.04,r-.14,r,"cool") for a in range(6)]
    p(0,W,y+F-.03,y+F+.03,-.15,.18,"black")
# 1: tiled Tokyo block: balconies, laundry of machines, pipes
p=P(1)
for i in range(N):
    y=i*F; p(0,W,y,y+.35,-3,1.1,"tile"); p(0,W,y+.35,y+1.25,1.0,1.1,"tile" if i%2 else "glass"); p(0,W,y+1.25,y+1.31,.98,1.14,"black")
    for j in range(4):
        a=j*4.5; p(a-.1,a+.1,y,y+F,-.6,1.05,"tile"); p(a+.1,a+1.3,y+.35,y+F,-.6,0,"tile"); room(p,a+1.3,a+4.4,y+.35,y+F-.25,.62,.2); p(a+2.82,a+2.88,y+.35,y+F-.25,-.2,-.1,"ac"); p(a+.1,a+4.4,y+F-.25,y+F,-.6,0,"tile")
        if R.random()<.8: q=a+R.uniform(.3,.6); p(q,q+.8,y+.35,y+1.0,.35,.7,"ac"); p(q+.12,q+.58,y+.42,y+.92,.7,.71,"black")
        p(a+.2,a+.28,y,y+F,.02,.1,"ac")
        p(a+2.2,a+2.5,y+F-.1,y+F-.04,.3,.6,"lamp") if R.random()<.35 else None
# 2: New York brick: sash windows, stone sills, a fire escape
p=P(2)
for i in range(N):
    y=i*F; p(0,W,y,y+.9,-1,0,"brick"); p(0,W,y+2.9,y+F,-1,0,"brick"); p(0,W,y+F-.12,y+F+.1,-.2,.12,"stone")
    for j in range(7):
        a=j*W/6-.85; p(max(0,a),min(W,a+1.7),y+.9,y+2.9,-1,0,"brick")
    for j in range(6):
        a=j*W/6+.85; b=a+1.3; room(p,a,b,y+.9,y+2.9,.55,.28); p(a-.12,b+.12,y+.78,y+.92,-.3,.14,"stone"); p(a-.12,b+.12,y+2.86,y+3.1,-.3,.07,"stone"); p(a,b,y+1.86,y+1.94,-.28,-.18,"white"); p(a+.62,a+.67,y+.9,y+2.9,-.28,-.2,"white")
        for q in(a,b-.05): p(q,q+.05,y+.9,y+2.9,-.28,-.16,"white")
        if R.random()<.22: p(a+.25,a+1.0,y+.92,y+1.4,-.2,.4,"ac")
    for a in(6.4,): # the escape, two bays wide
        p(a,a+5.2,y+.62,y+.68,0,1.15,"black"); p(a,a+5.2,y+1.55,y+1.6,1.1,1.15,"black"); [p(a+k*.26,a+k*.26+.025,y+.68,y+1.55,1.1,1.13,"black") for k in range(21)]
        for k in range(16): t=k/16; q=a+.5+t*3.6 if i%2 else a+4.3-t*3.6; p(q,q+.34,y+.7+t*F,y+.75+t*F,.5,.95,"black")
# 3: dark metal fins, warm rooms
p=P(3)
for i in range(N):
    y=i*F; p(0,W,y,y+.45,-2,.12,"bronze"); u=0
    while u<W-.05: w=min(W-u,R.choice([1.5,3,3,4.5])); room(p,u,u+w,y+.45,y+F,.55,.45); u+=w
    [p(k*.75-.05,k*.75+.05,y+.45,y+F,-.4,.42,"bronze") for k in range(25)]
# 4: concrete ribbons with blinds and office light
p=P(4)
for i in range(N):
    y=i*F; p(0,W,y,y+1.25,-1,.0,"conc"); p(0,W,y+1.25,y+1.33,-.3,.1,"black"); [p(k*3-.01,k*3+.01,y,y+1.25,-.02,.005,"joint") for k in range(7)]
    for j in range(12):
        a=j*1.5; room(p,a,a+1.5,y+1.33,y+F,.6,.3,"office"); p(a-.03,a+.03,y+1.33,y+F,-.32,-.2,"black")
        if R.random()<.45:
            h=R.uniform(.5,1.7); [p(a+.04,a+1.46,y+F-.1-k*.13,y+F-.02-k*.13,-.42,-.36,"curtain") for k in range(int(h/.13))]
        if R.random()<.12: p(a+.3,a+1.1,y+.3,y+.95,0,.45,"ac")
# the row of shops, y -6 to -1
for k in range(5):
    p=P(k); y=-6; p(0,W,y+4.2,y+5,-1,.12,["black","tile","stone","bronze","conc"][k]); p(0,W,y+.0,y+.35,-.3,.05,"black"); u=0
    while u<W-1:
        w=min(W-u,R.choice([4.5,4.5,6,3])); a,b=u+.15,u+w-.15; p(u-.15,u+.15,y,y+4.2,-1,.1,["black","tile","stone","bronze","conc"][k]); t=R.random()
        if t<.14: [p(a,b,y+.05+q*.2,y+.23+q*.2,-.2,-.14,"ac") for q in range(20)]
        else:
            c=R.choice(["shopw","cool","shopw"]); p(a,b,y,y+4.2,-5,-4.9,R.choice(["stone","conc","wood"])); p(a,b,y-.02,y,-5,0,"white"); [p(a+.3,b-.3,y+3.9,y+4.0,-1.2-q*1.5,-1.05-q*1.5,c) for q in range(3)]
            for lv in range(4):
                g=a+.2
                while g<b-.4: q=R.uniform(.12,.4); p(g,g+q,y+.5+lv*.75,y+.5+lv*.75+R.uniform(.25,.6),-3.4,-3.0,f"g{R.randrange(6)}"); g+=q+.05
                p(a,b,y+.44+lv*.75,y+.5+lv*.75,-3.5,-2.9,"dark")
            p(a,b,y,y+4.2,-.12,-.1,"glass") if False else None
            m=a
            while m<b+.01: p(m-.03,m+.03,y,y+4.2,-.15,0,"black"); m+=(b-a)/max(2,round((b-a)/1.6))
            if R.random()<.5: h=R.choice(["red","navy","green","black"]); [p(a,b,y+3.3+q*.12,y+3.42+q*.12,0,1.3-q*.16,h) for q in range(7)]
            if R.random()<.6: q=R.uniform(a,b-.5); p(q,q+.45,y,y+R.uniform(1.4,1.75),-.6,-.45,"dark")
        p(u+.4,u+w-.4,y+4.35,y+4.85,.12,.2,R.choice(["sg0","sg1","sg2","sg3","shopw","cool"])); u+=w
    p(W-.15,W,y,y+4.2,-1,.1,"black")
flush()

COL={}
for o in list(bpy.data.objects):
    t=o.name.split("_")[0]
    if t not in COL: COL[t]=bpy.data.collections.new(t)
    COL[t].objects.link(o); S.collection.objects.unlink(o)
G.clear(); CELL[0]="street"
def inst(name,x,y,z,turn):  # x right, y up, z down the street; turn 0 faces the traffic coming from z=0
    k=int(name[1]); o=bpy.data.objects.new(name,None); o.instance_type="COLLECTION"; o.instance_collection=COL[name]; S.collection.objects.link(o)
    dy={"a":0,"b":18}.get(name[-1],-6) if name[0]=="F" else -6
    c,s_=math.cos(turn),math.sin(turn); ox=k*18+9
    o.rotation_euler=(0,0,turn); o.location=(x-ox*c, z-ox*s_, y-dy)
KERB,GAP,N=11.0,54.0,12; KEYS=["zeytin","cyprusgo","aerhold","pinperson","party","knowmyboo","5x5x5","grandmas-couch","birakgez","skyridge","almost-abroad","ajans"]; END=GAP*N+36
def B(x0,x1,y0,y1,z0,z1,m): box(x0,x1,y0,y1,-z1,-z0,m,"street")
def house(side,z,near,n,k,shop=True,k2=None):
    """18 x 18 m on the ground, n modules of five floors."""
    c=side*(near+9); y0=5 if shop else 0
    fronts=[(c,z,0),(side*near,z+9,-math.pi/2*side)] # towards the traffic, towards the avenue
    for x,zz,t in fronts:
        if shop: inst(f"S{R.randrange(5)}",x,0,zz,t)
        for i in range(n): inst(f"F{k}{R.choice('ab')}",x,y0+i*18,zz,t)
    h=y0+n*18; a=side*near; b=side*(near+18); x0,x1=min(a,b),max(a,b)
    B(x0+3.6,x1-3.6,0,h,z+3.6,z+17.9,"dark"); B(x0-.25,x1+.25,h,h+.5,z-.25,z+18,"conc"); B(x0-.25,x1+.25,h+.5,h+1.3,z-.25,z+.05,"conc"); B((a-.25*side if side<0 else a-.25),(a+.3 if side>0 else a+.25),h+.5,h+1.3,z,z+18,"conc")
    r=R.random(); q=side*(near+R.uniform(6,12)); w=z+R.uniform(4,10)
    if r<.5: # a water tank on legs, New York's own
        for dx in(-1.4,1.4):
            for dz in(-1.4,1.4): B(q+dx-.1,q+dx+.1,h,h+3,w+dz-.1,w+dz+.1,"black")
        bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=2.1,depth=4,location=(q,w,h+5)); o=bpy.context.object; o.data.materials.append(M["wood"])
        bpy.ops.mesh.primitive_cone_add(vertices=24,radius1=2.3,depth=1.5,location=(q,w,h+7.7)); bpy.context.object.data.materials.append(M["black"])
    else: B(q-2.5,q+2.5,h,h+3.2,w-2,w+3,"conc"); B(q-.05,q+.05,h+3.2,h+10,w,w+.1,"black")
    return h
def screen_mat(key,power):
    n="scr_"+key+str(power)
    if n in bpy.data.materials: return bpy.data.materials[n]
    m=bpy.data.materials.new(n); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); i=nt.nodes.new("ShaderNodeTexImage"); i.image=bpy.data.images.load(T+key+".png",check_existing=True); i.extension="EXTEND"
    e=nt.nodes.new("ShaderNodeEmission"); e.inputs[1].default_value=power; o=nt.nodes.new("ShaderNodeOutputMaterial"); nt.links.new(i.outputs[0],e.inputs[0]); lp=nt.nodes.new("ShaderNodeLightPath"); mr=nt.nodes.new("ShaderNodeMapRange"); mr.inputs[3].default_value=power; mr.inputs[4].default_value=.47; nt.links.new(lp.outputs["Is Camera Ray"],mr.inputs[0]); nt.links.new(mr.outputs[0],e.inputs[1]); nt.links.new(e.outputs[0],o.inputs[0]); return m
SCR=[]
def screen(key,x,y,z,w,turn,power=2.2,legs=False,main=False):
    h=w/2.048; c,s_=math.cos(turn),math.sin(turn)
    def P(u,v,n): return (x+u*c+n*s_, z+u*s_-n*c, y+v)
    me=bpy.data.meshes.new("scr"); me.from_pydata([P(-w/2,-h/2,0),P(w/2,-h/2,0),P(w/2,h/2,0),P(-w/2,h/2,0)],[],[(0,1,2,3)]); uv=me.uv_layers.new(); [setattr(uv.data[i],"uv",q) for i,q in enumerate([(0,0),(1,0),(1,1),(0,1)])]
    me.materials.append(screen_mat(key,power)); o=bpy.data.objects.new("screen",me); S.collection.objects.link(o)
    v=[];f=[];ms=[]
    def slab(u0,u1,v0,v1,n0,n1,mi):
        b=len(v); v.extend(P(u,q,n) for u in(u0,u1) for q in(v0,v1) for n in(n0,n1)); f.extend([[b+i for i in q] for q in((0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3))]); ms.extend([mi]*6)
    W,H=w/2,h/2; t=.02*w+.1
    slab(-W-t,W+t,-H-t,H+t,-1.0,-.03,0); slab(-W-t,W+t,H,H+t,-.03,.18,0); slab(-W-t,W+t,-H-t,-H,-.03,.18,0); slab(-W-t,-W,-H,H,-.03,.18,0); slab(W,W+t,-H,H,-.03,.18,0)
    if w>8:
        slab(-W-t,W+t,-H-1.25,-H-1.15,-.6,1.1,1); slab(-W-t,W+t,-H-.2,-H-.15,1.05,1.1,1)
        for i in range(int(w/1.4)+1): q=-W+i*w/int(w/1.4); slab(q-.02,q+.02,-H-1.15,-H-.2,1.05,1.09,1)
        for i in range(5): q=-W+w*(i+.5)/5; slab(q-.04,q+.04,-H-1.1,-H-1.05,.9,2.0,1); slab(q-.2,q+.2,-H-1.1,-H-.95,1.9,2.2,1)
    if legs:
        for q in(-W*.62,W*.62): slab(q-.4,q+.4,-y,-H-1.0,-.95,-.15,1)
    me=bpy.data.meshes.new("frame"); me.from_pydata(v,[],f); me.materials.append(M["black"]); me.materials.append(M["steel"]); [setattr(p_,"material_index",ms[i]) for i,p_ in enumerate(me.polygons)]; me.update(); S.collection.objects.link(bpy.data.objects.new("frame",me))
    if main: SCR.append(dict(key=key,x=x,y=y,z=z,w=w,h=h,turn=turn))
M["steel"]=mat("steel",(.18,.19,.21),.4,.8); M["kerb"]=mat("kerb",(.30,.30,.30),.7,noise=(2,.2,(1,1,1))); M["paintw"]=mat("paintw",(.55,.55,.53),.45,noise=(6,.25,(1,1,1)))
NEON={}
def neon(text,x,y,z,tone,size=.95):
    """Upright letters on a dark blade standing out from a wall, with a tube round it."""
    L=[c for c in text.upper()]; h=len(L)*size*1.08+.7; k="n"+tone
    rgb=tuple((int(tone[i:i+2],16)/255)**2.2 for i in(1,3,5))
    if k not in M: M[k]=mat(k,(0,0,0),.5,0,rgb,7)
    B(x-.72,x+.72,y-h/2,y+h/2,z+.02,z+.3,"black")
    for a,b,c,d in((x-.66,x-.6,y-h/2+.08,y+h/2-.08),(x+.6,x+.66,y-h/2+.08,y+h/2-.08),(x-.66,x+.66,y+h/2-.14,y+h/2-.08),(x-.66,x+.66,y-h/2+.08,y-h/2+.14)): B(a,b,c,d,z-.06,z,k)
    cu=bpy.data.curves.new("t","FONT"); cu.body="\n".join(L); cu.align_x="CENTER"; cu.align_y="CENTER"; cu.size=size; cu.space_line=1.05; cu.extrude=.03
    fp="/System/Library/Fonts/Supplemental/Arial Bold.ttf"; cu.font=bpy.data.fonts.load(fp,check_existing=True)
    o=bpy.data.objects.new("t",cu); o.location=(x,z-.05,y); o.rotation_euler=(math.pi/2,0,0); cu.materials.append(M[k]); S.collection.objects.link(o)
NAMES=["ZEYTİN","CYPRUSGO","AERHOLD","PIN PERSON","23.59 PARTY","KNOW MY BOO","5x5x5","GRANDMA'S","BIRAKGEZ","SKYRIDGE","ALMOST ABROAD","AJANS"]
TONE=["#7dff4a","#ff8a1f","#ffa630","#ff2f4a","#1fe8c8","#ffd21f","#ffb52e","#8fe04a","#ff3a26","#2fb4ff","#ff7a2e","#4a7dff"]
# ---- the blocks: 36 m of houses, then a side street
for k in range(-2,N+1):
    z=k*GAP
    for side in(-1,1):
        own=0<=k<N and side==(1 if k%2==0 else -1)
        house(side,z,KERB,1 if own else R.choice([1,2,2,3]),[2,1,3,4,0][(k*2+(side>0))%5]); nxt=0<=k+1<N and side==(1 if (k+1)%2==0 else -1)
        house(side,z+18.2,KERB+(12 if nxt else 0),R.choice([3,3,4]) if own else R.choice([2,3,4]),[0,3,4,1,2][(k*3+(side>0))%5])
        house(side,z+R.uniform(0,3),KERB+20,R.choice([4,5,6]),R.choice([0,3,4])); house(side,z+20,KERB+20,R.choice([3,4,5]),R.choice([0,0,4]))
        house(side,z+R.uniform(4,12),KERB+42,R.choice([6,7,8]),R.choice([0,3,0]),False)
    if 0<=k<N:
        side=1 if k%2==0 else -1; screen(KEYS[k],side*(KERB+4.2),15.4,z-6.6,21,-side*.52,2.6,False,True)
        for q,d in((3.0,3.2),(9.0,6.6)):
            for y in(11.4,18.6): B(side*(KERB+q)-.14,side*(KERB+q)+.14,y,y+.28,z-d,z+.6,"steel")
        j=(k+5)%N; screen(KEYS[j],-side*(KERB-.6),13+R.uniform(0,4),z+9,9.5,side*1.05,1.8)
        neon(NAMES[k],side*(KERB-.85),14.5,z+19,TONE[k]); neon(NAMES[(k+7)%N],-side*(KERB-.85),12.5,z+1,TONE[(k+7)%N],.8)
for j,(kk,side,z,y,w) in enumerate([(1,-1,-60,15,12),(2,1,-66,14,12),(4,-1,-72,25,11),(3,1,-60,26,11)]): screen(KEYS[kk],side*(KERB-.8),y,z,w,-side*.95,1.8)
# ---- the tower at the end
for i in range(4): inst(f"F0{R.choice('ab')}",0,5+i*18,END,0); inst(f"F3{R.choice('ab')}",-9,5+i*18,END+9,math.pi/2); inst(f"F3{R.choice('ab')}",9,5+i*18,END+9,-math.pi/2)
inst("S1",0,0,END,0); B(-9,9,77,78,END,END+18,"conc"); B(-5.4,5.4,0,77,END+3.6,END+18,"dark")
screen("title",0,30,END-1.2,16.5,0,2.6)
for i,k in enumerate(KEYS): screen(k,((i%3)-1)*5.6,23-(i//3)*3.6-.4,END-1.0,5.2,0,2.0)
for side in(-1,1): house(side,END-14,KERB+8,4,4 if side>0 else 0); house(side,END+6,KERB+8,5,3)
# ---- street: kerbs, paving, lamps, signals, bins
for side in(-1,1):
    for k in range(-2,N+1):
        z=k*GAP; a,b=(7.2,40) if side>0 else(-40,-7.2); B(a,b,0,.16,z-3.4,z+39.6,"slab"); B(7.05 if side>0 else -7.35,7.35 if side>0 else -7.05,0,.17,z-3.5,z+39.7,"kerb")
        for i in range(29): B(a if side>0 else -KERB,KERB if side>0 else b,.16,.163,z-3.4+i*1.5,z-3.385+i*1.5,"joint")
        for q in(8.6,9.9): B(side*q-.008,side*q+.008,.16,.163,z-3.4,z+39.6,"joint")
        for zz in(z+6,z+30):
            if zz>z+20 and 0<=k+1<N and side==(1 if (k+1)%2==0 else -1): continue
            B(side*7.8-.09,side*7.8+.09,0,8.2,zz,zz+.18,"steel"); B(min(side*7.8,side*5.2),max(side*7.8,side*5.2),8.1,8.2,zz+.04,zz+.14,"steel"); B(side*5.5-.55,side*5.5+.55,8.0,8.1,zz-.12,zz+.3,"lamp")
        B(side*8.2-.35,side*8.2+.35,.16,1.1,z+12,z+12.7,"green"); B(side*8.0-.16,side*8.0+.16,.16,.95,z+24,z+24.3,"red")
        q=side*7.7; zz=z-2.6; B(q-.1,q+.1,0,6.2,zz,zz+.2,"steel"); B(min(q,side*2.4),max(q,side*2.4),6.0,6.15,zz,zz+.15,"steel")
        for h in(side*2.8,side*4.6): B(h-.22,h+.22,5.0,6.3,zz-.3,zz,"black"); B(h-.13,h+.13,5.1,5.36,zz-.33,zz-.3,"go")
M["go"]=mat("go",(0,0,0),.5,0,(.05,1,.45),14)
for k in range(-2,N+1):
    z=k*GAP
    for i in range(12): B(-6.6+i*1.15,-6.0+i*1.15,.012,.016,z-7.4,z-4.2,"paintw")
    B(-6.9,6.9,.012,.016,z-8.9,z-8.5,"paintw")
    for q in(-2.35,2.35):
        for i in range(6): B(q-.07,q+.07,.012,.016,z+2+i*7,z+5+i*7,"paintw")
flush()
for o in list(S.collection.objects):
    if o.name.startswith("street_"): pass
# wet asphalt: puddles between rough grain
g=bpy.data.materials.new("asphalt"); g.use_nodes=True; nt=g.node_tree; b=nt.nodes["Principled BSDF"]; geo=nt.nodes.new("ShaderNodeNewGeometry")
def noise(sc,det,mapscale=(1,1,1)):
    mp=nt.nodes.new("ShaderNodeMapping"); mp.inputs["Scale"].default_value=mapscale; t=nt.nodes.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value=sc; t.inputs["Detail"].default_value=det; nt.links.new(geo.outputs["Position"],mp.inputs[0]); nt.links.new(mp.outputs[0],t.inputs[0]); return t
def ramp(src,a,b_,va,vb): r=nt.nodes.new("ShaderNodeMapRange"); r.inputs[1].default_value=a; r.inputs[2].default_value=b_; r.inputs[3].default_value=va; r.inputs[4].default_value=vb; nt.links.new(src.outputs[0],r.inputs[0]); return r
pud=noise(.16,5,(1,.45,1)); grain=noise(38,3); r=ramp(pud,.42,.58,.36,.05); nt.links.new(r.outputs[0],b.inputs["Roughness"]); b.inputs["Base Color"].default_value=(.018,.018,.021,1); b.inputs["Specular IOR Level"].default_value=.62
bs=ramp(pud,.42,.56,.35,.015); bm=nt.nodes.new("ShaderNodeBump"); bm.inputs["Distance"].default_value=.02; nt.links.new(bs.outputs[0],bm.inputs["Strength"]); nt.links.new(grain.outputs[0],bm.inputs["Height"]); nt.links.new(bm.outputs[0],b.inputs["Normal"])
bpy.ops.mesh.primitive_plane_add(size=1,location=(0,END/2,0)); o=bpy.context.object; o.scale=(500,END+500,1); o.data.materials.append(g)
# ---- the Beetle
bpy.ops.import_scene.gltf(filepath=T+"beetle.glb"); car=bpy.data.objects.new("car",None); S.collection.objects.link(car); body_=bpy.data.objects.new("body",None); body_.parent=car; body_.rotation_euler=(0,0,math.pi); S.collection.objects.link(body_)
im=bpy.data.images.load(T+"beetle.png")
for o in [q for q in bpy.context.selected_objects]:
    if o.parent is None: o.parent=body_
    if o.type=="MESH":
        for sl in o.material_slots:
            m=sl.material; m.use_nodes=True; nb=m.node_tree.nodes.get("Principled BSDF")
            if m.name.startswith("lambert1"):
                t=m.node_tree.nodes.new("ShaderNodeTexImage"); t.image=im; m.node_tree.links.new(t.outputs[0],nb.inputs["Base Color"]); nb.inputs["Roughness"].default_value=.28; nb.inputs["Coat Weight"].default_value=.7; nb.inputs["Metallic"].default_value=0
            else: nb.inputs["Base Color"].default_value=(.01,.015,.03,1); nb.inputs["Roughness"].default_value=.05
car.scale=(1.75,)*3; car.rotation_euler=(0,0,0)
def cbox(x0,x1,y0,y1,z0,z1,m):
    me=bpy.data.meshes.new("c"); v=[(x,y,z) for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)]; me.from_pydata(v,[],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]); me.materials.append(M[m]); o=bpy.data.objects.new("c",me); o.parent=car; S.collection.objects.link(o); return o
M["tail"]=mat("tail",(0,0,0),.4,0,(1,.03,.015),14); M["plate"]=mat("plate",(.8,.8,.78),.4,0,(1,1,1),.35); M["eu"]=mat("eu",(.02,.06,.5),.4); M["ink"]=mat("ink",(.01,.01,.01),.6)
cbox(-.24,.24,-1.20,-1.185,.39,.505,"plate"); cbox(-.24,-.2,-1.203,-1.19,.39,.505,"eu")
cu=bpy.data.curves.new("p","FONT"); cu.body="35 YNC 45"; cu.align_x="CENTER"; cu.align_y="CENTER"; cu.size=.098; cu.font=bpy.data.fonts.load("/System/Library/Fonts/Supplemental/Arial Bold.ttf",check_existing=True); cu.materials.append(M["ink"]); o=bpy.data.objects.new("p",cu); o.parent=car; o.location=(.02,-1.206,.446); o.rotation_euler=(math.pi/2,0,0); S.collection.objects.link(o)
for s_ in(-1,1):
    cbox(s_*.37-.045,s_*.37+.045,-1.17,-1.12,.38,.47,"tail")
    l=bpy.data.lights.new("h","SPOT"); l.energy=900; l.spot_size=.95; l.spot_blend=.7; l.color=(1,.86,.66); l.shadow_soft_size=.08; o=bpy.data.objects.new("h",l); o.parent=car; o.location=(s_*.36,1.15,.42); o.rotation_euler=(math.radians(82),0,0); S.collection.objects.link(o)
# ---- night, lit from below by the city
w=bpy.data.worlds.new("w"); S.world=w; w.use_nodes=True; n=w.node_tree; bg=n.nodes["Background"]; tc=n.nodes.new("ShaderNodeTexCoord"); sp=n.nodes.new("ShaderNodeSeparateXYZ"); r=n.nodes.new("ShaderNodeValToRGB"); n.links.new(tc.outputs["Generated"],sp.inputs[0]); n.links.new(sp.outputs[2],r.inputs[0]); n.links.new(r.outputs[0],bg.inputs[0])
e=r.color_ramp.elements; e[0].position=0; e[0].color=(.115,.062,.135,1); e[1].position=.75; e[1].color=(.006,.012,.045,1); q=e.new(.22); q.color=(.045,.034,.115,1); bg.inputs[1].default_value=1.0
# haze by distance, added to what the camera sees in every material
for m in bpy.data.materials:
    if not m.use_nodes: continue
    nt=m.node_tree; o=next((x for x in nt.nodes if x.type=="OUTPUT_MATERIAL"),None)
    if not o or not o.inputs[0].links: continue
    src=o.inputs[0].links[0].from_socket; cd=nt.nodes.new("ShaderNodeCameraData"); mr=nt.nodes.new("ShaderNodeMapRange"); mr.interpolation_type="SMOOTHSTEP"; mr.inputs[1].default_value=30; mr.inputs[2].default_value=520; mr.inputs[3].default_value=0; mr.inputs[4].default_value=.93
    lp=nt.nodes.new("ShaderNodeLightPath"); mu=nt.nodes.new("ShaderNodeMath"); mu.operation="MULTIPLY"; em=nt.nodes.new("ShaderNodeEmission"); em.inputs[0].default_value=(.085,.048,.125,1); mx=nt.nodes.new("ShaderNodeMixShader")
    nt.links.new(cd.outputs["View Distance"],mr.inputs[0]); nt.links.new(mr.outputs[0],mu.inputs[0]); nt.links.new(lp.outputs["Is Camera Ray"],mu.inputs[1]); nt.links.new(mu.outputs[0],mx.inputs[0]); nt.links.new(src,mx.inputs[1]); nt.links.new(em.outputs[0],mx.inputs[2]); nt.links.new(mx.outputs[0],o.inputs[0])
# ---- the drive, as a function of u: 0..11 stand in front of a screen, -1 is the opening, 12 the end
c=bpy.data.cameras.new("c"); cam=bpy.data.objects.new("c",c); S.collection.objects.link(cam); S.camera=cam; c.clip_end=1500; c.sensor_fit="VERTICAL"
wide=fmt=="wide"; back=27 if wide else 43
lerp=lambda a,b,t:a+(b-a)*t
def ss(a,b,x): t=max(0,min(1,(x-a)/(b-a))); return t*t*t*(t*(t*6-15)+10)
def pose(u):
    stop=lambda i:SCR[i]["z"]-back
    if u<=0: s=lerp(-92,stop(0),1+u)
    elif u>=N-1: s=lerp(stop(N-1),END-(47 if wide else 66),u-(N-1))
    else: i=int(u); f=u-i; s=lerp(stop(i),stop(i+1),lerp(f,ss(.1,.9,f),.85))
    i=max(0,min(N-1,round(u))); b=SCR[i]; hold=ss(0,1,max(0,1-abs(u-i)*2.05)); sd=1 if b["x"]>0 else -1
    eye=Vector((lerp(0,-sd*(2.6 if wide else 1.6),hold),s,lerp(3.3,2.9,hold))); look=Vector((0,s+40,lerp(5.4,7.5,ss(END-170,END-60,s)))); tgt=Vector((b["x"]*(.6 if wide else .93),b["z"],b["y"]-(2.7 if wide else 5.6)))
    look=look.lerp(tgt,hold*(.82 if wide else .9)); e=ss(END-120,END-55,s); look=look.lerp(Vector((0,END,17 if wide else 19)),e)
    cp=Vector((lerp(2.6 if wide else 1.9,sd*(4.0 if wide else 2.2),hold),s+(lerp(10.8,17.5,hold) if wide else 13.5),0)); return eye,look,cp
def setup(u):
    eye,look,cp=pose(u); cam.location=eye; cam.rotation_euler=(look-eye).to_track_quat("-Z","Y").to_euler(); a=pose(u-.03)[2]; b=pose(u+.03)[2]; car.location=cp; car.rotation_euler=(0,0,-math.atan2(b.x-a.x,max(.5,b.y-a.y))*.7)
c.angle_y=(math.radians(46) if wide else 2*math.atan(math.tan(math.radians(30))*19/16)); S.render.resolution_x,S.render.resolution_y=(round(1920*scale),round(1080*scale)) if wide else(round(1080*scale),round(2280*scale))
S.render.engine="CYCLES"; p=bpy.context.preferences.addons["cycles"].preferences; p.compute_device_type="METAL"; p.get_devices(); [setattr(d,"use",d.type!="CPU") for d in p.devices]
S.cycles.device="GPU"; S.cycles.samples=spp; S.cycles.use_adaptive_sampling=True; S.cycles.adaptive_threshold=.03; S.cycles.use_denoising=True; S.cycles.denoiser="OPENIMAGEDENOISE"; S.cycles.denoising_use_gpu=True; S.cycles.max_bounces=4; S.cycles.diffuse_bounces=2; S.cycles.glossy_bounces=3; S.cycles.sample_clamp_indirect=4; S.cycles.caustics_reflective=False; S.cycles.caustics_refractive=False; S.cycles.use_light_tree=True; S.render.use_persistent_data=True
S.view_settings.view_transform="Khronos PBR Neutral"; S.view_settings.exposure=1.2; S.render.image_settings.file_format="PNG"; S.render.image_settings.color_mode="RGB"
LO,HI,NORM,FIRSTSTOP=-1,N,40,0
import json as _j
from bpy_extras.object_utils import world_to_camera_view as _W
def even(n):
    """n frames for every stretch, spaced so that each step looks equally large."""
    out=[]
    for i in range(LO,HI):
        P=[]; K=120
        for q in range(K+1): setup(i+q/K); P.append((cam.location.copy(),cam.rotation_euler.to_quaternion()))
        acc=[0]
        for q in range(K): acc.append(acc[-1]+(P[q+1][0]-P[q][0]).length/NORM+P[q+1][1].rotation_difference(P[q][1]).angle*1.6)
        for m in range(n):
            t=acc[-1]*m/n; q=next(k for k in range(K) if acc[k+1]>=t); out.append(round(i+(q+(t-acc[q])/max(1e-9,acc[q+1]-acc[q]))/K,3))
    return out+[HI]
if us=="even":
    us=even(16); _j.dump(us,open(out+"us.json","w"))
    q={}
    for i,b in enumerate(SCR):
        setup(i+FIRSTSTOP); bpy.context.view_layer.update(); cs,sn=math.cos(b.get("turn",0)),math.sin(b.get("turn",0))
        q[b["key"]]=[[round(v.x,4),round(1-v.y,4)] for v in (_W(S,cam,Vector((b["x"]+u*b["w"]/2*cs,b["z"]+u*b["w"]/2*sn,b["y"]+v_*b["h"]/2))) for u,v_ in((-1,1),(1,1),(1,-1),(-1,-1)))]
    _j.dump(q,open(out+"spots.json","w"))
import time
from bpy_extras.object_utils import world_to_camera_view as W2C
for u in us:
    f=f"{out}{u:+08.3f}.png"
    if os.path.exists(f): continue
    setup(u); t0=time.time(); S.render.filepath=f; bpy.ops.render.render(write_still=True); print("FRAME",u,round(time.time()-t0,1),flush=True)

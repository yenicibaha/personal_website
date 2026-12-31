# The house fronts of the live avenue: one picture of the materials in daylight, one of the rooms at night.
# blender -b -P scenes/city.py -- out/ day 1 48   (then night)
import bpy, sys, json, random, math, os
from mathutils import Vector
A=sys.argv[sys.argv.index("--")+1:]; out,PASS,scale,spp=A[0],A[1],float(A[2]),int(A[3]); R=random.Random(21)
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
    k=min(5,max(0,int(((x0+x1)/2)//18))); y=(y0+y1)/2; return f"S{k}" if y<0 else f"F{k}{"a" if y<18 else "b"}"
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

M["lime"]=mat("lime",(.50,.46,.39),.7,noise=(.9,.12,(1,1,.4))); M["chrome"]=mat("chrome",(.55,.55,.58),.3,.6); M["spand"]=mat("spand",(.10,.105,.12),.45,.5)
# 5: Art Deco limestone, thirty-four floors of it: piers that run all the way up, metal spandrels between the windows
p=P(5)
for j in range(6):
    a=j*3; p(a,a+.62,0,36,-1,.34,"lime"); p(a+.62,a+.80,0,36,-1,.16,"lime"); p(a+2.82,a+3,0,36,-1,.16,"lime"); p(a+1.77,a+1.85,0,36,-.3,.06,"chrome"); p(a+.80,a+.86,0,36,-.3,.02,"chrome"); p(a+2.76,a+2.82,0,36,-.3,.02,"chrome")
    for i in range(N):
        y=i*F; p(a+.8,a+2.82,y,y+1.35,-.5,-.14,"spand"); [p(a+.95+q*.24,a+1.0+q*.24,y+.2,y+1.15,-.14,-.09,"chrome") for q in range(8)]
        for q in(0,1): room(p,a+.86+q*.99,a+1.77+q*.99,y+1.35,y+F,.62,.2,"warm" if R.random()<.8 else "office"); p(a+.86+q*.99,a+1.77+q*.99,y+2.4,y+2.46,-.24,-.18,"chrome")
# the row of shops, y -6 to -1
SPLIT=[]
for k in range(6):
    SPLIT.append([]); p=P(k); y=-6; p(0,W,y+4.2,y+5,-1,.12,["black","tile","stone","bronze","conc","lime"][k]); p(0,W,y+.0,y+.35,-.3,.05,"black"); u=0
    while u<W-1:
        w=min(W-u,R.choice([4.5,4.5,6,3])); SPLIT[k].append([u,w]); a,b=u+.15,u+w-.15; p(u-.15,u+.15,y,y+4.2,-1,.1,["black","tile","stone","bronze","conc","lime"][k]); t=R.random()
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
            if R.random()<.6: q=R.uniform(a,b-.5); p(q,q+.45,y,y+R.uniform(1.4,1.75),-.6,-.45,"dark")
        p(u+.4,u+w-.4,y+4.35,y+4.85,.12,.2,R.choice(["sg0","sg1","sg2","sg3","shopw","cool"])); u+=w
    p(W-.15,W,y,y+4.2,-1,.1,"black")
flush()

json.dump(SPLIT,open(out+"shops.json","w"))
c=bpy.data.cameras.new("c"); c.type="ORTHO"; c.ortho_scale=108; cam=bpy.data.objects.new("c",c); S.collection.objects.link(cam); S.camera=cam; cam.location=(54,-60,15); cam.rotation_euler=(math.pi/2,0,0); c.clip_end=200
w=bpy.data.worlds.new("w"); S.world=w; w.use_nodes=True; bg=w.node_tree.nodes["Background"]
if PASS=="day":
    bg.inputs[0].default_value=(1,1,1,1); bg.inputs[1].default_value=1.0
    for m in bpy.data.materials:
        b=m.node_tree and m.node_tree.nodes.get("Principled BSDF")
        if not b: continue
        for l in list(b.inputs["Emission Strength"].links): m.node_tree.links.remove(l)
        b.inputs["Emission Strength"].default_value=0; b.inputs["Metallic"].default_value=0; b.inputs["Roughness"].default_value=1; b.inputs["Specular IOR Level"].default_value=0
else: bg.inputs[1].default_value=0
S.render.resolution_x,S.render.resolution_y=round(5400*scale),round(2100*scale)
S.render.engine="CYCLES"; p_=bpy.context.preferences.addons["cycles"].preferences; p_.compute_device_type="METAL"; p_.get_devices(); [setattr(d,"use",d.type!="CPU") for d in p_.devices]
S.cycles.device="GPU"; S.cycles.samples=spp; S.cycles.use_denoising=True; S.cycles.denoiser="OPENIMAGEDENOISE"; S.cycles.max_bounces=3; S.cycles.sample_clamp_indirect=3
S.view_settings.view_transform="Standard"; S.view_settings.exposure=0 if PASS=="day" else -.3; S.render.image_settings.file_format="PNG"; S.render.image_settings.color_mode="RGB"
S.render.filepath=out+PASS+".png"; bpy.ops.render.render(write_still=True); print("DONE",PASS)

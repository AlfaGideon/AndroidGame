# First modeled equipment prototype. Blender Z up, meters, front toward -Y.
# Not final likeness; shared rig + materials + explicit cloth skinning.
import bpy, math, pathlib, sys
from mathutils import Vector
OUT=pathlib.Path(sys.argv[sys.argv.index('--')+1]); parts={}; active=''
def mat(name,color,metal=0,rough=.55):
 m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*color,1);p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Metallic'].default_value=metal;p.inputs['Roughness'].default_value=rough;return m
steel=mat('Tempered dark steel',(.09,.12,.15),.85,.32);edge=mat('Polished blade',(.48,.55,.61),.92,.24);gold=mat('Aged brass',(.48,.29,.075),.75,.36);leather=mat('Brown leather',(.095,.038,.018),0,.8);red=mat('Crimson wool',(.28,.014,.022),0,.9);wood=mat('Oak backing',(.19,.08,.027),0,.9);black=mat('Dark seams',(.025,.019,.016),0,.9)
# Tangent-space woven normal image embedded into GLB (not unsupported shader noise).
image=bpy.data.images.new('Woven wool normal',width=128,height=128);pixels=[]
for y in range(128):
 for x in range(128):
  nx=.12*math.sin(x*math.pi/2);ny=.12*math.sin(y*math.pi/2);pixels.extend((.5+nx,.5+ny,1,1))
image.pixels[:]=pixels;image.colorspace_settings.name='Non-Color';image.pack()
nodes=red.node_tree.nodes;tex=nodes.new('ShaderNodeTexImage');tex.image=image;normal=nodes.new('ShaderNodeNormalMap');normal.inputs['Strength'].default_value=.3;red.node_tree.links.new(tex.outputs['Color'],normal.inputs['Color']);red.node_tree.links.new(normal.outputs['Normal'],nodes.get('Principled BSDF').inputs['Normal'])
def register(o,name,material,bone):
 o.name=name;o.data.materials.append(material);parts.setdefault(active,[]).append((o,bone));return o
def smooth(o):
 for p in o.data.polygons:p.use_smooth=True
 return o
def uv(o):
 bpy.context.view_layer.objects.active=o;bpy.ops.object.select_all(action='DESELECT');o.select_set(True)
 bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.uv.smart_project();bpy.ops.object.mode_set(mode='OBJECT')
def mesh(name,verts,faces,material,bone):
 d=bpy.data.meshes.new(name);d.from_pydata(verts,[],faces);d.update();o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);register(o,name,material,bone);uv(o);return smooth(o)
def sphere(name,loc,scale,material,bone,segments=24,rings=12):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,location=loc);o=bpy.context.object;o.scale=scale;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);return register(smooth(o),name,material,bone)
def box(name,loc,scale,material,bone,bevel=.005):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.scale=scale;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 if bevel:
  m=o.modifiers.new('Rounded edges','BEVEL');m.width=bevel;m.segments=2;bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=m.name)
 return register(o,name,material,bone)
def tube(name,a,b,r,material,bone,vertices=20):
 delta=Vector(b)-Vector(a);bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r,depth=delta.length,location=(Vector(a)+Vector(b))/2);o=bpy.context.object;o.rotation_euler=delta.to_track_quat('Z','Y').to_euler();return register(smooth(o),name,material,bone)
def ring(name,center,radius,minor,material,bone,orient=None):
 bpy.ops.mesh.primitive_torus_add(major_segments=32,minor_segments=6,location=center,major_radius=radius,minor_radius=minor);o=bpy.context.object
 if orient:o.rotation_euler=orient
 return register(smooth(o),name,material,bone)
def shell(name,levels,material,bone,n=48):
 verts=[]
 for z,rx,ry in levels:
  for i in range(n):
   t=i*math.tau/n;verts.append((rx*math.cos(t),ry*math.sin(t),z))
 faces=[]
 for j in range(len(levels)-1):
  for i in range(n):a=j*n+i;b=j*n+(i+1)%n;faces.append((a,b,b+n,a+n))
 o=mesh(name,verts,faces,material,bone);m=o.modifiers.new('Real shell thickness','SOLIDIFY');m.thickness=.003;bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=m.name);return o
# One shared assembly rig, full-size equipment attachment coordinates.
bpy.ops.object.armature_add();rig=bpy.context.object;rig.name='Bogatyr_Equipment_Rig';bpy.ops.object.mode_set(mode='EDIT');rig.data.edit_bones.remove(rig.data.edit_bones[0])
bones=[('root',(0,0,0),(0,0,.9),None),('hips',(0,0,.9),(0,0,1.1),'root'),('chest',(0,0,1.1),(0,0,1.5),'hips'),('head',(0,0,1.5),(0,0,1.85),'chest'),('hand.R',(-.37,0,1.15),(-.37,0,1.32),'chest'),('hand.L',(.37,0,1.15),(.37,0,1.32),'chest'),('foot.R',(-.12,0,.08),(-.12,0,.45),'hips'),('foot.L',(.12,0,.08),(.12,0,.45),'hips'),('cape.0',(0,.12,1.5),(0,.18,1.1),'chest'),('cape.1',(0,.18,1.1),(0,.22,.7),'cape.0'),('cape.2',(0,.22,.7),(0,.26,.3),'cape.1')]
for name,head,tail,parent in bones:
 b=rig.data.edit_bones.new(name);b.head=head;b.tail=tail
 if parent:b.parent=rig.data.edit_bones[parent]
bpy.ops.object.mode_set(mode='OBJECT')
# Sword: diamond cross-section, taper, separate fuller, grip wrapping.
active='sword';x=-.37;y=-.045
verts=[]
for z,width,thick in [(1.16,.025,.006),(1.10,.027,.006),(.58,.018,.004),(.45,0,.001)]:verts += [(x-width,y,z),(x,y-thick,z),(x+width,y,z),(x,y+thick,z)]
faces=[]
for j in range(3):
 for i in range(4):faces.append((j*4+i,j*4+(i+1)%4,(j+1)*4+(i+1)%4,(j+1)*4+i))
faces.append((0,3,2,1));mesh('Forged diamond blade',verts,faces,edge,'hand.R')
box('Blade fuller',(x,y-.006,.88),(.004,.001,.37),steel,'hand.R',.001)
box('Crossguard',(x,y,1.17),(.16,.025,.022),steel,'hand.R',.009)
tube('Leather grip',(x,y,1.19),(x,y,1.31),.014,leather,'hand.R')
for i in range(10):ring('Grip binding',(x,y,1.195+i*.011),.014,.0016,gold,'hand.R')
sphere('Pommel',(x,y,1.33),(.025,.018,.026),gold,'hand.R')
# Shield faces -Y, thick oak disk, brass boss, solar inlay, inner handle.
active='shield';sx=.40;sy=-.105;sz=1.14
# Cylinder axis defaults Z, rotate into Y.
bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=.265,depth=.025,location=(sx,sy,sz),rotation=(math.pi/2,0,0));register(bpy.context.object,'Oak shield core',wood,'hand.L')
bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=.251,depth=.004,location=(sx,sy-.015,sz),rotation=(math.pi/2,0,0));register(bpy.context.object,'Crimson shield face',red,'hand.L')
ring('Brass shield rim',(sx,sy-.018,sz),.257,.009,gold,'hand.L',(math.pi/2,0,0));ring('Sun medallion',(sx,sy-.023,sz),.102,.006,gold,'hand.L',(math.pi/2,0,0));sphere('Raised shield boss',(sx,sy-.026,sz),(.068,.037,.068),gold,'hand.L')
for i in range(12):
 t=i*math.tau/12;v=[]
 for r,a in [(.11,t-.13),(.218,t+.08),(.155,t+.13)]:v.append((sx+r*math.cos(a),sy-.021,sz+r*math.sin(a)))
 mesh('Sun ray inlay',v,[(0,1,2)],gold,'hand.L')
for i in range(16):
 t=i*math.tau/16;sphere('Rim rivet',(sx+.25*math.cos(t),sy-.027,sz+.25*math.sin(t)),(.004,.003,.004),gold,'hand.L',12,6)
tube('Inner grip',(sx,sy+.06,sz-.07),(sx,sy+.06,sz+.07),.015,leather,'hand.L')
for z in [sz-.09,sz+.09]:box('Grip mounts',(sx,sy+.035,z),(.04,.045,.018),steel,'hand.L')
# Hollow conical helmet with nasal guard, no face/head geometry.
active='helmet';shell('Riveted conical helmet',[(1.70,.105,.095),(1.75,.108,.10),(1.81,.095,.09),(1.88,.065,.06),(1.96,.008,.008)],steel,'head')
ring('Helmet brow band',(0,0,1.715),.104,.006,gold,'head');box('Nasal guard',(0,-.10,1.69),(.018,.008,.12),steel,'head')
for i in range(16):
 t=i*math.tau/16;sphere('Brow rivet',(.105*math.cos(t),.096*math.sin(t),1.725),(.003,.003,.003),gold,'head',12,6)
# Aventail metallic textile shell with face opening rather than closed cylinder.
v=[];f=[]
for j in range(9):
 for i in range(33):
  t=-.3+i/32*(math.pi+.6);r=.105+j*.003;v.append((r*math.cos(t),r*math.sin(t),1.73-j*.021))
for j in range(8):
 for i in range(32):a=j*33+i;f.append((a,a+1,a+34,a+33))
mesh('Aventail base weave',v,f,steel,'head')
# Lamellar torso: hollow base with shaped rows of actual individual steel plates.
active='armor';shell('Cuirass inner shell',[(.92,.148,.095),(1.07,.143,.095),(1.25,.158,.098),(1.43,.176,.10),(1.50,.14,.09)],leather,'chest',40)
for row in range(8):
 z=1.00+row*.063;rx=.16+.043*max(0,(z-1.1)/.4);ry=.115
 for i in range(20):
  t=i*math.tau/20;o=box('Lamellar steel plate',(rx*math.cos(t),ry*math.sin(t),z),(.041,.009,.074),steel,'chest',.003);o.rotation_euler[2]=t+math.pi/2
# Hip protective panels and belt.
for i in range(12):
 t=i*math.tau/12;o=box('Skirt plate',(.175*math.cos(t),.13*math.sin(t),.88),(.07,.012,.18),steel,'hips');o.rotation_euler[2]=t+math.pi/2
shell('Leather waist belt',[(1.045,.166,.122),(1.08,.166,.122)],leather,'hips',48);box('Belt buckle',(0,-.13,1.063),(.05,.009,.032),gold,'hips')
# Flowing cape, physically thick surface, UV woven normal, graded skin weights.
active='cloak';v=[];f=[];nx=28;nz=36
for j in range(nz+1):
 q=j/nz;w=.20+.20*q
 for i in range(nx+1):
  u=i/nx*2-1;v.append((u*w,.13+.10*q+.024*math.cos(u*math.pi*5)*(.2+q),1.48-1.13*q+.015*math.cos(u*7)*q))
for j in range(nz):
 for i in range(nx):a=j*(nx+1)+i;f.append((a,a+1,a+nx+2,a+nx+1))
cape=mesh('Weighted woven cloak',v,f,red,None)
m=cape.modifiers.new('Cloth thickness','SOLIDIFY');m.thickness=.003;bpy.context.view_layer.objects.active=cape;bpy.ops.object.modifier_apply(modifier=m.name)
# Restore thickness-aware weights below, using current vertex Z.
for k in range(3):cape.vertex_groups.new(name='cape.'+str(k))
for vert in cape.data.vertices:
 q=max(0,min(2,(1.48-vert.co.z)/1.13*2));a=int(q);b=min(2,a+1);t=q-a;cape.vertex_groups[a].add([vert.index],1-t,'REPLACE')
 if b!=a:cape.vertex_groups[b].add([vert.index],t,'REPLACE')
# boots, bracers and gloves as matching pairs.
for side,x,bone in [('R',-.12,'foot.R'),('L',.12,'foot.L')]:
 active='boots';sphere('Leather boot toe.'+side,(x,-.065,.085),(.073,.15,.065),leather,bone);box('Layered sole.'+side,(x,-.055,.035),(.145,.28,.032),black,bone,.018)
 # tapered shafts centered at ankle
 o=shell('Boot shaft.'+side,[(.09,.062,.068),(.20,.052,.060),(.36,.071,.072),(.44,.076,.076)],leather,bone,32);o.location.x=x
 for k in range(7):
  ring('Boot wrap.'+side,(x,0,.19+k*.034),.064+k*.0015,.004,leather,bone)
for side,x,bone in [('R',-.37,'hand.R'),('L',.37,'hand.L')]:
 active='bracers';o=shell('Steel bracer.'+side,[(1.29,.043,.04),(1.39,.051,.044),(1.48,.057,.048)],steel,bone,32);o.location.x=x
 for z,r in [(1.30,.044),(1.46,.055)]:ring('Brass edging.'+side,(x,0,z),r,.004,gold,bone)
 active='gloves';sphere('Glove palm.'+side,(x,0,1.23),(.042,.025,.065),leather,bone)
 for k in range(4):
  xx=x+(k-1.5)*.018;tube('Glove finger.'+side,(xx,-.005,1.20),(xx,-.012,1.145+abs(k-1.5)*.008),.008,leather,bone,12);sphere('Fingertip.'+side,(xx,-.012,1.145+abs(k-1.5)*.008),(.008,.008,.008),leather,bone,12,6)
 tube('Glove thumb.'+side,(x-.035,-.005,1.25),(x-.06,-.01,1.20),.011,leather,bone,12)
active='pouch';box('Leather pouch body',(-.13,-.155,1.02),(.095,.045,.12),leather,'hips',.012);box('Fold-over pouch flap',(-.13,-.182,1.055),(.099,.008,.06),leather,'hips',.007);box('Pouch closure strap',(-.13,-.19,1.035),(.014,.006,.07),gold,'hips',.002)
# Apply transforms so all skin inverse binds agree; skin each rigid component to attachment bone.
for name,objects in parts.items():
 for o,bone in objects:
  bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
  if bone:g=o.vertex_groups.new(name=bone);g.add(list(range(len(o.data.vertices))),1,'REPLACE')
  mod=o.modifiers.new('Bogatyr skin','ARMATURE');mod.object=rig;o.parent=rig
# Gentle equipment motion test, not full-body combat animation.
for name in ['cape.0','cape.1','cape.2']:
 b=rig.pose.bones[name];b.rotation_mode='XYZ'
 for frame,angle in [(1,0),(25,.08),(50,-.06),(75,0)]:b.rotation_euler[0]=angle;b.keyframe_insert(data_path='rotation_euler',frame=frame)
bpy.context.scene.frame_start=1;bpy.context.scene.frame_end=75;bpy.context.scene.frame_set(1)
# Export each item with same rig and embedded PBR textures, plus runner exports assembly.
for name,objects in parts.items():
 bpy.ops.object.select_all(action='DESELECT');rig.select_set(True)
 for o,_ in objects:o.select_set(True)
 bpy.context.view_layer.objects.active=rig
 bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),export_format='GLB',use_selection=True,export_animations=True)
bpy.ops.object.select_all(action='SELECT')

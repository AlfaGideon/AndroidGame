# Anatomical bogatyr base built with pinned MPFB2, not primitive-based anatomy.
import bpy, sys, os, pathlib, math, json
OUT=pathlib.Path(sys.argv[sys.argv.index('--')+1]).resolve()
source=pathlib.Path(os.environ['MPFB_SOURCE']).resolve()
import addon_utils, importlib
# Install as a genuine Blender extension namespace; MPFB 2.x requires this.
bpy.context.preferences.extensions.repos.new(name='Bastion MPFB source',module='bastion_local',custom_directory=str(source/'src'))
package='bl_ext.bastion_local.mpfb'
addon_utils.enable(package,default_set=True,persistent=True)
assert package in bpy.context.preferences.addons,'MPFB extension did not initialize'
HumanService=importlib.import_module(package+'.services.humanservice').HumanService
TargetService=importlib.import_module(package+'.services.targetservice').TargetService
macro=TargetService.get_default_macro_info_dict()
macro.update(gender=1.0,age=.42,muscle=.80,weight=.58,height=.65,proportions=.55)
macro['race']={'caucasian':1.0,'african':0.0,'asian':0.0}
body=HumanService.create_human(macro_detail_dict=macro)
body.name='Bogatyr anatomical base MPFB'
rig=HumanService.add_builtin_rig(body,'default',import_weights=True)
assert rig is not None,'MPFB rig generation failed'
rig.name='Bogatyr full human rig';rig.show_in_front=True
assert len(rig.data.bones)>100,'Incomplete rig'
# Freeze active macro target mix; avoid shipping dozens of construction morphs.
bpy.ops.object.select_all(action='DESELECT');body.select_set(True);bpy.context.view_layer.objects.active=body
if body.data.shape_keys:bpy.ops.object.shape_key_remove(all=True,apply_mix=True)
# Apply helpers mask, retaining interpolated MPFB weights on visible anatomy.
for mod in list(body.modifiers):
 if mod.type=='MASK':bpy.ops.object.modifier_apply(modifier=mod.name)
# Opaque neutral mannequin avoids pretending this is a final skin texture.
def material(name,color,roughness=.6):
 m=bpy.data.materials.new(name);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=roughness;return m
skin=material('Neutral clay anatomical study',(.34,.40,.44));shorts=material('Fitted training shorts',(.025,.045,.075),.85)
body.data.materials.clear();body.data.materials.append(skin);body.data.materials.append(shorts)
zmin=min(v.co.z for v in body.data.vertices);zmax=max(v.co.z for v in body.data.vertices);height=zmax-zmin
for poly in body.data.polygons:
 z=sum(body.data.vertices[i].co.z for i in poly.vertices)/len(poly.vertices)
 if zmin+.40*height<z<zmin+.56*height:poly.material_index=1
 poly.use_smooth=True
# Skinning validation before subdivision. All body vertices must have deform weights.
deform={g.index for g in body.vertex_groups if g.name in rig.data.bones}
unweighted=sum(not any(g.group in deform and g.weight>.00001 for g in v.groups) for v in body.data.vertices)
assert unweighted==0,f'{unweighted} body vertices have no skin weights'
# Short isolated test animations, not a finished motion-capture set.
def action(name,rotations):
 rig.animation_data_create();rig.animation_data.action=None
 for bone_name,axis,angle in rotations:
  b=rig.pose.bones.get(bone_name)
  assert b is not None,bone_name
  b.rotation_mode='XYZ'
  for frame,value in [(1,0),(20,angle),(40,0)]:
   b.rotation_euler[axis]=value;b.keyframe_insert(data_path='rotation_euler',frame=frame,group=bone_name)
 act=rig.animation_data.action;act.name=name
 track=rig.animation_data.nla_tracks.new();track.name=name;track.strips.new(name,1,act);track.mute=True
 rig.animation_data.action=None
 for b in rig.pose.bones:b.rotation_euler=(0,0,0)
 return track
tracks=[]
tracks.append(action('Elbow flexion test',[('lowerarm01.L',0,-.65),('lowerarm01.R',0,-.65)]))
tracks.append(action('Finger grip test',[(f'finger{i}-{j}.R',0,-.5) for i in range(1,6) for j in range(1,4)]))
tracks.append(action('Knee flexion test',[('lowerleg01.L',0,.55)]))
# Enable NLA tracks for export, each track becomes its own animation.
for track in tracks:track.mute=False
bpy.context.scene.frame_start=1;bpy.context.scene.frame_end=40;bpy.context.scene.frame_set(1)

# Materials and geometric craft helpers.
parts={};active="details"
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
import bmesh, numpy as np
from mathutils.bvhtree import BVHTree
from mathutils import Vector
# Actual UV skin map rasterized from MPFB anatomical UVs using surface coordinates.
# This is a procedural first-pass complexion, not a photographic skin scan.
N=512;skinmap=np.empty((N,N,4),dtype=np.float32);skinmap[:]=(.64,.42,.29,1)
body.data.calc_loop_triangles();uvdata=body.data.uv_layers.active.data
for tri in body.data.loop_triangles:
 uvs=np.array([uvdata[i].uv[:] for i in tri.loops])* (N-1)
 xyz=np.array([body.data.vertices[i].co[:] for i in tri.vertices])
 lo=np.maximum(np.floor(uvs.min(axis=0)).astype(int),0);hi=np.minimum(np.ceil(uvs.max(axis=0)).astype(int),N-1)
 if np.any(hi<lo):continue
 yy,xx=np.mgrid[lo[1]:hi[1]+1,lo[0]:hi[0]+1];a,b,c=uvs
 den=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1])
 if abs(den)<1e-9:continue
 w0=((b[1]-c[1])*(xx-c[0])+(c[0]-b[0])*(yy-c[1]))/den;w1=((c[1]-a[1])*(xx-c[0])+(a[0]-c[0])*(yy-c[1]))/den;w2=1-w0-w1
 mask=(w0>=-.01)&(w1>=-.01)&(w2>=-.01);p=w0[...,None]*xyz[0]+w1[...,None]*xyz[1]+w2[...,None]*xyz[2]
 variation=.018*np.sin(p[...,0]*95)*np.sin(p[...,2]*119)+.008*np.sin(p[...,1]*750+p[...,2]*400)
 color=np.stack([.64+variation,.42+variation*.7,.29+variation*.5,np.ones_like(variation)],axis=-1)
 skinmap[lo[1]:hi[1]+1,lo[0]:hi[0]+1][mask]=color[mask]
im=bpy.data.images.new('Bogatyr skin albedo UV 512',width=N,height=N);im.pixels[:]=skinmap.ravel();im.pack()
skin.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.64,.42,.29,1)
t=skin.node_tree.nodes.new('ShaderNodeTexImage');t.image=im;skin.node_tree.links.new(t.outputs['Color'],skin.node_tree.nodes.get('Principled BSDF').inputs['Base Color'])
# Remove mannequin shorts material region, the actual trousers cover it now.
for poly in body.data.polygons:poly.material_index=0
skin.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.56
hairmat=mat('Chestnut hair and beard',(.052,.021,.009),0,.83)
linen=mat('Natural linen collar',(.32,.27,.18),0,.95)
chain=mat('Riveted chainmail',(.18,.21,.23),.8,.49)
# Embedded normal map shared by metal mail; no procedural-only shader nodes.
mailimg=bpy.data.images.new('Mail ring tangent normal',width=128,height=128);px=[]
for j in range(128):
 for i in range(128):
  x=(i%16)/16-.5;y=(j%16)/16-.5;r=math.sqrt(x*x+y*y);wave=math.sin((r-.3)*25)*.25;px.extend((.5+wave*x,.5+wave*y,.94,1))
mailimg.pixels[:]=px;mailimg.colorspace_settings.name='Non-Color';mailimg.pack()
t=chain.node_tree.nodes.new('ShaderNodeTexImage');t.image=mailimg;n=chain.node_tree.nodes.new('ShaderNodeNormalMap');n.inputs['Strength'].default_value=.45;chain.node_tree.links.new(t.outputs['Color'],n.inputs['Color']);chain.node_tree.links.new(n.outputs['Normal'],chain.node_tree.nodes.get('Principled BSDF').inputs['Normal'])
H=height;z0=zmin;eye=(rig.data.bones['eye.L'].head_local+rig.data.bones['eye.R'].head_local)/2
# Region garments preserve original MPFB UVs and all body/finger weights.
def garment(name,predicate,material,offset=.008,thickness=.003,subdivide=1):
 o=body.copy();o.data=body.data.copy();o.name=name;bpy.context.collection.objects.link(o)
 bm=bmesh.new();bm.from_mesh(o.data);bm.faces.ensure_lookup_table()
 if name=='Finger weighted leather gloves':
  deform_layer=bm.verts.layers.deform.active
  hand_groups={g.index for g in body.vertex_groups if g.name.startswith(('finger','metacarpal','wrist'))}
  doomed=[f for f in bm.faces if sum(sum(w for g,w in v[deform_layer].items() if g in hand_groups) for v in f.verts)/len(f.verts)<.35]
 else:doomed=[f for f in bm.faces if not predicate(f.calc_center_median())]
 bmesh.ops.delete(bm,geom=doomed,context='FACES');bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS');bm.normal_update()
 for v in bm.verts:v.co+=v.normal*offset
 bm.to_mesh(o.data);bm.free();o.data.materials.clear();o.data.materials.append(material)
 for f in o.data.polygons:f.material_index=0;f.use_smooth=True
 bpy.context.view_layer.objects.active=o;bpy.ops.object.select_all(action='DESELECT');o.select_set(True)
 if subdivide:
  m=o.modifiers.new('Tailored smooth surface','SUBSURF');m.levels=subdivide
  while list(o.modifiers).index(m)>0:bpy.ops.object.modifier_move_up(modifier=m.name)
  bpy.ops.object.modifier_apply(modifier=m.name)
 if thickness:
  m=o.modifiers.new('Fabric or leather thickness','SOLIDIFY');m.thickness=thickness
  while list(o.modifiers).index(m)>0:bpy.ops.object.modifier_move_up(modifier=m.name)
  bpy.ops.object.modifier_apply(modifier=m.name)
 return o
# Head/hands excluded by spatial envelopes; sleeves follow the A-pose arms.
handx=max(abs(rig.data.bones['finger3-1.L'].head_local.x),abs(rig.data.bones['finger3-1.R'].head_local.x))*.87
shirt=garment('Fitted mail tunic and sleeves',lambda p:z0+.51*H<p.z<z0+.86*H and abs(p.x)<handx,chain,.012,.004)
pants=garment('Fitted dark wool trousers',lambda p:z0+.12*H<p.z<z0+.56*H,black,.007,.004)
boots=garment('Fitted leather boots',lambda p:p.z<z0+.245*H,leather,.015,.005)
bracers=garment('Fitted steel forearm bracers',lambda p:handx*.64<abs(p.x)<handx*.98 and p.z>z0+.58*H,steel,.024,.004)
gloves=garment('Finger weighted leather gloves',lambda p:abs(p.x)>handx,leather,.004,.002)
# Soften anatomical toe ridges into leather toe-box silhouettes.
bm=bmesh.new();bm.from_mesh(boots.data)
sole=[v for v in bm.verts if v.co.z<z0+.075*H]
for _ in range(10):bmesh.ops.smooth_vert(bm,verts=sole,factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
for v in sole:v.co.z=max(v.co.z,z0+.008)
bm.to_mesh(boots.data);bm.free()
# Hair/beard are fitted surface shells, not balls glued to the face.
hair=garment('Fitted chestnut hair',lambda p:p.z>eye.z+.065 or (p.z>eye.z-.035 and p.y>eye.y+.045),hairmat,.004,.003)
beard=garment('Short fitted beard',lambda p:eye.z-.165<p.z<eye.z-.105+min(abs(p.x)/.09,1)*.060 and p.y<eye.y+.025 and abs(p.x)<.095,hairmat,.007,.003)

# Fine tapered strands soften the fitted beard silhouette; nose and lips remain bare.
import random
rng=random.Random(72);vv=[];ff=[]
for vert in beard.data.vertices:
 if rng.random()>.55:continue
 p=vert.co+vert.normal*.0015;length=rng.uniform(.004,.012);width=.00035
 a=len(vv);vv.extend([tuple(p+Vector((-width,0,0))),tuple(p+Vector((width,0,0))),tuple(p+Vector((0,-.001,-length)))])
 ff.append((a,a+1,a+2))
active='face';mesh('Beard fine fibers',vv,ff,hairmat,'head')
# A short separate moustache, rather than a solid mask over the nose and mouth.
moustache=garment('Fitted moustache',lambda p:eye.z-.092<p.z<eye.z-.074 and abs(p.x)<.041 and p.y<eye.y-.004,hairmat,.003,.001)
# Constructed leather soles distinguish boots from bare anatomical feet.
active='boots'
for side,sign in [('L',1),('R',-1)]:
 pts=[v.co for v in body.data.vertices if v.co.z<z0+.040*H and v.co.x*sign>0]
 if pts:
  low=Vector(tuple(min(v[i] for v in pts) for i in range(3)));high=Vector(tuple(max(v[i] for v in pts) for i in range(3)))
  center=(low+high)/2;center.z=z0+.012
  box('Leather outsole.'+side,center,(high.x-low.x+.018,high.y-low.y+.022,.022),black,'foot.'+side,.009)

# Eyeballs and irises follow the original MPFB eye bones.
active='face'
for side in ['L','R']:
 c=rig.data.bones['eye.'+side].head_local
 sphere('Sclera.'+side,c,(.0118,.0118,.0118),mat('Eye ivory.'+side,(.66,.65,.58),0,.24),'eye.'+side,32,16)
 sphere('Iris.'+side,(c.x,c.y-.0109,c.z),(.0055,.0015,.0055),mat('Grey green iris.'+side,(.05,.095,.07),0,.28),'eye.'+side,32,16)
 sphere('Pupil.'+side,(c.x,c.y-.0122,c.z),(.0025,.0008,.0025),black,'eye.'+side,24,12)
 tube('Eyebrow.'+side,(c.x-.020,c.y-.012,c.z+.024),(c.x+.020,c.y-.009,c.z+.027),.003,hairmat,'head',16)
# Torso plates ray-fit to body, rather than a floating generic cylinder.
bvh=BVHTree.FromObject(body,bpy.context.evaluated_depsgraph_get())
active='armor'
for row in range(9):
 z=z0+H*(.565+row*.023)
 for col in range(-4,5):
  x=col*.037;hit=bvh.ray_cast(Vector((x,-2,z)),Vector((0,1,0)))
  if hit[0] is None:continue
  p=hit[0];o=box('Fitted lamellar chest plate',(p.x,p.y-.027,p.z),(.036,.009,.052),steel,'spine03',.003)
  # A small brass rivet per plate, useful visible scale detail.
  sphere('Lamellar rivet',(p.x,p.y-.033,p.z+.017),(.002,.002,.002),gold,'spine03',12,6)
# Properly body-sized belt and pouch.
z=z0+H*.56;points=[v.co for v in body.data.vertices if abs(v.co.z-z)<.013 and abs(v.co.x)<.25]
rx=max(abs(v.x) for v in points)+.022;ry=max(abs(v.y) for v in points)+.022
shell('Fitted leather belt',[(z-.022,rx,ry),(z+.022,rx,ry)],leather,'spine05')
box('Brass belt buckle',(0,-ry-.005,z),(.055,.012,.037),gold,'spine05')
active='pouch';box('Belt pouch',(-rx*.7,-ry-.025,z-.055),(.09,.045,.11),leather,'spine05',.009);box('Pouch flap',(-rx*.7,-ry-.052,z-.025),(.092,.008,.05),leather,'spine05',.005)
# Helmet sized to actual head; nasal guard and brow are separate solid metal.
active='helmet';top=zmax;helmetbase=eye.z+.043
skull=[v.co for v in body.data.vertices if v.co.z>z0+.94*H]
cy=sum(v.y for v in skull)/len(skull)
o=shell('Fitted conical helmet',[(helmetbase,.108,.112),(top-.015,.098,.104),(top+.08,.012,.014),(top+.10,.002,.002)],steel,'head');o.location.y=cy
ring('Helmet brass brow',(0,cy,helmetbase),.110,.004,gold,'head')
box('Helmet nasal guard',(0,eye.y-.031,eye.z+.005),(.014,.006,.11),steel,'head',.002)
# Cape: weighted to real spine bones, with a separate animated hem chain.
active='cloak';shoulder=z0+H*.81
bpy.ops.object.select_all(action='DESELECT');rig.select_set(True);bpy.context.view_layer.objects.active=rig;bpy.ops.object.mode_set(mode='EDIT')
for i in range(3):
 b=rig.data.edit_bones.new('cape.'+str(i));b.head=(0,.14,shoulder-i*.27);b.tail=(0,.19,shoulder-(i+1)*.27);b.parent=rig.data.edit_bones['spine02' if i==0 else 'cape.'+str(i-1)]
bpy.ops.object.mode_set(mode='OBJECT')
v=[];f=[];nx=32;nz=40
for j in range(nz+1):
 q=j/nz
 for i in range(nx+1):
  u=i/nx*2-1;v.append((u*(.22+.15*q),.15+.12*q+.025*math.cos(u*15)*q,shoulder-.90*q))
for j in range(nz):
 for i in range(nx):a=j*(nx+1)+i;f.append((a,a+1,a+nx+2,a+nx+1))
cape=mesh('Crimson fitted cloak',v,f,red,None)
for i in range(3):cape.vertex_groups.new(name='cape.'+str(i))
for vert in cape.data.vertices:
 q=min(2,max(0,(shoulder-vert.co.z)/.9*2));a=int(q);t=q-a;cape.vertex_groups[a].add([vert.index],1-t,'REPLACE')
 if a<2:cape.vertex_groups[a+1].add([vert.index],t,'REPLACE')
# Bind crafted rigid details to the actual 166-bone rig.
for objects in parts.values():
 for o,bone in objects:
  bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o;bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
  if bone:
   assert bone in rig.data.bones,bone
   g=o.vertex_groups.new(name=bone);g.add(list(range(len(o.data.vertices))),1,'REPLACE')
  m=o.modifiers.new('Human skeleton skin','ARMATURE');m.object=rig;o.parent=rig
# Hidden body under full costume is masked out like a game character outfit.
# Keep head/neck and hands for current garment boundary transitions.
bm=bmesh.new();bm.from_mesh(body.data)
covered=[f for f in bm.faces if f.calc_center_median().z<z0+.81*H and abs(f.calc_center_median().x)<handx*.99]
bmesh.ops.delete(bm,geom=covered,context='FACES');bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS');bm.to_mesh(body.data);bm.free()
# Smooth body after all fitted clothing copies were made from original topology.
bpy.context.view_layer.objects.active=body
sub=body.modifiers.new('Human skin smoothing','SUBSURF');sub.levels=1
while list(body.modifiers).index(sub)>0:bpy.ops.object.modifier_move_up(modifier=sub.name)
bpy.ops.object.modifier_apply(modifier=sub.name)
bpy.context.scene.frame_set(1)
# All exported models are assemblies of body + fitted apparel, not old 11-bone kit.
bpy.ops.object.select_all(action='SELECT')
bpy.ops.export_scene.gltf(filepath=str(OUT/'bogatyr-dressed.glb'),export_format='GLB',export_animations=True,export_morph=False)
(OUT/'provenance.json').write_text(json.dumps({'generator':'MPFB2 plus fitted garment surface extraction and original crafted details','revision':'3dd4b202ab5c2f1ac47e391d89302e0258ca3803','assetLicense':'CC0-1.0 for bundled MPFB base','status':'First fitted costume study; procedural skin albedo, not final hand-painted likeness. No sword/shield held yet.','rigBones':len(rig.data.bones)},indent=2))

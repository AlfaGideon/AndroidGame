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
# Put subdivision ahead of armature. Applied geometry carries interpolated weights.
sub=body.modifiers.new('Anatomical surface smoothing','SUBSURF');sub.levels=1;sub.render_levels=1
bpy.context.view_layer.objects.active=body
while list(body.modifiers).index(sub)>0:bpy.ops.object.modifier_move_up(modifier=sub.name)
bpy.ops.object.modifier_apply(modifier=sub.name)
# Save a phone-friendly base, then a denser source for close-up review.
def export(name):
 bpy.ops.object.select_all(action='DESELECT');body.select_set(True);rig.select_set(True);bpy.context.view_layer.objects.active=rig
 bpy.ops.export_scene.gltf(filepath=str(OUT/name),export_format='GLB',use_selection=True,export_animations=True,export_morph=False)
export('body-mobile.glb')
# Transparent fitting guide uses actual body surface and same rig.
bs=skin.node_tree.nodes.get('Principled BSDF');bs.inputs['Alpha'].default_value=.24
if hasattr(skin,'surface_render_method'):skin.surface_render_method='DITHERED'
if hasattr(skin,'blend_method'):skin.blend_method='BLEND'
export('body-fitting-guide.glb')
bs.inputs['Alpha'].default_value=1
if hasattr(skin,'blend_method'):skin.blend_method='OPAQUE'
bpy.context.view_layer.objects.active=body
sub=body.modifiers.new('Close-up sculpt base density','SUBSURF');sub.levels=1;sub.render_levels=1
while list(body.modifiers).index(sub)>0:bpy.ops.object.modifier_move_up(modifier=sub.name)
bpy.ops.object.modifier_apply(modifier=sub.name)
export('body-detail.glb')
# Leave detailed body and rig in scene for runner's model.glb / scene.blend.
(OUT/'provenance.json').write_text(json.dumps({'generator':'makehumancommunity/mpfb2','revision':'3dd4b202ab5c2f1ac47e391d89302e0258ca3803','assetLicense':'CC0-1.0 (MPFB bundled assets)','codeLicense':'GPL-3.0-or-later (MPFB code, external dependency)','macro':macro,'rigBones':len(rig.data.bones),'baseUnweightedVertices':unweighted,'status':'Anatomical base only. Not final bogatyr face, skin, hair or fitted armor.'},indent=2))

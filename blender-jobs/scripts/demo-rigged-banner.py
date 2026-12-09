# DEMONSTRATION ONLY: rigged cloth banner, not finished bogatyr equipment.
import bpy, math
from mathutils import Vector

def material(name,color,metal=0,rough=.6):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*color,1);bs.inputs['Metallic'].default_value=metal;bs.inputs['Roughness'].default_value=rough
    return m
cloth=material('Crimson woven cloth',(.32,.018,.028),rough=.85)
gold=material('Brass pole',(.48,.28,.065),.8,.3)
# Real geometry and skin weights, not an image plane texture.
verts=[];faces=[];nx=32;nz=40
for j in range(nz+1):
    for i in range(nx+1):
        x=i/nx;z=2-j/nz*1.4;y=.04*math.sin(x*10+j*.13)*x
        verts.append((x,y,z))
for j in range(nz):
    for i in range(nx):
        a=j*(nx+1)+i;faces.append((a,a+1,a+nx+2,a+nx+1))
mesh=bpy.data.meshes.new('Cloth grid');mesh.from_pydata(verts,[],faces);mesh.update()
obj=bpy.data.objects.new('Animated cloth',mesh);bpy.context.collection.objects.link(obj);obj.data.materials.append(cloth)
for p in mesh.polygons:p.use_smooth=True
armdata=bpy.data.armatures.new('BannerRig');arm=bpy.data.objects.new('BannerRig',armdata);bpy.context.collection.objects.link(arm);bpy.context.view_layer.objects.active=arm;arm.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
for k in range(5):
    b=armdata.edit_bones.new('cloth_'+str(k));b.head=(k*.2,0,2);b.tail=((k+1)*.2,0,2)
    if k:b.parent=armdata.edit_bones['cloth_'+str(k-1)];b.use_connect=True
bpy.ops.object.mode_set(mode='OBJECT')
for k in range(5):obj.vertex_groups.new(name='cloth_'+str(k))
for n,(x,y,z) in enumerate(verts):
    f=min(x/.2,4);left=int(f);right=min(left+1,4);t=f-left
    obj.vertex_groups[left].add([n],1-t,'REPLACE')
    if right!=left:obj.vertex_groups[right].add([n],t,'REPLACE')
mod=obj.modifiers.new('Skin','ARMATURE');mod.object=arm;obj.parent=arm
solid=obj.modifiers.new('Cloth thickness','SOLIDIFY');solid.thickness=.004
for k in range(1,5):
    b=arm.pose.bones['cloth_'+str(k)];b.rotation_mode='XYZ'
    for frame,angle in [(1,0),(25,.15),(50,-.15),(75,0)]:
        b.rotation_euler[0]=angle*math.sin(k);b.keyframe_insert(data_path='rotation_euler',frame=frame)
bpy.context.scene.frame_start=1;bpy.context.scene.frame_end=75;bpy.context.scene.frame_set(1)
bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=.025,depth=2.2,location=(0,0,1.1));bpy.context.object.name='Pole';bpy.context.object.data.materials.append(gold)

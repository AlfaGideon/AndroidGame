"""Runs inside Blender. Exports a scene snapshot plus review artifacts."""
import bpy, json, math, pathlib, runpy, sys, traceback, os, struct
from mathutils import Vector
folder = pathlib.Path(sys.argv[sys.argv.index('--')+1]).resolve()
try:
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
    runpy.run_path(str(folder/'job.py'), run_name='__main__')
    meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
    if not meshes: raise RuntimeError('Job produced no meshes')
    deps=bpy.context.evaluated_depsgraph_get()
    report={'blender':bpy.app.version_string,'objects':[], 'animations': [a.name for a in bpy.data.actions]}
    points=[]
    for obj in meshes:
        ev=obj.evaluated_get(deps); mesh=ev.to_mesh();mesh.calc_loop_triangles()
        report['objects'].append({'name':obj.name,'vertices':len(mesh.vertices),'edges':len(mesh.edges),'triangles':len(mesh.loop_triangles),'materials':[m.name for m in obj.data.materials if m],'armature':any(m.type=='ARMATURE' for m in obj.modifiers)})
        points += [obj.matrix_world @ Vector(c) for c in obj.bound_box]
        ev.to_mesh_clear()
    report['bones']=sum(len(o.data.bones) for o in bpy.context.scene.objects if o.type=='ARMATURE')
    report['totalEdges']=sum(x['edges'] for x in report['objects'])
    limit=int(os.environ.get('BLENDER_EDGE_LIMIT','60000'))
    if not 1000<=limit<=1000000: raise RuntimeError('Invalid edge limit')
    report['edgeLimit']=limit
    if report['totalEdges'] > limit: raise RuntimeError(f'Scene exceeds {limit} evaluated edges')
    # Save/export only model, not review lights/camera.
    bpy.ops.wm.save_as_mainfile(filepath=str(folder/'scene.blend'))
    bpy.ops.export_scene.gltf(filepath=str(folder/'model.glb'), export_format='GLB', export_animations=True)
    low=Vector(tuple(min(p[i] for p in points) for i in range(3)));high=Vector(tuple(max(p[i] for p in points) for i in range(3)))
    center=(low+high)/2;radius=max((high-low).length/2,.1)
    camdata=bpy.data.cameras.new('ReviewCamera');camera=bpy.data.objects.new('ReviewCamera',camdata);bpy.context.collection.objects.link(camera)
    camera.location=center+Vector((1.6,-2.7,1.4))*radius
    camera.rotation_euler=(center-camera.location).to_track_quat('-Z','Y').to_euler();camdata.type='ORTHO';camdata.ortho_scale=radius*2.6;bpy.context.scene.camera=camera
    for name,offset,power,size in [('Key',(2,-3,4),700,4),('Fill',(-3,-1,2),400,3),('Rim',(1,3,3),900,2)]:
        data=bpy.data.lights.new(name,'AREA');data.energy=power*max(radius*radius,.1);data.shape='DISK';data.size=size*radius
        light=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(light);light.location=center+Vector(offset)*radius;light.rotation_euler=(center-light.location).to_track_quat('-Z','Y').to_euler()
    scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=24
    scene.world.color=(.16,.16,.16);scene.render.resolution_x=900;scene.render.resolution_y=900;scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='PNG';scene.render.filepath=str(folder/'preview.png');bpy.ops.render.render(write_still=True)
    # Inspect actual binary exports, not merely Blender scene state.
    report['exports']=[]
    for exported in sorted(folder.glob('*.glb')):
        raw=exported.read_bytes()
        magic,version,length=struct.unpack_from('<III',raw)
        if magic!=0x46546c67 or version!=2 or length!=len(raw):raise RuntimeError('Invalid GLB '+exported.name)
        size,kind=struct.unpack_from('<II',raw,12)
        if kind!=0x4e4f534a:raise RuntimeError('Missing JSON '+exported.name)
        gltf=json.loads(raw[20:20+size])
        primitives=[p for m in gltf.get('meshes',[]) for p in m.get('primitives',[])]
        record={'file':exported.name,'bytes':len(raw),'skinJoints':[len(s.get('joints',[])) for s in gltf.get('skins',[])],'animations':[a.get('name','') for a in gltf.get('animations',[])],'allPrimitivesWeighted':all('JOINTS_0' in p.get('attributes',{}) and 'WEIGHTS_0' in p.get('attributes',{}) for p in primitives),'alphaModes':[m.get('alphaMode','OPAQUE') for m in gltf.get('materials',[])]}
        report['exports'].append(record)
        if exported.name.startswith('body-'):
            if not primitives or not record['skinJoints'] or max(record['skinJoints'])<100 or not record['allPrimitivesWeighted'] or len(record['animations'])<3:raise RuntimeError('Incomplete anatomical GLB '+exported.name)
            if exported.name=='body-fitting-guide.glb' and 'BLEND' not in record['alphaModes']:raise RuntimeError('Guide transparency missing')
    (folder/'report.json').write_text(json.dumps(report,indent=2))
    image=bpy.data.images.load(str(folder/'preview.png'));image.scale(512,512)
    scene.render.image_settings.file_format='JPEG';scene.render.image_settings.quality=85
    image.save_render(str(folder/'feedback.jpg'),scene=scene)
    # A separate portrait makes face and helmet defects visible in review.
    humanrig=next((o for o in scene.objects if o.type=='ARMATURE' and 'eye.L' in o.data.bones and 'eye.R' in o.data.bones),None)
    if humanrig:
        eye=humanrig.matrix_world @ ((humanrig.data.bones['eye.L'].head_local+humanrig.data.bones['eye.R'].head_local)/2)
        target=eye+Vector((0,0,-.02));camera.location=target+Vector((.12,-1,.04));camera.rotation_euler=(target-camera.location).to_track_quat('-Z','Y').to_euler();camdata.ortho_scale=.43
        scene.render.image_settings.file_format='PNG';scene.render.filepath=str(folder/'face.png');bpy.ops.render.render(write_still=True)
        image=bpy.data.images.load(str(folder/'face.png'));image.scale(512,512);scene.render.image_settings.file_format='JPEG';image.save_render(str(folder/'face-feedback.jpg'),scene=scene)

except Exception:
    (folder/'report.json').write_text(json.dumps({'error':traceback.format_exc()},indent=2));traceback.print_exc();sys.exit(1)

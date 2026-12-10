"""
Bastion Chronicles — chibi bogatyr (Russian knight) builder.

Runs headless inside Blender:
    blender -b --python tools/blender/knight.py -- --out dist

Builds a stylized low-poly chibi knight from primitives, rigs it,
bakes idle/attack/hit/death clips, exports assets/models/knight.glb
and renders preview images for inspection.

Coordinate system: Blender Z-up, character faces -Y, 1 unit = 1 meter.
Height is 1.2 m by default (chibi, ~3 heads tall).
"""

import argparse
import math
import os
import sys
import traceback
from math import radians

import bpy
import bmesh
from mathutils import Vector

# --------------------------------------------------------------------------
# CLI
# --------------------------------------------------------------------------


def parse_args():
    argv = sys.argv
    argv = argv[argv.index("--") + 1:] if "--" in argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--out", default="dist")
    p.add_argument("--height", type=float, default=1.2)
    p.add_argument("--samples", type=int, default=32)
    p.add_argument("--no-render", action="store_true")
    return p.parse_args(argv)


ARGS = parse_args()
OUT_DIR = os.path.abspath(ARGS.out)
os.makedirs(OUT_DIR, exist_ok=True)


# --------------------------------------------------------------------------
# Scene reset
# --------------------------------------------------------------------------

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 24
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1.0


# --------------------------------------------------------------------------
# Materials
# --------------------------------------------------------------------------


def make_material(name, rgb, metallic=0.0, roughness=0.6, emission=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = False
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*rgb, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emission > 0.0:
        bsdf.inputs["Emission Color"].default_value = (*rgb, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission
    mat.diffuse_color = (*rgb, 1.0)
    return mat


MATS = {
    "steel": make_material("Steel", (0.62, 0.65, 0.70), 0.92, 0.34),
    "darksteel": make_material("DarkSteel", (0.26, 0.28, 0.32), 0.9, 0.42),
    "gold": make_material("Gold", (0.96, 0.62, 0.06), 1.0, 0.24),
    "leather": make_material("Leather", (0.30, 0.17, 0.09), 0.0, 0.72),
    "red": make_material("Cape", (0.45, 0.07, 0.09), 0.0, 0.85),
    "skin": make_material("Skin", (0.86, 0.63, 0.49), 0.0, 0.62),
    "hair": make_material("Hair", (0.16, 0.10, 0.06), 0.0, 0.82),
    "wood": make_material("Wood", (0.42, 0.24, 0.11), 0.0, 0.7),
    "eye": make_material("Eye", (0.03, 0.02, 0.02), 0.0, 0.35),
}


# --------------------------------------------------------------------------
# Primitive helpers
# --------------------------------------------------------------------------

PARTS = []  # (object, bone) for skinning sanity checks


def _finish(obj, name, mat, bone, smooth=False):
    obj.name = name
    obj.data.name = name
    if mat is not None:
        obj.data.materials.append(mat)
    if smooth:
        for poly in obj.data.polygons:
            poly.use_smooth = True
    if bone:
        vg = obj.vertex_groups.new(name=bone)
        vg.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
    PARTS.append(obj)
    return obj


def _bake_transform(obj):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    obj.select_set(False)


def sphere(name, loc, r, mat, bone, scale=(1, 1, 1), seg=12, rings=8,
           rot=(0, 0, 0), smooth=True):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=seg, ring_count=rings, radius=r, location=loc,
        rotation=tuple(radians(a) for a in rot))
    o = bpy.context.object
    o.scale = scale
    _bake_transform(o)
    return _finish(o, name, mat, bone, smooth)


def cylinder(name, loc, r, depth, mat, bone, rot=(0, 0, 0),
             scale=(1, 1, 1), verts=12, smooth=False):
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=verts, radius=r, depth=depth, location=loc,
        rotation=tuple(radians(a) for a in rot))
    o = bpy.context.object
    o.scale = scale
    _bake_transform(o)
    return _finish(o, name, mat, bone, smooth)


def cone(name, loc, r1, r2, depth, mat, bone, rot=(0, 0, 0),
         scale=(1, 1, 1), verts=12, smooth=False):
    bpy.ops.mesh.primitive_cone_add(
        vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc,
        rotation=tuple(radians(a) for a in rot))
    o = bpy.context.object
    o.scale = scale
    _bake_transform(o)
    return _finish(o, name, mat, bone, smooth)


def cube(name, loc, scale, mat, bone, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(
        size=1.0, location=loc, rotation=tuple(radians(a) for a in rot))
    o = bpy.context.object
    o.scale = scale
    _bake_transform(o)
    return _finish(o, name, mat, bone)


def torus(name, loc, major, minor, mat, bone, rot=(0, 0, 0),
          scale=(1, 1, 1), maj_seg=20, min_seg=6, smooth=True):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major, minor_radius=minor, major_segments=maj_seg,
        minor_segments=min_seg, location=loc,
        rotation=tuple(radians(a) for a in rot))
    o = bpy.context.object
    o.scale = scale
    _bake_transform(o)
    return _finish(o, name, mat, bone, smooth)


def solidify(obj, thickness):
    mod = obj.modifiers.new("Thickness", "SOLIDIFY")
    mod.thickness = thickness
    mod.offset = 0.0
    return obj


def arc_band(name, z0, z1, r0, r1, a_start, a_end, segments, mat, bone,
             thickness=0.01):
    """Open arc shell (e.g. chainmail aventail) around the Z axis."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    ring0, ring1 = [], []
    for i in range(segments + 1):
        t = i / segments
        a = radians(a_start + (a_end - a_start) * t)
        ring0.append(bm.verts.new((r0 * math.cos(a), r0 * math.sin(a), z0)))
        ring1.append(bm.verts.new((r1 * math.cos(a), r1 * math.sin(a), z1)))
    for i in range(segments):
        bm.faces.new((ring0[i], ring0[i + 1], ring1[i + 1], ring1[i]))
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    solidify(o, thickness)
    return _finish(o, name, mat, bone, smooth=True)


def cape_mesh():
    """Grid cape hanging from the shoulders, weighted across three bones."""
    name = "Cape"
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    nx, nz = 7, 10
    grid = []
    for iz in range(nz):
        t = iz / (nz - 1)
        z = 0.75 - 0.47 * t
        y = 0.13 + 0.14 * t * t
        half_w = 0.15 + 0.11 * t
        row = []
        for ix in range(nx):
            u = ix / (nx - 1) * 2.0 - 1.0
            wave = 0.012 * math.sin(t * math.pi * 2.0 + u * 1.4)
            row.append(bm.verts.new((
                u * half_w,
                y + 0.03 * (1.0 - u * u) + wave,
                z,
            )))
        grid.append(row)
    for iz in range(nz - 1):
        for ix in range(nx - 1):
            bm.faces.new((grid[iz][ix], grid[iz][ix + 1],
                          grid[iz + 1][ix + 1], grid[iz + 1][ix]))
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()

    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    solidify(o, 0.012)
    o.data.materials.append(MATS["red"])
    for poly in o.data.polygons:
        poly.use_smooth = True

    groups = {n: o.vertex_groups.new(name=n)
              for n in ("chest", "cape1", "cape2")}
    for v in o.data.vertices:
        z = v.co.z
        if z >= 0.68:
            groups["chest"].add([v.index], 1.0, "REPLACE")
        elif z >= 0.55:
            f = (z - 0.55) / 0.13
            groups["chest"].add([v.index], f, "REPLACE")
            groups["cape1"].add([v.index], 1.0 - f, "REPLACE")
        elif z >= 0.38:
            f = (z - 0.38) / 0.17
            groups["cape1"].add([v.index], f, "REPLACE")
            groups["cape2"].add([v.index], 1.0 - f, "REPLACE")
        else:
            groups["cape2"].add([v.index], 1.0, "REPLACE")
    PARTS.append(o)
    return o


# --------------------------------------------------------------------------
# Model: chibi bogatyr
# --------------------------------------------------------------------------

print("[knight] building geometry")

# ---- head (big chibi head, ~0.36 m) ----
sphere("Head", (0, 0, 0.93), 0.175, MATS["skin"], "head",
       scale=(1.0, 0.95, 1.02), seg=18, rings=12)
sphere("Nose", (0, -0.168, 0.905), 0.026, MATS["skin"], "head",
       seg=10, rings=6)
for side, sx in (("L", 1), ("R", -1)):
    sphere(f"Eye.{side}", (sx * 0.062, -0.158, 0.928), 0.022,
           MATS["eye"], "head", seg=10, rings=6)
sphere("Beard", (0, -0.155, 0.845), 0.10, MATS["hair"], "head",
       scale=(1.05, 0.62, 0.95), seg=14, rings=10)
sphere("Mustache", (0, -0.175, 0.875), 0.055, MATS["hair"], "head",
       scale=(1.3, 0.45, 0.55), seg=12, rings=8)

# conical helm + gold band + nose guard + finial
cone("Helm", (0, 0, 1.10), 0.200, 0.012, 0.28, MATS["steel"], "head",
     verts=14, smooth=True)
torus("HelmBand", (0, 0, 0.962), 0.202, 0.014, MATS["gold"], "head")
cube("HelmNoseGuard", (0, -0.186, 0.92), (0.030, 0.020, 0.15),
     MATS["steel"], "head")
sphere("HelmFinial", (0, 0, 1.245), 0.022, MATS["gold"], "head",
       seg=10, rings=6)

# chainmail aventail: open at the face, wraps cheeks and neck
arc_band("Aventail", 0.80, 0.95, 0.225, 0.19, -38, 218, 22,
         MATS["darksteel"], "head", thickness=0.012)

# ---- torso ----
cylinder("Torso", (0, 0, 0.63), 0.17, 0.24, MATS["steel"], "chest",
         scale=(1.0, 0.78, 1.0), verts=16, smooth=True)
torus("ChestTrim", (0, 0, 0.525), 0.172, 0.012, MATS["gold"], "chest",
      scale=(1.0, 0.78, 1.0))
cylinder("Emblem", (0, -0.132, 0.66), 0.040, 0.022, MATS["gold"], "chest",
         rot=(90, 0, 0), verts=16)
cylinder("Belt", (0, 0, 0.505), 0.156, 0.055, MATS["leather"], "hips",
         scale=(1.0, 0.80, 1.0), verts=16)
cube("Buckle", (0, -0.128, 0.505), (0.055, 0.020, 0.05),
     MATS["gold"], "hips")
cone("ArmorSkirt", (0, 0, 0.42), 0.20, 0.165, 0.15, MATS["steel"], "hips",
     scale=(1.0, 0.80, 1.0), verts=16, smooth=True)
torus("SkirtTrim", (0, 0, 0.348), 0.198, 0.011, MATS["gold"], "hips",
      scale=(1.0, 0.80, 1.0))
torus("LamellarRow", (0, 0, 0.468), 0.196, 0.008, MATS["gold"], "hips",
      scale=(1.0, 0.80, 1.0))

# pauldrons
for side, sx in (("L", 1), ("R", -1)):
    sphere(f"Pauldron.{side}", (sx * 0.185, 0, 0.725), 0.092,
           MATS["steel"], "chest", scale=(1.15, 1.0, 0.85),
           seg=12, rings=8)

# ---- arms ----
for side, sx in (("L", 1), ("R", -1)):
    cylinder(f"UpperArm.{side}", (sx * 0.212, 0, 0.645), 0.055, 0.17,
             MATS["darksteel"], f"upperarm.{side}", rot=(0, sx * 10, 0),
             verts=10, smooth=True)
    sphere(f"Elbow.{side}", (sx * 0.233, 0, 0.552), 0.060,
           MATS["steel"], f"forearm.{side}", seg=12, rings=8)
    cylinder(f"Forearm.{side}", (sx * 0.248, -0.008, 0.48), 0.052, 0.15,
             MATS["steel"], f"forearm.{side}", rot=(0, sx * 6, 0),
             verts=10, smooth=True)
    sphere(f"Hand.{side}", (sx * 0.262, -0.018, 0.405), 0.055,
           MATS["leather"], f"hand.{side}", seg=12, rings=8)

# ---- legs ----
for side, sx in (("L", 1), ("R", -1)):
    cylinder(f"Thigh.{side}", (sx * 0.087, 0, 0.32), 0.075, 0.17,
             MATS["darksteel"], f"thigh.{side}", verts=10, smooth=True)
    sphere(f"Knee.{side}", (sx * 0.089, -0.005, 0.238), 0.070,
           MATS["steel"], f"shin.{side}", seg=12, rings=8)
    cylinder(f"Shin.{side}", (sx * 0.09, 0, 0.155), 0.068, 0.16,
             MATS["steel"], f"shin.{side}", verts=10, smooth=True)
    cube(f"Boot.{side}", (sx * 0.09, -0.03, 0.045), (0.105, 0.17, 0.08),
         MATS["leather"], f"foot.{side}")
    sphere(f"BootToe.{side}", (sx * 0.09, -0.105, 0.045), 0.055,
           MATS["leather"], f"foot.{side}", scale=(0.95, 1.1, 0.75),
           seg=12, rings=8)

# ---- cape ----
cape_mesh()

# ---- shield (left arm) ----
cylinder("Shield", (0.305, -0.005, 0.545), 0.155, 0.03, MATS["wood"],
         "forearm.L", rot=(0, 90, 0), verts=20)
torus("ShieldRim", (0.305, -0.005, 0.545), 0.155, 0.012, MATS["gold"],
      "forearm.L", rot=(0, 90, 0), maj_seg=24)
sphere("ShieldBoss", (0.328, -0.005, 0.545), 0.045, MATS["gold"],
       "hand.L", scale=(0.55, 1.0, 1.0), seg=12, rings=8)

# ---- sword (right hand) ----
cone("Blade", (-0.285, -0.055, 0.62), 0.034, 0.004, 0.38, MATS["steel"],
     "hand.R", verts=4, smooth=False)
cube("Crossguard", (-0.285, -0.055, 0.437), (0.15, 0.032, 0.024),
     MATS["gold"], "hand.R")
cylinder("Grip", (-0.285, -0.055, 0.392), 0.017, 0.09, MATS["leather"],
         "hand.R", verts=8, smooth=True)
sphere("Pommel", (-0.285, -0.055, 0.343), 0.026, MATS["gold"], "hand.R",
       seg=10, rings=6)

print(f"[knight] parts: {len(PARTS)}")

# --------------------------------------------------------------------------
# Join into one skinned mesh
# --------------------------------------------------------------------------

bpy.ops.object.select_all(action="DESELECT")
mesh_objs = [o for o in PARTS if o.type == "MESH"]

# Modifiers (solidify shells) must be applied before join, otherwise join
# keeps only the active object's modifier stack.
for o in mesh_objs:
    if not o.modifiers:
        continue
    bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers):
        try:
            bpy.ops.object.modifier_apply(modifier=m.name)
        except Exception as exc:
            print(f"[knight] modifier_apply failed on {o.name}: {exc}")

for o in mesh_objs:
    o.select_set(True)
bpy.context.view_layer.objects.active = mesh_objs[0]
bpy.ops.object.join()
body = bpy.context.object
body.name = "Knight"
body.data.name = "KnightMesh"
print(f"[knight] joined: {len(body.data.vertices)} verts, "
      f"{len(body.data.polygons)} faces")

# --------------------------------------------------------------------------
# Armature
# --------------------------------------------------------------------------

print("[knight] building rig")

rig_data = bpy.data.armatures.new("KnightRig")
rig = bpy.data.objects.new("KnightRig", rig_data)
bpy.context.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
rig.select_set(True)

BONES = [
    # name, head, tail, parent
    ("root", (0, 0, 0.0), (0, 0, 0.10), None),
    ("hips", (0, 0, 0.44), (0, 0, 0.54), "root"),
    ("spine", (0, 0, 0.54), (0, 0, 0.64), "hips"),
    ("chest", (0, 0, 0.64), (0, 0, 0.74), "spine"),
    ("neck", (0, 0, 0.74), (0, 0, 0.79), "chest"),
    ("head", (0, 0, 0.79), (0, 0, 1.05), "neck"),
    ("shoulder.L", (0.04, 0, 0.72), (0.18, 0, 0.72), "chest"),
    ("upperarm.L", (0.18, 0, 0.72), (0.235, 0, 0.55), "shoulder.L"),
    ("forearm.L", (0.235, 0, 0.55), (0.258, -0.01, 0.43), "upperarm.L"),
    ("hand.L", (0.258, -0.01, 0.43), (0.268, -0.02, 0.37), "forearm.L"),
    ("shoulder.R", (-0.04, 0, 0.72), (-0.18, 0, 0.72), "chest"),
    ("upperarm.R", (-0.18, 0, 0.72), (-0.235, 0, 0.55), "shoulder.R"),
    ("forearm.R", (-0.235, 0, 0.55), (-0.258, -0.01, 0.43), "upperarm.R"),
    ("hand.R", (-0.258, -0.01, 0.43), (-0.268, -0.02, 0.37), "forearm.R"),
    ("thigh.L", (0.087, 0, 0.44), (0.089, 0, 0.26), "hips"),
    ("shin.L", (0.089, 0, 0.26), (0.09, 0, 0.09), "thigh.L"),
    ("foot.L", (0.09, 0, 0.09), (0.09, -0.14, 0.05), "shin.L"),
    ("thigh.R", (-0.087, 0, 0.44), (-0.089, 0, 0.26), "hips"),
    ("shin.R", (-0.089, 0, 0.26), (-0.09, 0, 0.09), "thigh.R"),
    ("foot.R", (-0.09, 0, 0.09), (-0.09, -0.14, 0.05), "shin.R"),
    ("cape1", (0, 0.15, 0.73), (0, 0.19, 0.52), "chest"),
    ("cape2", (0, 0.19, 0.52), (0, 0.25, 0.28), "cape1"),
]

bpy.ops.object.mode_set(mode="EDIT")
edit_bones = {}
for name, head, tail, parent in BONES:
    eb = rig_data.edit_bones.new(name)
    eb.head = head
    eb.tail = tail
    eb.roll = 0.0
    if parent:
        eb.parent = edit_bones[parent]
        eb.use_connect = False
    edit_bones[name] = eb
bpy.ops.object.mode_set(mode="OBJECT")

# scale to requested height
scale = ARGS.height / 1.2
if abs(scale - 1.0) > 1e-6:
    for v in body.data.vertices:
        v.co *= scale
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")
    for eb in rig_data.edit_bones:
        eb.head *= scale
        eb.tail *= scale
    bpy.ops.object.mode_set(mode="OBJECT")
    rig.scale = (1, 1, 1)

# parent mesh to rig (vertex groups already match bone names)
body.parent = rig
mod = body.modifiers.new("Armature", "ARMATURE")
mod.object = rig
mod.use_vertex_groups = True

# --------------------------------------------------------------------------
# Animations
# --------------------------------------------------------------------------


def reset_pose():
    for pb in rig.pose.bones:
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (0, 0, 0)
        pb.location = (0, 0, 0)
        pb.scale = (1, 1, 1)


def key(bone, frame, rx=0.0, ry=0.0, rz=0.0, loc=None):
    pb = rig.pose.bones[bone]
    pb.rotation_mode = "XYZ"
    pb.rotation_euler = (radians(rx), radians(ry), radians(rz))
    pb.keyframe_insert("rotation_euler", frame=frame, group=bone)
    if loc is not None:
        pb.location = loc
        pb.keyframe_insert("location", frame=frame, group=bone)


def new_action(name):
    reset_pose()
    if rig.animation_data is None:
        rig.animation_data_create()
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data.action = act
    return act


print("[knight] baking animations")

# Idle ---------------------------------------------------------------
new_action("Idle")
for f, breath in ((1, 0.0), (13, 1.4), (25, 0.0), (37, 1.4), (49, 0.0)):
    key("chest", f, rx=breath)
    key("head", f, rx=-breath * 0.6)
    key("hips", f, loc=(0.0, 0.006 * (breath / 1.4), 0.0))
    key("upperarm.L", f, rx=breath * 1.2)
    key("upperarm.R", f, rx=-breath * 1.2)
    key("cape1", f, rx=-breath * 1.6)
    key("cape2", f, rx=-breath * 2.2)

# Attack -------------------------------------------------------------
new_action("Attack")
key("chest", 1)
key("chest", 6, rz=18, rx=-6)
key("chest", 10, rz=20, rx=-8)
key("chest", 14, rz=-24, rx=8)
key("chest", 18, rz=-16, rx=4)
key("chest", 25)
key("head", 1)
key("head", 6, rz=-10)
key("head", 14, rz=14)
key("head", 25)
key("upperarm.R", 1)
key("upperarm.R", 6, rx=-85, rz=-10)
key("upperarm.R", 10, rx=-95, rz=-12)
key("upperarm.R", 14, rx=65, rz=5)
key("upperarm.R", 18, rx=45)
key("upperarm.R", 25)
key("forearm.R", 1)
key("forearm.R", 6, rx=-45)
key("forearm.R", 10, rx=-55)
key("forearm.R", 14, rx=15)
key("forearm.R", 18, rx=8)
key("forearm.R", 25)
key("hips", 1)
key("hips", 6, rz=-8)
key("hips", 14, rz=10)
key("hips", 25)
key("cape1", 1)
key("cape1", 8, rx=-10)
key("cape1", 16, rx=12)
key("cape1", 25)

# Hit ----------------------------------------------------------------
new_action("Hit")
for f, amt in ((1, 0.0), (4, 1.0), (9, -0.25), (13, 0.0)):
    key("chest", f, rx=-12 * amt)
    key("head", f, rx=-10 * amt)
    key("upperarm.L", f, rx=22 * amt)
    key("upperarm.R", f, rx=22 * amt)
    key("hips", f, loc=(0.0, -0.012 * amt, 0.0))
    key("cape1", f, rx=8 * amt)

# Death --------------------------------------------------------------
new_action("Death")
key("hips", 1)
key("hips", 8, rx=-18)
key("hips", 18, rx=-72)
key("hips", 26, rx=-86)
key("hips", 41, rx=-86)
key("chest", 1)
key("chest", 8, rx=-14)
key("chest", 20, rx=10)
key("chest", 41, rx=6)
key("head", 1)
key("head", 8, rx=-18)
key("head", 26, rx=14)
key("head", 41, rx=14)
key("upperarm.L", 1)
key("upperarm.L", 10, rx=35, rz=-15)
key("upperarm.L", 26, rx=12)
key("upperarm.L", 41, rx=12)
key("upperarm.R", 1)
key("upperarm.R", 10, rx=35, rz=15)
key("upperarm.R", 26, rx=12)
key("upperarm.R", 41, rx=12)
key("cape1", 1)
key("cape1", 18, rx=-20)
key("cape1", 41, rx=-14)
key("cape2", 1)
key("cape2", 20, rx=-28)
key("cape2", 41, rx=-18)

ACTIONS = [bpy.data.actions[n] for n in ("Idle", "Attack", "Hit", "Death")]

# --------------------------------------------------------------------------
# Export GLB
# --------------------------------------------------------------------------

rig.animation_data.action = ACTIONS[0]
scene.frame_set(1)

glb_path = os.path.join(OUT_DIR, "knight.glb")
print(f"[knight] exporting {glb_path}")

export_kwargs = dict(
    filepath=glb_path,
    export_format="GLB",
    use_selection=False,
    export_apply=False,
    export_yup=True,
    export_animations=True,
    export_animation_mode="ACTIONS",
    export_force_sampling=True,
    export_frame_range=False,
    export_skins=True,
    export_materials="EXPORT",
    export_cameras=False,
    export_lights=False,
)
try:
    bpy.ops.export_scene.gltf(**export_kwargs)
except TypeError as exc:
    print(f"[knight] export kwargs rejected ({exc}); retrying minimal")
    for k in ("export_frame_range", "export_force_sampling",
              "export_animation_mode"):
        export_kwargs.pop(k, None)
    bpy.ops.export_scene.gltf(**export_kwargs)

glb_size = os.path.getsize(glb_path)
print(f"[knight] glb size: {glb_size / 1024:.1f} KiB")


def inspect_glb(path):
    """Parse the JSON chunk of a .glb to verify what actually got exported."""
    import json
    import struct

    with open(path, "rb") as fh:
        blob = fh.read()
    magic, version, total = struct.unpack_from("<III", blob, 0)
    if magic != 0x46546C67:
        raise RuntimeError("not a GLB file")
    offset = 12
    while offset < total:
        chunk_len, chunk_type = struct.unpack_from("<II", blob, offset)
        chunk = blob[offset + 8:offset + 8 + chunk_len]
        if chunk_type == 0x4E4F534A:  # JSON
            return json.loads(chunk.decode("utf-8"))
        offset += 8 + chunk_len
    raise RuntimeError("GLB has no JSON chunk")


gltf = inspect_glb(glb_path)
anim_names = [a.get("name", "?") for a in gltf.get("animations", [])]
print(f"[knight] glb animations: {anim_names}")
print(f"[knight] glb meshes: {len(gltf.get('meshes', []))}, "
      f"nodes: {len(gltf.get('nodes', []))}, "
      f"skins: {len(gltf.get('skins', []))}, "
      f"materials: {len(gltf.get('materials', []))}")
if len(anim_names) < 4:
    raise RuntimeError(
        f"expected 4 animations in GLB, got {len(anim_names)}: {anim_names}")
if not gltf.get("skins"):
    raise RuntimeError("GLB has no skin: the mesh is not bound to the rig")

# --------------------------------------------------------------------------
# Save .blend (editable source)
# --------------------------------------------------------------------------

blend_path = os.path.join(OUT_DIR, "knight.blend")
bpy.ops.wm.save_as_mainfile(filepath=blend_path, copy=True)

# --------------------------------------------------------------------------
# Render previews
# --------------------------------------------------------------------------

RENDERED = []


def build_stage():
    ground_mat = make_material("Ground", (0.14, 0.16, 0.20), 0.0, 0.9)
    bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, 0))
    ground = bpy.context.object
    ground.name = "Ground"
    ground.data.materials.append(ground_mat)

    world = scene.world or bpy.data.worlds.new("World")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (0.04, 0.05, 0.08, 1.0)
    bg.inputs[1].default_value = 0.5

    def light(name, loc, energy, size, color=(1, 1, 1)):
        data = bpy.data.lights.new(name, "AREA")
        data.energy = energy
        data.size = size
        data.color = color
        obj = bpy.data.objects.new(name, data)
        bpy.context.collection.objects.link(obj)
        obj.location = loc
        direction = Vector((0, 0, 0.6)) - Vector(loc)
        obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
        return obj

    light("Key", (2.2, -2.6, 3.0), 420, 3.0, (1.0, 0.95, 0.88))
    light("Fill", (-2.6, -1.9, 1.5), 120, 3.0, (0.75, 0.85, 1.0))
    light("Rim", (0.6, 3.0, 2.6), 300, 2.5, (1.0, 0.8, 0.6))

    cam_data = bpy.data.cameras.new("Camera")
    cam_data.lens = 70
    cam = bpy.data.objects.new("Camera", cam_data)
    bpy.context.collection.objects.link(cam)
    scene.camera = cam
    return cam


def aim(cam, loc, target=(0, 0, 0.62)):
    cam.location = loc
    direction = Vector(target) - Vector(loc)
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def setup_render():
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = max(8, ARGS.samples)
    scene.cycles.use_denoising = True
    try:
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    except Exception:
        pass
    scene.render.resolution_x = 720
    scene.render.resolution_y = 720
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.film_transparent = False


def render_to(path, cam_loc, target=(0, 0, 0.62)):
    aim(cam, cam_loc, target)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    RENDERED.append(path)
    print(f"[knight] rendered {path}")


if not ARGS.no_render:
    print("[knight] rendering previews")
    cam = build_stage()
    setup_render()

    rig.animation_data.action = ACTIONS[0]
    scene.frame_set(1)

    views = {
        "front": (0, -3.1, 1.05),
        "threequarter": (2.05, -2.05, 1.25),
        "side": (3.1, 0.0, 1.05),
        "back": (0, 3.1, 1.05),
    }
    for name, loc in views.items():
        render_to(os.path.join(OUT_DIR, f"preview_{name}.png"), loc)

    poses = (("Idle", 1), ("Attack", 12), ("Hit", 4), ("Death", 24))
    for act_name, frame in poses:
        rig.animation_data.action = bpy.data.actions[act_name]
        scene.frame_set(frame)
        render_to(os.path.join(OUT_DIR, f"pose_{act_name.lower()}.png"),
                  (2.05, -2.05, 1.25))

    rig.animation_data.action = ACTIONS[0]
    scene.frame_set(1)

# --------------------------------------------------------------------------
# Report
# --------------------------------------------------------------------------

bbox = [Vector(c) for c in body.bound_box]
dims = (max(v.x for v in bbox) - min(v.x for v in bbox),
        max(v.y for v in bbox) - min(v.y for v in bbox),
        max(v.z for v in bbox) - min(v.z for v in bbox))
tri_count = sum(len(p.vertices) - 2 for p in body.data.polygons)
group_names = {g.name for g in body.vertex_groups}
bone_names = {b.name for b in rig.data.bones}

report = [
    "Bastion Chronicles — chibi bogatyr build report",
    "",
    f"height request: {ARGS.height:.2f} m",
    f"mesh size: {dims[0]:.3f} x {dims[1]:.3f} x {dims[2]:.3f} m",
    f"vertices: {len(body.data.vertices)}",
    f"triangles: {tri_count}",
    f"materials: {len(body.data.materials)} "
    f"({', '.join(m.name for m in body.data.materials)})",
    f"bones: {len(rig.data.bones)}",
    f"animations: {', '.join(f'{a.name} [{int(a.frame_range[0])}-{int(a.frame_range[1])}]' for a in ACTIONS)}",
    f"glb: {glb_path} ({glb_size / 1024:.1f} KiB)",
    f"glb animations: {', '.join(anim_names)}",
    f"glb meshes/skins/materials: {len(gltf.get('meshes', []))}/"
    f"{len(gltf.get('skins', []))}/{len(gltf.get('materials', []))}",
    f"blend: {blend_path}",
    "",
    "vertex groups without a bone: " +
    (", ".join(sorted(group_names - bone_names)) or "none"),
    "bones without geometry: " +
    (", ".join(sorted(bone_names - group_names)) or "none"),
    "",
    "renders:",
] + [f"  {os.path.basename(p)}" for p in RENDERED]

report_path = os.path.join(OUT_DIR, "report.txt")
with open(report_path, "w", encoding="utf-8") as fh:
    fh.write("\n".join(report) + "\n")

print("[knight] " + "\n[knight] ".join(report))
print("[knight] done")

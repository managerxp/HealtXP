# The baby before birth at four ages: src/assets/models/pregnancy.glb.
# From three sculptures on Sketchfab, all CC BY 4.0: "Human Embryo 4 Week" by aellis43, "Fetus" by rodrigogelmi (gelmi.com.br), "Baby" by joekarava.
# Changed here: curled up with a small skeleton, head and limbs resized for each age, made lighter, and the sex smoothed away (it must not be shown in India).
# blender -b --python blender/make_pregnancy.py -- <folder with the three .glb files> <out.glb> [folder for check pictures]
import bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import pack

SRC, OUT, *CHECK = sys.argv[sys.argv.index("--") + 1:]
V = Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene


def load(name, faces=None):
    bpy.ops.object.select_all(action="DESELECT")
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, name + ".glb"))
    got = [o for o in bpy.context.selected_objects if o.type == "MESH"]
    bm = bmesh.new()
    for o in got:
        me = o.data.copy(); me.transform(o.matrix_world); bm.from_mesh(me)
    for o in list(bpy.context.selected_objects):
        bpy.data.objects.remove(o)
    for uv in list(bm.loops.layers.uv):
        bm.loops.layers.uv.remove(uv)
    size = max(max(v.co[i] for v in bm.verts) - min(v.co[i] for v in bm.verts) for i in range(3))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=size * 2e-5)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    me.materials.clear()
    o = bpy.data.objects.new(name, me); S.collection.objects.link(o)
    if faces and len(me.polygons) > faces:
        m = o.modifiers.new("less", "DECIMATE"); m.ratio = faces / len(me.polygons)
        apply(o)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def apply(o):
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    o.modifiers.clear(); o.data = me


def smooth_away(o, inside, times):
    """Pulls one patch flat, like a skin stretched over it."""
    bm = bmesh.new(); bm.from_mesh(o.data)
    patch = [v for v in bm.verts if inside(v.co)]
    print("PATCH", o.name, len(patch))
    for _ in range(times):
        new = [sum((e.other_vert(v).co for e in v.link_edges), V()) / len(v.link_edges) for v in patch]
        for v, c in zip(patch, new):
            v.co = c
    bm.to_mesh(o.data); bm.free()


def skeleton(name, joints):
    """joints: bone -> (parent, from, to)"""
    arm = bpy.data.objects.new(name, bpy.data.armatures.new(name)); S.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")
    for b, (parent, a, z) in joints.items():
        e = arm.data.edit_bones.new(b); e.head, e.tail = a, z
        if parent:
            e.parent = arm.data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    return arm


def bind(o, arm):
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True); arm.select_set(True); bpy.context.view_layer.objects.active = arm
    bpy.ops.object.parent_set(type="ARMATURE_AUTO")
    loose = sum(1 for v in o.data.vertices if not sum(g.weight for g in v.groups))
    print("WEIGHTS", o.name, "without:", loose, "of", len(o.data.vertices))
    assert loose < len(o.data.vertices) * 0.02


def posed(o, arm, pose, name, finer=0):
    """pose: bone -> (direction to point it in, or None to follow its parent; size)"""
    for pb in arm.pose.bones:  # parents come first
        pb.matrix_basis = Matrix()
    bpy.context.view_layer.update()
    for pb in arm.pose.bones:
        to, size = pose.get(pb.name, (None, 1))
        pb.bone.use_inherit_rotation = True
        if to is not None:
            now = (pb.tail - pb.head).normalized()
            m = pb.matrix.copy(); at = m.to_translation()
            pb.matrix = Matrix.Translation(at) @ now.rotation_difference(V(to).normalized()).to_matrix().to_4x4() @ Matrix.Translation(-at) @ m
        if size != 1:
            pb.scale = (size,) * 3
        bpy.context.view_layer.update()
    mods = [m for m in o.modifiers if m.type == "ARMATURE"]
    fix = o.modifiers.new("soft", "CORRECTIVE_SMOOTH"); fix.iterations = 12; fix.factor = 0.5
    more = o.modifiers.new("finer", "SUBSURF"); more.levels = more.render_levels = finer
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    o.modifiers.remove(fix); o.modifiers.remove(more)
    for q in me.polygons:
        q.use_smooth = True
    me.name = name
    n = bpy.data.objects.new(name, me); S.collection.objects.link(n)
    return n


def finish(o, navel, lean=0, like=None):
    """Side on (looking left), 2 from end to end, with soft shade in the folds."""
    me = o.data
    co = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    co = np.stack([co[:, 1], -co[:, 0], co[:, 2]], 1)
    c, s = math.cos(math.radians(lean)), math.sin(math.radians(lean))
    co = np.stack([c * co[:, 0] + s * co[:, 2], co[:, 1], c * co[:, 2] - s * co[:, 0]], 1)
    lo, hi = co.min(0), co.max(0)
    co = (co - (lo + hi) / 2) * 2 / np.linalg.norm(hi[[0, 2]] - lo[[0, 2]]) * 1.25
    me.vertices.foreach_set("co", co.ravel()); me.update()
    at = co[navel]
    print("SIZE", o.name, len(me.vertices), len(me.polygons), np.round(co.min(0), 2), np.round(co.max(0), 2), "NAVEL x y z on screen", np.round([at[0], at[2], -at[1]], 2))
    if like is not None:  # the same baby at another age: the shade is close enough, and it is stored once
        return paint(me, like)
    # how open to the light every point is
    tree = BVHTree.FromPolygons([V(c) for c in co], [tuple(p.vertices) for p in me.polygons])
    no = np.empty(len(co) * 3); me.vertices.foreach_get("normal", no); no = no.reshape(-1, 3)
    k = np.arange(20) + 0.5
    rays = np.stack([np.sqrt(1 - (1 - k / 10) ** 2) * np.cos(k * 2.39996), np.sqrt(1 - (1 - k / 10) ** 2) * np.sin(k * 2.39996), 1 - k / 10], 1)
    shade = np.empty(len(co))
    for i in range(len(co)):
        n = no[i]; up = rays + n * 1.02; up /= np.linalg.norm(up, axis=1)[:, None]
        at = V(co[i] + n * 0.004)
        shade[i] = np.mean([tree.ray_cast(at, V(d), 0.7)[0] is None for d in up])
    for _ in range(2):  # take the grain out
        e = np.array([tuple(x.vertices) for x in me.edges]); t, c = shade.copy(), np.ones(len(shade))
        for a, b in ((0, 1), (1, 0)):
            np.add.at(t, e[:, a], shade[e[:, b]]); np.add.at(c, e[:, a], 1)
        shade = t / c
    shade = np.clip(shade, 0, 1)[:, None] ** 0.9
    dark = np.array([0.42, 0.13, 0.1])
    return paint(me, dark + (1 - dark) * shade)


def paint(me, col):
    a = me.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
    a.data.foreach_set("color", np.concatenate([col, np.ones((len(col), 1))], 1).ravel())
    me.color_attributes.active_color = a; me.color_attributes.render_color_index = 0
    return col


def nearest(o, at):
    return min(range(len(o.data.vertices)), key=lambda i: (o.data.vertices[i].co - V(at)).length)


two = lambda d: {k + s: ((v[0][:-1] and v[0] in TWIN and v[0] + s or v[0]), *[V((p[0] * m, p[1], p[2])) for p in v[1:]]) for k, v in d.items() for s, m in (("L", 1), ("R", -1))}
TWIN = ("upper", "fore", "thigh", "shin")

# ---- the youngest: the embryo as it was sculpted
embryo = load("human_embryo_4_week", 30000); embryo.name = embryo.data.name = "w6"

# ---- the middle months
fetus = load("fetus")
smooth_away(fetus, lambda p: abs(p.x) < 0.066 and -0.285 < p.z < -0.03 and p.y < 0.05, 600)
bones = skeleton("fetusBones", {
    "body": (None, V((0, 0.1, -0.2)), V((0, 0.1, 0.3))),
    "head": ("body", V((0, 0.05, 0.33)), V((0, -0.05, 0.6))),
    **two({"upper": ("body", (0.16, 0.08, 0.29), (0.3, -0.02, 0.11)), "fore": ("upper", (0.3, -0.02, 0.11), (0.17, -0.17, 0.21)), "hand": ("fore", (0.17, -0.17, 0.21), (0.08, -0.27, 0.22)),
           "thigh": ("body", (0.1, 0.02, -0.19), (0.17, -0.26, 0.05)), "shin": ("thigh", (0.17, -0.26, 0.05), (0.06, -0.55, -0.05)), "foot": ("shin", (0.06, -0.55, -0.05), (0.12, -0.62, 0.08))})})
bind(fetus, bones)


def curl(head, limb, feet):
    p = {"head": (None, head)}
    for s, m in (("L", 1), ("R", -1)):
        p["upper" + s] = ((0.05 * m, -0.09, -0.17), limb)
        p["fore" + s] = ((-0.085 * m, -0.16, 0.13 if m > 0 else 0.09), 1)
        p["thigh" + s] = ((0.055 * m, -0.2, 0.27 if m > 0 else 0.23), limb)
        p["shin" + s] = ((-0.1 * m, -0.03 if m > 0 else -0.1, -0.27), 1)
        p["foot" + s] = ((0.01 * m, -0.11, -0.06), feet)
    return p


made = [embryo, posed(fetus, bones, curl(1.42, 0.72, 0.85), "w10", 1), posed(fetus, bones, curl(1.0, 1.0, 1.0), "w24", 1)]

# ---- the last months
baby = load("baby", 60000)
bones2 = skeleton("babyBones", {
    "body": (None, V((0, 0.03, -0.27)), V((0, 0.13, -0.03))),
    "head": ("body", V((0, 0.11, 0.0)), V((0, 0.1, 0.25))),
    "upperL": ("body", V((0.12, 0.12, -0.04)), V((0.22, 0.01, -0.115))), "foreL": ("upperL", V((0.22, 0.01, -0.115)), V((0.2, -0.1, -0.05))), "handL": ("foreL", V((0.2, -0.1, -0.05)), V((0.22, -0.19, -0.01))),
    "upperR": ("body", V((-0.12, 0.12, -0.04)), V((-0.21, 0.02, -0.115))), "foreR": ("upperR", V((-0.21, 0.02, -0.115)), V((-0.14, -0.1, 0.0))), "handR": ("foreR", V((-0.14, -0.1, 0.0)), V((-0.08, -0.16, 0.05))),
    "thighL": ("body", V((0.075, -0.05, -0.24)), V((0.09, -0.21, -0.12))), "shinL": ("thighL", V((0.09, -0.21, -0.12)), V((0.05, -0.385, -0.165))), "footL": ("shinL", V((0.05, -0.385, -0.165)), V((0.04, -0.44, -0.08))),
    "thighR": ("body", V((-0.075, -0.05, -0.24)), V((-0.085, -0.21, -0.12))), "shinR": ("thighR", V((-0.085, -0.21, -0.12)), V((-0.05, -0.345, -0.215))), "footR": ("shinR", V((-0.05, -0.345, -0.215)), V((-0.05, -0.44, -0.17))),
})
bind(baby, bones2)
made.append(posed(baby, bones2, {
    "head": ((0, -0.1, 0.22), 0.94),
    "upperL": ((0.045, -0.1, -0.09), 1), "foreL": ((-0.09, -0.09, 0.05), 1), "handL": (None, 1),
    "upperR": ((-0.045, -0.1, -0.1), 1), "foreR": ((0.06, -0.09, 0.09), 1), "handR": (None, 1),
    "thighL": ((0.045, -0.12, 0.165), 1), "shinL": ((-0.08, 0.05, -0.16), 1), "footL": ((-0.02, -0.06, -0.09), 1),
    "thighR": ((-0.045, -0.15, 0.13), 1), "shinR": ((0.07, 0.015, -0.17), 1), "footR": ((0.02, -0.07, -0.08), 1),
}, "w36"))
# the navels, measured on the sculptures
finish(made[0], nearest(made[0], (0, -0.55, -0.45)))
at = nearest(fetus, (0, -0.02, -0.02))
finish(made[1], at, 0, finish(made[2], at))  # the page blends these two, so their points are in the same order
finish(made[3], nearest(baby, (0, -0.1, -0.16)), -24)
for o in list(bpy.data.objects):
    if o not in made:
        bpy.data.objects.remove(o)

bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_materials="NONE", export_texcoords=False, export_normals=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_yup=True, export_apply=False, export_animations=False, export_skins=False)
pack(OUT)
print("MB", round(os.path.getsize(OUT) / 1e6, 2))

if CHECK:
    S.render.engine = "BLENDER_WORKBENCH"; S.display.shading.light = "STUDIO"; S.display.shading.color_type = "VERTEX"; S.display.shading.show_cavity = True; S.render.film_transparent = True
    S.render.resolution_x = S.render.resolution_y = 380
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); S.collection.objects.link(cam); S.camera = cam; cam.data.type = "ORTHO"; cam.data.ortho_scale = 2.6
    for o in made:
        for x in made:
            x.hide_render = x is not o
        for n, d in {"a": (0, -1, 0), "b": (-1, 0, 0), "c": (0, 1, 0), "d": (-0.6, -0.1, -0.8)}.items():
            d = V(d).normalized(); cam.location = d * 8; cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
            S.render.filepath = os.path.join(CHECK[0], f"m-{o.name}-{n}.png"); bpy.ops.render.render(write_still=True)

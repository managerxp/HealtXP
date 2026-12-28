# The eye (cut in half), the placenta and the womb from the HuBMAP Human Reference Atlas (CC BY 4.0, credit HuBMAP).
# blender --background --python blender/make_real_parts.py -- <downloaded folder> <models folder>
import bpy, bmesh, os, sys
from mathutils import Vector

SRC, OUT = sys.argv[sys.argv.index("--") + 1:]


def load(name, fresh=True):
    if fresh:
        bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, name + ".glb"))
    found = {}
    for o in bpy.data.objects:
        if o.type == "MESH":
            me = o.data.copy()
            me.transform(o.matrix_world)
            found[o.name] = me
    for o in list(bpy.data.objects):  # keep the copied meshes, drop the scene
        bpy.data.objects.remove(o)
    return found


def points(meshes):
    return [v.co for me in meshes for v in me.vertices]


def centre(pts):
    return Vector([(min(p[i] for p in pts) + max(p[i] for p in pts)) / 2 for i in range(3)])


def part(name, meshes, tris, move, cut=False):
    bm = bmesh.new()
    for me in meshes:
        bm.from_mesh(me)
    for v in bm.verts:
        v.co = move(v.co)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
    if cut:  # keep the far half, so the inside shows
        bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 0), plane_no=(0, 1, 0), clear_inner=True)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    have = sum(len(p.vertices) - 2 for p in me.polygons)
    if have > tris:
        mod = o.modifiers.new("shrink", "DECIMATE")
        mod.ratio = tris / have
        bpy.ops.object.modifier_apply(modifier=mod.name)
    o.select_set(True)
    bpy.ops.object.shade_smooth()
    o.select_set(False)
    lo, hi = ([f(v.co[i] for v in o.data.vertices) for i in range(3)] for f in (min, max))
    print("PART", name, [round(a, 2) for a in lo], [round(a, 2) for a in hi])


def export(name):
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name), export_materials="NONE", export_texcoords=False)
    print("WROTE", name, os.path.getsize(os.path.join(OUT, name)))


# ---- the eye: front to the left, up stays up, radius 3
eye = load("eye-female-left")
get = lambda *keys: [eye[f"VH_F_{k}"] for k in keys]
pts = points(get("sclera_L"))
mid, size = centre(pts), 6 / (max(p.z for p in pts) - min(p.z for p in pts))
turn = lambda p: Vector(((p.y - mid.y) * size, -(p.x - mid.x) * size, (p.z - mid.z) * size))
part("sclera", get("sclera_L", "corneo_scleral_junction_L"), 14000, turn, cut=True)
part("choroid", get("optic_choroid_L"), 9000, turn, cut=True)
part("retina", get("retina_L", "ora_serrata_of_retina_L"), 14000, turn, cut=True)
part("cornea", get("cornea_L"), 5000, turn, cut=True)
part("iris", get("iris_L"), 6000, turn, cut=True)
part("ciliary", get("ciliary_body_L", "ciliary_processes_L", "suspensory_ligament_of_lens_L"), 16000, turn, cut=True)
part("lens", get("lens_L"), 3000, turn)
export("eye.glb")

# ---- the placenta: its wall side facing right (+x), 2.6 across, centred
p = load("placenta-full-term-female")
wall, baby = p["VH_F_basal_plate"], p["VH_F_chorionic_plate"]
mean = lambda me: sum((v.co for v in me.vertices), Vector()) / len(me.vertices)
rot = (mean(wall) - mean(baby)).normalized().rotation_difference(Vector((1, 0, 0)))
body = [wall, baby]
spun = [rot @ v for v in points(body)]
mid = centre(spun)
size = 2.6 / max(max(v[i] for v in spun) - min(v[i] for v in spun) for i in (1, 2))
place = lambda v: (rot @ v - mid) * size
part("placenta", body, 14000, place)
part("placentaVessels", [p["VH_F_placenta_vessels"]], 12000, place)
export("placenta.glb")

# ---- womb, tubes and ovaries for the IVF picture, seen from the front
parts = {"womb": [me for k, me in load("uterus-female").items() if "cervicovaginal" not in k and "ostium" not in k],
         "tubes": [*load("fallopian-tube-female-left", False).values(), *load("fallopian-tube-female-right", False).values()],
         "ovaries": [*load("ovary-female-left", False).values(), *load("ovary-female-right", False).values()]}
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o)
ORIGIN, BIG = Vector((-0.0135, 0.045, 0.045)), 42
front = lambda v: (v - ORIGIN) * BIG
part("womb", parts["womb"], 12000, front)
part("tubes", parts["tubes"], 12000, front)
part("ovaries", parts["ovaries"], 2000, front)
export("womb.glb")

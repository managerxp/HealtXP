# The heart: from outside with its own arteries, and opened to show the four chambers and the valves.
# Shapes from the HuBMAP Human Reference Atlas (CC BY 4.0, credit HuBMAP). The colours, the fat in the grooves, the fine
# muscle relief inside and the valve strings are ours.
# blender -b --python blender/make_heart.py -- <folder with heart-female.glb blood-vasculature-female.glb> <out.glb>
# Worked out in millimetres on one grid: x to the patient's left, y up, z to the front.
import bpy, bmesh, math, os, random, sys
import numpy as np
import openvdb as vdb
from mathutils import Vector
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import pack

SRC, OUT = sys.argv[sys.argv.index("--") + 1:]
S, H = 0.05, 0.6  # millimetres to screen units; grid step
MID = np.array([32.0, 452.0, -58.0])
LOW, HIGH = np.array([-46.0, 378.0, -118.0]), np.array([116.0, 516.0, 4.0])
SIZE = tuple(np.ceil((HIGH - LOW) / H).astype(int))
X, Y, Z = np.meshgrid(*[np.arange(n, dtype=np.float32) * H + l for n, l in zip(SIZE, LOW)], indexing="ij")
both, either = np.maximum, np.minimum

bpy.ops.wm.read_factory_settings(use_empty=True)
for f in ("heart-female", "blood-vasculature-female"):
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, f + ".glb"))
atlas = {o.name.replace("VH_F_", ""): o for o in bpy.data.objects if o.type == "MESH"}


def mesh(name):  # one bmesh in millimetres, doubles joined
    bm = bmesh.new()
    o = atlas[name]
    bm.from_mesh(o.data)
    bm.transform(o.matrix_world)
    for v in bm.verts:
        v.co = Vector((v.co.x, v.co.z, -v.co.y)) * 1000
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-3)
    return bm


def solid(bm, band=20.0):
    bmesh.ops.holes_fill(bm, edges=bm.edges, sides=0)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.verts.index_update()
    v = np.array([tuple(p.co) for p in bm.verts])
    f = np.array([[p.index for p in q.verts] for q in bm.faces], np.uint32)
    g = vdb.FloatGrid.createLevelSetFromPolygons((v - LOW).astype(np.float32), triangles=f, transform=vdb.createLinearTransform(voxelSize=H), halfWidth=band)
    a = np.empty(SIZE, np.float32)
    g.copyToArray(a)
    return a


def islands(bm):
    left, out = set(bm.verts), []
    while left:
        todo = [left.pop()]
        group = set(todo)
        while todo:
            for e in todo.pop().link_edges:
                for w in e.verts:
                    if w in left:
                        left.discard(w); group.add(w); todo.append(w)
        out.append(group)
    return sorted(out, key=len, reverse=True)


def pieces(name):
    n = len(islands(mesh(name)))
    for i in range(n):
        bm = mesh(name)
        groups = islands(bm)
        bmesh.ops.delete(bm, geom=[v for g in groups[:i] + groups[i + 1:] for v in g], context="VERTS")
        yield bm


def points(*names):
    out = []
    for n in names:
        bm = mesh(n)  # held on to while it is read, or Blender frees it
        out += [tuple(v.co) for v in bm.verts]
        bm.free()
    return np.array(out)


ball = lambda c, r: np.sqrt((X - c[0]) ** 2 + (Y - c[1]) ** 2 + (Z - c[2]) ** 2) - r
def blend(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)
def blur(f, mm):
    w = [np.exp(-0.5 * (np.fft.fftfreq(n, 1 / n) * H / mm) ** 2) for n in f.shape]
    k = [np.fft.fft(v / v.sum()).real for v in w]
    return np.fft.irfftn(np.fft.rfftn(f, axes=(0, 1, 2)) * k[0][:, None, None] * k[1][None, :, None] * k[2][None, None, :f.shape[2] // 2 + 1], f.shape, axes=(0, 1, 2)).astype(np.float32)


centre = {n: points(n).mean(0) for n in ("mitral_valve", "tricuspid_valve", "aortic_valve", "pulmonary_valve", "left_cardiac_atrium", "right_cardiac_atrium", "left_ventricle", "right_ventricle")}
lv, rv, septum, ra = (solid(mesh(n)) for n in ("left_ventricle", "right_ventricle", "interventricular_septum", "right_cardiac_atrium"))
shells = [solid(bm) for bm in pieces("left_cardiac_atrium")]
print("left atrium", [(a.min().round(1), round(float((a < 0).sum()) * H ** 3 / 1000, 1)) for a in shells])
# its outer and inner skins are two separate surfaces; the wall is what lies between them, made thick enough to see
skin, room = either(*shells), both(*shells)
la = both(skin - 0.6, -(room + 0.5))
veins = ["pulmonary_vein_L_sup", "pulmonary_vein_L_inf", "pulmonary_vein_R_sup", "pulmonary_vein_R_inf"]
def mouth(vein, to):  # where a vessel meets its chamber
    p = points(vein)
    d = np.linalg.norm(p - centre[to], axis=1)
    return p[d <= np.quantile(d, 0.12)].mean(0)
for v in veins:
    la = both(la, -ball(mouth(v, "left_cardiac_atrium"), 4.5))
la = both(la, -ball(centre["mitral_valve"], 11))
print("atrium pieces", len(shells), {k: v.round().tolist() for k, v in centre.items()})

CORONARY = ["left_anterior_descending_artery", "left_circumflex_artery", "diagonal_branch_of_left_anterior_descending_artery", "left_coronary_artery", "left_marginal_branch", "left_posterior_descending_branch_of_circumflex_branch_of_left_coronary_artery", "right_coronary_artery", "right_marginal_artery"]
CARDIAC_VEINS = ["coronary_sinus", "great_cardiac_vein", "middle_cardiac_vein", "left_marginal_vein", "anterior_cardiac_vein", "small_cardiac_vein"]
muscle = either(either(lv, rv), septum)
atria = either(la, ra)
grooves = 99.0
for n in CORONARY + CARDIAC_VEINS:
    grooves = either(grooves, solid(mesh(n), 12.0))
# the fat that the arteries lie in: a low swelling along every groove
walls = blend(blend(muscle, atria, 1.5), both(grooves - 0.4, muscle - 2.2), 3.5)
walls = blur(walls, 0.45)

# ---- the opening: through the tip of the heart and the middles of the two upper chambers, so all four are seen ----
far = points("left_ventricle")
apex = far[np.argsort(-np.linalg.norm(far - centre["mitral_valve"], axis=1))[:40]].mean(0)
across = np.cross(apex - centre["left_cardiac_atrium"], centre["right_cardiac_atrium"] - centre["left_cardiac_atrium"])
across /= np.linalg.norm(across)
across *= np.sign(across[2])
print("apex", apex.round(), "facing", across.round(2))
cut = (X - apex[0]) * across[0] + (Y - apex[1]) * across[1] + (Z - apex[2]) * across[2] + 2.5

# ---- colour ----
rng = np.random.default_rng(3)
def cloud(mm):
    f = blur(rng.standard_normal(SIZE).astype(np.float32), mm)
    return f / f.std()
broad, fine = cloud(3.0), cloud(0.8)
def mix(a, b, t):
    return a + (b - a) * np.clip(t, 0, 1)[:, None]
def sample(f, v):
    i = np.clip(np.rint((v - LOW) / H).astype(int), 0, np.array(SIZE) - 1)
    return f[i[:, 0], i[:, 1], i[:, 2]]
MUSCLE, DEEP, ATRIUM, FAT = (np.array(c) for c in ((0.30, 0.032, 0.026), (0.17, 0.014, 0.014), (0.33, 0.062, 0.048), (0.66, 0.40, 0.13)))
LINING, FLESH = np.array((0.42, 0.085, 0.068)), np.array((0.30, 0.036, 0.03))
axis = (apex - centre["mitral_valve"]) / np.linalg.norm(apex - centre["mitral_valve"])
def streaks(v):  # muscle bundles winding round the heart
    d = v - centre["mitral_valve"]
    along = d @ axis
    side = d - along[:, None] * axis
    turn = np.arctan2(side @ np.cross(axis, (0, 1, 0)), side @ np.array((0, 1, 0)))
    return np.sin(turn * 16 + along * 0.55 + 1.5 * sample(broad, v))
def outside(v):
    c = mix(mix(MUSCLE[None], DEEP, 0.28 + 0.2 * streaks(v) + 0.2 * sample(broad, v)), ATRIUM, (sample(muscle, v) - sample(atria, v)) / 2)
    return mix(c, FAT * (1 + 0.07 * sample(fine, v))[:, None], (3.4 - sample(grooves, v) + 1.3 * sample(broad, v)) / 2.2 * 0.92)
def inside(v, n):
    on_cut = np.abs(sample(cut, v)) < 0.5
    hollow = (n * (v - np.where((sample(lv, v) < sample(rv, v))[:, None], centre["mitral_valve"] + axis * 30, centre["right_ventricle"]))).sum(1) < 0
    atrium = sample(atria, v) < sample(muscle, v)
    hollow = np.where(atrium, sample(skin, v) < -0.8, hollow) | (atrium & (sample(grooves, v) > 5))
    c = np.where(hollow[:, None], mix(LINING[None], FLESH, 0.35 + 0.3 * sample(broad, v)), outside(v))
    flesh = mix(FLESH[None], LINING, 0.22 + 0.22 * np.sin(sample(muscle, v) * 2.4 + sample(fine, v)) + 0.1 * sample(fine, v))
    flesh = mix(flesh, FAT, (1.2 - sample(grooves, v)) / 1.5)
    return np.where(on_cut[:, None], flesh, c)


def paint(o, v, c):
    a = o.data.color_attributes.new("Color", "BYTE_COLOR", "POINT")
    a.data.foreach_set("color", np.concatenate([np.clip(c, 0, 1), np.ones((len(c), 1))], 1).ravel())
    v = (v - MID) * S
    o.data.vertices.foreach_set("co", np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).ravel())
    o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
    o.data.set_sharp_from_angle(angle=math.radians(48))


def coords(o, what="co"):
    src = o.data.vertices if what == "co" else o.data.vertex_normals
    b = np.empty(len(o.data.vertices) * 3)
    src.foreach_get(what if what == "co" else "vector", b)
    b = b.reshape(-1, 3)
    return np.stack([b[:, 0], b[:, 2], -b[:, 1]], 1)


done = []
def new(name, v, f, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).tolist(), [], f)
    me.validate()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    total = sum(len(p.vertices) - 2 for p in me.polygons)
    if total > faces:
        m = o.modifiers.new("d", "DECIMATE")
        m.ratio = faces / total
        bpy.ops.object.modifier_apply(modifier="d")
    done.append(o)
    return o


def grid(name, field, faces):
    f = np.clip(field, -3 * H, 3 * H).astype(np.float32)
    f[[0, -1]] = 3 * H
    f[:, [0, -1]] = 3 * H
    f[:, :, [0, -1]] = 3 * H
    g = vdb.FloatGrid(3 * H)
    g.copyFromArray(f)
    pts, _, quads = g.convertToPolygons(0.0)
    return new(name, np.asarray(pts, float) * H + LOW, np.asarray(quads)[:, ::-1].tolist(), faces)


# the right wall is paper thin in places and the grid leaves gaps there: swell the skin 2 mm, then take the 2 mm off again
g = vdb.FloatGrid(3 * H)
g.copyFromArray(np.clip(walls - 2, -3 * H, 3 * H).astype(np.float32))
pts, _, quads = g.convertToPolygons(0.0)
g = vdb.FloatGrid.createLevelSetFromPolygons((np.asarray(pts) * H).astype(np.float32), quads=np.asarray(quads), transform=vdb.createLinearTransform(voxelSize=H), halfWidth=8.0)
swollen = np.empty(SIZE, np.float32)
g.copyToArray(swollen)
o = grid("outside", either(walls, swollen + 2), 46000)
paint(o, v := coords(o), outside(v))

o = grid("opened", walls, 10 ** 9)
bm = bmesh.new()
bm.from_mesh(o.data)
turned = lambda p: Vector((p[0], -p[2], p[1]))
edge = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=turned(apex - across * 2.5), plane_no=turned(across), clear_outer=True)
rim = [e for e in edge["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
bmesh.ops.triangle_fill(bm, use_beauty=True, edges=rim, normal=turned(across))
bmesh.ops.triangulate(bm, faces=bm.faces)
bm.to_mesh(o.data)
bm.free()
m = o.modifiers.new("d", "DECIMATE")
m.ratio = min(1, 52000 / len(o.data.polygons))
bpy.context.view_layer.objects.active = o
bpy.ops.object.modifier_apply(modifier="d")
v, n = coords(o), coords(o, "vector")
# the inside of the lower chambers is ridged, not smooth
d = v - centre["mitral_valve"]
inner = (n * (v - np.where((sample(lv, v) < sample(rv, v))[:, None], centre["mitral_valve"] + axis * 30, centre["right_ventricle"]))).sum(1) < 0
ridged = inner & (sample(muscle, v) < 1) & (sample(cut, v) < -1.2)
colour = inside(v, n)
bump = streaks(v) * 0.5 + sample(fine, v) * 0.35
colour[ridged] = mix(colour[ridged], DEEP, -0.35 * bump[ridged])
paint(o, v + n * (ridged * bump * 0.75)[:, None], colour)


def copy(name, sources, colour, faces, tidy=None):
    bm = bmesh.new()
    for s in sources:
        m = mesh(s)
        k = [bm.verts.new(p.co) for p in m.verts]
        m.verts.index_update()
        for q in m.faces:
            bm.faces.new([k[p.index] for p in q.verts])
    if tidy:
        tidy(bm)
    bm.verts.index_update()
    v = np.array([tuple(p.co) for p in bm.verts])
    f = [[p.index for p in q.verts] for q in bm.faces]
    o = new(name, v, f, faces)
    v = coords(o)
    paint(o, v, colour(v) if callable(colour) else np.array(colour)[None] * (1 + 0.06 * sample(broad, v))[:, None])


def shorten(y):  # the vessels are cut off a little way from the heart
    def tidy(bm):
        for plane, way in y:
            bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=plane, plane_no=way, clear_outer=True)
    return tidy


copy("aorta", ["ascending_aorta", "aortic_arch", "descending_aorta_a", "left_common_carotid_artery_a", "left_subclavian_artery_a", "brachiocephalic_artery_a"], (0.50, 0.075, 0.05), 9000, shorten([((0, 430, 0), (0, -1, 0))]))
copy("lungArtery", ["pulmonary_trunk", "pulmonary_artery_L", "pulmonary_artery_R"], (0.13, 0.09, 0.27), 6000)
copy("lungVeins", veins, (0.46, 0.08, 0.06), 5000)
copy("bodyVeins", ["superior_vena_cava", "inferior_vena_cava_a"], (0.10, 0.085, 0.27), 5000)
closed = lambda bm: bmesh.ops.holes_fill(bm, edges=bm.edges, sides=0)  # no dark open ends
copy("coronary", CORONARY, (0.60, 0.025, 0.02), 14000, closed)
copy("cardiacVeins", CARDIAC_VEINS, (0.11, 0.06, 0.22), 8000, closed)
WHITE = (0.70, 0.54, 0.38)
for n, f in (("mitral_valve", 2000), ("tricuspid_valve", 5000), ("aortic_valve", 3000), ("pulmonary_valve", 1800)):
    copy(n.split("_")[0], [n], WHITE, f)
copy("papillary", ["papillary_muscle_of_heart_antlat", "papillary_muscle_of_heart_posmed"], lambda v: mix(FLESH[None], DEEP, 0.3 + 0.3 * sample(fine, v)), 3000)

# the strings that hold the mitral valve, from the tips of the two muscles to the edge of the valve
random.seed(2)
edge = points("mitral_valve")
edge = edge[np.argsort(-((edge - centre["mitral_valve"]) @ axis))[:260]]
bm = bmesh.new()
for name in ("papillary_muscle_of_heart_antlat", "papillary_muscle_of_heart_posmed"):
    p = points(name)
    tips = p[np.argsort(p @ axis)[:60]]
    near = edge[np.argsort(np.linalg.norm(edge - tips.mean(0), axis=1))[:150]]
    for _ in range(9):
        a, b = Vector(random.choice(tips.tolist())), Vector(random.choice(near.tolist()))
        way = (b - a).normalized()
        u = way.orthogonal().normalized()
        w = way.cross(u)
        rings = []
        for t in (0, 0.33, 0.66, 1):
            c = a.lerp(b, t)
            r = 0.55 - 0.25 * math.sin(math.pi * t)
            rings.append([bm.verts.new(c + (u * math.cos(k * math.pi / 3) + w * math.sin(k * math.pi / 3)) * r) for k in range(6)])
        for p0, p1 in zip(rings, rings[1:]):
            for k in range(6):
                bm.faces.new((p0[k], p0[(k + 1) % 6], p1[(k + 1) % 6], p1[k]))
bm.verts.index_update()
o = new("strings", np.array([tuple(p.co) for p in bm.verts]), [[p.index for p in q.verts] for q in bm.faces], 9999)
paint(o, v := coords(o), np.repeat(np.array([WHITE]), len(v), 0))

unit = lambda p: ((np.array(p) - MID) * S).round(2).tolist()
print("SPOTS", {n: [unit(points(n)[i]) for i in (points(n)[:, 1].argmax(), points(n)[:, 1].argmin())] for n in ("superior_vena_cava", "inferior_vena_cava_a", "aortic_arch", "pulmonary_trunk", "left_anterior_descending_artery")}, {v: unit(mouth(v, "left_cardiac_atrium")) for v in veins})
for o in done:
    o.data.validate()
for o in list(bpy.data.objects):
    if o not in done:
        bpy.data.objects.remove(o)
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_materials="NONE", export_texcoords=False, export_vertex_color="ACTIVE", export_animations=False)
pack(OUT)
print("HEART", {o.name: len(o.data.polygons) for o in done}, round(os.path.getsize(OUT) / 1e6, 2), "MB")
print("SPOTS", {k: unit(v) for k, v in centre.items()}, "apex", unit(apex), "axis", axis.round(3).tolist(), "facing", across.round(3).tolist())

# A left knee: bones, cartilage and menisci, a worn joint, a torn meniscus and a replacement joint.
# Bones, menisci, cartilage areas and where the ligaments hold on to the thigh bone: HuBMAP Human Reference Atlas
# (CC BY 4.0, credit HuBMAP). Cartilage thickness, the damage and the implant are ours. The ligaments are made on screen.
# blender -b --python blender/make_knee.py -- <folder with knee-male-left.glb> <out.glb>
# Worked out in millimetres on one grid: x to the outer side, y up, z to the front.
import bpy, math, os, re, sys
import numpy as np
import openvdb as vdb
from mathutils.kdtree import KDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import pack

SRC, OUT = sys.argv[sys.argv.index("--") + 1:]
S, H = 0.045, 0.6
MID, TILT = np.array([140.0, -415.0, -22.0]), math.radians(-6)  # the atlas's joint line leans; set level here
LOW, HIGH = np.array([72.0, -508.0, -76.0]), np.array([212.0, -334.0, 62.0])
SIZE = np.ceil((HIGH - LOW) / H / 8).astype(int) * 8
X, Y, Z = (LOW[i] + H * np.arange(SIZE[i], dtype=np.float32).reshape([-1 if j == i else 1 for j in range(3)]) for i in range(3))

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, "knee-male-left.glb"))
atlas = {o.name.replace("VH_M_", ""): o for o in bpy.data.objects if o.type == "MESH"}


def raw(name):
    o = atlas[name]
    v = np.empty(len(o.data.vertices) * 3, np.float32)
    o.data.vertices.foreach_get("co", v)
    m = np.array(o.matrix_world)
    v = v.reshape(-1, 3) @ m[:3, :3].T + m[:3, 3]
    v = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1) * 1000 - MID
    c, s = math.cos(TILT), math.sin(TILT)
    v = np.stack([v[:, 0] * c - v[:, 1] * s, v[:, 0] * s + v[:, 1] * c, v[:, 2]], 1) + MID
    o.data.calc_loop_triangles()
    f = np.empty(len(o.data.loop_triangles) * 3, np.int32)
    o.data.loop_triangles.foreach_get("vertices", f)
    return v.astype(np.float32), f.reshape(-1, 3)


# the thigh bone comes in patches: its own skin has holes where the named areas sit, so they are joined back first
PATCH = [n for n in atlas if n not in ("femur_L", "tibia_L", "fibula_L", "patella_L", "meniscus_L")]
def join(names):
    V, F, n = [], [], 0
    for name in names:
        v, f = raw(name)
        V.append(v); F.append(f + n); n += len(v)
    return np.concatenate(V), np.concatenate(F)
def weld(v, f):
    _, first, back = np.unique(np.rint(v * 50).astype(int), axis=0, return_index=True, return_inverse=True)
    f = back.ravel()[f]
    return v[first], f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 2] != f[:, 0])]
def solid(v, f, band=8):
    g = vdb.FloatGrid.createLevelSetFromPolygons((v - LOW.astype(np.float32)), triangles=f.astype(np.uint32), transform=vdb.createLinearTransform(voxelSize=H), halfWidth=band / H)
    a = np.empty(SIZE, np.float32)
    g.copyToArray(a)
    return a
def blur(f, mm):
    w = [np.exp(-0.5 * (np.fft.fftfreq(n, 1 / n) * H / mm) ** 2) for n in f.shape]
    k = [np.fft.fft(v / v.sum()).real for v in w]
    return np.fft.irfftn(np.fft.rfftn(f, axes=(0, 1, 2)) * k[0][:, None, None] * k[1][None, :, None] * k[2][None, None, :f.shape[2] // 2 + 1], f.shape, axes=(0, 1, 2)).astype(np.float32)
def sample(f, v):
    i = np.clip(np.rint((v - LOW) / H).astype(int), 0, SIZE - 1)
    return f[i[:, 0], i[:, 1], i[:, 2]]
rng = np.random.default_rng(7)
def cloud(mm):
    f = blur(rng.standard_normal(SIZE).astype(np.float32), mm)
    return f / f.std()
def both(a, b, k):  # joined with a soft seam k wide
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)
meet = lambda a, b, k: -both(-a, -b, k).astype(np.float32)  # the part shared by both, with a rounded edge
cut = lambda *f: np.maximum.reduce(np.broadcast_arrays(*f)).astype(np.float32)
step = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1))

v, f = weld(*join(["femur_L", *PATCH]))
femur = solid(v, f)
e = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), 1)
print("thigh bone open edges", int((np.unique(e, axis=0, return_counts=True)[1] == 1).sum()), "inside", float((femur < 0).mean()))
tibia, fibula, patella = (solid(*raw(n)) for n in ("tibia_L", "fibula_L", "patella_L"))
femur, tibia, fibula, patella = (blur(f, mm) for f, mm in ((femur, 0.7), (tibia, 1.3), (fibula, 1.3), (patella, 1.0)))
mv, mf = raw("meniscus_L")
inner = mv[:, 0] < mv[:, 0].mean()  # the inner (medial) one; faces never cross between the two
rings = {}
for key, side in (("medial", inner), ("lateral", ~inner)):
    rings[key] = mv[side], blur(solid(mv, mf[side[mf].all(1)]), 0.6) - 0.45
broad, fine = cloud(6), cloud(1.6)


def far(points, where):  # distance to a set of points, worked out only where it matters
    tree = KDTree(len(points))
    for i, p in enumerate(points):
        tree.insert(p, i)
    tree.balance()
    out = np.full(SIZE, 30, np.float32)
    at = np.argwhere(where)
    out[where] = [tree.find(p)[2] for p in (at * H + LOW).tolist()]
    return out
def dense(names):
    v, f = join(names)
    a, b, c = v[f[:, 0]], v[f[:, 1]], v[f[:, 2]]
    return np.concatenate([v, (a + b) / 2, (b + c) / 2, (c + a) / 2, (a + b + c) / 3])

smoothpart = [n for n in PATCH if re.search("articular|condyle_of|patellar_surface|distal_most", n)]
notch = dense([n for n in PATCH if re.search("cruciate|fossa", n)])
v, _ = raw("femur_L")
pads = np.concatenate([dense(smoothpart), v[(v[:, 1] < -414) & (v[:, 0] > 150) & (v[:, 0] < 176)]])
near = (femur > -2) & (femur < 5) & (Y < -368)
area = blur(np.maximum(far(pads, near) - 3.0, 2.6 - far(notch, near)), 1.0)
pad = {k: p for k, (p, _) in rings.items()}
middle = {k: (p.min(0) + p.max(0)) / 2 for k, p in pad.items()}
half = {k: (p.max(0) - p.min(0)) / 2 for k, p in pad.items()}
load = raw("distal_most_point_of_medial_condyle_of_femur_L")[0].mean(0)
worn = lambda c, r: step(1.25 - np.sqrt((X - c[0]) ** 2 * 1.5 + (Z - c[2]) ** 2) / r + 0.14 * broad + 0.03 * fine)  # 1 where the cartilage is gone

femCart = blur(meet(femur - 2.3, area, 2), 0.5)
plate = np.minimum.reduce([np.maximum((np.sqrt(((X - c[0]) / (half[k][0] * 0.96)) ** 2 + ((Z - c[2]) / (half[k][2] * 0.96)) ** 2) - 1) * half[k][0], c[1] - 9 - Y) for k, c in middle.items()])
room = 0.15 - np.minimum.accumulate(np.minimum(rings["medial"][1], rings["lateral"][1]), axis=1)
tibCart = cut(meet(tibia - 1.9, plate, 2), room)
pv = raw("patella_L")[0]
pc, ph = (pv.min(0) + pv.max(0)) / 2, (pv.max(0) - pv.min(0)) / 2
patCart = cut(patella - 2.4, Z - pc[2] + 3, (np.sqrt(((X - pc[0]) / ph[0]) ** 2 + ((Y - pc[1] - 3) / ph[1]) ** 2) - 0.84) * ph[1])
gone = worn(load + (2, 0, 4), 19), worn(middle["medial"], 15)
bald = [blur(meet(f - 1.5, np.maximum(a - 0.3, (0.42 - g) * 6), 1.5), 0.6) for f, a, g in ((femur, area, gone[0]), (tibia, np.maximum(plate, room), gone[1]))]  # bone laid bare
femWorn = cut(femur - 2.3 + 3.6 * gone[0] + 0.4 * np.clip(fine, 0, 2) * (X < 138), area)
tibWorn = cut(tibia - 1.9 + 3.4 * gone[1] + 0.4 * np.clip(fine, 0, 2) * (X < 138), plate, room)
meniscus = {k: f for k, (_, f) in rings.items()}

# a tear from the inner rim that turns along the ring and lifts a flap
c, h = middle["medial"], half["medial"]
round_ = np.arctan2(Z - c[2], -(X - c[0]))  # 0 at the outer edge, towards the front is positive
out_ = np.sqrt(((X - c[0]) / h[0]) ** 2 + ((Z - c[2]) / h[2]) ** 2)
slit = np.abs(out_ - (0.60 + 0.22 * step((round_ + 0.75) / 0.9)) - 0.03 * np.sin(round_ * 9)) * h[0] - 0.7
slit = np.where((round_ > -0.85) & (round_ < 0.25), slit, 9)
across = np.where(out_ < 0.84, np.abs(round_ - 0.2 - 0.35 * (out_ - 0.5)) * out_ * h[0] - 0.8, 9)
torn = blur(cut(meniscus["medial"], -np.minimum(slit, across).astype(np.float32)), 0.35)

# extra bone that grows at the edges of a worn joint
rim = np.argwhere((np.abs(femur) < 0.5) & (np.abs(area) < 0.5) & (Y < -398) & (X < load[0] - 9)) * H + LOW
shelf = np.argwhere((np.abs(tibia) < 0.5) & (np.abs(plate - 1.5) < 0.6) & (Y > middle["medial"][1] - 8) & (X < 150) & ((X < middle["medial"][0] - 6) | (Z > -4))) * H + LOW
def lip(points, bone):  # an uneven ridge along the edge
    f = far(points, (np.abs(bone) < 7) & (Y < -385)) - np.clip(1.5 + 1.1 * broad, 0.3, 3.4)
    return cut(blur(f, 0.7), -bone - 0.6)
femSpur, tibSpur = lip(rim, femur), lip(shelf, tibia)

# the replacement: a metal cap on the thigh bone, a metal tray on the shin bone cut flat, hard plastic between
level = middle["medial"][1] - 6.5
metal = blur(cut(femur - 3.0, area - 1.2, 1.2 - far(notch, near) - 1.0), 0.4)
row = int(round((level - 3 - LOW[1]) / H))
outline = np.broadcast_to(tibia[:, row:row + 1], SIZE)
tray = cut(outline - 0.2, Y - level - 2.8, level - Y)
stem = np.minimum(cut(np.sqrt((X - middle["medial"][0] * 0.5 - middle["lateral"][0] * 0.5) ** 2 + (Z - middle["medial"][2]) ** 2) - 6.5, Y - level, level - 34 - Y), 99)
tray = np.minimum(tray, stem).astype(np.float32)
plastic = cut(outline - 0.2 + 1.2, level + 2.9 - Y, Y - level - 13.5, 0.25 - metal)
plastic = blur(plastic, 0.6)

# bones end in an open tube, as a sawn long bone does, with marrow inside
TOP, END = -338.0, -503.0
def tube(f, start):  # hollow only in the shaft
    return cut(f, Y - TOP, END - Y, np.where(start(Y), -(f + 4.2), -9))
def marrow(f, start):
    return cut(f + 4.0, Y - TOP + 2.5, END + 2.5 - Y, np.where(start(Y), -9, 9))
upper, lower = (lambda y: y > -352), (lambda y: y < -490)

done = []
mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
def coords(o, what="vertices", key="co"):
    b = np.empty(len(o.data.vertices) * 3)
    (o.data.vertices if what == "vertices" else o.data.vertex_normals).foreach_get(key, b)
    b = b.reshape(-1, 3)
    return np.stack([b[:, 0], b[:, 2], -b[:, 1]], 1)
def part(name, field, faces, colour):
    field = np.clip(field, -3 * H, 3 * H)
    for axis in range(3):
        field[(slice(None),) * axis + ([0, -1],)] = 3 * H
    g = vdb.FloatGrid(3 * H)
    g.copyFromArray(field)
    pts, _, quads = g.convertToPolygons(0.0)
    pts, quads = np.asarray(pts, float) * H + LOW, np.asarray(quads)
    group = np.arange(len(pts))  # crumbs not joined to the piece are dropped
    a, b = quads[:, [0, 1, 2]].ravel(), quads[:, [1, 2, 3]].ravel()
    while True:
        low, top = np.minimum(group[a], group[b]), np.maximum(group[a], group[b])
        if (low == top).all():
            break
        np.minimum.at(group, top, low)
        while (group != group[group]).any():
            group = group[group]
    size = np.bincount(group[quads[:, 0]], minlength=len(pts))
    quads = quads[size[group[quads[:, 0]]] > 260]
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.stack([pts[:, 0], -pts[:, 2], pts[:, 1]], 1).tolist(), [], quads.tolist())
    me.validate()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    if len(me.polygons) * 2 > faces:
        m = o.modifiers.new("d", "DECIMATE")
        m.ratio = faces / (len(me.polygons) * 2)
        bpy.ops.object.modifier_apply(modifier="d")
    v = coords(o)
    a = o.data.color_attributes.new("Color", "BYTE_COLOR", "POINT")
    a.data.foreach_set("color", np.concatenate([np.clip(colour(v), 0, 1), np.ones((len(v), 1))], 1).ravel())
    v = (v - MID) * S
    o.data.vertices.foreach_set("co", np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).ravel())
    o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
    o.data.validate()
    done.append(o)

def tone(base, dark, much=0.3):
    return lambda v: mix(np.array([base]), np.array(dark), much * (0.5 + 0.35 * sample(broad, v) + 0.18 * sample(fine, v)))
def bone(f):
    def c(v):
        k = tone((0.70, 0.56, 0.37), (0.44, 0.27, 0.14), 0.42)(v)
        return mix(k, np.array((0.50, 0.24, 0.14)), 0.35 * step((np.abs(v[:, 1] + 415) - 8) / 30) * (sample(fine, v) > 1.5))  # small vessels enter near the ends
    return c
pearl, pink = tone((0.60, 0.70, 0.74), (0.45, 0.55, 0.60), 0.3), tone((0.66, 0.47, 0.36), (0.50, 0.24, 0.18), 0.4)
rough = lambda g: lambda v: mix(pearl(v), np.array((0.62, 0.44, 0.20)), 0.25 + 1.1 * sample(g, v))
red = tone((0.40, 0.085, 0.04), (0.60, 0.30, 0.10), 0.6)

part("femur", tube(femur, upper), 17000, bone(femur))
part("femurMarrow", marrow(femur, upper), 1500, red)
part("femurCartilage", femCart, 12000, pearl)
part("femurWorn", femWorn, 12000, rough(gone[0]))
raw_bone = lambda v: mix(np.array([(0.47, 0.17, 0.10)]), np.array((0.60, 0.36, 0.22)), 0.45 + 0.4 * sample(broad, v))
part("femurBald", bald[0], 3500, raw_bone)
part("tibiaBald", bald[1], 2500, raw_bone)
part("femurSpurs", femSpur, 7000, bone(femur))
part("femurMetal", metal, 11000, tone((0.5, 0.5, 0.5), (0.5, 0.5, 0.5)))
part("patella", patella, 5000, bone(patella))
part("patellaCartilage", patCart, 3000, pearl)
part("tibia", tube(tibia, lower), 15000, bone(tibia))
part("tibiaMarrow", marrow(tibia, lower), 1500, red)
part("fibula", tube(fibula, lower), 6000, bone(fibula))
part("tibiaCartilage", tibCart, 6000, pearl)
part("tibiaWorn", tibWorn, 6000, rough(gone[1]))
part("tibiaSpurs", tibSpur, 6000, bone(tibia))
part("meniscusOuter", meniscus["lateral"], 5000, pink)
part("meniscusInner", meniscus["medial"], 5000, pink)
part("meniscusTorn", torn, 7000, pink)
part("tray", tray, 7000, tone((0.5, 0.5, 0.5), (0.5, 0.5, 0.5)))
part("plastic", plastic, 9000, tone((0.80, 0.81, 0.80), (0.74, 0.75, 0.73)))

# ---- places for the ligaments and the name tags
unit = lambda p: ((np.array(p) - MID) * S).round(3).tolist()
def reach(f, x, y, z):  # first bone met along the one direction left open; given as (start, stop)
    for axis, a in enumerate((x, y, z)):
        if isinstance(a, tuple):
            for t in np.arange(a[0], a[1], math.copysign(0.3, a[1] - a[0])):
                p = np.array([t if i == axis else b for i, b in enumerate((x, y, z))], float)
                if sample(f, p[None])[0] < 0:
                    return p
centre = (middle["medial"] + middle["lateral"]) / 2
fv, tv = raw("fibula_L")[0], raw("tibia_L")[0]
head = fv[fv[:, 1] > fv[:, 1].max() - 6].mean(0)
y0 = middle["medial"][1]
tuber = max((reach(tibia, x, y0 - 44, (40, -40)) for x in np.arange(centre[0] - 8, centre[0] + 24, 2)), key=lambda p: p[2])
SPOTS = dict(aclTop=raw("anterior_cruciate_enthesis_L")[0].mean(0), pclTop=raw("posterior_cruciate_enthesis_L")[0].mean(0), mclTop=raw("medial_epicondylar_enthesis_L")[0].mean(0), lclTop=raw("lateral_epicondylar_enthesis_L")[0].mean(0),
             aclLow=reach(tibia, centre[0] - 1, (-380, -460), centre[2] + 15), pclLow=reach(tibia, centre[0] + 1, y0 - 9, (-80, 0)), mclLow=reach(tibia, (70, 140), y0 - 52, centre[2] + 2), mclMid=reach(tibia, (70, 140), y0 - 14, centre[2]), lclLow=head, tuber=tuber,
             kneecapLow=pv[pv[:, 1] < pv[:, 1].min() + 5].mean(0), kneecapTop=pv[pv[:, 1] > pv[:, 1].max() - 6].mean(0), kneecap=pc, inner=middle["medial"], outer=middle["lateral"], load=load, thighFront=reach(femur, 142, TOP, (50, -40)))
print("SPOTS", {k: unit(p) for k, p in SPOTS.items()}, "level", round((level - MID[1]) * S, 3))
for o in list(bpy.data.objects):
    if o not in done:
        bpy.data.objects.remove(o)
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_materials="NONE", export_texcoords=False, export_vertex_color="ACTIVE", export_animations=False)
pack(OUT)
print("KNEE", {o.name: len(o.data.polygons) for o in done}, round(os.path.getsize(OUT) / 1e6, 2), "MB")

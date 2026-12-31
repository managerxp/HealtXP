# The adult mouth: real teeth, gums, tongue and jaw bones.
# From BodyParts3D, (c) The Database Center for Life Science, CC BY 4.0.
# blender -b --python blender/make_mouth.py -- <folder with FJ1252..FJ1281.obj> <partof_BP3D_4.0_obj_99.zip> <out.glb>
# The atlas has 28 teeth. The four wisdom teeth are the second molars, a little smaller, one place further back.
# The gum is built round each real tooth: a cuff that dips at the front and back and rises between neighbours.
import bpy, bmesh, math, os, random, sys, zipfile
from mathutils import Vector, noise
from mathutils.bvhtree import BVHTree

SRC, ZIP, OUT = sys.argv[sys.argv.index("--") + 1:]
Z = zipfile.ZipFile(ZIP)
S, MID = 1 / 9, Vector((-1.0, -152, 1456))  # atlas millimetres to screen units, about the middle of the bite
ATLAS = {11: 1279, 12: 1280, 13: 1281, 14: 1277, 15: 1278, 16: 1276, 17: 1275, 21: 1265, 22: 1266, 23: 1267, 24: 1262, 25: 1264, 26: 1261, 27: 1263,
         31: 1258, 32: 1259, 33: 1260, 34: 1255, 35: 1257, 36: 1254, 37: 1256, 41: 1272, 42: 1273, 43: 1274, 44: 1269, 45: 1271, 46: 1268, 47: 1270}
# usual height of the crown in mm, by position from the middle: upper, lower
CROWN = {True: [10.2, 8.8, 10, 8.2, 7.8, 7.4, 7, 6.6], False: [8.6, 8.8, 10.2, 8.2, 7.6, 7.2, 6.8, 6.6]}
upper = lambda n: n < 30

bpy.ops.wm.read_factory_settings(use_empty=True)


def add(name, verts, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return o


def read(f):
    path = os.path.join(SRC, f"FJ{f}.obj")
    text = open(path).read() if os.path.exists(path) else Z.read(f"partof_BP3D_4.0_obj_99/FJ{f}.obj").decode("latin1")
    v, fs = [], []
    for l in text.splitlines():
        if l[:2] == "v ":
            v.append(Vector(map(float, l.split()[1:4])) - MID)
        elif l[:2] == "f ":
            fs.append([int(w.split("/")[0]) - 1 for w in l.split()[1:]])
    return v, fs


def modify(o, kind, **settings):
    bpy.context.view_layer.objects.active = o
    m = o.modifiers.new(kind, kind)
    for k, val in settings.items():
        setattr(m, k, val)
    bpy.ops.object.modifier_apply(modifier=m.name)


def join(parts, name):
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    parts[0].name = name
    return parts[0]


# ---- teeth ----
raw = {n: read(f) for n, f in ATLAS.items()}
middle = lambda v: sum(v, Vector()) / len(v)
for q in (10, 20, 30, 40):
    v, f = raw[q + 7]
    here = middle(v)
    step = here - middle(raw[q + 6][0])
    raw[q + 8] = ([here + step * 0.93 + (p - here) * 0.92 for p in v], f)

teeth = {}
for n, (v, f) in raw.items():
    way = 1 if not upper(n) else -1  # which way the crown points
    c = middle(v)
    axis = Vector((0, 0, way))
    # the long axis: from the middle of the root end to the middle of the crown end
    zs = sorted(v, key=lambda p: p.z * way)
    k = len(v) // 4
    axis = (middle(zs[-k:]) - middle(zs[:k])).normalized()
    tip = max((p - c).dot(axis) for p in v)
    height = CROWN[upper(n)][n % 10 - 1]
    ring = [p for p in v if abs(tip - (p - c).dot(axis) - height) < 1.6]
    teeth[n] = dict(v=v, f=f, axis=axis, c=c, tip=tip, height=height, neck=middle(ring), n=n)

ROW = {True: [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28], False: [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38]}
for row in ROW.values():
    for i, n in enumerate(row):
        a, b = teeth[row[max(0, i - 1)]]["neck"], teeth[row[min(15, i + 1)]]["neck"]
        t = teeth[n]
        t["along"] = ((b - a) - t["axis"] * (b - a).dot(t["axis"])).normalized()


def depth(t, p):  # how far below the biting end
    return t["tip"] - (p - t["c"]).dot(t["axis"])


def margin(t, p):  # how far below the biting end the gum starts, in this direction from the tooth
    out = p - t["neck"]
    out -= t["axis"] * out.dot(t["axis"])
    side = abs(out.normalized().dot(t["along"])) if out.length > 0.01 else 0
    front = t["n"] % 10 <= 3
    return t["height"] + 0.5 - (3.9 if front else 2.5) * side ** 2.6


def cuff(t):
    o = add("cuff", t["v"], t["f"])
    modify(o, "SUBSURF", levels=1)
    me = o.data
    normals = [v.normal.copy() for v in me.vertices]
    for v, nrm in zip(me.vertices, normals):
        deep = depth(t, v.co)
        fat = 0.75 + 0.5 * min(1, max(0, deep - t["height"]) / 4)
        p = v.co + nrm * fat
        lack = margin(t, p) - depth(t, p)
        if lack > 0:  # above the edge: pull down to it, and in towards the tooth
            p -= t["axis"] * lack
            mid = t["neck"] + t["axis"] * (p - t["neck"]).dot(t["axis"])
            p = mid + (p - mid) * (1 - 0.12 * min(1, lack / 4))
        v.co = p
    return o


BASE = {True: 21.5, False: -21.5}  # where the gum is cut flat, beyond what a patient ever sees


def ridge(group, up):  # the flesh that fills the space round neighbouring roots, down to the flat base
    bm = bmesh.new()
    for t in group:
        others = middle([o["neck"] for o in group if o is not t]) - t["neck"]
        for p in t["v"]:
            out, deep = p - t["neck"], depth(t, p) - t["height"]
            if deep > 0.6 or (deep > -1.3 and out.normalized().dot(others.normalized()) > 0.75):
                q = p + out.normalized() * 0.5
                q.z = min(q.z, BASE[True]) if up else max(q.z, BASE[False])
                bm.verts.new(q)
                if deep > 3:
                    bm.verts.new((q.x, q.y, BASE[up]))
    r = bmesh.ops.convex_hull(bm, input=bm.verts)
    bmesh.ops.delete(bm, geom=list({g for g in r["geom_interior"] + r["geom_unused"] if isinstance(g, bmesh.types.BMVert)}), context="VERTS")
    me = bpy.data.meshes.new("ridge")
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new("ridge", me)
    bpy.context.collection.objects.link(o)
    return o


gums = {}
for up, row in ROW.items():
    parts = [cuff(teeth[n]) for n in row] + [ridge([teeth[n] for n in row[i:i + 2]], up) for i in range(15)]
    if up:  # the atlas gum carries the roof of the mouth
        roof = add("roof", *read(1252))
        for v in roof.data.vertices:  # keep its outer rim inside the new one
            v.co.x *= 0.95
            v.co.y = v.co.y * 0.95 + 1
        parts.append(roof)
    g = join(parts, "gumUpper" if up else "gumLower")
    modify(g, "REMESH", mode="VOXEL", voxel_size=0.42)
    for v in g.data.vertices:
        v.co.z = min(v.co.z, BASE[True]) if up else max(v.co.z, BASE[False])
    modify(g, "SMOOTH", factor=0.5, iterations=8)
    far = g.vertex_groups.new(name="far")  # the bulges over the roots are gentle, the edges at the teeth stay crisp
    for v in g.data.vertices:
        t = min((teeth[n] for n in row), key=lambda t: (t["neck"] - v.co).length_squared)
        far.add([v.index], max(0, min(1, (depth(t, v.co) - t["height"] - 1.5) / 5)), "REPLACE")
    modify(g, "SMOOTH", factor=0.5, iterations=260, vertex_group="far")
    # the ripples on the front of the roof
    if up:
        for v in g.data.vertices:
            x, y = v.co.x, v.co.y
            if abs(x) < 15 and -20 < y < -2 and v.normal.z < -0.45:
                ripple = math.sin((y + 0.03 * x * x) * 2.1) * math.exp(-((abs(x) - 6) / 5) ** 2) * min(1, (y + 20) / 5) * min(1, (-2 - y) / 5)
                v.co.z -= 0.42 * ripple
                v.co.z += 0.35 * math.exp(-(x / 0.8) ** 2)
    modify(g, "DECIMATE", ratio=min(1, 46000 / (2 * len(g.data.polygons))))
    gums[up] = g

tongue = add("tongue", *read(2761))
modify(tongue, "SUBSURF", levels=2)
modify(tongue, "SMOOTH", factor=0.5, iterations=12)
for v in tongue.data.vertices:
    if v.normal.z > 0.2:
        v.co.z -= 0.9 * math.exp(-(v.co.x / 1.5) ** 2) * v.normal.z
        v.co.z += 0.25 * noise.noise(v.co * 0.45)
    v.co.z -= 1.0

bones = {}
for name, files in (("boneUpper", (3269, 3375)), ("boneLower", (3289,))):
    o = join([add(name, *read(f)) for f in files], name)
    if name == "boneUpper":  # only the part that carries the teeth and the floor of the nose
        bm = bmesh.new()
        bm.from_mesh(o.data)
        cut = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, 38), plane_no=(0, 0, 1), clear_outer=True)
        bm.to_mesh(o.data)
        bm.free()
    bones[name] = o

toothObjects = {n: add(f"t{n}", t["v"], t["f"]) for n, t in teeth.items()}

# ---- colour, with the soft dark that gathers in corners ----
random.seed(4)
RAYS = []
while len(RAYS) < 16:
    d = Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-1, 1)))
    if 0.2 < d.length < 1:
        RAYS.append(d.normalized())


def tree(objs):
    v, f = [], []
    for o in objs:
        k = len(v)
        v += [p.co.copy() for p in o.data.vertices]
        f += [[i + k for i in p.vertices] for p in o.data.polygons]
    return BVHTree.FromPolygons(v, f)


def paint(o, colour, bvh, strength):
    a = o.data.color_attributes.new("Color", "BYTE_COLOR", "POINT")
    for i, v in enumerate(o.data.vertices):
        hits = facing = 0
        start = v.co + v.normal * 0.12
        for d in RAYS:
            if d.dot(v.normal) > 0.1:
                facing += 1
                hit = bvh.ray_cast(start, d, 9)
                hits += 1 - hit[3] / 9 if hit[0] else 0
        shade = 1 - strength * hits / max(1, facing)
        a.data[i].color = (*[max(0, min(1, c * shade)) for c in colour(v)], 1)
    for p in o.data.polygons:
        p.use_smooth = True


mix = lambda a, b, t: tuple(x + (y - x) * max(0, min(1, t)) for x, y in zip(a, b))
ENAMEL, NECK, ROOT, EDGE = (0.86, 0.80, 0.68), (0.78, 0.66, 0.45), (0.67, 0.52, 0.31), (0.82, 0.80, 0.74)
PINK, RED, PALE = (0.62, 0.20, 0.19), (0.44, 0.075, 0.085), (0.68, 0.28, 0.25)

for up, row in ROW.items():
    bvh = tree([gums[up]] + [toothObjects[n] for n in row])
    alone = {n: tree([toothObjects[n]]) for n in row}
    for n in row:
        t = teeth[n]

        def enamel(v, t=t, front=n % 10 <= 3):
            d = depth(t, v.co)
            c = mix(ENAMEL, NECK, (d / t["height"]) ** 3)
            if front:
                c = mix(EDGE, c, d / 2.6)
            return mix(c, ROOT, (d - t["height"]) / 1.4)
        paint(toothObjects[n], enamel, alone[n], 0.75)

    necks = [(teeth[n], teeth[n]["neck"]) for n in row]

    def gum(v, up=up, necks=necks):
        near = sorted(((x[1] - v.co).length_squared, i) for i, x in enumerate(necks))[:4]
        weigh = [1 / (q + 4) for q, _ in near]
        d = sum(w * (depth(necks[i][0], v.co) - necks[i][0]["height"]) for w, (_, i) in zip(weigh, near)) / sum(weigh)
        neck = necks[near[0][1]][1]
        c = mix(PALE, PINK, (d + 1) / 3)  # paler at the edge, firm pink, then the redder soft lining
        c = mix(c, RED, (d - 5.5 + 1.2 * noise.noise(v.co * 0.3)) / 4)
        inside = (v.co - neck).to_2d().dot(neck.to_2d()) < 0
        if up and inside:
            c = mix(c, (0.72, 0.36, 0.32), 0.8)
        speck = noise.noise(v.co * 0.9) * 0.05
        return tuple(x * (1 + speck) for x in c)
    paint(gums[up], gum, bvh, 0.85)

paint(tongue, lambda v: tuple(x * (1 + 0.12 * noise.noise(v.co * 1.6)) for x in mix((0.55, 0.17, 0.17), (0.36, 0.07, 0.09), (v.co.y - 5) / 25 + (0.4 if v.normal.z < 0 else 0))), tree([tongue, gums[False]]), 0.6)
for o in bones.values():
    paint(o, lambda v: tuple(x * (1 + 0.1 * noise.noise(v.co * 0.25)) for x in (0.76, 0.66, 0.47)), tree([o]), 0.7)

# ---- place, size, export: each tooth keeps its own middle at the neck, so an implant can stand there ----
for o in list(bpy.data.objects):
    at = teeth[int(o.name[1:])]["neck"] if o.name[1:].isdigit() else Vector()
    for v in o.data.vertices:
        v.co = (v.co - at) * S
    o.location = at * S
    if o.name[1:].isdigit():
        o["axis"] = [teeth[int(o.name[1:])]["axis"][i] for i in (0, 2, 1)]
        o["axis"][2] *= -1
        o["crown"] = teeth[int(o.name[1:])]["height"] * S
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_extras=True, export_materials="NONE", export_vertex_color="ACTIVE", export_texcoords=False, export_animations=False)
names = {o.name for o in bpy.data.objects}
assert len([x for x in names if x[1:].isdigit()]) == 32 and {"gumUpper", "gumLower", "tongue", "boneUpper", "boneLower"} <= names, names
print("MOUTH", {o.name: len(o.data.polygons) for o in bpy.data.objects if not o.name[1:].isdigit()}, round(os.path.getsize(OUT) / 1e6, 2), "MB")

# The brain: two real halves with every fold, the deep parts on their own, and a flat slice through the middle.
# Shapes from the HuBMAP Human Reference Atlas (CC BY 4.0, credit HuBMAP). The colours are ours, and so are the surface
# arteries: they are grown along the atlas's own grooves from the side cleft, because no atlas we hold has them.
# blender -b --python blender/make_brain.py -- <folder with brain-female.glb> <out.glb> <slice.webp>
# Worked out in millimetres on one grid: x to the patient's left, y up, z to the front.
import bpy, heapq, math, os, re, sys, time
import numpy as np
import openvdb as vdb
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import pack

began = time.time()
said = lambda what: print("AT", round(time.time() - began), what, flush=True)
SRC, OUT, SLICE = sys.argv[sys.argv.index("--") + 1:]
S, H = 0.045, 0.6  # millimetres to screen units; grid step
MID = np.array([-6.5, 786.0, -66.0])
LOW, HIGH = np.array([-78.0, 707.0, -152.0]), np.array([66.0, 862.0, 24.0])
SIZE = np.ceil((HIGH - LOW) / H).astype(int)
CUT = 795.0  # height of the slice: through the deep grey parts and the fluid spaces
ROW = int(round((CUT - LOW[1]) / H))

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, "brain-female.glb"))
atlas = {o.name.replace("VH_F_", "").replace("Allen_", ""): o for o in bpy.data.objects if o.type == "MESH"}

# what each part belongs to. Five of the atlas's names sit on the wrong shape; they are sorted here by where they are.
KINDS = [("fluid", "(?<!atrium_of_)lateral_ventricle|third_v|fourth_v|aqueduct|central_canal"), ("frontal", "atrium_of|posteroventral_putamen|frontal_gyrus|rectus|orbital|paracentral_lobule_rostral|frontal_operc|frontal_agran|paracing|rostral_gyrus"),
         ("temporal", "frontomarginal|tempor|planum|Heschl|parahipp|fusiform_gyrus_temp|ambiens|piriform"), ("white", "frontal_pole|perirhinal|white_matter_of_fore|callosum|fornix|commissure|optic|tract|stria"),
         ("motor", "primary_motor"), ("touch", "postcentral"), ("parietal", "pariet|supramarg|angular|precuneus|paracentral"), ("occipital", "occip|cuneus|lingual"), ("limbic", "cingul|isthmus|subcall|insula"),
         ("cerebellum", "cerebell.*(?<!peduncle_brachium_conjunctivum)(?<!_peduncle)$|paravermis"), ("innerwhite", "white_matter_of_hind"), ("stem", "pons|pontine|medulla|olive|peduncle|collicul|midbrain|pretectal"), ("deep", "")]
NAMES = [k for k, _ in KINDS]
def kind(name):
    bare = name[:-2]
    if "white_matter_of_hind" in name:
        return NAMES.index("innerwhite")
    return next(i for i, (_, k) in enumerate(KINDS) if re.search(k, bare))


def raw(name):
    o = atlas[name]
    v = np.empty(len(o.data.vertices) * 3, np.float32)
    o.data.vertices.foreach_get("co", v)
    v = v.reshape(-1, 3)
    m = np.array(o.matrix_world)
    v = v @ m[:3, :3].T + m[:3, 3]
    o.data.calc_loop_triangles()
    f = np.empty(len(o.data.loop_triangles) * 3, np.int32)
    o.data.loop_triangles.foreach_get("vertices", f)
    return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1) * 1000, f.reshape(-1, 3)


grid = lambda: np.full(SIZE, 3 * H, np.float32)
halves, label, nearest = {"L": grid(), "R": grid()}, np.full(SIZE, 255, np.uint8), grid()
flat = np.full((len(NAMES), SIZE[0], SIZE[2]), 3 * H, np.float32)  # the same, on the slice only
for name in atlas:
    v, f = raw(name)
    g = vdb.FloatGrid.createLevelSetFromPolygons((v - LOW).astype(np.float32), triangles=f.astype(np.uint32), transform=vdb.createLinearTransform(voxelSize=H), halfWidth=3.0)
    a = np.maximum(np.floor((v.min(0) - LOW) / H).astype(int) - 3, 0)
    b = np.minimum(np.ceil((v.max(0) - LOW) / H).astype(int) + 4, SIZE)
    part = np.empty(b - a, np.float32)
    g.copyToArray(part, ijk=tuple(int(i) for i in a))
    at, k = tuple(slice(i, j) for i, j in zip(a, b)), kind(name)
    if a[1] <= ROW < b[1]:
        here = flat[k][at[0], at[2]]
        np.minimum(here, part[:, ROW - a[1]], out=here)
    if NAMES[k] == "fluid":
        continue
    for side in ("LR" if name == "optic_chiasm" else "L" if v[:, 0].mean() > -6.5 else "R"):  # by where it lies: the atlas's own letters are the other way round
        here = halves[side][at]
        np.minimum(here, part, out=here)
    closer = part < nearest[at]
    nearest[at][closer] = part[closer]
    label[at][closer] = k
    del part


said("volumes")
def blur(f, mm):
    w = [np.exp(-0.5 * (np.fft.fftfreq(n, 1 / n) * H / mm) ** 2) for n in f.shape]
    k = [np.fft.fft(v / v.sum()).real for v in w]
    return np.fft.irfftn(np.fft.rfftn(f, axes=(0, 1, 2)) * k[0][:, None, None] * k[1][None, :, None] * k[2][None, None, :f.shape[2] // 2 + 1], f.shape, axes=(0, 1, 2)).astype(np.float32)
def sample(f, v):
    i = np.clip(np.rint((v - LOW) / H).astype(int), 0, SIZE - 1)
    return f[i[:, 0], i[:, 1], i[:, 2]]
rng = np.random.default_rng(5)
def cloud(mm):
    f = blur(rng.standard_normal(SIZE).astype(np.float32), mm)
    return f / f.std()
near = {s: blur((f < 0).astype(np.float32), 1.0) for s, f in halves.items()}  # the same, for the thin lines at the bottom of a groove
broad, hair = cloud(5), cloud(2.2)
full = {s: blur((f < 0).astype(np.float32), 3.2) for s, f in halves.items()}  # how much tissue is around a point: high in a groove, low on a crest
mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[:, None]
CREST, GROOVE, CREAM, TAN = (np.array(c) for c in ((0.52, 0.255, 0.195), (0.17, 0.032, 0.03), (0.74, 0.60, 0.46), (0.42, 0.20, 0.15)))


def coords(o):
    b = np.empty(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get("co", b)
    b = b.reshape(-1, 3)
    return np.stack([b[:, 0], b[:, 2], -b[:, 1]], 1)
def normals(o):
    b = np.empty(len(o.data.vertices) * 3)
    o.data.vertex_normals.foreach_get("vector", b)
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
def paint(o, v, c, kinds=None):  # the fourth number says which area a point belongs to, for the screen to colour
    a = o.data.color_attributes.new("Color", "BYTE_COLOR", "POINT")
    alpha = np.ones(len(v)) if kinds is None else (kinds * 16 + 8) / 255
    a.data.foreach_set("color", np.concatenate([np.clip(c, 0, 1), alpha[:, None]], 1).ravel())
    v = (v - MID) * S
    o.data.vertices.foreach_set("co", np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).ravel())
    o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
    o.data.validate()


def skin(v, side):
    k = sample(label, v)
    # how far below the folds around it a point sits, on two scales, against this brain's own range
    bark = k < 10
    groove = np.zeros(len(v))
    for f, low, high in ((full[side], 14, 58), (near[side], 52, 90)):  # over half the surface is hidden inside the folds, so the range starts low
        x = sample(f, v)
        p, q = np.percentile(x[bark], (low, high))
        groove = np.maximum(groove, np.clip((x - p) / (q - p), 0, 1) ** 1.3)
    bark = mix(mix(CREST[None], TAN, 0.25 + 0.2 * sample(broad, v)), GROOVE, groove)
    inner = np.isin(k, [NAMES.index(n) for n in ("white", "innerwhite", "stem")])
    c = np.where(inner[:, None], mix(CREAM[None] * (1 + 0.05 * sample(broad, v))[:, None], TAN, groove * 0.7), bark)
    return np.where((k == NAMES.index("deep"))[:, None], mix(TAN[None], CREAM, 0.3 + 0.1 * sample(broad, v)), c), k


def joined(n, a, b):  # which points hang together, given the lines between them
    group = np.arange(n)
    while True:
        low, top = np.minimum(group[a], group[b]), np.maximum(group[a], group[b])
        if (low == top).all():
            break
        np.minimum.at(group, top, low)
        while (group != group[group]).any():
            group = group[group]
    return group


def tubes(o, side):  # arteries over the side of one half, down the grooves
    v, n = coords(o), normals(o)
    out = 1 if side == "L" else -1
    far = (v[:, 0] - MID[0]) * out
    room = (sample(full[side], v) - 0.50) / 0.12
    links = [[] for _ in v]
    e = np.empty(len(o.data.edges) * 2, np.int32)
    o.data.edges.foreach_get("vertices", e)
    a, b = e.reshape(-1, 2).T
    group = joined(len(v), a, b)
    main = group == np.bincount(group).argmax()
    costs = np.linalg.norm(v[a] - v[b], axis=1) * (1 + 3.5 * (1 - np.clip((room[a] + room[b]) / 2, 0, 1))) + 40 * (np.minimum(far[a], far[b]) < 20)
    for a, b, cost in zip(a.tolist(), b.tolist(), costs.tolist()):
        links[a].append((b, cost)); links[b].append((a, cost))
    root = int(np.argmin(np.linalg.norm(v - (MID[0] + out * 36, 779, -29), axis=1) + 999 * ~main))
    best, back, heap = [math.inf] * len(v), [-1] * len(v), [(0.0, root)]
    best[root] = 0
    while heap:
        d, a = heapq.heappop(heap)
        if d > best[a]:
            continue
        for b, c in links[a]:
            if d + c < best[b]:
                best[b], back[b] = d + c, a
                heapq.heappush(heap, (d + c, b))
    k = sample(label, v)
    field = np.flatnonzero((far > 26) & (v[:, 1] > 752) & (v[:, 1] < 842) & ~np.isin(k, [NAMES.index(x) for x in ("cerebellum", "stem")]) & (v[:, 2] > -128) & np.isfinite(best))  # reachable from the root
    ends, gap = [root], np.linalg.norm(v[field] - v[root], axis=1)
    for _ in range(30):  # spread out: each new end is the point furthest from the ones before
        i = int(np.argmax(gap))
        ends.append(int(field[i]))
        gap = np.minimum(gap, np.linalg.norm(v[field] - v[field[i]], axis=1))
    load, paths = np.zeros(len(v)), []
    for end in ends[1:]:
        p = [end]
        while p[-1] != root:
            p.append(int(back[p[-1]]))
        load[p] += 1
        paths.append(p[::-1])
    V, F, used = [], [], set()
    for p in sorted(paths, key=len, reverse=True):
        cut = next((i for i, q in enumerate(p) if q not in used), len(p))
        p = p[max(0, cut - 1):]
        used.update(p)
        if len(p) < 5:
            continue
        line, r = v[p].copy(), 0.34 + 0.2 * np.sqrt(load[p])
        for _ in range(4):
            line[1:-1] = (line[:-2] + 2 * line[1:-1] + line[2:]) / 4
            r[1:-1] = (r[:-2] + 2 * r[1:-1] + r[2:]) / 4
        for _ in range(16):  # raised towards the opening of the groove until it lies on the tissue, not in it
            up = line - (MID[0] + out * 24, 782, -62)
            sunk = sample(halves[side], line) < 0.35 + r * 0.5
            line += sunk[:, None] * 0.3 * up / np.linalg.norm(up, axis=1)[:, None]
        for _ in range(3):
            line[1:-1] = (line[:-2] + 2 * line[1:-1] + line[2:]) / 4
        r = r * np.minimum(1, np.linspace(len(p) / 6, 0.5, len(p)))  # thin out at the tip
        for i in range(len(p)):
            d = line[min(i + 1, len(p) - 1)] - line[max(i - 1, 0)]
            d /= np.linalg.norm(d) + 1e-9
            u = np.cross(d, n[p[i]]); u /= np.linalg.norm(u) + 1e-9
            w = np.cross(d, u)
            V += [line[i] + (u * math.cos(t) + w * math.sin(t)) * r[i] for t in np.arange(6) * math.pi / 3]
            if i:
                s = len(V) - 12
                F += [[s + j, s + (j + 1) % 6, s + 6 + (j + 1) % 6, s + 6 + j] for j in range(6)]
    return np.array(V), F


said("colour fields")
kept = []
for side, field in halves.items():
    field = blur(np.clip(field - 0.35, -3 * H, 3 * H), 0.35)  # the atlas's parts welded into one skin
    for axis in range(3):
        field[(slice(None),) * axis + ([0, -1],)] = 3 * H
    g = vdb.FloatGrid(3 * H)
    g.copyFromArray(field)
    pts, _, quads = g.convertToPolygons(0.0)
    pts, quads = np.asarray(pts, float) * H + LOW, np.asarray(quads)[:, ::-1]
    # the sealed hollows nobody can see are left out: only skins joined to a big one are kept
    group = joined(len(pts), quads[:, [0, 1, 2]].ravel(), quads[:, [1, 2, 3]].ravel())
    count = np.bincount(group[quads[:, 0]], minlength=len(pts))
    keep = count[group[quads[:, 0]]] > 4000
    print("half", side, len(quads), "kept", int(keep.sum()), sorted(count[count > 0].tolist())[-5:])
    o = new("half" + side, pts, quads[keep].tolist(), 78000)
    kept.append((side, o))
said("halves")
arteries = [tubes(o, side) for side, o in kept]
for side, o in kept:
    v = coords(o)
    paint(o, v, *skin(v, side))
said("artery paths")
for (side, _), (V, F) in zip(kept, arteries):
    o = new("arteries" + side, V, F, 16000)
    v = coords(o)
    paint(o, v, np.array([[0.50, 0.035, 0.03]]) * (1 + 0.06 * sample(broad, v))[:, None])

for name, parts, colour, faces in (("striatum", "head_of_caudate|body_of_caudate|tail_of_caudate|^putamen|accumbens", (0.40, 0.30, 0.52), 9000), ("nigra", "substantia_nigra", (0.05, 0.03, 0.035), 900),
                                   ("hippocampus", "of_hippocampus", (0.72, 0.42, 0.12), 3500), ("thalamus", "^thalamus", (0.50, 0.36, 0.30), 5000)):
    V, F, n = [], [], 0
    for part in atlas:
        if re.search(parts, part):
            v, f = raw(part)
            V.append(v); F += (f + n).tolist(); n += len(v)
    o = new(name, np.concatenate(V), F, faces)
    v = coords(o)
    paint(o, v, np.array([colour]) * (1 + 0.07 * sample(broad, v))[:, None])

said("parts")
# ---- the slice, as a picture: what is under the knife at that height
def finer(f, k=4):
    for axis in (0, 1):
        n = f.shape[axis]
        x = np.linspace(0, n - 1, n * k)
        i = np.minimum(x.astype(int), n - 2)
        t = (x - i).reshape((-1, 1) if axis == 0 else (1, -1))
        t = t * t * (3 - 2 * t) * 0.5 + t * 0.5
        f = np.take(f, i, axis) * (1 - t) + np.take(f, i + 1, axis) * t
    return f
fields = {n: finer(flat[i]) for i, n in enumerate(NAMES)}
edge = lambda f, soft=0.18: np.clip(0.5 - f / (2 * soft), 0, 1)[..., None]
brain = np.minimum.reduce([f for n, f in fields.items() if n != "fluid"])
bark = np.minimum.reduce([fields[n] for n in ("frontal", "motor", "touch", "parietal", "temporal", "occipital", "limbic")])
wide, high = brain.shape
speck = finer(broad[:, ROW]), finer(hair[:, ROW])
c = np.broadcast_to(CREAM, (wide, high, 3)) * (1 + 0.035 * speck[0] + 0.02 * speck[1])[..., None]
for f, colour in ((bark - 0.1, TAN * 0.95), (fields["deep"] + 0.1, TAN * 1.05), (fields["fluid"], np.array((0.045, 0.03, 0.04)))):
    c = c + (colour * (1 + 0.05 * speck[1])[..., None] - c) * edge(f)
whole = np.minimum(brain - 0.45, fields["fluid"])
c = c * (1 - 0.45 * np.clip(1 + whole / 0.9, 0, 1))[..., None]
srgb = np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, 1) ** (1 / 2.4) - 0.055)
pixels = np.concatenate([np.clip(srgb, 0, 1), edge(whole, 0.3)], 2)
im = bpy.data.images.new("slice", wide, high, alpha=True)
im.pixels.foreach_set(pixels.transpose(1, 0, 2).astype(np.float32).ravel())  # left to right is x, bottom to top is z
im.file_format = "WEBP"
im.filepath_raw = SLICE
im.save(quality=82)

said("slice")
unit = lambda p: ((np.array(p) - MID) * S).round(2).tolist()
middle = lambda parts, out=0: unit(np.concatenate([raw(n)[0] for n in atlas if re.search(parts, n) and (not out or (raw(n)[0][:, 0].mean() + 6.5) * out > 0)]).mean(0))
spots = {k: middle(p, 1) for k, p in dict(putamen="^putamen", nigra="substantia_nigra", hippocampus="of_hippocampus", thalamus="^thalamus", motor="primary_motor", touch="postcentral", speech="opercular_part|triangular_part",
         frontal="middle_frontal", parietal="angular|supraparietal", temporal="middle_temporal", occipital="inferior_occipital|occipital_pole", cerebellum="lateral_hemisphere", pons="basilar_part", callosum="callosum", ventricle="body_of_lateral", medulla="tegmentum_of_medulla", cingulate="caudal_posterior", lingual="lingual").items()}
for o in list(bpy.data.objects):
    if o not in done:
        bpy.data.objects.remove(o)
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_materials="NONE", export_texcoords=False, export_vertex_color="ACTIVE", export_animations=False)
pack(OUT)
print("BRAIN", {o.name: len(o.data.polygons) for o in done}, round(os.path.getsize(OUT) / 1e6, 2), "MB, slice", wide, high, round(os.path.getsize(SLICE) / 1e3), "KB")
print("SPOTS", spots, "slice", unit((LOW[0], LOW[1] + ROW * H, LOW[2])), unit((LOW + SIZE * H)))

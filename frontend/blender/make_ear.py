# A right ear cut open from the front: the outer ear, canal, eardrum, hearing bones, cochlea and balance canals.
# Bone, canal, eardrum, hearing bones, inner ear, hearing nerve and artery: specimen Alpha of the OpenEar library (Sieber et al. 2019,
# doi 10.5281/zenodo.1473724, CC BY 4.0), adapted. The outer ear, skin, soft tissue, the tube to the nose, wax and fluid are ours.
# blender -b --python blender/make_ear.py -- <folder with the OpenEar .ply files> <ear.glb> <ear-cut.png>
# Millimetres: x inwards, y up, z to the front.
import bpy, os, sys
import numpy as np
import openvdb as vdb
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from flesh import blend, finish, mix, noise, paint, picture, read, rgb, step, thing

SRC, OUT, CUT = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
H = 0.25
LOW, HIGH = np.array([-29.0, -11.0, -12.0]), np.array([56.0, 57.0, 28.0])
SIZE = tuple(np.ceil((HIGH - LOW) / H).astype(int))
X, Y, Z = np.meshgrid(*[(np.arange(n) * H + l).astype(np.float32) for n, l in zip(SIZE, LOW)], indexing="ij", sparse=True)
both = lambda *f: np.maximum.reduce(np.broadcast_arrays(*f))
either = lambda *f: np.minimum.reduce(np.broadcast_arrays(*f))


def solid(name, reach=2.5):  # a scanned shape as distances, true up to "reach" millimetres from its skin
    b = open(os.path.join(SRC, name + ".ply"), "rb").read()
    i = b.index(b"end_header\n") + 11
    head = b[:i].decode("latin1")
    nv, nf = (int(head.split(f"element {k} ")[1].split()[0]) for k in ("vertex", "face"))
    wide = head.split("element vertex")[1].split("element face")[0].count("property ")
    v = np.frombuffer(b, "<f4", nv * wide, i).reshape(-1, wide)[:, [2, 0, 1]]
    f = np.frombuffer(b, np.dtype([("n", "u1"), ("i", "<i4", 3)]), nf, i + nv * wide * 4)
    assert (f["n"] == 3).all(), name
    g = vdb.FloatGrid.createLevelSetFromPolygons((v - LOW).astype(np.float32), triangles=f["i"].astype(np.uint32), transform=vdb.createLinearTransform(voxelSize=H), halfWidth=reach / H)
    a = np.empty(SIZE, np.float32); g.copyToArray(a)
    return a


def blur(f, mm):
    for k in range(3):
        n = int(np.ceil(3 * mm / H)); w = np.exp(-0.5 * (np.arange(-n, n + 1) * H / mm) ** 2); w /= w.sum()
        g = np.zeros_like(f); s = np.moveaxis(f, k, 0); t = np.moveaxis(g, k, 0); m = s.shape[0]
        for d, q in zip(range(-n, n + 1), w):
            t += s[np.clip(np.arange(m) + d, 0, m - 1)] * np.float32(q)
        f = g
    return f


def local(f, mm, *near):  # the same, only where the shape is
    spot = f < 1.5
    a, b = zip(*[(lambda w: (max(w[0] - 6, 0), w[-1] + 7))(np.flatnonzero(spot.any(tuple(j for j in range(3) if j != k)))) for k in range(3)])
    w = tuple(slice(i, j) for i, j in zip(a, b)); g = f.copy(); g[w] = blur(f[w], mm)
    return g


def bar(p, line, radii, flat=1.0):  # a smooth bar through some points
    line, at = np.array(line, float), np.linspace(0, len(line) - 1, 5 * len(line) - 4)
    pts = np.stack([np.interp(at, range(len(line)), line[:, k]) for k in range(3)], 1)
    for _ in range(6):
        pts[1:-1] = (pts[:-2] + 2 * pts[1:-1] + pts[2:]) / 4
    r, out = np.interp(at, np.linspace(0, len(line) - 1, len(radii)), radii), None
    for a, b, ra, rb in zip(pts, pts[1:], r, r[1:]):
        d = b - a
        t = np.clip(sum((p[k] - a[k]) * d[k] for k in range(3)) / (d @ d), 0, 1)
        f = np.sqrt((p[0] - a[0] - t * d[0]) ** 2 + (p[1] - a[1] - t * d[1]) ** 2 + ((p[2] - a[2] - t * d[2]) / flat) ** 2) - (ra + (rb - ra) * t)
        out = f if out is None else np.minimum(out, f)
    return out.astype(np.float32)


bone = solid("Bone", 3.5)
canal = solid("External_Auditory_Canal", 4)
drum, hammer, anvil, stirrup = (solid(n) for n in ("Tympanic_Membrane", "Malleus", "Incus", "Stapes"))
upper, lower, nerve, artery = (solid(n) for n in ("Scala_Vestibuli", "Scala_Tympani", "Cochleo_Vestibular_Nerve", "Carotis"))
brain = solid("Sinus_Dura", 1)
inner = local(blend(upper, lower, 0.5) - 0.12, 0.2)
canalIn = bar((X, Y, Z), [(21, 21.8, 24.4), (14, 21.2, 24.2), (6, 20.4, 22.6), (-1, 20, 20.4), (-9, 20, 18.2)], [3.9, 3.9, 3.8, 4.2, 5.0])
lumen = blend(canal, both(canalIn, X - 21.5), 1.2)
front = lambda x, y: 24 - 2.6 * step(x, 8, -5) - 7 * step(x, 25, 34) * step(y, 17.5, 21)  # where the head is cut: further back over the inner ear
cut = (Z - front(X, Y)).astype(np.float32)

# air spaces inside the bone: what the outside cannot reach through a wall half a millimetre thicker than it is
W = tuple(slice(int((i - l) / H), int((j - l) / H)) for i, j, l in zip((-1, 1.8, 2.5), (56, 37.5, 28), LOW))  # the scanned block
x, y, z = X[W[0]], Y[:, W[1]], Z[:, :, W[2]]
box = both(x - 55.4, -0.3 - x, y - 37, 2.3 - y, 3 - z)
free = (bone[W] > 0.5) & (box < 0)
seen = free & ((brain[W] < 0) | ((bone[W] > 3.2) & ~((x > 21) & (x < 41) & (y > 15) & (y < 33))) | (lumen[W] < 0))
for _ in range(260):
    old = seen.sum()
    for k in range(3):
        t, w, g = (np.moveaxis(a, k, 0) for a in (seen, free, seen.copy()))
        g[1:] |= t[:-1]; g[:-1] |= t[1:]; g &= w; t[:] = g
    if seen.sum() == old:
        break
grown = blur((seen | (brain[W] < 0)).astype(np.float32), 0.45)
air = np.full(SIZE, 0.5, np.float32)
air[W] = 0.5 - blur(((bone[W] > 0) & (box < 0) & (grown < 0.25) & (lumen[W] > 0)).astype(np.float32), 0.22)  # below zero inside an air space
print("air", (air < 0).sum() * H ** 3, "mm3", flush=True)

# ---- the outer ear: p to the back, u up, l outwards, from the mouth of the canal ----
n = int((5 - LOW[0]) / H)
lean = np.radians(30)
dx, dy, dz = X[:n:2] + 5.5, Y[:, ::2] - 20, Z[:, :, ::2] - 19  # every second point: nothing here is that fine
p, l = -dx * np.sin(lean) - dz * np.cos(lean), -dx * np.cos(lean) + dz * np.sin(lean)
p, u = p * np.cos(0.16) - dy * np.sin(0.16), dy * np.cos(0.16) + p * np.sin(0.16)
p, u, l = (a.astype(np.float32) for a in np.broadcast_arrays(p, u, l))
RIM = [(5, 2.5, -1), (0, 6, 1.5), (-6, 11, 3.5), (-8.5, 18, 5), (-6.5, 27, 6.5), (1, 34, 8), (11, 35.5, 9.5), (20, 30, 10.5), (24.5, 20, 11), (25, 8, 10.5), (22, -4, 9.5), (16.5, -14, 8), (11, -19, 7)]
rim = bar((p, u, l), RIM, [1.6, 2.2, 2.6, 2.7, 2.6, 2.3, 1.8])
fold = bar((p, u, l), [(5, -12.5, 7), (11, -10, 7.6), (15, -3, 8.6), (16, 6, 9), (14.5, 14, 8.6), (11.5, 21, 7.6), (8, 27, 6.6)], [2.6, 2.6, 3.0, 2.7, 1.7])
fold = blend(fold, bar((p, u, l), [(15, 12, 8.6), (9, 16.5, 7.2), (1, 18, 5.5), (-5, 18, 4)], [2.5, 2.1, 1.8]), 2)
tragus = bar((p, u, l), [(-9, -4, 5), (-7.2, 0, 6.2), (-8, 5, 5)], [3.4, 3.6, 2.8])
anti = bar((p, u, l), [(1, -12, 6), (5.5, -12.5, 7)], [3.0, 3.0])
lobe = (np.sqrt(((p - 6.5) / 9.5) ** 2 + ((u + 20) / 8.5) ** 2 + ((l - 6.3) / 3.2) ** 2) - 1) * 3.2
bowl = step(np.hypot((p - 4) / 11.5, (u - 2.5) / 15.5), 0.62, 1.02)
level = -2.5 + 9 * bowl
pad = np.array([(a, b) for a, b, _ in RIM[2:]] + [(2, -24), (-7, -14), (-10, -2)])
inside, near = np.zeros(p.shape, bool), np.full(p.shape, 99, np.float32)
for a, b in zip(pad, np.roll(pad, -1, 0)):
    d = b - a; t = np.clip(((p - a[0]) * d[0] + (u - a[1]) * d[1]) / (d @ d), 0, 1)
    near = np.minimum(near, np.hypot(p - a[0] - t * d[0], u - a[1] - t * d[1]))
    hit = (a[1] > u) != (b[1] > u)
    inside ^= hit & (p < d[0] * (u - a[1]) / (d[1] if d[1] else 1e-6) + a[0])
steep = 1 + 1.1 * (4 * bowl * (1 - bowl))
sheet = both(np.abs(l - level) / steep - 1.5, np.where(inside, -near, near))
ear = blend(blend(blend(sheet, rim, 1.6), fold, 2.2), blend(blend(tragus, anti, 2), lobe, 3), 2.2)
skin = np.full(SIZE, 6, np.float32)
side = (-4.6 + 0.0035 * (Y - 20) ** 2 - X)  # the side of the head
def finer(f, size):
    for k, m in enumerate(size):
        q = np.minimum(np.arange(m) / 2, f.shape[k] - 1.001); i = q.astype(int); t = (q - i).astype(np.float32).reshape([-1 if j == k else 1 for j in range(3)])
        f = np.take(f, i, k) * (1 - t) + np.take(f, i + 1, k) * t
    return f
skin[:n] = blur(finer(ear.astype(np.float32), (n, *SIZE[1:])), 0.35)
pinna = skin.copy()
line = np.interp(X, [-10, -2, 4, 15, 60], [50, 47, 42, 24, 24]), np.interp(X, [-10, 4, 20, 60], [-9, -3, 2.5, 3.0])
softly = lambda a, b, k: -blend(-a, -b, k)
head = both(softly(softly(side, either(Y - line[0], bone - 2.0) * 0.9, 5), line[1] - Y, 4), 3.4 - Z).astype(np.float32)
skin = blend(skin, side.astype(np.float32), 3.5)
body = both(blend(pinna, head, 3), -lumen, -air).astype(np.float32)
flesh = both(body, -bone - 0.02, cut)

# ---- the bone, opened in front of the inner ear so the whole of it can be seen ----
here = (inner < 0) | (nerve < 0.1)
flat = here.any(2)
loops = inner < 0
deep = np.where(loops.any(2), Z[0, 0][loops.argmax(2)] + 0.5, (here * Z).sum(2) / np.maximum(here.sum(2), 1)).astype(np.float32)
ring = flat.copy()
for _ in range(10):  # carry the depth a little past the edge
    g, c = np.zeros_like(deep), np.zeros_like(deep)
    for a, b in ((0, 1), (0, -1), (1, 1), (1, -1)):
        g += np.roll(deep * ring, b, a); c += np.roll(ring.astype(np.float32), b, a)
    deep = np.where(ring, deep, g / np.maximum(c, 1)); ring |= c > 0
pit = blur(np.repeat(flat[:, :, None].astype(np.float32), 3, 2), 0.5)[:, :, 1]
pit = both((0.12 - pit)[:, :, None] * 4, deep[:, :, None] - Z)
open_ = lambda f: both(f, -pit, cut, 3.2 - Z, line[1] - Y)
bones = open_(both(bone, -inner + 0.05, -nerve))
flesh = both(flesh, -pit, 0.4 - drum)
middle = both(air, 23.5 - X, X - 38.5, 15 - Y, Y - 33)  # the middle ear
parts = either(hammer, anvil, stirrup, drum)

# ---- colour ----
def at(f, v):  # a field at some points, smoothly
    q = np.clip((v - LOW) / H, 0, np.array(SIZE) - 1.001); i = q.astype(int); t = (q - i).astype(np.float32); s = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1):
                s = s + f[i[:, 0] + a, i[:, 1] + b, i[:, 2] + c] * (t[:, 0] if a else 1 - t[:, 0]) * (t[:, 1] if b else 1 - t[:, 1]) * (t[:, 2] if c else 1 - t[:, 2])
    return s
lumps = lambda v, k: noise(v[:, 0] * k + 40, v[:, 1] * k + 40, v[:, 2] * k + 40)
SKIN, WARM, DEEP, LINING, BONE, MARROW = (rgb(c) for c in ("d9a184", "cf8369", "a4543f", "d98f80", "e9dcc0", "8d4a38"))
def light(f, v, n_):  # darker where something stands close by
    return np.mean([np.clip(at(f, v + n_ * d) / d + 0.15, 0, 1) for d in (0.8, 1.8, 3.2)], 0)
def skinPaint(v, n_):
    a = light(body, v, n_)
    c = mix(SKIN, WARM, np.clip(0.25 + 0.5 * lumps(v, 0.16) + 0.5 * (1 - a), 0, 1)[:, None])
    c = mix(c, rgb("d8846f"), 0.45 * step(at(pinna, v + n_ * -2.2), -1.2, 0.4)[:, None] * (v[:, 0] < -5)[:, None])  # thin rims glow pink
    return mix(DEEP, c, (0.35 + 0.65 * a)[:, None]) * (0.96 + 0.08 * lumps(v, 2.2))[:, None]
def bonePaint(v, n_):
    c = mix(BONE, rgb("d2bd95"), lumps(v, 0.7)[:, None])
    c = mix(c, LINING, 0.9 * step(-at(lumen, v), -1.1, -0.5)[:, None])
    wet = step(-at(air, v + n_ * 0.5), -0.1, 0.1) * step(at(cut, v), -0.4, -1.2)
    c = mix(c, mix(MARROW, rgb("c98a78"), step(at(middle, v + n_ * 0.6), 0.25, 0.0)[:, None]), 0.75 * wet[:, None])
    return c * mix(0.4, 1, light(bones, v, n_))[:, None]
AXIS = np.array([36.4, 25.9])  # the middle of the spiral, seen from the front
def along(v):  # how far up the spiral: 0 at its wide end, 1 at the tip; less than 0 for the rest
    a, r = (np.arctan2(v[:, 1] - AXIS[1], v[:, 0] - AXIS[0]) / (2 * np.pi) + 0.5) % 1, np.hypot(v[:, 0] - AXIS[0], v[:, 1] - AXIS[1])
    t = a + (r < np.interp(a, [0, 0.4, 0.6, 0.75, 1], [2.4, 2.1, 1.7, 1.2, 0.45]))  # the gap between the turns
    rest = ((a < 0.07) & (r > 2.6)) | ((a > 0.88) & (r > 2.8)) | (v[:, 2] < 15.2) | (r > 5.6)
    return np.where(rest, -1, np.clip(t / 1.85, 0, 1))
def plain(h, deep_=None, k=1.0):
    return lambda v, n_: mix(rgb(h), rgb(deep_ or h), lumps(v, k)[:, None])

made, thin = [], local(drum - 0.2, 0.32)
def part(name, f, faces, colour, smooth=0):
    spot = np.argwhere(f < 2 * H); a = np.maximum(spot.min(0) - 2, 0); b = np.minimum(spot.max(0) + 3, SIZE)
    f = f[tuple(slice(i, j) for i, j in zip(a, b))].astype(np.float32)
    f = np.clip(blur(f, smooth) if smooth else f, -3 * H, 3 * H).copy()
    for k in range(3):
        s = np.moveaxis(f, k, 0); s[0] = s[-1] = 3 * H
    g = vdb.FloatGrid(3 * H); g.copyFromArray(f)
    v, _, q = g.convertToPolygons(0.0)
    o = thing(name, v * H + LOW + a * H, q, faces)
    v, n_ = read(o)
    c = colour(v, n_)
    paint(o, *(c if isinstance(c, tuple) else (c,)))
    made.append(o)


part("skin", flesh, 42000, skinPaint)
part("bone", bones, 46000, bonePaint)
part("drum", thin, 5000, lambda v, n_: mix(rgb("eadbcf"), rgb("d8aca0"), lumps(v, 0.6)[:, None]))
def torn(v):
    return np.linalg.norm(v - np.array([29.3, 20.6, 22.8]), axis=-1)
hole = np.sqrt((X - 29.3) ** 2 + (Y - 20.6) ** 2 + (Z - 22.8) ** 2) - 1.75 - 0.35 * np.sin(X * 3 + Z * 4) * np.cos(Y * 3.5)
part("drumTorn", both(thin, -hole), 5000, lambda v, n_: mix(mix(rgb("eadbcf"), rgb("d8aca0"), lumps(v, 0.6)[:, None]), rgb("a3262a"), step(torn(v), 3.2, 1.9)[:, None]))
for name, f in (("hammer", hammer), ("anvil", anvil), ("stirrup", stirrup)):
    part(name, local(f, 0.15) if name != "stirrup" else f - 0.05, 4000, plain("efe2c4", "d8c398", 1.3))
part("inner", inner, 17000, lambda v, n_: (mix(rgb("9a86c9"), rgb("7d69b4"), lumps(v, 0.8)[:, None]) * mix(0.6, 1, light(inner, v, n_))[:, None], np.where(along(v) < 0, 0, 0.1 + 0.9 * along(v))[:, None]))
part("nerve", both(nerve - 0.05, -inner), 7000, lambda v, n_: mix(rgb("ecd06c"), rgb("c9a23f"), noise(v[:, 0] * 0.5, v[:, 1] * 3.5 + 20, v[:, 2] * 3.5 + 20)[:, None]), 0.25)
part("artery", both(artery, cut + 0.02, line[1] - Y, 3.4 - Z), 4000, plain("a3201f", "8a1518"), 0)
TUBE = [(34.5, 19.4, 23.6), (38, 16.6, 26), (45, 11.5, 26.2), (54.5, 5, 26.6)]  # it runs in front of the cut, so all of it shows
tube = bar((X, Y, Z), TUBE, [1.9, 1.1, 1.3, 1.9])
half = Z - np.interp(X, [t[0] for t in TUBE], [t[2] for t in TUBE]) + 0.1
part("tube", both(tube - 0.8, -tube, half), 6000, lambda v, n_: mix(rgb("c96f63"), rgb("e0a08f"), step(at(tube, v), 0.15, 0.6)[:, None]))
part("fluid", both(middle + 0.02, Y - 25.5, -parts + 0.1, cut - 0.6 * 0), 7000, plain("d9a441", "c48a2c", 0.5), 0.15)
part("fluidTube", both(tube + 0.15, X - 39, half - 0.3), 1500, plain("d9a441", "c48a2c", 0.5))
plug = np.maximum(softly(canalIn, (np.sqrt(((X - 8.5) / 6.2) ** 2 + ((Y - 20.8) / 5.5) ** 2 + ((Z - 23.5) / 5.5) ** 2) - 1) * 5.5, 1.5) - 0.5 + 0.9 * noise(X * 0.9 + 40, Y * 0.9 + 40, Z * 0.9 + 40), cut - 1.4)
part("wax", plug, 7000, lambda v, n_: mix(rgb("5d3210"), rgb("b5761f"), lumps(v, 1.1)[:, None]), 0.25)

# ---- the cut face, painted from the same fields ----
K = 16  # dots to a millimetre
gx, gy = np.meshgrid((np.arange(int((HIGH[0] - LOW[0]) * K)) + 0.5) / K + LOW[0], HIGH[1] - (np.arange(int((HIGH[1] - LOW[1]) * K)) + 0.5) / K)
v = np.stack([gx, gy, front(gx, gy) - 0.4], -1).reshape(-1, 3)
c, alpha = np.zeros((len(v), 3)), np.zeros(len(v))
for i in range(0, len(v), 200000):
    w = v[i:i + 200000]
    b, a, e, s, f, pi, ar, d = (at(q, w) for q in (bones, air, lumen, skin, flesh, pinna, artery, bone))
    edge = -4.6 + 0.0035 * (w[:, 1] - 20) ** 2 - w[:, 0]  # the skin on the side of the head
    fat = mix(rgb("e6c06a"), rgb("f0d68f"), step(np.abs(noise(w[:, 0] * 0.9 + 9, w[:, 1] * 0.9 + 9) - 0.5), 0.02, 0.16)[:, None])
    grain = noise(w[:, 0] * 0.35 + 9, (w[:, 1] + 0.5 * w[:, 0]) * 2.4 + 30)
    meat = mix(rgb("9c3d36"), rgb("c06a5c"), grain[:, None])
    k = mix(fat, meat, step(w[:, 0] - 0.35 * (w[:, 1] - 8), 8, 13)[:, None])
    k = mix(k, rgb("e3b9a8"), step(d, 2.1, 1.3)[:, None] * step(w[:, 1], 22, 25)[:, None])  # the brain's tough cover, on the bone
    gristle = np.maximum(step(pi, -0.9, -1.3), step(np.abs(at(canalIn, w) - 2.0), 1.0, 0.6) * step(w[:, 0], 13, 11))
    k = mix(k, rgb("cfdcdc"), gristle[:, None])
    k = mix(k, rgb("d98f7d"), step(np.minimum(-np.minimum(pi, edge), e), 1.15, 0.85)[:, None])
    k = mix(k, rgb("b9614f"), step(np.minimum(-np.minimum(pi, edge), e), 0.35, 0.15)[:, None])
    hard = mix(rgb("f3e9d0"), rgb("dfcba2"), (0.5 * noise(w[:, 0] * 0.8 + 9, w[:, 1] * 0.8 + 9) + 0.3 * noise(w[:, 0] * 3.1 + 9, (w[:, 1] + w[:, 0]) * 3.1 + 9))[:, None])
    hard = mix(hard, rgb("b5654c"), 0.7 * step(a, 0.3, 0.02)[:, None])
    hard = mix(hard, LINING, step(e, 0.75, 0.5)[:, None])
    isBone = step(b, 0.06, -0.06)[:, None]
    k = mix(k, hard, isBone)
    wall = step(ar, 0.1, -0.05)[:, None]
    k = mix(k, mix(rgb("d98a80"), rgb("8d1216"), step(ar, -0.7, -0.95)[:, None]), wall)
    c[i:i + 200000], alpha[i:i + 200000] = k, np.maximum.reduce([step(f, 0.05, -0.05), isBone[:, 0], wall[:, 0] * (w[:, 1] > np.interp(w[:, 0], [20, 60], [2.5, 3]))])
picture(c.reshape(*gx.shape, 3), alpha.reshape(gx.shape), CUT)
finish(made, OUT)

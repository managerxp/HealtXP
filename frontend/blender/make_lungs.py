# A child's lungs: the left one whole, the right one cut open, the airway tree, and beside them one of the smallest airways with its air sacs, much enlarged.
# Lobes, windpipe and large airways: 3D Reference Object Library, Human Reference Atlas (CC BY 4.0), adapted from an adult scan. The rest is drawn here.
# First lungs_prep.py, then: blender -b --python blender/make_lungs.py -- <work.npz> <lungs.glb>
import bpy, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from flesh import blend, finish, mix, noise, paint, read, rgb, rod, step, surface, thing

WORK, OUT = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
W = np.load(WORK); made, rng = [], np.random.default_rng(3)
LOW = np.array([-136.0, 362.0, -160.0])
front = lambda y: -84 - 24 * step(y, 500, 440)  # the same as in lungs_prep.py
lumps = lambda v, k: noise(v[:, 0] * k + 400, v[:, 1] * k + 400, v[:, 2] * k + 400)[:, None]


def add(name, v, f, faces, colour):
    o = thing(name, v, f, faces); q, n = read(o); paint(o, colour(q, n)); made.append(o)


def pipes(name, lines, colour, sides=8, caps=False):  # round tubes: each line is a list of points and a list of widths
    V, F, at = [], [], 0
    for p, w in lines:
        p = np.asarray(p, float); n = len(p); w = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(w)), w)
        if caps:  # closed ends
            e0, e1 = p[0] - p[1], p[-1] - p[-2]; e0 *= w[0] * 0.4 / np.linalg.norm(e0); e1 *= w[-1] * 0.4 / np.linalg.norm(e1); p = np.concatenate([[p[0] + e0], p, [p[-1] + e1]]); w = np.r_[0, w, 0]; n += 2
        t = np.gradient(p, axis=0); t /= np.maximum(np.linalg.norm(t, axis=1, keepdims=True), 1e-9); side = np.cross(t[0], [0.13, 0.21, 0.97]); a = np.linspace(0, 2 * np.pi, sides, endpoint=False)
        for k, d in enumerate(t):
            side = side - d * (side @ d); side /= np.linalg.norm(side); u = np.cross(d, side); V.append(p[k] + w[k] * (np.cos(a)[:, None] * side + np.sin(a)[:, None] * u))
        i, j = (g.ravel() for g in np.meshgrid(np.arange(n - 1), np.arange(sides), indexing="ij")); m = (j + 1) % sides
        F.append(at + np.stack([i * sides + j, i * sides + m, (i + 1) * sides + m, (i + 1) * sides + j], 1)); at += n * sides
    add(name, np.concatenate(V), np.concatenate(F), 10 ** 9, colour)


def smooth(points, n):
    p = np.array(points, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; t = np.linspace(0, d[-1], n); q = np.stack([np.interp(t, d, p[:, k]) for k in range(3)], 1)
    for _ in range(max(2, n // 12)):
        q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
    return q


# ---- the lungs ----
D = W["dist"].astype(np.float32); X, Y, Z = np.meshgrid(*[np.arange(n, dtype=np.float32) + l for n, l in zip(D.shape[1:], LOW)], indexing="ij", sparse=True)
cellsAt = rng.uniform([-140, 360, -165], [130, 632, 5], (9000, 3)).astype(np.float32)
def lobules(v):  # the faint many-sided pattern on a lung: how far from the nearest border
    best = np.empty(len(v))
    for i in range(0, len(v), 1500):
        d = np.partition(((v[i:i + 1500, None] - cellsAt[None]) ** 2).sum(2), 1, axis=1)[:, :2] ** 0.5
        best[i:i + 1500] = np.abs(d[:, 1] - d[:, 0])
    return best
def lungPaint(v, n):
    c = mix(rgb("e79a8c"), rgb("f3b8a8"), lumps(v, 0.06)); c = mix(c, rgb("c96d66"), 0.35 * step(lumps(v, 0.11), 0.55, 0.85))
    return mix(c, rgb("b85c58"), 0.5 * step(lobules(v.astype(np.float32)), 1.3, 0.2)[:, None])
for name, k, faces in (("lungLU", 3, 21000), ("lungLL", 4, 15000)):
    other = D[7 - k]; f = np.maximum(D[k], 0.5 * (D[k] - other) + 0.45)  # a fine gap where two lobes meet
    v, q = surface(f, LOW, 1.0); add(name, v, q, faces, lungPaint)
for k, name in enumerate(("lungRU", "lungRM", "lungRL")):
    f = np.maximum(D[k], (Z - front(Y)) * 0.9); v, q = surface(f, LOW, 1.0); add(name, v, q, (11000, 4000, 12000)[k], lungPaint)

# ---- windpipe and airways ----
def scanned(name, keys, faces, colour):
    V, T, at = [], [], 0
    for k in keys:
        V.append(W["v_" + k]); T.append(W["t_" + k] + at); at += len(V[-1])
    v, t = np.concatenate(V).astype(float), np.concatenate(T); u, back = np.unique(np.round(v, 3), axis=0, return_inverse=True); t = back.reshape(-1)[t]; t = t[(u[t][:, :, 1] < 606).any(1)]; u[:, 1] = np.minimum(u[:, 1], 606)  # the windpipe stops, cut straight, just above its last ring
    t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 2] != t[:, 0])]; add(name, u, t, faces, colour)
keys = [k[2:] for k in W.files if k.startswith("v_")]
flat = lambda a, b, k=0.4: lambda v, n: mix(rgb(a), rgb(b), lumps(v, k))
main = ["right_main_bronchus", "cartilage_of_main_bronchus_R"]
scanned("pipe", ["trachea", "carina", "left_main_bronchus"], 10 ** 9, flat("d98a7e", "e6a596"))
scanned("pipeR", ["right_main_bronchus"], 10 ** 9, flat("d98a7e", "e6a596"))
scanned("branches", [k for k in keys if k.startswith("right_") and k.endswith("bronchus") and "main" not in k], 10 ** 9, flat("dd9486", "ecb2a2"))
scanned("rings", ["tracheal_cartilage", "cartilage_of_main_bronchus_L"], 15000, flat("f4ead8", "e2d3bb"))
scanned("ringsR", ["cartilage_of_main_bronchus_R"], 8000, flat("f4ead8", "e2d3bb"))
scanned("plates", ["cartilage_of_lobar_bronchus_R", "cartilage_of_tertiary_bronchus_R"], 30000, flat("f4ead8", "e2d3bb"))
def lines(k):
    at, out = 0, []
    for n in W[k + "N"]:
        q = W[k][at:at + n]; at += n
        if n > 1:
            m = max(3, min(int(1.5 * n + 0.5), 14)); p = smooth(q[:, :3], m); out.append((p, np.interp(np.linspace(0, 1, 8), np.linspace(0, 1, n), q[:, 3])))
    return out
pipes("twigs", lines("air"), flat("e7a797", "f6d2c2"), 5)
pipes("arteries", lines("art"), flat("3c5796", "6884c4"), 6, True)
pipes("veins", lines("vein"), flat("ad2b2a", "d2504a"), 6, True)

# ---- a peanut, the thing most often stuck: two halves in a wrinkled brown skin ----
P = np.array([-26.5, 511.2, -86.5]); way = np.array([-0.62, -0.78, 0.05]); way /= np.linalg.norm(way)
g = np.meshgrid(*[np.arange(-10, 10, 0.3, dtype=np.float32)] * 3, indexing="ij"); s = sum(a * b for a, b in zip(g, way)); r = np.sqrt(np.maximum(sum(a * a for a in g) - s * s, 0))
v, q = surface(r - np.sqrt(np.clip(1 - (s / 8.2) ** 2, 0, 1)) * (4.5 + 0.45 * np.cos(s * 0.75)) + 0.35 * (noise(g[0] * 0.9 + 50, g[1] * 0.9 + 50, g[2] * 0.9 + 50) - 0.5) + np.where(np.abs(s) > 8.1, 1.0, 0), P - 10, 0.3)
add("nut", v, q, 4000, lambda v, n: mix(rgb("7d4322"), rgb("c98a52"), lumps(v, 0.8)))

# ======== the enlarged tiny airway: its own small world, about 9 tall, air comes in at the top ========
H = 0.05
AXIS = smooth([(1.9, 4.6, 0), (1.2, 3.2, 0), (0.45, 1.9, 0), (0.05, 0.7, 0), (-0.1, -0.35, 0)], 24)
low = np.array([-3.4, -5.3, -2.6]); space = np.meshgrid(*[np.arange(a, b, H, dtype=np.float32) for a, b in zip(low, (3.6, 4.9, 2.6))], indexing="ij"); x, y, z = space
far, along = np.full(x.shape, 99, np.float32), np.zeros(x.shape, np.float32); near = y > -1.4
for i, (a, b) in enumerate(zip(AXIS, AXIS[1:])):  # distance to the middle line, and how far along it: 0 at the top, 1 where the sacs begin
    d = b - a; t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1] + z * d[2]) / (d @ d), 0, 1); e = np.sqrt((x - a[0] - t * d[0]) ** 2 + (y - a[1] - t * d[1]) ** 2 + (z - a[2] - t * d[2]) ** 2)
    m = e < far; far = np.where(m, e, far); along = np.where(m, (i + t) / (len(AXIS) - 1), along)
T0 = AXIS[1] - AXIS[0]; T0 /= np.linalg.norm(T0); above = -((x - AXIS[0][0]) * T0[0] + (y - AXIS[0][1]) * T0[1]) # beyond the cut top end
turn = np.arctan2(z, (x - np.interp(y, AXIS[::-1, 1], AXIS[::-1, 0])) * 0.9)
taper = 1 - 0.38 * along
# a window cut in the front of the lower part, so the channel can be seen
window = np.minimum(np.minimum(z - 0.12, (along - 0.3) * 4.4), 9)
STATE = {"N": (0.86, 0.16, 0.02), "A": (0.7, 0.36, 0.16), "V": (0.9, 0.36, 0.09)}  # outer width, thickness of the wall, how folded its lining is
room = {}
for k, (big, wall, folds) in STATE.items():
    squeeze = 1 - (0.1 * (0.5 + 0.5 * np.cos(along * 46)) if k == "A" else 0)
    outer = far - big * taper * squeeze; room[k] = far - (big - wall) * taper * squeeze * (1 + folds * np.cos(turn * 6 + along * 5) + 0.05 * (noise(x * 2 + 30, y * 2 + 30, z * 2 + 9) - 0.5))
    v, q = surface(np.maximum.reduce([outer, -room[k], above, window]), low, H)
    a, b = {"N": ("f0b6a4", "e39a8b"), "A": ("c8483f", "dc7263"), "V": ("cf5548", "e28372")}[k]
    def wallPaint(v, n, a=a, b=b, wall=wall, big=big):
        i = np.clip(((v - low) / H).astype(int), 0, np.array(far.shape) - 1); d = far[tuple(i.T)] / taper[tuple(i.T)]
        c = mix(rgb(a), rgb(b), lumps(v, 3)); return mix(c, rgb("b9574d"), 0.55 * step(d, big - 0.1, big - 0.02)[:, None])
    add("wall" + k, v, q, 11000, wallPaint)
def spiral(big, wide, n, squeeze):  # bands of muscle winding round the airway, left out where the window is
    out = []
    for hand in (1, -1):
        for s in range(3):
            pts = []
            for u in np.linspace(0.015, 0.9, 200):
                a = hand * (u * 2 * np.pi * n + s * 2 * np.pi / 3); c = np.array([np.interp(u, np.linspace(0, 1, len(AXIS)), AXIS[:, k]) for k in range(3)]); d = np.array([np.interp(u + e, np.linspace(0, 1, len(AXIS)), AXIS[:, k]) for e in (0.03, -0.03) for k in range(3)]); d = d[:3] - d[3:]; d /= np.linalg.norm(d)
                side = np.array([-d[1], d[0], 0]); r = big * (1 - 0.38 * u) * squeeze; p = c + r * (np.cos(a) * side + np.sin(a) * np.array([0, 0, 1.0]))
                if p[2] > 0.1 and u > 0.29:
                    if len(pts) > 5: out.append((np.array(pts), [wide]))
                    pts = []
                else:
                    pts.append(p)
            if len(pts) > 5: out.append((np.array(pts), [wide]))
    return out
muscle = lambda v, n: mix(rgb("a23b35"), rgb("cf6e62"), noise(v[:, 0] * 9 + 90, v[:, 1] * 3 + 90, v[:, 2] * 9 + 90)[:, None])
pipes("muscleN", spiral(0.9, 0.05, 2.6, 1), muscle, 7); pipes("muscleA", spiral(0.69, 0.105, 3.4, 0.97), muscle, 7); pipes("muscleV", spiral(0.94, 0.05, 2.6, 1), muscle, 7)
slime = lambda v, n: mix(rgb("c7c06a"), rgb("eee9b2"), lumps(v, 3))
blob = noise(x * 1.6 + 60, y * 1.6 + 60, z * 1.6 + 9)
v, q = surface(np.maximum.reduce([room["A"] + 0.02, above + 0.15, z - 0.1 - 0.1 * blob, (0.5 - blob) * 0.9, 0.12 - along, along - 0.95]), low, H); add("slimeA", v, q, 3500, slime)
v, q = surface(np.maximum.reduce([room["V"] + 0.02, above + 0.15, z - 0.14 - 0.12 * blob, (0.34 - blob) * 0.9, 0.06 - along, along - 1.0]), low, H); add("slimeV", v, q, 5000, slime)

# the air sacs: a bunch with one side cut open
mid, half = np.array([-0.2, -2.55, 0]), np.array([2.35, 2.15, 1.9]); C = []
for _ in range(60000):
    c = rng.uniform(-1, 1, 3)
    if np.linalg.norm(c) < 0.86 and all(np.linalg.norm((c - e) * half) > 0.64 for e in C):
        C.append(c)
C = np.array(C) * half + mid; R = rng.uniform(0.5, 0.58, len(C)); print("sacs", len(C))
d1, d2, who = np.full(x.shape, 99, np.float32), np.full(x.shape, 99, np.float32), np.zeros(x.shape, np.int16)
for i, (c, r) in enumerate(zip(C, R)):
    w = tuple(slice(max(0, int((c[k] - 1.3 - low[k]) / H)), int((c[k] + 1.3 - low[k]) / H)) for k in range(3))
    e = np.sqrt((x[w] - c[0]) ** 2 + (y[w] - c[1]) ** 2 + (z[w] - c[2]) ** 2) - r; a, b, g = d1[w], d2[w], who[w]
    m = e < a; b[...] = np.where(m, a, np.minimum(b, e)); g[...] = np.where(m, i, g); a[...] = np.where(m, e, a)
duct = np.minimum(rod((x, y, z), AXIS[-1], (-0.15, -2.6, 0), 0.4, 0.34), np.minimum(rod((x, y, z), (-0.15, -2.2, 0), (0.95, -3.1, 0.1), 0.34, 0.3), rod((x, y, z), (-0.15, -2.2, 0), (-1.0, -3.3, 0.1), 0.34, 0.3)))
rooms = np.maximum(d1 + 0.05, 0.03 - (d2 - d1) / 2); hollow = blend(np.minimum(rooms, 99), duct, 0.08)
outer = blend(d1, duct - 0.07, 0.1); cutaway = np.minimum(z - 0.1 - 0.12 * np.sin(x * 1.3 + 0.6), (x + 1.05) * 0.9)  # the front is cut away to the right of this
body = np.maximum.reduce([outer, -hollow, cutaway, y + 0.35])
net = rng.uniform([-3, -5.2, -2.4], [2.9, 0.2, 2.4], (5200, 3)).astype(np.float32)
def sacPaint(v, n):
    i = np.clip(((v - low) / H).astype(int), 0, np.array(far.shape) - 1); skin = step(d1[tuple(i.T)], -0.045, -0.015)[:, None]; w = np.empty(len(v)); f = v.astype(np.float32)
    for k in range(0, len(f), 1500):
        d = np.partition(((f[k:k + 1500, None] - net[None]) ** 2).sum(2), 1, axis=1)[:, :2] ** 0.5; w[k:k + 1500] = np.abs(d[:, 1] - d[:, 0])
    vessel = mix(rgb("4a63ad"), rgb("c8332e"), step(v[:, 0] + 0.5 * v[:, 1] + 1.2 * lumps(v, 0.8)[:, 0], -2.6, 0.2)[:, None])
    c = mix(rgb("f4b9ab"), rgb("e99d90"), lumps(v, 2)); c = mix(c, vessel, 0.85 * skin * step(w, 0.055, 0.02)[:, None]); return mix(c, rgb("f8d5ca"), (1 - skin) * 0.5)
v, q = surface(body, low, H); add("sacs", v, q, 52000, sacPaint)
full = np.isin(who, np.flatnonzero(rng.random(len(C)) < 0.72))
v, q = surface(np.maximum.reduce([rooms + 0.012, np.where(full, -1, 1) * 0.5, cutaway + 0.16 + 0.12 * noise(x * 2 + 70, y * 2 + 70, z * 2 + 9), y + 0.4]), low, H)
add("fluid", v, q, 9000, lambda v, n: mix(rgb("c9a24a"), rgb("efdc9a"), lumps(v, 2.6)))
# the blood that comes to fetch oxygen (blue) and takes it away (red)
side = lambda s, dz: [AXIS[k] + [s * (1.12 - 0.02 * k), 0.05, dz] for k in (0, 6, 12, 18, 23)]
blue = smooth([*side(-1, -0.25), (-1.9, -1.0, 0.5), (-2.35, -1.9, 0.9)], 60); red = smooth([*side(1, -0.3), (1.55, -0.7, -0.5), (2.2, -1.6, -0.6)], 60)
def spread(stem, sign):
    out = [(stem, [0.17, 0.15, 0.1])]
    for k, (a, b) in enumerate(((-1.2, -0.3), (-0.5, -1.2), (0.3, -1.6), (1.1, -1.5))):
        s = stem[-8 - 3 * k]; out.append((smooth([s, s + [sign * 0.1 * a + 0.1, -0.5, 0.18 if sign < 0 else -0.1], s + [-sign * (0.2 + 0.25 * k), b - 0.5, 0.25 if sign < 0 else -0.2]], 20), [0.08, 0.055, 0.02]))
    return out
pipes("blue", spread(blue, -1), flat("3c5796", "6079bd", 2), 10, True); pipes("red", spread(red, 1), flat("b02a29", "d54c43", 2), 10, True)
germs = []
for _ in range(46):
    i = rng.integers(len(C)); c = C[i] + rng.normal(0, 0.16, 3); c[2] = 0.14 + 0.05 * rng.random()
    if c[0] > -0.95 and full[tuple(np.clip(((np.r_[c[:2], 0.0] - low) / H).astype(int), 0, np.array(x.shape) - 1))]:
        germs += [(np.stack([c + np.array([e + j, 0.02 * j, 0]) for e in np.linspace(-0.045, 0.045, 7)]), [0.004, 0.036, 0.046, 0.036, 0.004]) for j in (0, 0.09)]
pipes("germs", germs, flat("3a7f9c", "6fb9cf", 5), 7)
finish(made, OUT)

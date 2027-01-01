# The pancreas, a kidney cut open and a foot seen from below, for the diabetes picture.
# Pancreas: HuBMAP Human Reference Atlas (CC BY 4.0), its small lobes added here. Kidney and foot are shaped here from average adult sizes.
# blender -b --python blender/make_diabetes.py -- <folder with pancreas-female.glb> <folder for diabetes.glb and kidney.png> [folder for check pictures]
import bpy, math, os, sys
import numpy as np
import openvdb as vdb
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
bpy.ops.wm.read_factory_settings(use_empty=True)
from flesh import *

SRC, OUT, *CHECK = sys.argv[sys.argv.index("--") + 1:]
made = []


def sampler(f, low, h):
    def at(x, y, z):
        g = [np.clip((a - l) / h, 0, s - 1.001) for a, l, s in zip((x, y, z), low, f.shape)]
        i = [a.astype(int) for a in g]; u = [a - b for a, b in zip(g, i)]
        return sum(f[i[0] + a, i[1] + b, i[2] + c] * (u[0] if a else 1 - u[0]) * (u[1] if b else 1 - u[1]) * (u[2] if c else 1 - u[2]) for a in (0, 1) for b in (0, 1) for c in (0, 1))
    return at


# ---- the pancreas
bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, "pancreas-female.glb"))
found = [o for o in bpy.data.objects if o.type == "MESH"]
pts, tri = [], []
for o in found:
    o.data.calc_loop_triangles()
    n = sum(map(len, pts))
    p = np.array([o.matrix_world @ v.co for v in o.data.vertices])
    pts.append(np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1) * 100); tri.append(np.array([t.vertices for t in o.data.loop_triangles]) + n)
pts, tri = np.concatenate(pts), np.concatenate(tri)
pts -= (pts.min(0) + pts.max(0)) / 2
h, low = 0.07, pts.min(0) - 0.6
g = vdb.FloatGrid.createLevelSetFromPolygons(((pts - low) / h).astype(np.float32), tri.astype(np.uint32), halfWidth=6.0)
f = np.empty([int(v) for v in (pts.max(0) + 0.6 - low) / h], np.float32); g.copyToArray(f)
f *= h
X, Y, Z = space3(low, low + (np.array(f.shape) - 0.5) * h, h)
# small lobes: each point belongs to the nearest seed; grooves lie where two seeds are equally near
wob = lambda a: a + 0.25 * noise(X * 1.3 + 9, Y * 1.3, Z * 1.3 + a.mean() + 9)
cell = 0.62
gx, gy, gz = wob(X) / cell, wob(Y) / cell, wob(Z) / cell
i, j, k = (np.floor(a).astype(int) for a in (gx, gy, gz))
one, two = np.full(f.shape, 9.0, np.float32), np.full(f.shape, 9.0, np.float32)
for a in (-1, 0, 1):
    for b in (-1, 0, 1):
        for c in (-1, 0, 1):
            I, J, K = i + a, j + b, k + c
            d = np.sqrt((I + SEEDS[I % 128, J % 128, K % 32] - gx) ** 2 + (J + SEEDS[(I + 40) % 128, J % 128, K % 32] - gy) ** 2 + (K + SEEDS[(I + 80) % 128, J % 128, K % 32] - gz) ** 2)
            two = np.where(d < one, one, np.minimum(two, d)); one = np.minimum(one, d)
groove = 1 - step(two - one, 0.0, 0.34)
f = f + 0.075 * groove - 0.04
v, q = surface(f, low, h)
o = thing("pancreas", v, q, 42000); made.append(o)
v, n = read(o)
dip = sampler(groove, low, h)(*v.T)[:, None]
c = mix(mix(rgb("e0a878"), rgb("cf8a63"), noise(v[:, 0] * 0.9, v[:, 1] * 0.9, v[:, 2] * 0.9 + 9)[:, None]), rgb("b4583f"), dip * 0.55)
paint(o, c * (0.45 + 0.55 * open_to_light(sampler(f, low, h), v, n)))

# ---- the kidney, back half; the dent and the tubes are on the left
def kidney(x, y, z):
    bean = (np.sqrt(((x - 0.55 * (y / 5.6) ** 2 * -1) / 2.9) ** 2 + (y / 5.6) ** 2 + (z / 2.1) ** 2) - 1) * 2.1
    dent = (np.sqrt(((x + 3.5) / 1.9) ** 2 + (y / 1.9) ** 2 + (z / 1.9) ** 2) - 1) * 1.9
    return -blend(-bean, dent, 0.8)

PIPES = [("artery", [(-6.4, 1.15, 0.1), (-4.6, 0.9, 0.05), (-3.0, 0.7, -0.1), (-1.9, 0.6, -0.3)], 0.33), ("vein", [(-6.4, 0.0, 0.25), (-4.6, 0.15, 0.2), (-3.0, 0.1, 0), (-1.9, 0.0, -0.3)], 0.46),
         ("ureter", [(-1.7, -0.5, -0.25), (-2.9, -0.9, -0.1), (-3.6, -2.0, 0), (-3.75, -3.8, 0), (-3.6, -6.6, 0.05)], 0.27)]
low, h = (-3.6, -6.1, -2.5), 0.07
P = space3(low, (3.4, 6.1, 0.2), h)
solid = lambda x, y, z: kidney(x, y, z) - 0.05 * (noise(x * 1.1, y * 1.1, z + 9) - 0.5)
v, q = surface(np.maximum(solid(*P), P[2]), low, h)
o = thing("kidney", v, q, 14000); made.append(o)
v, n = read(o)
paint(o, mix(rgb("8f3a33"), rgb("a8503f"), noise(*(v * 1.5 + 9).T)[:, None]) * (0.5 + 0.5 * open_to_light(solid, v, n)))
low, h = (-6.5, -6.8, -0.9), 0.06
P = space3(low, (-1.4, 1.9, 0.9), h)
for name, way, r in PIPES:
    way = np.array(way, float); t = np.linspace(0, len(way) - 1, 26)
    line = np.stack([np.interp(t, range(len(way)), way[:, a]) for a in range(3)], 1)
    for _ in range(4):
        line[1:-1] = (line[:-2] + 2 * line[1:-1] + line[2:]) / 4
    f = np.full(P[0].shape, 9.0, np.float32)
    for a, b in zip(line[:-1], line[1:]):
        f = np.minimum(f, rod(P, a, b, r, r))
    far = line[0] if name != "ureter" else line[-1]
    hole = far + (far - (line[1] if name != "ureter" else line[-2])) * 2; f = np.maximum(f, -rod(P, hole, far * 0.8 + line[len(line) // 2] * 0.2, r * 0.72, r * 0.72))
    v, q = surface(f, low, h)
    o = thing(name, v, q, 2600); made.append(o)
    v, n = read(o)
    col = {"artery": ("b8322d", "cc4a3f"), "vein": ("41598c", "5670a2"), "ureter": ("d9b48a", "e8cda6")}[name]
    paint(o, mix(rgb(col[0]), rgb(col[1]), noise(*(v * 2 + 9).T)[:, None]))

# its cut face as a picture, x -3.6 to 3.4, y -6.1 to 6.1
D = 130
x, y = np.meshgrid((np.arange(int(7.0 * D)) + 0.5) / D - 3.6, 6.1 - (np.arange(int(12.2 * D)) + 0.5) / D)
z = np.zeros_like(x); edge = solid(x, y, z)
S = np.array((-0.75, 0.0))  # the pyramids point here, drawn out along the kidney
ang = np.linspace(-math.pi, math.pi, 721); R = np.zeros(721)
for r in np.linspace(0.2, 7, 400):
    R = np.where(solid(S[0] + np.cos(ang) * r, S[1] + np.sin(ang) * r, np.zeros(721)) < 0, r, R)
warp = 0.5 * (noise(x * 0.9, y * 0.9, 3.5) - 0.5)
a = np.arctan2(y - S[1], x - S[0]); ro = np.hypot(x - S[0], y - S[1]) / np.interp(a, ang, R) + 0.06 * warp
middle, half = np.radians([-128, -96, -68, -34, 0, 33, 67, 96, 128]), np.radians([16, 16, 15, 17, 17, 17, 15, 16, 16])
off = np.stack([(a + 0.12 * warp - m) / w for m, w in zip(middle, half)]); best = np.abs(off).argmin(0); off = np.take_along_axis(off, best[None], 0)[0]
up = np.clip((ro - 0.45) / 0.31, 0, 1.3)  # 0 at the tip of a pyramid, 1 at its base
wide = 0.22 + 0.72 * np.sqrt(np.clip(up, 0, 1)) * (1 - 0.25 * step(up, 0.8, 1.05))
pyramid = step(wide - np.abs(off), -0.03, 0.09) * step(up, -0.02, 0.08) * step(-up, -1.05 - 0.05 * np.cos(off * 2), -0.96)
grain = noise(x * 9, y * 9, 2.5) * 0.5 + noise(x * 22, y * 22, 5.5) * 0.5
rays = noise((off / wide) * 9 + best * 17, up * 1.6 + 3, 1.5) * 0.6 + noise((off / wide) * 24 + best * 31, up * 2.5, 7.5) * 0.4
c = mix(rgb("a84a3c"), rgb("c87359"), step(grain, 0.2, 0.8)[..., None])
c = mix(c, rgb("8d2f2b"), (0.45 * step(noise(a * 46, ro * 7, 3.5), 0.62, 0.85) * step(ro, 0.78, 0.84))[..., None])  # fine rays in the outer layer
c = mix(c, mix(rgb("6e1f22"), rgb("a8443c"), step(rays, 0.25, 0.75)[..., None]) * (1.15 - 0.3 * np.clip(up, 0, 1))[..., None], pyramid[..., None])
fat = step(-ro, -0.47, -0.43) * (1 - pyramid)
c = mix(c, mix(rgb("dfae62"), rgb("f0cf8c"), noise(x * 3.2, y * 3.2, 8.5)[..., None]) * (0.8 + 0.3 * noise(x * 8, y * 8, 1.5))[..., None], fat[..., None])
# cups that catch the urine at each tip, joining into the pelvis and the ureter
tree = np.full(x.shape, 9.0)
for m in middle:
    rim = np.interp(m, ang, R); tip = S + np.array((math.cos(m), math.sin(m))) * rim * 0.45; mid = S + np.array((math.cos(m) * 0.5 - 0.1, math.sin(m))) * rim * 0.2
    cup = S + np.array((math.cos(m), math.sin(m))) * rim * 0.36
    for p, r, rp, rr in ((cup, tip, 0.15, 0.36), (mid, cup, 0.2, 0.15), ((-1.0, 0.25 * np.sign(m)), mid, 0.34, 0.2)):
        tree = blend(tree, rod((x, y, z), (*p, 0), (*r, 0), rp, rr), 0.16)
tree = blend(tree, rod((x, y, z), (-1.0, -0.1, 0), (-2.1, -0.55, 0), 0.5, 0.34), 0.3)
inside = step(-tree, 0.0, 0.05) * step(-ro, -0.5, -0.46)
c = mix(c, mix(rgb("e9b6a2"), rgb("b9695c"), step(-tree, 0.06, 0.22)[..., None]), inside[..., None])
c = mix(c, rgb("f4d9c6"), (step(-np.abs(tree - 0.0), -0.05, -0.015) * step(-ro, -0.5, -0.46))[..., None])
for p, col in ((1.35, "a3201f"), (1.1, "44598d")):  # vessels cut across in the columns between the pyramids
    for m in (middle[:-1] + middle[1:]) / 2:
        rim = np.interp(m, ang, R) * 0.56; d = np.hypot(x - S[0] - math.cos(m + (p - 1.2) * 0.3) * rim, y - S[1] - math.sin(m + (p - 1.2) * 0.3) * rim)
        c = mix(c, rgb("e7b3a4"), step(-d, -0.14, -0.11)[..., None]); c = mix(c, rgb(col) * 0.8, step(-d, -0.1, -0.075)[..., None])
c = mix(c, rgb("d99c86"), step(edge, -0.07, -0.02)[..., None])
picture(c, np.clip(0.5 - edge * D, 0, 1), os.path.join(OUT, "kidney.png"))

# ---- the right foot from below: toes up, big toe on the right, z towards you is the sole
TOES = [((2.1, 4.8, -0.35), (2.35, 8.55, -0.1), 1.32, 1.22, 1.3), ((0.4, 5.2, -0.3), (0.55, 8.85, 0.0), 0.88, 0.76, 0.88), ((-0.9, 4.8, -0.3), (-0.95, 8.0, 0.02), 0.84, 0.7, 0.8),
        ((-2.05, 4.1, -0.35), (-2.3, 7.0, 0.02), 0.8, 0.66, 0.74), ((-3.0, 3.0, -0.4), (-3.35, 5.7, 0.0), 0.78, 0.63, 0.72)]
def egg(p, c, r):
    return (np.sqrt(sum(((a - b) / s) ** 2 for a, b, s in zip(p, c, r))) - 1) * min(r)
def foot(x, y, z):
    p = (x, y, z)
    f = egg(p, (-0.1, -8.6, -1.7), (2.95, 3.5, 3.1))  # heel
    f = blend(f, rod(p, (-1.15, -7.5, -1.3), (-2.1, 1.6, -1.2), 2.0, 1.75), 1.1)  # outer edge, flat on the ground
    f = blend(f, rod(p, (0.9, -6.5, -3.9), (1.5, 2.4, -1.9), 2.5, 1.75), 1.0)  # the arch lies higher
    f = blend(f, egg(p, (0.0, -3.0, -2.5), (2.9, 7.0, 2.35)), 0.9)  # the soft middle
    f = blend(f, egg(p, (1.95, 3.3, -0.95), (2.1, 2.5, 1.75)), 0.7)  # ball of the foot
    f = blend(f, egg(p, (-0.9, 3.2, -0.95), (2.6, 2.1, 1.6)), 0.7)
    f = blend(f, egg(p, (-2.5, 2.0, -0.95), (1.5, 2.1, 1.5)), 0.6)
    f = blend(f, rod(p, (0.2, -8.3, -4.5), (0.2, -8.9, -16), 3.0, 2.9), 1.5)  # ankle and leg
    f = blend(f, blend(egg(p, (2.75, -7.0, -6.6), (1.0, 1.3, 1.4)), egg(p, (-2.55, -7.5, -6.2), (0.9, 1.2, 1.4)), 0.1), 1.0)
    toes = np.full(np.shape(x), 9.0, np.float32)
    for a, b, ra, neck, pad in TOES:
        a, b = np.array(a), np.array(b); m = a + (b - a) * 0.6
        t = blend(rod(p, a, m, ra, neck), egg(p, b - (0, 0.2, 0), (pad, pad * 1.3, pad * 0.93)), 0.28)
        toes = blend(toes, t, 0.05)
    return blend(f, toes, 0.32)
low, h = (-5.2, -13.2, -11.5), 0.105
f = foot(*space3(low, (5.2, 11.9, 1.9), h))
at = sampler(f, low, h)
v, q = surface(np.maximum(f, -(space3(low, (5.2, 11.9, 1.9), h)[2] + 11.0)), low, h)
o = thing("foot", v, q, 44000); made.append(o)
v, n = read(o)
x, y, z = v.T
press = np.maximum.reduce([step(-egg(v.T, c, r), -0.5, 0.15) for c, r in (((-0.1, -9.2, 1.0), (2.7, 3.0, 1.5)), ((1.9, 3.3, 0.4), (1.9, 2.1, 1.2)), ((-1.6, 2.8, 0.4), (2.3, 1.7, 1.2)), ((-2.5, -2.5, 0.2), (1.0, 4.5, 1.0)))] + [step(-egg(v.T, np.array(t[1]) + (0, 0, 0.5), (t[4] * 0.9, t[4] * 1.2, 0.8)), -0.4, 0.2) for t in TOES])
c = mix(rgb("cf9c82"), rgb("dfb39a"), noise(x * 0.6, y * 0.6, z * 0.6 + 9)[:, None])
c = mix(c, rgb("d98a72"), (press * step(z, -1.2, 0.2) * 0.75)[:, None])
c = mix(c, rgb("c98e6e"), (0.5 * step(-z, 1.0, 4.0))[:, None])
crease = 1 - step(np.abs(noise(x * 0.55 + 20, y * 1.7, 4.5) - 0.5), 0.0, 0.035)
c = mix(c, rgb("b8745a"), (crease * step(z, -2.2, -0.4) * (1 - press * 0.7) * 0.5)[:, None])
paint(o, c * (0.35 + 0.65 * open_to_light(at, v, n)))

def skin(x, y):  # height of the sole under each point
    z = np.full(np.shape(x), 1.8)
    for _ in range(60):
        z = z - np.clip(at(x, y, z) * 0.8, -0.2, 0.3)
    return z
# a sore under the ball of the big toe, with the hard skin round it
N, M = 72, 34
t, s = np.meshgrid(np.linspace(0, 2 * math.pi, N, endpoint=False), np.linspace(0, 1, M))
uneven = 1 + 0.11 * np.sin(t * 2 + 1) + 0.05 * np.sin(t * 3 + 2) + 0.05 * np.sin(t * 7)
x, y = 1.95 + np.cos(t) * s * 1.55 * uneven, 3.5 + np.sin(t) * s * 1.6 * uneven
rim = np.exp(-((s - 0.56) / 0.1) ** 2)
z = skin(x, y) + 0.03 + 0.17 * rim * (0.8 + 0.4 * noise(x * 3, y * 3, 1.5)) + 0.05 * step(-s, -0.45, -0.3) * noise(x * 7, y * 7, 3.5) - 0.02 * s
quads = [(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for j in range(M - 1) for i in range(N)]
o = thing("sore", np.stack([x, y, z], 2).reshape(-1, 3), np.array(quads)[:, ::-1], 9e9); made.append(o)
bed = mix(mix(rgb("7d1116"), rgb("c0302c"), noise(x * 6, y * 6, 2.5)[..., None]), rgb("d9b96a"), step(noise(x * 3.4, y * 3.4, 6.5), 0.55, 0.75)[..., None] * 0.7)
c = mix(bed, rgb("5c0f12"), step(s, 0.34, 0.42)[..., None])
c = mix(c, mix(rgb("e6cfa0"), rgb("cfa878"), noise(t * 6, s * 9, 2.5)[..., None]), step(s, 0.44, 0.52)[..., None])
c = mix(c, rgb("cc5a4c"), step(s, 0.7, 0.84)[..., None])
paint(o, c.reshape(-1, 3), (1 - step(s, 0.78, 1.0)).reshape(-1, 1))

# ---- the nerves and arteries of the sole, lying on the skin so they can be seen
def tubes(name, ways, r):
    pts, quads = [], []
    for way, w in ways:
        way = np.array(way, float); t = np.linspace(0, len(way) - 1, 40)
        p = np.stack([np.interp(t, range(len(way)), way[:, a]) for a in (0, 1)], 1)
        for _ in range(5):
            p[1:-1] = (p[:-2] + 2 * p[1:-1] + p[2:]) / 4
        p = np.concatenate([p, (skin(p[:, 0], p[:, 1]) + 0.02)[:, None]], 1)
        d = np.gradient(p, axis=0); d /= np.linalg.norm(d, axis=1)[:, None]
        side = np.cross(d, (0, 0, 1)); side /= np.linalg.norm(side, axis=1)[:, None]; up = np.cross(side, d)
        size = r * w * np.linspace(1, 0.6, len(p)); base = sum(map(len, pts))
        ring = [p + (side * math.cos(a) + up * math.sin(a)) * size[:, None] for a in np.linspace(0, 2 * math.pi, 6, endpoint=False)]
        pts.append(np.stack(ring, 1).reshape(-1, 3))
        quads += [(base + i * 6 + j, base + i * 6 + (j + 1) % 6, base + i * 6 + 6 + (j + 1) % 6, base + i * 6 + 6 + j) for i in range(len(p) - 1) for j in range(6)]
    o = thing(name, np.concatenate(pts), np.array(quads), 9e9); made.append(o)
    paint(o, np.ones((len(o.data.vertices), 3)))
tip = [(2.35, 8.9), (0.55, 9.1), (-0.95, 8.2), (-2.3, 7.2), (-3.35, 5.85)]
inner, outer = [(1.9, -8.2), (1.5, -5.5), (1.2, -2.8)], [(1.9, -8.2), (0.4, -6.0), (-1.2, -3.6), (-1.9, -0.6)]
tubes("nerves", [(inner, 1.25), (outer, 1.1), ([(1.2, -2.8), (2.0, 0.5), (3.0, 4.6), (3.0, 7.0), (2.8, 8.6)], 0.9)] +
      [([(1.2, -2.8), (1.0 - i * 0.35, 1.0), (1.35 - i * 1.3, 4.9 - i * 0.35), (a[0] - 0.55, a[1] - 2.2), (a[0] - 0.35, a[1])], 0.75) for i, a in enumerate(tip[:3])] +
      [([(1.35 - i * 1.3, 4.9 - i * 0.35), (b[0] + 0.5, b[1] - 2.0), (b[0] + 0.3, b[1])], 0.6) for i, b in enumerate(tip[1:4])] +
      [([(-1.9, -0.6), (-2.4, 1.8), (-2.75, 4.0), (-2.95, 4.7), (-3.05, 5.8)], 0.75), ([(-1.9, -0.6), (-3.2, 1.6), (-3.75, 3.9), (-3.65, 5.5)], 0.7)], 0.13)
tubes("arteries", [([(1.6, -8.3), (0.7, -6.0), (-0.9, -3.6), (-2.2, -0.8), (-1.9, 0.9), (-0.3, 1.3), (1.1, 1.0)], 1.25), ([(1.6, -8.3), (2.0, -4.0), (2.3, 1.0), (1.9, 4.6), (1.75, 6.6), (1.95, 8.4)], 0.9)] +
      [([(1.1 - i * 1.0, 1.1), (0.95 - i * 1.25, 3.6 - i * 0.3), (a[0] + 0.1, a[1] - 2.4), (a[0] + 0.05, a[1] - 0.4)], 0.7) for i, a in enumerate(tip[1:])], 0.14)

finish(made, os.path.join(OUT, "diabetes.glb"))
if CHECK:
    C = bpy.context.scene
    C.render.engine = "BLENDER_WORKBENCH"; C.display.shading.light = "STUDIO"; C.display.shading.color_type = "VERTEX"; C.display.shading.show_cavity = True
    C.render.resolution_x, C.render.resolution_y = 800, 800
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); C.collection.objects.link(cam); C.camera = cam; cam.data.type = "ORTHO"; cam.rotation_euler = (math.pi / 2, 0, 0)
    for o in found:
        o.hide_render = True
    for shot, names, size, turn in (("pancreas", ("pancreas",), 18, 0), ("kidney", ("kidney", "artery", "vein", "ureter"), 15, 0), ("foot", ("foot", "sore", "nerves", "arteries"), 26, 0), ("foot2", ("foot", "sore"), 26, 0.8)):
        for o in made:
            o.hide_render = o.name not in names; o.rotation_euler = (0, 0, turn)
        cam.location = (-1.5 if shot == "kidney" else 0, -40, 0); cam.data.ortho_scale = size
        C.render.filepath = os.path.join(CHECK[0], f"dia-{shot}.png"); bpy.ops.render.render(write_still=True)

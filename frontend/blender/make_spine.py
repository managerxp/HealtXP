# The spine: 24 bones, 23 discs and the sacrum, each its own piece so that it can bend; nerves, worn edges, a disc that can slip,
# and a picture of the lower back cut through the middle.
# Bones and discs: BodyParts3D, (c) The Database Center for Life Science, CC BY 4.0. The nerves, the inside of the discs and the changes are ours.
# blender -b --python blender/make_spine.py -- <folder with the FJ*.obj files> <out.glb> <slice.webp>
# Worked out in millimetres: x to the patient's left, y up, z to the front.
import bpy, math, os, sys
import numpy as np
import openvdb as vdb
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import pack

SRC, OUT, SLICE = sys.argv[sys.argv.index("--") + 1:]
S, MID = 0.01, np.array([-0.7, 1130.0, 65.0])
NAMES = ["S", *[f"L{i}" for i in range(5, 0, -1)], *[f"T{i}" for i in range(12, 0, -1)], *[f"C{i}" for i in range(7, 0, -1)]]  # from the bottom up
BONES = dict(zip(NAMES, [3393, 3168, 3165, 3162, 3159, 3157, 3156, 3155, 3154, 3175, 3174, 3173, 3171, 3169, 3166, 3163, 3160, 3158, 3172, 3170, 3167, 3164, 3161, 3177, 3176]))
DISCS = dict(zip(NAMES, [3217, 3216, 3215, 3214, 3212, 3211, 3210, 3209, 3208, 3207, 3206, 3205, 3204, 3203, 3224, 3223, 3222, 3221, 3220, 3219, 3218, 3213, 3202]))  # the disc above each
CLOSE = {"S", "L5", "L4", "L3", "L2", "L1", "T12", "T11"}  # seen from near

bpy.ops.wm.read_factory_settings(use_empty=True)
rng = np.random.default_rng(11)
def smoothnoise(n, w):
    f = np.fft.fftfreq(n, 1 / n)
    k = np.exp(-0.5 * (f / (n / (2 * math.pi * w))) ** 2)
    a = np.fft.ifftn(np.fft.fftn(rng.standard_normal((n, n, n))) * k[:, None, None] * k[None, :, None] * k[None, None, :]).real
    return (a / a.std()).astype(np.float32)
CLOUD = smoothnoise(64, 2.0)
def cloud(v, mm):  # soft random values, mm wide, the same wherever they are asked for
    p = np.asarray(v, np.float32) / mm * 2
    i = np.floor(p).astype(int)
    f = p - i
    out = 0
    for a in range(8):
        d = np.array([a >> 2 & 1, a >> 1 & 1, a & 1])
        q = (i + d) % 64
        out = out + CLOUD[q[..., 0], q[..., 1], q[..., 2]] * np.prod(np.where(d, f, 1 - f), -1)
    return out
step = lambda x: (lambda t: t * t * (3 - 2 * t))(np.clip(x, 0, 1))
mix = lambda a, b, t: a + (b - a) * np.clip(t, 0, 1)[..., None]


def raw(i):
    v, f = [], []
    for l in open(os.path.join(SRC, f"FJ{i}.obj")):
        if l.startswith("v "):
            v.append([float(x) for x in l.split()[1:4]])
        elif l.startswith("f "):
            f.append([int(x.split("/")[0]) - 1 for x in l.split()[1:4]])
    v = np.array(v)
    _, first, back = np.unique(np.rint(v * 100).astype(int), axis=0, return_index=True, return_inverse=True)
    f = back.ravel()[np.array(f)]
    return np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)[first].astype(np.float32), f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 2] != f[:, 0])]


class Grid:
    def __init__(self, low, high, h):
        self.h, self.low = h, np.floor(np.array(low) / h) * h
        self.size = np.ceil((np.array(high) - self.low) / h / 8).astype(int) * 8
    def solid(self, v, f):
        g = vdb.FloatGrid.createLevelSetFromPolygons((v - self.low).astype(np.float32), triangles=f.astype(np.uint32), transform=vdb.createLinearTransform(voxelSize=self.h), halfWidth=8 / self.h)
        a = np.empty(self.size, np.float32)
        g.copyToArray(a)
        return a
    def blur(self, f, mm):
        k = []
        for n in f.shape:
            w = np.exp(-0.5 * (np.fft.fftfreq(n, 1 / n) * self.h / mm) ** 2)
            k.append(np.fft.fft(w / w.sum()).real)
        return np.fft.irfftn(np.fft.rfftn(f, axes=(0, 1, 2)) * k[0][:, None, None] * k[1][None, :, None] * k[2][None, None, :f.shape[2] // 2 + 1], f.shape, axes=(0, 1, 2)).astype(np.float32)
    def sample(self, f, v):
        i = np.clip(np.rint((v - self.low) / self.h).astype(int), 0, self.size - 1)
        return f[i[:, 0], i[:, 1], i[:, 2]]
    def at(self, where):  # the places of the picked grid points
        return (np.argwhere(where) * self.h + self.low).astype(np.float32)
    def mesh(self, f):
        f = np.clip(f, -3 * self.h, 3 * self.h)
        for axis in range(3):
            f[(slice(None),) * axis + ([0, -1],)] = 3 * self.h
        g = vdb.FloatGrid(3 * self.h)
        g.copyFromArray(f)
        pts, _, quads = g.convertToPolygons(0.0)
        return np.asarray(pts, float) * self.h + self.low, np.asarray(quads)


done = []
def part(name, pts, faces, colour, most=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.stack([pts[:, 0], -pts[:, 2], pts[:, 1]], 1).tolist(), [], np.asarray(faces).tolist())
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    if most and len(me.polygons) * 2 > most:
        me.validate()
        bpy.context.view_layer.objects.active = o
        m = o.modifiers.new("d", "DECIMATE")
        m.ratio = most / (len(me.polygons) * 2)
        bpy.ops.object.modifier_apply(modifier="d")
    b = np.empty(len(o.data.vertices) * 3)
    o.data.vertices.foreach_get("co", b)
    b = b.reshape(-1, 3)
    v = np.stack([b[:, 0], b[:, 2], -b[:, 1]], 1)
    a = o.data.color_attributes.new("Color", "BYTE_COLOR", "POINT")
    c = colour(v) if callable(colour) else colour
    a.data.foreach_set("color", np.concatenate([np.clip(c, 0, 1), np.ones((len(v), 1))], 1).ravel())
    v = (v - MID) * S
    o.data.vertices.foreach_set("co", np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).ravel())
    o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
    done.append(o)


def bonecolour(g, f):  # darker and redder in the hollows, as dried blood vessels leave it
    deep = g.blur((f < 0).astype(np.float32), 3.2)
    def c(v):
        k = mix(np.array([[0.72, 0.58, 0.39]]), np.array((0.46, 0.29, 0.15)), 0.18 + 0.16 * cloud(v, 9) + 0.07 * cloud(v, 2.5))
        return mix(k, np.array((0.36, 0.17, 0.09)), 0.85 * step((g.sample(deep, v) - 0.46) / 0.34))
    return c


# the atlas's sacrum is solid, so the canal through it is ours: middle x, y, z, then how wide
SACRAL = [(MID[0], 851, 12.5, 5, 2.6), (MID[0], 864, 13.5, 6, 3.4), (MID[0], 877, 15.5, 8, 4.2), (MID[0], 889, 22.5, 10, 5.0), (MID[0], 899, 33.5, 11, 5.8), (MID[0], 909, 45.0, 12, 6.8)]
# ---- the bones, and the hole for the nerves in each
bone, canal = {}, {}
def hole(f, g, rows):  # the widest place closed in by bone on a level cut
    best = (0, None)
    for j in rows:
        free = f[::2, j, ::2] > 0
        out = np.zeros_like(free)
        out[[0, -1]] = free[[0, -1]]; out[:, [0, -1]] = free[:, [0, -1]]
        while True:
            n = out.copy()
            n[1:] |= out[:-1]; n[:-1] |= out[1:]; n[:, 1:] |= out[:, :-1]; n[:, :-1] |= out[:, 1:]
            n &= free
            if (n == out).all():
                break
            out = n
        x, z = np.nonzero(free & ~out)
        if len(x):
            x, z = g.low[0] + x * 2 * g.h, g.low[2] + z * 2 * g.h
            k = np.abs(x - MID[0]) < 14
            if k.sum() > best[0]:
                best = (k.sum(), (x[k].mean(), g.low[1] + j * g.h, z[k].mean(), (np.ptp(x[k]) + 1) / 2, (np.ptp(z[k]) + 1) / 2))
    return best[1]
for n in NAMES:
    v, t = raw(BONES[n])
    near = n in CLOSE
    g = Grid(v.min(0) - 7, v.max(0) + 7, 0.5 if near else 0.65)
    f = g.blur(g.solid(v, t), 0.85 if near else 0.75)
    f -= 0.25
    if n == "S":
        q = np.array(SACRAL)
        q = np.array([[np.interp(t, np.arange(len(q)), q[:, k]) for k in range(5)] for t in np.linspace(0, len(q) - 1, 60)])
        skin = f < 3
        p, d = g.at(skin), np.full(int(skin.sum()), 99, np.float32)
        for _, y, z, wide, deep in q:
            d = np.minimum(d, (np.sqrt(((p[:, 0] - MID[0]) / wide) ** 2 + ((p[:, 1] - y) ** 2 + (p[:, 2] - z) ** 2) / deep ** 2) - 1) * deep)
        f[skin] = np.maximum(f[skin], -d)
    if near:
        skin = np.abs(f) < 1.2
        f[skin] += 0.10 * cloud(g.at(skin), 2.2)
    bone[n] = g, f, v
    if n == "S":
        canal[n] = SACRAL
    else:
        canal[n] = hole(f, g, range(8, g.size[1] - 8, 4))
    part(n, *g.mesh(f), bonecolour(g, f), 10000 if n == "S" else 7000 if near else 2300)

# ---- the discs
disc = {}
pearl = lambda v: mix(np.array([[0.58, 0.66, 0.67]]), np.array((0.44, 0.50, 0.50)), 0.3 + 0.2 * cloud(v, 6))
for n, i in DISCS.items():
    v, t = raw(i)
    g = Grid(v.min(0) - 7, v.max(0) + 7, 0.5)
    f = g.blur(g.solid(v, t), 0.9) - 0.45
    disc[n] = g, f, v
    part("d" + n, *g.mesh(f), pearl, 2200 if n in CLOSE else 700)

# ---- the nerves: one bag down the canal, and a pair leaving under each bone
backs = np.array([(v[:, 1].mean(), v[:, 2].min()) for _, _, v in (disc[n] for n in NAMES[:-1] if n in disc)])
for n in NAMES[1:]:  # a hole that is not right behind the discs is a hollow in the bone, not the canal
    v = bone[n][2]
    y = canal[n][1] if canal[n] else (v[:, 1].min() + v[:, 1].max()) / 2
    z = np.interp(y, backs[:, 0], backs[:, 1]) - 7.5
    if not canal[n] or abs(canal[n][2] - z) > 7:
        canal[n] = (MID[0], y, z, 11.0, 8.0)
path = [(c[0], c[1], c[2], c[4] * 0.72) for c in SACRAL]
path += [(c[0], c[1], c[2], min(c[3] * 0.72, c[4] * 0.80, 8.2)) for c in (canal[n] for n in NAMES[1:])]
path = np.array(path)
fine = np.arange(path[0, 1], path[-1, 1], 1.0)
ease = np.exp(-0.5 * (np.arange(-24, 25) / 8) ** 2); ease /= ease.sum()
path = np.stack([fine if k == 1 else np.convolve(np.pad(np.interp(fine, path[:, 1], path[:, k]), 24, "edge"), ease, "valid") for k in range(4)], 1)
def along(y):
    return np.array([np.interp(y, path[:, 1], path[:, k]) for k in (0, 2, 3)])  # middle x, z and how wide
def tube(points, widths, sides=9, rounds=2):
    p = np.array(points, float)
    for _ in range(rounds):  # round the corners
        q = np.empty((len(p) * 2 - 2, 3)); w = np.empty(len(q)); r = np.asarray(widths, float)
        q[::2], q[1::2] = p[:-1] * 0.75 + p[1:] * 0.25, p[:-1] * 0.25 + p[1:] * 0.75
        w[::2], w[1::2] = r[:-1] * 0.75 + r[1:] * 0.25, r[:-1] * 0.25 + r[1:] * 0.75
        q[0], q[-1], w[0], w[-1] = p[0], p[-1], r[0], r[-1]
        p, widths = q, w
    t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1)[:, None]
    a = np.cross(t, (0, 0, 1)); a /= np.maximum(np.linalg.norm(a, axis=1), 1e-6)[:, None]
    b = np.cross(t, a)
    s = np.linspace(0, 2 * math.pi, sides, endpoint=False)
    v = (p[:, None] + (a[:, None] * np.cos(s)[None, :, None] + b[:, None] * np.sin(s)[None, :, None]) * np.asarray(widths)[:, None, None]).reshape(-1, 3)
    i, j = np.meshgrid(np.arange(len(p) - 1), np.arange(sides), indexing="ij")
    k = (j + 1) % sides
    return v, np.stack([i * sides + j, i * sides + k, (i + 1) * sides + k, (i + 1) * sides + j], -1).reshape(-1, 4)
def joined(pieces):
    V, F, n = [], [], 0
    for v, f in pieces:
        V.append(v); F.append(f + n); n += len(v)
    return np.concatenate(V), np.concatenate(F)
ivory = lambda v: mix(np.array([[0.80, 0.63, 0.30]]), np.array((0.62, 0.42, 0.16)), 0.35 + 0.2 * cloud(v, 4))
ys = np.arange(path[0, 1], path[-1, 1] + 8, 6.0)
mid = np.array([along(y) for y in ys])
part("sac", *tube(np.stack([mid[:, 0], ys, mid[:, 1]], 1)[::2], mid[::2, 2], 18, 1), lambda v: mix(np.array([[0.70, 0.55, 0.42]]), np.array((0.55, 0.36, 0.28)), 0.4 + 0.2 * cloud(v, 5)))
strands = []
for k in range(14):  # the loose nerves inside the bag in the lower back
    a, r = k * 2.4, math.sqrt((k + 0.5) / 14) * 0.72
    yy = np.arange(905, 1050, 9.0)
    m = np.array([along(y) for y in yy])
    strands.append(tube(np.stack([m[:, 0] + m[:, 2] * r * np.cos(a + yy * 0.008), yy, m[:, 1] + m[:, 2] * r * np.sin(a + yy * 0.008)], 1), np.full(len(yy), 0.85), 6, 1))
part("strands", *joined(strands), ivory)
def root(n, side):  # leaves the bag above the disc over its own bone's partner and goes out under bone n
    g, f, _ = disc[NAMES[NAMES.index(n) - 1]]
    c, dv = canal[n], disc[NAMES[NAMES.index(n) - 1]][2]
    top, size = dv[:, 1].max(), np.ptp(dv[:, 0]) / 46  # 1 in the lowest back
    x, z, w = along(top + 16 * size)
    back = dv[:, 2].min()
    pts = [(x + side * w * 0.5, top + 27 * size, z), (x + side * w * 0.98, top + 15 * size, z + 1), (x + side * (w + 6 * size), top + 8 * size, back - 3 * size),
           (x + side * (w + 13 * size), top + 2 * size, back + 1 * size), (x + side * (w + 18 * size), top - 7 * size, back + 5 * size), (x + side * (w + 21 * size), top - 17 * size, back + 9 * size)]
    if n == "L5":  # this pair leaves the bag early and runs down past the disc above
        t, e = disc["L5"][2][:, 1].max(), disc["L5"][2][:, 2].min()
        pts[:2] = [(x + side * along(y)[2] * a + side * b, y, along(y)[1] + c) for y, a, b, c in ((t + 11, 0.6, 0, 0), (t + 3, 0.9, 1.0, 1.5), (t - 7, 1, 2.6, 2), (t - 18, 1, 3.4, 1))]
    r = 1.9 * (0.45 + 0.55 * size)
    return tube(pts, [r * 0.8] + [r] * (len(pts) - 5) + [r * 1.45, r * 1.15, r, r * 0.55], 10)
for n in NAMES[1:-2]:
    if n in ("L5", "L4"):
        part("nerve" + n + "l", *root(n, 1), ivory)
        part("nerve" + n + "r", *root(n, -1), ivory)
part("nerves", *joined([root(n, s) for n in NAMES[1:-2] if n not in ("L5", "L4") for s in (1, -1)]), ivory)

# ---- extra bone at the edges of worn discs
def spur(name, n, d, upper):
    g, f, _ = bone[n]
    e, q, dv = disc[d]
    lows = np.maximum(g.low, e.low - 2); i0 = np.rint((lows - g.low) / g.h).astype(int)  # only the part around the disc
    i1 = np.minimum(np.rint((e.low + e.size * e.h + 2 - g.low) / g.h).astype(int), g.size)
    cut = Grid(g.low + i0 * g.h, g.low + i1 * g.h, g.h)
    i1 = np.minimum(i0 + cut.size, g.size); take = i1 - i0
    ff = np.full(cut.size, 9, np.float32); ff[:take[0], :take[1], :take[2]] = f[i0[0]:i1[0], i0[1]:i1[1], i0[2]:i1[2]]
    edge_, h = np.abs(ff) < 7, np.full(cut.size, 9, np.float32)
    p = cut.at(edge_)
    i = np.rint((p - e.low) / e.h).astype(int)
    ok = ((i >= 0) & (i < e.size)).all(1)
    near = np.where(ok, e.sample(q, p), 8)
    grow = np.clip(2.1 + 1.5 * cloud(p * (1, 0.35, 1), 7), 0.2, 5.0) * step((p[:, 2] - dv[:, 2].min() + 3) / 8)
    h[edge_] = np.maximum(np.maximum(ff[edge_] - grow, near - 3.0 - 0.5 * cloud(p, 5)), 0.2 - near)
    colour, g = bonecolour(g, f), cut
    h = g.blur(h, 0.7)
    part(name, *g.mesh(h), colour, 3000)
spur("spurL4", "L4", "L5", False); spur("spurL5", "L5", "L5", True); spur("spurL5low", "L5", "S", False); spur("spurS", "S", "S", True)

# ---- the disc between L4 and L5 once more, with its rings and its soft middle, whole and slipped.
# red = how far out from the middle, green = soft middle; the picture itself is painted on screen
g, f, dv = disc["L5"]
c = np.array([(dv[:, 0].min() + dv[:, 0].max()) / 2, 0, (dv[:, 2].min() + dv[:, 2].max()) / 2])
ROUND, RINGS = 112, 26
th = np.linspace(0, 2 * math.pi, ROUND, endpoint=False)
flat = f.min(1) < 0  # outline seen from above
edge = []
for a in th:
    r = np.arange(4, 40, 0.25)
    i = np.rint((c[0] + r * math.cos(a) - g.low[0]) / g.h).astype(int).clip(0, g.size[0] - 1); k = np.rint((c[2] + r * math.sin(a) - g.low[2]) / g.h).astype(int).clip(0, g.size[2] - 1)
    edge.append(r[flat[i, k]].max())
edge = np.array(edge)
edge = np.mean([np.roll(edge, k) for k in (-2, -1, 0, 1, 2)], 0)
def heights(x, z):
    i = np.rint((x - g.low[0]) / g.h).astype(int).clip(0, g.size[0] - 1); k = np.rint((z - g.low[2]) / g.h).astype(int).clip(0, g.size[2] - 1)
    col = f[i, :, k] < 0
    y = g.low[1] + g.h * np.arange(g.size[1])
    hit = col.any(-1)
    return np.where(hit, np.where(col, y, -9e9).max(-1), np.nan), np.where(hit, np.where(col, y, 9e9).min(-1), np.nan)
AIM = math.atan2(-math.cos(0.45), math.sin(0.45))  # backwards and to the left, where the nerve runs
def opened(slip):
    rho = np.linspace(0.0005, 1, RINGS) ** 0.85
    off = (th - AIM + math.pi) % (2 * math.pi) - math.pi
    bump = np.exp(-(off / 0.21) ** 2)
    R, T = np.meshgrid(rho, th, indexing="ij")
    wide = edge[None] * (1 + slip * 0.34 * bump[None] * step((R - 0.45) / 0.55))
    x, z = c[0] + R * wide * np.cos(T), c[2] + R * wide * np.sin(T)
    inner = np.minimum(R, 0.9)
    up, down = heights(c[0] + inner * edge[None] * np.cos(T), c[2] + inner * edge[None] * np.sin(T))
    for a in (up, down):
        a[np.isnan(a)] = np.nanmean(a)
    for _ in range(3):
        up, down = [(np.roll(a, 1, 1) + np.roll(a, -1, 1) + 2 * a) / 4 for a in (up, down)]
        up[1:-1], down[1:-1] = (up[:-2] + up[2:] + 2 * up[1:-1]) / 4, (down[:-2] + down[2:] + 2 * down[1:-1]) / 4
    half, m = (up - down) / 2, (up + down) / 2
    lid = np.sqrt(np.clip(1 - (np.clip((R - 0.86) / 0.14, 0, 1)) ** 2, 0, 1)) * 0.75 + 0.25
    soft = step((0.50 - R) / 0.10)
    channel = step((0.17 - np.abs(off)[None] * (0.5 + R)) / 0.10) * slip
    soft = np.maximum(soft * (1 - 0.25 * slip), channel)
    top, low = m + half * lid + soft * (0.5 + 0.7 * slip), m - half * lid
    v = np.concatenate([np.stack([x, top, z], -1).reshape(-1, 3), np.stack([x, low, z], -1).reshape(-1, 3)])
    col = np.concatenate([np.stack([R, soft, R * 0], -1).reshape(-1, 3), np.stack([R, soft, R * 0], -1).reshape(-1, 3)])
    i, j = np.meshgrid(np.arange(RINGS - 1), np.arange(ROUND), indexing="ij")
    k, o = (j + 1) % ROUND, RINGS * ROUND
    a = np.stack([i * ROUND + j, i * ROUND + k, (i + 1) * ROUND + k, (i + 1) * ROUND + j], -1).reshape(-1, 4)
    jj = np.arange(ROUND); kk = (jj + 1) % ROUND; l = (RINGS - 1) * ROUND
    wall = np.stack([l + jj, l + kk, o + l + kk, o + l + jj], -1)
    return v, np.concatenate([a, a[:, ::-1] + o, wall]), col
for name, slip in (("discWhole", 0), ("discSlipped", 1)):
    v, q, col = opened(slip)
    part(name, v, q, col)
tip = [c[0] + edge[int((AIM % (2 * math.pi)) / (2 * math.pi) * ROUND)] * 1.25 * math.cos(AIM), dv[:, 1].mean(), c[2] + edge[int((AIM % (2 * math.pi)) / (2 * math.pi) * ROUND)] * 1.25 * math.sin(AIM)]

# ---- the lower back cut through the middle, as a picture
PX, X0 = 0.14, MID[0]
ZZ, YY = np.arange(118, 8, -PX), np.arange(1008, 820, -PX)  # the front is on the left
P = np.stack(np.broadcast_arrays(X0, YY[:, None], ZZ[None]), -1).astype(np.float32)
def cutof(g, f):  # the same field on the cut, between the grid points
    q = (P - g.low) / g.h
    i = np.floor(q).astype(int)
    t = q - i
    ok = ((i >= 0) & (i < g.size - 1)).all(-1)
    i = np.clip(i, 0, g.size - 2)
    out = 0
    for a in range(8):
        d = np.array([a >> 2 & 1, a >> 1 & 1, a & 1])
        w = i + d
        out = out + f[w[..., 0], w[..., 1], w[..., 2]] * np.prod(np.where(d, t, 1 - t), -1)
    return np.where(ok, out, 9)
rgb, solid = np.zeros((*P.shape[:2], 3)), np.zeros(P.shape[:2])
def lay(colour, a):
    global rgb, solid
    a = np.clip(a, 0, 1)
    rgb = rgb * (1 - a[..., None]) + np.asarray(colour) * a[..., None]
    solid = np.maximum(solid, a)
shade = lambda f: step(0.5 - f / (2.2 * PX))
m = np.array([along(y) for y in YY])
d = np.abs(ZZ[None] - m[:, 1:2]) - m[:, 2:3]  # below 0 inside the bag
inside = shade(d) * (YY[:, None] > path[0, 1])
fat = shade(d - 3.4) * (YY[:, None] > path[0, 1])
lay(mix(np.array([[[0.86, 0.68, 0.34]]]), np.array((0.74, 0.52, 0.22)), 0.4 + 0.3 * cloud(P, 1.6)), fat)
lay((0.80, 0.66, 0.56), inside)
lay((0.36, 0.52, 0.62), shade(d + 0.8) * inside)
u = (ZZ[None] - m[:, 1:2]) / m[:, 2:3]
for k in range(8):
    line = np.abs(u - (-0.78 + k * 0.16 + 0.05 * np.sin(YY * 0.06 + k * 1.9)[:, None])) * m[:, 2:3] - 0.42
    lay(np.array((0.93, 0.82, 0.55)) * (0.86 + 0.14 * (k % 2)), shade(line) * shade(d + 1) * inside * (YY[:, None] > 872 + k * 5))
for n in ("L5", "L4", "L3", "L2"):
    if n != "S":
        g, f, v = disc[NAMES[NAMES.index(n) - 1]]
        s = cutof(g, f)
        cy, cz, hy, hz = v[:, 1].mean(), (v[:, 2].min() + v[:, 2].max()) / 2 - 1, 7.5, np.ptp(v[:, 2]) * 0.27
        rows = np.nonzero(s < 0)
        mid_y = np.array([YY[rows[0][rows[1] == k]].mean() if (rows[1] == k).any() else np.nan for k in range(len(ZZ))])
        ok = ~np.isnan(mid_y); mid_y = np.interp(np.arange(len(ZZ)), np.nonzero(ok)[0], mid_y[ok]); mid_y = np.convolve(np.pad(mid_y, 12, 'edge'), np.ones(25) / 25, 'valid')
        rr = np.sqrt(((ZZ[None] - cz) / hz) ** 2 + ((YY[:, None] - mid_y[None]) / 7) ** 2)
        rings = 0.5 + 0.5 * np.sin((np.abs(ZZ[None] - cz) + 0.06 * (YY[:, None] - mid_y[None]) ** 2) * 3.4)
        lay(mix(np.array([[[0.90, 0.86, 0.76]]]), np.array((0.68, 0.62, 0.50)), 0.65 * rings), shade(s))
        lay(mix(np.array([[[0.62, 0.80, 0.86]]]), np.array((0.46, 0.68, 0.78)), 0.4 + 0.35 * cloud(P, 3)), step((1.12 - rr) / 0.3) * shade(s + 0.9))
for n in ("S", "L5", "L4", "L3"):
    g, f, v = bone[n]
    s = cutof(g, f)
    holes = cloud(P * (1, 0.75, 1), 0.62) + 0.7 * cloud(P, 1.5)
    spongy = mix(np.array([[[0.80, 0.56, 0.40]]]), np.array((0.55, 0.24, 0.17)), step((holes + 0.9) / 2.6) * 0.8)
    lay(mix(np.array([[[0.93, 0.86, 0.72]]]), np.array((0.84, 0.74, 0.56)), 0.4 + 0.3 * cloud(P, 4)), shade(s))
    lay(spongy, step((-s - 0.9) / 0.9))
img = np.concatenate([np.clip(rgb, 0, 1), solid[..., None]], -1)[::-1].astype(np.float32)
im = bpy.data.images.new("slice", img.shape[1], img.shape[0], alpha=True)
im.pixels.foreach_set(img.ravel())
im.filepath_raw, im.file_format = SLICE, "WEBP"
im.save(quality=86)

# ---- places the screen needs
unit = lambda p: ((np.array(p) - MID) * S).round(3).tolist()
num = lambda x: round(float(x), 3)
pivot = [[0, 0, 0]] + [unit((disc[NAMES[i - 1]][2].min(0) + disc[NAMES[i - 1]][2].max(0)) / 2) for i in range(1, 24)]
pivot.append(unit((canal["C2"][0], bone["C1"][2][:, 1].min() + 6, bone["C2"][2][:, 2].max() - 6)))
g, f, v = bone["L1"]
c1 = canal["L1"]
front = v[(np.abs(v[:, 0] - X0) < 6) & (v[:, 2] > c1[2] + c1[4])]
print("SPOTS", dict(pivot=pivot, bag=[unit(p[:3]) for p in path[::60]], l1=dict(low=unit(front.min(0)), high=unit(front.max(0))), tip=unit(tip), slice=dict(z=[num((ZZ[0] - MID[2]) * S), num((ZZ[-1] - MID[2]) * S)], y=[num((YY[0] - MID[1]) * S), num((YY[-1] - MID[1]) * S)]),
      plate=num((disc["L5"][2][:, 1].max() - MID[1]) * S), centres={n: unit((bone[n][2].min(0) + bone[n][2].max(0)) / 2) for n in ("S", "L5", "L4", "L3", "L1", "T8", "T6", "C4")}))
for o in list(bpy.data.objects):
    if o not in done:
        bpy.data.objects.remove(o)
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_materials="NONE", export_texcoords=False, export_vertex_color="ACTIVE", export_animations=False)
pack(OUT)
print("SPINE", sum(len(p.vertices) - 2 for o in done for p in o.data.polygons), "triangles", round(os.path.getsize(OUT) / 1e6, 2), "MB, picture", im.size[:], round(os.path.getsize(SLICE) / 1e3), "KB")

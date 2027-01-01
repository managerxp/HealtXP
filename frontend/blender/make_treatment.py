# The cut-open piece of lower jaw that explains a treatment: a real first molar with its neighbours, gum and bone.
# Teeth from BodyParts3D, (c) The Database Center for Life Science, CC BY 4.0. The atlas has only the outside of each tooth,
# so the enamel, nerve and canals inside, and the gum and bone around, are ours, built to usual textbook sizes.
# blender -b --python blender/make_treatment.py -- <folder with FJ1254.obj FJ1256.obj FJ1257.obj> <treatment.glb or problems.glb>
# A file named problems.glb gets what can go wrong with a tooth and its gum instead of the treatments.
# Everything is worked out as distance fields on one grid, in millimetres: x to the back of the mouth, y up, z to the cheek.
import bpy, math, os, sys
import numpy as np
import openvdb as vdb
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import pack

SRC, OUT = sys.argv[sys.argv.index("--") + 1:]
S = 0.21  # millimetres to screen units
H = 0.17  # grid step
LOW, HIGH = np.array([-13.9, -19.6, -9.6]), np.array([17.2, 9.6, 9.6])
SIZE = tuple(np.ceil((HIGH - LOW) / H).astype(int))
X, Y, Z = np.meshgrid(*[np.arange(n, dtype=np.float32) * H + l for n, l in zip(SIZE, LOW)], indexing="ij")
bpy.ops.wm.read_factory_settings(use_empty=True)

both, either = np.maximum, np.minimum
ramp = lambda v, a, b: np.clip((v - a) / (b - a), 0, 1)
soft = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(ramp(v, a, b))
def blend(a, b, k):  # two shapes melted together
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)
def blur(f, mm):
    w = [np.exp(-0.5 * (np.fft.fftfreq(n, 1 / n) * H / mm) ** 2) for n in f.shape]
    k = [np.fft.fft(v / v.sum()).real for v in w]
    return np.fft.irfftn(np.fft.rfftn(f) * k[0][:, None, None] * k[1][None, :, None] * k[2][None, None, :f.shape[2] // 2 + 1], f.shape, axes=(0, 1, 2)).astype(np.float32)
def rod(a, b, ra, rb):  # a rounded rod from a to b
    a, b = np.array(a, float), np.array(b, float)
    d = b - a
    t = np.clip(((X - a[0]) * d[0] + (Y - a[1]) * d[1] + (Z - a[2]) * d[2]) / d.dot(d), 0, 1)
    return np.sqrt((X - a[0] - t * d[0]) ** 2 + (Y - a[1] - t * d[1]) ** 2 + (Z - a[2] - t * d[2]) ** 2) - (ra + (rb - ra) * t)


# ---- the three real teeth, stood side by side ----
def read(f):
    v, fs = [], []
    for l in open(os.path.join(SRC, f"FJ{f}.obj")):
        if l[:2] == "v ":
            v.append([float(w) for w in l.split()[1:4]])
        elif l[:2] == "f ":
            k = [int(w.split("/")[0]) - 1 for w in l.split()[1:]]
            fs += [(k[0], k[i], k[i + 1]) for i in range(1, len(k) - 1)]
    return np.array(v), np.array(fs)


raw = {n: read(f) for n, f in {35: 1257, 36: 1254, 37: 1256}.items()}
back = raw[37][0].mean(0) - raw[35][0].mean(0)
def stand(n, height):  # neck at y = 0, its long axis upright
    v, f = raw[n]
    c, k = v.mean(0), len(v) // 4
    up = v[np.argsort(v[:, 2])]
    up = up[-k:].mean(0) - up[:k].mean(0)
    up /= np.linalg.norm(up)
    x = back - up * back.dot(up)
    x /= np.linalg.norm(x)
    p = np.stack([(v - c) @ x, (v - c) @ up, (v - c) @ np.cross(x, up)], 1)
    p[:, 1] += height - p[:, 1].max()
    crown = p[p[:, 1] > 0.5]
    p[:, [0, 2]] -= (crown.max(0) + crown.min(0))[[0, 2]] / 2
    return p, f


place = {n: stand(n, h) for n, h in ((35, 7.8), (36, 7.6), (37, 7.2))}
p = place[36][0]
# a real root curves; straighten it towards the cheek side just enough for the cut to run down the middle of both roots
slabs = np.arange(p[:, 1].min(), 0.1, 1.0)
sway = [np.ptp(s) / 2 + s.min() if len(s := p[abs(p[:, 1] - y) < 1, 2]) else 0 for y in slabs]
p[:, 2] -= np.interp(p[:, 1], slabs, np.convolve(np.pad(sway, 2, "edge"), np.ones(5) / 5, "valid")) * (1 - ramp(p[:, 1], -3, 0))
wide = lambda n: np.ptp(place[n][0][:, 0]) / 2
place[35][0][:, 0] -= wide(36) + wide(35) - 0.1
place[37][0][:, 0] += wide(36) + wide(37) - 0.1


def solid(v, f):
    at = vdb.createLinearTransform(voxelSize=H)
    g = vdb.FloatGrid.createLevelSetFromPolygons((v - LOW).astype(np.float32), triangles=f.astype(np.uint32), transform=at, halfWidth=30.0)
    a = np.empty(SIZE, np.float32)
    g.copyToArray(a)
    return a


premolar, molar, second = (solid(*place[n]) for n in (35, 36, 37))
beside = either(premolar, second)
print("molar top", place[36][0][:, 1].max(), "root tip", place[36][0][:, 1].min(), "half width", wide(36))

# ---- inside the molar ----
def mid(y, left):  # the middle of one root at this height
    row = (molar[:, :, SIZE[2] // 2] < 0)[:, int((y - LOW[1]) / H)]
    xs = X[:, 0, 0][row & ((X[:, 0, 0] < 0) == left)]
    return float(xs.mean()) if len(xs) > 2 else None


tip = float(place[36][0][:, 1].min())
nerve = blend(blend(rod((-1.6, 1.0, 0), (1.6, 1.0, 0), 1.0, 1.0), rod((-1.9, 1.2, 0), (-2.5, 3.4, 0), 0.75, 0.15), 1.1), rod((1.9, 1.2, 0), (2.4, 3.2, 0), 0.75, 0.15), 1.1)
canals = []
for left in (True, False):
    ys = np.arange(-5.0, tip + 0.5, -1.0)
    path = [((-2.1 if left else 2.1), 0.8, 0)] + [(m, y, 0) for y in ys if (m := mid(y, left)) is not None]
    canals.append(path)
    for i, (a, b) in enumerate(zip(path, path[1:])):
        r = lambda j: 0.5 - 0.3 * j / len(path)
        nerve = blend(nerve, rod(a, b, r(i) + (0.3 if i == 0 else 0), r(i + 1)), 0.5)
nerve = both(nerve, molar + 0.25)
thick = 2.0 * soft(Y, -0.4, 5.0) + 0.15
shell = both(both(molar, -(molar + thick)), -0.35 - Y)           # enamel
inner = both(molar, either(Y + 0.35, molar + thick))             # dentine and root, nerve space not yet taken out
dentine = both(inner, -nerve)
column = lambda x: float(Y[0, :, 0][(molar[int((x - LOW[0]) / H), :, SIZE[2] // 2] < 0)].max())
side = column(-2.9)
decay = rod((-3.1, side + 0.4, 0), (-2.6, side - 1.5, 0), 1.45, 1.0)
deep = blend(rod((-3.2, side + 0.5, 0), (-2.9, side - 1.6, 0), 1.9, 1.5), rod((-2.9, side - 1.6, 0), (-2.5, 2.6, 0), 1.5, 0.6), 0.5)
opening = blend(deep, rod((0.0, 9, 0), (0.0, 1.6, 0), 1.9, 1.5), 0.3)
rotten = rod((-4.2, side + 1.6, 3.2), (-2.4, side - 2.6, 3.4), 2.9, 1.9)
broken = rod((-4.6, side + 1.3, 0), (-3.2, side - 1.9, 0), 2.9, 1.7)

# ---- gum and bone ----
join1, join2 = -wide(36), wide(36)
cut = Z - 9 * soft(np.abs(X), 6.0, 11.5)  # a window over the middle tooth that opens out to each side
t = ramp(np.abs(X), 6.0, 11.5)
cut /= np.sqrt(1 + (9 * 6 * t * (1 - t) / 5.5) ** 2)  # back to true millimetres on the slopes
ends = both(both(LOW[0] + 0.5 - X, X - HIGH[0] + 0.5), -19.1 - Y)
def jaw(teeth, gap, lost=0, down=0, sore=0):  # lost: bone worn away; down: gum drawn back; sore: gum swollen and loose
    peak = np.exp(-((X - join1) / 1.5) ** 2) + np.exp(-((X - join2) / 1.5) ** 2) + np.exp(-((X + 12.9) / 1.4) ** 2) + np.exp(-((X - 16.4) / 1.4) ** 2)
    if gap:
        peak *= 1 - 0.55 * (np.abs(X) < 7)
    broad = 5.0 + 2.3 * soft(-Y, 2, 10)
    bone = both(np.abs(Z) - broad, Y + 2.2 - 0.9 * peak * (1 - 0.14 * lost) + lost * (1 + 0.16 * np.sin(X * 0.9 + 1) + 0.12 * np.sin(Z * 1.3)))
    bone = blur(bone, 0.6)
    flesh = blend(bone - 1.3, both(teeth - (0.55 + 1.3 * ramp(-Y, -1.5, 2.5) + 0.35 * sore * ramp(-Y, -2.5, -0.5)), -4 - lost - Y), 1.2)
    flesh = both(flesh, Y - (0.35 + 2.1 * peak - 0.35 * gap * (np.abs(X) < 4) - down))
    if sore:  # it no longer holds the tooth: a pocket runs down beside the root
        flesh = both(flesh, 0.55 * ramp(Y, -5.5, -3.5) - molar)
    return bone, both(both(blur(flesh, 0.22), -teeth + 0.02), -bone + 0.02)


teeth = either(beside, molar)
bone, gum = jaw(teeth, 0)
boneGap, gumGap = jaw(beside, 1)
rng = np.random.default_rng(5)
spots = blur(rng.standard_normal(SIZE).astype(np.float32), 0.42)
spots /= spots.std()
def spongy(b, sockets):  # the cut shows real spongy bone: a hard rim outside and round each root, holes between
    rim = ramp(-b, 1.3, 2.0) * ramp(sockets, 0.7, 1.1) * (1 - ramp(-cut, 1.0, 1.6)) * ramp(Y, -18.6, -18.0)
    return both(b, np.where(rim > 0, 0.35 * (spots * 0.9 - 0.15) - 0.7 * (1 - rim), -9))


socket = -(teeth - 0.28)
hole = both(np.hypot(X, Z) - 1.95, -13.9 - Y)
boneReal = both(both(both(spongy(bone, teeth), socket), cut), ends)
ridge = both(both(both(spongy(boneGap, beside), -(beside - 0.28)), cut), ends)
flapArea = both(np.abs(X) - 4.3 + 0.25 * np.sin(Z * 1.3), -4.2 - Y)
gumAll, gumGapAll = (both(both(g, cut), ends) for g in (gum, gumGap))
gumGapAll = both(gumGapAll, -(beside - 0.02))
half = both(molar, Z)

# ---- colour ----
linear = lambda h: np.array([(int(h[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5)])
def mix(a, b, t):
    return a + (b - a) * np.clip(t, 0, 1)[:, None]
def sample(f, v):
    i = np.clip(np.rint((v - LOW) / H).astype(int), 0, np.array(SIZE) - 1)
    return f[i[:, 0], i[:, 1], i[:, 2]]
valley = blur(molar, 0.7) - molar
fine = blur(rng.standard_normal(SIZE).astype(np.float32), 0.25); fine /= fine.std()
ENAMEL, NECK, ROOT, EDGE = (np.array(c) for c in ((0.86, 0.80, 0.68), (0.78, 0.66, 0.45), (0.67, 0.52, 0.31), (0.72, 0.71, 0.64)))
ROT = linear("#3a2114")
def toothSkin(v, rot=None):
    c = mix(mix(NECK[None], ENAMEL, v[:, 1] / 5), ROOT, (-v[:, 1] + 0.1) / 0.9)
    c = mix(c, linear("#b99a63"), 1.5 * (sample(-valley, v) - 0.18) * (v[:, 1] > 2))
    return c if rot is None else mix(c, ROT, 1.25 - sample(rot, v) / 0.9)
def enamelSkin(v, rot=None):  # on the cut, enamel is whiter and greyer than the dentine beside it
    c = np.where((v[:, 2] > -0.12)[:, None], mix(EDGE[None], np.array([0.80, 0.79, 0.73]), sample(fine, v) * 0.3 + 0.3), toothSkin(v))
    return c if rot is None else mix(c, ROT, 1.25 - sample(rot, v) / 0.9)
def dentineSkin(v, rot=None):
    c = mix(linear("#dcb974")[None], linear("#ecd29a"), (v[:, 1] + 10) / 16 + 0.15 * sample(fine, v))
    c = mix(c, toothSkin(v), (sample(molar, v) > -0.12) & (v[:, 2] < -0.12))
    c = mix(c, linear("#b98a4c"), (1.1 - sample(nerve, v) / 0.22) * (v[:, 2] < -0.2))  # the wall of the nerve space
    return c if rot is None else mix(c, ROT, 1.3 - sample(rot, v) / 1.0)
def gumSkin(v):
    c = mix(np.array([0.60, 0.21, 0.19])[None], np.array([0.53, 0.14, 0.14]), 1 - v[:, 1] / 2)
    c = mix(c, np.array([0.38, 0.055, 0.065]), (-v[:, 1] - 6.5 + 0.8 * sample(spots, v)) / 4)
    c = mix(c, np.array([0.58, 0.17, 0.16]), sample(cut, v) > -0.12)
    return c * (1 + 0.04 * sample(fine, v))[:, None]
def boneSkin(v, sockets=None):
    sockets = teeth if sockets is None else sockets
    c = mix(linear("#ead9b6")[None], linear("#f6ecd2"), 0.5 + 0.3 * sample(fine, v))
    c = mix(c, linear("#a8503f"), 0.85 * (sample(sockets, v) < 0.42))  # the lining that held the root
    return mix(c, linear("#8a3f2c"), (-sample(cut, v) - 0.12) / 1.1 * (sample(bone, v) < -0.9) * (sample(sockets, v) > 0.5))
plain = lambda h: (lambda v: np.repeat(linear(h)[None], len(v), 0))
def plugSkin(v):  # what the drill takes away: decay, and the sound tooth over the nerve
    c = np.where((sample(molar, v) > -sample(thick, v))[:, None], enamelSkin(v), dentineSkin(v))
    return mix(c, ROT, 0.5 - sample(deep, v) / 0.5)


def part(name, field, colour, faces=9000, at=(0, 0, 0)):
    f = np.clip(field, -3 * H, 3 * H).astype(np.float32)
    f[[0, -1]] = f[:, [0, -1]] = 3 * H
    f[:, :, [0, -1]] = 3 * H
    g = vdb.FloatGrid(3 * H)
    g.copyFromArray(f)
    pts, _, quads = g.convertToPolygons(0.0)
    v = np.asarray(pts, dtype=np.float64) * H + LOW
    me = bpy.data.meshes.new(name)
    me.from_pydata(np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1), [], np.asarray(quads)[:, ::-1].tolist())
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o
    me.validate()
    if len(me.polygons) * 2 > faces:
        m = o.modifiers.new("d", "DECIMATE")
        m.ratio = faces / (len(me.polygons) * 2)
        bpy.ops.object.modifier_apply(modifier="d")
    me = o.data
    b = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("co", b)
    b = b.reshape(-1, 3)
    v = np.stack([b[:, 0], b[:, 2], -b[:, 1]], 1)
    c = np.clip(colour(v), 0, 1)
    a = me.color_attributes.new("Color", "BYTE_COLOR", "POINT")
    a.data.foreach_set("color", np.concatenate([c, np.ones((len(c), 1))], 1).ravel())
    at = np.array(at, float)
    v = (v - at) * S
    me.vertices.foreach_set("co", np.stack([v[:, 0], -v[:, 2], v[:, 1]], 1).ravel())
    o.location = (at[0] * S, -at[2] * S, at[1] * S)
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.set_sharp_from_angle(angle=math.radians(42))
    assert len(me.polygons) > 50, name


def treatments():
    global HINGE
    part("neighbours", beside, toothSkin, 18000)
    part("gum", gumAll, gumSkin, 16000)
    part("bone", boneReal, boneSkin, 34000)
    part("dentine", both(dentine, Z), dentineSkin, 9000)
    part("nerve", both(nerve + 0.03, Z), plain("#c2454d"), 5000)
    part("enamelFilling", both(both(shell, -decay), Z), enamelSkin, 9000)
    part("dentineFilling", both(both(dentine, -decay), Z), dentineSkin, 9000)
    part("decay", both(both(molar - 0.03, decay - 0.04), Z - 0.04), plain("#3a2114"), 2500)
    part("enamelOpen", both(both(shell, -opening), Z), enamelSkin, 9000)
    part("dentineOpen", both(both(dentine, -opening), Z), dentineSkin, 9000)
    part("plug", both(both(both(molar - 0.01, opening - 0.03), -nerve), Z - 0.02), plugSkin, 7000)
    part("enamelBroken", both(both(shell, -broken), Z), lambda v: enamelSkin(v, broken), 9000)
    part("dentineBroken", both(both(dentine, -broken), Z), lambda v: dentineSkin(v, broken), 9000)
    part("molarBroken", both(molar, -rotten), lambda v: toothSkin(v, rotten), 12000)
    part("cap", both(both(molar - 0.3, -inner + 0.02), 0.1 - Y), lambda v: toothSkin(np.stack([v[:, 0], np.maximum(v[:, 1], 3.2), v[:, 2]], 1)), 10000)
    part("socketFill", both(both(both(spongy(boneGap, beside), molar - 0.34), cut + 0.02), ends), lambda v: mix(linear("#f0dcc0")[None], linear("#9a4a38"), (-sample(cut, v) - 0.2) / 1.0), 9000)
    part("gumHeal", both(both(both(gumGapAll, molar - 0.6), np.abs(X) - 7), -3 - Y), gumSkin, 8000, (0, -2.6, 0))
    part("gumSide", both(gumGapAll, -flapArea), gumSkin, 15000)
    HINGE = (0, -3.9, -7.0)  # the gum folds back towards the tongue
    part("flap", both(gumGapAll, flapArea), gumSkin, 8000, HINGE)
    part("flapRound", both(both(gumGapAll, flapArea), 1.75 - np.hypot(X, Z)), gumSkin, 8000)
    part("ridge", both(ridge, -hole), lambda v: boneSkin(v, beside), 34000)
    part("ridgePlug", both(both(ridge, hole - 0.02), Z - 0.01), lambda v: boneSkin(v, beside), 6000)


    def implant():  # a tapered screw with a true helical thread
        around, high, v, f = 64, 200, [], []
        for i in range(high + 1):
            y = -2.38 + 2.38 * i / high
            taper = 0.74 + 0.26 * min(1, (y + 2.38) / 1.4)
            for j in range(around):
                a = 2 * math.pi * j / around
                r = (0.3 + 0.12 * max(0, 1 - abs(((y / 0.17) - a / (2 * math.pi)) % 1 - 0.5) * 3.2)) * taper
                r = 0.36 - (y + 0.03) * 2 if y > -0.03 else 0.37 if y > -0.3 else r
                if y < -2.3:
                    r *= max(0.35, (y + 2.38) / 0.08)
                if y < -1.7 and abs(math.sin(a * 1.5)) < 0.16:
                    r *= 0.8  # the cutting flutes at the tip
                v.append((r * math.cos(a), -r * math.sin(a), y))
        for i in range(high):
            for j in range(around):
                k = (j + 1) % around
                f.append((i * around + j, i * around + k, (i + 1) * around + k, (i + 1) * around + j))
        f += [tuple(range(around))[::-1], tuple(range(high * around, (high + 1) * around))]
        me = bpy.data.meshes.new("implant")
        me.from_pydata(v, [], f)
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        me.set_sharp_from_angle(angle=math.radians(50))
        c = me.color_attributes.new("Color", "BYTE_COLOR", "POINT")
        for i, q in enumerate(v):
            c.data[i].color = (*(linear("#c3cbd4") if q[2] > -0.3 else linear("#9aa4b0")), 1)
        bpy.context.collection.objects.link(bpy.data.objects.new("implant", me))


    implant()


def problems():
    lumps = 0.5 + 0.5 * np.clip(spots, -1, 1)
    part("neighbours", beside, toothSkin, 10000)
    part("gum", gumAll, gumSkin, 6000)
    part("bone", boneReal, boneSkin, 15000)
    part("enamel", both(shell, Z), enamelSkin, 6000)
    part("dentine", both(dentine, Z), dentineSkin, 6000)
    part("nerve", both(nerve + 0.03, Z), nerveSkin, 3000)
    for name, colour, aside in (("strandArtery", "#8f0f1c", -0.16), ("strandVein", "#3d5590", 0.0), ("strandNerve", "#f0cf6a", 0.16)):
        strands(name, colour, aside)
    # decay: first only in the enamel, later down to the nerve
    early = rod((-3.1, side + 0.5, 0), (-2.9, side - 0.7, 0), 1.0, 0.75) - 0.12 * spots
    part("enamelEarly", both(both(shell, -early), Z), lambda v: enamelSkin(v, early), 9000)
    hollow = blend(rod((-3.4, side + 0.6, 0), (-3.0, side - 1.8, 0), 2.1, 1.75), rod((-3.0, side - 1.8, 0), (-2.4, 2.2, 0), 1.75, 0.75), 0.6) - 0.16 * spots
    part("enamelDeep", both(both(shell, -hollow), Z), lambda v: enamelSkin(v, hollow), 6000)
    part("dentineDeep", both(both(dentine, -hollow), Z), lambda v: dentineSkin(v, hollow), 9000)
    # infection: a sac of pus in the bone at the tip of a root
    ends_ = [(mid(tip + 2.2, left), tip + 1.2) for left in (True, False)]
    at = next(e for e in ends_ if e[0] is not None)
    sac = blend(np.sqrt(((X - at[0]) / 2.5) ** 2 + ((Y - at[1] + 0.6) / 2.2) ** 2 + (Z / 2.4) ** 2) * 2.2 - 2.2, rod((at[0], at[1], 0), (at[0] - 1.2, at[1] + 1.5, 0), 1.2, 0.8), 1.0) - 0.15 * spots
    print("SAC", (np.array((at[0], at[1] - 0.6, 0)) * S).round(3))
    part("boneHole", both(boneReal, -sac), lambda v: mix(boneSkin(v), linear("#7d2a22"), 1.1 - sample(sac, v) / 0.7), 15000)
    part("pus", both(both(sac + 0.12, -(molar - 0.05)), Z + 0.12), lambda v: mix(linear("#c9b04a")[None], linear("#eadb8c"), lumps_at(v)), 4000, (at[0], at[1] - 0.6, 0))
    part("nerveDead", both(nerve + 0.03, Z), lambda v: mix(linear("#6b4330")[None], linear("#3f241c"), (1.5 - v[:, 1]) / 14), 3000)
    # gum disease: bone worn away, a swollen gum with a pocket, hard tartar at the neck
    boneB, gumB = jaw(teeth, 0, 4.2, 0.9, 1)
    part("boneLow", both(both(both(spongy(boneB, teeth), socket), cut), ends), lambda v: boneSkin(v), 15000)
    part("gumSore", both(both(gumB, cut), ends), lambda v: mix(gumSkin(v), np.array([0.42, 0.03, 0.045]), 0.85 * ramp(v[:, 1], -5.5, -1.0)), 9000)
    crust = lambda tooth: both(both(tooth - 0.1 - 0.42 * lumps * ramp(1.5 + 1.1 * lumps - np.abs(Y + 1.2), 0, 1.1), -0.05 - tooth), np.abs(Y + 1.2) - 1.0 - 1.5 * lumps)
    part("tartar", either(both(crust(molar), Z), crust(beside)), lambda v: mix(linear("#8f6a2e")[None], linear("#d8bd78"), lumps_at(v) * 0.9 + ramp(v[:, 1], -1.5, 1.0) * 0.4), 9000)
    # gum drawn back, so the root shows
    _, gumC = jaw(teeth, 0, 2.4, 3.1)
    boneC, _ = jaw(teeth, 0, 2.4)
    part("boneBack", both(both(both(spongy(boneC, teeth), socket), cut), ends), boneSkin, 15000)
    part("gumBack", both(both(gumC, cut), ends), gumSkin, 6000)
    # a crack from the chewing side down towards the nerve
    way = 0.55 + 0.28 * np.sin(Y * 1.5) + 0.16 * np.sin(Y * 4.1 + 1)
    crack = np.abs(X - way) - 0.1 - 0.16 * ramp(Y, 0.6, side)
    crack = both(crack, 1.2 - Y)
    stain = lambda v: 0.55 + sample(crack, v) * 1.5
    part("enamelCrack", both(both(shell, -crack), Z), lambda v: mix(enamelSkin(v), ROT, 1 - sample(crack, v) / 0.16), 8000)
    part("dentineCrack", both(both(dentine, -crack), Z), lambda v: mix(dentineSkin(v), ROT, 1 - sample(crack, v) / 0.16), 8000)


def lumps_at(v):
    return ramp(sample(spots, v), -1, 1)
def nerveSkin(v):
    return mix(linear("#c9606a")[None], linear("#a83a48"), (1.5 - v[:, 1]) / 14)
def strands(name, colour, aside):  # an artery, a vein or nerve fibres: up each canal, then branching in the crown
    me, v, f = bpy.data.meshes.new(name), [], []
    for path, way in zip(canals, (-1, 1)):
        for tipAt in ((way * 2.3, 2.9), (way * 1.1, 1.7), (way * 0.35, 1.25)):
            line = np.array([(x + aside * (1 - 0.6 * i / len(path)), y, 0.05) for i, (x, y, _) in enumerate(path)][::-1] + [(tipAt[0] + aside * 0.8, tipAt[1] + aside * 0.5, 0.05)])
            at = np.linspace(0, len(line) - 1, 60)
            line = np.stack([np.interp(at, range(len(line)), line[:, k]) for k in range(3)], 1)
            line = np.stack([np.convolve(np.pad(line[:, k], 4, "edge"), np.ones(9) / 9, "valid") for k in range(3)], 1)
            along = np.gradient(line, axis=0); along /= np.linalg.norm(along, axis=1)[:, None]
            out, n = np.cross(along, (0, 0, 1)), len(v)
            for q, o, t in zip(line, out, np.linspace(0.055, 0.1, 60)):
                v += [tuple((q + t * (o * math.cos(a) + np.array((0, 0, 1)) * math.sin(a))) * S) for a in np.arange(6) * math.pi / 3]
            f += [(n + k * 6 + a, n + k * 6 + (a + 1) % 6, n + k * 6 + 6 + (a + 1) % 6, n + k * 6 + 6 + a) for k in range(59) for a in range(6)]
    me.from_pydata([(x, -z, y) for x, y, z in v], [], f)
    me.polygons.foreach_set("use_smooth", [True] * len(f))
    c = me.color_attributes.new("Color", "BYTE_COLOR", "POINT")
    c.data.foreach_set("color", np.tile([*linear(colour), 1], len(v)))
    bpy.context.collection.objects.link(bpy.data.objects.new(name, me))


(problems if "problems" in os.path.basename(OUT) else treatments)()
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_yup=True, export_materials="NONE", export_texcoords=False, export_vertex_color="ACTIVE", export_animations=False)
pack(OUT)
print("TREATMENT", {o.name: len(o.data.polygons) for o in bpy.data.objects}, round(os.path.getsize(OUT) / 1e6, 2), "MB")

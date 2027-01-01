# What stands in front of the cut in the block of skin: hairs, follicles, glands, vessels, nerve, and the blocked follicle. Drawn here; the block itself is make_skin.py.
# blender -b --python blender/make_skin_parts.py -- <skin.glb>
import bpy, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from flesh import blend, finish, mix, noise, paint, read, rgb, rod, step, surface, thing
from make_skin import PITCH, bulk, layers, patch

OUT = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
H, FACE = 0.03, 3.0
made, rng = [], np.random.default_rng(4)
lumps = lambda v, k: noise(v[:, 0] * k + 40, v[:, 1] * k + 40, v[:, 2] * k + 40)[:, None]


def body(name, low, high, field, faces, colour):  # a shape from distances
    low = np.array(low, float); X, Y, Z = np.meshgrid(*[np.arange(a, b, H, dtype=np.float32) for a, b in zip(low, high)], indexing="ij")
    o = thing(name, *surface(field(X, Y, Z), low, H), faces); v, n = read(o); paint(o, colour(v, n)); made.append(o)


def smooth(points, n):  # a soft line through some points
    p = np.array(points, float); d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]; t = np.linspace(0, d[-1], n)
    q = np.stack([np.interp(t, d, p[:, k]) for k in range(3)], 1)
    for _ in range(max(2, n // 12)):
        q[1:-1] = (q[:-2] + 2 * q[1:-1] + q[2:]) / 4
    return q


def pipes(name, lines, colour, sides=10):  # round tubes: each line is (points, width at a few places along it)
    V, F, at = [], [], 0
    for p, w in lines:
        n = len(p); w = np.interp(np.linspace(0, 1, n), np.linspace(0, 1, len(w)), w); t = np.gradient(p, axis=0); t /= np.linalg.norm(t, axis=1, keepdims=True)
        side = np.cross(t[0], [0.13, 0.21, 0.97]); frames = []
        for d in t:
            side = side - d * (side @ d); side /= np.linalg.norm(side); frames.append((side, np.cross(d, side)))
        a = np.linspace(0, 2 * np.pi, sides, endpoint=False)
        for k, (s, u) in enumerate(frames):
            V.append(p[k] + w[k] * (np.cos(a)[:, None] * s + np.sin(a)[:, None] * u))
        i, j = np.meshgrid(np.arange(n - 1), np.arange(sides), indexing="ij"); i, j = i.ravel(), j.ravel(); m = (j + 1) % sides
        F.append(at + np.stack([i * sides + j, i * sides + m, (i + 1) * sides + m, (i + 1) * sides + j], 1)); at += n * sides
    v, f = np.concatenate(V), np.concatenate(F); o = thing(name, v, f, 10 ** 9)
    o.data.update(); q, n = read(o); paint(o, colour(q, n)); made.append(o)


def chain(p, line, radii):
    out, r = None, np.interp(np.linspace(0, 1, len(line)), np.linspace(0, 1, len(radii)), radii)
    for a, b, ra, rb in zip(line, line[1:], r, r[1:]):
        f = rod(p, a, b, ra, rb); out = f if out is None else np.minimum(out, f)
    return out


flat_ = lambda a, b=None: lambda v, n: mix(rgb(a), rgb(b or a), lumps(v, 2.5))
ground = lambda x, z: float(bulk("normal", np.array(x), np.array(z)))

# ---- two follicles on the cut, opened so the hair inside can be seen ----
def follicle(tag, foot, mouth, gland):
    axis = smooth([(*foot, FACE), ((foot[0] + mouth[0]) / 2 - 0.04, (foot[1] + mouth[1]) / 2, FACE), (*mouth, FACE)], 14)
    def wall(X, Y, Z):
        p = (X, Y, Z)
        out = blend(chain(p, axis, [0.24, 0.27, 0.27, 0.24, 0.2]), np.sqrt((X - foot[0]) ** 2 + ((Y - foot[1]) / 1.15) ** 2 + (Z - FACE) ** 2) - 0.4, 0.25)
        room = chain((X, Y, np.minimum(Z, FACE)), axis[1:], [0.15, 0.17, 0.15, 0.14, 0.13])  # open to the front
        return np.maximum.reduce([out, -np.maximum(room, FACE - 0.05 - Z), Z - FACE - 0.15, Y - ground(mouth[0], FACE) + 0.012])
    def colour(v, n):
        d = chain(v.T, axis, [0.0, 0.0]); c = mix(rgb("e9b291"), rgb("b9604d"), step(d, 0.25, 0.13)[:, None])
        c = mix(c, rgb("7c3c30"), 0.6 * step(v[:, 2], FACE + 0.02, FACE - 0.08)[:, None] * step(d, 0.19, 0.14)[:, None])
        return mix(c, rgb("8d3b3d"), 0.7 * step(np.hypot(v[:, 0] - foot[0], v[:, 1] - foot[1] + 0.14), 0.24, 0.1)[:, None]) * (0.92 + 0.16 * lumps(v, 5))
    body("follicle" + tag, (foot[0] - 0.7, foot[1] - 0.7, FACE - 0.6), (mouth[0] + 0.6, 0.4, FACE + 0.3), wall, 5000, colour)
    lean = axis[-1] - axis[-3]; lean /= np.linalg.norm(lean)
    out = [axis[2] + [0, 0, 0.02], *(axis[4:] + [0, 0, 0.02]), axis[-1] + lean * 0.7, axis[-1] + lean * 1.3 + [0.14, -0.04, 0], axis[-1] + lean * 1.75 + [0.36, -0.14, 0.02]]
    pipes("hair" + tag, [(smooth([axis[0] + [0, 0.05, 0.02], *out], 46), [0.15, 0.085, 0.08, 0.075, 0.07, 0.05, 0.008])], lambda v, n: mix(rgb("2a1710"), rgb("4b2c1c"), noise(v[:, 0] * 9, v[:, 1] * 1.2, v[:, 2] * 9 + 20)[:, None]), 12)
    balls = [(gland[0] + a, gland[1] + b, r) for a, b, r in ((0, 0, 0.27), (0.25, 0.16, 0.22), (0.27, -0.14, 0.23), (0.05, -0.3, 0.22), (-0.12, 0.2, 0.19), (0.44, 0.0, 0.18), (0.24, -0.38, 0.17))]
    def glands(X, Y, Z):
        f = None
        for a, b, r in balls:
            g = np.sqrt((X - a) ** 2 + (Y - b) ** 2 + (Z - FACE - 0.02) ** 2) - r; f = g if f is None else blend(f, g, 0.05)
        near = axis[np.argmin(np.abs(axis[:, 1] - gland[1] - 0.45))]
        return blend(f, rod((X, Y, Z), (gland[0] - 0.05, gland[1] + 0.15, FACE), near, 0.13, 0.1), 0.08)
    body("gland" + tag, (gland[0] - 0.8, gland[1] - 0.9, FACE - 0.4), (gland[0] + 0.9, gland[1] + 1.0, FACE + 0.45), glands, 3600, lambda v, n: mix(rgb("d99a3a"), rgb("f5d684"), step(n[:, 2], 0.0, 0.95)[:, None]) * (0.85 + 0.3 * lumps(v, 7)))
    return axis
A = follicle("A", (-3.15, -4.05), (-2.5, 0.03), (-2.35, -1.65))
B = follicle("B", (1.65, -4.05), (2.3, 0.03), (2.45, -1.65))
pipes("muscle", [(smooth([(f[4][0] + 0.18, f[4][1] + 0.0, FACE - 0.02), (f[4][0] + 1.15, f[4][1] + 1.05, FACE + 0.02), (f[4][0] + 1.9, -0.72, FACE - 0.03)], 26) + [0, 0, 0.03 * k], [0.1, 0.13, 0.12, 0.06]) for f in (A, B) for k in (0,)], lambda v, n: mix(rgb("8e2f2b"), rgb("c4625a"), noise((v[:, 0] + v[:, 1]) * 0.8 + 9, (v[:, 0] - v[:, 1]) * 11 + 40, 3.0)[:, None]), 14)

# ---- the follicle when it is blocked ----
SAC = np.array([2.25, -1.05]); egg = lambda X, Y, Z, r: np.sqrt((X - SAC[0]) ** 2 + ((Y - SAC[1]) / 1.15) ** 2 + (Z - FACE) ** 2) - r
neck = [(SAC[0] + 0.02, -0.4, FACE), (2.3, 0.7, FACE)]
def sac(X, Y, Z):
    out = blend(egg(X, Y, Z, 0.93), rod((X, Y, Z), *neck, 0.46, 0.36), 0.3); room = blend(egg(X, Y, Z, 0.76), rod((X, Y, Z), *neck, 0.3, 0.22), 0.25)
    return np.maximum.reduce([out, -np.maximum(room, FACE - 0.05 - Z), Z - FACE - 0.13, Y - 0.6])
body("sac", (0.9, -2.5, 2.4), (3.6, 0.9, 3.4), sac, 6000, lambda v, n: mix(rgb("c9473f"), rgb("e48b76"), lumps(v, 4)))
def pus(X, Y, Z):
    room = blend(egg(X, Y, Z, 0.77), rod((X, Y, Z), *neck, 0.3, 0.23), 0.25)
    return np.maximum.reduce([room, Z - FACE - 0.07 - 0.16 * noise(X * 3.3 + 30, Y * 3.3 + 30, 2.0), Y - 0.45])
body("pus", (1.1, -2.3, 2.6), (3.4, 0.9, 3.4), pus, 5000, lambda v, n: mix(rgb("d3b653"), rgb("f6ecb4"), lumps(v, 3.5)))
body("plug", (1.7, 0.1, 2.5), (2.9, 1.0, 3.5), lambda X, Y, Z: np.maximum(np.sqrt((X - 2.3) ** 2 + ((Y - 0.56) / 0.8) ** 2 + (Z - FACE) ** 2) - 0.24 - 0.08 * (noise(X * 6 + 20, Y * 6 + 20, Z * 6) - 0.5), Z - FACE - 0.17), 1500, lambda v, n: mix(rgb("2b1a10"), rgb("8a6234"), step(v[:, 1], 0.68, 0.45)[:, None] * lumps(v, 7)))
germs = []
for _ in range(34):  # the small rods that live in a blocked follicle, drawn far too large
    a, r = rng.uniform(0, 2 * np.pi), 0.66 * rng.uniform(0, 1) ** 0.5; c = np.array([SAC[0] + r * np.cos(a), SAC[1] + 1.1 * r * np.sin(a), FACE + 0.2]); t = rng.uniform(0, np.pi); d = 0.055 * np.array([np.cos(t), np.sin(t), 0.1])
    germs.append((np.linspace(c - d, c + d, 7), [0.004, 0.02, 0.024, 0.024, 0.02, 0.004]))
pipes("germs", germs, flat_("2f7d6b", "4aa58d"), 7)

# ---- sweat gland: a coil deep down and a duct that screws its way out ----
t = np.linspace(0, 1, 260); turn = 2 * np.pi * 6.5 * t
coil = np.stack([0.15 + (0.16 + 0.3 * np.sin(np.pi * t) ** 0.7) * np.cos(turn) + 0.1 * np.sin(17 * t), -3.45 + 0.42 * (t - 0.5) * 1.5 + 0.2 * np.sin(turn) * (0.6 + 0.4 * np.sin(9 * t)), FACE + 0.05 + 0.13 * np.sin(turn + 0.9)], 1)
top_ = ground(0.3, FACE); u = np.linspace(0, 1, 60)
duct = np.concatenate([coil, smooth([coil[-1], (0.2, -2.7, FACE + 0.02), (0.38, -1.9, FACE), (0.24, -1.2, FACE), (0.3, -0.75, FACE)], 50)[1:], np.stack([0.3 + 0.05 * np.sin(u * 2 * np.pi * 4), -0.75 + (top_ + 0.75) * u, FACE + 0.02 + 0.03 * np.cos(u * 2 * np.pi * 4)], 1)[1:]])
pipes("sweat", [(duct, [0.095, 0.095, 0.09, 0.085, 0.06, 0.055, 0.05])], lambda v, n: mix(rgb("5f9fb0"), rgb("a9d6dc"), step(n[:, 2], -0.1, 0.9)[:, None]) * (0.9 + 0.2 * lumps(v, 9)), 12)

# ---- blood vessels, with a loop up into every wave of the top layer ----
wavy = lambda y, a, s, z: np.stack([np.linspace(-5, 5, 90), y + a * np.sin(np.linspace(-5, 5, 90) * 1.3 + s) + 0.05 * np.sin(np.linspace(-5, 5, 90) * 3.7 + s), np.full(90, z)], 1)
deep, high = lambda s, y: wavy(y, 0.1, s, FACE), lambda s, y: wavy(y, 0.05, s, FACE - 0.02)
def riser(line, x, to, y, s):
    a = line[np.argmin(np.abs(line[:, 0] - x))]; return smooth([a, a + [0.06 * s, 0.35, 0.03], (x + 0.18 * s, (a[1] + y) / 2, FACE + 0.03), (to, y - 0.3, FACE + 0.01), (to + 0.1 * s, y, FACE - 0.02)], 40)
red, blue = deep(0, -4.5), deep(0.6, -4.95); redUp, blueUp = high(0.5, -1.3), high(1.2, -1.5)
pipes("artery", [(red, [0.125, 0.12]), (redUp, [0.045, 0.045]), *[(riser(red, x, to, -1.3, 1), [0.085, 0.07, 0.045]) for x, to in ((-1.3, -1.0), (3.6, 3.7))]], flat_("b3201e", "d2453b"), 12)
pipes("vein", [(blue, [0.15, 0.145]), (blueUp, [0.055, 0.055]), *[(riser(blue, x, to, -1.5, -1), [0.1, 0.08, 0.055]) for x, to in ((-0.9, -0.7), (4.2, 4.1))]], flat_("35518f", "5b7dbb"), 12)
def loops(name):
    a, b = [], []
    for k in range(-7, 8):
        x = k * PITCH
        if min(abs(x + 2.55), abs(x - 2.25)) < 0.34 or abs(x - 0.3) < 0.16:
            continue
        p = float(patch(name, np.array(x), np.array(FACE))); wide = 0.024 + 0.022 * p; w = 0.07 + 0.03 * p
        tip = float(bulk(name, np.array(x), np.array(FACE)) - layers(name, np.array(x))[1]) - 0.07
        low = [np.interp(x + s * w, l[:, 0], l[:, 1]) for s, l in ((-1, redUp), (1, blueUp))]
        q = smooth([(x - w, low[0], FACE), (x - w, (tip + low[0]) / 2, FACE + 0.02), (x - w * 0.8, tip - 0.06, FACE + 0.02), (x, tip, FACE + 0.02), (x + w * 0.8, tip - 0.06, FACE + 0.02), (x + w, (tip + low[1]) / 2, FACE + 0.02), (x + w, low[1], FACE)], 34)
        a.append((q[:19], [wide])); b.append((q[18:], [wide, wide * 1.25]))
    return a, b
tint = lambda v, n: flat_("c8322c", "de5a4c")(v, n)
for kind, name in (("", "normal"), ("Wide", "psoriasis"), ("Sore", "eczema")):
    a, b = loops(name); pipes("loopsRed" + kind, a, tint, 7); pipes("loopsBlue" + kind, b, flat_("7a4f8f", "8f6bb0"), 7)

# ---- nerve, with the small feelers for light touch and the large one for pressure ----
trunk = smooth([(-5, -4.05, FACE), (-4.5, -3.7, FACE + 0.02), (-4.2, -2.6, FACE + 0.02), (-4.05, -1.6, FACE)], 40); NERVE = [(trunk, [0.1, 0.09, 0.06])]
for to, y in ((-4.96 + PITCH, -0.56), (-4.96 + 2 * PITCH, -0.56)):
    NERVE.append((smooth([trunk[-6], (to - 0.05, -1.25, FACE + 0.02), (to, y - 0.12, FACE + 0.02)], 22), [0.045, 0.025]))
NERVE.append((smooth([trunk[7], (-4.35, -4.3, FACE + 0.02), (-4.1, -4.62, FACE + 0.02)], 16), [0.06, 0.04]))
pipes("nerve", NERVE, lambda v, n: mix(rgb("e8c65a"), rgb("fbeaa6"), noise(v[:, 0] * 8, v[:, 1] * 2, v[:, 2] * 8 + 30)[:, None]), 10)
def feelers(X, Y, Z):
    f = np.sqrt(((X + 3.8) / 1.0) ** 2 + ((Y + 4.95) / 1.35) ** 2 + (Z - FACE) ** 2) - 0.27
    for to in (-4.96 + PITCH, -4.96 + 2 * PITCH):
        f = np.minimum(f, np.sqrt((X - to) ** 2 + ((Y + 0.68) / 1.5) ** 2 + (Z - FACE) ** 2) - 0.075)
    return np.maximum(f, Z - FACE - 0.13)
body("feelers", (-4.8, -5.5, 2.6), (-3.3, -0.4, 3.4), feelers, 2600, lambda v, n: mix(rgb("f3e3b0"), rgb("c79b52"), step(np.sin(np.sqrt((v[:, 0] + 3.8) ** 2 + ((v[:, 1] + 4.95) / 1.35) ** 2) * 62), -0.2, 0.9)[:, None] * (v[:, 1] < -3)[:, None]))

# ---- fine hairs on the surface, and the threads of a fungus in the dead layer ----
small = []
for _ in range(60):
    x, z = rng.uniform(-4.7, 4.7), rng.uniform(-2.8, 2.5)
    if all(np.hypot(x - a[0][0][0], z - a[0][0][2]) > 0.75 for a in small):
        y, s = ground(x, z), rng.uniform(0.7, 1.15); a = rng.normal(0.25, 0.25)
        small.append((smooth([(x, y - 0.25, z), (x + 0.08, y, z), (x + 0.3 * s, y + 0.5 * s, z + 0.1 * a), (x + 0.75 * s, y + 0.8 * s, z + 0.4 * a), (x + 1.15 * s, y + 0.85 * s, z + 0.7 * a)], 20), [0.022, 0.022, 0.018, 0.004]))
pipes("hairs", small, flat_("2a1710", "4b2c1c"), 6)
threads, spores = [], []
def grow(x, z, a, n, front, deep_):
    p = []
    for k in range(n):
        y = float(bulk("fungal", np.array(x), np.array(z))); p.append((x, y - deep_ - 0.05 * np.sin(k * 0.8 + x * 5) if front else y + 0.02, z))
        a += rng.normal(0, 0.28); x += 0.055 * np.cos(a); z = z if front else z + 0.055 * np.sin(a)
        if abs(x) > 4.9 or z > 2.97 and not front:
            break
        if rng.random() < 0.07 and n - k > 8 and len(threads) < 190:
            grow(x, z, a + rng.choice([-0.8, 0.8]), (n - k) * 2 // 3, front, deep_ + rng.normal(0, 0.04))
    if len(p) > 6:
        threads.append((smooth(p, len(p) * 2), [0.019, 0.019, 0.016, 0.008])); spores.append(p[-1])
for x in (-2.0, -1.75, -1.5, 2.0, 1.75, 1.55):
    for d in (0.09, 0.17, 0.24):
        for a in (0.0, np.pi):
            grow(x + rng.normal(0, 0.1), FACE + 0.015, a, 15, True, d)
for a in np.linspace(0, 2 * np.pi, 30, endpoint=False):
    x, z = 0.1 + 2.75 * np.cos(a), 0.9 + 2.75 * np.sin(a)
    if z < 2.8 and z > -2.9:
        grow(x, z, a + rng.normal(0, 0.9), 15, False, 0)
pipes("threads", threads, flat_("1f8f86", "59c7b6"), 6)
finish(made, OUT)

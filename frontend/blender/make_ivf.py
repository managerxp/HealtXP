# The womb cut open from side to side, one tube with its fingers and one ovary (the page mirrors them), for the fertility picture.
# Shaped here from average adult sizes, in centimetres: x to the right of the picture, y up, z to the front. No outside model is used.
# blender -b --python blender/make_ivf.py -- <folder for womb.glb and cut.png> [folder for check pictures]
import bpy, math, os, sys
import numpy as np
import openvdb as vdb
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import pack

OUT, *CHECK = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
rng = np.random.default_rng(7)
SEEDS = rng.random((128, 128, 32)).astype(np.float32)
step = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t


def noise(x, y, z=0.0):  # soft random values, one lump per unit
    x, y, z = np.broadcast_arrays(x, y, z)
    i, j, k = np.floor(x).astype(int), np.floor(y).astype(int), np.floor(z).astype(int)
    u, v, w = (lambda t: t * t * (3 - 2 * t))(x - i), (lambda t: t * t * (3 - 2 * t))(y - j), (lambda t: t * t * (3 - 2 * t))(z - k)
    at = lambda a, b, c: SEEDS[(i + a) % 128, (j + b) % 128, (k + c) % 32]
    return mix(mix(mix(at(0, 0, 0), at(1, 0, 0), u), mix(at(0, 1, 0), at(1, 1, 0), u), v), mix(mix(at(0, 0, 1), at(1, 0, 1), u), mix(at(0, 1, 1), at(1, 1, 1), u), v), w)


def blend(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h - k * h * (1 - h)


def rod(p, a, b, ra, rb, flat=1.0):  # a round bar that changes width; flat < 1 presses it front to back
    x, y, z = p
    a, b = np.array(a, float), np.array(b, float); d = b - a
    t = np.clip(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / max(1e-9, d @ d), 0, 1)
    return np.sqrt((x - a[0] - t * d[0]) ** 2 + (y - a[1] - t * d[1]) ** 2 + ((z - a[2] - t * d[2]) / flat) ** 2) - (ra + (rb - ra) * t)


# ---- the womb, its room and the vagina, as distances
def womb(x, y, z):
    p = (np.abs(x), y, z)
    lump = lambda c, r: (np.sqrt(((x - c[0]) / r[0]) ** 2 + ((y - c[1]) / r[1]) ** 2 + (z / r[2]) ** 2) - 1) * min(r)
    f = blend(lump((0, 0.95), (2.45, 2.2, 1.55)), rod((x, y, z), (0, 0.2, 0), (0, -2.1, 0), 1.9, 1.05, 0.85), 0.9)
    f = blend(f, rod(p, (1.6, 1.6, 0), (2.75, 2.2, 0), 0.5, 0.21), 0.5)  # the corners run out into the tubes
    return blend(f, rod((x, y, z), (0, -2.3, 0), (0, -4.0, 0), 1.05, 1.0, 0.95), 0.4)


def room(x, y, z):  # a flat three-cornered space, then the canal through the neck
    a = np.abs(x)
    k = np.clip((y + 1.5) / 2.9, 0, 1)
    wide = 0.13 + 1.3 * k ** 1.6
    f = np.maximum(a - wide, y - (1.3 + 0.12 * np.clip(a / 1.3, 0, 1) ** 2))
    f = np.maximum(f * 0.8, np.maximum(-1.6 - y, np.abs(z) - 0.16 - 0.1 * k))
    neck = np.maximum(np.maximum(y + 1.4, -5.2 - y), np.sqrt(a ** 2 + z ** 2) - 0.1 - 0.17 * np.clip(1 - ((y + 3.1) / 1.5) ** 2, 0, 1) - 0.02 * np.sin(y * 24 + a * 14))
    return blend(blend(f, neck, 0.12), rod((a, y, z), (1.32, 1.36, 0), (2.75, 2.2, 0), 0.075, 0.05), 0.1)


def space(x, y, z):  # inside the vagina
    fold = 0.05 * np.sin(y * 8.5 + 1.3 * np.sin(x * 1.7)) * step(-y, 4.6, 5.4)
    return rod((x, y, z), (0, -4.55, 0), (0, -9.5, 0), 1.42, 1.1, 0.75) + fold


def whole(x, y, z):
    w, s = womb(x, y, z), space(x, y, z)
    pipe = np.maximum(np.maximum(s - 0.3, -s), y + 3.35)
    f = blend(w, pipe, 0.14)
    return np.maximum(np.maximum(f, -room(x, y, z)), -6.9 - y)


def surface(f, low, h):
    g = vdb.FloatGrid(3 * h); g.copyFromArray(np.clip(f, -3 * h, 3 * h).astype(np.float32))
    p, _, q = g.convertToPolygons(0.0)
    return p * h + low, q


def space3(low, high, h):
    return np.meshgrid(*[np.arange(a, b, h, dtype=np.float32) for a, b in zip(low, high)], indexing="ij")


def thing(name, v, q, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata([(a, -c, b) for a, b, c in v.tolist()], [], q.tolist())
    o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if faces < len(q) * 2:
        m = o.modifiers.new("less", "DECIMATE"); m.ratio = faces / (len(q) * 2)
        o.data = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); o.modifiers.clear(); o.data.name = name
    o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
    return o


def read(o):
    me, a, n = o.data, np.empty(len(o.data.vertices) * 3), np.empty(len(o.data.vertices) * 3)
    me.vertices.foreach_get("co", a); me.vertices.foreach_get("normal", n)
    a, n = a.reshape(-1, 3), n.reshape(-1, 3)
    return np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1), np.stack([n[:, 0], n[:, 2], -n[:, 1]], 1)


def paint(o, c, solid=None):
    a = o.data.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
    a.data.foreach_set("color", np.concatenate([np.clip(c, 0, 1), np.ones((len(c), 1)) if solid is None else solid], 1).ravel())
    o.data.color_attributes.active_color = a


rgb = lambda s: np.array([(lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)(int(s[i:i + 2], 16) / 255) for i in (0, 2, 4)])
def open_to_light(field, v, n):  # darker in folds: is there flesh a little way off the skin?
    return np.mean([step(field(*(v + n * d).T), -0.05, d * 0.9) for d in (0.12, 0.3, 0.6)], 0)[:, None]


made = []
# the womb, back half
low, h = (-3.3, -7.1, -2.0), 0.04
X, Y, Z = space3(low, (3.3, 3.3, 0.2), h)
f = np.maximum(whole(X, Y, Z), Z)
v, q = surface(f, low, h)
o = thing("womb", v, q, 42000); made.append(o)
v, n = read(o)
x, y, z = v.T
out, hole, pipe = womb(x, y, z), room(x, y, z), space(x, y, z)
lining = mix(rgb("b8433f"), rgb("d8736a"), noise(x * 3, y * 3, z * 3 + 9)[:, None])
c = mix(rgb("cf8479"), rgb("b9655c"), noise(x * 2.2, y * 2.2, z * 2 + 5)[:, None])
c = mix(c, rgb("d07a76") * (0.8 + 0.25 * noise(x * 5, y * 5, z * 5))[:, None], step(-pipe, -0.12, 0.0)[:, None] * step(-y, 3.3, 3.8)[:, None])
c = mix(c, lining, step(-hole, -0.07, -0.02)[:, None])
paint(o, c * (0.35 + 0.65 * open_to_light(whole, v, n)))

# ---- the right tube: narrow at the womb, wide further out, and a mouth with fingers that hang over the ovary
WAY = np.array([(2.5, 2.1, 0), (3.1, 2.42, -0.08), (3.9, 2.62, -0.02), (4.7, 2.62, 0.1), (5.45, 2.3, 0.22), (5.95, 1.7, 0.32), (6.05, 1.05, 0.36)])
def along(t):  # smooth line through the points
    i = min(int(t), len(WAY) - 2); u = t - i
    p = [WAY[max(0, min(len(WAY) - 1, i + k))] for k in (-1, 0, 1, 2)]
    return 0.5 * (2 * p[1] + (p[2] - p[0]) * u + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * u ** 2 + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * u ** 3)
low, h = (2.1, -0.7, -0.9), 0.032
P = space3(low, (7.1, 3.3, 1.5), h)
f = np.full(P[0].shape, 9.0, np.float32)
def add(a, b, ra, rb, k):  # only the part of the grid near this bar
    global f
    lo = [max(0, int((min(a[i], b[i]) - max(ra, rb) - 0.3 - low[i]) / h)) for i in range(3)]
    hi = [int((max(a[i], b[i]) + max(ra, rb) + 0.3 - low[i]) / h) + 2 for i in range(3)]
    s = tuple(slice(p, r) for p, r in zip(lo, hi))
    f[s] = blend(f[s], rod([g[s] for g in P], a, b, ra, rb), k)
steps = np.linspace(0, 6, 34)
size = np.interp(steps, [0, 1.5, 3, 4.6, 5.4, 6], [0.19, 0.21, 0.36, 0.46, 0.42, 0.5]) * (1 + 0.07 * np.sin(steps * 7))
for a, b, ra, rb in zip(steps[:-1], steps[1:], size[:-1], size[1:]):
    add(along(a), along(b), ra, rb, 0.1)
end = along(6.0); down = (along(6.0) - along(5.8)); down /= np.linalg.norm(down)
side = np.cross(down, (0, 0, 1)); side /= np.linalg.norm(side); front = np.cross(side, down)
lips = []
for i in range(17):
    a = i / 17 * 2 * math.pi + rng.uniform(-0.1, 0.1); ring = side * math.cos(a) + front * math.sin(a)
    p, d, r, long = end + ring * 0.4 - down * 0.1, down * 0.75 + ring * 0.75, 0.15, rng.uniform(0.75, 1.15)
    for k in range(7):
        d = d / np.linalg.norm(d)
        new = p + d * long / 7
        add(p, new, r, r * 0.88, 0.05); lips.append(new)
        p, r = new, r * 0.88
        d = d + down * 0.28 - ring * 0.05 * k + rng.uniform(-0.32, 0.32, 3) + np.array((-0.16, 0, 0))
f = np.maximum(f, -rod(P, end + down * 0.45, end - down * 0.35, 0.36, 0.06))  # the mouth itself
v, q = surface(f, low, h)
o = thing("tube", v, q, 26000); made.append(o)
v, n = read(o)
near = np.min([np.linalg.norm(v - p, axis=1) for p in lips], 0)
inside = step(-near, -0.42, -0.1)[:, None]
c = mix(mix(rgb("d98a80"), rgb("c0655f"), noise(v[:, 0] * 4, v[:, 1] * 4, v[:, 2] * 4 + 9)[:, None]), rgb("c64a50"), inside * 0.8)
def sampled(x, y, z):
    i = [np.clip(((a - l) / h).round().astype(int), 0, s - 1) for a, l, s in zip((x, y, z), low, f.shape)]
    return f[tuple(i)]
paint(o, c * (0.3 + 0.7 * open_to_light(sampled, v, n)))

# ---- the right ovary with the cord that holds it to the womb
C, TILT = np.array((4.5, 0.15, 0.0)), 0.18
def ovary(x, y, z):
    a, b = x - C[0], y - C[1]
    u, w = a * math.cos(TILT) + b * math.sin(TILT), b * math.cos(TILT) - a * math.sin(TILT)
    s = (np.sqrt((u / 1.28) ** 2 + (w / 0.82) ** 2 + (z / 0.72) ** 2) - 1) * 0.8
    s = s - 0.09 * (noise(x * 2.1 + 3, y * 2.1, z * 2.1 + 9) - 0.5) - 0.05 * (noise(x * 5, y * 5, z * 5 + 9) - 0.5)
    return blend(s, blend(rod((x, y, z), (1.7, 1.2, -0.25), (2.6, 0.55, -0.2), 0.16, 0.12), rod((x, y, z), (2.6, 0.55, -0.2), (3.5, 0.05, -0.05), 0.12, 0.17), 0.1), 0.25)
low, h = (1.4, -1.1, -1.0), 0.035
v, q = surface(ovary(*space3(low, (6.1, 1.5, 1.0), h)), low, h)
o = thing("ovary", v, q, 14000); made.append(o)
v, n = read(o)
t = step(v[:, 0], 2.9, 3.6)[:, None]
spots = step(noise(v[:, 0] * 3.3, v[:, 1] * 3.3, v[:, 2] * 3.3 + 9), 0.62, 0.8)[:, None]
paint(o, mix(rgb("cf938a"), mix(mix(rgb("ecd2c0"), rgb("dcb3a2"), noise(v[:, 0] * 1.5, v[:, 1] * 1.5, 3.0)[:, None]), rgb("c98c80"), spots * 0.5), t) * (0.45 + 0.55 * open_to_light(ovary, v, n)))

# ---- the thin fold that hangs from the tube and carries the vessels
N, M = 44, 18
top = np.array([along(t) - (0, 0.12, 0.12) for t in np.linspace(0, 5.1, N)])
foot = np.stack([np.linspace(1.55, 5.0, N), -1.9 + 1.5 * np.linspace(0, 1, N) ** 1.6, np.full(N, -0.55)], 1)
s = np.linspace(0, 1, M)[:, None, None]
g = top[None] * (1 - s) + foot[None] * s
g[:, :, 2] += -0.35 * np.sin(s[:, :, 0] * math.pi) + 0.02 * np.sin(np.arange(N)[None] * 0.6 + s[:, :, 0] * 3)
quads = np.array([(j * N + i, j * N + i + 1, (j + 1) * N + i + 1, (j + 1) * N + i) for j in range(M - 1) for i in range(N - 1)])
o = thing("fold", g.reshape(-1, 3), quads, 9e9); made.append(o)
a, b = np.meshgrid(np.arange(N), np.arange(M))
branch = step(noise(a * 0.8 + 2 * noise(a * 0.3, b * 0.4, 2.5), b * 0.16, 3.5), 0.62, 0.8)
paint(o, mix(rgb("d9968c"), rgb("a8474a"), branch.reshape(-1, 1) * 0.7), (1 - step(b, M * 0.45, M - 1)).reshape(-1, 1) * 0.9)

for o in made:
    print("PART", o.name, len(o.data.vertices), len(o.data.polygons))
bpy.ops.object.select_all(action="SELECT")
file = os.path.join(OUT, "womb.glb")
bpy.ops.export_scene.gltf(filepath=file, export_format="GLB", use_selection=True, export_materials="NONE", export_texcoords=False, export_normals=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_yup=True, export_animations=False, export_skins=False)
pack(file)
print("MB", round(os.path.getsize(file) / 1e6, 2))

# ---- the cut face as a picture, x -3.3 to 3.3, y -6.9 to 3.3
D = 170
x, y = np.meshgrid((np.arange(int(6.6 * D)) + 0.5) / D - 3.3, 3.3 - (np.arange(int(10.2 * D)) + 0.5) / D)
z = np.zeros_like(x)
out, hole, pipe, flesh = -womb(x, y, z), room(x, y, z), space(x, y, z), whole(x, y, z)
deep = out / np.maximum(1e-3, out + hole)  # 0 at the outer skin, 1 at the room
round_ = np.arctan2(x, y + 0.9) * 2.2 + 0.35 * y
wave = noise(x * 1.6, y * 1.6, 4.5)
fibre = noise(deep * 15 + wave * 5, round_ * 2.2 + 40) * 0.6 + noise(deep * 34 + wave * 9, round_ * 4 + 9) * 0.4
c = mix(rgb("a5403b"), rgb("d0776c"), step(fibre, 0.25, 0.75)[..., None])
c = mix(c, rgb("7c2526"), (0.55 * step(noise(x * 7, y * 7, 2.5), 0.78, 0.9) * step(deep, 0.2, 0.35) * step(-deep, -0.72, -0.55))[..., None])  # small vessels in the muscle
low_ = step(-y, 1.6, 2.6)[..., None]  # the neck is firmer and paler
c = mix(c, mix(rgb("c9857c"), rgb("dda79c"), fibre[..., None]), low_ * 0.75)
gland = noise(np.where(np.abs(x) > (y + 1.5) * 0.45, y * 22, x * 22), hole * 5 + 3, 1.5)
thick = 0.2 * step(y, -1.7, -0.6) + 0.09
c = mix(c, mix(rgb("e58d82"), rgb("c95a55"), gland[..., None]), step(-hole, -thick - 0.05, -thick + 0.05)[..., None])
c = mix(c, rgb("f0b9ae"), step(-hole, -0.05, -0.01)[..., None] * 0.7)
c = mix(c, rgb("e9bdb0"), step(-out, -0.09, -0.02)[..., None])
wall = step(-out, 0.0, 0.05)[..., None] * step(-y, 3.2, 3.5)[..., None]
c = mix(c, mix(rgb("cc7f78"), rgb("dd9c92"), noise(x * 12, y * 4, 6.5)[..., None]), wall)
c = mix(c, rgb("eab4aa"), wall * step(-np.abs(pipe - 0.0), -0.07, -0.02)[..., None])
alpha = np.clip(0.5 - flesh * D, 0, 1)
srgb = np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, 1) ** (1 / 2.4) - 0.055)
img = bpy.data.images.new("cut", x.shape[1], x.shape[0], alpha=True)
img.pixels.foreach_set(np.concatenate([srgb, alpha[..., None]], 2)[::-1].astype(np.float32).ravel())
img.filepath_raw, img.file_format = os.path.join(OUT, "cut.png"), "PNG"; img.save()

if CHECK:
    S = bpy.context.scene
    S.render.engine = "BLENDER_WORKBENCH"; S.display.shading.light = "STUDIO"; S.display.shading.color_type = "VERTEX"; S.display.shading.show_cavity = True; S.render.film_transparent = True
    S.render.resolution_x, S.render.resolution_y = 1000, 1000
    cam = bpy.data.objects.new("c", bpy.data.cameras.new("c")); S.collection.objects.link(cam); S.camera = cam; cam.data.type = "ORTHO"; cam.data.ortho_scale = 11
    cam.location = (1.7, -20, -1.8); cam.rotation_euler = (math.pi / 2, 0, 0)
    S.render.filepath = os.path.join(CHECK[0], "ivf.png"); bpy.ops.render.render(write_still=True)

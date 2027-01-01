# Shared by the models shaped from distances (make_ivf.py, make_diabetes.py): soft noise, joining, surfaces, painting.
# Lengths in centimetres: x to the right of the picture, y up, z to the front.
import bpy, os
import numpy as np
import openvdb as vdb
from pack import pack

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


def finish(made, file):  # write the parts to one small file
    for o in made:
        print("PART", o.name, len(o.data.vertices), len(o.data.polygons))
    bpy.ops.object.select_all(action="DESELECT")
    for o in made:
        o.select_set(True)
    bpy.ops.export_scene.gltf(filepath=file, export_format="GLB", use_selection=True, export_materials="NONE", export_texcoords=False, export_normals=True, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_yup=True, export_animations=False, export_skins=False)
    pack(file)
    print("MB", round(os.path.getsize(file) / 1e6, 2))


def picture(c, alpha, file):  # colours (rows from the top) to a .png
    srgb = np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, 1) ** (1 / 2.4) - 0.055)
    img = bpy.data.images.new("cut", c.shape[1], c.shape[0], alpha=True)
    img.pixels.foreach_set(np.concatenate([srgb, alpha[..., None]], 2)[::-1].astype(np.float32).ravel())
    img.filepath_raw, img.file_format = file, "PNG"; img.save()

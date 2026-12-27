# Builds the see-through body and its organs for the patient's report page: src/assets/models/body.glb.
# Run:  blender --background --python blender/make_body.py      (from the frontend folder)
# Stylised, not anatomically exact. App coordinates: x right of the screen (the patient's left), y up, z to the viewer.
import bpy, bmesh, math, os
from mathutils import Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "src", "assets", "models", "body.glb")


def v(p):
    return Vector((p[0], -p[2], p[1]))


def icosphere():
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=1)
    bm.verts.ensure_lookup_table()
    out = [v_.co.copy() for v_ in bm.verts], [[v_.index for v_ in f.verts] for f in bm.faces]
    bm.free()
    return out


SPHERE = icosphere()


def ball(parts, centre, radius, squash=(1, 1, 1)):
    # plain lists: adding thousands of spheres one by one to a bmesh is far too slow
    verts, faces = parts
    start, at = len(verts), v(centre)
    verts.extend(Vector((p.x * squash[0], p.y * squash[2], p.z * squash[1])) * radius + at for p in SPHERE[0])
    faces.extend([start + i for i in f] for f in SPHERE[1])


def tube(bm, points, squash=(1, 1, 1), step=0.45):
    """A soft limb or vessel: overlapping balls along (x, y, z, radius) points; the remesh joins them."""
    for a, b in zip(points, points[1:]):
        length = math.dist(a[:3], b[:3])
        count = max(2, int(length / (step * min(a[3], b[3]))) + 1)
        for i in range(count + 1):
            t = i / count
            ball(bm, [a[k] + (b[k] - a[k]) * t for k in range(3)], a[3] + (b[3] - a[3]) * t, squash)


def make(name, build, voxel=0.04, smooth=6, keep=0.3, bumps=0.0, bump_size=6.0):
    parts = ([], [])
    build(parts)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(parts[0], [], parts[1])
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    for kind, settings in (("REMESH", dict(mode="VOXEL", voxel_size=voxel)), ("SMOOTH", dict(factor=0.6, iterations=smooth)), ("DECIMATE", dict(ratio=keep))):
        mod = obj.modifiers.new(kind, kind)
        for key, value in settings.items():
            setattr(mod, key, value)
        bpy.ops.object.modifier_apply(modifier=mod.name)
    if bumps:
        obj.data.update()
        normals = [n.vector.copy() for n in obj.data.vertex_normals]
        for vert, n in zip(obj.data.vertices, normals):
            vert.co += n * bumps * noise.noise(vert.co * bump_size)
    for poly in obj.data.polygons:
        poly.use_smooth = True


def body(bm):
    ball(bm, (0, 4.3, 0), 0.62, (0.95, 1.15, 1))
    tube(bm, [(0, 3.75, 0, 0.3), (0, 3.2, 0, 0.3)])
    # trunk: wide chest, narrower waist, hips
    tube(bm, [(0, 2.75, 0, 0.85), (0, 2.1, 0, 0.95), (0, 0.9, 0, 0.78), (0, -0.2, 0, 0.9), (0, -0.7, 0, 0.82)], (1.3, 1, 0.68), 0.2)
    for s in (-1, 1):
        tube(bm, [(s * 0.55, 2.95, 0, 0.36), (s * 1.38, 2.62, 0, 0.36), (s * 1.66, 1.35, 0, 0.26), (s * 1.92, 0.15, 0.05, 0.2), (s * 2.05, -0.5, 0.1, 0.17), (s * 2.1, -0.85, 0.12, 0.14)])
        tube(bm, [(s * 0.55, -0.8, 0, 0.55), (s * 0.66, -2.6, 0, 0.36), (s * 0.7, -4.3, -0.03, 0.22), (s * 0.73, -4.85, 0.05, 0.17), (s * 0.78, -4.95, 0.42, 0.16)])


def heart(bm):
    ball(bm, (0.14, 2.02, 0.22), 0.3)
    ball(bm, (0.34, 2.02, 0.2), 0.27)
    tube(bm, [(0.2, 1.95, 0.22, 0.28), (0.42, 1.55, 0.3, 0.07)])
    tube(bm, [(0.2, 2.15, 0.18, 0.1), (0.14, 2.55, 0.14, 0.09), (-0.08, 2.62, 0.06, 0.08), (-0.14, 2.35, -0.05, 0.08)])


def lung(side):
    def build(bm):
        inner = 0.3 if side < 0 else 0.42  # the heart takes room on the patient's left
        tube(bm, [(side * 0.45, 2.75, -0.05, 0.18), (side * 0.62, 2.2, -0.05, 0.4), (side * max(inner, 0.66), 1.62, -0.05, 0.42)], (0.95, 1, 0.8), 0.2)
    return build


def windpipe(bm):
    tube(bm, [(0, 3.35, 0.05, 0.09), (0, 2.6, 0, 0.09), (-0.3, 2.3, -0.05, 0.06)])
    tube(bm, [(0, 2.6, 0, 0.08), (0.34, 2.3, -0.05, 0.06)])


def liver(bm):
    tube(bm, [(-0.72, 1.12, 0.05, 0.34), (-0.3, 1.2, 0.18, 0.3), (0.12, 1.3, 0.2, 0.17), (0.38, 1.36, 0.18, 0.08)], (1, 0.82, 0.9), 0.2)
    ball(bm, (-0.68, 0.96, 0.02), 0.27)


def stomach(bm):
    tube(bm, [(0.12, 1.55, -0.02, 0.07), (0.3, 1.25, 0.08, 0.12), (0.56, 1.14, 0.12, 0.27), (0.5, 0.82, 0.16, 0.22), (0.24, 0.68, 0.18, 0.13), (0.02, 0.72, 0.16, 0.08)])


def pancreas(bm):
    tube(bm, [(-0.28, 0.6, 0.02, 0.15), (0.05, 0.68, 0.0, 0.11), (0.4, 0.74, -0.08, 0.1), (0.66, 0.84, -0.16, 0.06)])


def kidney(side):
    def build(bm):
        y = 0.55 if side > 0 else 0.42
        tube(bm, [(side * 0.54, y + 0.24, -0.3, 0.15), (side * 0.65, y, -0.3, 0.17), (side * 0.54, y - 0.24, -0.3, 0.15)], (0.95, 1, 0.75))
        tube(bm, [(side * 0.5, y - 0.02, -0.28, 0.05), (side * 0.3, y - 0.3, -0.2, 0.035), (side * 0.1, -0.68, 0.05, 0.035)])
    return build


def gut(bm):
    # the large bowel as a frame, the small bowel coiled inside it
    tube(bm, [(-0.62, -0.5, 0.05, 0.13), (-0.66, 0.3, 0.08, 0.13), (0, 0.38, 0.22, 0.12), (0.66, 0.3, 0.05, 0.12), (0.62, -0.35, 0.05, 0.12), (0.15, -0.55, 0.1, 0.1)])
    path = [(0.4 * math.sin(i * 1.35) * (1 - 0.15 * (i % 2)), 0.16 - i * 0.043, 0.13 + 0.08 * math.cos(i * 2.3), 0.085) for i in range(14)]
    tube(bm, path, step=0.25)


def bladder(bm):
    ball(bm, (0, -0.78, 0.16), 0.24, (1.1, 0.9, 0.9))


def thyroid(bm):
    for s in (-1, 1):
        tube(bm, [(s * 0.1, 3.3, 0.17, 0.05), (s * 0.17, 3.15, 0.18, 0.085), (s * 0.1, 3.0, 0.19, 0.055)])
    tube(bm, [(-0.12, 3.1, 0.2, 0.035), (0.12, 3.1, 0.2, 0.035)])


def vessels(bm):
    tube(bm, [(0.14, 2.35, -0.08, 0.075), (0.05, 1.4, -0.18, 0.07), (0, -0.25, -0.12, 0.055)])
    tube(bm, [(0, 2.45, 0, 0.06), (0, 3.6, -0.08, 0.035), (0, 4.1, -0.05, 0.03)])
    for s in (-1, 1):
        tube(bm, [(0, 2.55, -0.02, 0.05), (s * 0.7, 2.78, -0.02, 0.042), (s * 1.38, 2.5, 0, 0.038), (s * 1.66, 1.35, 0.02, 0.03), (s * 2.02, -0.4, 0.1, 0.022)])
        tube(bm, [(0, -0.25, -0.12, 0.055), (s * 0.5, -0.9, 0.05, 0.048), (s * 0.66, -2.6, 0.02, 0.036), (s * 0.72, -4.6, 0, 0.022)])


bpy.ops.wm.read_factory_settings(use_empty=True)
make("body", body, voxel=0.07, smooth=12, keep=0.22)
make("heart", heart, voxel=0.028, smooth=5)
make("lungL", lung(1), voxel=0.035, bumps=0.012, bump_size=9)
make("lungR", lung(-1), voxel=0.035, bumps=0.012, bump_size=9)
make("windpipe", windpipe, voxel=0.025, smooth=3)
make("liver", liver, voxel=0.03, smooth=9)
make("stomach", stomach, voxel=0.03)
make("pancreas", pancreas, voxel=0.022, smooth=3, keep=0.35, bumps=0.028, bump_size=14)
make("kidneyL", kidney(1), voxel=0.022, smooth=4)
make("kidneyR", kidney(-1), voxel=0.022, smooth=4)
make("gut", gut, voxel=0.028, smooth=4, keep=0.25)
make("bladder", bladder, voxel=0.025)
make("thyroid", thyroid, voxel=0.015, smooth=3)
make("vessels", vessels, voxel=0.018, smooth=2, keep=0.2)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_materials="NONE", export_texcoords=False)
print("WROTE", OUT, os.path.getsize(OUT), "bytes")

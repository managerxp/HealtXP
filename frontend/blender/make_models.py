# Builds the dental 3D models with Blender and writes src/assets/models/dental.glb.
# Run:  blender --background --python blender/make_models.py      (from the frontend folder)
# Coordinates below are the app's (x right, y up, z towards the viewer); Blender is z-up, so v() swaps them.
# Each part is a flat cut face (the outline) with a rounded body behind it, so the cut-away stays readable.
import bpy, bmesh, math, os
from mathutils import Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "src", "assets", "models", "dental.glb")


def v(x, y, z):
    return Vector((x, -z, y))


def quad(p, c, q, steps=14):
    return [tuple((1 - t) ** 2 * p[i] + 2 * (1 - t) * t * c[i] + t * t * q[i] for i in range(2)) for t in (k / steps for k in range(1, steps + 1))]


def outline(points):
    pts = [tuple(points[0])]
    for p in points[1:]:
        pts += quad(pts[-1], p[:2], p[2:]) if len(p) == 4 else [tuple(p)]
    if math.dist(pts[0], pts[-1]) < 1e-4:
        pts.pop()
    return pts


def edge_distance(x, y, pts):
    best = 1e9
    for i, a in enumerate(pts):
        b = pts[(i + 1) % len(pts)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        length = dx * dx + dy * dy or 1e-9
        t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / length))
        best = min(best, math.hypot(x - a[0] - t * dx, y - a[1] - t * dy))
    return best


def mix(a, b, t):
    t = max(0, min(1, t))
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def rgb(h):
    # vertex colours are stored linear
    return tuple((int(h[i:i + 2], 16) / 255) ** 2.2 for i in (1, 3, 5))


def bump(value, at, width):
    return math.exp(-(((value - at) / width) ** 2))


def finish(name, obj, colour):
    mesh = obj.data
    attr = mesh.color_attributes.new("Color", "FLOAT_COLOR", "POINT")
    for i, vert in enumerate(mesh.vertices):
        co = vert.co
        attr.data[i].color = (*colour(co.x, co.z, -co.y), 1)
    for poly in mesh.polygons:
        poly.use_smooth = True
    obj.name = mesh.name = name


def apply(obj, kind, **settings):
    mod = obj.modifiers.new(kind, kind)
    for key, value in settings.items():
        setattr(mod, key, value)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def relief(name, points, front, depth, colour, edge=0.45, voxel=0.04, shape=None, grain=0.0, grain_size=9.0, face=None, keep=0.35, floor=0.12):
    """Extrude the outline backwards, remesh it, then round the back like a half solid."""
    pts = outline(points)
    bm = bmesh.new()
    front_face = bm.faces.new([bm.verts.new(v(x, y, front)) for x, y in pts])
    out = bmesh.ops.extrude_face_region(bm, geom=[front_face])
    bmesh.ops.translate(bm, verts=[e for e in out["geom"] if isinstance(e, bmesh.types.BMVert)], vec=v(0, 0, -1))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    apply(obj, "REMESH", mode="VOXEL", voxel_size=voxel)
    for vert in obj.data.vertices:
        x, y, z = vert.co.x, vert.co.z, -vert.co.y
        t = max(0, min(1, front - z))  # 0 on the cut face, 1 at the very back
        d = min(1, edge_distance(x, y, pts) / edge)
        full = depth * (floor + (1 - floor) * math.sqrt(max(0, 1 - (1 - d) ** 2)))
        if shape:
            full *= shape(x, y, t)
        new_z = front - t * full
        if grain and t > 0.04:
            new_z += grain * noise.noise(Vector((x * grain_size, y * grain_size, t * 4)))
        if face and t < 0.02:
            new_z -= face(x, y)
        vert.co.y = -new_z
    apply(obj, "SMOOTH", factor=0.5, iterations=2)
    apply(obj, "DECIMATE", ratio=keep)
    finish(name, obj, colour)
    return obj


ENAMEL = [[-0.86, -0.05], [-1.16, 0.5, -1.02, 1.05], [-0.95, 1.62, -0.55, 1.55], [-0.2, 1.45, 0, 1.22], [0.2, 1.45, 0.55, 1.55], [0.95, 1.62, 1.02, 1.05], [1.16, 0.5, 0.86, -0.05]]
DENTIN = [[-0.78, 0], [-0.82, 0.55, -0.62, 0.95], [-0.45, 1.2, -0.3, 1.05], [0, 0.82, 0.3, 1.05], [0.45, 1.2, 0.62, 0.95], [0.82, 0.55, 0.78, 0], [0.9, -1.2, 0.68, -2.8], [0.56, -3.15, 0.38, -2.8], [0.18, -1.7, 0.16, -1.25], [0, -0.62, -0.16, -1.25], [-0.18, -1.7, -0.38, -2.8], [-0.56, -3.15, -0.68, -2.8], [-0.9, -1.2, -0.78, 0]]
CAP = [[-0.95, -0.12], [-1.3, 0.55, -1.14, 1.12], [-1.05, 1.82, -0.56, 1.74], [-0.2, 1.62, 0, 1.4], [0.2, 1.62, 0.56, 1.74], [1.05, 1.82, 1.14, 1.12], [1.3, 0.55, 0.95, -0.12]]


def crown_shape(x, y, t):
    # cusps stand out near the biting end, grooves run between them, and the neck draws in
    high = max(0, min(1, (y - 0.6) / 0.7))
    cusps = bump(x, -0.55, 0.3) + bump(x, 0.55, 0.3)
    groove = bump(x, 0, 0.09) + 0.6 * bump(y, 0.75, 0.07) * bump(abs(x), 0.55, 0.25)
    return 1 + high * (0.22 * cusps - 0.2 * groove) - 0.18 * bump(y, 0, 0.3)


def enamel_colour(x, y, z):
    base = mix(rgb("#e6d3ad"), rgb("#f6f1e4"), (y + 0.05) / 0.9)
    base = mix(base, rgb("#e3eaee"), (y - 1.2) * 2.5)
    base = mix(base, rgb("#cbb583"), 0.7 * bump(x, 0, 0.06) * bump(y, 1.25, 0.2))
    return mix(base, rgb("#efe6cf"), 0.5 + 0.5 * noise.noise(Vector((x * 5, y * 9, z * 5))))


def dentin_colour(x, y, z):
    base = mix(rgb("#d8b775"), rgb("#ead3a0"), (y + 2.8) / 3.8)
    return mix(base, rgb("#c9a566"), 0.35 * max(0, noise.noise(Vector((x * 26, y * 3, z * 9)))))


def gum_colour(x, y, z):
    base = mix(rgb("#b9505f"), rgb("#e0828a"), (y + 0.55) / 0.6)
    base = mix(base, rgb("#efaaa6"), (y - 0.02) * 6)
    return mix(base, rgb("#c65f6b"), max(0, noise.noise(Vector((x * 11, y * 11, z * 11)))) * 1.2)


def pore(x, y):
    # spongy bone: rounded holes of different sizes, deeper away from the hard outer layer
    inner = max(0, min(1, (3.85 - abs(x)) * 2)) * max(0, min(1, (y + 3.85) * 2)) * max(0, min(1, (-0.62 - y) * 3))
    d = noise.voronoi(Vector((x * 4.3, y * 4.3, 0.3)))[0]
    return inner * 0.16 * max(0, 1 - (d[0] / 0.55) ** 2) if d[1] - d[0] > 0.04 else 0


def bone_colour(x, y, z):
    base = mix(rgb("#e9d6b0"), rgb("#f4e7c9"), 0.5 + noise.noise(Vector((x * 3, y * 3, z * 3))))
    return mix(base, rgb("#8d5a3b"), max(0, -z) * 7)  # dark inside the holes


def implant():
    """A tapered screw with a true helical thread."""
    around, high = 96, 220
    bm = bmesh.new()
    rings = []
    for i in range(high + 1):
        y = -2.38 + 2.38 * i / high
        taper = 0.74 + 0.26 * min(1, (y + 2.38) / 1.4)
        ring = []
        for j in range(around):
            a = 2 * math.pi * j / around
            phase = ((y / 0.17) - a / (2 * math.pi)) % 1
            tooth = max(0, 1 - abs(phase - 0.5) * 3.2)
            r = (0.3 + 0.12 * tooth) * taper
            if y > -0.3:
                r = 0.37
            if y > -0.03:
                r = 0.36 - (y + 0.03) * 2
            if y < -2.3:
                r *= max(0.35, (y + 2.38) / 0.08)
            if y < -1.7 and abs(math.sin(a * 1.5)) < 0.16:
                r *= 0.8  # the cutting flutes at the tip
            ring.append(bm.verts.new(v(r * math.cos(a), y, r * math.sin(a))))
        rings.append(ring)
    for i in range(high):
        for j in range(around):
            bm.faces.new((rings[i][j], rings[i][(j + 1) % around], rings[i + 1][(j + 1) % around], rings[i + 1][j]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("implant")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("implant", mesh)
    bpy.context.collection.objects.link(obj)
    apply(obj, "DECIMATE", ratio=0.45)
    finish("implant", obj, lambda x, y, z: rgb("#c3cbd4") if y > -0.3 else mix(rgb("#8f99a5"), rgb("#aeb7c1"), noise.noise(Vector((x * 40, y * 40, z * 40))) + 0.5))


bpy.ops.wm.read_factory_settings(use_empty=True)

relief("enamel", ENAMEL, 0.1, 1.2, enamel_colour, edge=0.6, shape=crown_shape, keep=0.45)
relief("dentin", DENTIN, 0.16, 0.95, dentin_colour, edge=0.4, voxel=0.035)
relief("cap", CAP, 0.55, 1.75, enamel_colour, edge=0.65, shape=crown_shape, keep=0.45)
relief("bone", [[-4.1, -4.1], [4.1, -4.1], [4.1, -0.35], [2.6, -0.2, 1.3, -0.3], [0, -0.42, -1.3, -0.3], [-2.6, -0.2, -4.1, -0.35]], 0, 1.9, bone_colour,
       edge=0.3, voxel=0.045, grain=0.05, grain_size=4, face=pore, keep=0.3)

gum = dict(colour=gum_colour, edge=0.18, voxel=0.035, grain=0.022, grain_size=13, floor=0.5)
for s, side in ((-1, "L"), (1, "R")):
    relief("gumSide" + side, [[s * 1.45, -0.34], [s * 1.62, 0.16, s * 1.85, 0.04], [s * 2.55, -0.14, s * 3.25, 0.04], [s * 3.55, 0.2, s * 4.05, 0.02], [s * 4.05, -0.5], [s * 2.6, -0.38, s * 1.45, -0.55]], 0.3, 2.1, **gum)
    # one unbroken gum for a full jaw: low in front of each tooth, rising between them
    relief("gumFull" + side, [[s * 0.9, -0.3], [s * 0.98, 0.0, s * 1.14, 0.04], [s * 1.3, 0.3, s * 1.46, 0.08], [s * 1.6, 0.0, s * 1.8, -0.1], [s * 2.55, -0.32, s * 3.3, -0.08], [s * 3.6, 0.18, s * 4.05, 0.04], [s * 4.05, -0.55], [s * 0.9, -0.55]], 0.3, 2.1, **gum)
    # the flap is drawn around its hinge, which the app places at (s * 1.45, -0.4)
    relief("flap" + side, [[0, 0.06], [-s * 0.6, 0.24, -s * 1.43, 0.14], [-s * 1.43, -0.14], [-s * 0.7, -0.08, 0, -0.14]], 0.3, 1.9, **gum)

implant()

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_materials="NONE", export_texcoords=False, export_vertex_color="ACTIVE", export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True)
print("WROTE", OUT, os.path.getsize(OUT), "bytes,", sum(len(o.data.vertices) for o in bpy.data.objects), "points")

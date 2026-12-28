# Soft organic shapes for the model scripts: overlapping balls, remeshed and smoothed.
# App coordinates: x right, y up, z to the viewer.
import bpy, bmesh, math
from mathutils import Vector, noise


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


def make(name, build, voxel=0.04, smooth=6, keep=0.3, bumps=0.0, bump_size=6.0, creases=(), dents=()):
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
    if creases or dents:
        obj.data.update()
        normals = [n.vector.copy() for n in obj.data.vertex_normals]
        for vert, n in zip(obj.data.vertices, normals):
            sink = 0.0
            for point, across, width, depth in creases:  # a groove where a plane cuts the surface
                off = abs((vert.co - v(point)).dot(v(across).normalized()))
                if off < width:
                    sink = max(sink, depth * (1 - (off / width) ** 2))
            for point, radius, depth in dents:  # a round hollow
                off = (vert.co - v(point)).length
                if off < radius:
                    sink = max(sink, depth * (1 - (off / radius) ** 2))
            vert.co -= n * sink
    if bumps:
        obj.data.update()
        normals = [n.vector.copy() for n in obj.data.vertex_normals]
        for vert, n in zip(obj.data.vertices, normals):
            vert.co += n * bumps * noise.noise(vert.co * bump_size)
    for poly in obj.data.polygons:
        poly.use_smooth = True

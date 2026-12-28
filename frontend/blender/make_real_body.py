# Body model from the HuBMAP Human Reference Atlas (CC BY 4.0, credit HuBMAP).
# blender --background --python blender/make_real_body.py -- <downloaded folder> <out.glb> female|male <partof_BP3D_4.0_obj_99.zip>
# The male body has its own outline, bladder, prostate and hips; the other organs are the female ones.
# The atlas has no stomach or gallbladder: those come from BodyParts3D, (c) The Database Center for Life Science, CC BY 4.0.
# Neither has a thyroid gland, so that one is taken from the drawn body.glb.
import bpy, os, re, sys, zipfile
from mathutils import Vector

SRC, OUT, SEX, BP3D = sys.argv[sys.argv.index("--") + 1:]
MALE = SEX == "male"
SHIFT = (0, 0.055, -0.018)  # moves the male parts on to the female organs (lined up by the hips and bladder)
DRAWN = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "assets", "models", "body.glb")
SCALE, BACK, UP = 6.1, -0.45, -0.82  # atlas metres to the app's body units


def load(path, keep=lambda name: True):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    meshes = [o for o in new if o.type == "MESH" and keep(o.name)]
    for o in meshes:  # bake where the file puts each part into its points
        world = o.matrix_world.copy()
        o.data = o.data.copy()
        o.parent = None
        o.data.transform(world)
        o.matrix_world.identity()
    for o in new:
        if o not in meshes:
            bpy.data.objects.remove(o)
    return meshes


def part(name, meshes, tris, place=True, shift=(0, 0, 0)):
    assert meshes, name
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = o.data.name = name
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=1e-5)
    bpy.ops.object.mode_set(mode="OBJECT")
    have = sum(len(p.vertices) - 2 for p in o.data.polygons)
    if have > tris:
        mod = o.modifiers.new("shrink", "DECIMATE")
        mod.ratio = tris / have
        bpy.ops.object.modifier_apply(modifier=mod.name)
    o.data.materials.clear()
    for v in o.data.vertices:
        v.co = [a + b for a, b in zip(v.co, shift)]
    if place:
        for v in o.data.vertices:
            v.co = (v.co.x * SCALE, v.co.y * SCALE + BACK, v.co.z * SCALE + UP)
    bpy.ops.object.shade_smooth()
    return o


bpy.ops.wm.read_factory_settings(use_empty=True)
atlas = lambda n, keep=lambda name: True: load(os.path.join(SRC, n + ".glb"), keep)
part("body", atlas("skin-" + SEX), 30000, shift=SHIFT if MALE else (0, 0, 0))
part("heart", atlas("heart-female"), 14000)
for name, side in (("lungL", "left|lingula|_L_lung|hilum.*_L$"), ("lungR", "right|_R_lung|hilum.*_R$")):  # the lobes, without the airways inside
    part(name, atlas("lung-female", lambda n: bool(re.search(side, n)) and not re.search("bronchus|bronchi(_|$)|bronchial|cartilage", n)), 16000)
part("windpipe", atlas("trachea-female") + atlas("main-bronchus-female"), 9000)
part("liver", atlas("liver-female"), 12000)
part("spleen", atlas("spleen-female"), 4000)
part("pancreas", atlas("pancreas-female"), 6000)
part("kidneyL", atlas("kidney-female-left", lambda n: "capsule" in n or "hilum" in n), 6000)
part("kidneyR", atlas("kidney-female-right", lambda n: "capsule" in n or "hilum" in n), 6000)
part("colon", atlas("large-intestine-female"), 12000)
part("gut", atlas("small-intestine-female"), 18000)
own = SHIFT if MALE else (0, 0, 0)
part("bladder", atlas("urinary-bladder-" + SEX), 5000, shift=own)
if MALE:
    part("prostate", atlas("prostate-male"), 5000, shift=own)
part("bones", atlas("pelvis-" + SEX, lambda n: "spongy" not in n), 14000, shift=own)
vein = lambda n: bool(re.search("vein|vena|venous|sinus", n, re.I))
part("vessels", atlas("blood-vasculature-female", lambda n: not vein(n)), 34000)
part("veins", atlas("blood-vasculature-female", vein), 30000)
part("brain", atlas("brain-female"), 16000, shift=(0, 0, 0.028) if MALE else (0, 0, 0))  # his head sits a little higher
part("thyroid", load(DRAWN, lambda n: n == "thyroid"), 6000, place=False)


def bp3d(file):  # one BodyParts3D part, in its own millimetres
    pts, faces = [], []
    with zipfile.ZipFile(BP3D) as z:
        for line in z.read(f"partof_BP3D_4.0_obj_99/{file}.obj").decode("utf-8", "replace").splitlines():
            if line.startswith("v "):
                pts.append(Vector(map(float, line.split()[1:4])))
            elif line.startswith("f "):
                faces.append([int(w.split("/")[0]) - 1 for w in line.split()[1:]])
    return pts, faces


middle = lambda pts: Vector([(min(p[i] for p in pts) + max(p[i] for p in pts)) / 2 for i in range(3)])
# line the two sets up by the parts they share: pancreas and both kidneys. 0.007 matches their sizes.
BP_SCALE = 0.007
shared = [("pancreas", "FJ1895"), ("kidneyL", "FJ3145"), ("kidneyR", "FJ3147")]
offset = sum((middle([v.co for v in bpy.data.objects[n].data.vertices]) - middle(bp3d(f)[0]) * BP_SCALE for n, f in shared), Vector()) / len(shared)
for name, file, tris in (("stomach", "FJ2564", 7000), ("gallbladder", "FJ2817", 2500)):
    pts, faces = bp3d(file)
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([p * BP_SCALE + offset for p in pts], [], faces)
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    part(name, [o], tris, place=False)
for v in bpy.data.objects["thyroid"].data.vertices:
    v.co.z -= 0.22  # round the windpipe, not above it
bpy.ops.export_scene.gltf(filepath=OUT, export_materials="NONE")
print("WROTE", OUT, os.path.getsize(OUT), "tris", sum(len(p.vertices) - 2 for o in bpy.data.objects for p in o.data.polygons))
for o in bpy.data.objects:
    xs = [[v.co[i] for v in o.data.vertices] for i in range(3)]
    print("PART", o.name, [round(min(a), 2) for a in xs], [round(max(a), 2) for a in xs])

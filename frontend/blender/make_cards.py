# The home page's speciality pictures, rendered from the same 3D models the app's screens use.
# Run from the frontend folder:  blender --background --python blender/make_cards.py
# Anatomy: HuBMAP Human Reference Atlas and BodyParts3D, both CC BY 4.0 (credited under the pictures).
import bpy, math, os, sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.join(HERE, "..", "src", "assets", "models")
OUT = os.environ.get("CARDS_OUT", os.path.join(HERE, "..", "src", "assets", "specialities"))
os.makedirs(OUT, exist_ok=True)


def linear(c):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def mat(h, rough=0.45, alpha=1.0, emit=0.0):
    m = bpy.data.materials.new(h)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    c = (*linear(tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))), 1)
    b.inputs["Base Color"].default_value = c
    b.inputs["Roughness"].default_value = rough
    b.inputs["Alpha"].default_value = alpha
    if emit:
        b.inputs["Emission Color"].default_value = c
        b.inputs["Emission Strength"].default_value = emit
    return m


# picture: (model file, {part: colour or (colour, how solid)}, turn in degrees). Parts not named are left out.
CARDS = {
    "dental": ("dental.glb", {"enamel": "f4efe2", "dentin": "e3cf9f", "bone": ("d8c3a0", 0.45), "gumSideL": "e2707c", "gumSideR": "e2707c"}, 0),
    "eye": ("eye.glb", {"sclera": "eef0f4", "choroid": "b8505a", "retina": "f0a36b", "ciliary": "8c5a4a", "iris": "3f8f86", "lens": ("bfe6ff", 0.7), "cornea": ("bfe6ff", 0.3)}, 0),
    "gynaecology": ("womb.glb", {"womb": "e2757f", "tubes": "f0a0a8", "ovaries": "f2cf9a"}, 0),
    "pregnancy": ("baby.glb", {"w34": "eeb193"}, 0),
    "body": ("body-male.glb", {"body": ("9fc4ff", 0.14), "lungL": "e89aa4", "lungR": "e89aa4", "heart": "d0454f", "liver": "9c4a3c", "stomach": "e7a96b",
                               "gut": "e8b48f", "colon": "c98a6a", "kidneyL": "a8504a", "kidneyR": "a8504a", "brain": "d9a3b5", "windpipe": "cfe3ee", "bladder": "d9c06a"}, 0),
}

for name, (file, parts, turn) in CARDS.items():
    if "--" in sys.argv and name not in sys.argv:  # "-- eye" makes that picture only
        continue
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, file))
    shown = []
    for ob in list(scene.objects):
        if ob.type != "MESH":
            continue
        key = ob.name.split(".")[0]
        if key not in parts:
            ob.hide_render = True
            continue
        spec = parts[key]
        colour, alpha = spec if isinstance(spec, tuple) else (spec, 1.0)
        ob.data.materials.clear()
        ob.data.materials.append(mat(colour, alpha=alpha))
        for p in ob.data.polygons:
            p.use_smooth = True
        shown.append(ob)
        if name == "pregnancy":  # the baby is coarse enough to show its facets close up
            # joined into one fine skin, then the flat faces of the head and back rubbed away; hands and feet only lightly
            bpy.context.view_layer.objects.active = ob
            skin = ob.modifiers.new("skin", "REMESH")
            skin.mode, skin.voxel_size, skin.use_smooth_shade = "VOXEL", max(ob.dimensions) / 190, True
            bpy.ops.object.modifier_apply(modifier="skin")
            zs = [(ob.matrix_world @ v.co).z for v in ob.data.vertices]
            low, tall = min(zs), max(zs) - min(zs)
            head = ob.vertex_groups.new(name="head")
            for v, z in zip(ob.data.vertices, zs):
                head.add([v.index], min(1, max(0, ((z - low) / tall - 0.58) / 0.08)), "REPLACE")
            for group, times in (("head", 70), ("", 7)):
                soft = ob.modifiers.new("soft", "SMOOTH")
                soft.factor, soft.iterations, soft.vertex_group = 0.5, times, group
    bpy.context.view_layer.update()
    pts = [ob.matrix_world @ Vector(c) for ob in shown for c in ob.bound_box]
    low = Vector(min(p[i] for p in pts) for i in range(3))
    high = Vector(max(p[i] for p in pts) for i in range(3))
    mid, size = (low + high) / 2, high - low
    reach = max(size.x, size.z) or 1
    world = bpy.data.worlds.new("w")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (*linear((0.066, 0.082, 0.16)), 1)
    for loc, energy, colour in (((-1.2, -1.6, 1.3), 38, (1.0, 0.93, 0.86)), ((1.6, -0.9, 0.2), 14, (0.7, 0.8, 1.0)), ((0.6, 1.4, 1.2), 45, (0.55, 0.6, 1.0))):
        light = bpy.data.lights.new("l", "AREA")
        light.energy, light.color, light.size = energy * reach * reach, colour, reach
        ob = bpy.data.objects.new("l", light)
        scene.collection.objects.link(ob)
        ob.location = mid + Vector(loc) * reach
        ob.rotation_euler = (mid - ob.location).to_track_quat("-Z", "Y").to_euler()
    cam = bpy.data.cameras.new("c")
    co = bpy.data.objects.new("c", cam)
    scene.collection.objects.link(co)
    scene.camera = co
    cam.type, cam.ortho_scale = "ORTHO", reach * 1.18
    way = Vector((math.sin(math.radians(turn)), -math.cos(math.radians(turn)), 0.12)).normalized()
    co.location = mid + way * reach * 4
    co.rotation_euler = (-way).to_track_quat("-Z", "Y").to_euler()
    scene.render.engine = "CYCLES"
    scene.cycles.samples, scene.cycles.use_denoising = 48, True
    scene.render.resolution_x = scene.render.resolution_y = 640
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.quality = 84
    scene.view_settings.view_transform = "Standard"
    scene.render.filepath = os.path.join(OUT, name + ".webp")
    bpy.ops.render.render(write_still=True)
    print("card", name, len(shown), [round(v, 2) for v in size])

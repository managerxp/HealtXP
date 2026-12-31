# The home page's opening shot: the hospital at night across water,
# and a camera that flies in as the visitor scrolls. Low light, shallow focus.
# Run from the frontend folder:
#   blender --background --python blender/make_hero.py              (all frames, both shapes)
#   blender --background --python blender/make_hero.py -- test      (first, middle and last frame, small)
import bpy, math, os, random, sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "src", "assets", "hero")
TEST = "test" in sys.argv
if TEST:
    OUT = os.environ.get("HERO_TEST_OUT", os.path.join(HERE, "hero-test"))

# the same hospital as the pricing picture: take the scene from make_tower.py, without its camera and renders
exec(open(os.path.join(HERE, "make_tower.py"), encoding="utf-8").read().split("# ---- camera")[0]
     .replace('OUT = os.path.join(', 'TOWER_OUT = os.path.join(').replace("os.makedirs(OUT", "os.makedirs(TOWER_OUT"))
os.makedirs(OUT, exist_ok=True)
layers = bpy.context.view_layer.layer_collection.children
layers["unlit"].exclude = True

# ---- night: the sky almost black, the hospital the brightest thing ----
for el, (pos, c) in zip(ramp.color_ramp.elements, [(0.0, (0.42, 0.23, 0.20)), (0.02, (0.24, 0.20, 0.27)), (0.055, (0.11, 0.15, 0.27)),
                                                   (0.11, (0.055, 0.09, 0.19)), (0.2, (0.028, 0.048, 0.11)), (0.40, (0.012, 0.02, 0.05))]):
    el.position, el.color = pos, (*linear(c), 1)
so.data.energy, so.data.color = 0.22, (0.45, 0.6, 1.0)
for name, loc, energy, color, size in (("rim", (19, -6, 24), 900, (0.45, 0.62, 1.0), 6), ("door", (0, -4.5, 2.4), 260, (1.0, 0.72, 0.42), 5)):
    light = bpy.data.lights.new(name, "AREA")
    light.energy, light.color, light.size = energy, color, size
    ob = bpy.data.objects.new(name, light)
    scene.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = (Vector((0, 2, 9)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

# ---- water in front of the quay ----
water = material("water", (0.015, 0.025, 0.045), 0.07)
nt2 = water.node_tree
noise = nt2.nodes.new("ShaderNodeTexNoise")
noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value = 1.0, 2.0
where = nt2.nodes.new("ShaderNodeNewGeometry")
stretch = nt2.nodes.new("ShaderNodeVectorMath")
stretch.operation, stretch.inputs[1].default_value = "MULTIPLY", (0.35, 1.3, 1)
bump = nt2.nodes.new("ShaderNodeBump")
bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.16, 0.5
nt2.links.new(where.outputs["Position"], stretch.inputs[0])
nt2.links.new(stretch.outputs[0], noise.inputs["Vector"])
nt2.links.new(noise.outputs["Fac"], bump.inputs["Height"])
nt2.links.new(bump.outputs["Normal"], nt2.nodes["Principled BSDF"].inputs["Normal"])
mesh("water", [(-150, -200, -1.0), (150, -200, -1.0), (150, -4.6, -1.0), (-150, -4.6, -1.0)], [(0, 1, 2, 3)], water)

# ---- things close to the lens, to be out of focus ----
random.seed(3)
for x, y, z in [(random.uniform(-16, 18), random.uniform(-80, -62), random.uniform(-0.7, 0.5)) for _ in range(16)]:
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.07, location=(x, y, z))
    bpy.context.object.data.materials.append(lamp)


def ease(t):
    return t * t * (3 - 2 * t)


def path(points, t):
    """through the first, middle and last point, slowing at each end"""
    a, b, c = (Vector(p) for p in points)
    s = ease(t)
    return a * (1 - s) ** 2 + (b * 2 - (a + c) / 2) * 2 * s * (1 - s) + c * s * s


# camera position, what it looks at, what is sharp: at the start, half way and the end
SHOTS = {
    "wide": dict(size=(1600, 900), lens=55, frames=48,
                 eye=[(10, -104, 3.2), (7, -74, 8), (3, -55, 19)], aim=[(-8.5, 0, 9.5), (-4.5, 0, 12), (-2, 0, 19)]),
    "tall": dict(size=(720, 1280), lens=50, frames=32,
                 eye=[(5, -112, 3.2), (3.5, -86, 8), (1.5, -68, 18)], aim=[(0, 0, 14), (0, 0, 13.5), (0, 0, 18)]),
}

cam = bpy.data.cameras.new("hero")
co = bpy.data.objects.new("hero", cam)
scene.collection.objects.link(co)
scene.camera = co
cam.dof.use_dof = True
cam.dof.aperture_blades = 7
scene.cycles.samples = 24 if TEST else 40
scene.cycles.adaptive_threshold = 0.03
scene.render.use_persistent_data = True
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.quality = 72

prefs = bpy.context.preferences.addons["cycles"].preferences
for kind in ("OPTIX", "CUDA"):
    try:
        prefs.compute_device_type = kind
        prefs.get_devices()
        if any(d.type == kind for d in prefs.devices):
            for d in prefs.devices:
                d.use = d.type == kind
            scene.cycles.device = "GPU"
            break
    except TypeError:
        pass

for name, shot in SHOTS.items():
    scene.render.resolution_x, scene.render.resolution_y = shot["size"]
    scene.render.resolution_percentage = 50 if TEST else 100
    cam.lens, cam.sensor_width, cam.sensor_fit = shot["lens"], 36, "AUTO"
    n = shot["frames"]
    for i in ([0, n // 2, n - 1] if TEST else range(n)):
        t = i / (n - 1)
        eye, aim = path(shot["eye"], t), path(shot["aim"], t)
        co.location = eye
        co.rotation_euler = (aim - eye).to_track_quat("-Z", "Y").to_euler()
        focus = Vector((1, 0, 4 + 13 * t))  # sharp on the hospital; the lights near the lens stay soft
        cam.dof.focus_distance = (focus - eye).length
        cam.dof.aperture_fstop = 0.1
        scene.render.filepath = os.path.join(OUT, f"{name}-{i:02d}.webp")
        bpy.ops.render.render(write_still=True)
print("hero rendered", scene.cycles.device)

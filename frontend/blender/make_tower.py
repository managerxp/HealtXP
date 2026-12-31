# Renders the hospital at dusk for the website: once with every window dark, once with every window lit,
# and writes where each window is, so the page can light them one by one.
# Run:  blender --background --python blender/make_tower.py      (from the frontend folder)
import bpy, json, math, os, random
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "assets", "tower")
os.makedirs(OUT, exist_ok=True)
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

COLS, FLOORS, BAY, STOREY, GROUND = 10, 10, 1.5, 1.85, 3.2
HALF = COLS * BAY / 2 + 0.45
TOP = GROUND + FLOORS * STOREY + 0.25


def linear(c):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def material(name, color, rough=0.7, emit=0.0, metal=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    rgb = (*linear(color), 1)
    b.inputs["Base Color"].default_value = (0, 0, 0, 1) if emit else rgb
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if emit:
        b.inputs["Emission Color"].default_value = rgb
        b.inputs["Emission Strength"].default_value = emit
        b.inputs["Specular IOR Level"].default_value = 0
    return m


stone = material("stone", (0.47, 0.50, 0.55), 0.8)
stone2 = material("stone2", (0.60, 0.63, 0.68), 0.75)
frame = material("frame", (0.20, 0.21, 0.23), 0.4, metal=0.6)
glass = material("glass", (0.07, 0.10, 0.15), 0.06, metal=0.7)
roofm = material("roof", (0.10, 0.11, 0.12), 0.6)
dark = material("dark", (0.05, 0.05, 0.06), 0.9)
white = material("white", (0.9, 0.91, 0.92), 0.35)
red = material("red", (0.9, 0.12, 0.1), 0.3, emit=2.2)
blue = material("blue", (0.15, 0.4, 1.0), 0.3, emit=2.6)
lamp = material("lamp", (1.0, 0.82, 0.5), emit=9)
lobby = material("lobby", (1.0, 0.82, 0.55), emit=0.9)
signwhite = material("signwhite", (0.85, 0.93, 1.0), emit=1.3)
rooms = [material(f"room{i}", c, emit=e) for i, (c, e) in enumerate([
    ((1.0, 0.76, 0.40), 0.95), ((1.0, 0.82, 0.50), 1.0), ((1.0, 0.70, 0.34), 0.85),
    ((0.96, 0.88, 0.66), 0.9), ((0.80, 0.88, 0.90), 0.8)])]
tube = material("tube", (1.0, 0.95, 0.80), emit=2.4)
shade = material("shade", (0.42, 0.28, 0.16), emit=0.45)
figure = material("figure", (0.16, 0.10, 0.07), emit=0.35)


def mesh(name, verts, faces, mat, col=None):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    (col or scene.collection).objects.link(ob)
    return ob


def box(x, y, z, w, d, h, mat, col=None):
    """centre x, y; bottom z"""
    v = [(x + sx * w / 2, y + sy * d / 2, z + sz * h) for sz in (0, 1) for sy in (-1, 1) for sx in (-1, 1)]
    f = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    return mesh("box", v, f, mat, col)


def plane(x0, x1, z0, z1, y, mat, col=None):
    return mesh("plane", [(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], [(0, 1, 2, 3)], mat, col)


def collection(name):
    c = bpy.data.collections.new(name)
    scene.collection.children.link(c)
    return c


lit = collection("lit")      # everything that only exists when a window or the sign is on
unlit = collection("unlit")  # what it replaces

# ---- the hospital tower ----
box(0, 4.05, 0, 2 * HALF, 8, TOP, stone)
windows = []
for row in range(FLOORS):
    z0 = GROUND + row * STOREY + 0.38
    z1 = z0 + 1.18
    for c in range(COLS):
        cx = -COLS * BAY / 2 + BAY * (c + 0.5)
        x0, x1 = cx - 0.53, cx + 0.53
        windows.append((x0, x1, z0, z1))
        plane(x0, x1, z0, z1, -0.06, glass)
        box(cx, -0.09, z0 - 0.09, 1.2, 0.2, 0.09, stone2)
        box(cx, -0.07, z1, 1.14, 0.1, 0.06, frame)
        for x in (x0 - 0.02, x1 + 0.02):
            box(x, -0.07, z0, 0.05, 0.1, z1 - z0, frame)
        box(cx + 0.02, -0.11, z0, 0.03, 0.02, z1 - z0, frame)
        # the room behind the glass, seen when the light is on
        plane(x0, x1, z0, z1, -0.07, random.choice(rooms), lit)
        for k in range(random.randint(2, 3)):  # ceiling lights
            w = random.uniform(0.22, 0.42)
            tx = cx + random.uniform(-0.22, 0.22)
            plane(tx - w / 2, tx + w / 2, z1 - 0.2 - k * 0.16, z1 - 0.14 - k * 0.16, -0.075 - k * 0.001, tube, lit)
        kind = random.random()
        if kind < 0.28:  # a bed and a drip stand
            plane(x0 + 0.08, x0 + 0.66, z0 + 0.08, z0 + 0.24, -0.08, figure, lit)
            plane(x0 + 0.08, x0 + 0.16, z0 + 0.08, z0 + 0.42, -0.081, figure, lit)
            plane(x1 - 0.22, x1 - 0.19, z0, z0 + 0.66, -0.082, figure, lit)
            plane(x1 - 0.27, x1 - 0.14, z0 + 0.6, z0 + 0.74, -0.083, figure, lit)
        elif kind < 0.55:  # someone at a desk
            px = cx + random.uniform(-0.25, 0.25)
            plane(px - 0.09, px + 0.09, z0, z0 + 0.42, -0.08, figure, lit)
            plane(px - 0.055, px + 0.055, z0 + 0.45, z0 + 0.58, -0.081, figure, lit)
            plane(px - 0.34, px + 0.34, z0 + 0.14, z0 + 0.19, -0.082, figure, lit)
        else:  # furniture
            for _ in range(random.randint(1, 3)):
                w, tx = random.uniform(0.12, 0.3), random.uniform(x0 + 0.16, x1 - 0.16)
                plane(tx - w / 2, tx + w / 2, z0, z0 + random.uniform(0.1, 0.28), -0.08 - random.random() / 200, figure, lit)
        if random.random() < 0.3:  # blind half down
            plane(x0, x1, z1 - random.uniform(0.2, 0.5), z1, -0.09, shade, lit)
for c in range(COLS + 1):  # piers
    box(-COLS * BAY / 2 + BAY * c, -0.14, GROUND - 0.1, 0.2, 0.3, TOP - GROUND, stone2)
for row in range(FLOORS + 1):
    box(0, -0.04, GROUND + row * STOREY - 0.06, 2 * HALF, 0.1, 0.12, stone2)
    box(HALF + 0.02, 4.05, GROUND + row * STOREY - 0.05, 0.08, 8, 0.1, stone2)
for row in range(FLOORS):  # windows on the side face
    for k in range(4):
        box(HALF + 0.01, 1.2 + k * 1.9, GROUND + row * STOREY + 0.45, 0.04, 1.0, 1.05, glass)

# parapet, name and roof
box(0, 3.95, TOP, 2 * HALF + 0.3, 8.4, 0.9, stone2)
bpy.ops.object.text_add(location=(0, -0.36, TOP + 0.17), rotation=(math.pi / 2, 0, 0))
text = bpy.context.object
text.data.body, text.data.align_x, text.data.size, text.data.space_character = "HOSPITAL", "CENTER", 0.78, 1.45
text.data.extrude = 0.02
text.data.materials.append(signwhite)
box(0, 3.95, TOP + 0.9, 13, 6.5, 0.18, roofm)
for x in (-6.3, -5.5, -4.6, 5.0, 6.2):
    box(x, 2.5, TOP + 1.08, random.uniform(0.5, 1.0), 1, random.uniform(0.35, 0.8), roofm)
for x, h in ((-5.4, 2.6), (-4.8, 1.7), (5.6, 2.1)):
    box(x, 3, TOP + 1.2, 0.05, 0.05, h, frame)
    box(x, 3, TOP + 1.2 + h, 0.12, 0.12, 0.12, red)
for k in range(9):  # roof rail with marker lights
    x = -6.4 + k * 1.6
    box(x, 0.75, TOP + 1.08, 0.05, 0.05, 0.55, frame)
    box(x, 0.75, TOP + 1.63, 0.09, 0.09, 0.09, lamp)
box(0, 0.75, TOP + 1.55, 12.8, 0.04, 0.04, frame)
# the cross: grey when off, green light when on
SIGN = (-1.35, 1.35, TOP + 1.55, TOP + 4.25)
box(0, 1.2, SIGN[2], 2.7, 0.3, 2.7, roofm)
green = material("green", (0.45, 1.0, 0.55), emit=1.7)
dim = material("dim", (0.22, 0.25, 0.27), 0.5)
for col, mat, y in ((unlit, dim, 1.02), (lit, green, 1.0)):
    box(0, y, SIGN[2] + 0.35, 0.62, 0.06, 2.0, mat, col)
    box(0, y - 0.005, SIGN[2] + 1.04, 2.0, 0.06, 0.62, mat, col)

# ground floor: entrance, canopy, ambulance
for c in range(COLS):
    cx = -COLS * BAY / 2 + BAY * (c + 0.5)
    on = 3 <= c <= 6
    plane(cx - 0.6, cx + 0.6, 0.15, GROUND - 0.55, -0.05, lobby if on else glass)
    for x in (cx - 0.62, cx, cx + 0.62):
        box(x, -0.07, 0.15, 0.06, 0.08, GROUND - 0.7, frame)
box(0, -1.1, GROUND - 0.5, 7.2, 2.4, 0.22, white)
for x in (-3.4, 3.4):
    box(x, -2.1, 0, 0.12, 0.12, GROUND - 0.5, frame)
for x in (-2.4, -0.8, 0.8, 2.4):
    box(x, -1.6, GROUND - 0.53, 0.5, 0.2, 0.03, lamp)
ax, ay = -5.7, -2.6
box(ax - 0.35, ay, 0.45, 2.3, 1.3, 1.55, white)
box(ax + 1.25, ay, 0.45, 0.95, 1.3, 1.05, white)
box(ax + 1.3, ay - 0.66, 1.05, 0.65, 0.04, 0.4, glass)
box(ax - 0.35, ay - 0.66, 0.95, 2.3, 0.03, 0.2, red)
cross = material("cross", (0.1, 0.6, 0.3), 0.4, emit=1.0)
box(ax - 0.6, ay - 0.67, 1.35, 0.14, 0.02, 0.5, cross)
box(ax - 0.6, ay - 0.675, 1.53, 0.5, 0.02, 0.14, cross)
box(ax + 0.15, ay, 2.0, 0.3, 0.9, 0.14, blue)
box(ax - 0.95, ay, 2.0, 0.3, 0.9, 0.14, red)
for x in (ax - 1.0, ax + 1.15):
    bpy.ops.mesh.primitive_cylinder_add(radius=0.36, depth=1.42, location=(x, ay, 0.38), rotation=(math.pi / 2, 0, 0))
    bpy.context.object.data.materials.append(dark)

# ---- ground, water edge, trees, lamps ----
box(2, 20, -0.5, 90, 46, 0.5, material("road", (0.12, 0.12, 0.13), 0.45))
box(2, -3.9, -4.3, 90, 1.6, 4.0, stone)
box(2, -4.75, -0.45, 90, 0.2, 0.3, roofm)


def branch(x, y, z, angle, length, width, depth):
    ex, ez = x + math.sin(angle) * length, z + math.cos(angle) * length
    mesh("twig", [(x - width, y, z), (x + width, y, z), (ex + width * 0.6, y, ez), (ex - width * 0.6, y, ez)], [(0, 1, 2, 3)], dark)
    if depth:
        for turn in (-0.55, 0.45):
            branch(ex, y, ez, angle + turn + random.uniform(-0.2, 0.2), length * 0.72, width * 0.6, depth - 1)


for x in (9.6, 12.4, 15.2, -9.6):
    branch(x, -2.8, -0.1, 0, 1.1, 0.07, 4)
for x in (8.9, 13.8, 17.5, -9.0):
    box(x, -1.2, 0, 0.09, 0.09, 3.4, frame)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.2, location=(x, -1.2, 3.55))
    bpy.context.object.data.materials.append(lamp)

# ---- the city behind ----
city = material("city", (0.09, 0.11, 0.15), 0.35, metal=0.3)
tiny = [material("tiny0", (1.0, 0.8, 0.48), emit=1.1), material("tiny1", (0.8, 0.9, 1.0), emit=0.8)]
for x, y, w, h in ((12.4, 34, 3.4, 24), (16.6, 26, 3.8, 17), (20.4, 40, 3.6, 29), (-12.6, 30, 4, 14), (-19, 38, 5, 21)):
    box(x, y, 0, w, 4, h, city)
    box(x, y, h, w * 0.6, 3, 0.7, roofm)
    box(x, y - 1, h + 0.75, w * 0.9, 0.3, 0.1, frame)
    for k in range(int(w / 0.55)):
        for r in range(int(h / 0.75)):
            if random.random() < 0.17:
                px, pz = x - w / 2 + 0.3 + k * 0.55, 0.6 + r * 0.75
                plane(px, px + 0.24, pz, pz + 0.3, y - 2.02, random.choice(tiny))
for k in range(26):  # low buildings along the far bank
    x, h = -30 + k * 2.6 + random.uniform(-0.5, 0.5), random.uniform(1.8, 4.6)
    box(x, 18, 0, 2.4, 3, h, city)
    for _ in range(9):
        px, pz = x + random.uniform(-1, 0.9), random.uniform(0.4, h - 0.4)
        plane(px, px + 0.2, pz, pz + 0.18, 16.48, random.choice(tiny))

# ---- dusk sky and light ----
world = bpy.data.worlds.new("sky")
scene.world = world
world.use_nodes = True
nt = world.node_tree
coord = nt.nodes.new("ShaderNodeTexCoord")
split = nt.nodes.new("ShaderNodeSeparateXYZ")
ramp = nt.nodes.new("ShaderNodeValToRGB")
nt.links.new(coord.outputs["Generated"], split.inputs[0])
nt.links.new(split.outputs["Z"], ramp.inputs[0])
stops = [(0.0, (0.88, 0.55, 0.38)), (0.025, (0.80, 0.60, 0.52)), (0.065, (0.45, 0.55, 0.72)),
         (0.12, (0.21, 0.35, 0.56)), (0.21, (0.08, 0.15, 0.31)), (0.40, (0.035, 0.06, 0.13))]
els = ramp.color_ramp.elements
while len(els) < len(stops):
    els.new(0.5)
for el, (pos, c) in zip(els, stops):
    el.position, el.color = pos, (*linear(c), 1)
nt.links.new(ramp.outputs[0], nt.nodes["Background"].inputs["Color"])

sun = bpy.data.lights.new("sun", "SUN")
sun.energy, sun.color, sun.angle = 0.9, (0.62, 0.72, 1.0), 0.2
so = bpy.data.objects.new("sun", sun)
scene.collection.objects.link(so)
so.rotation_euler = (math.radians(52), 0, math.radians(32))

# ---- camera: square on to the front, so every window stays a rectangle ----
W, H = 900, 1100
SPAN, CX, CZ, DIST, CAMX, CAMZ = 30.5, 2.6, 12.6, 85, 17.0, 6.0
cam = bpy.data.cameras.new("cam")
cam.sensor_fit, cam.sensor_height, cam.lens = "VERTICAL", 32, 32 * DIST / SPAN
cam.shift_x, cam.shift_y = (CX - CAMX) / SPAN, (CZ - CAMZ) / SPAN
co = bpy.data.objects.new("cam", cam)
scene.collection.objects.link(co)
co.location, co.rotation_euler = (CAMX, -DIST, CAMZ), (math.pi / 2, 0, 0)
scene.camera = co

scene.render.engine = "CYCLES"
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
scene.cycles.samples, scene.cycles.use_denoising = 64, True
scene.render.resolution_x, scene.render.resolution_y = W, H
scene.render.image_settings.file_format = "JPEG"
scene.render.image_settings.quality = 86
scene.view_settings.view_transform = "Standard"
bpy.context.view_layer.update()


def rect(x0, x1, z0, z1, y):
    a = world_to_camera_view(scene, co, Vector((x0, y, z1)))
    b = world_to_camera_view(scene, co, Vector((x1, y, z0)))
    return [round(v, 5) for v in (a.x, 1 - a.y, b.x - a.x, a.y - b.y)]


with open(os.path.join(OUT, "windows.json"), "w") as f:
    json.dump({"width": W, "height": H, "windows": [rect(*w, -0.08) for w in windows], "sign": rect(*SIGN, 1.0)}, f, separators=(",", ":"))

layers = bpy.context.view_layer.layer_collection.children
for name, on in (("dark", False), ("lit", True)):
    layers["lit"].exclude, layers["unlit"].exclude = not on, on
    scene.render.filepath = os.path.join(OUT, name + ".jpg")
    bpy.ops.render.render(write_still=True)
print("tower rendered", scene.cycles.device)

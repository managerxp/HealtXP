# The home page's opening: a cut-open hospital. The camera follows one patient (in green) from room to room.
# Run from the frontend folder:
#   blender --background --python blender/make_inside.py             (all frames, both shapes)
#   blender --background --python blender/make_inside.py -- test     (the eight stops only, small)
import bpy, math, os, random, sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
TEST = "test" in sys.argv
OUT = os.environ.get("HERO_TEST_OUT", os.path.join(HERE, "hero-test")) if TEST else os.path.join(HERE, "..", "src", "assets", "hero")
os.makedirs(OUT, exist_ok=True)
random.seed(5)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

RW, RH, DEPTH, WALL = 6.4, 3.5, 4.2, 0.22  # one room


def linear(c):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def rgb(h):
    return linear(tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)))


MATS = {}


def mat(h, rough=0.6, emit=0.0):
    key = (h, rough, emit)
    if key not in MATS:
        m = bpy.data.materials.new(h)
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (*rgb(h), 1)
        b.inputs["Roughness"].default_value = rough
        if emit:
            b.inputs["Emission Color"].default_value = (*rgb(h), 1)
            b.inputs["Emission Strength"].default_value = emit
        MATS[key] = m
    return MATS[key]


def finish(ob, m, bevel=0.0):
    ob.data.materials.append(m)
    if bevel:
        mod = ob.modifiers.new("bevel", "BEVEL")
        mod.width, mod.segments = bevel, 3
    return ob


def box(x, y, z, w, d, h, m, bevel=0.03):
    """centre x, y; bottom z"""
    v = [(sx * w / 2, sy * d / 2, sz * h - h / 2) for sz in (0, 1) for sy in (-1, 1) for sx in (-1, 1)]
    f = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    me = bpy.data.meshes.new("box")
    me.from_pydata(v, [], f)
    ob = bpy.data.objects.new("box", me)
    ob.location = (x, y, z + h / 2)
    scene.collection.objects.link(ob)
    return finish(ob, m, min(bevel, w / 3, d / 3, h / 3))


def ball(x, y, z, r, m):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=(x, y, z), segments=24, ring_count=12)
    bpy.ops.object.shade_smooth()
    return finish(bpy.context.object, m)


def rod(x, y, z, r, h, m, rot=None):
    bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=(x, y, z + h / 2), vertices=24)
    ob = bpy.context.object
    if rot:
        ob.rotation_euler = rot
    return finish(ob, m, r * 0.5)


def text(body, x, y, z, size, m):
    bpy.ops.object.text_add(location=(x, y, z), rotation=(math.pi / 2, 0, 0))
    t = bpy.context.object
    t.data.body, t.data.size, t.data.align_x, t.data.extrude = body, size, "CENTER", 0.012
    for font in ("C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf"):
        if os.path.exists(font):
            t.data.font = bpy.data.fonts.load(font, check_existing=True)
            break
    t.data.materials.append(m)


SKIN = "d9a57e"
PATIENT = "7fe06a"


def person(x, y, z, top, sit=False, legs="2b3350"):
    """about 1.75 tall standing; the patient's green also glows a little so the eye finds them"""
    glow = 0.35 if top == PATIENT else 0.0
    hip = z + (0.55 if sit else 0.82)
    if sit:
        for dx in (-0.13, 0.13):
            box(x + dx, y - 0.22, hip - 0.1, 0.18, 0.55, 0.18, mat(legs))
            box(x + dx, y - 0.46, z, 0.16, 0.16, hip - z, mat(legs))
    else:
        for dx in (-0.13, 0.13):
            box(x + dx, y, z, 0.19, 0.22, 0.85, mat(legs), 0.08)
    box(x, y, hip, 0.56, 0.34, 0.66, mat(top, 0.5, glow), 0.16)
    for dx in (-0.36, 0.36):
        box(x + dx, y, hip + 0.02, 0.14, 0.18, 0.6, mat(top, 0.5, glow), 0.07)
    ball(x, y, hip + 0.9, 0.22, mat(SKIN))
    ball(x, y + 0.05, hip + 0.98, 0.21, mat("2a1d18"))


def screen(x, y, z, w=0.7, face="7fc7ff"):
    box(x, y, z, 0.12, 0.12, 0.18, mat("2b2f3a"))
    box(x, y, z + 0.16, w, 0.07, w * 0.62, mat("232733", 0.3))
    box(x, y - 0.042, z + 0.2, w - 0.08, 0.012, w * 0.62 - 0.08, mat(face, 0.4, 1.4), 0.0)


def chair(x, y, z, colour="5b6bd6"):
    box(x, y, z + 0.45, 0.62, 0.6, 0.1, mat(colour))
    box(x, y + 0.26, z + 0.5, 0.62, 0.09, 0.62, mat(colour))
    rod(x, y, z, 0.05, 0.45, mat("8d93a3", 0.3))


def plant(x, y, z):
    rod(x, y, z, 0.2, 0.4, mat("c9704a"))
    for _ in range(14):
        ball(x + random.uniform(-0.2, 0.2), y + random.uniform(-0.15, 0.15), z + random.uniform(0.5, 0.95), random.uniform(0.09, 0.17), mat("3f9a5c"))


def bed(x, y, z, patient=False):
    box(x, y, z + 0.35, 2.3, 1.1, 0.14, mat("9aa3b5", 0.3))
    box(x, y, z + 0.49, 2.2, 1.05, 0.22, mat("f4f6fb"), 0.08)
    box(x - 1.17, y, z, 0.1, 1.15, 1.15, mat("9aa3b5", 0.3))
    for dx in (-1.0, 1.0):
        for dy in (-0.45, 0.45):
            rod(x + dx, y + dy, z, 0.04, 0.36, mat("8d93a3", 0.3))
    box(x - 0.78, y, z + 0.71, 0.5, 0.8, 0.14, mat("ffffff"), 0.07)
    if patient:
        box(x + 0.25, y, z + 0.7, 1.5, 0.96, 0.24, mat(PATIENT, 0.6, 0.3), 0.11)
        ball(x - 0.76, y, z + 1.0, 0.22, mat(SKIN))
        ball(x - 0.82, y + 0.02, z + 1.05, 0.21, mat("2a1d18"))
    else:
        box(x + 0.3, y, z + 0.71, 1.45, 1.08, 0.1, mat("a39af5"), 0.05)


def counter(x, y, z, w, top="eef1f8", front="4c59b8"):
    box(x, y, z, w, 0.7, 0.98, mat(front), 0.08)
    box(x, y, z + 0.98, w + 0.14, 0.84, 0.09, mat(top, 0.25))


def reception(x, z):
    counter(x - 1.1, 2.2, z, 2.3)
    person(x - 1.2, 2.95, z, "a39af5")
    screen(x - 0.6, 2.15, z + 1.07)
    person(x + 0.55, 1.3, z, PATIENT)
    for k in range(3):
        chair(x + 1.5 + k * 0.66, 3.0, z, "3c8f86")
    box(x + 2.2, DEPTH - 0.14, z + 1.55, 1.15, 0.06, 0.68, mat("10131f", 0.3))
    text("Token  14", x + 2.2, DEPTH - 0.19, z + 1.78, 0.22, mat("8dff9e", 0.5, 2.0))
    plant(x - 2.7, 2.6, z)


def doctor(x, z):
    box(x - 0.55, 2.1, z + 0.78, 1.9, 0.95, 0.09, mat("c99b6d"))
    for dx in (-1.35, 0.25):
        box(x + dx, 2.1, z, 0.12, 0.85, 0.78, mat("a87f57"))
    chair(x - 1.1, 3.0, z)
    person(x - 1.1, 2.9, z, "f7f9ff", sit=True)
    screen(x - 0.3, 2.25, z + 0.87, 0.75)
    chair(x + 0.75, 1.65, z, "3c8f86")
    person(x + 0.75, 1.55, z, PATIENT, sit=True)
    bed(x + 1.9, 3.5, z)
    box(x - 2.3, DEPTH - 0.13, z + 1.35, 0.8, 0.05, 1.05, mat("eef7ff", 0.4, 0.7))


def lab(x, z):
    counter(x - 0.6, 3.1, z, 4.2, front="dfe3ee")
    for k in range(9):
        tx = x - 2.4 + k * 0.17
        rod(tx, 2.85, z + 1.07, 0.045, 0.32, mat(["e0505a", "a39af5", "f5c542"][k % 3], 0.2, 0.4))
    # a microscope
    box(x - 0.3, 3.05, z + 1.07, 0.42, 0.34, 0.08, mat("3a4054"))
    box(x - 0.16, 3.14, z + 1.12, 0.12, 0.14, 0.55, mat("3a4054"))
    rod(x - 0.3, 3.0, z + 1.33, 0.07, 0.42, mat("232733", 0.3), (math.radians(-28), 0, 0))
    screen(x + 0.85, 3.15, z + 1.07, 0.85, "9dffb0")
    person(x - 1.2, 2.2, z, "f7f9ff")
    person(x + 1.5, 1.6, z, PATIENT, sit=True)
    chair(x + 1.5, 1.7, z)
    box(x + 2.6, 3.7, z, 0.9, 0.7, 1.9, mat("e6eaf3", 0.3))
    box(x + 2.6, 3.33, z + 0.95, 0.7, 0.02, 0.75, mat("bfe6ff", 0.15, 0.5))


def pharmacy(x, z):
    for r in range(4):
        box(x - 0.4, DEPTH - 0.3, z + 0.5 + r * 0.55, 4.6, 0.4, 0.05, mat("c99b6d"))
        bx = x - 2.6
        while bx < x + 1.8:
            w = random.uniform(0.14, 0.34)
            box(bx + w / 2, DEPTH - 0.3, z + 0.55 + r * 0.55, w, 0.26, random.uniform(0.2, 0.42),
                mat(random.choice(["f4f6fb", "a39af5", "7fc7ff", "f5c542", "e0707a", "8fd9c4"])))
            bx += w + 0.06
    counter(x - 0.5, 1.9, z, 3.0, front="3c8f86")
    person(x - 1.0, 2.65, z, "f7f9ff")
    box(x - 0.2, 1.85, z + 1.07, 0.4, 0.3, 0.34, mat("f4f6fb"))
    text("+", x - 0.2, 1.68, z + 1.1, 0.3, mat("2fae63", 0.5, 1.0))
    person(x + 1.7, 1.4, z, PATIENT)
    plant(x + 2.7, 2.8, z)


def ward(x, z):
    bed(x - 1.4, 2.3, z, patient=True)
    bed(x + 1.6, 3.3, z)
    rod(x - 2.8, 2.7, z, 0.03, 1.9, mat("c7ccda", 0.25))
    box(x - 2.8, 2.7, z + 1.62, 0.26, 0.1, 0.34, mat("bfe6ff", 0.15, 0.5), 0.05)
    screen(x - 0.1, 3.6, z + 1.25, 0.8, "9dffb0")
    person(x + 0.15, 1.75, z, "8fd9c4")
    box(x + 2.1, DEPTH - 0.13, z + 1.3, 1.5, 0.05, 1.2, mat("2b3f6b", 0.2, 0.6))


def billing(x, z):
    counter(x + 0.3, 2.2, z, 2.6)
    person(x + 0.6, 2.95, z, "a39af5")
    screen(x + 0.1, 2.2, z + 1.07, 0.75)
    box(x - 0.6, 1.95, z + 1.07, 0.28, 0.4, 0.09, mat("232733"))
    box(x + 1.2, 2.0, z + 1.07, 0.5, 0.4, 0.3, mat("3a4054"))
    box(x + 1.2, 1.9, z + 1.37, 0.34, 0.02, 0.42, mat("ffffff", 0.8), 0.0)
    person(x - 1.2, 1.35, z, PATIENT)
    box(x - 2.2, DEPTH - 0.13, z + 1.5, 1.2, 0.05, 0.75, mat("10131f", 0.3))
    text("PAID", x - 2.2, DEPTH - 0.18, z + 1.72, 0.3, mat("8dff9e", 0.5, 2.0))
    plant(x + 2.7, 2.9, z)


# column (-1 left, 1 right), floor, name, wall colour, what is in it: in the order the patient visits
ROOMS = [(-1, 0, "RECEPTION", "c9d3f2", reception), (1, 0, "DOCTOR", "cfe8dc", doctor), (1, 1, "LAB", "d5e4f5", lab),
         (-1, 1, "PHARMACY", "f1e3cc", pharmacy), (-1, 2, "WARD", "dcd6f6", ward), (1, 2, "BILLING", "f0d9da", billing)]


def centre(col, floor):
    return col * (RW + WALL) / 2, floor * (RH + WALL) + WALL


for col, floor, name, wall, fill in ROOMS:
    x, z = centre(col, floor)
    box(x, DEPTH + 0.1, z, RW, 0.2, RH, mat(wall, 0.85), 0.0)
    box(x, DEPTH / 2, z - 0.02, RW, DEPTH, 0.04, mat("b9bfce", 0.45), 0.0)
    box(x, DEPTH - 0.02, z + RH - 1.02, 2.5, 0.05, 0.5, mat("1c2340", 0.4))
    text(name, x, DEPTH - 0.07, z + RH - 0.9, 0.31, mat("ffffff", 0.5, 1.2))
    fill(x, z)
    box(x, 1.5, z + RH - 0.06, 2.6, 0.3, 0.05, mat("fff3da", 0.5, 3.0))
    light = bpy.data.lights.new("room", "AREA")
    light.energy, light.color, light.size = 140, (1.0, 0.93, 0.82), 3.0
    ob = bpy.data.objects.new("room", light)
    scene.collection.objects.link(ob)
    ob.location = (x, 1.2, z + RH - 0.15)
    ob.rotation_euler = (math.radians(12), 0, 0)

# the shell: floors, walls, roof, sign
FULL, TOP = 2 * RW + 3 * WALL, 3 * (RH + WALL) + WALL
shell = mat("8d97b3", 0.55)
for k in range(4):
    box(0, DEPTH / 2, k * (RH + WALL), FULL, DEPTH + 0.1, WALL, shell, 0.05)
for x in (-(RW + WALL), 0, RW + WALL):
    box(x, DEPTH / 2, 0, WALL, DEPTH + 0.1, TOP, shell, 0.05)
box(0, DEPTH / 2, TOP, FULL + 0.5, DEPTH + 0.5, 0.35, mat("6f7894", 0.6), 0.08)
box(0, 0.3, TOP + 0.35, 3.6, 0.3, 0.85, mat("1c2340", 0.5), 0.08)
text("HOSPITAL", 0, 0.12, TOP + 0.55, 0.5, mat("eaf2ff", 0.5, 2.0))
for w, h, dz in ((0.3, 0.95, 0), (0.95, 0.3, 0.325)):
    box(0, 0.3, TOP + 1.4 + dz, w, 0.2, h, mat("6dff8a", 0.5, 2.4))
box(0, 2, -0.4, 60, 30, 0.4, mat("151a2c", 0.35), 0.0)
for x in (-9.0, -8.1, 8.2, 9.3):
    rod(x, 1.5, 0, 0.09, 1.1, mat("5a4634"))
    for _ in range(26):
        ball(x + random.uniform(-0.55, 0.55), 1.5 + random.uniform(-0.4, 0.4), 1.2 + random.uniform(0, 1.2), random.uniform(0.2, 0.36), mat("1f5a44"))

world = bpy.data.worlds.new("night")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes["Background"]
bg.inputs["Color"].default_value = (*rgb("0b1026"), 1)
bg.inputs["Strength"].default_value = 1.0
sun = bpy.data.lights.new("sun", "SUN")
sun.energy, sun.color, sun.angle = 1.7, (0.72, 0.8, 1.0), 0.3
so = bpy.data.objects.new("sun", sun)
scene.collection.objects.link(so)
so.rotation_euler = (math.radians(50), 0, math.radians(28))

cam = bpy.data.cameras.new("cam")
co = bpy.data.objects.new("cam", cam)
scene.collection.objects.link(co)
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
scene.cycles.samples, scene.cycles.use_denoising = (24 if TEST else 40), True
scene.render.use_persistent_data = True
scene.render.image_settings.file_format = "WEBP"
scene.render.image_settings.quality = 74
scene.view_settings.view_transform = "Standard"

# eight stops: the whole hospital, the six rooms, the whole hospital again.
# each is (what to look at, how far away); shift_x/shift_y leave room for the words beside or above the picture
whole = (Vector((0, 1, TOP / 2 + 1.05)), None)
STOPS = [whole] + [(Vector((centre(c, f)[0], 2.0, centre(c, f)[1] + RH / 2 - 0.05)), None) for c, f, *_ in ROOMS] + [whole]
SHAPES = {
    "wide": dict(size=(1600, 900), lens=55, far=42, near=16.2, shift=(-0.19, 0.0), lift=(2.0, 0.35)),
    "tall": dict(size=(720, 1280), lens=55, far=45, near=18.6, shift=(0.0, 0.11), lift=(3.0, 0.5)),
}
STEP = 6  # frames from one stop to the next


def ease(t):
    return t * t * (3 - 2 * t)


for name, s in SHAPES.items():
    scene.render.resolution_x, scene.render.resolution_y = s["size"]
    scene.render.resolution_percentage = 50 if TEST else 100
    cam.lens, cam.sensor_width, cam.sensor_fit = s["lens"], 36, "AUTO"
    cam.shift_x, cam.shift_y = s["shift"]
    n = STEP * (len(STOPS) - 1) + 1
    for i in (range(0, n, STEP) if TEST else range(n)):
        k = min(i // STEP, len(STOPS) - 2)
        t = ease((i - k * STEP) / STEP)
        ends = []
        for j in (k, k + 1):
            far = j in (0, len(STOPS) - 1)
            aim = STOPS[j][0]
            off = Vector((0 if far else -aim.x * 0.12, -(s["far"] if far else s["near"]), s["lift"][0 if far else 1]))
            ends.append((aim, aim + off))
        aim, eye = ends[0][0].lerp(ends[1][0], t), ends[0][1].lerp(ends[1][1], t)
        co.location = eye
        co.rotation_euler = (aim - eye).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = os.path.join(OUT, f"{name}-{i:02d}.webp")
        bpy.ops.render.render(write_still=True)
print("inside rendered", scene.cycles.device)

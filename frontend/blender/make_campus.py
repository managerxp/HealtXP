# The home page's opening: a small hospital campus, from just before morning until the sun is up. All sizes in metres.
#   one picture:  blender --background --python blender/make_campus.py -- OUT.png [width] [samples]
#   the sequence: blender --background --python blender/make_campus.py -- FOLDER [width] [samples] wide|tall FRAMES [only these, as 0,12,47]
import bpy, math, os, random, sys
from mathutils import Vector

ARGS = sys.argv[sys.argv.index("--") + 1:]
OUT, WIDTH, SAMPLES = ARGS[0], int((ARGS + ["960"])[1]) if len(ARGS) > 1 else 960, int(ARGS[2]) if len(ARGS) > 2 else 48
random.seed(11)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
FONT = bpy.data.fonts.load("C:/Windows/Fonts/segoeuib.ttf")


def lin(c):
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def mat(name, color, rough=0.6, metal=0.0, emit=0.0, grain=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt, b = m.node_tree, m.node_tree.nodes["Principled BSDF"]
    rgb = (*lin(color), 1)
    b.inputs["Base Color"].default_value = rgb
    b.inputs["Roughness"].default_value, b.inputs["Metallic"].default_value = rough, metal
    if emit:
        b.inputs["Emission Color"].default_value, b.inputs["Emission Strength"].default_value = rgb, emit
    if grain:  # weathering: no surface is one flat colour
        n, mix = nt.nodes.new("ShaderNodeTexNoise"), nt.nodes.new("ShaderNodeHueSaturation")
        geo, rng = nt.nodes.new("ShaderNodeNewGeometry"), nt.nodes.new("ShaderNodeMapRange")
        n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = 0.7, 8
        rng.inputs["To Min"].default_value, rng.inputs["To Max"].default_value = 1 - grain, 1 + grain
        mix.inputs["Color"].default_value = rgb
        nt.links.new(geo.outputs["Position"], n.inputs["Vector"])
        nt.links.new(n.outputs["Fac"], rng.inputs["Value"])
        nt.links.new(rng.outputs["Result"], mix.inputs["Value"])
        nt.links.new(mix.outputs["Color"], b.inputs["Base Color"])
    return m


def glass_mat(name, tint, base):
    """window glass: clear face on, a mirror of the sky at an angle"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out, mix = nt.nodes.new("ShaderNodeOutputMaterial"), nt.nodes.new("ShaderNodeMixShader")
    clear, gloss = nt.nodes.new("ShaderNodeBsdfTransparent"), nt.nodes.new("ShaderNodeBsdfGlossy")
    fr, add = nt.nodes.new("ShaderNodeFresnel"), nt.nodes.new("ShaderNodeMath")
    clear.inputs[0].default_value, gloss.inputs["Roughness"].default_value = (*tint, 1), 0.02
    fr.inputs["IOR"].default_value, add.inputs[1].default_value = 1.5, base
    nt.links.new(fr.outputs[0], add.inputs[0])
    nt.links.new(add.outputs[0], mix.inputs[0])
    nt.links.new(clear.outputs[0], mix.inputs[1])
    nt.links.new(gloss.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs[0])
    return m


M = {
    "panel": mat("panel", (0.70, 0.69, 0.66), 0.5, grain=0.14), "stone": mat("stone", (0.50, 0.47, 0.43), 0.75, grain=0.22),
    "bronze": mat("bronze", (0.17, 0.15, 0.14), 0.38, 0.8), "wall": mat("wall", (0.86, 0.84, 0.79), 0.8),
    "wallb": mat("wallb", (0.62, 0.72, 0.72), 0.8), "wood": mat("wood", (0.55, 0.37, 0.22), 0.45, grain=0.25), "floor": mat("floor", (0.55, 0.53, 0.50), 0.25),
    "sheet": mat("sheet", (0.88, 0.90, 0.92), 0.8), "equip": mat("equip", (0.25, 0.27, 0.30), 0.4), "drape": mat("drape", (0.70, 0.71, 0.64), 0.9),
    "blind": mat("blind", (0.76, 0.72, 0.64), 0.85), "roof": mat("roof", (0.20, 0.21, 0.22), 0.8), "black": mat("black", (0.03, 0.03, 0.035), 0.6),
    "white": mat("white", (0.90, 0.91, 0.92), 0.28), "chrome": mat("chrome", (0.75, 0.75, 0.77), 0.18, 1.0), "tyre": mat("tyre", (0.04, 0.04, 0.045), 0.85),
    "bark": mat("bark", (0.24, 0.19, 0.15), 0.9), "leaf": mat("leaf", (0.20, 0.31, 0.14), 0.55), "leafb": mat("leafb", (0.27, 0.36, 0.16), 0.55),
    "hedge": mat("hedge", (0.13, 0.21, 0.10), 0.8), "kerb": mat("kerb", (0.45, 0.45, 0.44), 0.7, grain=0.15), "line": mat("line", (0.72, 0.72, 0.70), 0.5),
    "glass": glass_mat("glass", (0.86, 0.90, 0.90), 0.035), "bridge": glass_mat("bridge", (0.78, 0.88, 0.88), 0.05), "dglass": mat("dglass", (0.02, 0.025, 0.03), 0.04),
    "warm": mat("warm", (1.0, 0.80, 0.55), emit=11), "neutral": mat("neutral", (1.0, 0.90, 0.75), emit=12), "cool": mat("cool", (0.86, 0.94, 1.0), emit=11),
    "dim": mat("dim", (1.0, 0.68, 0.38), emit=5), "screen": mat("screen", (0.35, 0.65, 0.85), emit=1.6), "down": mat("down", (1.0, 0.84, 0.62), emit=55),
    "name": mat("name", (1.0, 0.97, 0.92), emit=1.7), "green": mat("green", (0.33, 0.88, 0.45), emit=1.5), "redsign": mat("redsign", (0.78, 0.04, 0.04), 0.4, emit=0.7),
    "tail": mat("tail", (1.0, 0.05, 0.03), emit=8), "head": mat("head", (1.0, 0.95, 0.85), emit=14), "blue": mat("blue", (0.10, 0.30, 1.0), emit=14),
    "vgreen": mat("vgreen", (0.05, 0.42, 0.22), 0.3), "vred": mat("vred", (0.75, 0.06, 0.05), 0.3),
}
# the lamp of a room that is dark at first: each room has its own moment, the diagnostics wing and clinic before the main building
M["late"] = mat("late", (1.0, 0.88, 0.70), emit=0.001)
_nt = M["late"].node_tree
_obj, _pos, _west, _when, _on, CLOCK = (_nt.nodes.new("ShaderNode" + t) for t in ("ObjectInfo", "SeparateXYZ", "Math", "Math", "MapRange", "Value"))
_west.operation, _west.inputs[1].default_value = "GREATER_THAN", 0
_when.operation, _when.inputs[1].default_value = "MULTIPLY_ADD", 0.34
_shift = _nt.nodes.new("ShaderNodeMath")
_shift.operation, _shift.inputs[1].default_value, _shift.inputs[2].default_value = "MULTIPLY_ADD", 0.22, 0.10
_gap = _nt.nodes.new("ShaderNodeMath")
_gap.operation = "SUBTRACT"
_on.inputs["From Max"].default_value, _on.inputs["To Max"].default_value = 0.03, 11
for _a, _b in ((_obj.outputs["Location"], _pos.inputs[0]), (_pos.outputs["X"], _west.inputs[0]), (_west.outputs[0], _shift.inputs[0]),
               (_obj.outputs["Random"], _when.inputs[0]), (_shift.outputs[0], _when.inputs[2]), (CLOCK.outputs[0], _gap.inputs[0]), (_when.outputs[0], _gap.inputs[1]),
               (_gap.outputs[0], _on.inputs["Value"]), (_on.outputs[0], _nt.nodes["Principled BSDF"].inputs["Emission Strength"])):
    _nt.links.new(_a, _b)


class Build:
    """collects boxes and quads into one mesh"""

    def __init__(self):
        self.v, self.f, self.m = [], [], []

    def poly(self, pts, m):
        n = len(self.v)
        self.v += pts
        self.f.append(tuple(range(n, n + len(pts))))
        self.m.append(m)

    def box(self, x0, x1, y0, y1, z0, z1, m):
        n = len(self.v)
        self.v += [(x, y, z) for z in (z0, z1) for y in (y0, y1) for x in (x0, x1)]
        for q in ((0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)):
            self.f.append(tuple(n + i for i in q))
            self.m.append(m)

    def mesh(self, name):
        used = sorted(set(self.m))
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.v, [], self.f)
        for u in used:
            me.materials.append(M[u])
        me.polygons.foreach_set("material_index", [used.index(m) for m in self.m])
        return me

    def put(self, name, loc=(0, 0, 0), turn=0.0):
        return place(self.mesh(name), loc, turn)


def place(me, loc=(0, 0, 0), turn=0.0, size=1.0):
    ob = bpy.data.objects.new(me.name, me)
    scene.collection.objects.link(ob)
    ob.location, ob.rotation_euler, ob.scale = loc, (0, 0, turn), (size,) * 3
    return ob


def sign(text, x, y, z, size, m, turn=0.0, align="LEFT", space=1.0):
    cu = bpy.data.curves.new(text, "FONT")
    cu.body, cu.font, cu.size, cu.align_x, cu.extrude, cu.space_character = text, FONT, size, align, 0.03, space
    cu.materials.append(M[m])
    ob = bpy.data.objects.new(text, cu)
    scene.collection.objects.link(ob)
    ob.location, ob.rotation_euler = (x, y, z), (math.pi / 2, 0, turn)


def cross(b, x, y, z, s, m, depth=0.12):
    """a cross facing the street, centre x, z"""
    b.box(x - s * 0.17, x + s * 0.17, y - depth, y, z - s / 2, z + s / 2, m)
    b.box(x - s / 2, x + s / 2, y - depth + 0.004, y, z - s * 0.17, z + s * 0.17, m)


# ---- one room behind one window; many different ones ----
W, D, H = 3.5, 5.5, 3.6


def room(kind, light, cover):
    b = Build()
    wall = random.choice(["wall", "wall", "wallb"])
    b.box(0, W, 0.35, D, -0.02, 0.06, "floor")
    b.box(0, W, 0.35, D, 2.95, 3.0, "wall")
    b.box(0, W, D, D + 0.1, 0, 3, "wood" if random.random() < 0.3 else wall)
    b.box(0, 0.06, 0.35, D, 0, 3, wall)
    b.box(W - 0.06, W, 0.35, D, 0, 3, wall)
    # the outside: a pale band under each window, dark metal frame set back in it
    b.box(0, W, 0, 0.35, -0.55, 0.62, "panel")
    b.box(0, 0.22, -0.28, 0.35, 0.62, 3.05, "panel")
    b.box(W - 0.02, W, 0, 0.35, 0.62, 3.05, "panel")
    for x in (0.0, W / 2):  # joints between the panels
        b.box(x, x + 0.018, -0.006, 0.02, -0.55, 0.62, "bronze")
    b.box(0, W, -0.05, 0.02, 0.56, 0.62, "bronze")
    b.box(0.22, W - 0.02, 0.10, 0.24, 0.62, 0.70, "bronze")
    b.box(0.22, W - 0.02, 0.10, 0.24, 2.97, 3.05, "bronze")
    for x in (0.22, 1.15, W - 0.09):
        b.box(x, x + 0.07, 0.10, 0.24, 0.62, 3.05, "bronze")
    b.poly([(0.25, 0.17, 0.66), (W - 0.05, 0.17, 0.66), (W - 0.05, 0.17, 3.0), (0.25, 0.17, 3.0)], "glass")
    if light:
        for y in (1.4, 3.6):
            b.box(0.9, 2.1 if light != "dim" else 1.2, y, y + (0.6 if light != "dim" else 0.25), 2.925, 2.945, light)
    else:  # dark at first; this lamp comes on as the hospital wakes
        for y in (1.4, 3.6):
            b.box(0.9, 2.1, y, y + 0.6, 2.925, 2.945, "late")
    if kind == "ward":
        x = random.uniform(0.5, 1.1)
        b.box(x, x + 0.95, 2.9, 5.0, 0.45, 0.72, "sheet")
        b.box(x, x + 0.95, 5.0, 5.08, 0.4, 1.35, "wood")
        b.box(x + 0.1, x + 0.85, 4.45, 4.9, 0.72, 0.88, "sheet")
        b.box(x - 0.2, x + 1.6, 5.4, 5.5, 1.45, 1.75, "panel")
        b.box(x + 1.3, x + 1.75, 5.2, 5.3, 1.75, 2.1, "screen")
        b.box(x + 1.42, x + 1.46, 4.4, 4.44, 0, 2.0, "chrome")
    elif kind == "office":
        b.box(0.8, 2.6, 1.7, 2.4, 0.72, 0.78, "wood")
        b.box(1.3, 1.9, 1.95, 2.0, 0.9, 1.3, "equip")
        b.box(0.4, 3.0, 5.1, 5.5, 0, 2.1, "wood")
        b.box(2.7, 3.2, 1.9, 2.4, 0.4, 1.25, "equip")
    elif kind == "lab":
        b.box(0.1, 3.3, 4.7, 5.4, 0.8, 0.9, "sheet")
        b.box(0.1, 3.3, 5.1, 5.4, 1.6, 2.4, "panel")
        for k in range(4):
            b.box(0.35 + k * 0.75, 0.75 + k * 0.75, 4.85, 5.2, 0.9, random.uniform(1.15, 1.45), random.choice(["equip", "white", "screen"]))
        b.box(0.9, 2.6, 1.6, 2.3, 0.8, 0.88, "sheet")
        b.box(1.2, 1.5, 1.8, 2.1, 0.88, 1.25, "equip")
    if cover == "blind":
        z = random.uniform(1.5, 2.6)
        k = 0
        while 2.97 - k * 0.09 > z:
            b.box(0.27, W - 0.1, 0.28, 0.33, 2.93 - k * 0.09, 2.985 - k * 0.09, "blind")
            k += 1
    elif cover == "drape":
        w, s = random.uniform(0.35, 1.1), random.random() < 0.5
        for k in range(int(w / 0.09)):
            x = 0.27 + k * 0.09 if s else W - 0.15 - k * 0.09
            b.box(x, x + 0.075, 0.30 + 0.05 * (k % 2), 0.36 + 0.05 * (k % 2), 0.65, 2.97, "drape")
    return b.mesh("room")


def rooms(kinds, n):
    lights = ["warm", "neutral", "neutral", "cool", "dim", "dim", None, None]
    return [room(random.choice(kinds), lights[i % len(lights)], random.choice(["blind", "drape", "drape", None])) for i in range(n)]


WARD, LAB = rooms(["ward", "ward", "office"], 24), rooms(["lab", "lab", "office"], 16)


def block(x0, y0, z0, cols, floors, sides, kit, left=True):
    """a building of rooms: windows to the street and to the left; its first room deep is solid at the corner"""
    for r in range(floors):
        z = z0 + r * H + 0.55
        for c in range(cols):
            place(random.choice(kit), (x0 + c * W, y0, z))
        if left:
            for c in range(sides):
                place(random.choice(kit), (x0, y0 + D + 0.4 + (c + 1) * W, z), -math.pi / 2)
    x1, y1, top = x0 + cols * W, y0 + D + 0.4 + sides * W, z0 + floors * H
    b = Build()
    b.box(x0 - 0.02, x0 + 0.3, y0 + 0.3, y0 + D + 0.4, z0, top + 0.55, "stone")
    b.box(x1, x1 + 0.35, y0, y1, z0, top + 0.55, "stone")
    b.box(x0 + D + 0.3, x1, y0 + D + 0.2, y1, z0, top, "wall")
    b.box(x0 - 0.05, x1 + 0.35, y0 - 0.05, y0 + 0.35, top, top + 1.0, "panel")
    b.box(x0 - 0.05, x0 + 0.35, y0, y1, top, top + 1.0, "panel")
    b.box(x0, x1, y0, y1, top, top + 0.3, "roof")
    b.box(x0 - 0.08, x1 + 0.38, y0 - 0.08, y1, top + 1.0, top + 1.06, "bronze")
    for _ in range(cols // 2):  # plant on the roof
        x, y = random.uniform(x0 + 3, x1 - 5), random.uniform(y0 + 5, y1 - 4)
        b.box(x, x + random.uniform(1.5, 4), y, y + 2.5, top, top + random.uniform(1.2, 2.2), "roof")
    b.put("block")
    return x1, y1, top


def glazed(b, x0, x1, y, z0, z1, step=1.75, m="glass"):
    n = max(1, round((x1 - x0) / step))
    for i in range(n + 1):
        x = x0 + (x1 - x0) * i / n
        b.box(x - 0.035, x + 0.035, y - 0.09, y + 0.09, z0, z1, "bronze")
    for z in (z0 + 0.05, (z0 + 2.7 if z1 - z0 > 4 else z1), z1 - 0.05):
        b.box(x0, x1, y - 0.07, y + 0.07, z - 0.05, z + 0.05, "bronze")
    b.poly([(x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1)], m)


# ---- main hospital: a tall glazed hall with eight floors of rooms above ----
TX, TY, HALL = 8.0, 0.0, 7.4
tx1, ty1, ttop = block(TX, TY, HALL, 8, 8, 3, WARD)
b = Build()
glazed(b, TX + 0.5, tx1, TY + 2.2, 0.1, HALL)
b.poly([(TX + 0.5, TY + 2.2, 0.1), (TX + 0.5, ty1, 0.1), (TX + 0.5, ty1, HALL), (TX + 0.5, TY + 2.2, HALL)], "glass")
for y in range(3, int(ty1), 2):
    b.box(TX + 0.45, TX + 0.55, y, y + 0.08, 0.1, HALL, "bronze")
b.box(TX, tx1, TY, ty1, HALL - 0.05, HALL + 0.02, "wood")      # timber ceiling runs out over the pavement
b.box(TX, tx1, TY, TY + 0.35, HALL - 0.1, HALL + 0.1, "bronze")
b.box(TX, tx1, TY + 2.2, ty1, 0.0, 0.1, "floor")
b.box(TX + 0.6, tx1, 13, 13.2, 0.1, HALL, "wood")
b.box(TX + 0.6, tx1, 9.5, 13, 3.75, 4.0, "panel")               # gallery
glazed(b, TX + 0.6, tx1, 9.5, 4.0, 5.0, 2.4)
b.box(TX + 8, TX + 14, 10.2, 11, 0.1, 1.15, "wood")             # reception desk
b.box(TX + 8, TX + 14, 10.18, 10.2, 0.2, 0.28, "warm")
for k in range(3):                                              # lifts
    b.box(TX + 17 + k * 2.4, TX + 18.4 + k * 2.4, 12.9, 13, 0.1, 2.5, "chrome")
for k in range(5):                                              # waiting seats
    b.box(TX + 2 + k * 0.75, TX + 2.6 + k * 0.75, 6, 6.6, 0.4, 0.5, "equip")
    b.box(TX + 2 + k * 0.75, TX + 2.6 + k * 0.75, 6.55, 6.62, 0.5, 1.0, "equip")
for i in range(9):
    for y in (1.1, 4.5, 7.5, 10.8):
        x = TX + 1.6 + i * 3.1
        b.box(x, x + 0.26, y, y + 0.26, HALL - 0.09, HALL - 0.06, "down")
for i in range(8):
    b.box(TX + 2 + i * 3.4, TX + 3.6 + i * 3.4, 11, 11.2, 3.71, 3.74, "neutral")
for i in range(5):                                              # columns
    x = TX + 0.5 + i * 6.8
    b.box(x, x + 0.55, TY + 0.5, TY + 1.05, 0, HALL, "panel")
# entrance canopy
b.box(TX + 7.5, TX + 16.5, TY - 6.5, TY + 2.4, 3.75, 4.0, "bronze")
b.box(TX + 7.6, TX + 16.4, TY - 6.4, TY + 2.3, 3.71, 3.75, "wood")
for x in (TX + 8.2, TX + 15.6):
    b.box(x, x + 0.18, TY - 5.9, TY - 5.72, 0, 3.75, "bronze")
for i in range(4):
    for y in (-5, -2.5):
        b.box(TX + 8.9 + i * 2.2, TX + 9.1 + i * 2.2, y, y + 0.2, 3.68, 3.71, "down")
b.box(TX + 9, tx1 - 8, 7, 12, ttop, ttop + 3.2, "stone")         # lift house
b.box(TX + 9.4, tx1 - 8.4, 6.9, 7, ttop + 0.9, ttop + 2.5, "bronze")
b.put("hall")
sign("HOSPITAL", TX + 1.0, TY - 0.12, ttop + 1.3, 2.9, "name", space=1.15)
sign("Main entrance", TX + 12, TY - 6.56, 4.12, 0.95, "name", align="CENTER")
b = Build()                                                     # the cross on the roof, facing the street
for x in (tx1 - 3.6, tx1 - 2.4):
    b.box(x - 0.06, x + 0.06, 1.7, 1.85, ttop, ttop + 4.6, "bronze")
b.box(tx1 - 3.55, tx1 - 2.45, 1.5, 1.72, ttop + 1.45, ttop + 5.15, "bronze")
b.box(tx1 - 4.85, tx1 - 1.15, 1.5, 1.72, ttop + 2.75, ttop + 3.85, "bronze")
cross(b, tx1 - 3, 1.5, ttop + 3.3, 3.3, "green")
b.put("cross")
for x, y, e in ((TX + 7, 5, 900), (TX + 15, 5, 900), (TX + 23, 5, 900)):
    ar = bpy.data.lights.new("hall", "AREA")
    ar.energy, ar.color, ar.size = e, (1.0, 0.82, 0.60), 5
    ao = bpy.data.objects.new("hall", ar)
    scene.collection.objects.link(ao)
    ao.location = (x, y, HALL - 0.4)

# ---- diagnostics wing, with the pharmacy at street level ----
LX, LY = -30.0, 7.0
lx1, ly1, ltop = block(LX, LY, 4.4, 8, 3, 2, LAB)
b = Build()
b.box(LX, lx1, LY + 1.2, LY + 1.4, 0, 0.5, "stone")
glazed(b, LX + 0.3, lx1 - 9, LY + 1.2, 0.5, 4.3)
glazed(b, lx1 - 8.6, lx1, LY + 0.5, 0.15, 4.3, 2.15)
b.box(lx1 - 9, lx1 - 8.6, LY, LY + 8, 0, 4.4, "stone")
b.box(LX, lx1, LY, ly1, 4.3, 4.45, "panel")
b.box(LX, lx1, LY + 1, ly1, 0, 0.12, "floor")
b.box(LX, lx1 - 9, LY + 7, LY + 7.2, 0, 4.3, "wall")
b.box(lx1 - 8.6, lx1, LY + 6, LY + 6.2, 0, 4.3, "wall")
for i in range(5):                                              # diagnostics waiting area
    x = LX + 1.2 + i * 3.7
    b.box(x, x + 1.1, LY + 6.9, LY + 7, 0.1, 2.3, "wood")
    b.box(x + 1.5, x + 3.1, LY + 6.92, LY + 7, 1.3, 2.4, random.choice(["wallb", "vgreen", "blind"]))
    for k in range(3):
        b.box(x + 1.5 + k * 0.6, x + 2.0 + k * 0.6, LY + 5.2, LY + 5.8, 0.5, 0.62, "equip")
        b.box(x + 1.5 + k * 0.6, x + 2.0 + k * 0.6, LY + 5.75, LY + 5.82, 0.62, 1.15, "equip")
for r in range(5):                                              # shelves of boxes
    b.box(lx1 - 8.3, lx1 - 0.4, LY + 5.6, LY + 6, 0.6 + r * 0.6, 0.64 + r * 0.6, "wood")
    x = lx1 - 8.2
    while x < lx1 - 0.7:
        w = random.uniform(0.12, 0.34)
        b.box(x, x + w, LY + 5.66, LY + 5.95, 0.64 + r * 0.6, 0.64 + r * 0.6 + random.uniform(0.2, 0.45), random.choice(["white", "white", "wallb", "vgreen", "blind", "sheet"]))
        x += w + random.choice([0.02, 0.02, 0.15])
b.box(lx1 - 7.5, lx1 - 2, LY + 3.6, LY + 4.2, 0.1, 1.1, "wood")
for i in range(4):
    b.box(lx1 - 7.8 + i * 2, lx1 - 6.6 + i * 2, LY + 2.8, LY + 3.1, 4.24, 4.28, "neutral")
for i in range(6):
    b.box(LX + 1 + i * 3, LX + 2.2 + i * 3, LY + 3.5, LY + 3.7, 4.24, 4.28, "cool" if i % 3 else "neutral")
b.box(lx1 - 8.6, lx1, LY - 0.9, LY + 0.5, 4.05, 4.2, "bronze")
b.box(lx1, lx1 + 0.35, LY, ly1, 0, 4.4, "stone")
cross(b, lx1 - 7.9, LY - 0.1, 4.95, 0.95, "green")
b.put("wing")
sign("Pharmacy", lx1 - 7.1, LY - 0.12, 4.62, 1.15, "green")
sign("Diagnostics", LX + 0.6, LY - 0.12, ltop + 1.2, 1.35, "name")

# ---- clinic further left ----
cx1, cy1, ctop = block(-52.5, 11.0, 0.4, 5, 2, 2, WARD)

# ---- glass bridges ----
for x0, x1, y0, y1, z in ((lx1, TX + 0.3, 11.5, 14.8, 8.5), (cx1, LX, 13, 15.8, 4.7)):
    b = Build()
    b.box(x0, x1, y0, y1, z - 0.35, z, "bronze")
    b.box(x0, x1, y0 + 0.1, y1 - 0.1, z, z + 0.05, "floor")
    b.box(x0, x1, y0, y1, z + 3.0, z + 3.3, "bronze")
    b.box(x0, x1, (y0 + y1) / 2 - 0.1, (y0 + y1) / 2 + 0.1, z + 2.95, z + 2.99, "neutral")
    b.box(x0, x1, y0 + 0.08, y0 + 0.13, z + 1.0, z + 1.06, "chrome")
    glazed(b, x0, x1, y0, z, z + 3, 1.5, "bridge")
    glazed(b, x0, x1, y1, z, z + 3, 1.5, "bridge")
    b.put("bridge")

# ---- emergency, low and bright, at the right ----
EX, EY = tx1 + 0.4, -3.0
b = Build()
b.box(EX, EX + 26, EY + 0.3, EY + 18, 4.6, 6.2, "panel")
b.box(EX, EX + 26, EY + 12, EY + 12.2, 0, 4.6, "wallb")
b.box(EX, EX + 26, EY, EY + 18, 0, 0.1, "floor")
glazed(b, EX, EX + 26, EY + 0.6, 0.1, 4.6, 2.0)
b.box(EX, EX + 0.2, EY + 0.3, EY + 12, 0, 4.6, "wall")
for i in range(8):
    b.box(EX + 1 + i * 3, EX + 2.4 + i * 3, EY + 4, EY + 4.4, 4.5, 4.56, "cool")
b.box(EX + 4, EX + 9, EY + 9, EY + 9.7, 0.1, 1.1, "sheet")
for i in range(6):
    b.box(EX + 1.5 + i * 4, EX + 3.3 + i * 4, EY + 11.9, EY + 12, 0.1, 2.5, "chrome" if i % 2 else "wood")
    b.box(EX + 3.8 + i * 4, EX + 5 + i * 4, EY + 11.92, EY + 12, 1.4, 2.4, "panel")
b.box(EX, EX + 26, EY + 11.9, EY + 12, 2.7, 2.95, "redsign")
b.box(EX + 1, EX + 24, EY - 9.5, EY + 0.5, 4.35, 4.75, "panel")
b.box(EX + 0.9, EX + 24.1, EY - 9.62, EY - 9.5, 4.2, 5.35, "redsign")
for x in (EX + 2, EX + 12.5, EX + 23):
    b.box(x, x + 0.3, EY - 8.6, EY - 8.3, 0, 4.35, "bronze")
for i in range(7):
    for y in (-7.5, -4, -1):
        b.box(EX + 2.6 + i * 3.1, EX + 2.9 + i * 3.1, EY + y, EY + y + 0.3, 4.3, 4.34, "down")
b.put("emergency")
sign("EMERGENCY", EX + 1.7, EY - 9.66, 4.42, 1.05, "name", space=1.12)


# ---- the ambulance: a real van shape, 6 metres long ----
def ambulance(loc, turn):
    side = [(0.0, 0.42), (0.0, 2.45), (0.12, 2.62), (0.4, 2.68), (4.0, 2.68), (4.4, 2.56), (4.75, 2.25), (5.25, 1.55), (5.95, 1.32), (6.15, 1.12), (6.2, 0.75), (6.12, 0.42)]
    half = lambda z: 1.0 - max(0, z - 1.35) * 0.09
    v = [(x, s * half(z), z) for s in (-1, 1) for x, z in side]
    n = len(side)
    me = bpy.data.meshes.new("van")
    me.from_pydata(v, [], [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)])
    me.materials.append(M["white"])
    van = place(me, loc, turn)
    bev = van.modifiers.new("soft", "BEVEL")
    bev.width, bev.segments, bev.limit_method, bev.angle_limit = 0.09, 4, "ANGLE", 0.6
    b = Build()

    def panel(pts, m, off=0.012):
        for s in (-1, 1):
            q = [(x, s * (half(z) + off), z) for x, z in pts]
            b.poly(q if s < 0 else q[::-1], m)
    panel([(4.05, 1.5), (5.12, 1.5), (4.7, 2.15), (4.4, 2.4), (4.05, 2.4)], "dglass")
    panel([(2.2, 1.5), (3.5, 1.5), (3.5, 2.3), (2.2, 2.3)], "dglass")
    panel([(0.05, 1.12), (5.8, 1.12), (5.6, 1.34), (0.05, 1.34)], "vred")
    panel([(0.05, 0.98), (6.0, 0.98), (5.95, 1.07), (0.05, 1.07)], "vgreen")
    for x in (2.1, 3.62, 3.95, 5.15):
        panel([(x, 0.5), (x + 0.018, 0.5), (x + 0.018, 2.45), (x, 2.45)] if x < 5 else [(x, 0.5), (x + 0.018, 0.5), (x + 0.018, 1.5), (x, 1.5)], "equip")
    panel([(1.12, 1.52), (1.32, 1.52), (1.32, 2.28), (1.12, 2.28)], "vgreen", 0.02)
    panel([(0.84, 1.8), (1.6, 1.8), (1.6, 2.0), (0.84, 2.0)], "vgreen", 0.021)
    b.poly([(4.47, -0.86, 2.53), (4.47, 0.86, 2.53), (5.27, 0.92, 1.58), (5.27, -0.92, 1.58)][::-1], "dglass")
    for s in (-1, 1):
        b.box(5.9, 6.2, s * 0.78 - 0.16, s * 0.78 + 0.16, 0.92, 1.12, "head")
        b.box(-0.03, 0.05, s * 0.85 - 0.08, s * 0.85 + 0.08, 0.95, 1.5, "tail")
        b.box(4.85, 5.05, s * 1.08 - 0.12, s * 1.08 + 0.12, 1.5, 1.8, "black")
    b.box(6.1, 6.24, -0.95, 0.95, 0.4, 0.68, "equip")
    b.box(-0.1, 0.05, -0.95, 0.95, 0.4, 0.55, "equip")
    b.box(4.0, 4.28, -0.7, 0.7, 2.7, 2.84, "blue")
    b.box(0.25, 0.42, -0.6, 0.6, 2.68, 2.8, "blue")
    b.put("kit", loc, turn)
    for x in (1.25, 5.0):
        for r, w, m in ((0.44, 1.98, "black"), (0.36, 2.06, "tyre"), (0.22, 2.1, "chrome")):
            bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=r, depth=w, rotation=(math.pi / 2, 0, turn))
            o = bpy.context.object
            o.location = Vector(loc) + Vector((math.cos(turn) * x, math.sin(turn) * x, 0.37 if r > 0.3 else 0.37))
            o.data.materials.append(M[m])


ambulance((EX - 7.2, -12.6, 0.02), math.radians(8))


# ---- trees and planting ----
def tree(height):
    b, tips = Build(), []

    def limb(p, d, length, r, depth):
        q = p + d * length
        side = d.orthogonal().normalized()
        up = d.cross(side)
        ring = lambda c, rad: [tuple(c + (side * math.cos(a) + up * math.sin(a)) * rad) for a in (k * math.tau / 6 for k in range(6))]
        lo, hi = ring(p, r), ring(q, r * 0.68)
        for k in range(6):
            b.poly([lo[k], lo[(k + 1) % 6], hi[(k + 1) % 6], hi[k]], "bark")
        if depth <= 2:
            tips.extend([p.lerp(q, 0.5), q])
        if depth:
            for k in range(random.choice([2, 3, 3])):
                nd = (d + Vector((random.uniform(-0.75, 0.75), random.uniform(-0.75, 0.75), random.uniform(-0.1, 0.45)))).normalized()
                limb(q, nd, length * random.uniform(0.62, 0.82), r * 0.62, depth - 1)
    limb(Vector((0, 0, 0)), Vector((0.02, 0.01, 1)).normalized(), height * 0.32, height * 0.016, 5)
    for t in tips:
        for _ in range(max(4, int(9000 / len(tips)))):
            c = t + Vector((random.gauss(0, 0.32), random.gauss(0, 0.32), random.gauss(0, 0.26)))
            u = Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-1, 0.4))).normalized() * random.uniform(0.09, 0.15)
            w = u.orthogonal().normalized() * u.length * 0.5
            b.poly([tuple(c - u), tuple(c + w), tuple(c + u), tuple(c - w)], random.choice(["leaf", "leaf", "leafb"]))
    return b.mesh("tree")


TREES = [tree(9), tree(8), tree(10)]
for i, (x, y) in enumerate([(-56, 1), (-46, 0), (-36, -1), (-26, -1.5), (-17.5, -1.5), (-1.5, 1), (3, 5), (-3.5, 20), (EX + 29, -6), (EX + 34, 0), (-70, 4)]):
    place(TREES[i % 3], (x, y, 0.1), random.uniform(0, 6), random.uniform(0.75, 1.0))
    if y < 6:  # a small light at the foot of each
        sp = bpy.data.lights.new("up", "SPOT")
        sp.energy, sp.color, sp.spot_size, sp.shadow_soft_size = 1500, (1.0, 0.80, 0.55), 1.5, 0.12
        so = bpy.data.objects.new("up", sp)
        scene.collection.objects.link(so)
        so.location, so.rotation_euler = (x + 0.9, y - 1.1, 0.3), (math.radians(168), 0, 0)
b = Build()
for x0, x1, y in ((-58, -36, -3), (-34, -24, -3.4), (-5.5, 6, -3)):
    b.box(x0, x1, y, y + 1.6, 0.1, 0.5, "kerb")
    x = x0 + 0.1
    while x < x1 - 0.1:
        for yy in (0.15, 0.55, 0.95):
            for _ in range(42):
                c = Vector((x + random.uniform(0, 0.4), y + yy + random.uniform(0, 0.5), 0.5 + random.uniform(0, 0.55)))
                u = Vector((random.uniform(-1, 1), random.uniform(-1, 1), random.uniform(-0.2, 1))).normalized() * 0.075
                w = u.orthogonal().normalized() * 0.04
                b.poly([tuple(c - u), tuple(c + w), tuple(c + u), tuple(c - w)], random.choice(["leaf", "hedge", "leafb"]))
        x += 0.4
    b.box(x0 + 0.1, x1 - 0.1, y + 0.15, y + 1.45, 0.45, 0.8, "hedge")

# ---- street: wet asphalt, kerb, crossing, lamps ----
b.box(-160, 180, -14, 60, -0.2, 0.0, "kerb")
b.box(-160, 180, -14.3, -14, -0.2, 0.02, "kerb")
for k in range(-22, 26):
    b.box(k * 7, k * 7 + 3.2, -29.1, -28.95, -0.16, -0.148, "line")
b.box(-160, 180, -15.2, -15.08, -0.16, -0.148, "line")
for k in range(9):
    b.box(TX + 7.2 + k * 1.1, TX + 7.8 + k * 1.1, -26, -16, -0.16, -0.148, "line")
for x in (-52, -28, -14.5, 36, 66):
    b.box(x - 0.06, x + 0.06, -12.6, -12.48, 0, 6.2, "bronze")
    b.box(x - 0.1, x + 0.1, -14.4, -12.5, 6.15, 6.25, "bronze")
    b.box(x - 0.08, x + 0.08, -14.3, -13.7, 6.12, 6.15, "down")
for k in range(12):  # low bollard lights along the walk to the door
    for x in (TX + 6.4, TX + 17.4):
        if k < 4:
            b.box(x, x + 0.14, -12 + k * 2.2, -11.86 + k * 2.2, 0, 0.9, "bronze")
            b.box(x - 0.005, x + 0.145, -12.005 + k * 2.2, -11.855 + k * 2.2, 0.72, 0.8, "warm")
b.put("street")
road = mat("road", (0.115, 0.118, 0.125), 0.5)
nt = road.node_tree
bs = nt.nodes["Principled BSDF"]
geo, big, fine = nt.nodes.new("ShaderNodeNewGeometry"), nt.nodes.new("ShaderNodeTexNoise"), nt.nodes.new("ShaderNodeTexNoise")
big.inputs["Scale"].default_value, big.inputs["Detail"].default_value = 0.16, 5
fine.inputs["Scale"].default_value, fine.inputs["Detail"].default_value = 14, 6
ramp = nt.nodes.new("ShaderNodeValToRGB")  # puddles where the big noise is low
ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.42, (0.035, 0.035, 0.035, 1)
ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.62, (0.34, 0.34, 0.34, 1)
bump, mul = nt.nodes.new("ShaderNodeBump"), nt.nodes.new("ShaderNodeMath")
mul.operation, mul.inputs[1].default_value, bump.inputs["Distance"].default_value = "MULTIPLY", 0.7, 0.012
for a, c in ((geo.outputs["Position"], big.inputs["Vector"]), (geo.outputs["Position"], fine.inputs["Vector"]), (big.outputs["Fac"], ramp.inputs["Fac"]),
             (ramp.outputs["Color"], bs.inputs["Roughness"]), (ramp.outputs["Color"], mul.inputs[0]), (mul.outputs[0], bump.inputs["Strength"]),
             (fine.outputs["Fac"], bump.inputs["Height"]), (bump.outputs["Normal"], bs.inputs["Normal"])):
    nt.links.new(a, c)
M["road"] = road
b = Build()
b.box(-300, 320, -160, -14.3, -0.4, -0.16, "road")
b.put("road")

# ---- the town behind, small and hazy ----
M["far"], M["farlit"], M["farcool"] = mat("far", (0.13, 0.16, 0.22), 0.9, emit=0.06), mat("farlit", (1.0, 0.76, 0.46), emit=0.4), mat("farcool", (0.75, 0.86, 1.0), emit=0.25)
b = Build()
for k in range(85):
    x, y = random.uniform(-230, 330), random.uniform(170, 330)
    w, h = random.uniform(9, 22), random.uniform(8, 26) * (1.7 if random.random() < 0.12 else 1)
    b.box(x, x + w, y, y + 14, 0, h, "far")
    for _ in range(int(w * h * 0.09)):
        px, pz = x + 0.6 + 1.5 * random.randrange(max(1, int(w / 1.5) - 1)), 1 + 3 * random.randrange(max(1, int(h / 3)))
        b.poly([(px, y - 0.05, pz), (px + 0.6, y - 0.05, pz), (px + 0.6, y - 0.05, pz + 0.7), (px, y - 0.05, pz + 0.7)], random.choice(["farlit", "farlit", "farcool"]))
b.put("town")

# ---- sky: the last of the night, first light low behind the clinic ----
world = bpy.data.worlds.new("sky")
scene.world = world
world.use_nodes = True
nt = world.node_tree
N = lambda t: nt.nodes.new("ShaderNode" + t)
coord, split, ramp, bg = N("TexCoord"), N("SeparateXYZ"), N("ValToRGB"), nt.nodes["Background"]
nt.links.new(coord.outputs["Generated"], split.inputs[0])
nt.links.new(split.outputs["Z"], ramp.inputs[0])
stops = [(0.0, (0.80, 0.52, 0.38)), (0.05, (0.62, 0.50, 0.50)), (0.12, (0.33, 0.40, 0.55)), (0.24, (0.15, 0.24, 0.42)), (0.45, (0.07, 0.125, 0.26)), (0.8, (0.03, 0.06, 0.15))]
els = ramp.color_ramp.elements
while len(els) < len(stops):
    els.new(0.5)
for el, (p, c) in zip(els, stops):
    el.position, el.color = p, (*lin(c), 1)
ramp.color_ramp.interpolation = "EASE"
stretch, noise, cr, mix = N("Mapping"), N("TexNoise"), N("ValToRGB"), N("Mix")
stretch.inputs["Scale"].default_value = (1.4, 1.4, 7)
noise.inputs["Scale"].default_value, noise.inputs["Detail"].default_value, noise.inputs["Roughness"].default_value = 1.6, 9, 0.58
cr.color_ramp.elements[0].position, cr.color_ramp.elements[1].position = 0.50, 0.78
cr.color_ramp.elements[1].color = (0.55, 0.55, 0.55, 1)
mix.data_type = "RGBA"
mix.inputs[7].default_value = (*lin((0.26, 0.29, 0.38)), 1)
nt.links.new(coord.outputs["Generated"], stretch.inputs[0])
nt.links.new(stretch.outputs[0], noise.inputs["Vector"])
nt.links.new(noise.outputs["Fac"], cr.inputs[0])
nt.links.new(cr.outputs[0], mix.inputs[0])
nt.links.new(ramp.outputs[0], mix.inputs[6])
nt.links.new(mix.outputs[2], bg.inputs["Color"])
bg.inputs["Strength"].default_value = 0.9

for loc, aim, e, col, size in (((-75, -70, 60), (5, 5, 14), 30000, (0.55, 0.70, 1.0), 40), ((95, 40, 22), (30, 8, 18), 30000, (1.0, 0.66, 0.46), 25)):
    li = bpy.data.lights.new("sky", "AREA")
    li.energy, li.color, li.size = e, col, size
    lo = bpy.data.objects.new("sky", li)
    scene.collection.objects.link(lo)
    lo.location, lo.rotation_euler = loc, (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    lo.visible_glossy = lo.visible_camera = False

sun = bpy.data.lights.new("sun", "SUN")
sun.color, sun.angle = (1.0, 0.68, 0.40), math.radians(1.5)
so = bpy.data.objects.new("sun", sun)
scene.collection.objects.link(so)
so.rotation_euler = (Vector((0, 0, 0)) - Vector((60, -42, 15))).to_track_quat("-Z", "Y").to_euler()

MORNING = [(1.0, 0.80, 0.60), (1.0, 0.82, 0.68), (0.84, 0.82, 0.84), (0.58, 0.71, 0.87), (0.38, 0.57, 0.81), (0.24, 0.44, 0.72)]
CLOUD = ((0.26, 0.29, 0.38), (1.0, 0.88, 0.80))


def soft(a, b, t):
    t = min(1, max(0, (t - a) / (b - a)))
    return t * t * (3 - 2 * t)


def light(t):
    """0 is before dawn, 1 is morning"""
    m = soft(0.30, 1.0, t)
    blend = lambda a, b: (*(x + (y - x) * m for x, y in zip(lin(a), lin(b))), 1)
    for el, (_, night), day in zip(els, stops, MORNING):
        el.color = blend(night, day)
    mix.inputs[7].default_value = blend(*CLOUD)
    bg.inputs["Strength"].default_value = 0.9 - 0.05 * m
    town = M["far"].node_tree.nodes["Principled BSDF"]  # the town pales in the morning haze and its lights go out
    town.inputs["Base Color"].default_value = blend((0.13, 0.16, 0.22), (0.60, 0.63, 0.70))
    town.inputs["Emission Color"].default_value = blend((0.13, 0.16, 0.22), (0.78, 0.74, 0.76))
    town.inputs["Emission Strength"].default_value = 0.06 + 0.32 * m
    M["farlit"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 0.4 * (1 - 0.5 * m)
    sun.energy = 9 * soft(0.55, 1.0, t)
    scene.view_settings.exposure = 0.75 - 0.35 * m
    CLOCK.outputs[0].default_value = t


# ---- camera: standing across the road, then over the crossing to the door; always level, like an architect's photograph ----
cam = bpy.data.cameras.new("cam")
co = bpy.data.objects.new("cam", cam)
scene.collection.objects.link(co)
scene.camera = co
# where it stands, how far it turns, the lens and how much sky: at the start and at the end
PATHS = {"wide": (((-6, -74, 2.1), -9, 27, 0.19), ((9.5, -34, 2.0), -2, 25, 0.185)),
         "tall": (((6, -92, 2.1), -9, 36, 0.30), ((19, -60, 2.0), -2.5, 30, 0.36))}


def stand(shape, t):
    (p, turn, lens, up), (q, turn2, lens2, up2) = PATHS[shape]
    e = soft(0, 1, t)
    co.location = Vector(p).lerp(Vector(q), e)
    co.rotation_euler = (math.pi / 2, 0, math.radians(turn + (turn2 - turn) * e))
    cam.lens, cam.shift_y = lens + (lens2 - lens) * e, up + (up2 - up) * e


light(0)
stand("wide", 0)

scene.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
for kind in ("OPTIX", "CUDA", "HIP", "ONEAPI"):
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
scene.cycles.samples, scene.cycles.use_denoising, scene.cycles.use_light_tree = SAMPLES, True, True
scene.cycles.sample_clamp_indirect, scene.cycles.max_bounces, scene.cycles.transparent_max_bounces = 4, 7, 12
scene.cycles.adaptive_threshold = 0.02
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = WIDTH, WIDTH * 9 // 16, 100
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.render.image_settings.file_format = "PNG"
scene.render.filepath = OUT
if len(ARGS) > 3:
    shape, n = ARGS[3], int(ARGS[4])
    if shape == "tall":
        scene.render.resolution_x, scene.render.resolution_y = WIDTH, WIDTH * 16 // 9
    scene.render.use_persistent_data = True
    for i in [int(k) for k in ARGS[5].split(",")] if len(ARGS) > 5 else range(n):
        OUT_I = os.path.join(OUT, f"{shape}-{i:02d}.png")
        if os.path.exists(OUT_I):
            continue  # a stopped run carries on where it was
        light(i / (n - 1))
        stand(shape, i / (n - 1))
        scene.render.filepath = OUT_I
        bpy.ops.render.render(write_still=True)
else:
    bpy.ops.render.render(write_still=True)
print("campus rendered", scene.cycles.device, prefs.compute_device_type)

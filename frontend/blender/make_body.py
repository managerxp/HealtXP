# Builds the see-through body and its organs for the patient's report page: src/assets/models/body.glb.
# Run:  blender --background --python blender/make_body.py      (from the frontend folder)
# Stylised, not anatomically exact. App coordinates: x right of the screen (the patient's left), y up, z to the viewer.
import bpy, math, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from shapes import ball, tube, make

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "src", "assets", "models", "body.glb")


def body(bm):
    ball(bm, (0, 4.3, 0), 0.62, (0.95, 1.15, 1))
    tube(bm, [(0, 3.75, 0, 0.3), (0, 3.2, 0, 0.3)])
    # trunk: wide chest, narrower waist, hips
    tube(bm, [(0, 2.75, 0, 0.85), (0, 2.1, 0, 0.95), (0, 0.9, 0, 0.78), (0, -0.2, 0, 0.9), (0, -0.7, 0, 0.82)], (1.3, 1, 0.68), 0.2)
    for s in (-1, 1):
        tube(bm, [(s * 0.55, 2.95, 0, 0.36), (s * 1.38, 2.62, 0, 0.36), (s * 1.66, 1.35, 0, 0.26), (s * 1.92, 0.15, 0.05, 0.2), (s * 2.05, -0.5, 0.1, 0.17), (s * 2.1, -0.85, 0.12, 0.14)])
        tube(bm, [(s * 0.55, -0.8, 0, 0.55), (s * 0.66, -2.6, 0, 0.36), (s * 0.7, -4.3, -0.03, 0.22), (s * 0.73, -4.85, 0.05, 0.17), (s * 0.78, -4.95, 0.42, 0.16)])


def heart(bm):  # two lower chambers coming to a point, two upper ones on top
    tube(bm, [(0.16, 2.08, 0.24, 0.27), (0.32, 1.82, 0.32, 0.22), (0.5, 1.52, 0.38, 0.07)])
    ball(bm, (0.3, 2.04, 0.2), 0.25)
    ball(bm, (-0.02, 2.06, 0.2), 0.2, (0.9, 1.15, 1))
    ball(bm, (0.36, 2.24, 0.06), 0.15)


def lung(side):
    def build(bm):  # narrow at the top, broad and hollow underneath; the left one makes room for the heart
        low = 0.7 if side < 0 else 0.8
        tube(bm, [(side * 0.36, 2.9, -0.05, 0.13), (side * 0.52, 2.55, -0.05, 0.3), (side * 0.64, 2.05, -0.05, 0.43), (side * low, 1.55, -0.05, 0.4 if side < 0 else 0.34)], (0.95, 1, 0.82), 0.18)
        ball(bm, (side * (0.82 if side < 0 else 0.92), 1.38, -0.08), 0.24, (1, 0.8, 1))
    return build


def windpipe(bm):  # the windpipe with its rings, branching into the lungs
    for i in range(16):
        ball(bm, (0, 3.35 - i * 0.052, 0.03), 0.085, (1, 0.34, 1))
    tube(bm, [(0, 3.4, 0.03, 0.06), (0, 2.55, 0, 0.06)])
    for s in (-1, 1):
        tube(bm, [(0, 2.58, 0, 0.065), (s * 0.3, 2.34, -0.03, 0.05), (s * 0.55, 2.1, -0.03, 0.035)])
        for dx, dy in ((0.14, 0.24), (0.2, -0.08), (0.02, -0.3)):
            tube(bm, [(s * 0.34, 2.3, -0.03, 0.03), (s * (0.55 + dx), 2.1 + dy, -0.03, 0.015)])


def liver(bm):
    tube(bm, [(-0.74, 1.1, 0.05, 0.36), (-0.34, 1.2, 0.18, 0.31), (0.1, 1.3, 0.22, 0.18), (0.44, 1.38, 0.2, 0.06)], (1, 0.8, 0.9), 0.18)
    ball(bm, (-0.72, 0.94, 0.04), 0.27, (0.9, 1, 1))


def gallbladder(bm):
    tube(bm, [(-0.3, 1.02, 0.36, 0.05), (-0.36, 0.84, 0.44, 0.11)])


def stomach(bm):
    tube(bm, [(0.14, 1.62, -0.02, 0.07), (0.24, 1.36, 0.05, 0.09), (0.46, 1.3, 0.1, 0.24), (0.58, 1.08, 0.14, 0.26), (0.44, 0.84, 0.18, 0.2), (0.2, 0.72, 0.2, 0.11), (0.0, 0.74, 0.16, 0.08), (-0.12, 0.66, 0.1, 0.08)])


def spleen(bm):
    tube(bm, [(0.82, 1.42, -0.2, 0.14), (0.92, 1.18, -0.2, 0.17), (0.86, 0.96, -0.18, 0.1)], (0.8, 1, 0.9))


def pancreas(bm):
    tube(bm, [(-0.28, 0.56, 0.02, 0.16), (0.05, 0.66, 0.02, 0.11), (0.4, 0.73, -0.08, 0.1), (0.68, 0.86, -0.16, 0.06)])


def kidney(side):
    def build(bm):
        y = 0.55 if side > 0 else 0.42
        tube(bm, [(side * 0.56, y + 0.25, -0.3, 0.16), (side * 0.66, y, -0.3, 0.19), (side * 0.56, y - 0.25, -0.3, 0.16)], (0.95, 1, 0.75))
        tube(bm, [(side * 0.48, y - 0.02, -0.28, 0.06), (side * 0.3, y - 0.3, -0.2, 0.03), (side * 0.12, -0.68, 0.05, 0.03)])
    return build


def colon(bm):  # the large bowel framing the small one, pinched into its pouches
    path = [(-0.6, -0.55, 0.08), (-0.66, -0.15, 0.1), (-0.66, 0.28, 0.12), (-0.3, 0.34, 0.26), (0.1, 0.24, 0.3), (0.45, 0.36, 0.2), (0.67, 0.4, 0.04), (0.66, -0.05, 0.05), (0.6, -0.42, 0.08), (0.3, -0.6, 0.12), (0.05, -0.64, 0.05)]
    points = []
    for a, b in zip(path, path[1:]):
        for i in range(3):
            p = [a[k] + (b[k] - a[k]) * i / 3 for k in range(3)]
            points.append(p)
    for i, p in enumerate(points):
        ball(bm, p, 0.125 if i % 2 == 0 else 0.095)
    tube(bm, [(*p, 0.09) for p in points])


def gut(bm):  # the small bowel folded back and forth inside the frame
    path = []
    for row in range(6):
        y = 0.08 - row * 0.115
        xs = [-0.44, -0.22, 0.0, 0.22, 0.44]
        for i, x in enumerate(xs if row % 2 == 0 else xs[::-1]):
            path.append((x * (1 - row * 0.05), y + 0.035 * math.sin(i * 2.6 + row), 0.15 + 0.09 * math.sin(i * 1.9 + row * 2.1), 0.062))
    tube(bm, path, step=0.3)


def bladder(bm):
    ball(bm, (0, -0.82, 0.16), 0.22, (1.1, 0.9, 0.9))


def thyroid(bm):
    for s in (-1, 1):
        tube(bm, [(s * 0.1, 3.3, 0.17, 0.05), (s * 0.17, 3.15, 0.18, 0.09), (s * 0.1, 3.0, 0.19, 0.055)])
    tube(bm, [(-0.12, 3.1, 0.2, 0.035), (0.12, 3.1, 0.2, 0.035)])


def vessels(bm):  # arteries: the arch out of the heart, then to head, arms, organs and legs
    tube(bm, [(0.16, 2.18, 0.18, 0.1), (0.1, 2.52, 0.12, 0.095), (0.2, 2.68, -0.02, 0.085), (0.24, 2.46, -0.18, 0.08), (0.06, 1.4, -0.22, 0.07), (0.0, -0.22, -0.12, 0.062)])
    for s in (-1, 1):
        tube(bm, [(0.1, 2.62, 0.06, 0.05), (s * 0.13, 3.0, 0.02, 0.038), (s * 0.14, 3.6, -0.02, 0.032), (s * 0.24, 4.2, 0.0, 0.022)])
        tube(bm, [(0.12, 2.64, 0.04, 0.052), (s * 0.7, 2.8, -0.02, 0.044), (s * 1.36, 2.5, 0.02, 0.04), (s * 1.66, 1.35, 0.04, 0.032), (s * 1.9, 0.2, 0.09, 0.025), (s * 2.06, -0.6, 0.14, 0.02)])
        tube(bm, [(0.0, -0.22, -0.12, 0.062), (s * 0.46, -0.86, 0.06, 0.05), (s * 0.62, -2.6, 0.04, 0.038), (s * 0.7, -4.6, 0.02, 0.022)])
        tube(bm, [(0.02, 0.56, -0.18, 0.04), (s * 0.45, 0.52, -0.28, 0.035)])  # to the kidneys


def veins(bm):  # veins running beside them, and the vessel from heart to lungs
    tube(bm, [(-0.08, 2.1, 0.14, 0.09), (-0.13, 2.5, 0.06, 0.08), (-0.1, 2.9, 0.02, 0.065)])
    tube(bm, [(-0.08, 1.92, 0.08, 0.085), (-0.16, 1.4, -0.14, 0.072), (-0.14, -0.22, -0.1, 0.064)])
    tube(bm, [(0.2, 2.12, 0.34, 0.095), (0.26, 2.38, 0.24, 0.085)])
    for s in (-1, 1):
        tube(bm, [(0.26, 2.38, 0.24, 0.07), (s * 0.55, 2.3, 0.0, 0.05)])
        tube(bm, [(-0.1, 2.85, 0.02, 0.05), (s * 0.24, 3.1, 0.06, 0.038), (s * 0.24, 3.65, 0.02, 0.03), (s * 0.33, 4.15, 0.0, 0.02)])
        tube(bm, [(-0.1, 2.75, 0.02, 0.05), (s * 0.7, 2.7, 0.04, 0.04), (s * 1.28, 2.42, 0.08, 0.036), (s * 1.56, 1.35, 0.1, 0.028), (s * 1.8, 0.2, 0.15, 0.022), (s * 1.96, -0.6, 0.18, 0.018)])
        tube(bm, [(-0.14, -0.22, -0.1, 0.064), (s * 0.34, -0.92, 0.1, 0.048), (s * 0.48, -2.6, 0.08, 0.036), (s * 0.6, -4.6, 0.08, 0.02)])


def bones(bm):
    for i in range(22):  # the backbone, one bone at a time
        y = 3.5 - i * 0.185
        ball(bm, (0, y, -0.45), 0.105 + 0.004 * i, (1, 0.62, 0.9))
    for i in range(9):  # ribs: from the back, round the side, to the front
        y, w = 2.82 - i * 0.2, 0.62 + 0.4 * math.sin(math.pi * min(1, (i + 1.5) / 9))
        for s in (-1, 1):
            path = [(s * 0.1, y, -0.47, 0.035), (s * w * 0.8, y - 0.05, -0.4, 0.033), (s * w, y - 0.2, -0.05, 0.033), (s * w * 0.85, y - 0.34, 0.3, 0.032)]
            if i < 7:
                path.append((s * 0.12, y - 0.3 if i < 5 else y - 0.12, 0.52, 0.03))
            tube(bm, path, step=0.5)
    tube(bm, [(0, 2.72, 0.5, 0.09), (0, 1.72, 0.55, 0.075), (0, 1.4, 0.54, 0.04)], (1, 1, 0.45))
    for s in (-1, 1):
        tube(bm, [(0, 2.76, 0.48, 0.05), (s * 0.55, 2.88, 0.36, 0.045), (s * 1.18, 2.9, 0.02, 0.055)])  # collar bone
        tube(bm, [(s * 1.3, 2.62, 0, 0.13), (s * 1.42, 2.3, 0, 0.065), (s * 1.66, 1.45, 0, 0.06), (s * 1.7, 1.3, 0, 0.09)])
        for dz in (-0.07, 0.07):
            tube(bm, [(s * 1.71, 1.2, dz, 0.055), (s * 1.91, 0.2, 0.04 + dz, 0.038), (s * 2.02, -0.42, 0.09 + dz, 0.05)])
        for k in (-1, 0, 1):
            tube(bm, [(s * 2.05, -0.55, 0.1 + k * 0.05, 0.028), (s * (2.11 + k * 0.03), -0.95, 0.12 + k * 0.08, 0.02)])
        tube(bm, [(s * 0.12, -0.3, -0.45, 0.12), (s * 0.72, 0.08, -0.28, 0.1), (s * 0.92, -0.2, -0.08, 0.075), (s * 0.66, -0.72, 0.05, 0.11), (s * 0.3, -0.95, 0.2, 0.065), (0, -1.0, 0.24, 0.07)])  # hip
        tube(bm, [(s * 0.5, -0.78, 0, 0.13), (s * 0.74, -1.0, 0, 0.11), (s * 0.66, -2.5, 0, 0.08), (s * 0.66, -2.7, 0.02, 0.15)])
        tube(bm, [(s * 0.66, -2.92, 0.02, 0.14), (s * 0.69, -3.2, 0, 0.075), (s * 0.73, -4.65, 0.02, 0.055), (s * 0.73, -4.8, 0.05, 0.09)])
        tube(bm, [(s * 0.82, -3.0, -0.08, 0.045), (s * 0.84, -4.8, -0.03, 0.045)])
        tube(bm, [(s * 0.74, -4.92, 0.05, 0.09), (s * 0.79, -5.0, 0.5, 0.055)])


bpy.ops.wm.read_factory_settings(use_empty=True)
make("body", body, voxel=0.06, smooth=14, keep=0.22)
make("bones", bones, voxel=0.022, smooth=3, keep=0.16)
make("heart", heart, voxel=0.022, smooth=8, keep=0.35, creases=[((0.22, 1.95, 0.3), (0.85, 0.52, 0), 0.05, 0.035), ((0.2, 2.13, 0.3), (-0.3, 0.95, 0), 0.05, 0.035)])
make("lungL", lung(1), voxel=0.028, smooth=8, keep=0.3, bumps=0.008, bump_size=11, creases=[((0.65, 1.95, 0), (0.45, 0.8, 0.4), 0.06, 0.05)], dents=[((0.5, 1.5, 0.3), 0.45, 0.2)])
make("lungR", lung(-1), voxel=0.028, smooth=8, keep=0.3, bumps=0.008, bump_size=11, creases=[((-0.65, 1.85, 0), (-0.45, 0.8, 0.4), 0.06, 0.05), ((-0.65, 2.22, 0), (0.05, 1, 0.12), 0.055, 0.045)])
make("windpipe", windpipe, voxel=0.014, smooth=2, keep=0.25)
make("liver", liver, voxel=0.025, smooth=12, creases=[((-0.14, 1.25, 0.3), (1, 0.25, 0), 0.05, 0.04)])
make("gallbladder", gallbladder, voxel=0.018, smooth=4)
make("stomach", stomach, voxel=0.025, smooth=8)
make("spleen", spleen, voxel=0.022, smooth=8)
make("pancreas", pancreas, voxel=0.018, smooth=3, keep=0.35, bumps=0.026, bump_size=15)
make("kidneyL", kidney(1), voxel=0.018, smooth=6, dents=[((0.43, 0.55, -0.28), 0.2, 0.09)])
make("kidneyR", kidney(-1), voxel=0.018, smooth=6, dents=[((-0.43, 0.42, -0.28), 0.2, 0.09)])
make("colon", colon, voxel=0.022, smooth=3, keep=0.25)
make("gut", gut, voxel=0.018, smooth=3, keep=0.18)
make("bladder", bladder, voxel=0.022)
make("thyroid", thyroid, voxel=0.014, smooth=3)
make("vessels", vessels, voxel=0.014, smooth=2, keep=0.14)
make("veins", veins, voxel=0.014, smooth=2, keep=0.14)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_materials="NONE", export_texcoords=False)
print("WROTE", OUT, os.path.getsize(OUT), "bytes")

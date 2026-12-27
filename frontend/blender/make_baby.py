# Builds the baby at four stages for the pregnancy picture: src/assets/models/baby.glb.
# Run:  blender --background --python blender/make_baby.py      (from the frontend folder)
# Stylised, not anatomically exact. All four are drawn the same height; the app sets the size for the week.
import bpy, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from shapes import ball, tube, make

OUT = os.path.join(HERE, "..", "src", "assets", "models", "baby.glb")


def embryo(bm):  # about 8 weeks: a big head, a curved back that ends in a tip, buds for arms and legs
    ball(bm, (-0.15, 0.85, 0), 0.95)
    tube(bm, [(0.25, 0.55, 0, 0.7), (0.75, -0.25, 0, 0.62), (0.45, -1.15, 0, 0.45), (-0.25, -1.35, 0, 0.25), (-0.55, -0.95, 0, 0.1)])
    for s in (-1, 1):
        tube(bm, [(0.25, -0.05, s * 0.45, 0.22), (-0.35, -0.2, s * 0.6, 0.16)])
        tube(bm, [(0.25, -0.85, s * 0.3, 0.2), (-0.25, -0.7, s * 0.45, 0.15)])


def baby(head, trunk, limb):  # a curled baby; the numbers set how big the head is and how plump it is
    def build(bm):
        ball(bm, (-0.25, 1.15, 0), head, (1, 1.04, 0.95))
        ball(bm, (-0.25 - head * 0.93, 1.0, 0), head * 0.16)  # nose
        ball(bm, (-0.05, 1.15, head * 0.93), head * 0.14, (0.8, 1.2, 0.5))  # ear
        tube(bm, [(0.05, 0.45, 0, trunk * 0.8), (0.45, -0.35, 0, trunk), (0.2, -1.1, 0, trunk * 0.9)])
        for s in (-1, 1):
            z = s * trunk * 0.85
            tube(bm, [(0.1, 0.25, z, limb * 1.15), (-0.2, -0.45, z * 1.15, limb * 0.85), (-0.85, 0.15, z * 0.8, limb * 0.6)])  # arm, hand near the face
            ball(bm, (-0.92, 0.25, z * 0.75), limb * 0.85)
            tube(bm, [(0.15, -1.15, z * 0.8, limb * 1.5), (-0.75, -0.6, z, limb), (-0.35, -1.55, z * 0.8, limb * 0.7), (-0.75, -1.7, z * 0.7, limb * 0.55)])  # thigh, shin, foot
    return build


def hands(build, limb):  # little fingers at the end of each arm
    def both(bm):
        build(bm)
        for s in (-1, 1):
            for k in (-1, 0, 1):
                z = s * 0.5 * 0.75 + k * limb * 0.42
                tube(bm, [(-0.9, 0.27, z, limb * 0.34), (-1.0 - limb * 0.6, 0.38 + k * limb * 0.25, z, limb * 0.24)])
    return both


bpy.ops.wm.read_factory_settings(use_empty=True)
make("w8", embryo, voxel=0.035, smooth=18, keep=0.6)
make("w14", baby(1.02, 0.45, 0.14), voxel=0.026, smooth=22, keep=0.55)
make("w22", hands(baby(0.9, 0.55, 0.19), 0.19), voxel=0.026, smooth=22, keep=0.55)
make("w34", hands(baby(0.84, 0.68, 0.25), 0.25), voxel=0.026, smooth=24, keep=0.55)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_materials="NONE", export_texcoords=False)
print("WROTE", OUT, os.path.getsize(OUT), "bytes")

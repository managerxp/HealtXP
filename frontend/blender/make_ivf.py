# Builds the womb, tubes and ovaries for the IVF picture: src/assets/models/womb.glb.
# Run:  blender --background --python blender/make_ivf.py      (from the frontend folder)
import bpy, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from shapes import ball, tube, make

OUT = os.path.join(HERE, "..", "src", "assets", "models", "womb.glb")


def womb(bm):  # pear shaped, narrowing into the neck of the womb
    tube(bm, [(0, 0.55, 0, 1.15), (0, -0.25, 0, 0.95), (0, -1.25, 0, 0.45), (0, -1.9, 0, 0.36)], (1, 1, 0.75), 0.15)


def tubes(bm):
    for s in (-1, 1):
        tube(bm, [(s * 0.75, 1.1, 0, 0.17), (s * 1.5, 1.6, 0, 0.13), (s * 2.3, 1.5, 0, 0.14), (s * 2.95, 0.95, 0, 0.22), (s * 3.05, 0.55, 0, 0.26)])
        for dx, dy in ((-0.25, -0.35), (0.05, -0.45), (0.3, -0.25)):  # the fringe next to the ovary
            tube(bm, [(s * 3.05, 0.55, 0, 0.14), (s * (3.05 + dx), 0.55 + dy, 0.15, 0.06)])


def ovaries(bm):
    for s in (-1, 1):
        ball(bm, (s * 2.45, 0.1, 0), 0.55, (1.15, 0.85, 0.8))
        tube(bm, [(s * 1.9, 0.1, 0, 0.09), (s * 0.85, 0.35, 0, 0.08)])


bpy.ops.wm.read_factory_settings(use_empty=True)
make("womb", womb, voxel=0.045, smooth=10)
make("tubes", tubes, voxel=0.03, smooth=4)
make("ovaries", ovaries, voxel=0.035, smooth=4, bumps=0.035, bump_size=4)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_materials="NONE", export_texcoords=False)
print("WROTE", OUT, os.path.getsize(OUT), "bytes")

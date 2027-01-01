# First half of the lungs: turns the scanned surfaces into solid lobes, grows the small airways and vessels, and paints the cut face.
# Lobes, windpipe and large airways: 3D Reference Object Library, Human Reference Atlas (CC BY 4.0), adapted. The small airways and vessels are ours.
# python blender/lungs_prep.py <folder with the .glb files> <work.npz> <folder for the pictures>      then make_lungs.py
# Millimetres: x to the right of the picture (so the right lung has x below 0), y up, z to the front.
import json, os, struct, sys
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from make_skin import fine, mix, noise, step

SRC, WORK, PICS = sys.argv[1:4]
LOW, SIZE = np.array([-136.0, 362.0, -160.0]), (262, 268, 162)
front = lambda y: -84 - 24 * step(y, 500, 440)  # where the right lung is cut: further back lower down, where its airways run


def meshes(file):
    d = open(os.path.join(SRC, file + ".glb"), "rb").read(); n = struct.unpack("<I", d[12:16])[0]; js, body = json.loads(d[20:20 + n]), d[28 + n:]
    def column(i):
        a = js["accessors"][i]; v = js["bufferViews"][a["bufferView"]]; w = {"SCALAR": 1, "VEC3": 3}[a["type"]]; assert "byteStride" not in v or v["byteStride"] == 12
        return np.frombuffer(body, {5126: "<f4", 5123: "<u2", 5125: "<u4"}[a["componentType"]], a["count"] * w, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, w)
    out = {}
    for o in js["nodes"]:
        if "mesh" in o:
            assert not {"matrix", "translation", "rotation", "scale"} & set(o), o["name"]
            v, t, at = [], [], 0
            for q in js["meshes"][o["mesh"]]["primitives"]:
                v.append(column(q["attributes"]["POSITION"]) * 1000); t.append(column(q["indices"]).reshape(-1, 3).astype(np.int64) + at); at += len(v[-1])
            out[o["name"].replace("VH_F_", "")] = np.concatenate(v).astype(np.float32), np.concatenate(t)
    return out


M = {**meshes("lung-female"), **meshes("trachea-female"), **meshes("main-bronchus-female")}
one = lambda start: next(k for k in M if k.startswith(start))
LOBES = {"RU": ["right_apical_bronchop", "right_anterior_bronchop", "right_posterior_bronchop", "hilum_upper_R"], "RM": ["right_lateral_bronchop", "right_medial_bronchop", "hilum_middle_R"],
         "RL": ["right_superior_bronchop", "right_medial_basal_bronchop", "right_anterior_basal_bronchop", "right_lateral_basal_bronchop", "right_posterior_basal_bronchop", "hilum_lower_R"],
         "LU": ["left_apical_bronchop", "left_anterior_bronchop", "left_posterior_bronchop", "lingula_superior_bronchop", "lingula_inferior_bronchop", "hilum_upper_L"],
         "LL": ["left_superior_bronchop", "left_posterior_basal_bronchop", "left_anterior_basal_bronchop", "left_lateral_basal_bronchop", "left_medial_basal_bronchop", "hilum_lower_L"]}
lobe = np.zeros(SIZE, np.uint8)
for i, names in enumerate(LOBES.values()):
    shell = np.zeros(SIZE, bool)
    for v, t in (M[one(k)] for k in names):  # dots all over each triangle, then fill what they enclose
        a, b, c = v[t[:, 0]], v[t[:, 1]], v[t[:, 2]]
        n = np.ceil(np.max([np.linalg.norm(p - q, axis=1) for p, q in ((a, b), (b, c), (c, a))], 0) / 0.5).astype(int)
        for m in np.unique(n):
            s = n == m; u, w = np.meshgrid(np.arange(m + 1) / m, np.arange(m + 1) / m); q = u + w <= 1 + 1e-6; u, w = u[q][:, None], w[q][:, None]
            p = a[s][:, None] * (1 - u - w) + b[s][:, None] * u + c[s][:, None] * w
            shell[tuple(np.rint(p.reshape(-1, 3) - LOW).astype(int).T)] = True
    full = nd.binary_fill_holes(shell); assert full.sum() > 200000, i; lobe[full & (lobe == 0)] = i + 1
dist = np.stack([nd.distance_transform_edt(lobe != i).astype(np.float32) - nd.distance_transform_edt(lobe == i).astype(np.float32) for i in range(1, 6)])  # below 0 inside a lobe
dist = np.stack([nd.gaussian_filter(f, 1.0) for f in dist])

# ---- small airways: each branch heads for the middle of the tissue it feeds, then splits it in two ----
rng = np.random.default_rng(5)
carina = np.array([-8.0, 520, -82])
TIPS = []
for k, (v, _) in M.items():
    if k.startswith("right_") and k.endswith("bronchus") and not any(w in k for w in ("lobar", "main")):
        far = v[np.argmax(np.linalg.norm(v - carina, axis=1))]; TIPS.append(v[np.linalg.norm(v - far, axis=1) < 4].mean(0))
TIPS = np.array(TIPS)
p = np.stack([rng.uniform(-134, -14, 260000), rng.uniform(375, 590, 260000), rng.uniform(-140, -50, 260000)], 1)
inside = dist[:3][(slice(None), *np.rint(p - LOW).astype(int).T)].min(0)
flat_ = p.copy(); flat_[:, 2] = front(p[:, 1]); edge = dist[:3][(slice(None), *np.rint(flat_ - LOW).astype(int).T)].min(0)  # also inside the edge of the cut face behind it
off = p[:, 2] - front(p[:, 1]); p = p[(inside < -4) & (edge < -7) & (off > -2) & (off < 16)][:5200]
owner = cKDTree(TIPS).query(p)[1]
def grow(at, pts, r, way, out, line):
    c = pts.mean(0); d = c - at; far = np.linalg.norm(d)
    end = at + d * (0.5 if len(pts) > 6 else 0.9); mid = (at + end) / 2 + way * far * 0.07
    line = line + [(mid, r * 0.95), (end, r * 0.86)]
    if len(pts) < 3 or r < 0.3:
        out.append(line); return
    q = pts - end; axis = np.linalg.svd(q - q.mean(0), full_matrices=False)[2][0]; side = q @ axis > np.median(q @ axis); halves = [pts[side], pts[~side]]
    halves = [h for h in halves if len(h)]; d = d / max(far, 1e-6)
    big = np.argmin([np.linalg.norm(np.cross(h.mean(0) - end, d)) for h in halves])
    for i, h in enumerate(halves):
        grow(end, h, r * (0.84 if i == big else 0.72), d, out, line if i == big else [(end, r * 0.7)])
        line = line if i != big else [(end, r * 0.7)]
air, art, vein = [], [], []
for i, tip in enumerate(TIPS):
    mine = p[owner == i]
    if len(mine) > 20:
        d = tip - carina; grow(tip - 2 * d / np.linalg.norm(d), mine, 1.9, d / np.linalg.norm(d), air, [(tip - 2 * d / np.linalg.norm(d), 2.0)])
        s = tip + [1.5, 3.2, -1.5]; root = np.array([-38.0, 497, -90]); grow(s, mine[::5] + [1.3, 2.0, -1.2], 1.15, d / np.linalg.norm(d), art, [(root, 2.9), ((root + s) / 2 + [0, 3, -2], 2.3), (s, 1.5)])
q = p[rng.permutation(len(p))[:480]] + [-1.5, -2.0, -1.0]; root = np.array([-36.0, 478, -93])
for pick in (q[:, 1] > 505, (q[:, 1] <= 505) & (q[:, 1] > 462), q[:, 1] <= 462):
    grow(root, q[pick], 2.2, np.array([-1.0, 0, 0]), vein, [(root, 3.2)])
print("branches", len(air), len(art), len(vein))

# ---- the cut face, healthy and with pneumonia ----
K = 9  # dots to a millimetre
x, y = np.meshgrid((np.arange(128 * K) + 0.5) / K - 134, 592 - (np.arange(220 * K) + 0.5) / K); z = front(y) - 0.8
at = lambda f: nd.map_coordinates(f, np.stack([(x - LOW[0]), (y - LOW[1]), (z - LOW[2])]), order=1)
D = np.stack([at(f) for f in dist[:3]]); near = np.sort(D, 0); skin, seam = near[0], near[1] - near[0]
rgb = lambda s: np.array([(lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)(int(s[i:i + 2], 16) / 255) for i in (0, 2, 4)])
srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, 1) ** (1 / 2.4) - 0.055)
lay = lambda c, colour, t: c + (rgb(colour) - c) * t[..., None]
def cells(size, seed, wob=0.0):
    r = np.random.default_rng(seed); i, j = np.meshgrid(np.arange(-136 / size, 0 / size + 2), np.arange(368 / size, 596 / size)); pts = np.stack([i.ravel() + 0.5 * (np.rint(j.ravel()) % 2), j.ravel()], 1) + r.uniform(-0.42, 0.42, (i.size, 2))
    u, w = x / size + wob * noise(x * 0.3, y * 0.3, seed), y / size + wob * noise(x * 0.3, y * 0.3, seed + 1)
    d, k = cKDTree(pts).query(np.stack([u.ravel(), w.ravel()], 1), 2, workers=3); return d[:, 0].reshape(x.shape), (d[:, 1] - d[:, 0]).reshape(x.shape), r.random(len(pts))[k[:, 0]].reshape(x.shape)
d1, w1, k1 = cells(1.35, 1); d2, w2, k2 = cells(0.62, 2); _, w3, k3 = cells(11, 3, 0.5)
def face(ill):
    hole = np.clip(0.62 * step(w1, 0.06, 0.4) * step(d1, 0.75, 0.2) + 0.45 * step(w2, 0.08, 0.45), 0, 1)  # tiny air spaces, like a fine sponge
    c = mix(rgb("f2b3a4"), rgb("d9877a"), fine(x * 0.07, y * 0.07, 4)[..., None]); c = c * (0.94 + 0.1 * k3)[..., None]; c = lay(c, "8f3b38", 0.72 * hole)
    c = lay(c, "f7d3c6", 0.6 * step(w3, 0.05, 0.015))
    h = -0.16 * hole + 0.05 * step(w3, 0.05, 0.0)
    for size, seed, wall, room, keep in ((9.5, 21, "f1e3d6", "5a1f20", 0.55), (12.5, 22, "4d68a8", "26335f", 0.5), (13.5, 23, "c8433a", "6b1214", 0.5)):  # airways and vessels cut across
        q, _, k = cells(size, seed); r = (0.06 + 0.07 * k) * np.clip(1.3 - step(skin, -30, -6), 0.4, 1)
        on = (k < keep) * step(skin, -5, -8); c = lay(c, wall, on * step(q, r + 0.045, r + 0.03)); c = lay(c, room, on * step(q, r + 0.01, r - 0.01)); h = h * (1 - on * step(q, r + 0.05, r + 0.03)) - 0.5 * on * step(q, r + 0.01, r - 0.015)
    if ill:  # the air spaces of one part of the lower lobe are full of fluid
        m = step(np.hypot((x + 80) / 41, (y - 430) / 40) + 0.5 * (fine(x * 0.06, y * 0.06, 9) - 0.5), 1.05, 0.62) * step(D[2], 0.5, -1.5)
        solid = mix(rgb("8a2f2a"), rgb("bd7352"), fine(x * 0.35, y * 0.35, 12)[..., None]); solid = lay(solid, "ecd9a0", 0.75 * step(d1, 0.42, 0.2) * step(k1, 0.35, 0.5)); solid = lay(solid, "7a2320", 0.4 * step(w1, 0.14, 0.03)); solid = lay(solid, "f0cdb8", 0.5 * step(w3, 0.05, 0.015))
        c = c * (1 - 0.93 * m)[..., None] + solid * (0.93 * m)[..., None]; h = h * (1 - 0.85 * m) + 0.06 * m * step(d1, 0.5, 0.1)
    c = lay(c, "b4564f", 0.55 * step(seam, 2.4, 0.8)); c = lay(c, "f9ded2", 0.85 * step(seam, 0.9, 0.3))  # where two lobes meet
    c = lay(c, "f6c9bb", 0.85 * step(skin, -1.5, -0.5))
    return c, h
alpha = step(skin, 0.45, 0.15)
for name, ill in (("well", 0), ("ill", 1)):
    c, h = face(ill); Image.fromarray((np.dstack([np.clip(srgb(c), 0, 1), alpha]) * 255 + 0.5).astype(np.uint8)).save(os.path.join(PICS, f"cut-{name}.webp"), quality=86, method=6, exact=True)
    gy, gx = np.gradient(nd.gaussian_filter(h, 0.8) * K * 0.55); n = np.stack([-gx, gy, np.ones_like(h)], -1); n = n / np.linalg.norm(n, axis=-1, keepdims=True) * 0.5 + 0.5
    n = n.reshape(n.shape[0] // 2, 2, n.shape[1] // 2, 2, 3).mean((1, 3)); Image.fromarray((n * 255 + 0.5).astype(np.uint8)).save(os.path.join(PICS, f"cutn-{name}.webp"), quality=82, method=6)
flat = lambda lines: (np.concatenate([np.array([[*q, r] for q, r in l], np.float32) for l in lines]), np.array([len(l) for l in lines]))
out = {"dist": dist.astype(np.float16)}
for k, l in (("air", air), ("art", art), ("vein", vein)):
    out[k], out[k + "N"] = flat(l)
for k, (v, t) in M.items():
    if "bronchop" not in k and "hilum" not in k:
        out["v_" + k], out["t_" + k] = v, t
np.savez(WORK, **out)

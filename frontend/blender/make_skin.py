# A cut block of skin: its surface, its cut faces and how high it stands, for healthy skin and five problems. All of it is drawn here.
# python blender/make_skin.py <folder> [names]   writes top-, topn-, cut-, cutn-<name>.webp, side.webp and heights.bin
# The hairs, glands and vessels in front of the cut: make_skin_parts.py. Units: 1 is about a third of a millimetre; the top layer is drawn thicker than it is.
# x to the right, y up (0 is the surface of healthy skin), z to the front (the cut is at z = 3).
import os, sys
import numpy as np

NAMES = ["normal", "acne", "eczema", "fungal", "psoriasis", "vitiligo"]
LOW, HIGH = -5.6, 1.4  # the cut picture runs from LOW to HIGH
HAIR_B = (2.3, 3.0)  # where the follicle that gets blocked opens
SEEDS = np.random.default_rng(11).random((256, 256)).astype(np.float32)
step = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: a + (b - a) * t


def noise(x, y, seed=0):
    x, y = np.broadcast_arrays(np.asarray(x, float) + seed * 17.3, np.asarray(y, float) + seed * 31.7)
    i, j = np.floor(x).astype(int), np.floor(y).astype(int)
    u, v = (lambda t: t * t * (3 - 2 * t))(x - i), (lambda t: t * t * (3 - 2 * t))(y - j)
    at = lambda a, b: SEEDS[(i + a) % 256, (j + b) % 256]
    return mix(mix(at(0, 0), at(1, 0), u), mix(at(0, 1), at(1, 1), u), v)


fine = lambda x, y, s=0: 0.5 * noise(x, y, s) + 0.3 * noise(x * 2.1, y * 2.1, s + 1) + 0.2 * noise(x * 4.3, y * 4.3, s + 2)

# ---- where each problem is, seen from above: 0 to 1 ----
def patch(name, x, z):
    wob = (fine(x * 0.9, z * 0.9, 5) - 0.5) * 1.5
    if name == "eczema":
        return step(np.hypot((x - 0.5) / 3.9, (z - 1.2) / 3.0) + wob * 0.28, 1.0, 0.55)
    if name == "psoriasis":
        return step(np.hypot((x - 0.3) / 3.7, (z - 0.9) / 3.1) + wob * 0.16, 1.0, 0.93)
    if name == "vitiligo":
        a = np.minimum(np.hypot((x - 0.7) / 2.9, (z - 1.9) / 2.3), np.hypot((x + 2.9) / 1.0, (z + 1.1) / 0.8) + 0.1)
        return step(np.minimum(a, np.hypot((x - 3.4) / 0.7, (z + 1.5) / 0.6) + 0.1) + wob * 0.35, 1.0, 0.965)
    if name == "fungal":  # the raised ring
        r = np.hypot(x - 0.1, z - 0.9) + wob * 0.35
        return np.exp(-((r - 2.75) / 0.3) ** 2)
    return np.zeros(np.broadcast(x, z).shape)


SPOTS = [(-1.3, 0.9, 0.5, 0.26, 1), (0.5, -1.5, 0.42, 0.2, 0), (-3.4, -1.2, 0.5, 0.24, 1), (3.7, -0.3, 0.38, 0.17, 0), (-3.6, 1.6, 0.3, 0.12, 0)]  # x, z, width, height, has a yellow head
BLACK = [(-0.2, 0.2), (1.1, 1.2), (-2.3, 0.1), (2.6, 0.9), (-1.9, 2.2), (1.9, -1.9), (-0.9, -1.0), (3.3, -2.1), (0.4, 2.1)]


def bulk(name, x, z):  # the large shape of the surface
    h = (noise(x * 0.45, z * 0.45, 3) - 0.5) * 0.16
    p = patch(name, x, z)
    if name == "acne":
        h = h + 0.62 * np.exp(-(np.hypot(x - HAIR_B[0], z - HAIR_B[1]) / 0.95) ** 2.6)
        for a, b, w, t, _ in SPOTS:
            h = h + t * np.exp(-(np.hypot(x - a, z - b) / w) ** 2.4)
    if name == "eczema":
        h = h + p * (0.14 + 0.1 * (fine(x * 2.2, z * 2.2, 8) - 0.5))
    if name == "psoriasis":
        h = h + 0.42 * p
    if name == "fungal":
        h = h + p * (0.2 + 0.22 * (noise(x * 4, z * 4, 9) - 0.4))
    return h


# the top layer's depth below the surface on the cut: (dead layer, whole top layer). Its lower edge waves; PEAK are the places between the waves
PITCH = 0.62
def layers(name, x, z=3.0):
    p = patch(name, x, z)
    dead = 0.1 + 0.03 * (noise(x * 3, 7) - 0.5) + {"psoriasis": 0.3, "eczema": 0.07, "fungal": 0.16}.get(name, 0) * p
    wave = (1 - (0.5 + 0.5 * np.cos(2 * np.pi * x / PITCH)) ** 1.5) * (0.75 + 0.5 * noise(x / PITCH + 0.5, 3.3))
    whole = 0.4 + 0.24 * wave + p * {"psoriasis": 0.22 + 0.85 * wave, "eczema": 0.2 + 0.2 * wave, "fungal": 0.14}.get(name, 0)
    return dead, whole


if __name__ == "__main__":
    from PIL import Image
    from scipy.ndimage import gaussian_filter
    from scipy.spatial import cKDTree
    OUT, WANT = sys.argv[1], sys.argv[2:] or NAMES
    PER = int(os.environ.get("PER", 200))  # dots to a unit; fewer for a quick look
    srgb = lambda c: np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, 1) ** (1 / 2.4) - 0.055)
    rgb = lambda s: np.array([(lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)(int(s[i:i + 2], 16) / 255) for i in (0, 2, 4)])
    def save(c, name, q=88):
        Image.fromarray((np.clip(c, 0, 1) * 255 + 0.5).astype(np.uint8)).save(os.path.join(OUT, name), quality=q, method=6)
    def normals(h, per, name, strength=1.0):  # rows from the top; per = dots to a unit
        gy, gx = np.gradient(h * per * strength)
        n = np.stack([-gx, gy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
        n = (n * 0.5 + 0.5).reshape(n.shape[0] // 2, 2, n.shape[1] // 2, 2, 3).mean((1, 3))
        save(n, name, 86)
    def cells(x, y, size, seed, stretch=1.0, jitter=0.42):  # rounded cells: distance to the middle, to the wall, and a number for each
        x, y = np.broadcast_arrays(x, y)
        r = np.random.default_rng(seed); s = (size * stretch, size)
        i, j = np.meshgrid(np.arange(np.floor(x.min() / s[0]) - 2, np.ceil(x.max() / s[0]) + 3), np.arange(np.floor(y.min() / s[1]) - 2, np.ceil(y.max() / s[1]) + 3), indexing="ij")
        pts = np.stack([(i + 0.5 * (j % 2)).ravel(), j.ravel()], 1) + r.uniform(-jitter, jitter, (i.size, 2))
        d, k = cKDTree(pts).query(np.stack([x.ravel() / s[0], y.ravel() / s[1]], 1), 2, workers=2)
        return d[:, 0].reshape(x.shape), (d[:, 1] - d[:, 0]).reshape(x.shape), r.random(len(pts))[k[:, 0]].reshape(x.shape)
    def lay(c, colour, t):
        return c + (colour - c) * t[..., None]

    SKIN, DARK, RED, HONEY = (rgb(c) for c in ("bd8462", "8f5a41", "b4443a", "e0b45a"))

    def top(name, per=PER):  # the surface from above
        x, z = np.meshgrid((np.arange(10 * per) + 0.5) / per - 5, (np.arange(6 * per) + 0.5) / per - 3)
        p = patch(name, x, z); wx, wz = x + 0.1 * noise(x * 3, z * 3, 1), z + 0.1 * noise(x * 3, z * 3, 2)
        _, w1, k1 = cells(wx, wz, 0.24, 1, 1.3); _, w2, _ = cells(wx, wz, 0.1, 2)
        lines = step(w1, 0.2, 0.0) * 0.7 + step(w2, 0.25, 0.0) * 0.3  # the fine criss-cross of lines
        calm = 1 - p * {"psoriasis": 1, "eczema": 0.3, "fungal": 0.5}.get(name, 0)
        h = -0.02 * lines * calm + 0.006 * (fine(x * 9, z * 9, 4) - 0.5)
        c = np.broadcast_to(SKIN, x.shape + (3,)) * (0.86 + 0.28 * fine(x * 0.8, z * 0.8, 6))[..., None]
        c = lay(c, rgb("c96f58"), 0.18 * step(fine(x * 1.7, z * 1.7, 12), 0.45, 0.75)); c = lay(c, DARK, 0.3 * lines * calm); c = c * (0.97 + 0.06 * k1)[..., None]
        r = np.random.default_rng(5); pores = np.stack([r.uniform(-5, 5, 90), r.uniform(-3, 3, 90)], 1)
        d = cKDTree(pores).query(np.stack([x.ravel(), z.ravel()], 1), workers=2)[0].reshape(x.shape)
        h -= 0.035 * np.exp(-(d / 0.045) ** 2) * calm; c = lay(c, rgb("5d3526"), 0.55 * np.exp(-(d / 0.04) ** 2) * calm)
        if name == "acne":
            for a, b, w, _, head in [(*HAIR_B, 1.0, 0, 1)] + SPOTS:
                q = np.hypot(x - a, z - b) + 0.12 * w * (noise(x * 3, z * 3, 7) - 0.5)
                c = lay(c, RED, 0.72 * step(q, 1.9 * w, 0.5 * w)); h += 0.03 * lines * step(q, w, 0.6 * w)
                if head:
                    c = lay(c, rgb("e9d79a"), 0.92 * step(q, 0.46 * w, 0.3 * w)); h += 0.05 * step(q, 0.5 * w, 0.25 * w)
            for a, b in BLACK:
                q = np.hypot(x - a, z - b) * (1 + 0.3 * (noise(x * 12, z * 12) - 0.5))
                c = lay(c, rgb("a9644c"), 0.5 * step(q, 0.24, 0.1)); c = lay(c, rgb("1d120e"), step(q, 0.1, 0.07)); h += 0.05 * step(q, 0.2, 0.1) - 0.05 * step(q, 0.1, 0.06)
        if name == "eczema":
            _, w, k = cells(x + 0.22 * fine(x * 2, z * 2, 3), z + 0.22 * fine(x * 2, z * 2, 9), 0.62, 9, 1.2); sore = step(p + 0.5 * (fine(x * 1.4, z * 1.4, 15) - 0.5), 0.45, 0.8)
            crack = step(w, 0.085, 0.02) * step(p, 0.4, 0.8) * step(k + noise(x, z, 4), 0.5, 0.9)
            c = lay(c, RED, 0.62 * step(p, 0.1, 0.9) * (0.6 + 0.6 * fine(x * 1.5, z * 1.5, 14)))
            flake = step(fine(x * 5, z * 5, 21), 0.56, 0.66) * p
            c = lay(c, rgb("ead4c4"), 0.72 * flake); h += 0.03 * flake + 0.03 * p * step(w, 0.05, 0.3)
            c = lay(c, rgb("d0392f"), 0.8 * crack * sore); c = lay(c, rgb("6b1513"), 0.85 * step(w, 0.045, 0.01) * crack); h -= 0.1 * crack
            r = np.random.default_rng(3); v = np.stack([r.normal(0.6, 1.5, 46), r.normal(1.1, 1.0, 46)], 1)  # small blisters
            d, k = cKDTree(v).query(np.stack([x.ravel(), z.ravel()], 1), workers=2); q = d.reshape(x.shape) / r.uniform(0.07, 0.13, 46)[k].reshape(x.shape)
            dome = np.sqrt(np.clip(1 - q * q, 0, 1)) * (p > 0.5); h += 0.09 * dome; c = lay(c, HONEY, 0.55 * step(dome, 0.1, 0.5))
        if name == "fungal":
            inside = step(np.hypot(x - 0.1, z - 0.9) + (fine(x * 0.9, z * 0.9, 5) - 0.5) * 0.52, 2.9, 2.5)
            c = lay(c, rgb("a5694c"), 0.5 * inside); c = lay(c, RED, 0.85 * step(p, 0.08, 0.75))
            near = step(p, 0.25, 0.8) + 0.45 * inside * step(noise(x * 1.3, z * 1.3, 6), 0.5, 0.8)
            _, w, k = cells(x + 0.12 * fine(x * 7, z * 7, 31), z + 0.12 * fine(x * 7, z * 7, 41), 0.13, 12, 1.5); flake = step(0.45 * k + fine(x * 5, z * 5, 22), 0.68, 0.8) * np.clip(near, 0, 1)
            c = lay(c, rgb("ecdccb"), 0.8 * flake * step(w, 0.02, 0.15)); h += 0.035 * flake * step(w, 0.0, 0.2)
        if name == "psoriasis":
            c = lay(c, rgb("b0362f"), 0.95 * step(p, 0.02, 0.5))
            u, t = x + 0.3 * fine(x * 3, z * 3, 31), z + 0.3 * fine(x * 3, z * 3, 41)
            _, w, k = cells(u, t, 0.42, 14, 1.4); _, w2_, k2 = cells(u + 0.05 * k, t, 0.17, 15, 1.5)
            edge = step(np.hypot((x - 0.3) / 3.7, (z - 0.9) / 3.1) + (fine(x * 0.9, z * 0.9, 5) - 0.5) * 0.24 + 0.14 * (fine(x * 4, z * 4, 33) - 0.5), 0.92, 0.84)
            thick = fine(x * 1.6, z * 1.6, 23) + 0.35 * fine(x * 7, z * 7, 25) + 0.25 * (k - 0.5) + 0.15 * (k2 - 0.5)
            scale = edge * step(thick, 0.5, 0.6)
            shade = 0.72 + 0.3 * step(thick, 0.5, 0.95) + 0.1 * (k2 - 0.5) + 0.12 * (fine(x * 16, z * 7, 24) - 0.5) - 0.28 * step(w, 0.05, 0.01) - 0.12 * step(w2_, 0.06, 0.01)
            c = c * (1 - 0.94 * scale)[..., None] + np.array(rgb("efebe5")) * (0.94 * scale * shade)[..., None]
            h += scale * (0.05 + 0.1 * step(thick, 0.5, 0.9) + 0.05 * k + 0.03 * k2 + 0.03 * step(w, 0, 0.06))
        if name == "vitiligo":
            pale = np.broadcast_to(rgb("f0d5c6"), c.shape) * (0.93 + 0.12 * fine(x * 2, z * 2, 6) - 0.1 * lines)[..., None]
            edge = step(p, 0.0, 0.3) * step(p, 1.0, 0.5); c = lay(c, rgb("7f4c34"), 0.35 * edge); c = c * (1 - p)[..., None] + pale * p[..., None]
        big = bulk(name, x, z)
        c = c * (1 - 0.35 * step(gaussian_filter(big, per * 0.25) - big, 0.02, 0.2))[..., None]  # darker beside anything raised
        save(srgb(c), f"top-{name}.webp", 86); name != "vitiligo" and normals(h, per, f"topn-{name}.webp")  # vitiligo changes only the colour

    def cut(name, x, y, file, per, side=0):  # the cut face; side: -1 and 1 for the faces to the left and right, where there is healthy skin
        edge = {0: x, 1: x + 23.0, -1: x + 51.0}[side]  # a different stretch of the same skin
        h = bulk(name, x, 3.0) if not side else bulk("normal", 5.0 * side, x)
        p = patch(name, x, 3.0) if not side else np.zeros_like(x)
        dead, whole = layers(name if not side else "normal", edge); d = h - y
        # dermis: wavy bundles of fibres
        wx, wy = edge + 0.5 * noise(edge * 0.8, y * 1.2, 1), y + 0.45 * noise(edge * 1.1, y * 0.7, 2) + 0.2 * noise(edge * 2.5, y * 2, 3)
        fib = fine(wx * 1.3, wy * 7.5, 4); thin = noise(wx * 5, wy * 26, 5); gap = step(fib, 0.36, 0.25)
        c = mix(rgb("e3a897"), rgb("f3cfbd"), fib[..., None]); c = c * (0.86 + 0.22 * thin)[..., None]; c = lay(c, rgb("b8685c"), 0.55 * gap)
        high = step(d - whole, 0.9, 0.0); c = lay(c, rgb("eba898"), 0.55 * high)
        r = 0.05 * fib + 0.012 * thin
        # fat: round yellow cells in groups, with pale walls between the groups
        line = -3.85 + 0.55 * (fine(edge * 0.55, 2.2, 7) - 0.5) * 2; f = step(y, line + 0.03, line - 0.03)
        q, w, k = cells(edge, y, 0.27, 31, 1.0, 0.3); _, W, _ = cells(edge + 0.15 * noise(edge * 2, y * 2), y, 1.75, 32, 1.25)
        wall = step(W, 0.085, 0.03); ball = np.sqrt(np.clip(1 - (q / 0.62) ** 2, 0, 1)) * step(w, 0.0, 0.16)
        fat = mix(rgb("d08f2f"), rgb("f6d47a"), (ball * (0.75 + 0.35 * k))[..., None]); fat = lay(fat, rgb("eebfa4"), wall)
        c = c * (1 - f)[..., None] + fat * f[..., None]; r = r * (1 - f) + f * (0.1 * ball * (1 - wall) + 0.05 * wall)
        # the top layer: cells that flatten as they rise, a dark lowest row, a dry dead layer on top
        e = step(d, whole + 0.012, whole - 0.012); rise = np.clip((whole - d) / np.maximum(whole - dead, 0.05), 0, 1)
        q, w, k = cells(edge, y - h + 0.3 * noise(edge * 2, 1.1), 0.088, 41, 1.0, 0.34); q2, w2, k2 = cells(edge, y - h, 0.055, 42, 2.6, 0.3); flat = step(rise, 0.55, 0.8)
        w, q, k = mix(w, w2, flat), mix(q, q2, flat), mix(k, k2, flat)
        cell = mix(rgb("c4705f"), rgb("e6a586"), step(rise, 0, 0.9)[..., None]) * (0.86 + 0.25 * k)[..., None]
        apart = {"eczema": 0.24, "psoriasis": 0.13}.get(name, 0.12) * (p if name == "eczema" else 1) + (0.12 * (1 - p) if name == "eczema" else 0)
        cell = lay(cell, rgb("f6dccb") if name != "eczema" else rgb("cfe6ee"), 0.75 * step(w, apart, apart * 0.4)); cell = lay(cell, rgb("6b2f4c"), 0.8 * step(q, 0.24, 0.14) * (1 - 0.6 * flat))
        base = step(d, whole - 0.13, whole - 0.07) * (1 - (p if name == "vitiligo" else 0))  # the cells that make colour
        cell = lay(cell, rgb("5a2c1a"), 0.72 * base * (0.55 + 0.6 * k))
        cell = lay(cell, rgb("8a5134"), 0.3 * (1 - (p if name == "vitiligo" else 0)) * step(rise, 0.9, 0.1))
        c = c * (1 - e)[..., None] + cell * e[..., None]; r = r * (1 - e) + e * (0.08 + 0.02 * step(w, 0, 0.3))
        sheets = noise(edge * 3.2, d * 34 + 0.8 * noise(edge * 2, 3), 8); s = step(d, dead + 0.01, dead - 0.01)
        horn = mix(rgb("c99a6b"), rgb("f3dfbd"), sheets[..., None]); raised = p * (name == "psoriasis")
        horn = lay(horn, rgb("f4f0ea"), 0.75 * raised * step(sheets, 0.25, 0.5)); horn = lay(horn, rgb("7e4a3c"), 0.6 * raised * step(sheets, 0.25, 0.12))
        c = c * (1 - s)[..., None] + horn * s[..., None]; r = r * (1 - s) + s * (0.1 + 0.05 * sheets)
        if name == "eczema" and not side:  # cracks through the dry layer
            for a, w_, t in ((-1.7, 0.1, 0.5), (-0.55, 0.13, 0.62), (1.25, 0.12, 0.55), (3.0, 0.09, 0.42)):
                v = step(np.abs(x - a - 0.08 * np.sin(y * 13)), w_ * np.clip(1 - d / t, 0, 1) + 0.006, w_ * np.clip(1 - d / t, 0, 1) * 0.6) * (d < t)
                c = lay(c, rgb("4a1210"), v); r -= 0.16 * v
        # redness, and the defence cells that gather
        sore = {"eczema": p * step(d, 2.6, 0.5), "psoriasis": p * step(d, 2.8, 0.8), "fungal": p * step(d, 1.9, 0.5)}.get(name, np.zeros_like(x)) if not side else np.zeros_like(x)
        if name == "acne":
            sore = step(np.hypot((x - 2.25) / 1.9, (y + 1.1) / 2.3), 1.0, 0.5)
        under = (1 - 0.65 * e) * (1 - s) * (1 - f)
        c = lay(c, rgb("c53a33"), 0.55 * sore * under)
        q, _, k = cells(edge, y, 0.1, 51, 1.0, 0.45); dots = step(q, 0.32, 0.22) * (k < 0.75 * sore * (0.4 + noise(edge * 1.3, y * 1.3, 13))) * (1 - e) * (1 - f)
        c = lay(c, rgb("5b3a86"), 0.85 * dots); r += 0.03 * dots
        c = c * (1 - 0.3 * step(np.abs(d - whole), 0.05, 0.0) * (1 - e))[..., None]
        save(srgb(c), file[0], 86); file[1] and normals(gaussian_filter(r, per / 140), per, file[1], 0.9)

    for name in WANT:
        top(name)
        x, y = np.meshgrid((np.arange(10 * PER) + 0.5) / PER - 5, HIGH - (np.arange(7 * PER) + 0.5) / PER)
        cut(name, x, y, (f"cut-{name}.webp", f"cutn-{name}.webp"), PER)
    if "normal" in WANT:
        x, y = np.meshgrid((np.arange(780) + 0.5) / 130 - 3, HIGH - (np.arange(910) + 0.5) / 130)
        cut("normal", x, y, ("side-1.webp", None), 130, 1); cut("normal", x, y, ("side-0.webp", None), 130, -1)
        a, b = np.meshgrid(np.linspace(-5, 5, 201), np.linspace(-3, 3, 121))
        np.stack([np.rint(bulk(k, a, b) * 10000) for k in NAMES]).astype("<i2").tofile(os.path.join(OUT, "heights.bin"))

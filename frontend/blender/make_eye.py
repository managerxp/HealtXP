# The left eye: the six muscles that move it, and pictures of its surfaces (coloured part, white, back of the eye, cut through the middle).
# The round shapes themselves are made on screen from the same sizes (Eye3D.jsx).
# Muscles: BodyParts3D, (c) The Database Center for Life Science, CC BY 4.0. The pictures are painted here from average human sizes; no photo is used.
# blender -b --python blender/make_eye.py -- <folder with the FJ*.obj files> <out folder> [front|back|muscles]
# Millimetres from the middle of the eye: x to the temple, y up, z to the front.
import bpy, math, os, sys
import numpy as np
import openvdb as vdb
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from pack import pack

ARGS = sys.argv[sys.argv.index("--") + 1:]
SRC, OUT, ONLY = ARGS[0], ARGS[1], (ARGS[2] if len(ARGS) > 2 else "")
rng = np.random.default_rng(5)
step = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
mix = lambda a, b, t: np.asarray(a) + (np.asarray(b) - np.asarray(a)) * np.clip(t, 0, 1)[..., None]
def noise(h, w, sy, sx, seed):  # soft random picture that repeats at its edges, sy and sx pixels wide
    fy, fx = np.fft.fftfreq(h)[:, None], np.fft.rfftfreq(w)[None]
    a = np.fft.irfft2(np.fft.rfft2(np.random.default_rng(seed).standard_normal((h, w))) * np.exp(-2 * (math.pi ** 2) * ((fy * sy) ** 2 + (fx * sx) ** 2)), (h, w))
    return a / a.std()
def save(name, rgb, quality=84, alpha=None):  # first row at the top
    h, w = rgb.shape[:2]
    p = np.ones((h, w, 4), np.float32)
    p[..., :3] = np.clip(rgb, 0, 1)
    if alpha is not None:
        p[..., 3] = np.clip(alpha, 0, 1)
    im = bpy.data.images.new(name, w, h, alpha=alpha is not None)
    im.pixels.foreach_set(p[::-1].ravel())
    im.filepath_raw, im.file_format = os.path.join(OUT, name + ".webp"), "WEBP"
    im.save(quality=quality)
    print("PICTURE", name, w, h, round(os.path.getsize(im.filepath_raw) / 1e3), "KB")


def iris():  # unrolled: across = round the eye, down = from the pupil to the white
    H, W = 512, 2048
    r = np.linspace(0, 1, H)[:, None]
    wob = noise(1, W, 0.1, 26, 1) * 0.022 + noise(1, W, 0.1, 9, 2) * 0.012
    collar = 0.30 + wob
    warp = (noise(H, W, 60, 30, 3) * 7).astype(int)
    yy, xx = np.mgrid[0:H, 0:W]
    def fibres(sy, sx, seed):
        return noise(H, W, sy, sx, seed)[yy, (xx + warp) % W]
    f = 0.55 * fibres(70, 2.2, 4) + 0.45 * fibres(40, 1.1, 5) + 0.4 * fibres(90, 6, 6)
    rid = step(-0.3, 1.5, f)
    pits = step(1.15, 1.9, noise(H, W, 22, 11, 7)) * step(0.03, 0.10, r - collar) * step(0.9, 0.7, r)
    furrow = sum(np.exp(-((r - c - 0.012 * noise(1, W, 0.1, 60, 8 + i)) / 0.012) ** 2) for i, c in enumerate((0.62, 0.74, 0.85)))
    inner = step(0.02, -0.02, r - collar)
    c = mix((0.20, 0.095, 0.035), (0.56, 0.33, 0.13), rid)
    c = mix(c, mix((0.26, 0.12, 0.04), (0.66, 0.40, 0.16), rid), inner * 0.8)
    c = mix(c, (0.72, 0.47, 0.21), np.exp(-((r - collar) / 0.022) ** 2) * (0.35 + 0.3 * rid))
    c = mix(c, (0.10, 0.045, 0.018), pits * 0.85)
    c = mix(c, (0.15, 0.07, 0.03), np.clip(furrow, 0, 1) * 0.35)
    c = mix(c, (0.07, 0.04, 0.025), step(0.80, 1.0, r + 0.02 * f) * 0.85)
    c = mix(c, (0.05, 0.025, 0.015), step(0.035, 0.0, r + 0.006 * np.sin(xx * 2 * math.pi / W * 90)))
    save("iris", c, 86)
    high = 0.45 + 0.20 * np.clip(f, -2, 2) + 0.2 * np.exp(-((r - collar) / 0.04) ** 2) - 0.35 * pits - 0.1 * np.clip(furrow, 0, 1)
    save("iris-height", np.repeat(high[::2, ::2, None], 3, 2), 80)


class Lines:  # blood vessels: (from, to, width, width, kind)
    def __init__(self):
        self.s, self.done = [], {}
    def draw(self, h, w, at, size):  # at: place -> pixel, size: pixels for one unit. gives how far across the vessel each pixel is, for each kind
        out = np.full((2, h, w), 9.0)
        for p, q, a, b, kind in self.s:
            (x0, y0), (x1, y1) = at(p), at(q)
            m = max(a, b) * size / 2
            thin = max(m, 0.62)
            e = int(thin * 1.9 + 2)
            lx, hx, ly, hy = int(min(x0, x1)) - e, int(max(x0, x1)) + e + 1, int(min(y0, y1)) - e, int(max(y0, y1)) + e + 1
            lx, ly, hx, hy = max(lx, 0), max(ly, 0), min(hx, w), min(hy, h)
            if hx <= lx or hy <= ly:
                continue
            y, x = np.mgrid[ly:hy, lx:hx]
            d = (x1 - x0, y1 - y0)
            t = np.clip(((x - x0) * d[0] + (y - y0) * d[1]) / (d[0] ** 2 + d[1] ** 2 + 1e-9), 0, 1)
            r = np.maximum((a + (b - a) * t) * size / 2, 0.62)
            k = np.hypot(x - x0 - d[0] * t, y - y0 - d[1] * t) / r + (1 - np.minimum(m / 0.62, 1)) * 0.75  # thinner than a pixel: fainter
            out[kind, ly:hy, lx:hx] = np.minimum(out[kind, ly:hy, lx:hx], k)
        return out


DISC, EDGE = np.array([-15.5, 0.0]), 118.0  # degrees from the point of sharpest sight; x to the temple
def tree():  # arteries and veins of the back of the eye, growing out of the nerve
    L, taken, name, later = Lines(), {}, [0], []
    cell = lambda p, k: (int(p[0] // 0.45), int(p[1] // 0.45), k)
    def grow(p, ang, width, kind, depth, route=None):
        name[0] += 1
        me, p, turn, went, side = name[0], np.array(p, float), 0.0, 0.0, rng.choice((-1, 1))
        nxt = rng.uniform(2.5, 5) if depth == 0 else rng.uniform(1.5, 3.5)
        i = 0
        while width > 0.045 and went < 150:
            st = 0.30 + 0.003 * np.hypot(*p)
            turn = turn * 0.90 + rng.normal(0, 0.020 if kind else 0.026)
            if route is not None and i < len(route):
                to = route[i] - p
                if np.hypot(*to) < 2.4 or (went > 3 and to[0] * math.cos(ang) + to[1] * math.sin(ang) < 0):  # there, or past it
                    i += 1
                    continue
                want, pull = math.atan2(to[1], to[0]), 0.15
            else:
                away, near = p - DISC, np.hypot(*p)
                inside = near < 12.5 and p[0] > -9
                to = -p if inside else away
                want, pull = math.atan2(to[1], to[0]), (0.13 if inside else 0.045)
            ang += pull * math.sin(want - ang) + turn * 0.5
            q = p + st * np.array((math.cos(ang), math.sin(ang)))
            if np.hypot(*q) > EDGE - 7 or np.hypot(*q) < 1.5 + 0.4 * kind:
                break
            c = cell(q, kind)
            if went > 1.5 and depth and taken.get(c, me) != me:
                break
            after = width * (1 - 0.0050 * st * (1 + 0.45 * depth))
            L.s.append((p.copy(), q.copy(), width, after, kind))
            taken[c] = me
            p, width, went = q, after, went + st
            if went > nxt and depth < 4 and np.hypot(*(p - DISC)) > 4.5:
                side = -side if rng.random() < 0.8 else side
                share = rng.uniform(0.36, 0.66)
                later.append((p.copy(), ang + side * rng.uniform(0.5, 1.0), width * share, kind, depth + 1))
                width *= math.sqrt(max(0.3, 1 - share ** 2 * 0.55))
                nxt = went + rng.uniform(3.2, 7.5) * (1 + np.hypot(*p) / 60)
    A = lambda *p: [np.array(x, float) for x in p]
    for kind, big in ((1, 0.62), (0, 0.44)):
        o = 0.9 if kind else 0.0
        for up in (1, -1):
            j = lambda: rng.normal(0, 0.5)
            grow(DISC + (0.3, up * 0.5), up * 1.35, big, kind, 0, A((-15.2 + o, up * 4), (-12.5 + o, up * (9 + j())), (-6, up * (12.6 + o + j())), (2, up * (14.2 + o + j())), (11, up * (13.4 + j())), (20, up * (11 + o + j())), (32, up * (12 + 3 * o)), (50, up * (20 + 5 * o)), (80, up * (34 + 6 * o))))
            grow(DISC + (-0.3, up * 0.5), math.pi - up * 1.2, big * 0.72, kind, 0, A((-17.5 - o, up * 4), (-22 - o, up * (9 + j())), (-30, up * (15 + o + j())), (-42, up * (21 + 2 * o)), (-60, up * (32 + 4 * o)), (-88, up * 46)))
        for up in (1, -1):  # straight up and down, to the far edge
            grow(DISC + (0, up * 0.5), up * 1.57, big * 0.42, kind, 1, A((-16 - 3 * o, up * 9), (-15 - 5 * o, up * 24), (-10 - 9 * o, up * 48), (-4 - 14 * o, up * 84)))
        grow(DISC + (0.5, 0.4 - o), 0.1 - 0.4 * o, 0.17, kind, 3, A((-10, 1.8 - 3.2 * o), (-5.5, 2.0 - 4 * o)))
        grow(DISC + (-0.5, 0.3 - o), math.pi + 0.2 - o * 0.5, 0.24, kind, 2)
    while later:
        grow(*later.pop(0))
    return L


def back(name, n, middle, half, L, what=""):  # the back of the eye as a doctor sees it. degrees; what = the illness painted in
    u = (np.arange(n) + 0.5) / n * 2 - 1
    X, Y = np.meshgrid(middle[0] + u * half, middle[1] - u * half)
    px = n / (2 * half)
    R, D = np.hypot(X, Y), np.hypot((X - DISC[0]) / 2.75, Y / 3.15)  # the nerve head is a little taller than wide
    soft = lambda deg, seed: noise(n, n, deg * px, deg * px, seed)
    c = mix((0.66, 0.235, 0.10), (0.82, 0.38, 0.19), 0.5 - R / 190)
    c *= (1 + 0.014 * soft(0.9, 2) + 0.018 * soft(0.16, 3))[..., None]
    web = np.abs(soft(1.9, 4) + 0.5 * soft(0.8, 5))  # the deeper vessels shining through
    c = mix(c, (0.84, 0.44, 0.20), step(0.5, 0.0, web) * (0.03 + 0.10 * step(20, 60, R)))
    c = mix(c, (0.42, 0.14, 0.05), np.exp(-(R / 5.2) ** 2) * 0.52)
    c = mix(c, (0.33, 0.085, 0.03), np.exp(-(R / 1.5) ** 2) * 0.5)
    c = mix(c, (0.95, 0.66, 0.42), np.exp(-(np.hypot(X, Y) / 0.17) ** 2) * 0.55)
    a = np.arctan2(Y, X - DISC[0])
    sheen = noise(64, 4096, 30, 2.2, 6)[np.clip((D * 3).astype(int), 0, 63), ((a / (2 * math.pi) % 1) * 4095).astype(int)]
    c = mix(c, (0.93, 0.60, 0.38), np.clip(0.06 + 0.05 * sheen, 0, 1) * np.exp(-((D - 1.6) / 1.7) ** 2) * step(0.9, 1.1, D) * np.abs(np.sin(a)) ** 0.5)
    if half not in L.done:  # the healthy and the ill pictures share their vessels
        L.done[half] = L.draw(n, n, lambda p: (((p[0] - middle[0]) / half + 1) * n / 2 - 0.5, ((middle[1] - p[1]) / half + 1) * n / 2 - 0.5), px)
    t = L.done[half]
    c = mix(c, (0.50, 0.15, 0.06), np.maximum(step(2.0, 0.9, t[0]), step(2.0, 0.9, t[1])) * 0.28)
    def mark(x, y, size, colour, hard, soft_, most, rough=0.0, wob=None, stretch=1.0, turn=0.0, lines=0):  # only the small piece of the picture it covers
        e = int((size * stretch * 2.2 + 0.2) * px)
        cx, cy = int(((x - middle[0]) / half + 1) * n / 2), int(((middle[1] - y) / half + 1) * n / 2)
        w = (slice(max(cy - e, 0), max(cy + e, 0)), slice(max(cx - e, 0), max(cx + e, 0)))
        if c[w].size == 0:
            return
        dx, dy = X[w] - x, Y[w] - y
        a, b = dx * math.cos(turn) + dy * math.sin(turn), -dx * math.sin(turn) + dy * math.cos(turn)
        d = np.hypot(a / stretch, b) / size + (rough * wob[w] if rough else 0)
        c[w] = mix(c[w], colour, step(soft_, hard, d) * (most if not lines else most * (0.8 + 0.25 * np.sin(b * lines))))
    if what == "diabetes":
        r = np.random.default_rng(21)
        W = [soft(d, 30 + i) for i, d in enumerate((0.45, 0.3, 0.7))]
        for x, y, size in ((-4.5, 7.6, 1.35), (7.6, -9.6, 1.6), (-9.5, -9.5, 1.1)):  # swollen nerve fibres: pale and woolly
            mark(x, y, size, (0.95, 0.83, 0.66), 0.25, 1.25, 0.82, 0.24, W[2], 1.3)
        def free(lo, hi):
            while True:
                a, d = r.uniform(0, 2 * math.pi), r.uniform(lo, hi)
                x, y = d * math.cos(a) - 2, d * math.sin(a)
                if math.hypot(x - DISC[0], y) > 5:
                    return x, y
        for i in range(34):
            mark(*free(3.5, 27), r.uniform(0.25, 0.85), (0.30, 0.025, 0.02), 0.7, 1.15, 0.9, 0.27, W[i % 3])
        for i in range(8):  # bleeding along the nerve fibres
            x, y = free(7, 22)
            mark(x, y, 0.42, (0.42, 0.035, 0.025), 0.5, 1.2, 0.95, 0.27, W[i % 3], 3.6, math.atan2(y, x - DISC[0]), 24)
        for i in range(70):
            mark(*free(2.0, 24), r.uniform(0.09, 0.17), (0.47, 0.03, 0.025), 0.6, 1.2, 0.95)
        for cx, cy, rad, k in ((5.4, 2.6, 2.3, 62), (-1.5, -5.6, 1.7, 34)):  # fat that has leaked out, in rings
            for i in range(k):
                a = r.uniform(0, 2 * math.pi); d = rad * (1 + r.normal(0, 0.13))
                mark(cx + d * math.cos(a), cy + d * math.sin(a), r.uniform(0.09, 0.34), (1.0, 0.87, 0.50), 0.65, 1.2, 0.95, 0.18, W[i % 3])
    if what == "macula":
        r = np.random.default_rng(8)
        W = [soft(d, 40 + i) for i, d in enumerate((0.4, 0.8, 1.5))]
        for i in range(150):  # yellow deposits under the retina
            a, d = r.uniform(0, 2 * math.pi), abs(r.normal(0, 4.6))
            mark(d * math.cos(a), d * math.sin(a) * 0.9, r.uniform(0.14, 0.62), (0.97, 0.76, 0.40), 0.45, 1.25, r.uniform(0.55, 0.9), 0.10, W[i % 2])
        area = np.hypot(X - 0.5, (Y + 0.3) * 1.15) / 3.3 + 0.13 * W[2] + 0.05 * W[0]  # worn bare: the deeper vessels show
        c = mix(c, (0.24, 0.10, 0.06), step(0.16, 0.0, np.abs(area - 1.0)) * (0.35 + 0.3 * step(-0.5, 1, W[0])))
        bare = mix((0.90, 0.66, 0.43), (0.78, 0.34, 0.20), step(0.22, 0.05, np.abs(soft(0.85, 50))) * 0.8)
        c = mix(c, bare, step(1.0, 0.9, area) * 0.9)
    # the nerve head
    rim = mix((0.90, 0.54, 0.32), (0.97, 0.70, 0.47), 0.5 + 0.2 * soft(0.5, 7))
    c = mix(c, (0.50, 0.19, 0.09), np.exp(-((D - 1.06) / 0.06) ** 2) * 0.4)
    c = mix(c, rim, step(1.05, 0.95, D + 0.012 * soft(0.5, 8)))
    c = mix(c, (1.0, 0.90, 0.74), step(0.52, 0.30, np.hypot((X - DISC[0] - 0.25) / 2.75, Y / 3.15)))
    for k, (dark, lit, wide) in enumerate((((0.60, 0.085, 0.045), (0.92, 0.42, 0.28), 0.30), ((0.36, 0.030, 0.035), (0.58, 0.14, 0.11), 0.18))[::-1]):
        k = 1 - k
        c = mix(c, dark, step(1.12, 0.78, t[k]) * 0.94)
        c = mix(c, lit, step(wide, 0.0, t[k]) * 0.55)
    save(name, c, 82)
    return c


def white():  # unrolled: across = round the eye, down = from the edge of the cornea backwards to the equator
    H, W = 768, 2048
    c = mix((0.90, 0.855, 0.80), (0.95, 0.925, 0.885), 0.5 + 0.25 * noise(H, W, 60, 60, 1))
    c *= (1 + 0.012 * noise(H, W, 2, 2, 2))[..., None]
    y = np.arange(H)[:, None] / H
    c = mix(c, (0.85, 0.72, 0.60), step(0.5, 1.0, y) * 0.35)
    L = Lines()
    def run(x, y, width, down, depth):
        turn, went, nxt = 0.0, 0, rng.uniform(40, 120)
        ang = down
        while width > 0.5 and 10 < y < H + 40 and 8 < x < W - 8:
            turn = turn * 0.8 + rng.normal(0, 0.05)
            ang += turn + 0.05 * math.sin(down - ang)
            q = (x + 5 * math.cos(ang), y + 5 * math.sin(ang))
            L.s.append(((x, y), q, width, width * 0.994, 0))
            x, y, width, went = *q, width * 0.992, went + 5
            if went > nxt and depth < 2:
                s = rng.choice((-1, 1))
                run(x, y, width * rng.uniform(0.45, 0.75), ang + s * rng.uniform(0.5, 1.0), depth + 1)
                nxt = went + rng.uniform(60, 190)
    for i in range(15):
        run(rng.uniform(30, W - 30), H + 20, rng.uniform(1.8, 4.2), -math.pi / 2 + rng.normal(0, 0.15), 0)
    t = L.draw(H, W, lambda p: p, 1.0)[0]
    c = mix(c, (0.80, 0.44, 0.38), step(2.4, 0.8, t) * 0.18)
    c = mix(c, (0.72, 0.17, 0.14), step(1.25, 0.5, t) * (0.22 + 0.30 * y))
    c = mix(c, (0.36, 0.25, 0.20), step(0.065, 0.0, y + 0.003 * noise(1, W, 0.1, 30, 4)) * 0.75)  # soft grey edge of the cornea
    save("white", c, 82)


# ---- sizes shared with Eye3D.jsx
BALL, LIMB, CORNEA, CZ, INNER, IZ = 12.0, 5.9, 7.8, 5.35, 6.9, 5.55
def thick(a):  # the white, by angle from the front in degrees: 1 mm at the back, half at the sides
    return 0.55 + 0.45 * step(95, 175, a) + 0.25 * step(60, 32, a)
CHOROID, RETINA, ORA = 0.34, 0.34, 120.0
def section():  # cut level through the middle, seen from above: the front is at the top, the temple on the right
    N, half = 2048, 13.6
    u = (np.arange(N) + 0.5) / N * 2 - 1
    X, Z = np.meshgrid(u * half, -u * half)
    px = 2 * half / N
    R, r = np.hypot(X, Z), np.abs(X)
    a = np.degrees(np.arctan2(r, Z))
    rgb, al = np.zeros((N, N, 3)), np.zeros((N, N))
    def lay(colour, d, most=1.0):  # d: millimetres, below 0 inside
        nonlocal rgb, al
        k = np.clip(0.5 - d / px, 0, 1) * most
        rgb = rgb * (1 - k[..., None]) + np.asarray(colour) * k[..., None]
        al = np.maximum(al, k)
    grain = lambda sy, sx, s: noise(N, N, sy / px, sx / px, s)
    arc = np.arctan2(X, Z)  # fibres run along the wall
    def along(seed, fine, long):
        return noise(1024, 4096, fine, long, seed)[np.clip(((R - 9) / 5 * 1023).astype(int), 0, 1023), ((arc / (2 * math.pi) % 1) * 4095).astype(int)]
    zl = math.sqrt(BALL ** 2 - LIMB ** 2)
    edge = 29.45
    wall = np.maximum(R - BALL, BALL - thick(a) - R)
    fib = along(1, 5, 90)
    lay(mix((0.90, 0.86, 0.78), (0.78, 0.71, 0.60), 0.45 + 0.28 * fib), np.maximum(wall, (edge + 1.2 - a) * 0.2))
    # cornea: clear, with its skin in front
    inC, outC = np.hypot(X, Z - IZ) - INNER, np.hypot(X, Z - CZ) - CORNEA
    cor = np.maximum(np.maximum(outC, -inC), np.maximum(r - LIMB - 0.15, 9.2 - Z))
    lay(mix((0.66, 0.80, 0.86), (0.52, 0.70, 0.79), 0.5 + 0.3 * noise(N, N, 2, 60, 9)), cor, 0.72)
    lay((0.88, 0.95, 0.97), np.maximum(cor, -outC - 0.07), 0.8)
    lay(mix((0.90, 0.86, 0.78), (0.80, 0.75, 0.66), 0.5 + 0.3 * fib), np.maximum(cor, (5.35 - r) * 0.8 + 0.25 * np.sin(Z * 3)), 0.95)
    # the layer full of blood vessels
    inner = BALL - thick(a)
    ch = np.maximum(R - inner, inner - CHOROID - R)
    lumps = along(2, 14, 9)
    lay(mix((0.36, 0.085, 0.055), (0.60, 0.13, 0.09), step(0.1, 0.9, lumps)), np.maximum(ch, (38 - a) * 0.2))
    lay((0.10, 0.045, 0.035), np.maximum(np.maximum(ch, R - inner + CHOROID - 0.06), (38 - a) * 0.2))
    # the ring of muscle that focuses the lens, with its folds
    pos = np.clip((62 - a) / (62 - 33), 0, 1)
    deep = 0.36 + 1.95 * step(0.35, 0.80, pos) * step(1.06, 0.93, pos)
    body = np.maximum(np.maximum(R - inner, inner - deep - R), np.maximum((a - 62) * 0.2, (33 - a) * 0.2))
    lay(mix((0.62, 0.26, 0.20), (0.44, 0.15, 0.12), 0.45 + 0.35 * along(3, 7, 45)), body)
    folds = inner - deep + 0.34 + 0.16 * np.sin(a * 5.5)
    lay((0.17, 0.08, 0.06), np.maximum(body, R - folds))
    # drain of the eye, in the corner in front of the coloured part
    lay((0.80, 0.66, 0.55), (np.hypot((r - 5.60) / 0.34, (Z - 10.02) / 0.20) - 1) * 0.2)
    lay((0.22, 0.30, 0.36), (np.hypot((r - 5.86) / 0.20, (Z - 10.12) / 0.075) - 1) * 0.08)
    # the coloured part
    q = (r - 2.0) / 3.75
    top, low = 9.98 + 0.13 * np.sin(np.clip(q, 0, 1) * math.pi) + 0.03 * np.sin(r * 11), 9.60 - 0.10 * (1 - np.clip(q, 0, 1))
    ir = np.maximum(np.maximum(Z - top, low - Z), np.maximum(2.0 - r, r - 5.85)) + 0.06 * step(0.12, 0, q)
    lay(mix((0.50, 0.28, 0.12), (0.33, 0.16, 0.07), 0.5 + 0.35 * noise(N, N, 3, 9, 5)), ir)
    lay((0.07, 0.035, 0.02), np.maximum(ir, Z - low - 0.10))
    lay((0.60, 0.25, 0.18), np.maximum(ir, np.hypot((r - 2.45) / 1.0, (Z - 9.72) / 0.3) * 0.3 - 0.11))
    save("section", rgb, 88, al)


def head(name, wide, hollow, thin):  # the nerve where it leaves the eye, cut through the middle. wide, hollow: the cup. thin: lost nerve fibres
    W, H, px = 720, 1000, 0.0112
    U, V = np.meshgrid((np.arange(W) + 0.5 - W / 2) * px, 1.2 - (np.arange(H) + 0.5) * px)  # up = into the eye
    rgb, al = np.zeros((H, W, 3)), np.zeros((H, W))
    def lay(colour, d, most=1.0):
        nonlocal rgb, al
        k = np.clip(0.5 - d / px, 0, 1) * most
        rgb = rgb * (1 - k[..., None]) + np.asarray(colour) * k[..., None]
        al = np.maximum(al, k)
    rad, E = np.abs(U), 0.78  # E: half the width of the opening
    R0 = BALL - 1.0 - CHOROID - RETINA  # the inner face of the retina is the line V = 0
    face = -(R0 - np.sqrt(np.maximum(R0 ** 2 - U ** 2, 0))) * -1  # curves up into the eye on both sides
    f1, f2 = noise(H, W, 40, 3, 1), noise(H, W, 30, 8, 2)
    dur = np.maximum(rad - (1.62 + 0.12 * step(-1.5, -4, V)), (V - face + 1.3))
    lay(mix((0.86, 0.80, 0.70), (0.70, 0.62, 0.52), 0.5 + 0.3 * f1), dur)
    lay((0.20, 0.28, 0.34), np.maximum(np.maximum(rad - 1.38, 1.22 - rad), V - face + 2.0))
    wall = np.maximum(np.maximum(V - face + RETINA + CHOROID, face - RETINA - CHOROID - 1.0 - V), E - rad - 0.28 * step(-0.6, -1.6, V - face))
    lay(mix((0.90, 0.86, 0.78), (0.78, 0.71, 0.60), 0.45 + 0.25 * noise(H, W, 4, 50, 3)), wall)
    lay(mix((0.36, 0.085, 0.055), (0.60, 0.13, 0.09), step(-0.1, 0.9, noise(H, W, 9, 11, 4))), np.maximum(np.maximum(V - face + RETINA, face - RETINA - CHOROID - V), E + 0.02 - rad))
    # bundles of nerve fibres behind, packed between thin walls
    bow = -0.95 - 0.45 * hollow * np.cos(np.clip(U / E, -1, 1) * math.pi / 2)  # the sieve bows back when the pressure is too high
    core = np.maximum(V - face - bow, np.maximum(rad - np.where(V - face < -1.5, E + 0.44 * step(-1.4, -2.4, V - face), E), -12 - V))
    b = 0.5 + 0.5 * np.cos((U + 0.03 * f2) * 2 * math.pi / 0.21)
    lay(mix(mix((0.95, 0.82, 0.54), (0.72, 0.64, 0.52), np.full_like(U, thin)), (0.56, 0.36, 0.25), step(0.35, 0.02, b) * (0.75 + 0.25 * thin) + 0.05 * f1), core)
    lay((0.42, 0.06, 0.07), np.maximum(rad - 0.10, V - face - bow)); lay((0.68, 0.12, 0.08), np.maximum(np.abs(U - 0.17) - 0.055, V - face - bow))
    # the sieve the fibres pass through
    for i in range(5):
        lay((0.90, 0.85, 0.75), np.maximum(np.abs(V - face - bow + i * 0.095) - 0.024, rad - E))
    # the retina running in: its layers, and the fibres that turn down into the nerve
    ret = np.maximum(np.maximum(V - face, face - RETINA - V), E - rad)
    lay((0.86, 0.50, 0.36), ret)
    for d0, d1, col in ((0.0, 0.10 * (1 - 0.6 * thin), (0.95, 0.77, 0.52)), (0.13, 0.17, (0.62, 0.27, 0.26)), (0.21, 0.25, (0.62, 0.27, 0.26)), (0.31, 0.34, (0.22, 0.09, 0.06))):
        lay(col, np.maximum(ret, np.maximum(V - face + d0, face - d1 - V)))
    s = np.clip(rad / E, 0, 1)
    dip = 0.10 * step(1.0, 0.75, s) * -1 * (1 - hollow) - (0.30 + 0.72 * hollow) * step(wide, wide * 0.55, s)
    fill = np.maximum(np.maximum(V - face - dip, face + bow + 0.02 - V), rad - E - 0.02)
    lay(mix(mix((0.95, 0.74, 0.50), (0.84, 0.66, 0.50), np.full_like(U, thin)), (0.74, 0.42, 0.28), step(0.3, 1.5, noise(H, W, 20, 4, 6)) * 0.7), fill)
    lay((0.42, 0.06, 0.07), np.maximum(np.abs(rad - (0.10 + 0.55 * step(-0.9, -0.05, V - face) * (0.4 + 0.6 * hollow))) - 0.05, fill))
    lay((0, 0, 0), np.full_like(U, 9.0))
    al *= step(1.95, 1.75, rad) ** (V > -1.9 + face)  # melts into the big picture at the sides
    save(name, rgb, 88, al)


def raw(i):
    v, f = [], []
    for l in open(os.path.join(SRC, f"FJ{i}.obj")):
        if l.startswith("v "):
            v.append([float(x) for x in l.split()[1:4]])
        elif l.startswith("f "):
            f.append([int(x.split("/")[0]) - 1 for x in l.split()[1:4]])
    v = np.array(v)
    _, first, same = np.unique(np.rint(v * 100).astype(int), axis=0, return_index=True, return_inverse=True)
    f = same.ravel()[np.array(f)]
    v = (np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)[first] - (29.15, 1518.07, 151.93)) * 0.915  # the atlas eye is 26 mm wide, ours 24
    return v, f[(f[:, 0] != f[:, 1]) & (f[:, 1] != f[:, 2]) & (f[:, 2] != f[:, 0])]


def muscles():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for name, i in dict(lateral=1304, medial=1308, upper=1323, lower=1295, upperSlant=1322, lowerSlant=1294).items():
        v, t = raw(i)
        h, low = 0.28, v.min(0) - 3
        size = np.ceil((v.max(0) + 3 - low) / h / 8).astype(int) * 8
        g = vdb.FloatGrid.createLevelSetFromPolygons((v - low).astype(np.float32), triangles=t.astype(np.uint32), transform=vdb.createLinearTransform(voxelSize=h), halfWidth=6)
        f = np.empty(size, np.float32); g.copyToArray(f)
        w = [np.exp(-2 * (math.pi * k * 0.42 / h) ** 2) for k in (np.fft.fftfreq(size[0])[:, None, None], np.fft.fftfreq(size[1])[None, :, None], np.fft.rfftfreq(size[2])[None, None])]
        f = (np.fft.irfftn(np.fft.rfftn(f) * w[0] * w[1] * w[2], tuple(size), axes=(0, 1, 2)) - 0.12).astype(np.float32)
        P = np.stack(np.meshgrid(*[low[k] + h * np.arange(size[k]) for k in range(3)], indexing="ij"), -1)
        ball = np.linalg.norm(P, axis=-1)
        f = np.maximum(f, 11.55 - ball).astype(np.float32)  # lies on the ball, and ends just under its skin
        for k in range(3):
            f[(slice(None),) * k + ([0, -1],)] = 0.8
        g = vdb.FloatGrid(3 * h); g.copyFromArray(np.clip(f, -3 * h, 3 * h).astype(np.float32))
        p, _, q = g.convertToPolygons(0.0)
        p = np.asarray(p, float) * h + low
        me = bpy.data.meshes.new(name)
        me.from_pydata(np.stack([p[:, 0], -p[:, 2], p[:, 1]], 1).tolist(), [], np.asarray(q).tolist())
        o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
        me.validate(); bpy.context.view_layer.objects.active = o
        m = o.modifiers.new("d", "DECIMATE"); m.ratio = min(1, 6500 / (2 * len(q))); bpy.ops.object.modifier_apply(modifier="d")
        o.data.polygons.foreach_set("use_smooth", [True] * len(o.data.polygons))
        v = np.array([x.co for x in o.data.vertices]); v = np.stack([v[:, 0], v[:, 2], -v[:, 1]], 1)
        # colour: pale tendon at both ends (where it holds the ball, and far behind), red between; the lines follow its length
        far = np.linalg.norm(v, axis=1) - BALL
        front, rear = step(3.2, 0.3, far) * step(0.0, 5.0, v[:, 2]), step(-27, -30, v[:, 2])
        if name.endswith("Slant"):
            front = step(1.9, 0.3, far) * step(-9, -4, v[:, 2])
        red = mix((0.40, 0.055, 0.045), (0.56, 0.11, 0.085), 0.5 + 0.5 * np.sin(v[:, 0] * 2.1 + v[:, 1] * 2.7))
        c = mix(red, (0.74, 0.62, 0.52), np.maximum(front, rear) * 0.9)
        at = o.data.color_attributes.new("Color", "BYTE_COLOR", "POINT")
        at.data.foreach_set("color", np.concatenate([c, np.ones((len(v), 1))], 1).ravel())
        print("MUSCLE", name, len(o.data.polygons), v.min(0).round(1), v.max(0).round(1), "nearest to the ball", far.min().round(2))
    path = os.path.join(OUT, "muscles.glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_yup=True, export_materials="NONE", export_texcoords=False, export_vertex_color="ACTIVE", export_animations=False)
    pack(path)
    print("MUSCLES", round(os.path.getsize(path) / 1e6, 2), "MB")


if ONLY in ("", "front"):
    iris(); white(); section()
    head("nerve", 0.45, 0.0, 0.0); head("nerve-glaucoma", 0.96, 1.0, 1.0)
if ONLY in ("", "back"):
    rng = np.random.default_rng(5)
    L = tree(); print("VESSELS", len(L.s))
    back("back-wide", 1536, (0, 0), EDGE, L)
    for name, what in (("back", ""), ("back-diabetes", "diabetes"), ("back-macula", "macula")):
        back(name, 1536, (-3, 0), 30, L, what)
if ONLY in ("", "muscles"):
    muscles()

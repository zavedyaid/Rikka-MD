"""
Ikon item 3D (assets/cards/rpg/*.png, 256x256), medali, dan panggung podium leaderboard
(assets/cards/leaderboard-3d.png). Dirender sendiri dengan raymarching — butuh numpy + pillow.
    python3 scripts/assets/build-3d.py
"""
import numpy as np
from PIL import Image, ImageFilter

norm = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
L = lambda x, y, z: np.sqrt(x * x + y * y + z * z)

# ── bentuk dasar (y ke atas, kamera di +z) ──
def sphere(p, c, r): return L(p[0]-c[0], p[1]-c[1], p[2]-c[2]) - r
def ellipsoid(p, c, r):
    x, y, z = p[0]-c[0], p[1]-c[1], p[2]-c[2]
    k0 = L(x/r[0], y/r[1], z/r[2]); k1 = L(x/r[0]**2, y/r[1]**2, z/r[2]**2)
    return k0 * (k0 - 1) / (k1 + 1e-9)
def rbox(p, c, b, r=0.04):
    q = [np.abs(p[i]-c[i]) - b[i] + r for i in range(3)]
    return L(*[np.maximum(a, 0) for a in q]) + np.minimum(np.maximum(q[0], np.maximum(q[1], q[2])), 0) - r
def cyl(p, c, r, h, round=0.03):  # sumbu y
    dx = np.hypot(p[0]-c[0], p[2]-c[2]) - r + round; dy = np.abs(p[1]-c[1]) - h + round
    return np.minimum(np.maximum(dx, dy), 0) + np.hypot(np.maximum(dx, 0), np.maximum(dy, 0)) - round
def torus(p, c, R, r):  # menghadap kamera
    return np.hypot(np.hypot(p[0]-c[0], p[1]-c[1]) - R, p[2]-c[2]) - r
def capsule(p, a, b, ra, rb=None):
    rb = ra if rb is None else rb
    pa = [p[i]-a[i] for i in range(3)]; ba = [b[i]-a[i] for i in range(3)]
    h = np.clip(sum(pa[i]*ba[i] for i in range(3)) / sum(v*v for v in ba), 0, 1)
    return L(*[pa[i]-ba[i]*h for i in range(3)]) - (ra + (rb - ra) * h)
def poly2(x, y, v):
    d = (x-v[0][0])**2 + (y-v[0][1])**2; s = np.ones_like(x)
    j = len(v) - 1
    for i in range(len(v)):
        ex, ey = v[j][0]-v[i][0], v[j][1]-v[i][1]; wx, wy = x-v[i][0], y-v[i][1]
        t = np.clip((wx*ex + wy*ey) / (ex*ex + ey*ey), 0, 1)
        d = np.minimum(d, (wx-ex*t)**2 + (wy-ey*t)**2)
        c1, c2, c3 = y >= v[i][1], y < v[j][1], ex*wy > ey*wx
        s = np.where((c1 & c2 & c3) | (~c1 & ~c2 & ~c3), -s, s); j = i
    return s * np.sqrt(d)
def prism(p, v, half, bevel=0.03, dome=0.0):
    d2 = poly2(p[0], p[1], v)
    hz = half + dome * np.clip(-d2 * 3, 0, 1)  # menggembung di tengah
    wx, wy = d2 + bevel, np.abs(p[2]) - hz + bevel
    return (np.minimum(np.maximum(wx, wy), 0) + np.hypot(np.maximum(wx, 0), np.maximum(wy, 0)) - bevel) * 0.8

# ── material: (warna, metalik, kekasaran) ──
M = lambda r, g, b, metal=0.0, rough=0.4: (np.array([r, g, b]) / 255.0, metal, rough)
GOLD = M(255, 196, 70, 1, .22); SILVER = M(215, 222, 235, 1, .2); BRONZE = M(214, 132, 76, 1, .28); STEEL = M(190, 204, 222, 1, .18)
RED = M(226, 36, 66, 0, .08); BLUE = M(38, 96, 210, .35, .2); CYAN = M(60, 205, 240, .85, .05); WOOD = M(150, 92, 48, 0, .55); DWOOD = M(100, 58, 30, 0, .6)
LEATHER = M(160, 100, 56, 0, .5); STONE = M(128, 136, 156, .25, .65); IVORY = M(240, 228, 200, 0, .25); GREEN = M(52, 170, 82, 0, .3); DGREEN = M(30, 110, 56, 0, .4)
ORANGE = M(245, 128, 46, .45, .25); DARK = M(24, 22, 34, 0, .1); GLASS = M(200, 225, 255, .5, .04)

def medal(mat):
    def f():
        star = [(np.sin(i*np.pi/5) * (.34 if i % 2 == 0 else .15), np.cos(i*np.pi/5) * (.34 if i % 2 == 0 else .15) - .12) for i in range(10)]
        return [
            (lambda p: prism((p[0], p[1], p[2]+.12), [(-.56, .95), (-.14, .95), (.16, .22), (-.2, .16)], .05), M(214, 40, 60, 0, .35)),
            (lambda p: prism((p[0], p[1], p[2]+.12), [(.14, .95), (.56, .95), (.2, .16), (-.16, .22)], .05), M(36, 92, 200, 0, .35)),
            (lambda p: np.minimum(cyl((p[0], p[2], p[1]), (0, 0, -.12), .6, .09, .05), torus(p, (0, -.12, .08), .52, .065)), mat),
            (lambda p: prism((p[0], p[1], p[2]-.1), star, .05, .025, .06), mat),
        ]
    return f

def star_pts(R, r, cy=0): return [(np.sin(i*np.pi/5) * (R if i % 2 == 0 else r), np.cos(i*np.pi/5) * (R if i % 2 == 0 else r) + cy) for i in range(10)]
heart_pts = [(16*np.sin(t)**3/19, (13*np.cos(t)-5*np.cos(2*t)-2*np.cos(3*t)-np.cos(4*t))/19 + .08) for t in np.linspace(0, 2*np.pi, 44, endpoint=False)]
shield_pts = [(-.68, .68), (0, .84), (.68, .68), (.64, -.02), (.4, -.52), (0, -.86), (-.4, -.52), (-.64, -.02)]
leaf_pts = [(-.02, -.66), (-.46, -.32), (-.55, .14), (-.3, .56), (.1, .92), (.42, .5), (.55, .08), (.4, -.34)]

def coin():
    def disc_(c): return lambda p: np.minimum(cyl((p[0], p[2], p[1]), (c[0], c[2], c[1]), .56, .09, .04), torus(p, (c[0], c[1], c[2]+.08), .48, .045))
    return [(disc_((-.3, -.22, -.3)), GOLD), (disc_((.34, -.34, -.12)), GOLD), (disc_((0, .14, .16)), GOLD), (lambda p: prism((p[0], p[1]-.14, p[2]-.26), star_pts(.27, .12), .025, .015, .02), GOLD)]

SCENES = {
    "coin": (coin, (.1, -.35, 0)),
    "sword": (lambda: [
        (lambda p: prism(p, [(0, 1.08), (.17, .84), (.15, -.26), (-.15, -.26), (-.17, .84)], .025, .02, .07), STEEL),
        (lambda p: rbox(p, (0, -.34, 0), (.48, .09, .13), .07), GOLD),
        (lambda p: cyl(p, (0, -.64, 0), .09, .24), LEATHER),
        (lambda p: np.minimum.reduce([torus((p[0], p[2], p[1]), (0, 0, y), .09, .022) for y in (-.52, -.64, -.76)]), DWOOD),
        (lambda p: sphere(p, (0, -.95, 0), .14), GOLD),
        (lambda p: sphere(p, (0, -.34, .14), .085), RED),
    ], (0, -.4, -.7)),
    "shield": (lambda: [
        (lambda p: prism(p, shield_pts, .08, .05, .12), SILVER),
        (lambda p: prism((p[0], p[1], p[2]-.09), [(x*.8, y*.8) for x, y in shield_pts], .06, .04, .12), BLUE),
        (lambda p: prism((p[0], p[1], p[2]-.22), star_pts(.34, .15), .05, .03, .05), GOLD),
    ], (.08, -.38, 0)),
    "potion": (lambda: [
        (lambda p: sphere(p, (0, -.24, 0), .66), RED),
        (lambda p: cyl(p, (0, .5, 0), .2, .26, .06), GLASS),
        (lambda p: torus((p[0], p[2], p[1]), (0, 0, .74), .21, .06), GOLD),
        (lambda p: cyl(p, (0, .9, 0), .17, .14, .06), WOOD),
        (lambda p: torus((p[0], p[2], p[1]), (0, 0, .2), .5, .045), GOLD),
    ], (.25, -.3, .12)),
    "gem": (lambda: [(lambda p: np.maximum.reduce(
        [p[1]-.56] + [(np.cos(a)*p[0] + np.sin(a)*p[2])*.78 + (p[1]-.24)*.62 - .56 for a in np.arange(8)*np.pi/4] + [(np.cos(a)*p[0] + np.sin(a)*p[2])*.72 - (p[1]-.1)*.7 - .58 for a in np.arange(8)*np.pi/4] + [-p[1]-.9]) , CYAN)], (.32, .3, 0)),
    "heart": (lambda: [(lambda p: prism(p, heart_pts, .06, .06, .28), RED)], (.05, -.3, -.05)),
    "star": (lambda: [(lambda p: prism(p, star_pts(.96, .44), .06, .04, .24), GOLD)], (.1, -.3, -.06)),
    "fish": (lambda: [
        (lambda p: ellipsoid(p, (-.14, 0, 0), (.7, .46, .24)), ORANGE),
        (lambda p: prism(p, [(.4, 0), (.98, .48), (.82, 0), (.98, -.48)], .05, .03), M(235, 84, 40, .4, .3)),
        (lambda p: prism(p, [(-.36, .34), (.12, .74), (.24, .3)], .035, .02), M(235, 84, 40, .4, .3)),
        (lambda p: sphere(p, (-.5, .1, .19), .11), IVORY),
        (lambda p: sphere(p, (-.52, .1, .29), .055), DARK),
        (lambda p: torus(p, (-.2, 0, .2), .24, .025) + np.where(p[0] < -.2, 1.0, 0.0), M(200, 80, 30, .4, .3)),
    ], (.08, -.3, .15)),
    "leaf": (lambda: [
        (lambda p: prism((p[0], p[1], p[2]-.22*p[0]*p[0]), leaf_pts, .025, .02, .07), GREEN),
        (lambda p: capsule(p, (-.06, -.98, 0), (.08, .7, .13), .05, .012), DGREEN),
    ], (.15, -.35, -.55)),
    "ore": (lambda: [
        (lambda p: np.maximum.reduce([p[0]*n[0] + p[1]*n[1] + p[2]*n[2] - d for n, d in [(norm(np.array(v, float)), d) for v, d in (((1, .2, .3), .72), ((-1, .3, .2), .7), ((0, 1, .2), .6), ((0, -1, 0), .52), ((.5, .7, .7), .68), ((-.6, .2, 1), .62), ((.6, -.3, 1), .64), ((0, 0, -1), .6), ((-.7, -.6, .5), .66), ((.8, .7, -.2), .72), ((-.4, .9, .5), .66))]]), STONE),
        (lambda p: np.minimum.reduce([ellipsoid(p, c, (.15, .13, .13)) for c in ((-.28, .2, .5), (.3, -.08, .56), (.02, -.34, .52), (.22, .42, .3))]), GOLD),
    ], (.3, -.4, 0)),
    "bag": (lambda: [
        (lambda p: np.minimum(ellipsoid(p, (0, -.24, 0), (.72, .62, .56)), capsule(p, (0, .1, 0), (0, .5, 0), .36, .14)), LEATHER),
        (lambda p: prism(p, [(-.16, .5), (-.36, .9), (0, .76), (.36, .9), (.16, .5)], .1, .05), LEATHER),
        (lambda p: torus((p[0], p[2], p[1]), (0, 0, .5), .17, .06), M(220, 50, 60, 0, .4)),
        (lambda p: cyl((p[0], p[2], p[1]), (0, .55, -.28), .23, .05, .03), GOLD),
    ], (.12, -.3, 0)),
    "fang": (lambda: [
        (lambda p: np.minimum.reduce([capsule(p, a + (0,), b + (0,), ra, rb) for a, b, ra, rb in (((-.38, .55), (-.08, .2), .3, .25), ((-.08, .2), (.14, -.16), .25, .18), ((.14, -.16), (.27, -.54), .18, .1), ((.27, -.54), (.24, -.92), .1, .012))]), IVORY),
        (lambda p: capsule(p, (-.5, .8, 0), (-.34, .52, 0), .33, .31), GOLD),
        (lambda p: torus(p, (-.55, .92, 0), .13, .04), GOLD),
    ], (.1, -.3, .1)),
    "crate": (lambda: [
        (lambda p: rbox(p, (0, 0, 0), (.6, .6, .6), .03), WOOD),
        (lambda p: np.minimum.reduce([rbox(p, (x, y, 0), (.1, .1, .65)) for x in (-.55, .55) for y in (-.55, .55)] + [rbox(p, (x, 0, z), (.1, .65, .1)) for x in (-.55, .55) for z in (-.55, .55)] + [rbox(p, (0, y, z), (.65, .1, .1)) for y in (-.55, .55) for z in (-.55, .55)]), DWOOD),
        (lambda p: np.minimum(prism((p[0], p[1], p[2]-.61), [(-.5, -.38), (-.38, -.5), (.5, .38), (.38, .5)], .03, .02), prism((p[0], p[1], p[2]), [(-.06, -.06), (-.05, .06), (.06, .05)], .01) + 9), DWOOD),
        (lambda p: rbox(p, (0, 0, .65), (.15, .18, .04), .03), GOLD),
    ], (.45, -.6, 0)),
    "medal1": (medal(GOLD), (.04, -.25, 0)),
    "medal2": (medal(SILVER), (.04, -.25, 0)),
    "medal3": (medal(BRONZE), (.04, -.25, 0)),
    # bingkai foto juara
    "ring1": (lambda: [(lambda p: torus(p, (0, 0, 0), 1.05, .09), GOLD)], (0, 0, 0)),
    "ring2": (lambda: [(lambda p: torus(p, (0, 0, 0), 1.05, .09), SILVER)], (0, 0, 0)),
    "ring3": (lambda: [(lambda p: torus(p, (0, 0, 0), 1.05, .09), BRONZE)], (0, 0, 0)),
}

def env(d):  # studio: langit gradien + softbox → pantulan logam terlihat nyata
    y = d[..., 1]
    col = np.where(y[..., None] > 0, np.array([.42, .5, .68]) * y[..., None] + np.array([.55, .52, .55]) * (1 - y[..., None]), np.array([.16, .12, .12]) * (-y[..., None]) + np.array([.5, .42, .38]) * (1 + y[..., None]))
    for dv, sharp, gain, tint in (((-.6, .7, .55), 26, 1.5, (1, .97, .92)), ((.85, .15, .4), 40, .9, (.8, .88, 1)), ((.2, -.3, .9), 14, .25, (1, .85, .7))):
        col = col + np.clip((d * norm(np.array(dv, float))).sum(-1), 0, 1)[..., None] ** sharp * gain * np.array(tint)
    return col

LIGHT = norm(np.array([-.55, .75, .65]))

def march(field, ro, rd, tmax, steps=110, eps=.0015):
    n = ro.shape[0]; t = np.zeros(n); hit = np.zeros(n, bool); live = np.arange(n)
    for _ in range(steps):
        p = ro[live] + rd[live] * t[live, None]
        d = field(p.T)
        done = d < eps
        hit[live[done]] = True
        t[live] += np.where(done, 0, d * .85)
        live = live[~done & (t[live] < tmax)]
        if not live.size: break
    return t, hit

def shade(parts, field, p, rd, scale=1.0):
    e = .002 * scale
    k = np.array([[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]], float)
    n = norm(sum(k[i] * field((p + k[i] * e).T)[:, None] for i in range(4)))
    which = np.argmin(np.stack([f(p.T) for f, _ in parts]), axis=0)
    alb = np.stack([m[0] for _, m in parts])[which]; metal = np.array([m[1] for _, m in parts])[which][:, None]; rough = np.array([m[2] for _, m in parts])[which][:, None]
    ao = np.ones(len(p))
    for i in range(1, 6):
        h = .045 * i * scale
        ao -= np.clip(h - field((p + n * h).T), 0, None) / scale * (1.6 / i)
    ao = np.clip(ao, .25, 1)[:, None]
    _, blocked = march(field, p + n * .01 * scale, np.broadcast_to(LIGHT, p.shape), 3 * scale, 50, .002 * scale)
    sh = np.where(blocked, .35, 1.0)[:, None]
    v = -rd; ndl = np.clip(n @ LIGHT, 0, 1)[:, None]; fill = np.clip(n @ norm(np.array([.8, -.1, .5])), 0, 1)[:, None]
    refl = norm(rd - 2 * (rd * n).sum(-1, keepdims=True) * n)
    spec = np.clip((n * norm(LIGHT + v)).sum(-1), 0, 1)[:, None] ** (4 / (rough ** 2 + .01))
    fres = (1 - np.clip((n * v).sum(-1), 0, 1))[:, None] ** 4
    soft = env(refl) * (1 - rough) + env(n) * rough
    dielectric = alb * (.3 * env(n) + 1.0 * ndl * sh + .28 * fill) * ao + spec * sh * (1 - rough) * 1.1 + soft * (.05 + .35 * fres) * (1 - rough)
    metallic = alb * soft * 1.0 * ao + alb * ndl * sh * .25 + alb * spec * sh * 1.4 + fres * .25
    col = dielectric * (1 - metal) + metallic * metal
    return (col * (2.51 * col + .03)) / (col * (2.43 * col + .59) + .14)  # tone mapping filmik

def rot(rx, ry, rz):
    c, s = np.cos, np.sin
    X = np.array([[1, 0, 0], [0, c(rx), -s(rx)], [0, s(rx), c(rx)]]); Y = np.array([[c(ry), 0, s(ry)], [0, 1, 0], [-s(ry), 0, c(ry)]]); Z = np.array([[c(rz), -s(rz), 0], [s(rz), c(rz), 0], [0, 0, 1]])
    return X @ Y @ Z

def icon(name, size=256, ss=2):
    build, angle = SCENES[name]
    parts = build(); R = rot(*angle)
    # putar objek = putar sinar kebalikannya
    wrapped = [((lambda p, f=f: f(tuple(R.T @ np.asarray(p)))), m) for f, m in parts]
    field = lambda p: np.minimum.reduce([f(p) for f, _ in wrapped])
    n = size * ss; u = (np.arange(n) + .5) / n * 2.4 - 1.2
    X, Y = np.meshgrid(u, -u)
    ro = np.stack([X.ravel(), Y.ravel(), np.full(n*n, 4.0)], 1)
    rd = np.broadcast_to(np.array([0, 0, -1.0]), ro.shape)
    t, hit = march(field, ro, rd, 8)
    rgba = np.zeros((n*n, 4))
    if hit.any():
        p = ro[hit] + rd[hit] * t[hit, None]
        rgba[hit, :3] = np.clip(shade(wrapped, field, p, rd[hit]), 0, 1) ** (1/1.15); rgba[hit, 3] = 1
    img = Image.fromarray((rgba.reshape(n, n, 4) * 255).astype(np.uint8), "RGBA").resize((size, size), Image.LANCZOS)
    a = img.getchannel("A")
    shadow = Image.new("RGBA", img.size, (0, 0, 0, 0))
    shadow.paste((10, 8, 24, 255), (0, int(size * .035)), a.point(lambda v: int(v * .45)))
    shadow = shadow.filter(ImageFilter.GaussianBlur(size * .025))
    return Image.alpha_composite(shadow, img)

# ── panggung podium 1920×1005 (proyeksi miring: muka depan = piksel 1:1) ──
W, H, K = 1920, 1005, .34
BLOCKS = [(960, 440, 250, GOLD), (450, 500, 235, SILVER), (1470, 530, 235, BRONZE)]  # (x tengah, y tepi atas muka, ½ lebar, material)
FLOOR = 672

def layer(bg, parts, kx):
    """Render `parts` di atas latar. kx = geser sinar mendatar → sisi samping balok ikut terlihat."""
    field = lambda p: np.minimum.reduce([f(p) for f, _ in parts])
    X, Y = np.meshgrid(np.arange(W) + .5, np.arange(H) + .5)
    y0, y1 = 300, 730
    x, y = X[y0:y1].ravel(), Y[y0:y1].ravel()
    ro = np.stack([x - kx * 500, -y + K * 500, np.full(x.shape, 500.0)], 1)
    rd = np.broadcast_to(norm(np.array([kx, -K, -1.0])), ro.shape)
    t, hit = march(field, ro, rd, 1200, 160, .35)
    region = bg[y0:y1].reshape(-1, 3).copy()
    p = ro[hit] + rd[hit] * t[hit, None]
    region[hit] = np.clip(shade(parts, field, p, rd[hit], 90.0) * 1.12, 0, 1)
    bg[y0:y1] = region.reshape(y1 - y0, W, 3)

def stage():
    D = 80.0
    X, Y = np.meshgrid(np.arange(W) + .5, np.arange(H) + .5)
    # latar: gelap + sorot lampu + debu cahaya
    bg = np.zeros((H, W, 3)) + np.array([12, 12, 26]) / 255
    for cx, cy, rx, ry, col, g in ((960, 300, 520, 430, (90, 74, 190), .85), (450, 380, 340, 330, (70, 110, 190), .42), (1470, 400, 340, 330, (190, 100, 70), .38)):
        bg += np.exp(-(((X-cx)/rx)**2 + ((Y-cy)/ry)**2) * 1.8)[..., None] * np.array(col) / 255 * g
    for sx in (250, 710, 1210, 1670):
        beam = np.exp(-(((X - (sx + (960 - sx) * Y / 900)) / (30 + Y * .16)) ** 2)) * np.clip(1 - Y / 700, 0, 1)
        bg += beam[..., None] * .085
    rng = np.random.default_rng(7)
    for _ in range(150):
        x, y, r = rng.uniform(0, W), rng.uniform(0, 660), rng.uniform(1, 3.4)
        bg += np.exp(-(((X-x)**2 + (Y-y)**2) / r**2))[..., None] * np.array([1, .86, .55]) * rng.uniform(.2, .75)
    layer(bg, [(lambda p: rbox((p[0], p[1], p[2]), (960, -(FLOOR + 12), -90), (830, 13, 135), 8), M(62, 66, 104, .75, .2))], 0)
    for (cx, top, hw, m), kx in zip(BLOCKS, (0, -.3, .3)):
        # bayangan kontak di lantai
        bg *= 1 - .5 * np.exp(-(((X - cx) / (hw + 40))**8 + ((Y - FLOOR + 6) / 22)**2))[..., None]
        parts = [(lambda p, x=cx, y=top, hw=hw: rbox((p[0], p[1], p[2]), (x, -(y + FLOOR) / 2, -D), (hw - 8, (FLOOR - y) / 2, D), 10), (m[0] * .85, .9, .26)),
                 (lambda p, x=cx, y=top, hw=hw: rbox((p[0], p[1], p[2]), (x, -(y + 9), -D + 6), (hw + 6, 11, D + 6), 7), m)]
        layer(bg, parts, kx)
        # plakat depan: kaca gelap bergradasi + kilap miring, supaya teks putih terbaca
        x0, x1, ya, yb = cx - hw + 28, cx + hw - 28, top + 36, FLOOR - 14
        inside = np.clip(.5 - (np.maximum(np.abs(X - cx) - (x1 - x0) / 2 + 14, 0)**2 + np.maximum(np.abs(Y - (ya + yb) / 2) - (yb - ya) / 2 + 14, 0)**2)**.5 + 14, 0, 1)
        k = np.clip((Y - ya) / (yb - ya), 0, 1)[..., None]
        glass = np.array([14, 12, 26]) / 255 + m[0] * (.30 - .2 * k)
        glass = glass + np.exp(-(((X - x0) - (Y - ya) * .9 - hw * .55) / 46)**2)[..., None] * .1
        rim = np.clip(.5 - (np.maximum(np.abs(X - cx) - (x1 - x0) / 2 + 11, 0)**2 + np.maximum(np.abs(Y - (ya + yb) / 2) - (yb - ya) / 2 + 11, 0)**2)**.5 + 14, 0, 1)
        bg = bg * (1 - rim[..., None]) + np.clip(m[0] * 1.15, 0, 1) * rim[..., None]
        bg = bg * (1 - inside[..., None]) + glass * inside[..., None]
    fade = np.clip((Y - 690) / 26, 0, 1)[..., None]
    bg = bg * (1 - fade * .62) + np.array([10, 10, 20]) / 255 * fade * .62
    return Image.fromarray((np.clip(bg, 0, 1) * 255).astype(np.uint8), "RGB")

if __name__ == "__main__":
    import sys
    for name in SCENES:
        icon(name).save(f"assets/cards/rpg/{name}.png", optimize=True)
        print(name, flush=True)
    stage().save("assets/cards/leaderboard-3d.png", optimize=True)
    print("stage")

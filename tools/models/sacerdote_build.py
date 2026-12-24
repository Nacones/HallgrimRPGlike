"""Esculpe a OSVALD, sacerdote. python3 tools/models/sacerdote_build.py -> src/data/sacerdote-data.js"""

import sys, os

sys.path.insert(0, os.path.dirname(__file__))
from clases_b_lib import *

rng = np.random.default_rng(11)
J = dict(
    hips=[0, 1.0, 0],
    spine=[0, 1.12, 0],
    chest=[0, 1.33, -0.005],
    neck=[0, 1.60, 0.005],
    head=[0, 1.675, 0.04],
)
for s, g in S:
    J['sh' + s] = [g * 0.07, 1.54, 0]
    J['ua' + s] = [g * 0.285, 1.525, -0.01]
    J['la' + s] = [g * 0.497, 1.313, -0.02]
    J['ha' + s] = [g * 0.69, 1.12, 0]
    J['ul' + s] = [g * 0.125, 0.95, 0]
    J['ll' + s] = [g * 0.17, 0.52, 0.015]
    J['ft' + s] = [g * 0.20, 0.1, -0.015]
seg = lambda a, b, t, o=(0, 0, 0): V(J[a]) * (1 - t) + V(J[b]) * t + V(o)
skin = [0.50, 0.30, 0.215]
wool = [0.088, 0.070, 0.060]
woolD = [0.045, 0.036, 0.032]
wool2 = [0.15, 0.118, 0.092]
linen = [0.30, 0.25, 0.18]
iv = [0.50, 0.43, 0.30]
lea = [0.075, 0.04, 0.022]
leaD = [0.03, 0.018, 0.012]
leaL = [0.17, 0.09, 0.042]
iron = [0.34, 0.35, 0.37]
ironD = [0.12, 0.12, 0.13]
bronze = [0.48, 0.29, 0.10]
hairc = [0.30, 0.27, 0.24]
hairD = [0.13, 0.11, 0.095]
# ---------------- HABITO + PIEL
b = Part('body', 0.0125, 5200)
b.add(ell([0, 1.0, 0.0], [0.20, 0.15, 0.175]), 'hips', wool, 0.05).add(
    ell([0, 1.175, 0.045], [0.225, 0.20, 0.20]), 'spine', wool, 0.06
)  # panza
b.add(ell([0, 1.40, -0.005], [0.245, 0.20, 0.165]), 'chest', wool, 0.07).add(
    ell([0, 1.36, 0.075], [0.19, 0.12, 0.11]), 'chest', wool, 0.05
)
b.add(cone([0, 1.54, -0.02], [0, 1.68, 0.03], 0.092, 0.078), 'neck', skin, 0.03)
for s, g in S:
    m = lambda x, y, z: [g * x, y, z]
    b.add(ell(m(0.13, 1.46, -0.09), [0.12, 0.12, 0.06]), 'chest', wool, 0.04).add(
        cone(m(0.225, 1.555, -0.02), m(0.06, 1.62, -0.03), 0.072, 0.06),
        {'chest': 0.7, 'sh' + s: 0.3},
        wool,
        0.045,
    )
    b.add(
        ell(m(0.305, 1.515, -0.01), [0.115, 0.125, 0.115], (0, 0, g * 0.7)), 'ua' + s, wool, 0.04
    ).add(cone(J['ua' + s], J['la' + s], 0.092, 0.083), 'ua' + s, wool, 0.05)
    b.add(
        cone(J['la' + s], seg('la' + s, 'ha' + s, 0.42), 0.084, 0.092), 'la' + s, wool, 0.04
    )  # manga corta y ancha
    b.cut(
        cone(seg('la' + s, 'ha' + s, 0.36), seg('la' + s, 'ha' + s, 0.75), 0.072, 0.082),
        0.01,
        woolD,
    )
    b.add(cone(seg('la' + s, 'ha' + s, 0.1), J['ha' + s], 0.056, 0.043), 'la' + s, linen, 0.006)
    b.add(cone(J['ul' + s], J['ll' + s], 0.118, 0.085), 'ul' + s, woolD, 0.05).add(
        cone(J['ll' + s], J['ft' + s], 0.082, 0.062), 'll' + s, lea, 0.03
    )
    b.add(
        cone(m(0.20, 0.10, -0.035), m(0.203, 0.085, 0.05), 0.068, 0.064), 'ft' + s, lea, 0.03
    ).add(ell(m(0.208, 0.055, 0.115), [0.068, 0.054, 0.105]), 'ft' + s, lea, 0.03).add(
        box(m(0.205, 0.018, 0.05), [0.068, 0.018, 0.16], (0, 0, 0), 0.012), 'ft' + s, leaD, 0.004
    )

# cabeza ancha, papada, nariz gruesa
b.add(ell([0, 1.795, 0.03], [0.092, 0.108, 0.108]), 'head', skin, 0.03).add(
    box([0, 1.715, 0.066], [0.064, 0.050, 0.054], (0.1, 0, 0), 0.034), 'head', skin, 0.035
).add(ell([0, 1.665, 0.045], [0.075, 0.045, 0.06]), 'head', skin, 0.03)
b.add(
    curve([[0, 1.812, 0.134], [0, 1.78, 0.158], [0, 1.757, 0.168]], [0.013, 0.017, 0.0225]),
    'head',
    skin,
    0.012,
).add(cone([-0.02, 1.752, 0.150], [0.02, 1.752, 0.150], 0.015, 0.015), 'head', skin, 0.006)
for s, g in S:
    b.add(ell([g * 0.052, 1.757, 0.108], [0.034, 0.026, 0.03]), 'head', skin, 0.014).add(
        cone([g * 0.012, 1.815, 0.134], [g * 0.072, 1.818, 0.098], 0.0165, 0.014),
        'head',
        skin,
        0.008,
    ).add(
        ell([g * 0.098, 1.77, 0.018], [0.015, 0.038, 0.025], (0, g * 0.3, 0)), 'head', skin, 0.006
    )
    b.cut(ell([g * 0.039, 1.790, 0.134], [0.021, 0.012, 0.018]), 0.012, [0.10, 0.045, 0.035])
for s, g in S:
    b.add(
        ell([g * 0.039, 1.789, 0.115], [0.012, 0.007, 0.012]),
        'head',
        [0.28, 0.33, 0.30],
        0.002,
        0.3,
    )


def folds(p):  # pliegues de lana: verticales en torso, anulares en mangas
    a = np.arctan2(p[:, 0], p[:, 2])
    t = np.clip((1.52 - p[:, 1]) / 0.3, 0, 1) * (np.abs(p[:, 0]) < 0.27) * (p[:, 1] > 0.95)
    w = 0.0055 * t * np.sin(a * 9 + fbm(p * 6, 2, 3) * 5)
    arm = (np.abs(p[:, 0]) > 0.27) & (p[:, 1] > 1.2)
    q = np.abs(p[:, 0]) * 0.707 - p[:, 1] * 0.707
    w = w + arm * 0.0065 * np.sin(q * 85 + fbm(p * 9, 2, 4) * 7 + p[:, 2] * 18)
    return w * (p[:, 1] < 1.56)


b.displace(folds)


def bodypaint(p, n, C, X):
    k = fbm(p * 10, 3, 3)[:, None]
    sk = (C[:, 0] > 0.4)[:, None]
    wv = fbm(p * V([120, 40, 120]), 2, 9)[:, None]
    C = np.where(sk, C * (1 + 0.3 * k), C * (1 + 0.55 * k + 0.5 * wv))
    red = (
        np.exp(-((np.linalg.norm((p - V([0, 1.76, 0.16])) / V([0.075, 0.03, 0.05]), axis=1)) ** 2))[
            :, None
        ]
        * sk
    )
    C = C * (1 - 0.35 * red) + V([0.42, 0.13, 0.09]) * 0.35 * red
    X[:, 0] = np.where(sk[:, 0], 0.58, 0.94)
    return C, X


b.paint(bodypaint)
# ---------------- CAPILLA (cuello de lana enrollado) + CUERO
l = Part('leather', 0.0115, 2200)
l.add(
    curve(
        [
            [0.10, 1.585, 0.115],
            [0.185, 1.60, 0.03],
            [0.165, 1.63, -0.07],
            [0, 1.645, -0.115],
            [-0.165, 1.63, -0.07],
            [-0.185, 1.60, 0.03],
            [-0.10, 1.585, 0.115],
            [0, 1.545, 0.145],
            [0.10, 1.585, 0.115],
        ],
        [0.045, 0.052, 0.058, 0.062, 0.058, 0.052, 0.045, 0.04, 0.045],
    ),
    'chest',
    wool2,
    0.02,
    0.95,
)
l.add(ell([0, 1.56, -0.17], [0.12, 0.12, 0.055], (0.25, 0, 0)), 'chest', wool2, 0.04, 0.95)
sq = (1, 1, 0.90)
for y, r, c in ((1.045, 0.224, lea), (1.015, 0.226, lea), (0.985, 0.224, lea)):
    l.add(torus([0, y, 0.012], r, 0.021, (0, 0, 0), sq), 'hips', c, 0.012)
l.add(torus([0, 1.058, 0.012], 0.229, 0.010, (0, 0, 0), sq), 'hips', leaL, 0.003).add(
    torus([0, 0.972, 0.012], 0.229, 0.010, (0, 0, 0), sq), 'hips', leaL, 0.003
)
# libro de tapas de cuero en la cadera derecha
l.add(
    box([-0.255, 0.90, 0.03], [0.030, 0.095, 0.075], (0, 0, -0.10), 0.01), 'hips', lea, 0.004, 0.6
).add(
    box([-0.258, 0.90, 0.034], [0.022, 0.085, 0.078], (0, 0, -0.10), 0.004), 'hips', iv, 0.002, 0.9
)
for s, g in S:
    l.add(
        cone(seg('la' + s, 'ha' + s, 0.56), seg('la' + s, 'ha' + s, 0.94), 0.066, 0.056),
        'la' + s,
        lea,
        0.01,
    )
    for y in (0.33, 0.25, 0.17):
        l.add(
            torus(
                [g * (0.236 - 0.095 * y - 0.012), y, -0.012],
                0.080 - (y < 0.2) * 0.008,
                0.0115,
                (0, 0, 0),
            ),
            'll' + s,
            leaL,
            0.003,
        )


def leap(p, n, C, X):
    k = fbm(p * V([26, 12, 26]), 3, 5)[:, None]
    w = X[:, 0:1] > 0.9
    wv = fbm(p * V([110, 40, 110]), 2, 9)[:, None]
    C = C * (1 + np.where(w, 0.5 * k + 0.55 * wv, 0.6 * k))
    return C, X


l.paint(leap)
# ---------------- HIERRO
mt = Part('metal', 0.0095, 2900)
for s, g in S:  # hombreras de losa, dos laminas remachadas
    a = g * -0.62
    c = V([g * 0.335, 1.565, -0.01])
    for i, (off, hs) in enumerate(
        (
            ((0, 0), [0.105, 0.017, 0.135]),
            ((0.075, -0.085), [0.082, 0.014, 0.122]),
            ((0.125, -0.165), [0.062, 0.012, 0.108]),
        )
    ):
        R = rotm((0, 0, a - g * 0.33 * i))
        m = c + V([g * off[0], off[1], 0])
        mt.add(
            obox(m, R, hs, 0.008),
            {'ua' + s: 0.55, 'sh' + s: 0.45} if i == 0 else 'ua' + s,
            iron,
            0.003,
            0.45,
            0.55,
        )
        for z in (-1, 1):
            mt.add(
                ell(m + R @ V([g * hs[0] * 0.72, hs[1] + 0.002, z * hs[2] * 0.8]), [0.013] * 3),
                'ua' + s if i else {'ua' + s: 0.55, 'sh' + s: 0.45},
                bronze if i == 0 else ironD,
                0.002,
                0.45,
                0.6,
            )
        mt.add(
            obox(
                m + R @ V([g * (hs[0] - 0.008), 0.004, 0]),
                R,
                [0.010, hs[1] + 0.006, hs[2] + 0.003],
                0.004,
            ),
            'ua' + s if i else {'ua' + s: 0.55, 'sh' + s: 0.45},
            ironD,
            0.002,
            0.5,
            0.5,
        )
    for t, r in ((0.60, 0.070), (0.90, 0.062)):
        mt.add(
            torus(seg('la' + s, 'ha' + s, t), r, 0.0105, (0, 0, g * 0.785)),
            'la' + s,
            iron,
            0.004,
            0.45,
            0.5,
        )
    h, d, u = handframe(J, s)
    q = seg('la' + s, 'ha' + s, 0.75) + u * 0.063
    mt.add(
        obox(q, np.stack([d, u, V([0, 0, 1])], 1), [0.066, 0.010, 0.036], 0.005),
        'la' + s,
        iron,
        0.003,
        0.42,
        0.55,
    )
    mt.add(ell([g * 0.21, 0.052, 0.165], [0.064, 0.047, 0.055]), 'ft' + s, ironD, 0.006, 0.5, 0.5)
    mt.add(
        obox([g * 0.158, 1.37, 0.158], rotm((-0.12, g * 0.42, 0)), [0.052, 0.075, 0.011], 0.005),
        'chest',
        iron,
        0.003,
        0.45,
        0.55,
    )  # placas del pecho a los lados de la estola
    for y in (1.31, 1.43):
        mt.add(
            ell([g * 0.168, y, 0.172 - (y < 1.4) * -0.006], [0.011] * 3),
            'chest',
            bronze,
            0.002,
            0.4,
            0.6,
        )
mt.add(
    obox([0, 1.40, -0.172], rotm((0.08, 0, 0)), [0.115, 0.12, 0.013], 0.006),
    'chest',
    iron,
    0.003,
    0.45,
    0.55,
)
mt.add(
    obox([0, 1.012, 0.222], np.eye(3), [0.062, 0.058, 0.016], 0.006),
    'hips',
    iron,
    0.003,
    0.42,
    0.55,
).add(torus([0, 1.012, 0.24], 0.034, 0.009, (1.57, 0, 0)), 'hips', bronze, 0.002, 0.35, 0.7)
for a in (0.62, 1.0, 1.4, 1.9, 2.5, -0.62, -1.0, -1.4, -1.9, -2.5, 3.14):
    mt.add(
        ell([np.sin(a) * 0.247, 1.015, 0.012 + np.cos(a) * 0.222], [0.017, 0.020, 0.017]),
        'hips',
        iron,
        0.002,
        0.42,
        0.55,
    )


def links(P, pts, bone, r=0.0165, w=0.0048, col=ironD):
    q = densify(pts, 0.004)
    L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    n = int(L[-1] / (r * 1.55))
    for i in range(n + 1):
        x = L[-1] * i / n
        c = V([np.interp(x, L, q[:, k]) for k in range(3)])
        t = nz(
            V(
                [
                    np.interp(min(x + 0.01, L[-1]), L, q[:, k])
                    - np.interp(max(x - 0.01, 0), L, q[:, k])
                    for k in range(3)
                ]
            )
        )
        a = nz(np.cross(t, [0.1, 0.2, 0.97] if i % 2 else [0.9, 0.3, 0.1]))
        P.add(
            cone(c - t * r * 0.6, c + t * r * 0.6, w * 1.9, w * 1.9),
            bone if isinstance(bone, str) else bone(c),
            col,
            0.001,
            0.4,
            0.65,
        ) if P.res > 0.02 else P.add(
            ell(c, V(np.abs(t) * r * 0.75 + np.abs(a) * r * 0.62 + 0.0045)),
            bone if isinstance(bone, str) else bone(c),
            col,
            0.0015,
            0.4,
            0.65,
        )


links(
    mt,
    [
        [0.20, 1.555, 0.10],
        [0.17, 1.44, 0.205],
        [0.10, 1.33, 0.262],
        [0, 1.295, 0.275],
        [-0.10, 1.33, 0.262],
        [-0.17, 1.44, 0.205],
        [-0.20, 1.555, 0.10],
    ],
    lambda c: 'chest' if c[1] > 1.33 else {'chest': 0.5, 'spine': 0.5},
)
links(
    mt,
    [[-0.24, 1.01, 0.08], [-0.262, 0.975, 0.085], [-0.262, 0.985, 0.02], [-0.245, 1.01, -0.03]],
    'hips',
)
links(
    mt,
    [[0.10, 0.995, 0.225], [0.15, 0.93, 0.225], [0.215, 0.945, 0.16], [0.245, 0.99, 0.08]],
    'hips',
)
for y in (0.83, 0.97):
    mt.add(
        obox(
            [-0.262 + (0.9 - y) * 0.1, y, 0.105], rotm((0, 0, -0.1)), [0.034, 0.009, 0.010], 0.003
        ),
        'hips',
        bronze,
        0.002,
        0.4,
        0.6,
    )
mt.add(
    obox([-0.289, 0.90, 0.03], rotm((0, 0, -0.1)), [0.004, 0.035, 0.035], 0.002),
    'hips',
    bronze,
    0.002,
    0.4,
    0.6,
)
mt.paint(rust)
# ---------------- PELO: corona de tonsura y barba corta entrecana
h = Part('hair', 0.0088, 1700)
for i in range(26):
    a = 0.62 + i / 25 * (6.283 - 1.24)
    r = V([np.sin(a) * 0.094, 0, 0.022 + np.cos(a) * 0.112])
    y = 1.822 + 0.012 * np.sin(i * 2.1)
    n = nz([r[0], 0, r[2] - 0.02])
    h.add(
        curve(
            [
                V([r[0] * 0.90, y + 0.022, r[2] * 0.92]),
                r + V([0, y, 0]) + n * 0.008,
                r * V([1.02, 0, 1.02]) + V([0, y - 0.045, 0]) + n * 0.004,
                r * V([0.93, 0, 0.93]) + V([0, y - 0.085, 0]),
            ],
            [0.013, 0.0185, 0.017, 0.008],
        ),
        'head',
        V(hairc) * rng.uniform(0.7, 1.25),
        0.006,
        0.8,
    )
for s, g in S:
    h.add(
        curve(
            [[g * 0.012, 1.826, 0.150], [g * 0.05, 1.834, 0.136], [g * 0.082, 1.818, 0.098]],
            [0.0095, 0.0125, 0.007],
        ),
        'head',
        hairD,
        0.004,
        0.8,
    )
    h.add(
        curve(
            [[g * 0.006, 1.738, 0.168], [g * 0.045, 1.727, 0.150], [g * 0.073, 1.70, 0.115]],
            [0.013, 0.0165, 0.012],
        ),
        'head',
        hairc,
        0.006,
        0.75,
    ).add(
        curve(
            [[g * 0.094, 1.79, 0.04], [g * 0.094, 1.735, 0.052], [g * 0.080, 1.69, 0.075]],
            [0.013, 0.022, 0.025],
        ),
        'head',
        hairc,
        0.012,
        0.8,
    )
h.add(ell([0, 1.682, 0.098], [0.080, 0.046, 0.058]), 'head', hairc, 0.02, 0.8)
for i in range(18):
    a = (i % 6 - 2.5) / 2.5
    row = i // 6
    x = a * (0.078 - 0.01 * row)
    L = 0.05 + 0.045 * (1 - abs(a))
    y = 1.70 - 0.026 * row
    z = 0.105 + 0.022 * row + 0.038 * (1 - a * a)
    h.add(
        curve(
            [[x, y, z], [x * 1.0, y - L * 0.55, z + 0.02], [x * 0.72, y - L, z + 0.022]],
            [0.0175, 0.0165, 0.006],
        ),
        'head',
        V(hairc) * rng.uniform(0.65, 1.35),
        0.006,
        0.78,
    )


def hp(p, n, C, X):
    st = fbm(p * V([95, 14, 60]), 3, 14)[:, None]
    C = C * (1 + 1.1 * st) * (0.8 + 0.4 * np.clip(n[:, 1:2] + 0.2, 0, 1))
    return C, X


h.paint(hp)
b.paint(occ([l, mt, h], 0.34))
l.paint(occ([mt], 0.25))


# ---------------- ESTOLA (parte fija) con runas
def stcol(u, t, p):
    e = np.abs(u)
    bd = ((e > 0.70) & (e < 0.90))[:, None]
    k = fbm(p * 40, 3, 2)[:, None]
    d = np.clip((fbm(p * 9, 2, 6) + 0.1) * 1.6, 0, 1)[:, None]
    return (V(iv) * (1 - bd) + V([0.30, 0.055, 0.03]) * bd) * (1 + 0.5 * k) * (1 - 0.35 * d)


combo = Part('host', 0.02, 10)
combo.ops = [o for o in b.ops if o[2] not in ('haR', 'haL', 'head')] + [o for o in l.ops[:2]]
it = []
for s, g in S:
    it.append(
        (
            [
                [g * 0.02, 1.60, -0.26],
                [g * 0.105, 1.63, -0.21],
                [g * 0.15, 1.70, -0.05],
                [g * 0.135, 1.66, 0.09],
                [g * 0.105, 1.55, 0.22],
                [g * 0.092, 1.42, 0.26],
                [g * 0.085, 1.28, 0.30],
                [g * 0.078, 1.15, 0.29],
                [g * 0.074, 1.035, 0.25],
            ],
            0.050,
            0.016,
            stcol,
            (0.85, 0, 0),
            5,
        )
    )
    for i, (y, z) in enumerate(((1.475, 0.27), (1.375, 0.28), (1.265, 0.31), (1.16, 0.31))):
        for ln in G[(i * 2 + (g > 0)) % 6]:
            it.append(
                (
                    [[g * (0.098 - 0.012 * i) + x * 0.024, y + q * 0.036, z] for x, q in ln],
                    0.0052,
                    0.021,
                    [0.55, 0.34, 0.08],
                    (0.5, 0, 1),
                    2,
                )
            )
st = Bands('stole', combo, it)
# ---------------- TELA
cl = Cloth()
NC = 12


def hab(a, t):
    f = 0.045 + 0.135 * t**0.85
    return V(
        [
            np.sin(a) * (0.205 + f * (0.95 + 0.1 * abs(np.sin(a)))),
            1.0 - 0.865 * t,
            0.012 + np.cos(a) * (0.185 + f * 1.02),
        ]
    )


for i in range(NC):
    a = (i + 0.5) / NC * 2 * np.pi
    cl.chain(
        f'h{i}_',
        'hips',
        [hab(a, t) for t in (0, 0.27, 0.52, 0.76, 1)],
        'robe',
        link=f'h{(i + 1) % NC}_',
    )
wn = lambda u, k, sd: np.interp(
    u % NC,
    np.arange(NC * k + 1) / k,
    np.r_[(r := np.random.default_rng(sd).uniform(-1, 1, NC * k)), r[:1]],
)


def hf(u, v):
    return (
        0.020
        * np.clip(v * 1.25 + 0.08, 0, 1)
        * (
            np.sin(u * 2 * np.pi * 1.7 + wn(u, 1, 3) * 2.2) * 0.8
            + 0.35 * np.sin(u * 2 * np.pi * 3.4 + 1)
        )
        if 0
        else 0.021
        * np.clip(v * 1.2 + 0.1, 0, 1)
        * (np.sin(u * 2 * np.pi * 2 + wn(u, 1, 3) * 1.6) + 0.3 * np.sin(u * 2 * np.pi * 4 + 1))
    )


def hc(u, v, h):
    k = fbm(np.stack([u * 9, v * 10, u * 0], 1), 3, 5)[:, None]
    mud = np.clip((v - 0.72) * 3.2 + k[:, 0] * 0.9, 0, 1)[:, None]
    band = ((v > 0.865) & (v < 0.915))[:, None]
    c = V(wool) * 1.15 * (1 + 0.55 * k)
    c = np.where(band, V(wool2) * 1.5 * (1 + 0.4 * k), c)
    return c * (1 - 0.55 * mud) + V([0.062, 0.047, 0.034]) * 0.55 * mud


robe = Sheet(
    'robe',
    cl,
    [f'h{i}_' for i in range(NC)],
    72,
    10,
    hc,
    fold=hf,
    length=lambda u: 1 + 0.022 * wn(u, 3, 8),
    closed=True,
    th=0.012,
)
hem = []
for i in range(NC):  # cadena de runas discretas en el bajo
    for ln in G[i % 6]:
        hem.append(([(i + 0.5 + x * 0.11, 0.80 - y * 0.035) for x, y in ln], 0.0048))
# estola colgante: 2 cadenas dobles
cps = [robe]
for s, g in S:
    a0 = [g * 0.074, 1.03, 0.243]
    pts = [a0] + [
        [g * (0.076 + 0.012 * t), 1.03 - 0.70 * t, 0.012 + 0.232 + 0.125 * t**0.8 + 0.022]
        for t in (0.25, 0.5, 0.75, 1)
    ]
    cl.chain(f's{s}_', 'hips', pts, 'skirt', stiff=0.17, damp=0.80)
    fr = []
    for i in range(4):
        for ln in G[(i * 2 + 1 + (g > 0)) % 6]:
            fr.append(([(x * 0.5, 0.20 + 0.21 * i - y * 0.055) for x, y in ln], 0.0055))

    def sc(u, v, h):
        k = fbm(np.stack([u * 3, v * 30, u * 0 + g], 1), 3, 5)[:, None]
        e = np.abs(u)
        bd = ((e > 0.72) & (e < 0.92))[:, None] | ((v > 0.93) & (v < 0.965))[:, None]
        d = np.clip((v - 0.6) * 1.8 + k[:, 0], 0, 1)[:, None]
        return (V(iv) * (1 - bd) + V([0.30, 0.055, 0.03]) * bd) * (1 + 0.4 * k) * (1 - 0.5 * d)

    cps.append(
        Sheet(
            'st' + s,
            cl,
            [f's{s}_'],
            7,
            9,
            sc,
            fold=lambda u, v: 0.006 * np.sin(u * 3 + v * 7),
            length=lambda u: 1.0 + 0.0 * u,
            taper=[0.050, 0, 0],
            u0=-1,
            u1=1,
            out=[0, 0, 1],
            runes=fr,
            rcol=(0.55, 0.34, 0.08),
            off=0.004,
        )
    )
# relicario colgante (lado izq.) e incensario: cadenas con peso
c = Part('charms', 0.0085, 900)
cl.chain(
    'r',
    'hips',
    [[0.243, 0.985, 0.10], [0.262, 0.87, 0.112], [0.27, 0.74, 0.118]],
    'skirt',
    stiff=0.03,
    damp=0.87,
)
links(c, [[0.243, 0.985, 0.10], [0.262, 0.87, 0.112]], 'r0', 0.017, col=ironD)
links(c, [[0.262, 0.87, 0.112], [0.266, 0.81, 0.114]], 'r1', 0.017, col=ironD)
c.add(
    obox([0.27, 0.745, 0.118], np.eye(3), [0.030, 0.052, 0.030], 0.006),
    'r1',
    bronze,
    0.003,
    0.38,
    0.65,
).add(
    cone([0.27, 0.795, 0.118], [0.27, 0.832, 0.118], 0.038, 0.008), 'r1', bronze, 0.003, 0.38, 0.65
)
for y in (0.70, 0.79):
    c.add(
        obox([0.27, y, 0.118], np.eye(3), [0.037, 0.008, 0.037], 0.003),
        'r1',
        iron,
        0.002,
        0.42,
        0.55,
    )
c.add(
    ell([0.27, 0.745, 0.15], [0.012, 0.026, 0.006]), 'r1', [0.6, 0.4, 0.1], 0.001, 0.4, 0, 0.8
).add(ell([0.302, 0.745, 0.118], [0.006, 0.026, 0.012]), 'r1', [0.6, 0.4, 0.1], 0.001, 0.4, 0, 0.8)
c.paint(rust)
# capilla/escapulario trasero corto
for i, x in enumerate((0.16, 0, -0.16)):
    cl.chain(
        f'c{i}_',
        'chest',
        [
            [x, 1.585, -0.165 - 0.03 * (i == 1)],
            [x * 1.08, 1.42, -0.225 - 0.02 * (i == 1)],
            [x * 1.15, 1.25, -0.255 - 0.02 * (i == 1)],
            [x * 1.2, 1.08, -0.27 - 0.02 * (i == 1)],
        ],
        'cape',
        stiff=0.12,
        damp=0.84,
    )
cps.append(
    Sheet(
        'capa',
        cl,
        ['c0_', 'c1_', 'c2_'],
        25,
        8,
        lambda u, v, h: (
            V(wool2)
            * (1 + 0.6 * fbm(np.stack([u * 9, v * 12, u * 0 + 4], 1), 3, 5)[:, None])
            * (1 - 0.45 * np.clip(v - 0.4, 0, 1))[:, None]
        ),
        fold=lambda u, v: 0.014 * (v + 0.15) * np.sin(u * 9 + 1),
        length=lambda u: 1.02 - 0.16 * np.abs(u - 1) ** 2 + 0.03 * np.sin(u * 17),
        u0=-0.35,
        u1=2.35,
        out=[0, 0, -1],
        th=0.012,
        runes=[([(1 + x * 0.30, 0.46 - y * 0.17) for x, y in ln], 0.009) for ln in G[1]],
        rcol=(0.55, 0.34, 0.08),
    )
)
cps.append(c)
# ---------------- MAZA (empunadura en el origen, sale por +Z, +X = lado de golpe)
w = Part('mace', 0.0072, 1400)
wood = [0.17, 0.095, 0.045]
w.add(cone([0, 0, -0.17], [0, 0, 0.60], 0.019, 0.022), 'w', wood, 0.004, 0.8)
for i in range(7):
    w.add(
        torus([0, 0, -0.10 + 0.031 * i], 0.021, 0.0075, (1.57, 0, 0)),
        'w',
        lea if i % 2 else leaL,
        0.003,
        0.85,
    )
w.add(ell([0, 0, -0.185], [0.034, 0.034, 0.026]), 'w', iron, 0.004, 0.42, 0.6)
for z in (0.16, 0.33, 0.50):
    w.add(torus([0, 0, z], 0.022, 0.0095, (1.57, 0, 0)), 'w', ironD, 0.002, 0.45, 0.6)
w.add(cone([0, 0, 0.56], [0, 0, 0.76], 0.055, 0.060), 'w', ironD, 0.006, 0.5, 0.55)
for i in range(6):
    a = i / 6 * 2 * np.pi
    n = V([np.cos(a), np.sin(a), 0])
    t = V([-np.sin(a), np.cos(a), 0])
    ax = np.stack([n, t, V([0, 0, 1])], 1)
    w.add(
        obox(n * 0.080 + V([0, 0, 0.66]), ax, [0.040, 0.013, 0.088], 0.004),
        'w',
        iron,
        0.004,
        0.38,
        0.65,
    ).add(
        obox(n * 0.118 + V([0, 0, 0.66]), ax, [0.011, 0.017, 0.066], 0.004),
        'w',
        [0.55, 0.57, 0.60],
        0.003,
        0.28,
        0.7,
    )
    w.add(
        ell(n * 0.058 + V([0, 0, 0.66]) + t * 0.036, [0.012, 0.012, 0.034]),
        'w',
        [0.6, 0.38, 0.1],
        0.001,
        0.4,
        0,
        1,
    )
for z in (0.565, 0.755):
    w.add(torus([0, 0, z], 0.066, 0.0125, (1.57, 0, 0)), 'w', [0.42, 0.43, 0.45], 0.003, 0.36, 0.65)
w.add(cone([0, 0, 0.765], [0, 0, 0.835], 0.036, 0.006), 'w', iron, 0.004, 0.35, 0.65)
w.paint(rust)
import sculpt

sculpt.SKINS = [skin]
if __name__ == '__main__':
    export_class('sacerdote', [b, l, mt, h, st], cl, cps, J, [w])
    import hands

    hands.write(
        'src/data/sacerdote-data.js',
        J,
        dict(skin=skin, k=1.12, rho=0.0215, dirt=0.1, vein=1.6),
        dict(skin=skin, k=1.12, rho=0.0215, alpha=0.0, dirt=0.1, vein=1.6),
    )
